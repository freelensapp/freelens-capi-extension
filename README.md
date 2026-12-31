# @freelensapp/capi-extension

[![Home](https://img.shields.io/badge/%F0%9F%8F%A0-freelens.app-02a7a0)](https://freelens.app)
[![GitHub](https://img.shields.io/github/stars/freelensapp/freelens?style=flat&label=GitHub%20%E2%AD%90)](https://github.com/freelensapp/freelens)
[![DeepWiki](https://img.shields.io/badge/Ask-DeepWiki-blue)](https://deepwiki.com/freelensapp/freelens-capi-extension)
[![Release](https://img.shields.io/github/v/release/freelensapp/freelens-capi-extension?display_name=tag&sort=semver)](https://github.com/freelensapp/freelens-capi-extension)
[![npm](https://img.shields.io/npm/v/@freelensapp/capi-extension.svg)](https://www.npmjs.com/package/@freelensapp/capi-extension)
[![Integration tests](https://github.com/freelensapp/freelens-capi-extension/actions/workflows/integration-tests.yaml/badge.svg?branch=main)](https://github.com/freelensapp/freelens-capi-extension/actions/workflows/integration-tests.yaml)

## Overview

The [Freelens](https://freelens.app) extension for
[Cluster API](https://cluster-api.sigs.k8s.io/) shows the clusters that a
management cluster manages, with their machines, control planes and providers:
which of them need a look, why, and what is changing.

It reads the management cluster live. It creates, changes or deletes an object
only when you confirm an action, in a confirmation that first says what is
written. It reads one Secret alone, that of the kubeconfig of a workload
cluster, and only after you confirm "Add to Freelens", "Update" or "Download".

It needs Freelens 2.2.0 or later, and a management cluster that serves Cluster
API at `v1beta2`, which Cluster API does from v1.11. It installs nothing in the
cluster, and works with the permissions that you have there
([Permissions](#permissions)).

The extension is not a product of Cluster API, which is a project of the
Kubernetes community. Kubernetes is a registered trademark of the Linux
Foundation.

The extension is in development and has no release yet.

In the sidebar of a cluster, the entry "Cluster API" holds its pages:

- **Management Cluster**, the overview: the Clusters, with their control planes,
  workers, Machines and classes, counted by health; what needs a look and why;
  what is changing; and the providers.
- **Workload Clusters**: each Cluster with its control plane, its workers, its
  version, its class and its state.
- **Machines**: each Machine with its Cluster, its role, its Node, its version
  and its state.
- **Control Planes**: the control planes of every provider, with their replicas,
  their version and whether they are initialized.
- **Workers**
  - **Machine Deployments**: their replicas, how many are up to date, and their
    version.
  - **Machine Sets**: the MachineDeployment and the revision of each, its
    replicas and its version.
  - **Machine Pools**: their replicas, their Nodes and their version.
- **Machine Rules**
  - **Machine Health Checks**: how many of the Machines that each check watches
    are unhealthy, and whether a remediation is allowed.
  - **Machine Drain Rules**: what happens to the Pods of a Node that is drained,
    in which order, and for which Machines.
- **Platform**
  - **Cluster Classes**: the Clusters that use each class, and its templates.
  - **Cluster Resource Sets**: the resources applied to each Cluster, such as a
    network add-on, and what is missing.
  - **IP Addresses**: each claim with its Machine, its pool and the address that
    it got.
  - **Runtime Extensions**: each extension with its endpoint, its handlers and
    the namespaces that it serves.
  - **Providers**: each provider with its version, its controller and the
    Clusters that it serves.

A click on a row opens the details of its object: its state and what it rests
on, its parts, its conditions and the events about it. Those of a Cluster lead
to its tree, every object that makes the Cluster on one page, and add the
workload cluster itself to Freelens. The [actions](#actions) start from the
details too: scale, restart a rollout, pause and resume, upgrade, delete. A form
creates a Cluster from a ClusterClass.

## Requirements

- **Freelens 2.2.0 or a later 2.x release** (`engines.freelens` is `^2.2.0`).
- **Cluster API from v1.11**, the first release that serves
  `cluster.x-k8s.io/v1beta2`. On a cluster that serves an older version alone,
  or no Cluster API, the pages say so.

The extension is tested on Cluster API v1.15.1, with Kubernetes v1.37.0, the
kubeadm providers, the development infrastructure provider (Docker) and the
in-cluster IPAM provider v1.1.1. It also reads what v1.14 wrote. No other
infrastructure provider was tested: the views read the objects of any provider
through the contract of Cluster API. The control planes of Kamaji were tested on
objects that its provider v0.22.0 wrote, and the objects of the Cluster API
Operator on the definitions of v0.30.1, with no operator running.

## Supported APIs

### cluster.x-k8s.io

| API Version | Kind                 | Scope      | Description                                        |
| ----------- | -------------------- | ---------- | -------------------------------------------------- |
| v1beta2     | `Cluster`            | Namespaced | The page "Workload Clusters", and the tree of each |
| v1beta2     | `Machine`            | Namespaced | The page "Machines"                                |
| v1beta2     | `MachineDeployment`  | Namespaced | The page "Machine Deployments"                     |
| v1beta2     | `MachineSet`         | Namespaced | The page "Machine Sets"                            |
| v1beta2     | `MachinePool`        | Namespaced | The page "Machine Pools"                           |
| v1beta2     | `ClusterClass`       | Namespaced | The page "Cluster Classes"                         |
| v1beta2     | `MachineHealthCheck` | Namespaced | The page "Machine Health Checks"                   |
| v1beta2     | `MachineDrainRule`   | Namespaced | The page "Machine Drain Rules"                     |

### controlplane.cluster.x-k8s.io

| API Version | Kind                          | Scope      | Description                                   |
| ----------- | ----------------------------- | ---------- | --------------------------------------------- |
| v1beta2     | `KubeadmControlPlane`         | Namespaced | The page "Control Planes", for every provider |
| v1beta2     | `KubeadmControlPlaneTemplate` | Namespaced | Its details, from an object that names it     |

### bootstrap.cluster.x-k8s.io

| API Version | Kind                    | Scope      | Description              |
| ----------- | ----------------------- | ---------- | ------------------------ |
| v1beta2     | `KubeadmConfig`         | Namespaced | In the tree of a Cluster |
| v1beta2     | `KubeadmConfigTemplate` | Namespaced | In the tree of a Cluster |

### addons.cluster.x-k8s.io

| API Version | Kind                        | Scope      | Description                                      |
| ----------- | --------------------------- | ---------- | ------------------------------------------------ |
| v1beta2     | `ClusterResourceSet`        | Namespaced | The page "Cluster Resource Sets"                 |
| v1beta2     | `ClusterResourceSetBinding` | Namespaced | What a set applied, on that page and in the tree |

### ipam.cluster.x-k8s.io

| API Version | Kind             | Scope      | Description                                          |
| ----------- | ---------------- | ---------- | ---------------------------------------------------- |
| v1beta2     | `IPAddressClaim` | Namespaced | The page "IP Addresses"                              |
| v1beta2     | `IPAddress`      | Namespaced | The address of a claim, on that page and in the tree |

### runtime.cluster.x-k8s.io

| API Version | Kind              | Scope   | Description                   |
| ----------- | ----------------- | ------- | ----------------------------- |
| v1beta2     | `ExtensionConfig` | Cluster | The page "Runtime Extensions" |

### operator.cluster.x-k8s.io

The objects of the Cluster API Operator, on the pages "Management Cluster" and
"Providers":

| API Version | Kind                       | Scope      | Description                     |
| ----------- | -------------------------- | ---------- | ------------------------------- |
| v1alpha2    | `CoreProvider`             | Namespaced | The core provider               |
| v1alpha2    | `BootstrapProvider`        | Namespaced | The bootstrap providers         |
| v1alpha2    | `ControlPlaneProvider`     | Namespaced | The control plane providers     |
| v1alpha2    | `InfrastructureProvider`   | Namespaced | The infrastructure providers    |
| v1alpha2    | `AddonProvider`            | Namespaced | The add-on providers            |
| v1alpha2    | `IPAMProvider`             | Namespaced | The IPAM providers              |
| v1alpha2    | `RuntimeExtensionProvider` | Namespaced | The runtime extension providers |

### clusterctl.cluster.x-k8s.io

| API Version | Kind       | Scope      | Description                                          |
| ----------- | ---------- | ---------- | ---------------------------------------------------- |
| v1alpha3    | `Provider` | Namespaced | The inventory of `clusterctl`, on the same two pages |

`clusterctl init` or the Cluster API Operator installs the definitions of the
first six groups; those of the last two come with the operator and with
`clusterctl`. The objects of the other providers, as the infrastructure of a
Cluster and of its Machines, are read at the version that their definition
declares for the contract of Cluster API.

## Permissions

The extension reads and writes through the connection of Freelens, with your
permissions on the management cluster, and grants none. Where one is missing,
the view says what it could not read and which permission that takes, and shows
the rest. What each view reads, what it shows without it, and what each action
asks before it writes is in [docs/permissions.md](docs/permissions.md).

### What it writes

An object of the cluster is created, changed or deleted only when you confirm an
action, and only as this table, "Write", says:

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

Each is needed in the namespace of the object, and only by who does it: without
it every view works as before, and the confirmation says which permission is
missing. It asks the API server as it opens, with a `selfsubjectaccessreviews`
request, which the default roles of Kubernetes let every user send. Neither that
request nor a dry run stores anything. Cluster API then acts on what was
written: it creates, replaces or deletes Machines, and deletes all that belongs
to a Cluster that is deleted.

### The role that reads every view

This ClusterRole opens every view, and writes nothing:

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: freelens-capi-reader
rules:
  - apiGroups: ["cluster.x-k8s.io"]
    resources:
      - clusters
      - clusterclasses
      - machines
      - machinedeployments
      - machinesets
      - machinepools
      - machinehealthchecks
      - machinedrainrules
    verbs: ["get", "list", "watch"]
  - apiGroups: ["controlplane.cluster.x-k8s.io"]
    resources: ["kubeadmcontrolplanes"]
    verbs: ["get", "list", "watch"]
  # One template at a time, when its details open.
  - apiGroups: ["controlplane.cluster.x-k8s.io"]
    resources: ["kubeadmcontrolplanetemplates"]
    verbs: ["get"]
  # For the tree of a Cluster alone.
  - apiGroups: ["bootstrap.cluster.x-k8s.io"]
    resources: ["kubeadmconfigs", "kubeadmconfigtemplates"]
    verbs: ["get", "list", "watch"]
  - apiGroups: ["addons.cluster.x-k8s.io"]
    resources: ["clusterresourcesets", "clusterresourcesetbindings"]
    verbs: ["get", "list", "watch"]
  - apiGroups: ["ipam.cluster.x-k8s.io"]
    resources: ["ipaddressclaims", "ipaddresses"]
    verbs: ["get", "list", "watch"]
  - apiGroups: ["runtime.cluster.x-k8s.io"]
    resources: ["extensionconfigs"]
    verbs: ["get", "list", "watch"]
  # The kinds of the infrastructure provider. Name them one by one to give less.
  - apiGroups: ["infrastructure.cluster.x-k8s.io"]
    resources: ["*"]
    verbs: ["get", "list", "watch"]
  # The providers, and whether their controllers run.
  - apiGroups: ["operator.cluster.x-k8s.io"]
    resources:
      - coreproviders
      - bootstrapproviders
      - controlplaneproviders
      - infrastructureproviders
      - addonproviders
      - ipamproviders
      - runtimeextensionproviders
    verbs: ["list", "watch"]
  - apiGroups: ["clusterctl.cluster.x-k8s.io"]
    resources: ["providers"]
    verbs: ["list", "watch"]
  - apiGroups: ["apps"]
    resources: ["deployments"]
    verbs: ["list", "watch"]
  # The events about the object whose details are open.
  - apiGroups: [""]
    resources: ["events"]
    verbs: ["get", "list", "watch"]
  # What Freelens itself lists: the namespaces of its filter, and the definitions.
  - apiGroups: [""]
    resources: ["namespaces"]
    verbs: ["get", "list", "watch"]
  - apiGroups: ["apiextensions.k8s.io"]
    resources: ["customresourcedefinitions"]
    verbs: ["get", "list", "watch"]
```

Bind it to a user, or to a group with `--group`:

```sh
kubectl create clusterrolebinding freelens-capi-reader \
  --clusterrole=freelens-capi-reader --user=<user>
```

What to know before you grant it:

- **It returns more than the views show.** The kubeadm control planes, configs
  and templates can hold files, join tokens and password hashes in clear. The
  extension never shows them, but whoever holds this role can read them with
  another client. Without the rule of `bootstrap.cluster.x-k8s.io`, only the
  tree goes without its objects.
- **One namespace.** A RoleBinding to the same role gives the views of its
  namespace. The ExtensionConfigs, the definitions and the namespaces have none,
  and need a ClusterRoleBinding. Whether the controllers run takes a binding in
  the namespaces of the providers.
- **All namespaces at once.** Freelens follows a list of the whole cluster only
  for a user who may watch every resource of the core group there. For any other
  the page reads it once, and says so: select some namespaces in the filter to
  have them followed.
- **Other providers.** Add the kinds of another control plane, bootstrap or IPAM
  provider, with the same three verbs. With the
  [Kamaji extension](https://github.com/freelensapp/freelens-kamaji-extension),
  add `tenantcontrolplanes` of `kamaji.clastix.io` too, for the tenant of a
  KamajiControlPlane.

### The role of the actions

Bind this one beside the first, the same way, for who uses the actions. Leave
out what a user should not do:

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: freelens-capi-operator
rules:
  # Create and delete a Cluster; pause, resume and upgrade it; scale and restart
  # what its topology sets.
  - apiGroups: ["cluster.x-k8s.io"]
    resources: ["clusters"]
    verbs: ["create", "patch", "delete"]
  # Delete a Machine, and mark it.
  - apiGroups: ["cluster.x-k8s.io"]
    resources: ["machines"]
    verbs: ["patch", "delete"]
  # Scale; restart, pause and resume the rollouts of a MachineDeployment.
  - apiGroups: ["cluster.x-k8s.io"]
    resources: ["machinedeployments", "machinesets", "machinepools"]
    verbs: ["patch"]
  # Scale and restart a control plane, and check a number or a version with it.
  - apiGroups: ["controlplane.cluster.x-k8s.io"]
    resources: ["kubeadmcontrolplanes"]
    verbs: ["patch"]
```

- **It allows more than the table.** Kubernetes grants verbs, not fields:
  whoever may `patch` a Cluster can change any field of it with another client.
- **The control plane of another provider** needs `patch` on its kind, in its
  group, to be scaled and to check an upgrade.
- **The kubeconfig of a workload cluster** is in neither role. "Add to
  Freelens", "Update" and "Download" need `get` on the Secret
  `<cluster>-kubeconfig` in the namespace of the Cluster, which `resourceNames`
  can limit to that name. It holds an administrator credential of the workload
  cluster.
- **The Nodes** of the management cluster are optional: with `list` on `nodes`,
  the confirmation that deletes a Cluster can tell whether it is the management
  cluster itself. The way from a Machine to its Node needs `get` on `nodes` in
  the workload cluster.

## Install

Open Freelens and go to Extensions (`ctrl`+`shift`+`E` or `cmd`+`shift`+`E`).
The field at the top takes a package name, the URL of a tarball, or the path to
a tarball or a directory.

### From the registry

Enter `@freelensapp/capi-extension` and press Install.

Alternatively, open the following URL in the browser to install directly:

[freelens://app/extensions/install/%40freelensapp%2Fcapi-extension](freelens://app/extensions/install/%40freelensapp%2Fcapi-extension)

The name alone installs the newest version that is not a prerelease. For any
other, enter `@freelensapp/capi-extension@<version>`.

### From a release tarball

Each [release](https://github.com/freelensapp/freelens-capi-extension/releases)
has the extension as `freelensapp-capi-extension-<version>.tgz`, with its
checksum in `freelensapp-capi-extension-<version>.tgz.sha256`.

- Enter the URL of the `.tgz` asset and press Install. Freelens downloads the
  `.tgz.sha256` next to it and checks the tarball against it.
- Or download both files into one directory and enter the path to the `.tgz`, or
  choose it with Browse, the folder icon of the field. Freelens checks it
  against the `.tgz.sha256` next to it.

### From a directory

Build the extension (see below), then enter the path to your checkout, the
directory with `package.json`, press Install, and confirm. Freelens runs the
extension from that directory, from the files in `dist/`, and marks it on its
card as a development install. This is how you work on the extension: see
[Development loop](#development-loop).

## Getting started

1. Install the extension, then open your management cluster from the catalog of
   Freelens. Its sidebar has the entry "Cluster API".
2. Open "Management Cluster" and select the namespaces of your Clusters in the
   filter of its header. The numbers count the objects by health, "Why" groups
   those that need a look by what their health rests on, and the list at the end
   has the Clusters that need a look.
3. Click the name of a Cluster. Its details say its health, the condition that
   the health rests on, what Cluster API is doing, and the issues, each with its
   message.
4. Press "Open the tree of this Cluster". The tree opens on the objects that
   need a look: follow it down to the last one, and click its row for its
   conditions and the events about it.
5. To look inside the workload cluster, press "Add to Freelens" in the section
   Access of the details of the Cluster, and confirm. The name of the Node in
   the details of a Machine then opens that Node, with its Pods.
6. To act, open the details of the object. What changes one field is a button
   beside it, as "Scale" beside the replicas, and what acts on the whole object
   is an icon of the toolbar. Each opens a confirmation, and nothing is written
   before you confirm.

With no management cluster at hand, the demo of this repository makes one on
your machine, with Docker and [kind](https://kind.sigs.k8s.io/). From a
checkout:

```sh
pnpm install
pnpm demo:up
```

It ends with the path of a kubeconfig to add in Preferences > Kubernetes >
Kubeconfig Syncs, for the cluster `kind-freelens-capi-management`. In its
namespace `default`, `freelens-capi-md` is Healthy and `freelens-capi-mp` is
Degraded. Steps 3 and 4 say why: its Nodes are not ready, with "cni plugin not
initialized" in the message, since the demo gives that Cluster no network
add-on. `pnpm demo:fleet` adds five more Clusters, each in a state of its own: in
the namespace `data`, `data-prod` is Unhealthy for a Node whose container runtime
is down. [TRY-IT.md](docs/development/TRY-IT.md) walks through each view of the
demo, and `pnpm demo:down` deletes it.

## Features

### The state of an object

The lists say the state of an object in the same columns, each of which sorts
with the worst first:

- **Activity**: what Cluster API is doing with the object, and for how long, as
  "Rolling out 4m12s", in the color of a warning when it lasts longer than it
  should or is Blocked.
- **Condition**: Healthy, Degraded, Unhealthy or Unknown, with the word "stale"
  when it can be out of date, as while the controller of the object does not
  run. The color says how urgent it is: an Unhealthy object is blue while Cluster
  API works on it, orange once that work is late, and red when nothing is in
  progress.
- **Status**: the headline of the message of Cluster API, whole in its tooltip.

Conditions, reasons and messages show as Cluster API writes them. The details of
an object say what its health rests on, name each issue, and end with the
conditions and the events about the object. The details that Freelens itself
opens for these kinds have them too. The search of a list finds an object by its
name, its Cluster or a word of its state. What could not be read is said, with
the reason, never shown as an empty list.

### The overview

"Management Cluster" answers which Clusters need a look, and why, on one page:

- the Clusters, their control planes, MachineDeployments, MachinePools and
  Machines, and the ClusterClasses, counted by health;
- "Why": the objects that need a look, grouped by what their health rests on;
- "What is changing": the activities of the Clusters, with their start and the
  time after which each is late;
- "Providers": the version of each, whether its controller runs, and the
  Clusters that it serves;
- the list of the Clusters that need a look, with where, kind by kind: one that is
  Healthy is there while one of its objects is not. Its buttons show those of one
  health, those that are changing, or every Cluster, and a click on a card or on a
  count above shows its Clusters there.

### Clusters

"Workload Clusters" lists each Cluster with the Machines available of those
asked, for its control plane and for its workers, its version, its class and its
state. Its details go part by part: the control plane and the workers, each with
its own state, the infrastructure, the topology with how far an upgrade is, the
network and the add-ons.

The tree of a Cluster shows every object that makes it, those of its providers
included, each under the object that holds it, as `clusterctl describe cluster`
places them. A row has the replicas, the version and the state of its object,
the health of the objects under it, and whether the cluster keeps a Warning
event about them. The tree opens on what needs a look, and a click on a row
opens the details over it. So a Cluster that is Degraded leads to the Machine
whose Node is not ready, or to the bootstrap step that failed.

### Machines and their Nodes

"Machines" says which Node each Machine became, the version of Kubernetes that
it should run, and the one that it runs when the two differ. The details add its
owner, its bootstrap and infrastructure objects, when the certificates of a
control plane Machine expire, and the health checks and drain rules that concern
it. While the Machine is being deleted they say the stage, since when, and what
holds it, such as a Pod that cannot be evicted.

The name of the Node is a button. When the workload cluster is connected in
Freelens, one click shows the Node there; when the extension added that cluster
and it is not connected, "Connect and open" does both. The details of a Node
that Cluster API made lead back to its Machine or its MachinePool. The two
objects are compared first, so a Node of the same name in another cluster never
opens.

### Control planes

"Control Planes" lists the control planes of every provider alike. The details
of a KubeadmControlPlane have its members one by one, with the state of the API
server, the controller manager, the scheduler and etcd of each; its rollout and
what holds it; its remediation; and when its certificates expire. Those of a
control plane of another provider have what the contract of Cluster API gives,
and its Machines when it has some.

### Workers

"Machine Deployments", "Machine Sets" and "Machine Pools" say how many replicas
are available of those asked, how many are up to date, and who sets the number,
as the topology of the Cluster or an autoscaler within its bounds. The details
of a MachineDeployment have its rollout, with each MachineSet by its revision
and what holds it. Those of a MachinePool have its Nodes, and its Machines or
why it has none.

### Health checks and drain rules

"Machine Health Checks" says how many Machines each check watches, which of them
are unhealthy and why, and whether a remediation is allowed. Where it is not, it
says why, as when too many Machines are unhealthy at once. The details have the
conditions and the timeouts of the check, and what holds a remediation back.

"Machine Drain Rules" says what Cluster API does with the Pods of a Node that it
drains: `Drain`, `Skip` or `WaitCompleted`, in which order, and for which
Machines. The rules of a namespace are in the order in which they are tried. The
details of one whose selector is not valid say so first, since it fails the
drain of the Machines of the namespace.

### Classes, add-ons, addresses and providers

- **Cluster Classes**: the Clusters that use a class and the versions that they
  ask for, the versions that the class allows, its templates, and the names of
  its variables and of its patches.
- **Cluster Resource Sets**: the Clusters that a set reaches, what was applied
  to each of them and when, what is missing and what failed.
- **IP Addresses**: the claims that wait, since when and why; the address that
  each of the others got, for which Machine and from which pool; and the
  addresses that no claim names.
- **Runtime Extensions**: whether an extension was discovered, or why not; the
  hooks that it answers, with their timeout and failure policy; the namespaces
  that it serves; and the classes that name it.
- **Providers**: the version and the namespace of a provider, whether
  `clusterctl` or the Cluster API Operator records it, whether its controller
  runs, its kinds with the versions that each serves, and the Clusters that it
  serves.

### The workload cluster in Freelens

In the section Access of the details of a Cluster:

- **"Add to Freelens"** adds the workload cluster to the catalog of Freelens,
  from the Secret of its kubeconfig. "Open" then opens it as any other cluster,
  "Update" reads the Secret again, and "Remove" takes the cluster and its file
  away.
- **"Download"** saves the kubeconfig to a file that you choose.

The kubeconfig holds an administrator credential of the workload cluster. "Add
to Freelens" keeps a copy of it on your disk, in a file for your user alone,
until you remove the cluster from Freelens
([The kubeconfig of a workload cluster](docs/permissions.md#the-kubeconfig-of-a-workload-cluster)).

### Actions

- **Scale** a MachineDeployment, a MachineSet, a MachinePool or a control plane:
  "Scale", beside its replicas. Where the topology of the Cluster sets the
  number, it is written there.
- **Restart a rollout**, of a MachineDeployment or of a KubeadmControlPlane:
  "Restart rollout" makes Cluster API replace its Machines with new ones.
- **Pause and resume a Cluster**: two icons in the toolbar of its details. The
  confirmation of a resume lists what waited and starts again.
- **Pause and resume the rollouts** of a MachineDeployment: "Pause rollouts" and
  "Resume rollouts", in its section Rollout.
- **Upgrade a Cluster** that has a topology: "Upgrade" offers the versions that
  its class lists, and shows those that the control plane and the workers go
  through, what happens to their Machines, and what could hold the upgrade
  halfway.
- **Create a Cluster** from a ClusterClass: "Create Cluster", the round button
  of "Workload Clusters", also in the details of a class. The form fills what it
  can from the class, shows the exact object beside the fields, and has the
  cluster check it without storing it.
- **Delete or mark a Machine**, from the toolbar of its details: "Delete", and
  under "More actions" "Mark to go first", when its owner scales down, "Force
  remediation" and "Skip remediation". Each mark can be taken away.
- **Delete a Cluster**: "Delete this Cluster". The confirmation lists what goes,
  what stays and what can hold the deletion.

Every action has one confirmation, which says what is written, with the value
before and after, what happens then, and who else writes that field. It asks for
the name of the object before what takes away a Cluster, a Machine, the last
replicas or a member of a control plane. When the value changed since the
confirmation opened, nothing is written. An action is on one object, never in a
row of a list or of the tree, nor in the overview, and one that cannot be used
is off, with the reason. One notification says what came of it.

## Limits

What the extension leaves to other tools:

- **Installing, upgrading and deleting providers, and moving Clusters to another
  management cluster**: `clusterctl` and the Cluster API Operator do it. The
  extension shows the versions installed, and `clusterctl upgrade plan` the next
  ones.
- **Editing any other field**: the editor of Freelens edits any object, and
  searches its YAML.
- **Several management clusters in one view**: open each of them as a cluster of
  Freelens.
- **The logs and the metrics of the controllers**: Freelens shows the logs of
  their Pods; the metrics need a port forward and a token of your own.
- **The console of a cloud provider**: the details of a Machine show its
  provider ID and copy it in one click, with no link.
- **Importing a workload cluster into another platform**: the extension adds it
  to Freelens, or saves its kubeconfig to a file.
- **Advice on a known failure**: the views show the reason and the message that
  Cluster API writes.

What to know:

- It reads Cluster API at `v1beta2`, never at `v1beta1`.
- "Upgrade" and "Create Cluster" are for a Cluster with a ClusterClass. For one
  without, or for the variables of a single part of a topology, copy the object
  from the form and complete it by hand.
- No view shows the values of the variables, the content of the patches or the
  kubeadm configuration, which can hold a credential. The YAML of the object, in
  the editor of Freelens, has them.
- "Scale" writes a number. The bounds of an autoscaler, which are annotations,
  are edited in the YAML.
- A management cluster that is one of its own Clusters is not deleted from here:
  its controllers would stop halfway.
- A Cluster whose topology names a class that is not there can be neither paused
  nor resumed: Cluster API refuses every change of it.
- Nothing renews a kubeconfig by itself. The section Access warns in the last 30
  days of its certificate, and "Update" reads the Secret again.
- Remove the clusters that you added to Freelens before you uninstall the
  extension: an uninstall leaves the files of their kubeconfigs on the disk.

## Development

The extension is developed spec first. The documents of the repository:

- [ROADMAP.md](docs/development/ROADMAP.md): the scope of each milestone, and
  what is out of it.
- [ARCHITECTURE.md](docs/development/ARCHITECTURE.md): how the extension reaches
  the cluster, and what runs in which process.
- [DESIGN.md](docs/development/DESIGN.md): what each view shows, and in which
  words.
- [TESTING.md](docs/development/TESTING.md): the tests, their fixtures and the
  test environment.
- [TRY-IT.md](docs/development/TRY-IT.md): the demo, with a walk through each
  view.
- [docs/specs](docs/specs): one spec for each feature.
- [AGENTS.md](AGENTS.md): the rules and the patterns of the code, for coding
  agents and for people.

### Test environment

The scripts make kind clusters of their own, with a kubeconfig apart from yours,
and write to no other cluster:

```sh
pnpm demo:up                      # Cluster API, with two workload clusters
pnpm e2e:cluster:up:definitions   # The definitions of Cluster API alone
pnpm e2e:fixtures:up all          # Objects in every state, on the definitions
pnpm demo:down                    # Deletes all of them
```

What each needs, and what the tests run on it, is in
[TESTING.md](docs/development/TESTING.md).

## Build from the source

### Prerequisites

Use [NVM](https://github.com/nvm-sh/nvm),
[mise-en-place](https://mise.jdx.dev/), or
[windows-nvm](https://github.com/coreybutler/nvm-windows) to install the Node.js
version in `.nvmrc`.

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

Any recent pnpm works: in this repository it switches itself to the version of
`packageManager` in `package.json`.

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

It rebuilds the extension whenever a source file changes, and Freelens reloads
the extension after each rebuild, without a restart and without packing. Stop it
with `ctrl`+`C`.

Neither `pnpm build` nor `pnpm dev` type-checks; run `pnpm type:check` for that.
A change to `main` or `renderer` in `package.json` needs Freelens restarted
once.

To check the extension in Freelens with an AI agent, see "Checking the Extension
in Freelens Dev" in [AGENTS.md](AGENTS.md).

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
Kubernetes > Kubeconfig Syncs. Add one of the kind cluster:

```sh
kubectl config view --minify --flatten --context kind-kind > ~/kind-kind.kubeconfig
```

Then, with the kind cluster running, in the extension repository:

```sh
pnpm build
pnpm test:integration
```

The tests install the checkout in place, replacing any other installation of the
extension in Freelens dev. Use a kind cluster with nothing worth keeping: some
sessions write to it. Without Freelens dev or the cluster the tests are skipped.
The sessions, what each needs and the variables that configure them are in
[TESTING.md](docs/development/TESTING.md) and in [AGENTS.md](AGENTS.md).

## License

Copyright (c) 2026 Freelens Authors.

[MIT License](https://opensource.org/licenses/MIT)

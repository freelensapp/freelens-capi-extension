# Try it

The demo of the extension is the cluster of the real project of the test
environment ([TESTING.md](TESTING.md)): a kind cluster where Cluster API runs at
the release the extension follows, with two workload clusters of its
development provider. Everything in it is local and synthetic, and goes away
with one command.

This page brings the demo up, installs the extension, walks through its views
on the demo, runs the pass that precedes the review of a milestone, and takes it
down. Each view adds its walk here.

## What the machine needs

- Linux or macOS, on amd64 or arm64.
- Docker, local, running Linux containers, reached through its Unix socket,
  with the socket at `/var/run/docker.sock` on the host of the containers, as
  Docker Engine and Docker Desktop have it: the node of the management cluster
  mounts it, and the development provider creates the workload clusters
  through it. 4 processors and 8 GiB of memory for Docker; the scripts say
  when it has less.
- kind at the version of `kind_version` in
  `.github/workflows/integration-tests.yaml`: the scripts refuse another.
  kubectl within one minor version of the Kubernetes of the kind clusters,
  `managementKubernetes` in `e2e/environment/pins.json`.
- Node.js of `.nvmrc`, and any recent pnpm, which switches itself to the version
  of `packageManager` in `package.json`.
- Access to GitHub, for the files of the releases, which the scripts download
  once and check against `e2e/environment/pins.json`, and to the registries of
  the images that the manifests of the releases name: `registry.k8s.io`,
  `gcr.io`, `quay.io` and Docker Hub.
- On Linux, `fs.inotify.max_user_instances` of at least 8192 and
  `fs.inotify.max_user_watches` of at least 1048576, the values of the
  troubleshooting page of the book of Cluster API. `pnpm demo:up` raises them
  with `sudo -n sysctl` when they are lower, until the next restart, or says
  that it could not. To keep them, put them in a file of `/etc/sysctl.d/`. On
  Docker Desktop for Linux, they are the limits of its virtual machine.
- For the pass before a review alone: a checkout of Freelens at a release that
  `engines.freelens` of `package.json` admits, in `freelens/` of this checkout
  or where `--freelens` names it, with its dependencies installed and its
  resources built, as `.github/workflows/integration-tests.yaml` prepares it;
  and on Linux `xvfb-run` and the sandbox helper of Electron of that checkout
  made setuid root, as the same workflow makes it, which the pass never does
  itself.

## Bring the demo up

```sh
pnpm install
pnpm demo:up
```

The first run takes a few minutes: it downloads the files of the releases,
creates the kind cluster `freelens-capi-management`, installs cert-manager and
Cluster API, whose images it pulls, and creates the two workload clusters. It
ends when the first one reports `Available` `True`, with the list of the
Clusters and the path of the kubeconfig of the demo, in the private state of
the scripts (`~/.local/state/freelens-capi-extension`, or the same folder
under `$XDG_STATE_HOME`):

```text
~/.local/state/freelens-capi-extension/freelens-capi-management/kubeconfig
```

Run again, it resumes where it stopped, and changes nothing that is already
there.

| Namespace                                                                                          | What is in it                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cert-manager`                                                                                     | cert-manager, which the webhooks of Cluster API need                                                                                                                                                                                               |
| `capi-system`, `capi-kubeadm-bootstrap-system`, `capi-kubeadm-control-plane-system`, `capd-system` | The controller of the core, of the kubeadm bootstrap and control plane providers and of the development provider, each with its `Provider` in the inventory of clusterctl                                                                          |
| `capi-ipam-in-cluster-system`, `test-extension-system`                                             | The controller of the IPAM provider `in-cluster`, and the test extension of Cluster API, a runtime extension, each with its `Provider` in the inventory of clusterctl. No pool, no claim and no ExtensionConfig comes with them                    |
| `default`                                                                                          | The ClusterClass `quick-start` and its templates; `freelens-capi-md`, `Available`, with a MachineDeployment of two workers and kindnet; `freelens-capi-mp`, with a MachinePool of one worker and no network add-on, whose Nodes never become ready |

To open it in Freelens, add the kubeconfig above in Kubeconfig Syncs of the
Kubernetes preferences, then open `kind-freelens-capi-management` from the
catalog. The kubeconfig holds this cluster alone.

The development provider publishes the load balancer of each workload cluster
on every address of the machine: its API server, and the statistics of
HAProxy. The API servers ask for client certificates, which only the
management cluster holds, but keep the demo down on a network you do not
trust.

## Install the extension

The extension has no release yet: install it from this checkout, as
"From a directory" in the [README](../../README.md) says.

```sh
pnpm build
```

On the Extensions page of Freelens, enter the path of the checkout, the
directory with `package.json`, press Install, and confirm that it loads in
place. Its card, in the tab Installed, shows it as Enabled. Then open
`kind-freelens-capi-management` from the catalog, as above.

The review walks every view in a dark and in a light theme: the theme is chosen
in the Preferences of Freelens, under Personalization, by its name and its
variant.

## Walk through the Clusters

The view of the Clusters ([SPEC-0004](../specs/SPEC-0004-clusters.md)) reads,
and writes nothing but what a button of the details writes once you confirm it:
Pause and Resume the pause of a Cluster
([SPEC-0019](../specs/SPEC-0019-pause-and-resume.md)), and Scale, in the cell
Replicas of each part of the topology, the number of that part in the topology
([SPEC-0018](../specs/SPEC-0018-ground-rules-and-scaling.md)). No step asks for a
scaling. What each part shows is in [DESIGN.md](DESIGN.md).

<!-- pre-review: sidebar demo -->
<!-- pre-review: clusters demo -->
1. **The page.** In the sidebar of the cluster, "Cluster API", then "Workload
   Clusters". Select `default` in the namespace filter: the page lists
   `freelens-capi-md` and `freelens-capi-mp`. Look at:
   - the counters of the control plane and of the workers, the available
     Machines of the desired, every counter in the tooltip;
   - the version and the ClusterClass, `quick-start`;
   - the activities, each one in flight with its duration while it is
     provisioning: `freelens-capi-md` Idle once it has settled;
     `freelens-capi-mp` never Idle, Provisioning, and Remediating Blocked too
     from about four minutes after `pnpm demo:up` ends, since its control
     plane of one replica cannot be remediated;
   - the health: `freelens-capi-md` Healthy; `freelens-capi-mp` Degraded,
     while the project writes its `Available` as `True`: its MachinePool has no
     network add-on, so its Nodes never become ready;
   - the status, the headline of the message of `Available`, whole in the
     tooltip;
   - the row has no checkbox and no menu, a right click opens nothing, and
     the search finds a Cluster by its name, a label as `key=value`, its health
     or its version.
<!-- pre-review: cluster-details demo-md -->
<!-- pre-review: cluster-details demo-mp -->
2. **The details.** A click on a row, or Enter on a name that Tab reaches,
   opens the details of the extension, "Cluster: `<name>`". Look at the
   health, the condition it rests on and what sets its tone; the activities
   with their start; the summary, with its message nested; the issues of
   `freelens-capi-mp`, `ControlPlaneMachinesReady` among them; the control
   plane and the workers part by part, each with its own health; the
   infrastructure, whose DevCluster is a link to the details of Freelens at
   the version of its contract, over those of the extension, while the control
   plane, each part, the ClusterClass and the names of the objects of Cluster
   API in the lines of a message open the tree of the Cluster at their object,
   with its details; the topology, the network and the conditions, each with
   its weight; and last the events about the Cluster, the newest first, with a
   first line in the details that names the newest Warning when there is one.
   Escape, the close icon, or a click outside closes them. The toolbar has "Pause
   this Cluster": its confirmation says what stops, and Cancel writes nothing.
   Once you confirm it on `freelens-capi-md`, the row "Paused objects" counts the
   objects that say that they are paused, and the line that says how the Cluster
   is paused ends with "Resume", which lists what waited. Resume it before you go
   on. In the topology, the Replicas of each part end with the button "Scale": its
   confirmation says that the number is written in the topology of the Cluster, and
   Cancel writes nothing.
<!-- pre-review: host-details demo-md -->
<!-- pre-review: host-details demo-mp -->
3. **The details of Freelens.** Freelens keeps its own list and details of the
   Clusters, which open from the definition `clusters.cluster.x-k8s.io`, under
   "Custom Resources", "Definitions", or from the command palette. In its
   details of a Cluster, the panel of the extension follows the metadata of
   Freelens, before its own section of the resource and the events, with the
   same content but for the events, which Freelens lists there itself.
<!-- pre-review: none, clusterctl -->
4. **The same Clusters from the tool of the project.** The clusterctl of the
   release is in the cache of the scripts, which checked it against its pin,
   named for the system and the architecture of the machine,
   `clusterctl-linux-amd64` below, `clusterctl-darwin-arm64` on macOS on
   arm64:

   ```sh
   state=~/.local/state/freelens-capi-extension
   CLUSTERCTL_DISABLE_VERSIONCHECK=true \
     "$state"/downloads/cluster-api/v1.15.1/clusterctl-linux-amd64 describe cluster freelens-capi-md \
     --kubeconfig "$state"/freelens-capi-management/kubeconfig
   ```

   `CLUSTERCTL_DISABLE_VERSIONCHECK=true` keeps clusterctl from asking GitHub
   for a newer release and from writing the state of that check in your home,
   as the scripts do.

   It gives the status and the reason of `Available` that the details give,
   and counters that add up to those of the control plane and of the workers.
<!-- pre-review: clusters every-state -->
5. **Every state.** The demo holds two Clusters. The cluster of the
   definitions holds one for each state that the view tells apart,
   provisioning, rolling out, scaling, paused, deleting, upgrading, with
   MachinePools, under remediation, with no status and more, each in a
   namespace of its own ([TESTING.md](TESTING.md), "The fixtures"):

   ```sh
   pnpm e2e:cluster:up:definitions
   pnpm e2e:fixtures:up all
   ```

   Add its kubeconfig,
   `~/.local/state/freelens-capi-extension/freelens-capi-definitions/kubeconfig`,
   in Kubeconfig Syncs, open `kind-freelens-capi-definitions`, and select the
   namespaces of the states in the filter. Their times move to the moment of
   the apply, so the marks of the states in flight hold for a while after it.

## Walk through the overview

The overview of a management cluster
([SPEC-0006](../specs/SPEC-0006-overview.md)) reads and writes nothing; what
each part shows is in [DESIGN.md](DESIGN.md).

<!-- pre-review: sidebar demo -->
<!-- pre-review: overview demo -->
1. **The page.** In the sidebar of the cluster, "Cluster API", then "Management
   Cluster", the first of its entries. Select `default` in the namespace
   filter of its header. Look at:
   - the numbers of the Clusters, of their control planes, MachineDeployments,
     MachinePools and Machines, and of their ClusterClasses, by health, as
     rings, or as cards once "Cards" is chosen in Preferences,
     Personalization, Overview style;
   - "Why", the objects of `freelens-capi-mp` that need a look, grouped by what
     their health rests on;
   - "What is changing", each activity in flight with its start and its
     threshold, or that nothing is changing when none is;
   - "Providers": `cluster-api`, `bootstrap-kubeadm`, `control-plane-kubeadm`,
     `infrastructure-docker`, `ipam-in-cluster` and
     `runtime-extension-test-extension`, each at the version that
     `clusterctl init` installed, with its controller Available, whatever
     namespaces the filter selects; the kinds of the first four with their
     contracts and the Clusters that they serve. No Cluster names the last two,
     whose Clusters read N/A; the definitions of `ipam-in-cluster` declare no
     contract, and `runtime-extension-test-extension` has none;
   - the list, with `freelens-capi-mp` among the Clusters that need a look, and
     where, kind by kind.
<!-- pre-review: overview demo -->
2. **The doors.** A card, or the title of a ring, shows in the list the
   Clusters that hold an object of its kind that needs a look, and moves the
   focus to the button of the filter that it pressed; the count of the Clusters
   of a row of "Why" or of a provider shows those of its group or of its
   provider; Back gives the list of before. "Open the list", under each card or
   ring, opens the page of its kind. A click on a row of the list, or on a name,
   opens the details of the Cluster over the page, and Escape closes them. A
   click on a row of "Providers", or on the name of the provider, opens its
   details on the page of the providers, and the title "Providers" opens that
   page.
<!-- pre-review: overview every-state -->
3. **Every state.** On the cluster of the definitions, as in step 5 of the walk
   of the Clusters, with the namespaces of the states selected: the groups of
   every health in the numbers, the reasons of the states in "Why", their
   activities in "What is changing", and the providers that the definitions
   name, their controllers Not known, since no controller runs there.
<!-- pre-review: none, the cluster with no Cluster API, which the session of the overview opens -->
4. **Where Cluster API is not installed.** A kind cluster with no definition of
   Cluster API, which the scripts make and `pnpm e2e:cluster:down` deletes:

   ```sh
   pnpm e2e:cluster:up:bare
   ```

   Add its kubeconfig,
   `~/.local/state/freelens-capi-extension/freelens-capi-bare/kubeconfig`, in
   Kubeconfig Syncs, and open `kind-freelens-capi-bare`: the overview says that
   Cluster API is not installed, that `clusterctl init` or the Cluster API
   Operator installs it, and that the cluster serves no kind of the operator.

## Walk through the tree of a Cluster

The tree of a Cluster ([SPEC-0005](../specs/SPEC-0005-cluster-tree.md)) reads,
and writes nothing but what the buttons Scale and Restart rollout of the details
of its workers and of its control plane, Pause rollouts and Resume rollouts of
those of a MachineDeployment, Pause, Resume and the Scale of each part of the
topology in those of its root, and Delete and the marks of those of a Machine,
write once you confirm it, as on their pages, in the Cluster where its topology
sets the number or the date; what each part shows is in
[DESIGN.md](DESIGN.md). No step asks for a restart.

<!-- pre-review: cluster-tree demo-md -->
<!-- pre-review: cluster-tree demo-mp -->
1. **The way in.** Open the details of `freelens-capi-md` and press "Open the
   tree of this Cluster" in their row Tree: the page "Cluster Tree:
   freelens-capi-md, default". The control plane, the parts of the workers and
   the ClusterClass of the details, and the names of the objects of Cluster API
   in the lines of a message, open the same tree at their object, with its
   details; so do the same buttons in the panel of the details of Freelens.
<!-- pre-review: cluster-tree demo-md -->
<!-- pre-review: cluster-tree demo-mp -->
2. **The rows.** The Cluster, then what it names and holds: its DevCluster, its
   KubeadmControlPlane with its Machines, each with its DevMachine and its
   KubeadmConfig, and its templates; Workers, with the MachineDeployment, its
   MachineSets and their Machines; the ClusterClass; Add-ons, with the
   ClusterResourceSet of kindnet and what its binding records it applied; and
   Health checks. Each row shows its replicas, its version, its activities, its
   health and the counts of the objects that it holds, by health, its status,
   and in Events "Warning" with its age when the cluster keeps a Warning about
   its object, "None" when it keeps none, and how many objects under it have
   one, as "2 below", each whole in its tooltip. A Warning is no state: the
   project writes some while a healthy Cluster rolls out, and the cluster
   deletes them after a time, one hour by default. The tree opens with the
   Cluster expanded and every node expanded under which, or at which, an object
   needs a look: its health Unhealthy, Degraded or Unknown; an activity other
   than Idle and Paused, or Paused by its own annotation; a mark of freshness
   other than Paused; or it could not be read or was not found. What is all
   Healthy and Idle stays collapsed, with its counts.
<!-- pre-review: node-details demo-md -->
<!-- pre-review: node-details demo-mp -->
3. **The details and the keys.** A click on a row, or Enter, opens the details
   of its object over the tree: where it sits and why, its status, its facts,
   for a DevMachine a link to the details of Freelens, for a KubeadmConfig
   "Bootstrap data", with "Data Secret created" Yes and the name of the Secret,
   and "Kubeadm configuration", which counts what it sets and ends with
   "Content", "not shown", for a KubeadmConfigTemplate the second alone, and
   last the events about it: on a demo older than an hour they are often gone,
   and the deletion with kubectl of a worker Machine of `freelens-capi-md`,
   which its MachineDeployment replaces, brings new ones, about its MachineSet
   among others. Tab reaches the tree; Down and Up, Right and Left, Home, End,
   Page Up and Page Down move through it and expand or collapse; Escape closes
   the details, with the row of their object in view.
<!-- pre-review: cluster-tree demo-md -->
4. **The search and the refresh.** The search keeps the rows whose words hold
   the words searched, with those above them, and says how many nodes match;
   cleared, the tree is as it was. The refresh in the header reads the tree
   again.
<!-- pre-review: none, clusterctl -->
5. **The same tree from the tool of the project.** With the clusterctl of the
   walk of the Clusters, and the flags that show every object on a row of its
   own:

   ```sh
   state=~/.local/state/freelens-capi-extension
   CLUSTERCTL_DISABLE_VERSIONCHECK=true \
     "$state"/downloads/cluster-api/v1.15.1/clusterctl-linux-amd64 describe cluster freelens-capi-md \
     --show-machinesets --show-templates --show-resourcesets --echo --grouping=false \
     --kubeconfig "$state"/freelens-capi-management/kubeconfig
   ```

   Every row of an object that it prints is a row of the tree, under the same
   object; the tree adds what the tool leaves out, the ClusterClass, the
   MachineHealthChecks, the binding and the resources of the ClusterResourceSet.
<!-- pre-review: cluster-tree healthy -->
<!-- pre-review: node-details bootstrap-content -->
6. **Every state.** On the cluster of the definitions, the tree of the Cluster
   of each state shows what that state holds: the objects not found of
   `deleting`, the Paused of `paused`, the remediation of `remediation`, and,
   in `no-status`, an IPAddressClaim of the Cluster and its address under Other
   objects. The details of that claim show its pool, a link to the details of
   Freelens whose tooltip says that the tree does not read the pool, and its
   address, a button that selects the node of the IPAddress. In
   `bootstrap-content`, the details of the KubeadmConfigs whose data were not
   made say why, "The data could not be built from this configuration" for one
   and "The certificates of the Cluster could not be read or made" for another;
   the Machine of the first says "Failed to prepare spec.files: (the rest is not
   shown: it can quote a file)" in its conditions; and no word that starts with
   `never-shown-` shows anywhere.

## Walk through the Machines

The page of the Machines ([SPEC-0008](../specs/SPEC-0008-machines.md)) reads,
and writes nothing but the deletion of a Machine and its three marks, which the
icon Delete and the menu "More actions" in the toolbar of the details write once
you confirm them ([SPEC-0021](../specs/SPEC-0021-actions-on-machines.md)). No
step deletes a Machine or sets a mark. What each part shows is in
[DESIGN.md](DESIGN.md).

<!-- pre-review: sidebar demo -->
<!-- pre-review: machines demo -->
1. **The page.** In the sidebar of the cluster, "Cluster API", then
   "Machines", the third of its entries. Select `default` in the namespace
   filter: the page lists the control plane Machine and the two workers of
   `freelens-capi-md`, and the control plane Machine and the Machine of the
   MachinePool of `freelens-capi-mp`, by Cluster, then by role, then by name.
   Look at:
   - the Cluster, a link to its details on the page of the Clusters, and the
     role, Control plane or Worker;
   - the Node of each Machine, and the version of Kubernetes that it wants,
     with the one that its kubelet reports when the two differ;
   - the activities, the condition, the health that the Machine rests on, and
     the status, the headline of the message of `Ready`, each whole in its
     tooltip;
   - the search, which finds a Machine by its name, its Cluster, its Node or a
     word of its state, such as Healthy or Provisioning.
<!-- pre-review: machine-details demo-md -->
<!-- pre-review: machine-details demo-mp -->
2. **The details.** A click on a row, or Enter on a name that Tab reaches,
   opens the details of the extension, "Machine: `<name>`". Look at the status;
   the place, its Cluster, a button to its details, and its owner: the
   KubeadmControlPlane of the control plane Machine, a button to its details on
   the page of the control planes, the MachinePool of the Machine of
   `freelens-capi-mp`, a button to its details on the page of the MachinePools,
   and the MachineSet of a worker of `freelens-capi-md`, a button to its details
   on the page of the MachineSets; the Node, its addresses and what it reports,
   "More" for the rest, and the copy of the provider ID;
   the versions, wanted and reported; the certificates of the control plane
   Machine, the time left before they expire and the threshold of its
   KubeadmControlPlane; the bootstrap object, whose KubeadmConfig is a button
   to its node in the tree of the Cluster, never the details of Freelens; the
   infrastructure machine, whose DevMachine is a link to the details of
   Freelens at the version of its contract, over those of the extension; the
   readiness gates of the control plane Machine and the conditions; and last
   the events about the Machine, as in the details of a Cluster. Escape, the
   close icon, or a click outside closes them, with the focus back on the name.
<!-- pre-review: machines demo-md -->
3. **The Machines of a Cluster.** In the details of `freelens-capi-md`, on the
   page of the Clusters, the row List of the workers opens the page of the
   Machines with the Machines of that Cluster alone, those of its control plane
   included, and the chip "Cluster freelens-capi-md" in its header; that of the
   control plane opens it with the Machines of the KubeadmControlPlane alone,
   under the chip "KubeadmControlPlane `<name>`". The tooltip of each button
   says which. A click on a chip, or Enter or Space on it, removes the filter;
   Back brings it back.
<!-- pre-review: host-details demo-md -->
4. **The details of Freelens.** Freelens keeps its own list and details of the
   Machines, which open from the definition `machines.cluster.x-k8s.io`, under
   "Custom Resources", "Definitions", or from the command palette. In its
   details of a Machine, the panel of the extension follows the metadata of
   Freelens, before its own section of the resource and the events, with the
   sections of the details of the extension but for the events, which Freelens
   lists there itself.
<!-- pre-review: none, kubectl -->
5. **The same Machines from kubectl.** With the kubeconfig of the demo:

   ```sh
   state=~/.local/state/freelens-capi-extension
   kubectl get machines.cluster.x-k8s.io --namespace default --output wide \
     --kubeconfig "$state"/freelens-capi-management/kubeconfig
   ```

   Each Machine, its Cluster, its Node, its provider ID, its phase and its
   version are those of the list and of the details.
<!-- pre-review: machines every-state -->
<!-- pre-review: machine-details machine-states -->
6. **Every state.** On the cluster of the definitions, as in step 5 of the walk
   of the Clusters, with the namespaces of the states selected: the Machines of
   every state, and in `freelens-capi-machine-states` five Machines in states
   that the demo does not reach: two control plane Machines whose certificates
   expire inside the threshold of their KubeadmControlPlane or have expired,
   Not up to date; a worker whose kubelet reports the version before the one
   wanted, Updating; a worker whose Node is gone; and a worker whose drain is
   in progress, held by two Pods, with the stages of its deletion.
<!-- pre-review: machine-details demo-md -->
<!-- pre-review: machine-details health-check-states -->
7. **The marks.** Back on the demo, open the details of the control plane
   Machine of `freelens-capi-md` and press "More actions", in the toolbar beside
   the icon Delete. "Force remediation" is off, and says under it "It is the only
   Machine of its control plane, which cannot replace it."; a click on it does
   nothing, and the menu stays. Escape closes the menu and leaves the details
   open. In the details of a worker of the same Cluster, which a health check
   watches, "Force remediation" opens its confirmation: read what happens then,
   and that it asks for the name of the Machine, and press Cancel, which writes
   nothing. On the cluster of the definitions, the details of
   `freelens-capi-health-check-states-workers-h8wqj` have the row Marks in the
   place, "Left out by its health checks", and their menu offers "Stop skipping
   remediation".

Two checks of the review have no step here, since each writes to a workload
cluster of the demo, which no command of this walk does: the Node section of a
Machine before and after its Node is deleted with `kubectl` in the workload
cluster, and the deletion of a Machine with a Pod that a PodDisruptionBudget
holds, with what the Deletion section says of it. The review makes them from
SPEC-0008, "Manual verification", and records their result there.

## Walk through the MachineDeployments and the MachineSets

The two pages
([SPEC-0009](../specs/SPEC-0009-machine-deployments-and-machine-sets.md)) read,
and write nothing but what a button of the details writes once you confirm it:
Scale the number
([SPEC-0018](../specs/SPEC-0018-ground-rules-and-scaling.md)), Restart rollout
the date of a MachineDeployment
([SPEC-0020](../specs/SPEC-0020-restarting-a-rollout.md)), and Pause rollouts and
Resume rollouts its `spec.paused`
([SPEC-0019](../specs/SPEC-0019-pause-and-resume.md)). The MachineDeployment of
the demo has its number from the topology of its Cluster, so its button Scale
writes there, in the Cluster. That topology sets no date, so Restart rollout writes
on the MachineDeployment itself; where a topology sets one, that button writes in
the Cluster and not on the MachineDeployment. No step asks for a scaling or for a
restart. What each part shows is in
[DESIGN.md](DESIGN.md). Steps 6 to 8 write to the demo cluster with the tools of
the project, step 7 with its button too, so that the pages have something to
follow.

<!-- pre-review: sidebar demo -->
<!-- pre-review: machine-deployments demo -->
1. **The page of the MachineDeployments.** In the sidebar of the cluster,
   "Cluster API", then "Workers", a group that a click expands, then "Machine
   Deployments", its first entry. Select `default` in the namespace filter: the
   page lists the one MachineDeployment of the demo, that of `freelens-capi-md`.
   Over the page, the group is one tab, "Workers", which opens this page from
   any other.
   Look at:
   - the Cluster, a link to its details on the page of the Clusters;
   - the Replicas, the available of the desired, `2/2` once both workers are up:
     its tooltip gives every counter, in Machines, and says that the topology of
     its Cluster sets the number asked;
   - the column Up to date, the up-to-date Machines of the desired, and the
     version;
   - the Activity, Idle while nothing changes, the Condition and the Status,
     each whole in its tooltip;
   - the search, which finds a MachineDeployment by its name, its Cluster, its
     version or a word of its state.
<!-- pre-review: machine-deployment-details demo-md -->
2. **The details of a MachineDeployment.** A click on the row, or Enter on the
   name that Tab reaches, opens the details of the extension,
   "MachineDeployment: `<name>`". Look at the status; the place, its Cluster and
   its name in the topology; the replicas, each counter with what it counts in
   its tooltip, "set by the topology of its Cluster" a button to that Cluster;
   the versions, wanted and reported; the Rollout, with the strategy as the
   project writes it and the table of its MachineSets, each with its revision,
   Current or Old, and the count of its Machines; the Machines, a button to the
   page of the Machines; the template, whose KubeadmConfigTemplate is a button
   to its node in the tree of the Cluster and whose DevMachineTemplate is a link
   to the details of Freelens; the remediation and its bound; the conditions;
   and last the events about the MachineDeployment, as in the details of a
   Cluster. Escape, the close icon, or a click outside closes them, with the
   focus back on the name.
<!-- pre-review: machine-sets demo -->
<!-- pre-review: machine-set-details demo-md -->
3. **The MachineSets.** "Machine Sets", the next entry of "Workers", lists the
   MachineSet of that MachineDeployment, with the name of the MachineDeployment
   that controls it, a link to its details, and its revision with the word
   Current. Its details, "MachineSet: `<name>`", have the sections of those of
   the MachineDeployment but the Rollout, with its owner and its revision in the
   place, "set by its MachineDeployment" beside the number asked, then the button
   Scale, off, whose tooltip sends you to the MachineDeployment, and under the
   template who writes it.
<!-- pre-review: none, the pages under a chip, which the walk opens on the cluster of the definitions -->
4. **Those of a Cluster, and the Machines of each.** In the details of
   `freelens-capi-md`, on the page of the Clusters, the row List of the workers
   opens each of the two pages with the objects of that Cluster alone, and the
   chip "Cluster freelens-capi-md" in its header. In the details of the
   MachineDeployment, the count of its Machines opens the page of the Machines
   with its two workers alone, under the chip "MachineDeployment `<name>`"; the
   count in a row of its MachineSets, and that in the details of a MachineSet,
   open it with the Machines of that MachineSet. A click on a chip, or Enter or
   Space on it, removes the filter; Back brings it back.
<!-- pre-review: none, kubectl and clusterctl -->
5. **The same objects from the tools of the project.** With the kubeconfig of
   the demo and the clusterctl of the walk of the Clusters:

   ```sh
   state=~/.local/state/freelens-capi-extension
   config="$state"/freelens-capi-management/kubeconfig
   kubectl get machinedeployments.cluster.x-k8s.io,machinesets.cluster.x-k8s.io \
     --namespace default --output wide --kubeconfig "$config"
   CLUSTERCTL_DISABLE_VERSIONCHECK=true \
     "$state"/downloads/cluster-api/v1.15.1/clusterctl-linux-amd64 describe cluster freelens-capi-md \
     --show-machinesets --kubeconfig "$config"
   ```

   The counters and the versions are those of the lists and of the details. The
   MachineDeployments have two columns AVAILABLE: the first is the condition,
   the second the count. The MachineSets that clusterctl prints under the
   MachineDeployment are those of its section Rollout.
<!-- pre-review: none, a rollout, which the session of the MachineDeployments on the real project starts -->
6. **A rollout, followed to its end.** With the details of the MachineDeployment
   open, in the shell of step 5:

   ```sh
   md="$(kubectl get machinedeployments.cluster.x-k8s.io --namespace default \
     --selector cluster.x-k8s.io/cluster-name=freelens-capi-md \
     --output jsonpath='{.items[0].metadata.name}' --kubeconfig "$config")"
   CLUSTERCTL_DISABLE_VERSIONCHECK=true \
     "$state"/downloads/cluster-api/v1.15.1/clusterctl-linux-amd64 alpha rollout restart \
     "machinedeployment/$md" --namespace default --kubeconfig "$config"
   ```

   With no reload, the activity becomes Rolling out, with how long it has been;
   the table of the Rollout gains a MachineSet with the next revision and the
   word Current, the one before it turns Old, and the counters and the column Up
   to date move until every Machine is up to date. Follow it in the list of the
   MachineSets too, and in the page of the Machines under the chip of each
   MachineSet. At its end the old MachineSet is gone from the table and from its
   page, and the MachineDeployment is Idle. The two workers of
   `freelens-capi-md` have new names from then on.
<!-- pre-review: none, the pause of a rollout, a write of the manual verification of SPEC-0009 -->
7. **The rollouts paused.** Start another rollout with the last command of step
   6, and pause it before it ends, with the button Pause rollouts of the row
   Rollouts in its details, once you confirm it, or with:

   ```sh
   kubectl patch machinedeployments.cluster.x-k8s.io "$md" --namespace default \
     --type merge --patch '{"spec":{"paused":true}}' --kubeconfig "$config"
   ```

   While its Machines differ from the spec, the activity is Rollout paused, and
   the Status says "Paused by spec.paused of this MachineDeployment. The
   rollouts stop, and the object still scales."; the row Rollouts of the section
   Rollout reads "paused by spec.paused". Its button, which is Resume rollouts
   now, or the same command with `false` in the place of `true`, lets the rollout
   go on to its end; at rest the row reads "not paused". clusterctl refuses to
   restart a MachineDeployment that is paused, so start the rollout first.
<!-- pre-review: none, a scale, a write of the manual verification of SPEC-0009 -->
8. **A scale, through the topology.** The number of the workers is a field of
   the Cluster:

   ```sh
   kubectl patch clusters.cluster.x-k8s.io freelens-capi-md --namespace default \
     --type json --kubeconfig "$config" --patch \
     '[{"op":"replace","path":"/spec/topology/workers/machineDeployments/0/replicas","value":3}]'
   ```

   The row Desired becomes 3, still "set by the topology of its Cluster", and
   the activity Scaling up while Current is below it, in the MachineDeployment
   and in its MachineSet, with no new MachineSet, since a scale rolls nothing
   out. The same command with 2 brings the demo back, through Scaling down.
<!-- pre-review: machine-deployments every-state -->
<!-- pre-review: machine-deployment-details rollout-states -->
<!-- pre-review: machine-sets every-state -->
<!-- pre-review: machine-set-details rolling-out -->
<!-- pre-review: host-details healthy -->
9. **Every state.** On the cluster of the definitions, as in step 5 of the walk
   of the Clusters, with the namespaces of the states selected: the
   MachineDeployments and the MachineSets of every state. In
   `freelens-capi-rollout-states`, three MachineDeployments in states that the
   demo does not hold: one under `OnDelete`, whose rollout waits for someone to
   delete its Machines; one with its rollouts paused; and one whose strategy and
   whose bound of the remediations are percentages, with the bounds of an
   autoscaler. In `freelens-capi-rolling-out`, a rollout halfway, with its two
   MachineSets; in `freelens-capi-scaling-up-held`, a scale up that the checks
   of the project hold, with their message; and in
   `freelens-capi-machine-without-node`, a MachineSet that no MachineDeployment
   controls, Stand-alone. Freelens keeps its own details of the two kinds, from
   the definitions `machinedeployments.cluster.x-k8s.io` and
   `machinesets.cluster.x-k8s.io`, under "Custom Resources", "Definitions": the
   panel of the extension follows the metadata of Freelens in them, with no
   events of its own, since Freelens lists them there itself.

## Walk through the MachinePools

The page of the MachinePools ([SPEC-0010](../specs/SPEC-0010-machine-pools.md))
reads, and writes nothing but the number that the button Scale of the details
writes once you confirm it
([SPEC-0018](../specs/SPEC-0018-ground-rules-and-scaling.md)). The MachinePool of
the demo has its number from the topology of its Cluster, so the button writes
there, in the Cluster. No step asks for it.
What each part shows is in [DESIGN.md](DESIGN.md).

<!-- pre-review: sidebar demo -->
<!-- pre-review: machine-pools demo -->
1. **The page.** In the sidebar of the cluster, "Cluster API", then
   "Workers", then "Machine Pools". Select `default` in the namespace filter:
   the page lists the one MachinePool of the demo, that of `freelens-capi-mp`.
   Look at:
   - the Replicas, `0/1`, the available of the desired: its tooltip gives every
     counter, in Machines, since the development provider keeps a Machine for
     each instance, and says that the topology of its Cluster sets the number
     asked;
   - the Nodes, 1, the number of its node references, with their names in the
     tooltip, and the version;
   - the Condition, Unhealthy, which comes from its Machine, whose Node never
     becomes ready with no network add-on, and the Status, the count that it
     rests on;
   - the search, which finds a MachinePool by its name, its Cluster, one of its
     Nodes, a provider ID or a word of its state.
<!-- pre-review: machine-pool-details demo-mp -->
2. **The details.** A click on the row, or Enter on the name that Tab reaches,
   opens the details of the extension, "MachinePool: `<name>`". Look at the
   status, with the issue of its Machine, whose name is a button to the details
   of that Machine; the place, its Cluster and its name in the topology; the
   replicas, each counter with what it counts in its tooltip; the Nodes, whose
   names are text, since they are objects of the workload cluster, each with
   its copy; the Machines, a button to the page of the Machines with those of
   this MachinePool alone, under a chip that removes the filter; the versions,
   wanted and reported; the bootstrap config, a button to its node in the tree
   of the Cluster; the infrastructure pool, a link to the details of Freelens;
   the template of its Machines; the provider IDs, closed until "Show the
   provider IDs"; the conditions; and last the events about the MachinePool, as
   in the details of a Cluster. Escape, the close icon, or a click outside
   closes them, with the focus back on the name.
<!-- pre-review: none, the page with the filter by Cluster, which the walk opens on the cluster of the definitions -->
3. **The MachinePools of a Cluster.** In the details of `freelens-capi-mp`, on
   the page of the Clusters, "1 MachinePool" opens this page with the
   MachinePools of that Cluster alone, and the chip "Cluster freelens-capi-mp"
   in its header. A click on the chip, or Enter or Space on it, removes the
   filter; Back brings it back.
<!-- pre-review: none, kubectl -->
4. **The same MachinePool from kubectl.** With the kubeconfig of the demo:

   ```sh
   state=~/.local/state/freelens-capi-extension
   kubectl get machinepools.cluster.x-k8s.io --namespace default --output wide \
     --kubeconfig "$state"/freelens-capi-management/kubeconfig
   ```

   Its Cluster, its counters and its version are those of the list and of the
   details.
<!-- pre-review: machine-pools every-state -->
<!-- pre-review: machine-pool-details machine-pool-states -->
<!-- pre-review: host-details machine-pools -->
5. **Every state.** On the cluster of the definitions, as in step 5 of the walk
   of the Clusters, with the namespaces of the states selected: the
   MachinePools of every state, and in `freelens-capi-pool-states` eight in
   states that the demo does not hold: one that scales up; one whose replicas
   something outside Cluster API sets, with the bounds of an autoscaler; one
   that reports two versions; one of 30 replicas, whose details list 20 Nodes
   and then "Show 10 more"; one that is deleting, with no health; one paused by
   its own annotation; one whose instances are not there yet, whose bootstrap
   data the user gave in a Secret, which the view names and never reads; and
   one whose provider keeps Machines and has made none. In
   `freelens-capi-pool-without-machines`, a MachinePool whose provider keeps no
   Machines, Unknown, with why. Freelens keeps its own details of the
   MachinePools, from the definition `machinepools.cluster.x-k8s.io`, under
   "Custom Resources", "Definitions": the panel of the extension follows the
   metadata of Freelens in them, with no events of its own, since Freelens lists
   them there itself.

## Walk through the control planes

The page of the control planes
([SPEC-0011](../specs/SPEC-0011-control-planes.md)) writes nothing by itself;
what each part shows is in [DESIGN.md](DESIGN.md). In the details of a
KubeadmControlPlane two buttons write once you confirm them: "Restart rollout"
([SPEC-0020](../specs/SPEC-0020-restarting-a-rollout.md)), and "Scale"
([SPEC-0018](../specs/SPEC-0018-ground-rules-and-scaling.md)), which for those of
the demo writes in the topology of the Cluster. The restart writes there only where
the topology sets the date, which those of the demo do not. With a number typed, and before
you confirm, Scale sends the control plane a dry run, which stores nothing. No
step asks for either: step 5 starts a rollout with the tool of the project.

<!-- pre-review: sidebar demo -->
<!-- pre-review: control-planes demo -->
1. **The page.** In the sidebar of the cluster, "Cluster API", then "Control
   Planes". Select `default` in the namespace filter: the page lists the
   KubeadmControlPlanes of `freelens-capi-md` and of `freelens-capi-mp`. Look
   at:
   - the Cluster, a button to its details, and the Kind, since the page lists
     the control planes of every provider that a Cluster names;
   - the Replicas, the available of the desired, with every counter in the
     tooltip, and the version;
   - Initialized, Yes for both, and the activities;
   - the Condition, Healthy for `freelens-capi-md`, and the Status, the first
     line of the message of `Available`, whole in the tooltip, or its reason
     where it has no message, as when it is `True`;
   - the search, which finds a control plane by its name, its Cluster, its kind,
     a word of its state or an issue of its health.
<!-- pre-review: control-plane-details demo-md -->
2. **The details.** A click on the row of `freelens-capi-md`, or Enter on the
   name that Tab reaches, opens the details of the extension,
   "KubeadmControlPlane: `<name>`". Look at the status; the place, its Cluster,
   its topology and "Made from", a button to the details of the
   KubeadmControlPlaneTemplate that the class names; the replicas; the Members,
   with the health of etcd and of the components, then a row for its Machine,
   whose name is a button to its details, with the state of its API server, of
   its other components and of its etcd member; "Machines", a button to the
   page of the Machines with those of this control plane alone, under a chip
   that removes the filter; the rollout, the remediation and the versions; the
   certificates, with their expiry; the template, whose kubeadm configuration
   is "not shown"; the conditions; and last the events about the control plane,
   as in the details of a Cluster. Escape, the close icon, or a click outside
   closes them, with the focus back on the name.
<!-- pre-review: none, the filter by Cluster, which the walk opens on the cluster of the definitions, and clusterctl -->
3. **The same control plane from the tools of the project.** With the clusterctl
   of the walk of the Clusters and the kubeconfig of the demo:

   ```sh
   state=~/.local/state/freelens-capi-extension
   kubectl get kubeadmcontrolplanes.controlplane.cluster.x-k8s.io --namespace default \
     --kubeconfig "$state"/freelens-capi-management/kubeconfig
   CLUSTERCTL_DISABLE_VERSIONCHECK=true \
     "$state"/downloads/cluster-api/v1.15.1/clusterctl-linux-amd64 describe cluster freelens-capi-md \
     --kubeconfig "$state"/freelens-capi-management/kubeconfig
   ```

   The counters and the version are those of the list and of the details, and
   the row of the control plane that `clusterctl` prints has the counters of its
   details.
<!-- pre-review: control-planes every-state -->
<!-- pre-review: control-plane-details machine-states -->
<!-- pre-review: control-plane-details control-plane-remediating -->
<!-- pre-review: host-details healthy -->
4. **Every state.** On the cluster of the definitions, as in step 5 of the walk
   of the Clusters, with the namespaces of the states selected: the control
   planes of every state, with those of a KamajiControlPlane beside those of
   kubeadm. In `freelens-capi-control-plane-remediating` one of three Machines
   is down and its remediation waits for its next retry; in
   `freelens-capi-control-plane-single` the one Machine cannot be remediated; in
   `freelens-capi-control-plane-external-etcd` the row etcd says "not managed by
   this control plane", and the Members have no column of etcd; and in
   `freelens-capi-machine-states` the certificates of two members are inside the
   threshold. In a narrow drawer the table of the Members leaves out its
   reasons first, and at last scrolls in a box of its own. In the details of
   Freelens of a
   KubeadmControlPlane, from the definition
   `kubeadmcontrolplanes.controlplane.cluster.x-k8s.io`, the panel of the
   extension follows the metadata of Freelens, without the events, which
   Freelens lists there itself.
<!-- pre-review: none, the rollout, which clusterctl starts on the control plane of the demo -->
5. **A rollout, followed to its end.** On the demo cluster, the tool of the
   project asks for a new Machine in the place of the one of the control plane
   of `freelens-capi-md`:

   ```sh
   state=~/.local/state/freelens-capi-extension
   name=$(kubectl get kubeadmcontrolplanes.controlplane.cluster.x-k8s.io --namespace default \
     --selector cluster.x-k8s.io/cluster-name=freelens-capi-md --output jsonpath='{.items[0].metadata.name}' \
     --kubeconfig "$state"/freelens-capi-management/kubeconfig)
   CLUSTERCTL_DISABLE_VERSIONCHECK=true \
     "$state"/downloads/cluster-api/v1.15.1/clusterctl-linux-amd64 alpha rollout restart \
     "kubeadmcontrolplane/$name" --namespace default \
     --kubeconfig "$state"/freelens-capi-management/kubeconfig
   ```

   Keep the details of that control plane open for the minutes that it takes.
   In the section Rollout the row "Rollout after", which read "not set", reads
   the instant of the command with "passed: 0 of 1 Machine created since", and
   the section gains "Not up to date", the Machine to replace with the reason;
   the activities say Rolling out; the Members gain a second Machine, whose etcd
   and components come up one after the other, and then lose the first. What
   holds a step is in the messages of the Status, while the control plane scales
   up or down, and as written: the view adds no sentence of its own, also while
   the control plane has exactly the Machines asked. After it the Machine and
   its Node have new names, and the certificates of the new Machine an expiry of
   their own. The row "Rollout after" keeps the instant, as the spec of the
   control plane does, and ends in "1 of 1 Machine created since".

## Walk through the ClusterClasses

The page of the ClusterClasses
([SPEC-0012](../specs/SPEC-0012-cluster-classes.md)) and the section Topology
of the details of a Cluster read and write nothing; what each part shows is in
[DESIGN.md](DESIGN.md).

<!-- pre-review: sidebar demo -->
<!-- pre-review: cluster-classes demo -->
1. **The page.** In the sidebar of the cluster, "Cluster API", then
   "Platform", then "Cluster Classes". Select `default` in the namespace filter:
   the page lists the one ClusterClass of the demo, `quick-start`. Look at:
   - the Clusters, 2, a button: a click opens the page of the Clusters with
     those of this class alone, under the chip "ClusterClass quick-start",
     which a click, or Enter or Space on it, removes; its tooltip gives their
     health, their names and the namespaces where they were counted;
   - the kinds of its templates of the infrastructure and of the control plane,
     and the number of its classes of workers, each whole in its tooltip;
   - the Condition, the health of the class, which follows its
     `VariablesReady`, the Status and the activities;
   - the search, which finds a ClusterClass by its name, its namespace, the
     name of a template or a word of its state.
<!-- pre-review: cluster-class-details demo -->
2. **The details.** A click on the row, or Enter on the name that Tab reaches,
   opens the details of the extension, "ClusterClass: `<name>`". Look at the
   status; the Clusters that use the class, with the version that each asks;
   the versions of Kubernetes that the class allows; the templates of the
   infrastructure, of the control plane and of each class of workers, with the
   Clusters that use it; the variables, with their schema and whether they are
   required; the patches, with the templates that each applies to; the
   conditions; and last the events about the ClusterClass, as in the details of
   a Cluster. The tables of the variables and of the patches scroll sideways in
   a box of their own when the drawer is narrow. Escape, the close icon, or a
   click outside closes the details, with the focus back on the name.
<!-- pre-review: cluster-details demo-md -->
<!-- pre-review: cluster-details demo-mp -->
3. **The topology of a Cluster.** In the details of `freelens-capi-md`, on the
   page of the Clusters, the section Topology: the class, a button to its
   details, with its health; Reconciled; the version asked; the control plane
   and each entry of the workers, with the version of its object; the
   variables that the Cluster sets, by name. In those of `freelens-capi-mp` the
   entry of the workers is a MachinePool.
<!-- pre-review: none, kubectl -->
4. **The same class from kubectl.** With the kubeconfig of the demo:

   ```sh
   state=~/.local/state/freelens-capi-extension
   kubectl get clusterclasses.cluster.x-k8s.io --namespace default \
     --kubeconfig "$state"/freelens-capi-management/kubeconfig
   kubectl get clusters.cluster.x-k8s.io --namespace default \
     --output custom-columns='NAME:.metadata.name,CLASS:.spec.topology.classRef.name,VERSION:.spec.topology.version' \
     --kubeconfig "$state"/freelens-capi-management/kubeconfig
   ```

   The age is that of the list, whose Condition is Healthy while Variables Ready
   is True; the Clusters of the class and the version that each asks are those of
   its details.
<!-- pre-review: cluster-classes every-state -->
<!-- pre-review: cluster-class-details topology-states -->
<!-- pre-review: cluster-details topology-states -->
<!-- pre-review: host-details healthy -->
5. **Every state.** On the cluster of the definitions, as in step 5 of the walk
   of the Clusters, with the namespaces of the states selected: the
   ClusterClasses of every state, those of `freelens-capi-topology-states` in
   states that the demo does not reach, among them a class whose variables a
   runtime extension did not return, one with two definitions of a variable in
   conflict, one with every section and one whose generation was not observed
   yet; and the section Topology of the Cluster of that namespace and of those
   of the other states whose names start with `topology-`: a topology whose
   reconcile fails, an upgrade that a hook blocks, one whose entries are held
   or deferred, and one that has just started, with five MachineDeployments
   that wait for the control plane. In the details of Freelens of a class, from
   the definition `clusterclasses.cluster.x-k8s.io`, the panel of the extension
   follows the metadata of Freelens, without the events, which Freelens lists
   there itself.
<!-- pre-review: none, the upgrade, which pnpm e2e:upgrade makes on a workload cluster of its own -->
6. **An upgrade, followed to its end.** On the demo cluster, a command makes a
   workload cluster of its own, `freelens-capi-upgrade`, in a namespace of the
   same name, at the version to upgrade from, and changes nothing else:

   ```sh
   pnpm e2e:upgrade start
   pnpm e2e:upgrade defer
   pnpm e2e:upgrade ask
   ```

   Select `freelens-capi-upgrade` in the namespace filter, which step 1 left at
   `default`, and open the details of that Cluster on the page of the Clusters.
   After `ask`, the section Topology says that the upgrade is on, with the stage
   of each part: the control plane in progress, then done; the MachineDeployment
   not yet, with the mark `defer-upgrade`, since the second command holds it.
   Then remove the annotation, follow the MachineDeployment in progress and then
   done, with Reconciled back to Yes, and remove the cluster:

   ```sh
   pnpm e2e:upgrade resume
   pnpm e2e:upgrade end
   ```

   In the place of `ask`, the upgrade can be asked in the app: press Upgrade in
   the row Version asked of the section Topology, type the version that `ask`
   would write, `workloadKubernetesVersion` of `e2e/environment/pins.json`, read
   the plan, tick the box and confirm. With the annotation of `defer` there, the
   confirmation says that the MachineDeployment stays at its version. The version
   cannot go back once it is asked.

   Without `defer`, the same upgrade goes on by itself after `ask`.
   `pnpm demo:down` removes the workload cluster too.

## Walk through the health checks and the drain rules

The page of the health checks, that of the drain rules and their details
([SPEC-0013](../specs/SPEC-0013-health-checks-and-drain-rules.md)) read and
write nothing, and read no Node, no Pod and no request of a remediation; what
each part shows is in [DESIGN.md](DESIGN.md).

<!-- pre-review: sidebar demo -->
<!-- pre-review: machine-health-checks demo -->
1. **The page of the health checks.** In the sidebar of the cluster, "Cluster
   API", then "Machine Rules", then "Machine Health Checks". Select `default` in
   the namespace filter: the page lists the checks that the topologies of the
   demo made, one for the control plane of each Cluster and one for the workers
   of `freelens-capi-md`.
   Look at:
   - the Targets, `2 of 2 healthy` for the workers of `freelens-capi-md`, and
     the Unhealthy, whose tooltip names the Machines: the check of the control
     plane of `freelens-capi-mp` counts its Machine there some minutes after the
     demo is up, since that Cluster has no network add-on;
   - the Remediation, `Allowed`, whose tooltip ends with the condition of the
     check;
   - the Condition, the health of the check, and the activity;
   - the search, which finds a check by its name, by the name of a Machine that
     it watches or by a word of its state.
<!-- pre-review: machine-health-check-details demo -->
2. **The details of a health check.** A click on the row, or Enter on the name
   that Tab reaches, opens the details of the extension, "MachineHealthCheck:
   `<name>`". For the check of the workers of `freelens-capi-md`, look at the
   place, which says that the topology of its Cluster created it and where its
   values are set; the targets, with "2 Machines" that opens the page of the
   Machines with those alone, under a chip that names the check; "No target is
   unhealthy."; the remediation, by the owner of each Machine; the checks, the
   conditions of a Node and of a Machine that make one unhealthy and for how
   long; the conditions; and last the events. Escape, the close icon, or a click
   outside closes the details, with the focus back on the name.
<!-- pre-review: machine-drain-rules demo -->
3. **The page of the drain rules.** "Machine Rules", then "Machine Drain Rules":
   the demo has none, and the page says so, with what a drain does without one:
   every Pod that it evicts has the order 0.
<!-- pre-review: none, kubectl -->
4. **The same from kubectl.** With the kubeconfig of the demo:

   ```sh
   state=~/.local/state/freelens-capi-extension
   kubectl get machinehealthchecks.cluster.x-k8s.io --namespace default \
     --kubeconfig "$state"/freelens-capi-management/kubeconfig
   kubectl get machinedrainrules.cluster.x-k8s.io --namespace default \
     --kubeconfig "$state"/freelens-capi-management/kubeconfig
   ```

   The names, the Clusters and the counts of the targets are those of the page.
<!-- pre-review: machine-health-checks every-state -->
<!-- pre-review: machine-health-check-details health-check-states -->
<!-- pre-review: machine-drain-rules every-state -->
<!-- pre-review: machine-drain-rule-details health-check-states -->
<!-- pre-review: host-details health-check-states -->
5. **Every state.** On the cluster of the definitions, as in step 5 of the walk
   of the Clusters, with the namespaces of the states selected: the checks of
   every state, those of `freelens-capi-health-check-states` in states that the
   demo does not reach, among them one at the bound of its limit, one above it,
   whose remediation is not allowed, one with an external remediation, one
   paused and one whose selector matches no Machine; and the rules of that
   namespace, among them one of each behavior and, last, `40-drain-rest`, whose
   details name the rules that are tried before it. A click on the Machines of a rule
   opens the page of the Machines with those that it applies to, and the details
   of a Machine there name its health checks and its drain rules. In the details
   of Freelens of a check, from the definition
   `machinehealthchecks.cluster.x-k8s.io`, the panel of the extension follows
   the metadata of Freelens, without the events, which Freelens lists there
   itself.

## Walk through the providers

The page of the providers and the details of a provider
([SPEC-0016](../specs/SPEC-0016-providers.md)) read and write nothing; what each
part shows is in [DESIGN.md](DESIGN.md).

<!-- pre-review: sidebar demo -->
<!-- pre-review: providers demo -->
1. **The page.** In the sidebar of the cluster, "Cluster API", then
   "Platform", then "Providers". Select `default` in the namespace filter: the
   page lists the six providers that `clusterctl init` installed, `cluster-api`,
   `bootstrap-kubeadm`, `control-plane-kubeadm`, `infrastructure-docker`,
   `ipam-in-cluster` and `runtime-extension-test-extension`, whatever the filter
   selects. Look at:
   - the version and the namespace of each, those of its entry in the inventory
     of `clusterctl`, and Recorded by, "clusterctl";
   - the Clusters that each serves in the namespaces selected, 2, with their
     names in the tooltip, and N/A for `ipam-in-cluster` and
     `runtime-extension-test-extension`, which no Cluster names;
   - the Controller, Available;
   - Activity and Condition, N/A, since `clusterctl` records no status: they are
     for the providers that the Cluster API Operator installs, which the demo
     does not run;
   - the search, which finds a provider by its name, its type, its version, a
     kind of its definitions or the name of a Cluster that it serves.
<!-- pre-review: provider-details demo -->
2. **The details.** A click on the row of `infrastructure-docker`, or Enter on
   the name that Tab reaches, opens the details of the extension, titled with
   that name. Look at the summary; the Deployment of its controller, a link to
   its details in Freelens; its entry in the inventory; its kinds, with the
   versions that each serves, where a kind that has a page in the extension
   opens it; and the two Clusters that it serves, each a link to its details.
   There is no section "Install and upgrade", which is for an object of the
   operator, and no events, since a provider is no one object. Escape, the close
   icon, or a click outside closes the details, with the focus back on the name.

## Walk through the ClusterResourceSets

The page of the ClusterResourceSets
([SPEC-0014](../specs/SPEC-0014-bootstrap-and-add-ons.md)) and the section
Add-ons of the details of a Cluster read and write nothing, and read no Secret
and no ConfigMap; what each part shows is in [DESIGN.md](DESIGN.md).

<!-- pre-review: sidebar demo -->
<!-- pre-review: cluster-resource-sets demo -->
1. **The page.** In the sidebar of the cluster, "Cluster API", then
   "Platform", then "Cluster Resource Sets". Select `default` in the namespace
   filter: the page lists the one ClusterResourceSet of the demo, `cni-kindnet`,
   which applies the network add-on. Look at:
   - the Clusters, `1 of 1`: it reaches `freelens-capi-md` alone, the Cluster
     with the label `cni: kindnet`, and its one resource is applied there;
   - the Resources, 1, whose tooltip names the ConfigMap, and the Strategy,
     `ApplyOnce`;
   - the Condition, Healthy, the Status and the activity;
   - the search, which finds a set by its name, by the name of a Cluster that it
     reaches, by that of a resource or by a word of its state.
<!-- pre-review: cluster-resource-set-details demo -->
2. **The details.** A click on the row, or Enter on the name that Tab reaches,
   opens the details of the extension, "ClusterResourceSet: `<name>`". Look at
   the status; the selector, `cni=kindnet`, and what the strategy means for a
   Cluster already served; the table of the Clusters, `freelens-capi-md`
   Selected, `1 of 1`, with the age of its last try and a line for the
   ConfigMap, applied, and under the table `freelens-capi-mp`, not selected; the
   resource, applied to 1 of 1 Cluster, a text and no link; the conditions; and
   last the events. The name of the Cluster opens its details, and "tree" the
   node of the set in its tree, with the same sections for that Cluster alone.
   Escape, the close icon, or a click outside closes the details, with the focus
   back on the name.
<!-- pre-review: cluster-details demo-md -->
<!-- pre-review: cluster-details demo-mp -->
3. **The add-ons of a Cluster.** In the details of `freelens-capi-md`, on the
   page of the Clusters, the section Add-ons, before the conditions: a button,
   "1 ClusterResourceSet", which opens the page of step 1 under the chip
   "Cluster freelens-capi-md"; a click, or Enter or Space on the chip, removes
   it. In those of `freelens-capi-mp`, which has no network add-on, it is a
   text: no ClusterResourceSet of its namespace selects it.
<!-- pre-review: none, kubectl -->
4. **The same from kubectl.** With the kubeconfig of the demo:

   ```sh
   state=~/.local/state/freelens-capi-extension
   kubectl get clusterresourcesets.addons.cluster.x-k8s.io --namespace default \
     --kubeconfig "$state"/freelens-capi-management/kubeconfig
   kubectl get clusterresourcesetbindings.addons.cluster.x-k8s.io --namespace default \
     --output custom-columns='CLUSTER:.spec.clusterName,SETS:.spec.bindings[*].clusterResourceSetName,APPLIED:.spec.bindings[*].resources[*].applied' \
     --kubeconfig "$state"/freelens-capi-management/kubeconfig
   ```

   The age is that of the list; the one binding is that of `freelens-capi-md`,
   with the set and `true` for its resource, as the table of the Clusters says.
<!-- pre-review: cluster-resource-sets every-state -->
<!-- pre-review: cluster-resource-set-details healthy -->
<!-- pre-review: cluster-resource-set-details paused -->
<!-- pre-review: cluster-resource-set-details provisioning -->
<!-- pre-review: host-details healthy -->
5. **Every state.** On the cluster of the definitions, as in step 5 of the walk
   of the Clusters, with the namespaces of the states selected: the sets of the
   fixtures, among them that of `freelens-capi-provisioning`, whose last failure
   says that a workload cluster could not be reached. In the details of Freelens
   of a set, from the definition `clusterresourcesets.addons.cluster.x-k8s.io`,
   the panel of the extension follows the metadata of Freelens, without the
   events, which Freelens lists there itself.

## Walk through the IP addresses

The page of the IP addresses
([SPEC-0015](../specs/SPEC-0015-ip-addresses-and-runtime-extensions.md)) reads
and writes nothing: it lists the IPAddressClaims, the requests that an IPAM
provider answers with an IPAddress. The demo runs one, `in-cluster`, and nothing
there makes a claim until you do, in step 4; what each part shows is in
[DESIGN.md](DESIGN.md).

<!-- pre-review: sidebar demo -->
1. **The entry.** In the sidebar of the cluster, "Cluster API", then
   "Platform", then "IP Addresses", after the ClusterResourceSets.
<!-- pre-review: ip-addresses demo -->
2. **The page.** Select `default` in the namespace filter: the page says "No
   IPAddressClaims in the selected namespaces", and no notice stands over it.
<!-- pre-review: ip-addresses every-state -->
<!-- pre-review: ip-address-details ip-addresses -->
3. **Every state.** On the cluster of the definitions, as in step 5 of the walk
   of the Clusters, with the namespace `freelens-capi-ip-addresses` selected: a
   claim in each state. Look at:
   - the claims that wait first, the oldest first, with Provisioning and since
     when; `exhausted` with the reason that its provider gives;
   - the Status of `cluster-gone`, of `no-pool` and of `pool-not-ready`, which
     says why each still waits;
   - `fulfilled`: its Machine, its pool, a link to the details of Freelens, and
     its address, a button that opens the details of the IPAddress;
   - over the list, the addresses with no claim, `orphan` and `other`, each with
     why;
   - the search, which finds a claim by its address, by its pool or by a word of
     its state.
<!-- pre-review: none, the claims are made by hand, and the session of the IP addresses on the real project makes its own -->
4. **A real address.** On the demo, a pool of one address and two claims of it,
   in a namespace of their own:

   ```sh
   export KUBECONFIG=~/.local/state/freelens-capi-extension/freelens-capi-management/kubeconfig
   kubectl create namespace freelens-capi-try
   kubectl apply -f - <<'EOF'
   apiVersion: ipam.cluster.x-k8s.io/v1alpha2
   kind: InClusterIPPool
   metadata:
     name: one-address
     namespace: freelens-capi-try
   spec:
     addresses: ["192.0.2.10"]
     prefix: 24
     gateway: 192.0.2.1
   ---
   apiVersion: ipam.cluster.x-k8s.io/v1beta2
   kind: IPAddressClaim
   metadata:
     name: first
     namespace: freelens-capi-try
   spec:
     poolRef: { apiGroup: ipam.cluster.x-k8s.io, kind: InClusterIPPool, name: one-address }
   EOF
   ```

   Select `freelens-capi-try` in the namespace filter: `first` has
   `192.0.2.10/24`, and its pool opens in the details of Freelens. Apply the
   claim again with the name `second`: it waits, Provisioning, since the pool has
   no address left, and the provider writes no reason on it. Then, with the page
   open, delete the first, and the row of `second` takes the address with no
   reload:

   ```sh
   kubectl delete ipaddressclaims.ipam.cluster.x-k8s.io first --namespace freelens-capi-try
   ```

   At the end the claims go first, then the pool and the namespace:

   ```sh
   kubectl delete ipaddressclaims.ipam.cluster.x-k8s.io --all --namespace freelens-capi-try
   kubectl delete inclusterippools.ipam.cluster.x-k8s.io one-address --namespace freelens-capi-try
   kubectl delete namespace freelens-capi-try
   ```

## Walk through the runtime extensions

The page of the runtime extensions
([SPEC-0015](../specs/SPEC-0015-ip-addresses-and-runtime-extensions.md)) reads
and writes nothing, and calls no extension: it lists the ExtensionConfigs, which
register with Cluster API a server that answers its hooks. Cluster API takes one
only while its feature gate `RuntimeSDK` is on, as it is on the demo, which runs
such a server too, the test extension of Cluster API. Nothing registers it until
you do, in step 4.

<!-- pre-review: sidebar demo -->
1. **The entry.** In the sidebar of the cluster, "Cluster API", then
   "Platform", then "Runtime Extensions", after the IP addresses.
<!-- pre-review: runtime-extensions demo -->
2. **The page.** It says "No ExtensionConfigs in this cluster", whatever the
   namespace filter selects, since the kind has no namespace.
<!-- pre-review: runtime-extensions ip-addresses -->
<!-- pre-review: extension-config-details ip-addresses -->
3. **Every state.** On the cluster of the definitions, where the fixtures of
   `ip-addresses` bring the ExtensionConfigs with them. Look at:
   - the Endpoint, the service or the host of the URL with its port, and never a
     path, a user or a query;
   - `not-discovered`: why its discovery fails, and in its details the handlers
     of the last discovery that worked;
   - `ca-pending`, with the mark CA not injected, which `paused` does not have;
   - `selected`, with the count of the namespaces that its selector matches;
   - in the details of `with-settings` the keys of its settings, and never a
     value;
   - in those of `discovered`, under Used by, the ClusterClass
     `freelens-capi-plan-discovered`, a link to its details, while the namespace
     filter selects its namespace; the handler there leads back.
<!-- pre-review: none, the ExtensionConfig is made by hand, and the session of the runtime extensions on the real project makes its own -->
4. **A real extension.** On the demo, register the test extension, with a
   selector that matches a namespace with no Cluster alone, so that no hook of it
   runs for the two Clusters. Keep the selector: with none, an ExtensionConfig
   answers for the Clusters of every namespace.

   ```sh
   export KUBECONFIG=~/.local/state/freelens-capi-extension/freelens-capi-management/kubeconfig
   kubectl apply -f - <<'EOF'
   apiVersion: runtime.cluster.x-k8s.io/v1beta2
   kind: ExtensionConfig
   metadata:
     name: try-extension
     annotations:
       runtime.cluster.x-k8s.io/inject-ca-from-secret: test-extension-system/test-extension-webhook-service-cert
   spec:
     clientConfig:
       service:
         namespace: test-extension-system
         name: test-extension-webhook-service
         port: 443
     namespaceSelector:
       matchExpressions:
         - key: kubernetes.io/metadata.name
           operator: In
           values: [test-extension-system]
     settings:
       team: a-value-that-no-view-shows
   EOF
   ```

   The page shows it discovered, and its details the handlers of the extension
   with the hook of each, the one namespace that its selector matches, the
   Secret that its CA comes from, and the key `team` without its value.

   To see a discovery that fails, apply it again with the name `try-gone` and
   another `name` in its service: it is Unhealthy, and the message gives the host
   and the port that did not answer. Delete that one as soon as you have seen it:
   while it is there, the manager of the core, when it starts again, waits 60
   seconds for it and ends, and nothing reconciles the Clusters of the demo.

   ```sh
   kubectl delete extensionconfigs.runtime.cluster.x-k8s.io try-gone try-extension --ignore-not-found
   ```

## Walk through the Clusters of another control plane

The demo runs no Kamaji. The Clusters whose control plane is a
KamajiControlPlane
([SPEC-0028](../specs/SPEC-0028-other-control-plane.md)) are on the cluster of
the definitions, with their fixtures: nine states, captured once from the
Kamaji control plane provider on kind, each in a namespace of its own,
`freelens-capi-kamaji-<state>` ([TESTING.md](TESTING.md), "The fixtures"). No
controller runs there, and the sets hold no Secret.

<!-- pre-review: none, the commands of the cluster of the definitions -->
1. **The cluster.** As in step 5 of the walk of the Clusters:

   ```sh
   pnpm e2e:cluster:up:definitions
   pnpm e2e:fixtures:up all
   ```

   Open `kind-freelens-capi-definitions`, and select in the namespace filter
   the nine namespaces whose names start with `freelens-capi-kamaji-`.
<!-- pre-review: clusters every-state -->
2. **The list.** One Cluster for each state. Look at:
   - the activity, Unknown on every Cluster but the one that is deleting: its
     tooltip says why, the control plane has none of the conditions
     `RollingOut`, `ScalingUp` and `ScalingDown`, so whether it rolls out or
     scales cannot be read; next to it, Provisioning, Upgrading or Paused where
     the project says so;
   - the counters of the control plane, in replicas in their tooltip, since
     such a control plane counts no Machines: `1/1` on `kamaji-healthy`, `1/3`
     on `kamaji-scaling`, `0/0` on `kamaji-sleeping`, `N/A/1` on
     `kamaji-provisioning`;
   - the version, which the Cluster does not copy and the control plane
     reports in `status.version`, a field that the contract deprecates, as the
     tooltip says; N/A on `kamaji-provisioning`, which has written none yet;
   - the health, as the project reports it: Unhealthy while the tenant scales
     up, sleeps or has no replica ready, Degraded on `kamaji-version-refused`.
<!-- pre-review: cluster-details kamaji-healthy -->
3. **The details.** Of `kamaji-healthy`: in the section Control plane, the
   KamajiControlPlane is a link to the details of Freelens, at `v1alpha2`; its
   counters are headed Replicas; its row Versions shows the version with the
   name of its field and the label "deprecated". Of `kamaji-provisioning`: one
   desired replica, N/A for each other counter, and no row Versions.
<!-- pre-review: cluster-tree kamaji-healthy -->
4. **The tree.** The tree of `kamaji-healthy`: the KamajiControlPlane is a
   leaf, with no Machine and no template under it, and none not found; its
   workers are those of any Cluster; its TenantControlPlane is no node.
<!-- pre-review: none, the Kamaji extension, which the session of the two extensions installs -->
5. **The tenant.** The row Tenant, after the object of the control plane, in the
   details of the Cluster, and, after its Kind, in the details of the
   KamajiControlPlane, on the page Control Planes and at its node in the tree.
   Without the Kamaji extension it is text: the tenant shows in the Kamaji
   extension, `@freelensapp/kamaji-extension`, which is not enabled here, and
   nothing of `kamaji.clastix.io` is read. Install that extension from the
   Extensions page of Freelens, and go back to the cluster: the row is now
   `TenantControlPlane <name>`, the name a link. A click opens the details of
   Freelens for the tenant over those of the extension, with the panel of the
   Kamaji extension after the section of the resource; the close icon of those
   details shows the details under them again, and, from a list, one Escape
   closes both, with the focus back on the name that opened them, that of the
   Cluster or that of the control plane. Disable the Kamaji extension on the
   Extensions page: the row turns to its text again, with no reload.

## The pass before a review

Before the review of a milestone, a script opens every view of the milestone
in Freelens dev, in a dark and then in a light theme, on the demo cluster and on
the cluster of the definitions, checks what a machine can check, photographs
what it opened, and writes a report
([SPEC-0007](../specs/SPEC-0007-pre-review.md)):

```sh
pnpm pre-review
```

It needs what the walks above need, both clusters up, `pnpm demo:up` and
`pnpm e2e:cluster:up:definitions`, and the checkout of Freelens of "What the
machine needs"; it starts Freelens dev itself, once for each theme, with a
profile of its own, and refuses to start when an application already answers
on the port of the tests. It takes the four themes `freelens` and
`high-contrast`, dark and light, a start and the sessions of both clusters in
each theme, about an hour on a workstation with 16 CPUs: the first full run
took 58 minutes. `--theme <name>:<variant>`, `--cluster demo` or
`--cluster definitions` and `--walk-only` run less of it, and the report then
says that the run is incomplete. Ctrl-C, a TERM or a closed terminal stops it
as it comes: the session that runs is ended, then Freelens dev, and the report
is written with what ran, "Incomplete", each check that did not run saying
that the run was interrupted. That end takes a minute and a half at most: what
runs has ten seconds to end before it is killed, and Freelens dev a minute;
a second Ctrl-C does not cut it, since Freelens dev and its profile would be
left. With `pnpm` in front of the command, Ctrl-C ends `pnpm` at once and the
prompt comes back, while the command ends a moment later, about a second in
the tries, prints the path of the report and its first lines, and exits with
3.

It prints the path of the report, `report.md`, in a folder of its own beside
the private state of the scripts, with a folder of screenshots for each theme.
Read first its first lines: "Every automated check passed", "FAILED" with the
checks that failed, "The environment failed" with what failed, or "Incomplete"
with what was not run. Then the checks, one for each view and each rule; "Not
opened", the states that no walk reaches, with the test that proves each;
"Measured", what a run measured and does not judge, such as the contrast of
the marks; "For human judgment", what the review looks at; and "Decisions
under the delegation", the decisions of the specs of the milestone approved
under the delegation, each with the link to its spec, for the maintainer to
confirm. For the review of a milestone the pass runs in CI, in a run started by
hand, and its report and its screenshots are an artifact of that run, kept 30
days, which is brought to the maintainer at the review of M1 on a private page;
the review then follows the walks above with the report in hand.

## Take it down

```sh
pnpm demo:down
```

It deletes the kind cluster of the demo and the containers of its workload
clusters, those that a capture of the fixtures left included, and the cluster
of the definitions too when it is up, and says so when something could not be
deleted. A kind cluster of the same name that the
scripts did not create from their state folder is left in place. It leaves
the downloads in the private state, for the next run, and the folders of the
pass in place, which you remove once their review is recorded.

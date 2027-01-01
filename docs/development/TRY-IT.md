# Try it

The demo of the extension is the cluster of the real project of the test
environment ([TESTING.md](TESTING.md)): a kind cluster where Cluster API runs at
the release the extension follows, with two workload clusters of its
development provider. Everything in it is local and synthetic, and goes away
with one command.

This page brings the demo up, installs the extension, shows it in a tour of ten
minutes, walks through its views on the demo, runs the pass that precedes the
review of a milestone, and takes it down. Each view adds its walk here.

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

A restart of Docker, as after one of the computer, breaks the workload clusters
whose machines are containers, these two and `payments-prod` of the fleet: their
load balancers stay stopped, the other containers can come back with another
address, and the Clusters read Unhealthy from then on. Take the demo down, and
bring it up again.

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

Open the official Freelens, at a release that the
[README](../../README.md#requirements) admits, and go to Extensions
(`ctrl`+`shift`+`E` or `cmd`+`shift`+`E`). Enter `@freelensapp/capi-extension`
and press Install. The name alone installs the newest version that is not a
prerelease: for the last prerelease, enter `@freelensapp/capi-extension@next`.
"Install" in the [README](../../README.md#install) has the other ways.

To run it from this checkout instead, as "From a directory" in the
[README](../../README.md#from-a-directory) says, build it first:

```sh
pnpm build
```

Then, on the same page, enter the path of the checkout, the directory with
`package.json`, press Install, and confirm that it loads in place.

Its card, in the tab Installed, shows it as Enabled. Open
`kind-freelens-capi-management` from the catalog, as above.

The review walks every view in a dark and in a light theme: the theme is chosen
in the Preferences of Freelens, under Personalization, by its name and its
variant.

## The tour, in ten minutes

The tour goes through five Clusters named as a team would name them, each in a
state of its own ([TESTING.md](TESTING.md), "The fleet of the demo"). Two
commands make them, before the ten minutes begin, and the first changes nothing
that is already there:

```sh
pnpm demo:up
pnpm demo:fleet
```

In Freelens open `kind-freelens-capi-management`, whose kubeconfig is that of
"Bring the demo up", and select `payments`, `data`, `web` and `platform` in the
namespace filter, holding Control, or Command on macOS, so that each adds to
those before it; the last is for the ClusterClasses of the five. Each step goes
on from the one before. A write is asked first, in a confirmation that says what
is sent; Cancel sends nothing.

1. **The overview.** In the sidebar of the cluster, "Cluster API", then
   "Management Cluster". The numbers count the objects of each kind by health;
   "Why" groups those that need a look by what their health rests on; "What is
   changing" has the rollout of `web-prod`, with its start; and the list at the
   end has the Clusters that need a look, `data-prod` among them. Nothing is
   written. More: [the walk through the overview](#walk-through-the-overview).
2. **The Cluster in trouble.** In that list click `data-prod`. Its details open
   over the page: Unhealthy, with the condition that this rests on. For the
   first half hour the mark has the color of progress, since a worker that was
   never available may still be on its way. Press "Open the tree of this
   Cluster": the tree opens on what needs a look, and under the
   MachineDeployment and its MachineSet the Status of one Machine says why,
   "container runtime is down", in the words of its Node. A click on that row
   opens its details, with each condition and its whole message. Nothing is
   written. More:
   [the walk through the tree of a Cluster](#walk-through-the-tree-of-a-cluster).
<!-- write: patch clusters.cluster.x-k8s.io /spec/topology/workers/machineDeployments/<n>/replicas -->
3. **A scaling, to its end.** `payments-prod` is the Cluster at rest:
   `web-staging` is paused, and `web-prod` is rolling out. In the sidebar,
   "Workers", then "Machine Deployments": click the one of `payments-prod`,
   press "Scale" in its row Desired, and write 3. The confirmation names the one
   request, a PATCH of the Cluster, whose topology sets this number, with 2
   before and 3 after. Press "Scale to 3": the replicas become 3, and all are
   available once the new Machine has joined, about a minute later. More:
   [the walk through the MachineDeployments](#walk-through-the-machinedeployments-and-the-machinesets).
<!-- write: kubeconfig add -->
<!-- write: kubeconfig save -->
4. **From a Machine to its Node.** On "Workload Clusters" open `payments-prod`,
   and in its section Access press "Add to Freelens": Freelens reads the Secret
   of its kubeconfig and keeps a copy on this computer, for you alone, and
   writes nothing to a cluster. Then on "Machines" open a worker of
   `payments-prod` and press the name of its Node: the line under it says that
   the cluster is not connected, and "Connect and open" opens that Node in its
   own cluster. There the section "Cluster API" names its Machine, and a click
   on the name comes back.

   The address in that kubeconfig is of a container, which answers on Linux with
   Docker Engine alone. Elsewhere, as on macOS, press "Download" in the place of
   "Add to Freelens"; in the file, write `https://127.0.0.1:<port>` as the
   `server`, with the port that `docker port payments-prod-lb 6443/tcp` prints;
   add the file in Kubeconfig Syncs, and open that cluster from the catalog. The
   name of the Node then looks for it in the connected clusters, and opens it
   there. Delete the file at the end: it holds an administrator credential.
   More: [the walk through the Machines](#walk-through-the-machines).
<!-- write: create clusters.cluster.x-k8s.io -->
5. **A Cluster created, from its class.** On "Workload Clusters" press the round
   button, "Create Cluster". Choose the Namespace `web` and the ClusterClass
   `platform/standard`, and write `web-preview` as the Name: the form has filled
   the version, 3 Machines of the control plane and one row of workers. Open "3
   more variables, not set" and choose `us-east-1` for `region`. "What is
   created" is the object as it is sent, which the cluster has checked and not
   stored. Press "Create Cluster": one POST, and the details of the new Cluster
   open, Provisioning. Its machines are simulated, and need no network add-on,
   whatever the form says of one. More:
   [the walk through the Clusters](#walk-through-the-clusters).
<!-- write: patch clusters.cluster.x-k8s.io /spec/topology/version -->
6. **An upgrade, from its plan.** Open the details of `payments-prod`, and in
   the section Topology press "Upgrade" in the row Version asked. The class
   lists one later version, chosen already, and the plan says in which order the
   control plane and the workers are replaced. Tick "I know that this cannot be
   taken back." and press "Upgrade to `<version>`": one PATCH writes the version
   in the topology, and the same section then shows the stage of each part. It
   replaces four Machines, one at a time, in about five minutes: nothing asks
   you to wait. More:
   [the walk through the ClusterClasses](#walk-through-the-clusterclasses).

To bring the tour back to its start, press "Remove" in the section Access of
`payments-prod`, if you added it there, and run `pnpm demo:fleet` again: it
deletes the five Clusters, and every other one of the three namespaces, as
`web-preview`, and makes the five anew. `pnpm demo:fleet payments-prod` does it
for that one alone. The rollout of `web-prod` ends by itself in about half an
hour, and `pnpm demo:fleet web-prod` starts it again.

## Walk through the Clusters

The view of the Clusters ([SPEC-0004](../specs/SPEC-0004-clusters.md)) reads,
and writes nothing but what a button writes once you confirm it. In the details
of a Cluster, Pause and Resume write its pause
([SPEC-0019](../specs/SPEC-0019-pause-and-resume.md)), and "Delete this Cluster"
deletes it ([SPEC-0026](../specs/SPEC-0026-deleting-a-cluster.md)); in its
topology, Scale writes the number of a part
([SPEC-0018](../specs/SPEC-0018-ground-rules-and-scaling.md)) and Upgrade the
version ([SPEC-0025](../specs/SPEC-0025-upgrading-a-cluster.md)). "Create
Cluster", on the page, makes a new one
([SPEC-0024](../specs/SPEC-0024-creating-a-cluster.md)). The section Access
reads the Secret of the kubeconfig, and writes on this computer alone
([SPEC-0022](../specs/SPEC-0022-workload-kubeconfig.md)). Steps 2 and 6 to 9 do
all of it but two: Scale is in step 8 of the walk of the MachineDeployments, and
Upgrade in step 6 of that of the ClusterClasses. What each part shows is in
[DESIGN.md](DESIGN.md).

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
     `freelens-capi-mp` never Idle: Provisioning for its first half hour, and
     Remediating Blocked from about four minutes after `pnpm demo:up` ends,
     since its control plane of one replica cannot be remediated;
   - the health: `freelens-capi-md` Healthy; `freelens-capi-mp` Degraded,
     while the project writes its `Available` as `True`: its MachinePool has no
     network add-on, so its Nodes never become ready;
   - the status, the headline of the message of `Available`, whole in the
     tooltip;
   - the row has no checkbox and no menu, a right click opens nothing, and
     the search finds a Cluster by its name, a label as `key=value`, its health
     or its version.
<!-- write: patch clusters.cluster.x-k8s.io /spec/paused -->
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
   with its details, but the name of a Machine, which opens its details on the
   page of the Machines; the topology, the network and the conditions, each with
   its weight; and last the events about the Cluster, the newest first, with a
   first line in the details that names the newest Warning when there is one.
   Escape, the close icon, or a click outside closes them. The toolbar has
   "Pause this Cluster": its confirmation says what stops, and Cancel writes
   nothing. Once you confirm it on `freelens-capi-md`, the row "Paused objects"
   counts the objects that say that they are paused, and the line that says how
   the Cluster is paused ends with "Resume", which lists what waited. Resume it
   before you go on. The bin beside it, "Delete this Cluster", is for step 9. In
   the topology, the row Version asked ends with "Upgrade", and the Replicas of
   each part with "Scale".
<!-- pre-review: host-details demo-md -->
<!-- pre-review: host-details demo-mp -->
3. **The details of Freelens.** Freelens keeps its own list and details of the
   Clusters, which open from "Custom Resources", "Definitions", in the row of the
   Resource `Cluster` and the Group `cluster.x-k8s.io`, or from the command
   palette. In its details of a Cluster, the panel of the extension follows the
   metadata of Freelens, before its own section of the resource and the events,
   with the same content but for the events, which Freelens lists there itself.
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
<!-- write: patch clusters.cluster.x-k8s.io /metadata/annotations/cluster.x-k8s.io~1paused -->
<!-- pre-review: none, a pause that kubectl sets and the app takes away -->
6. **A pause by its annotation.** Back on the demo, the annotation of the
   project pauses `freelens-capi-md` in the place of the button:

   ```sh
   kubectl annotate clusters.cluster.x-k8s.io freelens-capi-md --namespace default \
     cluster.x-k8s.io/paused=true \
     --kubeconfig ~/.local/state/freelens-capi-extension/freelens-capi-management/kubeconfig
   ```

   It stops the Cluster and its topology, and not its machines, so the toolbar
   has "Pause this Cluster", which stops them too, and "Resume this Cluster"
   together. Press the second: its confirmation takes the annotation away, and
   says that the topology works again and that the machines were not paused.
<!-- write: kubeconfig save -->
<!-- write: kubeconfig add -->
<!-- write: kubeconfig open -->
<!-- write: kubeconfig remove -->
<!-- pre-review: none, the buttons of the section Access, which read a Secret -->
7. **The cluster in Freelens.** In the details of `freelens-capi-md`, the
   section Access. "Download" saves the kubeconfig in a file that you choose:
   delete it afterwards, since it holds an administrator credential. "Add to
   Freelens" keeps a copy on this computer and puts the cluster in the catalog:
   the row Freelens then says "In Freelens, not connected", and the row
   Credential when its certificate ends. "Open" goes to that cluster, whose
   address answers on Linux with Docker Engine alone: step 4 of
   [the tour](#the-tour-in-ten-minutes) has the way elsewhere. "Update" reads
   the Secret again, and "Remove" takes the cluster out of the catalog and
   deletes the copy. Each asks first but "Open", and none writes to a cluster.
<!-- write: create clusters.cluster.x-k8s.io -->
<!-- pre-review: none, a Cluster created on the fleet of the tour -->
8. **A Cluster created.** With the fleet of [the tour](#the-tour-in-ten-minutes)
   up, select `web` alone in the namespace filter and press the round button,
   "Create Cluster". The Namespace is filled. Choose the ClusterClass
   `platform/standard`: the form fills the version, the last that the class
   lists, 3 Machines of the control plane, and one row of workers, `md-0`, with
   one Machine. The variables of this class have a default, so they stay under
   "3 more variables, not set". Write `web-prod` as the Name, which is refused
   under the field, since a Cluster has it, then `web-try`. "What is created" is
   the object, with "Copy", and "The cluster adds" is what the class fills in.
   Press "Create Cluster": the details of the new Cluster open, Provisioning
   until it is up.
<!-- write: delete clusters.cluster.x-k8s.io -->
<!-- pre-review: none, the deletion of the Cluster of step 8 -->
9. **A Cluster deleted.** In the details of `web-try` press the bin of the
   toolbar, "Delete this Cluster". Read "What goes" and "What stays", type the
   name of the Cluster and press "Delete Cluster": the activity is Deleting
   until its Machines, and then the Cluster, are gone. On `web-staging`, which
   is paused, the bin is off and says why. A deletion cannot be taken back:
   `pnpm demo:fleet <cluster>` makes a Cluster of the fleet again, and
   `pnpm demo:up` those of the demo.

## Walk through the overview

The overview of a management cluster
([SPEC-0006](../specs/SPEC-0006-overview.md)) has no button that writes. The
details of a Cluster that open over it have those of its page, but for "Delete
this Cluster". What each part shows is in [DESIGN.md](DESIGN.md).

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
     namespaces the filter selects; the kinds of the first four, with the
     Clusters that they serve and their contracts, N/A for `cluster-api`, whose
     definitions carry no contract label. No Cluster names the last two, whose
     Clusters read N/A; the definitions of `ipam-in-cluster` declare no contract,
     and `runtime-extension-test-extension` has none;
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

The tree of a Cluster ([SPEC-0005](../specs/SPEC-0005-cluster-tree.md)) reads.
The details of the Cluster at its root, of its control plane, of its workers and
of a Machine have the buttons of their pages, which write the same, once you
confirm it: the walks of those pages have the steps. What each part shows is in
[DESIGN.md](DESIGN.md).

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
   and the deletion of a worker Machine of `freelens-capi-md`, step 8 of the
   walk of the Machines, brings new ones, about its MachineSet among others. Tab
   reaches the tree; Down and Up, Right and Left, Home, End, Page Up and Page
   Down move through it and expand or collapse; Escape closes the details, with
   the row of their object in view.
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
   `deleting`, the Paused of `paused`, the remediation of `remediation`, and, in
   `no-status`, an IPAddressClaim of the Cluster and its address under Other
   objects. The details of that claim show its pool, a link to the details of
   Freelens whose tooltip says that the tree does not read the pool, and "No
   address yet", since it has no status; in those of the claim `fulfilled`, in
   the tree of `ip-addresses`, a button under the address selects the node of
   its IPAddress. In `bootstrap-content`, the details of the KubeadmConfigs
   whose data were not made say why, "The data could not be built from this
   configuration" for one and "The certificates of the Cluster could not be read
   or made" for another; the Machine of the first says "Failed to prepare
   spec.files: (the rest is not shown: it can quote a file)" in its conditions;
   and no word that starts with `never-shown-` shows anywhere.

## Walk through the Machines

The page of the Machines ([SPEC-0008](../specs/SPEC-0008-machines.md)) reads,
and writes nothing but the deletion of a Machine and its three marks, which the
icon Delete and the menu "More actions" in the toolbar of the details write once
you confirm them ([SPEC-0021](../specs/SPEC-0021-actions-on-machines.md)), in
steps 7 and 8. The name of its Node opens that Node in the workload cluster, and
writes nothing ([SPEC-0023](../specs/SPEC-0023-machine-and-node.md)): step 4 of
[the tour](#the-tour-in-ten-minutes) goes there and back. What each part shows
is in [DESIGN.md](DESIGN.md).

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
     word of its state, such as Unhealthy or Provisioning.
<!-- pre-review: machine-details demo-md -->
<!-- pre-review: machine-details demo-mp -->
2. **The details.** A click on a row, or Enter on a name that Tab reaches, opens
   the details of the extension, "Machine: `<name>`". Look at the status; the
   place, its Cluster, a button to its details, and its owner: the
   KubeadmControlPlane of the control plane Machine, a button to its details on
   the page of the control planes, the MachinePool of the Machine of
   `freelens-capi-mp`, a button to its details on the page of the MachinePools,
   and the MachineSet of a worker of `freelens-capi-md`, a button to its details
   on the page of the MachineSets; the Node, its addresses and what it reports,
   "More" for the rest, and the copy of the provider ID; the versions, wanted
   and reported; the certificates of the control plane Machine, when they expire
   and the time left, with a tooltip that says that its control plane sets no
   threshold; the bootstrap object, whose KubeadmConfig is a button to its node
   in the tree of the Cluster, never the details of Freelens; the infrastructure
   machine, whose DevMachine is a link to the details of Freelens at the version
   of its contract, over those of the extension; the readiness gates of the
   control plane Machine and the conditions; and last the events about the
   Machine, as in the details of a Cluster. Escape, the close icon, or a click
   outside closes them, with the focus back on the name.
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
   Machines, which open from "Custom Resources", "Definitions", in the row of
   the Resource `Machine` and the Group `cluster.x-k8s.io`, or from the command
   palette. In its details of a Machine, the panel of the extension follows the
   metadata of Freelens, before its own section of the resource and the events,
   with the sections of the details of the extension but for the events, which
   Freelens lists there itself.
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
   expire inside the threshold of their KubeadmControlPlane, which their details
   show, or have expired, Not up to date; a worker whose kubelet reports the
   version before the one wanted, Updating; a worker whose Node is gone; and a
   worker whose drain is in progress, held by two Pods, with the stages of its
   deletion.
<!-- write: annotate machines.cluster.x-k8s.io cluster.x-k8s.io/delete-machine -->
<!-- write: annotate machines.cluster.x-k8s.io cluster.x-k8s.io/skip-remediation -->
<!-- pre-review: machine-details demo-md -->
<!-- pre-review: machine-details health-check-states -->
7. **The marks.** Back on the demo, open the details of the control plane
   Machine of `freelens-capi-md` and press "More actions", in the toolbar beside
   the icon Delete. "Force remediation" is off, and says under it "It is the
   only Machine of its control plane, which cannot replace it."; a click on it
   does nothing, and the menu stays. Escape closes the menu and leaves the
   details open. In the details of a worker of the same Cluster, which a health
   check watches, choose "Mark to go first" and then "Skip remediation", and
   confirm each: the row Marks, in the place, reads "Goes first at a scale down"
   and "Left out by its health checks", and "Force remediation" is off, since
   "Remediation is skipped for this Machine. Stop skipping it first." Take both
   off, with "Unmark as first to go" and "Stop skipping remediation". On the
   cluster of the definitions, `freelens-capi-health-check-states-workers-h8wqj`
   has the second mark already.
<!-- write: annotate machines.cluster.x-k8s.io cluster.x-k8s.io/remediate-machine -->
<!-- write: delete machines.cluster.x-k8s.io -->
<!-- pre-review: none, the two workers of the demo replaced -->
8. **Two Machines replaced.** On the demo, in the details of a worker of
   `freelens-capi-md`, choose "Force remediation": read what happens then, type
   the name of the Machine and confirm. Its health check declares it unhealthy,
   its MachineSet deletes it, the section Deletion shows the stages, and a new
   Machine takes its place. Once the MachineDeployment has its two Machines
   available again, press the icon Delete in the details of the other worker:
   the confirmation says what becomes of its Pods and of its Node, that "Once it
   is gone, its MachineSet makes a new one.", and what can hold it, and asks for
   the name too. There is nothing to put back: the Cluster has two workers
   again, with new names.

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
Scale the number ([SPEC-0018](../specs/SPEC-0018-ground-rules-and-scaling.md)),
Restart rollout the date of a MachineDeployment
([SPEC-0020](../specs/SPEC-0020-restarting-a-rollout.md)), and Pause rollouts
and Resume rollouts its `spec.paused`
([SPEC-0019](../specs/SPEC-0019-pause-and-resume.md)). Where the topology of the
Cluster sets the number or the date, the button writes it there, in the Cluster:
on the demo it sets the number, and no date until step 10. What each part shows
is in [DESIGN.md](DESIGN.md). Steps 6 to 8 and 10 write to the demo cluster, and
step 11 to that of the definitions, so that the pages have something to follow.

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
<!-- write: patch machinedeployments.cluster.x-k8s.io /spec/rollout/after -->
<!-- pre-review: none, a rollout, which the session of the MachineDeployments on the real project starts -->
6. **A rollout, followed to its end.** With the details of the MachineDeployment
   open, press "Restart rollout" in the row Rollout after, and confirm it: the
   date of now is written on the MachineDeployment. Or ask the same of the tool
   of the project, in the shell of step 5:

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
<!-- write: patch machinedeployments.cluster.x-k8s.io /spec/paused -->
<!-- pre-review: none, the pause of a rollout, a write of the manual verification of SPEC-0009 -->
7. **The rollouts paused.** Start another rollout as in step 6, and pause it
   while its current MachineSet asks for 1 Machine of 2, with the button Pause
   rollouts of the row Rollouts in its details, once you confirm it: from when it
   asks for both the rollout ends during the pause too, and the confirmation says
   so. While its Machines differ from the spec, the
   activity is Rollout paused, and the Status says "Paused by spec.paused of
   this MachineDeployment. The rollouts stop, and the object still scales."; the
   row Rollouts of the section Rollout reads "paused by spec.paused". Its
   button, which is Resume rollouts now, lets the rollout go on to its end; at
   rest the row reads "not paused". Start the rollout first: while the rollouts
   are paused "Restart rollout" is off, and says why, and clusterctl refuses it
   too.
<!-- write: patch clusters.cluster.x-k8s.io /spec/topology/workers/machineDeployments/<n>/replicas -->
<!-- pre-review: none, a scale, a write of the manual verification of SPEC-0009 -->
8. **A scale, through the topology.** The number of the workers is a field of
   the Cluster. In the row Desired, "set by the topology of its Cluster", press
   "Scale" and write 3: the confirmation names the PATCH of the Cluster, with 2
   before and 3 after. Once you confirm it the row Desired becomes 3, and the
   activity Scaling up while Current is below it, in the MachineDeployment and
   in its MachineSet, with no new MachineSet, since a scale rolls nothing out. A
   scale to 2 brings the demo back, through Scaling down.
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
   `freelens-capi-without-node`, a MachineSet that no MachineDeployment
   controls, Stand-alone. Freelens keeps its own details of the two kinds, from
   the definitions `machinedeployments.cluster.x-k8s.io` and
   `machinesets.cluster.x-k8s.io`, under "Custom Resources", "Definitions": the
   panel of the extension follows the metadata of Freelens in them, with no
   events of its own, since Freelens lists them there itself.
<!-- write: patch clusters.cluster.x-k8s.io /spec/topology/workers/machineDeployments/<n>/rollout/after -->
<!-- pre-review: none, a rollout, whose date the topology of the demo sets for this step -->
10. **A restart, through the topology.** A topology can set the date too. On the
    demo, in the shell of step 5, give it one older than the Machines, which
    replaces nothing:

    ```sh
    kubectl patch clusters.cluster.x-k8s.io freelens-capi-md --namespace default \
      --type json --kubeconfig "$config" --patch \
      '[{"op":"add","path":"/spec/topology/workers/machineDeployments/0/rollout","value":{"after":"2026-01-01T00:00:00Z"}}]'
    ```

    The row Rollout after of the MachineDeployment reads that date, and "Restart
    rollout" names the PATCH of the Cluster, since "The topology of the Cluster
    sets this date, so it is written there, and the topology gives it to the
    MachineDeployment." Confirm it and follow the rollout as in step 6. Then
    take the date away from the topology, which replaces nothing either:

    ```sh
    kubectl patch clusters.cluster.x-k8s.io freelens-capi-md --namespace default \
      --type json --kubeconfig "$config" --patch \
      '[{"op":"remove","path":"/spec/topology/workers/machineDeployments/0/rollout"}]'
    ```
<!-- write: patch machinedeployments.cluster.x-k8s.io /spec/replicas -->
<!-- write: patch machinesets.cluster.x-k8s.io /spec/replicas -->
<!-- pre-review: none, two numbers written on the cluster of the definitions -->
11. **Where no topology sets the number.** On the cluster of the definitions,
    "Scale" writes on the object itself, as its confirmation says: on
    `freelens-capi-without-topology-md-0`, the MachineDeployment of
    `freelens-capi-without-topology`, and on
    `freelens-capi-without-node-without-node`, the MachineSet of
    `freelens-capi-without-node` that no MachineDeployment controls. The row
    Desired has the new number, and no controller follows it there. Two commands
    bring them back:

    ```sh
    pnpm e2e:fixtures:up without-topology
    pnpm e2e:fixtures:up machine-without-node
    ```

## Walk through the MachinePools

The page of the MachinePools ([SPEC-0010](../specs/SPEC-0010-machine-pools.md))
reads, and writes nothing but the number that the button Scale of the details
writes once you confirm it
([SPEC-0018](../specs/SPEC-0018-ground-rules-and-scaling.md)): in the Cluster
where its topology sets it, as on the demo, step 6, and else on the MachinePool
itself, step 7. What each part shows is in [DESIGN.md](DESIGN.md).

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
   replicas, each counter with what it counts in its tooltip; the Nodes, each
   with its copy and a button that looks for it in the connected clusters of
   Freelens: none of them has it until you add `freelens-capi-mp` to Freelens,
   and the details say so; the Machines, a button to the page of the Machines
   with those of this MachinePool alone, under a chip that removes the filter;
   the versions, wanted and reported; the bootstrap config, a button to its node
   in the tree of the Cluster; the infrastructure pool, a link to the details of
   Freelens; the template of its Machines; the provider IDs, closed until "Show
   the provider IDs"; the conditions; and last the events about the MachinePool,
   as in the details of a Cluster. Escape, the close icon, or a click outside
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
<!-- write: patch clusters.cluster.x-k8s.io /spec/topology/workers/machinePools/<n>/replicas -->
<!-- pre-review: none, a scale of the MachinePool of the demo -->
6. **A scale, through the topology.** On the demo, in the row Desired of that
   MachinePool, press "Scale" and write 2: the confirmation names the PATCH of
   the Cluster, and says "The infrastructure provider adds 1 Machine." Once you
   confirm it the MachinePool gains a Machine, and still has none available,
   since no Node of this Cluster becomes ready. A scale to 1 brings it back:
   "The infrastructure provider removes 1 Machine, and chooses which."
<!-- write: patch machinepools.cluster.x-k8s.io /spec/replicas -->
<!-- pre-review: none, a number written on the cluster of the definitions -->
7. **Where no topology sets the number.** On the cluster of the definitions,
   "Scale" of `freelens-capi-pool-states-no-machine-yet`, in
   `freelens-capi-pool-states`, writes on the MachinePool itself. The row
   Desired has the new number, and no controller follows it there.
   `pnpm e2e:fixtures:up machine-pool-states` brings it back.

## Walk through the control planes

The page of the control planes
([SPEC-0011](../specs/SPEC-0011-control-planes.md)) writes nothing by itself;
what each part shows is in [DESIGN.md](DESIGN.md). In the details of a
KubeadmControlPlane two buttons write once you confirm them: "Restart rollout"
([SPEC-0020](../specs/SPEC-0020-restarting-a-rollout.md)), and "Scale"
([SPEC-0018](../specs/SPEC-0018-ground-rules-and-scaling.md)), which those of
another provider can have too. Where the topology of the Cluster sets the date
or the number, the button writes it there, in the Cluster: on the demo it sets
the number, and no date until step 7. With a number typed, and before you
confirm, Scale sends the control plane of the demo a dry run, which stores
nothing.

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
<!-- write: patch kubeadmcontrolplanes.controlplane.cluster.x-k8s.io /spec/rollout/after -->
<!-- pre-review: none, the rollout of the control plane of the demo -->
5. **A rollout, followed to its end.** On the demo cluster, in the details of
   the control plane of `freelens-capi-md`, press "Restart rollout" in the row
   Rollout after: the confirmation says what its one member goes through, and
   asks for its name. The clusterctl of step 3 asks the same with
   `alpha rollout restart` and `kubeadmcontrolplane/<name>`. Keep the details
   open for the minutes that it takes. In the section Rollout the row "Rollout
   after", which read "not set", reads the instant of the restart with "passed:
   0 of 1 Machine created since", which is 1 of 1 a moment later, as soon as the
   new Machine is there, and the section gains "Not up to date", the Machine to
   replace with the reason; the activities say Rolling out; the Members gain a
   second Machine, whose etcd and components come up one after the other, and
   then lose the first. What holds a step is in the messages of the Status,
   while the control plane scales up or down, and as written: the view adds no
   sentence of its own, also while the control plane has exactly the Machines
   asked. After it the Machine and its Node have new names, and the certificates
   of the new Machine an expiry of their own. The row "Rollout after" keeps the
   instant, as the spec of the control plane does.
<!-- write: patch clusters.cluster.x-k8s.io /spec/topology/controlPlane/replicas -->
<!-- pre-review: none, a scale of the control plane of the demo -->
6. **A scale, through the topology.** In the same details press "Scale" in the
   row Desired. With 2 it says "The control plane would refuse this. Nothing was
   written.", since the etcd of its Machines wants an odd number, and nothing
   can be confirmed. Write 3: the confirmation names the PATCH of the Cluster,
   and the Members then gain two Machines, one at a time. Scale it to 1 again,
   with its name typed: two members go, one at a time. Each way takes a few
   minutes.
<!-- write: patch clusters.cluster.x-k8s.io /spec/topology/controlPlane/rollout/after -->
<!-- pre-review: none, a rollout, whose date the topology of the demo sets for this step -->
7. **A restart, through the topology.** As in step 10 of the walk of the
   MachineDeployments, give the topology a date older than the Machine, which
   replaces nothing:

   ```sh
   config=~/.local/state/freelens-capi-extension/freelens-capi-management/kubeconfig
   kubectl patch clusters.cluster.x-k8s.io freelens-capi-md --namespace default \
     --type json --kubeconfig "$config" --patch \
     '[{"op":"add","path":"/spec/topology/controlPlane/rollout","value":{"after":"2026-01-01T00:00:00Z"}}]'
   ```

   "Restart rollout" now names the PATCH of the Cluster, whose topology gives
   the date to the control plane. Confirm it, follow the rollout as in step 5,
   and take the date away from the topology at its end:

   ```sh
   kubectl patch clusters.cluster.x-k8s.io freelens-capi-md --namespace default \
     --type json --kubeconfig "$config" --patch \
     '[{"op":"remove","path":"/spec/topology/controlPlane/rollout"}]'
   ```
<!-- write: patch kubeadmcontrolplanes.controlplane.cluster.x-k8s.io /spec/replicas -->
<!-- pre-review: none, a number written on the cluster of the definitions -->
8. **Where no topology sets the number.** On the cluster of the definitions,
   "Scale" of the control plane of `freelens-capi-without-topology` writes on
   the KubeadmControlPlane itself. The row Desired has the new number, and no
   controller follows it there. `pnpm e2e:fixtures:up without-topology` brings
   it back.

## Walk through the ClusterClasses

The page of the ClusterClasses
([SPEC-0012](../specs/SPEC-0012-cluster-classes.md)) and the section Topology of
the details of a Cluster read, and write nothing but what a button writes once
you confirm it. In the details of a class, "Create Cluster" makes a Cluster of
it ([SPEC-0024](../specs/SPEC-0024-creating-a-cluster.md)), with the form of
step 8 of the walk of the Clusters. In the section Topology, "Upgrade" writes
the version ([SPEC-0025](../specs/SPEC-0025-upgrading-a-cluster.md)), which step
6 does, and "Scale" the number of a part
([SPEC-0018](../specs/SPEC-0018-ground-rules-and-scaling.md)). What each part
shows is in [DESIGN.md](DESIGN.md).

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
   opens the details of the extension, "ClusterClass: `<name>`", with "Create
   Cluster" beside the title, whose form has this class chosen: Cancel creates
   nothing. Look at the status; how many Clusters use the class, by health, a
   button to the page of the Clusters with those alone, and the versions that
   they ask, each with how many ask it; the versions of Kubernetes that the
   class allows; the templates of the infrastructure, of the control plane and
   of each class of workers, with the Clusters that use it; the variables, each
   with its type and whether it is required, and what is not read of them; the
   patches, with the templates that each applies to; the conditions; and last
   the events about the ClusterClass, as in the details of a Cluster. The tables
   of the variables and of the patches scroll sideways in a box of their own
   when the drawer is narrow. Escape, the close icon, or a click outside closes
   the details, with the focus back on the name.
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
   is True; the Clusters of the class are those that the button of its details
   opens, and the versions that they ask those that the details count.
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
<!-- write: patch clusters.cluster.x-k8s.io /spec/topology/version -->
<!-- pre-review: none, the upgrade, which pnpm e2e:upgrade makes on a workload cluster of its own -->
6. **An upgrade, followed to its end.** On the demo cluster, a command makes a
   workload cluster of its own, `freelens-capi-upgrade`, in a namespace of the
   same name, at the version to upgrade from, and a second one holds its
   MachineDeployment back:

   ```sh
   pnpm e2e:upgrade start
   pnpm e2e:upgrade defer
   ```

   Select `freelens-capi-upgrade` in the namespace filter, which step 1 left at
   `default`, and open the details of that Cluster on the page of the Clusters.
   In the section Topology press "Upgrade" in the row Version asked, and type
   the version, since the class of the demo lists none: it is
   `workloadKubernetesVersion` of `e2e/environment/pins.json`. Read the plan,
   and that the MachineDeployment stays at its version. Tick the box and
   confirm; `pnpm e2e:upgrade ask` writes the same. The version cannot go back
   once it is asked.

   The section Topology then says that the upgrade is on, with the stage of each
   part: the control plane in progress, then done; the MachineDeployment not
   yet, with the mark `defer-upgrade`. Then remove the annotation, follow the
   MachineDeployment in progress, until the stages go and Reconciled is back to
   Yes, and remove the cluster:

   ```sh
   pnpm e2e:upgrade resume
   pnpm e2e:upgrade end
   ```

   Without `defer`, the same upgrade goes on by itself to its end.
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
   - the Remediation, `Allowed`;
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
   versions that each serves, none of which has a page in the extension, while
   in the details of `cluster-api` each kind that has one opens it; and the two
   Clusters that it serves, each a link to its details. There is no section
   "Install and upgrade", which is for an object of the operator, and no events,
   since a provider is no one object. Escape, the close icon, or a click outside
   closes the details, with the focus back on the name.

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
   - over the list, the two addresses with no claim, each with why:
     `10.10.0.13/24`, whose claim is not found, and `10.10.0.14/24`, whose claim
     has another address. A click on one opens the details of its IPAddress;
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
   - `ca-pending` and `paused`, both Unknown and stale: the tooltip of the
     Condition says "CA not injected" for the first, and "Paused" for the
     second;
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
   another `name` in its service: it is Unhealthy, and the message gives the
   host that was not found. Delete that one as soon as you have seen it: while
   it is there, the manager of the core, when it starts again, waits 60 seconds
   for it and ends, and nothing reconciles the Clusters of the demo.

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
     scales cannot be read; next to it, Provisioning or Paused where the project
     says so, and on the page Control Planes the Upgrading of `kamaji-upgrading`
     and of `kamaji-version-refused`;
   - the counters of the control plane, in replicas in their tooltip, since
     such a control plane counts no Machines: `1/1` on `kamaji-healthy`, `1/3`
     on `kamaji-scaling`, `0/0` on `kamaji-sleeping`, `N/A/1` on
     `kamaji-provisioning`;
   - the version, which the Cluster does not copy and the control plane
     reports in `status.version`, a field that the contract deprecates, as the
     tooltip says; N/A on `kamaji-provisioning`, which has written none yet;
   - the health, as the project reports it: Unhealthy while the tenant scales
     up, sleeps or has no replica ready. `kamaji-version-refused` is Healthy
     here, and its control plane is Degraded on the page Control Planes.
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
<!-- write: patch * /spec/replicas -->
<!-- pre-review: none, a number written on the cluster of the definitions -->
6. **A scale.** In the details of the KamajiControlPlane of `kamaji-healthy`, on
   the page Control Planes, press "Scale" in the row Desired and write 2: the
   number is in replicas, and the confirmation says "Its provider brings it to 2
   replicas, in its own way." The row Desired has the new number, and no
   controller follows it there. `pnpm e2e:fixtures:up kamaji-healthy` brings it
   back.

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

It prints the path of the report, `report.md`, in a folder of its own beside the
private state of the scripts, with a folder of screenshots for each theme. Read
first its first lines: "Every automated check passed", "FAILED" with the checks
that failed, "The environment failed" with what failed, or "Incomplete" with
what was not run. Then the checks, one for each view and each rule; "Not
opened", the states that no walk reaches, with the test that proves each;
"Screenshots", the file of each; "For human judgment", what the review looks at;
"Measured", what a run measured and does not judge, such as the contrast of the
marks; and "Decisions under the delegation", the decisions of every spec
approved under the delegation that no review confirmed yet, each with the link
to its spec, for the maintainer to confirm. The pass runs on a workstation, and
its report and its screenshots go to the maintainer on a private page: the
review then follows the walks above with the report in hand.

Before a release the pass runs on the official Freelens with the package of the
extension ([SPEC-0027](../specs/SPEC-0027-the-release.md), P10). The command does
not start that application: start it yourself, once for each theme, with a profile
of its own that has the theme and the kubeconfigs of the two clusters, and with
its port for the tests open, as "The command of the pass" of
[TESTING.md](TESTING.md) says. Then one walk for each cluster, which installs the
package that it names, with `--sizes all` in the first theme alone, and at the end
one report from the folder of the walks:

```sh
pnpm pre-review walk --attach http://127.0.0.1:9223 --profile <profile> \
  --theme freelens:dark --cluster demo --output <folder> --sizes all \
  --packaged @freelensapp/capi-extension@next
pnpm pre-review report <folder>
```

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

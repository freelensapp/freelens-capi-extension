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
- Node.js of `.nvmrc`, with corepack for pnpm.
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
place. The table lists it as enabled. Then open `kind-freelens-capi-management`
from the catalog, as above.

The review walks every view in a dark and in a light theme: the theme is chosen
in the Preferences of Freelens, under Personalization, by its name and its
variant.

## Walk through the Clusters

The view of the Clusters ([SPEC-0004](../specs/SPEC-0004-clusters.md)) reads
and writes nothing; what each part shows is in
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
   its weight. Escape, the close icon, or a click outside closes them.
<!-- pre-review: host-details demo-md -->
<!-- pre-review: host-details demo-mp -->
3. **The details of Freelens.** Freelens keeps its own list and details of the
   Clusters, which open from the definition `clusters.cluster.x-k8s.io`, under
   "Custom Resources", "Definitions", or from the command palette. In its
   details of a Cluster, the panel of the extension follows the metadata of
   Freelens, before its own section of the resource and the events, with the
   same content.
<!-- pre-review: none, clusterctl -->
4. **The same Clusters from the tool of the project.** The clusterctl of the
   release is in the cache of the scripts, which checked it against its pin,
   named for the system and the architecture of the machine,
   `clusterctl-linux-amd64` below, `clusterctl-darwin-arm64` on macOS on
   arm64:

   ```sh
   state=~/.local/state/freelens-capi-extension
   CLUSTERCTL_DISABLE_VERSIONCHECK=true \
     "$state"/downloads/cluster-api/v1.14.4/clusterctl-linux-amd64 describe cluster freelens-capi-md \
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
   Cluster", the first of its two entries. Select `default` in the namespace
   filter of its header. Look at:
   - the numbers of the Clusters, of their control planes, MachineDeployments,
     MachinePools and Machines, and of their ClusterClasses, by health, as
     rings, or as cards once "Cards" is chosen in Preferences,
     Personalization, Overview style;
   - "Why", the objects of `freelens-capi-mp` that need a look, grouped by what
     their health rests on;
   - "What is changing", each activity in flight with its start and its
     threshold, or that nothing is changing when none is;
   - "Providers": `cluster-api`, `bootstrap-kubeadm`, `control-plane-kubeadm`
     and `infrastructure-docker`, each at the version that `clusterctl init`
     installed, with its kinds and their contracts, its controller Available,
     and the Clusters that it serves, whatever namespaces the filter selects;
   - the list, with `freelens-capi-mp` among the Clusters that need a look, and
     where, kind by kind.
<!-- pre-review: overview demo -->
2. **The doors.** A card, or the title of a ring, shows in the list the
   Clusters that hold an object of its kind that needs a look, and moves the
   focus to the button of the filter that it pressed; the count of the Clusters
   of a row of "Why" or of a provider shows those of its group or of its
   provider; Back gives the list of before. A click on a row of the list, or on
   a name, opens the details of the Cluster over the page, and Escape closes
   them.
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

The tree of a Cluster ([SPEC-0005](../specs/SPEC-0005-cluster-tree.md)) reads
and writes nothing; what each part shows is in [DESIGN.md](DESIGN.md).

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
   health and the counts of the objects that it holds, by health, and its
   status, each whole in its tooltip. The tree opens with the Cluster expanded
   and every node expanded under which, or at which, an object needs a look:
   its health Unhealthy, Degraded or Unknown; an activity other than Idle and
   Paused, or Paused by its own annotation; a mark of freshness other than
   Paused; or it could not be read or was not found. What is all Healthy and
   Idle stays collapsed, with its counts.
<!-- pre-review: node-details demo-md -->
<!-- pre-review: node-details demo-mp -->
3. **The details and the keys.** A click on a row, or Enter, opens the details
   of its object over the tree: where it sits and why, its status, its facts,
   and, for a DevMachine, a link to the details of Freelens. Tab reaches the
   tree; Down and Up, Right and Left, Home, End, Page Up and Page Down move
   through it and expand or collapse; Escape closes the details, with the row
   of their object in view.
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
     "$state"/downloads/cluster-api/v1.14.4/clusterctl-linux-amd64 describe cluster freelens-capi-md \
     --show-machinesets --show-templates --show-resourcesets --echo --grouping=false \
     --kubeconfig "$state"/freelens-capi-management/kubeconfig
   ```

   Every row of an object that it prints is a row of the tree, under the same
   object; the tree adds what the tool leaves out, the ClusterClass, the
   MachineHealthChecks, the binding and the resources of the ClusterResourceSet.
<!-- pre-review: cluster-tree healthy -->
6. **Every state.** On the cluster of the definitions, the tree of the Cluster
   of each state shows what that state holds: the objects not found of
   `deleting`, the Paused of `paused`, the remediation of `remediation`, and,
   in `no-status`, an IPAddressClaim of the Cluster and its address under Other
   objects.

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
5. **The tenant.** The row Tenant, after the object of the control plane, in
   the details of the Cluster and in the details of the node of the
   KamajiControlPlane in the tree. Without the Kamaji extension it is text:
   the tenant shows in the Kamaji extension, `@freelensapp/kamaji-extension`,
   which is not enabled here, and nothing of `kamaji.clastix.io` is read.
   Install that extension from the Extensions page of Freelens, and go back to
   the cluster: the row is now `TenantControlPlane <name>`, the name a link.
   A click opens the details of Freelens for the tenant over those of the
   extension, with the panel of the Kamaji extension after the section of the
   resource; the close icon of those details shows the details of the Cluster
   again, and one Escape closes both, with the focus back on the name of the
   Cluster in the list. Disable the Kamaji extension on the Extensions page:
   the row turns to its text again, with no reload.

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
confirm. For the review of a milestone the pass runs in CI, and its report and
its screenshots are an artifact of that run, kept 30 days, which is brought to
the maintainer at the review of M1 on a private page; the review then follows
the walks above with the report in hand.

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

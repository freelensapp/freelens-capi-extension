# SPEC-0022: The kubeconfig of a workload cluster

- **Status:** Approved
- **Milestone:** `M3` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.15.1`, commit
  `b56eefae9e83115018d55dcd0e449a9322545f92`, and `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, for what differs
- **Freelens:** 2.2.0, tag `v2.2.0`, commit `29ebe74`
- **Dependencies:** [SPEC-0001](SPEC-0001-reconnaissance.md) (A1 to A3, A12,
  A14, S3, S4), [SPEC-0004](SPEC-0004-clusters.md),
  [SPEC-0018](SPEC-0018-ground-rules-and-scaling.md) (G1 to G12)
- **Approval:** Approved on 2026-12-28 under the maintainer's delegation for the
  work inside M3 (SPEC-0018), after an independent review applied in full and a
  last one over SPEC-0022 and SPEC-0023 together, with what was measured the same day.
  That the copy stays on the disk, readable by its user alone, until it is
  removed, by the maintainer directly

This feature writes nothing to a cluster. It reads a Secret, the first that this
extension reads, and keeps a credential on the disk of the user.

## Goal

Who sees a Cluster that has just come up opens it in Freelens with three clicks,
or saves its kubeconfig with two clicks and a folder. The credential reaches one
file of theirs, and no screen, no log and no other place.

## Upstream reference

A functional reference only: no code, style or text is copied.
`clusterctl get kubeconfig` prints the key `value` of the Secret
`<cluster>-kubeconfig` as it is, with no check and no file
(`cmd/clusterctl/cmd/get_kubeconfig.go:91-95`; SPEC-0001, R4.36).

## Scope

Included, for one Cluster at a time:

- adding its workload cluster to the catalog of Freelens, opening it, reading
  its kubeconfig again, removing it;
- downloading the kubeconfig to a file that the user chooses.

Excluded:

- making a certificate for the user, which the confirmation recommends: it needs
  the private key of the cluster CA, a Secret of A3;
- the second Secrets that some managed providers write for users, which no
  contract names;
- changing the address in a kubeconfig, a merge into `~/.kube/config`, reading
  the Secret with no click, and any request to the workload cluster by this
  extension (G9);
- the way from a Machine to its Node: SPEC-0023. Deleting a Cluster: SPEC-0026.

## The host and the project, as read

Each fact was read in the sources; "T" marks what was tried in Freelens 2.2.0
on 2026-12-28, with a small extension that is not merged. Paths
of the project are at `v1.15.1`; `freelens:` is the host at 2.2.0, with `core/`
for `packages/core/src/`. "Inference" marks what no line says, and "M" what was
measured on a real project on 2026-12-28, at `v1.15.1`.

### The project

- **F1.** The contract of every control plane provider: the Secret is in the
  namespace of the Cluster, is named `<cluster>-kubeconfig` and holds the
  kubeconfig in `value`. Operators may use it "to gain initial access", and it
  "MUST not be shared with other users"
  (`docs/book/src/developer/providers/contracts/control-plane.md:836-855`). A
  Secret that a user supplied keeps its own type (SPEC-0001, R4.39), so it is
  read by its name, the only thing that tells it from the other Secrets of a
  Cluster, of the same type and label (M).
- **F2.** Cluster API writes one client certificate of `system:masters`, inline,
  with the server `https://` and `spec.controlPlaneEndpoint`
  (`util/kubeconfig/kubeconfig.go:57-117`; M). It lasts a year, and the kubeadm
  control plane renews it under half of that, in the Secret alone
  (`util/certs/consts.go:26,30`;
  `controlplane/kubeadm/reconcilers/kubeadmcontrolplane/helpers.go:86-96`).
  Nothing revokes a copy before its date but a new cluster CA (Inference).
- **F3.** The Secret is written once the endpoint is set and the cluster CA
  exists (`helpers.go:51-70`): it was there 10 seconds after the Cluster was
  made, and the API server answered 4 minutes later (M).
- **F4.** Other providers keep the name and the key, not the kind of credential:
  Kamaji can write an address that answers only inside the management cluster
  (its provider at `v0.22.0`,
  `controllers/kamajicontrolplane_controller_resources.go:156-162`), and two
  managed control planes write a token of minutes (read at their releases, never
  tried).
- **F5.** The controllers of Cluster API refuse a kubeconfig that names an
  `auth-provider`, or a file for its token, certificate, key or CA, or that runs
  a command (`exec`) which no flag of theirs allows
  (`controllers/clustercache/cluster_accessor_client.go:137-170`).
- **F6.** `RemoteConnectionProbe` of a Cluster says that the controllers reach
  the cluster (`api/core/v1beta2/cluster_types.go:343-356`), and nothing of the
  computer of the user.
- **F7.** The docker provider, of development, writes the address of a
  container, reached with Docker Engine on Linux and not with Docker Desktop
  (`docs/book/src/reference/clusterctl/developers.md:189-213`).
- **F8.** An access review that names the Secret is allowed to who may read that
  one alone, and one with no name is not; a denial gives no reason (M).

### The host

- **H1.** A cluster in the catalog needs a kubeconfig in a file: the host starts
  its proxy with `--kubeconfig <path>`
  (`freelens:core/main/freelens-k8s-proxy/create-freelens-k8s-proxy.injectable.ts:173-184`).
  It validates the context, the cluster and the user, and nothing else
  (`freelens:core/main/kube-helpers.ts:215-241`). Inference: an `exec` in that
  file runs on the computer of the user, so whoever can write the Secret could
  run a command there.
- **H2.** `addCatalogSource` and `removeCatalogSource` of `Main.LensExtension`
  publish an observable array of `KubernetesCluster`. The host uses neither, and
  removes no source when the extension stops
  (`freelens:core/extensions/lens-main-extension.ts:66-76`). T: the entry shows
  in the catalog with its source and every label, `cluster-api/server` and
  `cluster-api/credential` included, connects as any other, and comes back after
  a restart with its preferences and its place in the hotbar. With the extension
  turned off it goes away when the source is taken away, and stays, connected,
  when it is not.
- **H3.** The host disconnects a cluster whose entity leaves the catalog, and
  deletes no kubeconfig of others
  (`freelens:core/main/cluster/disconnect-clusters-removed-from-catalog.injectable.ts:28-55`).
  It keeps the id, the path and the preferences of each cluster, not its
  credential (`freelens:core/common/cluster/cluster.ts:180-190`), so an entity
  published again with its id finds them. T: a connected cluster goes on with the
  credential of before when its file is replaced or gone; after `disconnect()` of
  the entity in main, opening it reads the new file, or says that the file is not
  there.
- **H4.** The id of an entity becomes a label of a host name
  (`freelens:core/common/utils/cluster-id-url-parsing.ts:14-43`): at most 63
  lower case letters, digits and inner hyphens. The host makes its own of the
  path and the context of a kubeconfig, so it changes with either
  (`freelens:core/main/catalog-sources/kubeconfig-sync/compute-diff.injectable.ts:85`).
- **H5.** The host offers "Remove" for an entity whose `metadata.source` is
  `local` alone, and "Settings" for one of `local` or of none
  (`freelens:core/renderer/before-frame-starts/runnables/setup-kubernetes-cluster-context-menu-open.injectable.ts:25-51`;
  `freelens:core/common/catalog-entities/kubernetes-cluster.ts:115-123`). An
  extension adds entries with `contextMenuOpen` of
  `Common.Catalog.kubernetesClusterCategory`
  (`freelens:core/common/catalog/catalog-entity.ts:95-113,307-313`). T: the event
  comes for every cluster, in the catalog and in the hotbar, so an extension
  looks at its own label; the toolbar of the details of the entity shows only an
  item that has an icon. The page Settings of an entity that is not of `local`
  has every tab but General, so its name and its icon cannot be changed
  (`freelens:core/renderer/components/entity-settings/internal-kubernetes-cluster/general-settings.injectable.tsx:81`).
- **H6.** `K8sApi.KubeJsonApi.forCluster(<id>)` works in main as in a renderer,
  with the rights of the kubeconfig of that cluster
  (`freelens:docs/extensions/api.md:1571-1592`). The client logs the method, the
  address, the status and the length of an answer, never its body, and does not
  quote a 2xx that does not parse
  (`freelens:packages/utility-features/json-api/src/json-api.ts:152-165,494-504`).
  T: in main it reads the Secret in 11 ms. A Secret that is not there and an id
  that is in no catalog are both a 404, and an object that is no `Error`: only a
  look at the catalog tells them apart.
- **H7.** `Main.Ipc.handle` and `Renderer.Ipc.invoke` log no argument;
  `broadcast` logs them and reaches every frame
  (`freelens:core/extensions/ipc/ipc-main.ts:72-88`;
  `freelens:core/common/ipc/ipc.ts:76-84`). T: `event.senderFrame.url` has the id
  of the cluster of the frame as the first label of its host name; the address of
  `event.sender` is that of the window, for every frame.
- **H8.** `getExtensionFileFolder()` is a folder of the extension that updates
  and an uninstall leave there, with "no security done on this folder"
  (`freelens:core/extensions/lens-extension.ts:76-86`).
- **H9.** `getAllClusters()` of `Renderer.Catalog` is observable and gives the
  id, the state and the labels of every cluster of the catalog
  (`freelens:core/features/cluster/enumeration/common/cluster-mapping.ts:61-72`).
  `Main.Navigation.navigate` moves the window, and `/cluster/<id>` opens a
  cluster
  (`freelens:core/main/start-main-application/lens-window/navigate.injectable.ts:23-40`;
  `freelens:core/common/catalog-entities/kubernetes-cluster.ts:103-105`).

## User scenarios

1. **Open a new cluster.** Given a Cluster whose control plane has an address,
   when the user presses "Add to Freelens" and confirms, then the section Access
   reads "In Freelens, not connected" with the end of the certificate, and
   "Open" shows the workload cluster in Freelens.
2. **Download.** Given the same Cluster, when the user presses "Download",
   confirms and chooses a file, then that file holds the bytes of `value`, its
   mode is 0600, and a notification says its path. When they close the dialog of
   the system, no Secret is read and nothing is written.
3. **No permission.** Given a user who may read Clusters and not Secrets, when
   they press either button, then the confirmation names the missing permission,
   its button is off, and no Secret is requested.
4. **No Secret yet.** Given a Cluster whose Secret is not there, when the user
   confirms, then the confirmation stays open with the words of the API server,
   and no file is left.
5. **A kubeconfig that runs a command.** Given a Secret whose user has `exec`,
   when the user confirms Add, then it is refused with why, no file is left and
   no command ran; Download saves it.
6. **After the renewal.** Given a cluster added months ago whose certificate
   ends in 20 days, when the user presses "Update" and confirms, then the file
   holds the credential of now, there is still one entry, and the cluster opens.
7. **Remove, with the Cluster gone.** Given an added cluster whose Cluster was
   deleted, when the user chooses "Remove from Freelens" in the catalog and
   confirms, then the entry and its file are gone.
8. **Freelens starts again.** Given an added cluster, when Freelens restarts,
   then the entry is back with the preferences that Freelens lets the user
   change for it, which its name and its icon are not (P13), and no Secret was
   read.

## Requirements

| ID      | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Check                  |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| **P1**  | The section Access of the details of a Cluster, after Control plane, in the three places that share the sections (SPEC-0018, P2): its rows are the table "The section Access". No action on a row of a list, on the overview or on a node of another kind                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | U4, D1                 |
| **P2**  | "Add to Freelens", "Update" and "Download" each open the shared confirmation, with the words of "What the confirmation says". They are off, with why on hover, on focus and to a screen reader, while the Cluster has no endpoint ("The control plane has no address yet.") and while it is being deleted ("The Cluster is being deleted."). Open and Remove stay on then: they touch the entry alone, and the file outlives the Cluster. "Open" asks nothing: main navigates to the cluster (H9), as a click in the catalog does                                                                                                                                                                                                                                                   | U4, D1                 |
| **P3**  | Main reads the Secret, with one GET, after the confirmation: the table "The requests". The frame sends the id of its management cluster, the namespace, the name and the uid of the Cluster, and gets back an outcome that holds nothing of the Secret. The content never enters a renderer, a log, a notification, an error or a `broadcast`                                                                                                                                                                                                                                                                                                                                                                                                                                       | U1, U3, U5, D1, D6, R1 |
| **P4**  | Main trusts no message: it refuses an unknown field, a namespace or a name that is no name of Kubernetes, and, but for a removal, a management cluster that is not in the catalog or is not that of the frame that sends. It builds the name of the Secret and every path by itself. It serves one message at a time, "open" apart: one that comes meanwhile, also while the dialog of the system is open, is `busy`, and is not kept for later                                                                                                                                                                                                                                                                                                                                     | U3                     |
| **P5**  | Add writes a kubeconfig of its own, never the bytes of the Secret: the current context alone, with the fields of "What Add takes" and names of its own. Anything else that the user or the cluster of that context holds is a refusal, never dropped in silence. Download refuses nothing but a `value` that is missing or empty                                                                                                                                                                                                                                                                                                                                                                                                                                                    | U1, D3, R1             |
| **P6**  | The copy is `kubeconfigs/<id>.yaml` in the folder of the extension, and its record `<id>.json`: the folder 0700, each file 0600 as it is made. Both are written beside, as `.new`, then renamed, the copy first. When a step fails the `.new` files are deleted, and a first copy too, while an Update puts the copy of before back. Where modes do nothing, on Windows, the folder of the profile of the user is what protects them. The id is the first 32 hexadecimal characters of the SHA-256 of `<id of the management cluster>/<namespace>/<name>`. Add replaces the entry that has the uid of the Cluster, else the one of its management cluster, namespace and name, and never makes a second; when the entry of another Cluster has that id, the hash takes `/<uid>` too | U2, D1, D2             |
| **P7**  | Download asks for the file first, with the dialog of the system and `<cluster>.kubeconfig` suggested, then sends the GET, then opens the file, sets 0600, also on one that was there, empties it and writes the bytes as they are. When it fails after the opening, it deletes a file that this save made                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | U2, D4, R3             |
| **P8**  | The extension publishes its entries as it starts, from its folder alone, and takes its source away as it stops. As it starts it deletes every file of `kubeconfigs/` but the copies that have a valid record, and those records. A copy whose record the disk does not give at that moment is neither shown nor deleted. The user is told of each copy that it deletes so, cannot delete or cannot show, by a notification that names the cluster, or the file when the record does not say it. A record says the version of its form: a release reads every form that an earlier one wrote, and leaves alone, neither shown nor deleted, a copy whose record is of a later one                                                                                                     | U2, D2, D5             |
| **P9**  | An entry has the name of the Cluster, or `<name> (<namespace>, <management cluster>)` when another cluster of the catalog has that name as it is added; the source `cluster-api`; a description; and the labels of "The entry in the catalog", which hold all that leaves main of what the kubeconfig says: the host and the port of its server, the kind of its credential and the end of its certificate                                                                                                                                                                                                                                                                                                                                                                          | U2, D1, R1             |
| **P10** | Nothing is renewed by itself. The end of the certificate is in Access, a warning in its last 30 days, an error once past, with "Update" beside it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | U4, D2                 |
| **P11** | Update is Add again, on the same entry, which keeps its name. Once both files are in place, and not before, it disconnects the cluster, since the proxy of the host reads the file as it starts (H1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | U2, D2, R2             |
| **P12** | "Remove from Freelens", in Access and in the menu of the entry in the catalog, takes the entry away, which disconnects it, then deletes the record, then the copy. A record that cannot be deleted is written over with a mark, so that no start publishes it again. When the copy cannot be deleted it says the path, and P8 tries again. It needs no permission and no Cluster                                                                                                                                                                                                                                                                                                                                                                                                    | U2, U4, D5             |
| **P13** | The menu of the entry in the catalog gains "Settings" too, the page of the host, which the host leaves out for a source of its own (H5). For an entry that is of no kubeconfig file of its own the page has no tab "General", so the name and the icon of the entry cannot be changed there; the other preferences can: Proxy, Kubernetes, Terminal, Namespace, Metrics, Node Shell and Debug                                                                                                                                                                                                                                                                                                                                                                                       | U4, D5                 |
| **P14** | The outcomes and their words: the table "The outcomes"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | U4, D3, D4             |
| **P15** | The permission is `get` on `secrets`, which can be limited to the name `<cluster>-kubeconfig`; it is asked as G6 says, with that name (F8). Denied: "Your account may not get the Secret md-kubeconfig in the namespace default." The rows stay, and so do Open and Remove of a cluster added before                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | U3, D6                 |

## Design

### The section Access

```text
 Access
 Freelens        In Freelens, connected           Open   Update   Remove
 Credential      Client certificate, ends 2027-12-28 10:31, in 364d
 Kubeconfig      Secret md-kubeconfig             Download
```

| Row        | When                                                                 | What it says                                                                                                                                                               | Buttons              |
| ---------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Freelens   | No entry has its uid, nor its management cluster, namespace and name | "Not added from here"                                                                                                                                                      | Add to Freelens      |
| Freelens   | One has its uid                                                      | "In Freelens, connected", "connecting" or "not connected", from the catalog (H9)                                                                                           | Open, Update, Remove |
| Freelens   | Else one has the three, with another uid                             | "In Freelens for an earlier Cluster of this name"                                                                                                                          | Update, Remove       |
| Credential | With an entry                                                        | "Client certificate, ends <time>, in <duration>", as the section Certificates of a Machine writes them; "Token: it can end within minutes, and Freelens cannot tell when." | None                 |
| Address    | The server of the entry is not the endpoint of the Cluster           | "<host:port>, from the kubeconfig: it is not the endpoint of the Cluster."                                                                                                 | None                 |
| Kubeconfig | Always                                                               | "Secret <cluster>-kubeconfig"                                                                                                                                              | Download             |

"Not added from here" is all that is known: the user can have the cluster in
Freelens by a file of their own, and only reading the Secret tells whether it
exists. The end of a certificate is no health and no issue (SPEC-0008, P5). An
entry whose management cluster got another id (H4) is found by the uid, and
Update writes the id of now. One that matches no Cluster any more stays in the
catalog, and its menu there still has Settings and Remove.

### The requests

| Sent by                        | Request                                                                                                                                                                  | When                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| The frame, `cluster-writes.ts` | The access review of G6: `get`, `secrets`, the namespace, the name `<cluster>-kubeconfig`                                                                                | As the confirmation of Add, Update or Download opens                  |
| Main, `secret-read.ts`         | `GET /api/v1/namespaces/<namespace>/secrets/<cluster>-kubeconfig`, `accept: application/json`, no body, a limit of 30 seconds, by `forCluster` of the management cluster | Once, after the confirmation; for a download after the file is chosen |

Nothing is written, so G2, G3 and G10 have no case here. While the confirmation
is open the frame compares the uid of the Cluster with that of the store, and
says "Gone" (SPEC-0018) when it differs or is not there. The frame waits 45
seconds for main, and for a save with no limit, since the dialog can stay open.

### What Add takes

| Of the current context | Taken                                                                                            | Refused, with                                                                                                                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The text               | One YAML document or JSON, a mapping                                                             | Anything else, a key twice, an alias, a field that is no text where one is asked: "cannot be read"                                                                                                                   |
| The context            | `namespace`                                                                                      | No current context, or one whose cluster or user is not there: "has no usable context"                                                                                                                               |
| The cluster            | `server`, `certificate-authority-data`, `tls-server-name`, `proxy-url`, `disable-compression`    | A `server` that is not `https`, or that holds a user, a query or a fragment: "has no usable address"; `certificate-authority`: "names a file"; `insecure-skip-tls-verify` that is true: "does not check who answers" |
| The user               | `client-certificate-data`, `client-key-data`, `token`                                            | `exec`, `auth-provider`: "runs a command"; `tokenFile`, `client-certificate`, `client-key`: "names a file"; no credential at all: "holds no credential"                                                              |
| Any of the three       | Nothing else. An empty `extensions` and an `insecure-skip-tls-verify` that is false are left out | "has a setting that this extension does not know"                                                                                                                                                                    |

In the copy the context, the cluster and the user are all named `<cluster>`.
A parser can quote the text that it could not read, so only a reason of this
closed list leaves the module.

### The entry in the catalog

One `KubernetesCluster` for each copy, in an observable array of the host's
mobx, with its phase "disconnected" at first and `spec.kubeconfigPath` and
`spec.kubeconfigContext` of the copy. Its description: "Workload cluster
<namespace>/<cluster> of <management>". Its labels:

| Label                                                             | Value                                                      |
| ----------------------------------------------------------------- | ---------------------------------------------------------- |
| `cluster-api/management`                                          | The id of the management cluster in the catalog            |
| `cluster-api/namespace`, `cluster-api/cluster`, `cluster-api/uid` | Of the Cluster                                             |
| `cluster-api/server`                                              | `<host>:<port>` of the kubeconfig                          |
| `cluster-api/credential`                                          | `token`, or the end of the client certificate, in RFC 3339 |

The record holds these, the name of the entry and that of the management
cluster, and no credential, with the version of its form, which is 1. It is
valid when it passes a check of that form (P8).

### What the confirmation says

The confirmation of SPEC-0018, with "What is read and written" as the title of
its list. It asks for no name: nothing is taken away from a cluster. "md" is the
name of the entry where the words are about the catalog (P9).

```text
 Add the cluster md to Freelens
 Namespace   default
 Cluster     md
 Read from   management

 What is read and written
   GET Secret default/md-kubeconfig
   A file in the data folder of Freelens, on this computer, for you alone
 What happens then
   md appears in the catalog. Freelens connects to it when you open it, from
   this computer, at the address in its kubeconfig, expected 10.10.0.20:6443.
 Keep in mind
   This is an administrator credential, with full control of the cluster md.
   It is meant for a first access: give it to nobody, and for lasting access
   make a certificate of your own.
   It cannot be taken back before it ends: deleting the file revokes nothing.
   The file stays until you remove md from Freelens, also when this extension is
   turned off or uninstalled.

                                         [ Cancel ]  [ Add to Freelens ]
```

| Case                                                                                           | Its words                                                                                                                                                                               |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Download, title and button                                                                     | "Download the kubeconfig of md", "Choose the file"                                                                                                                                      |
| Download, the second line of the list                                                          | "The file that you choose next, for you alone"; on Windows, for both, "with the permissions of its folder"                                                                              |
| Download, "What happens then"                                                                  | "The kubeconfig is saved as it is, unchecked. It connects to the cluster from where the address in it can be reached."                                                                  |
| Download, "Keep in mind"                                                                       | As above, without the last sentence                                                                                                                                                     |
| Update, title and button                                                                       | "Read the kubeconfig of md again", "Update"                                                                                                                                             |
| Update, "What happens then"                                                                    | "The file that Freelens keeps is replaced. If md is connected, it is disconnected: open it again."                                                                                      |
| The row Initialized of the Cluster reads No (SPEC-0004, P27)                                   | "The control plane is not up yet: md does not answer until it is."                                                                                                                      |
| Else, `RemoteConnectionProbe` of the Cluster is False, in the status model                     | "Cluster API itself cannot reach this cluster now, so Freelens may not either."                                                                                                         |
| The infrastructure is a `DevCluster` or a `DockerCluster` of `infrastructure.cluster.x-k8s.io` | "The docker provider gives an address that answers only on a computer with Docker Engine on Linux. Elsewhere, download the file and change its server as the book of Cluster API says." |
| Remove, title and button                                                                       | "Remove md from Freelens", "Remove"                                                                                                                                                     |
| Remove, the list                                                                               | "The file of its kubeconfig, on this computer: deleted"                                                                                                                                 |
| Remove, "What happens then"                                                                    | "md is disconnected and leaves the catalog. The workload cluster is not touched."                                                                                                       |
| Remove, "Keep in mind"                                                                         | "Its credential still works until it ends, for who has another copy."                                                                                                                   |

In the catalog there is no frame of a cluster, so no shared confirmation: Remove
asks there with the `ConfirmDialog` of the host, in the same words, and shows
its failure as a notification by itself (SPEC-0018, H5).

### The outcomes

| Outcome       | When                                                                                              | Where, and its words                                                                                                                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `added`       | The copy and the entry are there                                                                  | Notification: "The cluster md is in Freelens. Open it from its details or from the catalog."; for Update "Freelens has the kubeconfig of now for md."                                                            |
| `saved`       |                                                                                                   | Notification: "The kubeconfig of md is in <path>. It is an administrator credential: keep it to yourself."                                                                                                       |
| `closed`      | The dialog of the system was closed                                                               | The confirmation as it was, with nothing said                                                                                                                                                                    |
| `removed`     |                                                                                                   | Notification: "The cluster md is no longer in Freelens."; with a file that stayed, an error: "It could not delete <path>, which holds a credential: delete it yourself."; its record too: see the notes          |
| `refused`     | A 4xx of the API server                                                                           | The confirmation: "The cluster did not give the Secret. <kept>" and the message as it came; for a 404 also "The control plane writes it once it has an address and its certificates: try again later."           |
| `not-usable`  | P5                                                                                                | "This kubeconfig <reason>, so it was not added. <kept>"; then "Download it to read it."                                                                                                                          |
| `no-value`    | `value` missing or empty                                                                          | "The Secret md-kubeconfig holds no kubeconfig. <kept>"                                                                                                                                                           |
| `not-written` | The disk refused                                                                                  | "The file could not be written: <code of the system>.", the path, and <kept>; or, when it could not be undone, as in a file that was there before a save, "<path> may hold a part of the credential: delete it." |
| `busy`        | P4                                                                                                | "Freelens is still busy with another kubeconfig, or its window to choose a file is open. End that first, then try again."                                                                                        |
| `not-there`   | An "Open" of an entry that is gone                                                                | Notification: "The cluster md is not in Freelens any more: add it again."                                                                                                                                        |
| `not-taken`   | A message that main refuses by P4                                                                 | "Freelens did not take this request, and nothing was done. Close the details, open them again and try once more."                                                                                                |
| `no-answer`   | A 5xx, a 2xx that is no Secret, no answer in 30 seconds; or main itself failed, or did not answer | "The cluster did not answer. <kept>"; for main "Freelens did not answer: look at the section Access before you try again."                                                                                       |

`<kept>` is "Nothing was kept.", and for an Update "The file of before is still
there." A failure leaves the confirmation open with its button on (G7). Why a
cluster does not connect is said by Freelens, as it opens.

### The modules

| Module                                     | What it holds                                                                                                                          |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `src/common/kubeconfig/messages.ts`        | The message and the outcomes, as types and guards; the names of the channels and of the labels                                         |
| `src/main/kubeconfig/secret-read.ts`       | The one GET, and the decoding of `value`                                                                                               |
| `src/main/kubeconfig/usable-kubeconfig.ts` | "What Add takes", pure: a text in, a kubeconfig of our own or a reason out; the end of the certificate, with `X509Certificate` of Node |
| `src/main/kubeconfig/entries.ts`           | The folder, the copies, the records and the source of the catalog                                                                      |
| `src/main/kubeconfig/save-file.ts`         | The dialog of the system, taken from Electron at each save, and the file                                                               |
| `src/main/kubeconfig/ipc.ts`               | P4, and the one line of the log                                                                                                        |
| `src/common/views/cluster-access.ts`       | The rows of Access, `accessOf(cluster, clusters)`, and the plans of the confirmations; pure                                            |
| `src/renderer/details/access-section.tsx`  | The section                                                                                                                            |
| `src/renderer/catalog-menu.ts`             | The two entries of the menu of the catalog, taken away as the extension stops                                                          |

A `KubeconfigRequest` has the `verb` "kubeconfig", an `act`, "add" (also for
Update), "save", "remove" or "open", and the four texts of P3. A
`KubeconfigOutcome` is a union on `state`: `opened`, and the rows of "The
outcomes" with what their words need, a message of the API server, a path, a
code of the system or a reason of the closed list. An outcome is always a value,
since Electron adds words to a rejected `invoke`. In the frame `sendWrite` hands
a `KubeconfigRequest` to main, and nothing else does (G8), but for `tellMain` of
the same module, for the menu of the catalog and for Open ("Notes and
deviations"). Main logs the act and the state of each outcome, with
`Common.logger`, and nothing else.

The one new dependency is `js-yaml`, in `dependencies`, at the version of the
catalog of Freelens, the parser that the host reads a kubeconfig with.

### Safety

- `read-only.test.ts` reads `src/main` too. `secret-read.ts` alone names
  `secrets` and `forCluster`, with one `.get(` and no other verb; `entries.ts`
  and `save-file.ts` alone import `node:fs`, and `save-file.ts` alone
  `electron`; `ipc.ts` alone names `Common.logger`, once; no module imports
  `child_process`, calls `console` or `broadcast`, or names `Common.Store`. In
  the renderer `cluster-writes.ts` alone names `secrets`, for the question of G6
  and with no request to `/secrets`, and alone calls `Renderer.Ipc.invoke`, once.
- Amended by SPEC-0023: two modules more are admitted by the rules above,
  whichever spec comes first. `src/renderer/visits/channel.ts` calls
  `Renderer.Ipc.invoke` too, for `visit` and `take` alone, and
  `src/main/visits.ts` alone calls `broadcast`, for `arrive` with no argument.
- A case plants a kubeconfig whose key and token are two known texts, makes
  every step fail in turn, and finds neither in an outcome, a record, a label or
  a line of the log.
- What is not promised: a program that runs as the same user can read the copy,
  as it can read `~/.kube/config`.

### Standard or ad hoc, themes, processes

Nothing is ad hoc. It is the first work of this extension in main (A1). Checked
in a dark and a light theme, and by the keyboard alone. The words go to
DESIGN.md, "Actions".

## Tests

### The trial, before the code

Done on 2026-12-28, on Linux, in Freelens 2.2.0 started from its sources, with a
small extension that is not merged and the two workload clusters of the real
project. Every row holds, so no way of the last column was taken. What it showed
of the host is marked "T" above.

| Tried                                                                                                                                                                                        | Seen                                                                                                                                                                                                                                                                                                                                                                                                     | If it had failed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| S3: an entity of `addCatalogSource` shows in the catalog, connects, is found by the frame with its labels, comes back after a restart with its preferences, and goes away with the extension | Holds. Connected and drawn in 6 seconds. After a restart of the application the entry is back, disconnected, with its id, its labels, its place in the hotbar and the preference that was set, and no Secret was read. The host removes nothing by itself when the extension stops: `removeCatalogSource` does. The catalog shows every label. The name and the icon are not among the preferences (P13) | The copy goes to `<userData>/kubeconfigs`, which the host watches: P6 changes its path, P8, P12 and P13 fall to the "Remove" and "Settings" of the host, whose Remove takes the context out of the file and leaves the file there, the key of the user in it (`freelens:core/features/cluster/delete-dialog/main/remove-context-channel-listener.injectable.ts:32-70`), the labels go, so SPEC-0023 loses its first way, and the words on the extension that is turned off go too. No API promises that path: the maintainer decides again |
| S4: with the log of main at its most verbose (`LOG_LEVEL=silly`), a download leaves no part of the credential in the logs of main and of the frames, nor in a file of the profile            | Holds for four reads of the Secret in main and for Add, Update, a restart and Remove: the key, the certificate and the token were searched for in 35989 files, those of the profile and the logs, and the copy alone holds them. The log at `debug` names the address of the Secret, with no body. The write to a file that the user chooses was not tried: D4 and D6 do                                 | The action waits for a fix of Freelens                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `forCluster` in the main process of an extension reads the Secret                                                                                                                            | Holds, in 11 ms. A Secret that is not there and an id that is in no catalog are both a 404, so main looks at the catalog first (P4)                                                                                                                                                                                                                                                                      | The frame reads it and hands it to main by `invoke`: A3 still holds, P3 does not, so the maintainer decides again                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `event.senderFrame` tells the cluster of a frame                                                                                                                                             | Holds: the id is the first label of the host name of its `url`; from the root window there is none. The name of the frame is that of a context, and proves nothing                                                                                                                                                                                                                                       | P4 loses that check, and keeps the others                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `contextMenuOpen` reaches an extension in the catalog and in the sidebar                                                                                                                     | Holds, in the catalog and in the menu of the hotbar, for every cluster of the catalog, so the labels of the entry decide. In the toolbar of the details of the entry an item with no icon is left out                                                                                                                                                                                                    | Remove is in Access alone, and in a page of the extension that lists its entries                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `disconnect()` of the entity in main, then opening it, reads a replaced file                                                                                                                 | Holds: a connected cluster goes on with the credential of before until then, and opening it again took 1 to 16 seconds                                                                                                                                                                                                                                                                                   | Update takes the entity away and publishes it again                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

### Unit

| Check | File                                                                                                              | Rules                   | Cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----- | ----------------------------------------------------------------------------------------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1    | `src/main/kubeconfig/usable-kubeconfig.test.ts`, `secret-read.test.ts`                                            | P3, P5                  | Each cell of "What Add takes", a hostile YAML (aliases that grow, a second document, a key twice), JSON; the kubeconfig that comes out, whole; the one request; a 403, a 404, a 500, no answer; the two planted texts                                                                                                                                                                                                                                                  |
| U2    | `entries.test.ts`, `save-file.test.ts` beside them                                                                | P6 to P9, P11, P12      | On a real folder of the test: the modes, also on a file that was there; a failure at each step, that of the record included, at a first Add and at an Update; a save that fails halfway, over a file and over none; adding twice, also with another id of the management cluster; two Clusters of one name; a start with a copy alone, a record alone, a broken record, a `.new`; the source taken away; a file that cannot be deleted; the dialog closed sends no GET |
| U3    | `ipc.test.ts` beside them, `src/renderer/writes/cluster-writes.test.ts`                                           | P3, P4, P15             | Each refusal of P4; a second message while the dialog is open is `busy`, and an "open" is not; a removal whose management cluster left the catalog; the access review; what `sendWrite` hands to main, whole                                                                                                                                                                                                                                                           |
| U4    | `src/common/views/cluster-access.test.ts`, `src/renderer/details/access-section.test.tsx`, `catalog-menu.test.ts` | P1, P2, P10, P12 to P14 | Every row and every word of the tables of words; a day over and under 30 days, and past the end; the buttons off, and with a Cluster that is being deleted Remove on; the lines on the control plane, on the probe and on the docker provider                                                                                                                                                                                                                          |
| U5    | `src/renderer/read-only.test.ts`                                                                                  | P3                      | The rules of "Safety", each with a planted line that fails it                                                                                                                                                                                                                                                                                                                                                                                                          |

### In Freelens, on the definitions

Steps of the session `actions` of SPEC-0018. It makes, and deletes at its end,
the Secret of a Cluster of the fixtures, whose kubeconfig leads back to the same
kind cluster with the token of a ServiceAccount of the session: so the entry
connects with no controller. The dialog of the system is stood in for in main.
The GET of the Secret is counted in the log of the main process (H6), since the
frame does not send it.

| Check | Rules            | Scenario and evidence                                                                                                                                                                                                              |
| ----- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1    | P1 to P3, P6, P9 | Scenario 1, from the page and from the node of the tree, once by the keyboard: one review, one GET after the confirmation and none before; the file, its mode and its fields; the labels; the namespaces of the cluster that opens |
| D2    | P6, P8, P10, P11 | Scenarios 6 and 8: first a kubeconfig with a certificate of 20 days that the session signs and that does not connect, then the one that does: the warning, one entry after Update, its preference kept, no GET at the restart      |
| D3    | P5, P14          | Scenarios 4 and 5: the `exec` would make a file, and no file is there; a `tokenFile`; a `value` missing; the words, and an empty folder after each                                                                                 |
| D4    | P7, P14          | Scenario 2, its bytes compared with `kubectl`, over a file that had 0644; the dialog closed: no GET; a folder with no right to write; on Linux `/dev/full`, which opens and takes nothing: its words                               |
| D5    | P8, P12, P13     | Scenario 7, and Remove from Access; Settings opens; the extension turned off and on: the entry goes and comes back                                                                                                                 |
| D6    | P3, P15          | Scenario 3 in the restricted session: no GET of a Secret. At the end of all, with the log as in S4, the logs of main and of the frames and the files of the profile are searched for the token: the copy alone holds it            |

`TEST_PLANT_KUBECONFIG` logs the token in a planted run, which turns D6 red.

### With the real project

In `actions-real` of SPEC-0018, on Linux with Docker Engine (F7).

| Check | Rules      | Scenario and evidence                                                                                                                                                                                                                              |
| ----- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1    | P3, P5, P9 | `freelens-capi-md` added and opened: Freelens lists the Nodes that its Machines name; the end in Access is that of the certificate in the Secret; its entry removed, no file left; the logs and the profile searched for the private key, as in D6 |
| R2    | P11, F2    | The Secret deleted with `kubectl`, so that the control plane writes it again: Update brings the new certificate, and the cluster opens                                                                                                             |
| R3    | P7         | The downloaded file equals what `clusterctl get kubeconfig` prints, but for its last newline, and lists the Nodes with `kubectl`                                                                                                                   |

The two cases of F4 have unit cases alone: the test environment has neither.

## Pull requests

Each can be merged alone, with its documents and its checks seen failing. 2 to 4
come after the second of SPEC-0018, which makes the sessions that they extend.

1. **The trial.** Its facts in this spec, and what they change. No code.
2. **Download.** The section Access with its row Kubeconfig, `secret-read.ts`,
   `save-file.ts`, `ipc.ts`, the check of Safety in main; U1, U3 to U5 for it,
   D3, D4, D6, R3; the README.
3. **Add and Remove.** `usable-kubeconfig.ts`, `entries.ts`, Open, the menu of
   the catalog; U1 to U5 for them, D1, D3, D5, D6, R1.
4. **Update and the end of the certificate.** P10, P11; D2, R2. The roadmap row
   becomes Done.

## Success criteria

- From open details of a Cluster to its Nodes in Freelens: three clicks, "Add to
  Freelens" twice and "Open".
- It fails if a part of a credential is found anywhere but in the copy and in
  the chosen file, if a Secret is read with no confirmation, if a command of a
  kubeconfig runs, if a removed entry leaves its file with no word, or if a
  Cluster gets two entries.

## Changes to the approved specs

- **SPEC-0001**: A1, saving a file runs in main too, after S4. A3 and A14, "the
  content of a Secret" is never shown: the address of its server, the kind of
  its credential and the end of its certificate are, which are no credential
  (P9). S3 and S4 get their answers. R7.22: at 2.2.0 main writes a pasted
  kubeconfig. R3.26: the contract is at lines 836-855 of its page.
- **SPEC-0004**: the section Access; its "Scope" points here for the kubeconfig.
  **SPEC-0007**: the section in the catalog of the walk.
- **SPEC-0018**. Its types: `WriteRequest` gains `KubeconfigRequest`, with its
  outcomes and "The outcomes" beside its states; the title of the list of
  writes, "Read from" and "Keep in mind" come from the plan; `mayWrite` asks for
  the `get` of G6, and "Not allowed" says it as P15. `ALLOWED_WRITES`: the core
  group, `secrets`, the verb `kubeconfig` with its acts, "save" in pull request
  2 here, "add", "remove" and "open" in 3. `sendWrite` gives that verb to main
  and reads nothing after it; from the catalog, which has no cluster of the
  frame (H10), a removal carries the labels of the entry. "Safety": the one
  `Renderer.Ipc.invoke`, and `forCluster` in `secret-read.ts` of main. G11:
  Remove and Settings in the menu of an entry, which is no object of the
  cluster, with the `ConfirmDialog` there; Remove and Open on a Cluster that is
  being deleted, for the reason of P2.
- **SPEC-0023** finds the entry by the labels of P9. **SPEC-0026** says in its
  confirmation that a cluster that is in Freelens stays there until it is
  removed.
- **README.md**: the row `secrets`, `get`, one name, only after a confirmation;
  where the copy is, and to remove the clusters before an uninstall.
  **ARCHITECTURE.md**, "Processes": main. **ROADMAP.md**: this row alone.

## Assumptions and decisions

Decided while drafting:

- Add writes a kubeconfig built from a list of fields, not the bytes checked for
  bad ones: a field that nobody thought of cannot reach the proxy of the host.
- A record for each copy, no list of all: one broken file costs one entry.
- The id comes from the names and not from the uid, so that a Cluster made again
  finds its entry and its preferences; the uid tells the two apart, and finds
  the entry when the id of the management cluster changed.
- The facts that a view needs are labels of the entry: one source, which the
  catalog keeps live, and no message to ask for them.
- The chosen file is written in place and not renamed over: a sandboxed Freelens
  can be given that one path alone.
- A token is added, with its words: it is the only credential of some providers.
- A kubeconfig that does not check its server is refused for adding: the
  credential is not sent to whoever answers.

Answered on 2026-12-28, each as this spec proposed, under the delegation for M3,
and the first, that the credential stays on the disk, by the maintainer directly:

1. The copy lives in the folder of the extension and is published by it: the
   clusters leave the catalog when the extension is off, and an uninstall leaves
   the files. The folder of the host has neither limit, and no API promises it.
2. A kubeconfig that runs a command or names files is refused for adding, as
   Cluster API does by default, and allowed for downloading.
3. The server and the end of the certificate are shown, against A3 and A14.
4. No renewal by itself, and no removal when the Cluster goes: this extension
   cannot tell a deleted Cluster from one that was moved or that it cannot see.

Added at the approval, under the same delegation: P8 tells the user which copy it
deleted, and a record has the version of its form. A copy that goes in silence
after an update would read as a defect.

## Notes and deviations

Points 2, 3 and 4 of "Pull requests" are one pull request, the whole feature.

Seen on 2026-12-28, in the trial and on the real project, against what this spec
said:

- **The page Settings of an entry has no tab "General"** (P13, scenario 8, H5):
  the name and the icon of an added cluster cannot be changed. Corrected above.
- **An entry taken away while its cluster is on screen** leaves the window at
  the address of that cluster, with nothing in it.
- **Not tried**: a packaged Freelens, macOS and Windows, and a read of the
  Secret through a management cluster that is disconnected.

Decided while implementing, under the delegation for M3 and not by the
maintainer:

- **A copy that is deleted at the start is told** (P8). Main cannot notify, and
  a `broadcast` is forbidden ("Safety"), so the root window asks main once, as
  it starts, by a message of its own on the same channel, and shows an error for
  each name, which stays until it is closed: "The cluster md left Freelens: what
  was kept about it could not be read, so its kubeconfig was deleted. Add it
  again from its details." When the name cannot be read either, it says "A
  cluster that was added from its details".
- **What else the start says** (P8, P12). A copy with no record was no entry any
  more, as after a removal that could not delete it, so nothing says that a
  cluster left: "The kubeconfig of md was still on this computer, with no entry
  in Freelens: it is deleted now.", which is no error. A copy that cannot be
  deleted, one that a stop left half made among them, is told as an error with
  its path at each start: "<path> could not be deleted, and it holds a
  credential: delete it yourself."
- **A record that cannot be deleted** (P12) is written over in place with
  `{"form":1,"name":"md","removed":true}`, no valid record: what refuses to
  delete it, such as a folder that became read-only, can refuse the copy too, and
  the next start would publish the two again with no word. That start tells such a
  copy as one with no entry. When the record cannot be written over either, the
  error of the removal says "It could not delete <path>, which holds a
  credential: delete it yourself, or the cluster is in the catalog again the next
  time that Freelens starts."
- **A record that the disk does not give** is not one that is not valid (P8):
  nothing of it is deleted, and an error says "The cluster md is not in the
  catalog now: what is kept about it could not be read this time. Its kubeconfig
  stays in <path>: start Freelens again, or delete that file."
- **The confirmation of a first Add names the entry that main will make** (P9)
  in "appears in the catalog" and in "The file stays until you remove", by the
  one function that main uses; the title, the credential and the control plane
  are of the Cluster.
- **A first Add whose id the entry of another Cluster has** (P6) takes another
  id, of the names and the uid. An entry that kept its id under another
  management cluster can have it, when the old id comes back. Before, that Add
  wrote over the file of the other Cluster with no word, since the frame finds an
  entry by its uid and its names and never by the id.
- **A file that was there is emptied only after its mode was set** (P7): when the
  mode cannot be set it stays as it was, and "Nothing was kept." is true.
- **An error of main itself** is "Freelens did not answer: look at the section
  Access before you try again.", and never the silence of the cluster. A folder
  that the host cannot make is `not-written`, with the path when the system says
  it, and a removal does not ask the host for the folder again.
- **"This extension never reads a Secret"**, beside the name of the data Secret
  of a bootstrap object, was no longer true: it reads "not read: this extension
  never reads the Secret of the bootstrap data" (SPEC-0008).
- **The record has a version of its form** (P8), `form: 1`. A case holds the
  text of a record of that form, which is never edited: a new form adds a case
  beside it. A record of a later release, for somebody who went back, is neither
  shown nor deleted. An Add of the same Cluster writes over it.
- **Three states more than the draft had**, now in "The outcomes": `not-there`, an "Open" of an entry
  that is gone, "The cluster md is not in Freelens any more: add it again.";
  `not-taken`, a message that main refuses by P4, "Freelens did not take this
  request, and nothing was done. Close the details, open them again and try once
  more."; and `no-answer` says who did not answer, the cluster or Freelens.
- **An eighth reason of the closed list**, now in "What Add takes": "cannot be read",
  for a text that is no kubeconfig, a second document, a key twice or a field
  that is no text. No alias of YAML is accepted: Cluster API writes none, and
  aliases can make a small text grow without end.
- **More that Add refuses**: a certificate with no key, or one that cannot be
  read, is "holds no credential"; a `proxy-url` with a user or a password is
  "has a setting that this extension does not know"; a name that stands twice
  among the contexts, the clusters or the users is "has no usable context".
- **A certificate and a token together** are both kept, and the label is the end
  of the certificate.
- **An entry found by its uid under another id of the management cluster keeps
  its own id** (P6), and so its preferences: that Add never makes a second entry
  wins over how the id is made. Its labels and its record take the management
  cluster of now.
- **`sendWrite` is given a write with its target**, the Secret, its lines and
  the `KubeconfigRequest`, since the confirmation needs a target; main gets the
  `KubeconfigRequest` alone.
- **`tellMain` hands a `KubeconfigRequest` to main as `sendWrite` does**, for the
  menu of the catalog, where the dialog of the host confirms (P13), and for Open,
  which asks nothing (P2). It takes no other write, so that the confirmation of
  the extension is still the one module that imports what sends to a cluster
  (SPEC-0018, G4), which the check of Safety holds.
- **One outcome of the confirmation, `told`**, stands for every state of a
  `KubeconfigOutcome`: it carries the words, which
  `src/common/views/cluster-access.ts` makes, and how the confirmation ends:
  closed, closed with a warning, kept open, or as it was.
- **Open and Remove ask for no permission** (G6): they send nothing to the
  cluster. Removing what is not there any more counts as removed.
- **The row of the place** reads "Read from" for Add, Update and Download, and
  "Management cluster" for Remove, which reads nothing.
- **The lines on the control plane, on the probe and on the docker provider**
  stand under "What happens then", for Add, Update and Download.
- **D2 turns the extension off and on** in the place of a restart: the session
  cannot restart Freelens, and the same code runs as the extension starts. A
  restart of the application was tried by hand ("The trial, before the code").
- **D5 has two parts**: Remove from Access and the extension turned off are in
  the steps of D1 and D2, and the menu of the catalog comes last, with the
  Cluster gone. In D4 `/dev/full` takes nothing and has a mode of its owner, so
  who is not root is stopped at the mode, before anything changes, and reads
  "Nothing was kept."
- **R3 compares the file with the Secret**, as `kubectl` reads it, and not with
  what `clusterctl get kubeconfig` prints: the scripts run the pinned clusterctl
  for the commands of their session alone.
- **The names of the labels** are constants of
  `src/common/kubeconfig/messages.ts`, which SPEC-0023 reads.
- **Main finds an entry** by the uid, then by the three names of its record, as
  the frame does, and never by the id (P6): one that kept its id under another management cluster would
  else get a second entry when its Cluster is made again.
- **What the copy has, to the letter** ("What Add takes"): the address is written
  again by the URL parser of main, its origin and its path, so that the label
  says where the client goes, and one with a query or a fragment "has no usable
  address"; a field that is null or empty is one that is not there; a `proxy-url`
  is `http`, `https` or `socks5`; half of a certificate with its key "holds no
  credential" also with a token beside it.
- **Main looks for the management cluster again before the GET**, since a dialog
  can stay open for long: the client answers 404 for a cluster that left the
  catalog as for a Secret that is not there. That is "The cluster did not
  answer."
- **A chosen file on a device** has nothing to flush (P7): `EINVAL` of the flush
  is no failure.
- **The root window is the one with no parent.** `getActiveCluster()` does not
  tell it from the frame of a cluster: the host sets it there too, to the cluster
  on screen (`freelens:core/renderer/components/cluster-manager/cluster-view.tsx:105`).
- **The question on the dropped copies is asked again once**, after 5 seconds,
  when main does not answer: main can declare its channel after the root window
  asks.
- **Two more reasons for a button that is off** (P2): "The Cluster is not there
  any more.", for Add, Update and Download, before the other two; and, for every
  button, "Freelens does not say which cluster this is, so nothing can be done
  from here.", while the frame has no cluster or the Cluster no uid.
- **The words on a file that could not be undone** begin with the code of the
  system too: "The file could not be written: ENOSPC. <path> may hold a part of
  the credential: delete it."
- **Remove sends the labels of the entry** from Access too, and not the names of
  the Cluster on screen, so the entry of an earlier Cluster, or of another id of
  the management cluster, is the one that goes.
- **The two addresses are compared by host and port**, an IPv6 with or without
  its brackets. Nothing is said while the Cluster has no endpoint.
- **The focus** goes to the first button of Access when the one that was pressed
  leaves the section.
- **R2 changes an annotation of the control plane** after it deleted the Secret:
  its controller follows no Secret, and its next round can be minutes away.
- **The steps have a Cluster of their own** and not one of the fixtures: a copy
  of `without-topology` with its endpoint, which D5 can delete. Its ServiceAccount
  is bound to `cluster-admin`, so that the frame of the entry is refused nothing.
- **The removal of R1 is in R2**, which needs the entry first, and the dialog of
  the system is stood in for through the inspector of main that Freelens dev
  opens.

Changed on 2026-12-30, after a trial that looked for the buttons by the words
that they show:

- **The accessible name of each button holds the words that it shows.** That of
  Add was "Add md to Freelens" and that of Update "Read the kubeconfig of md
  again", so who says the words of the button to the computer, or looks for them
  in the list of a screen reader, found neither. They are "Add to Freelens: md"
  and "Update the kubeconfig of md". The titles of the confirmations stay.

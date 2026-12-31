# SPEC-0026: Deleting a Cluster

- **Status:** Approved
- **Milestone:** `M3` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.15.1`, commit
  `b56eefae9e83115018d55dcd0e449a9322545f92`, and `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, for what differs
- **Freelens:** 2.2.0, tag `v2.2.0`, commit `29ebe74`
- **Dependencies:** [SPEC-0018](SPEC-0018-ground-rules-and-scaling.md) (G1 to
  G12, the module of the writes, the confirmation),
  [SPEC-0021](SPEC-0021-actions-on-machines.md) (the `DeleteRequest`),
  [SPEC-0001](SPEC-0001-reconnaissance.md) (R4.69 to R4.79, A2, A3, A7),
  [SPEC-0003](SPEC-0003-status-model.md),
  [SPEC-0004](SPEC-0004-clusters.md), [SPEC-0005](SPEC-0005-cluster-tree.md)
- **Approval:** Approved on 2026-12-28 under the maintainer's delegation for the
  work inside M3 (SPEC-0018), after an independent review applied in full and a
  last one over SPEC-0024 to SPEC-0026 together, with what was measured the same day

This feature writes to the cluster. The rules G1 to G12 and the words of the
confirmation are those of SPEC-0018: this spec says only what it adds.

## Goal

Who no longer needs a workload cluster deletes it from its details, and reads
first, in one place, which machines go, what stays and may still cost, and what
is lost for good. The one Cluster that must not be deleted from here, the one
that runs the controllers, is refused.

## Upstream reference

A functional reference only: no code, style or text is copied. The book deletes
the Cluster object with `kubectl delete cluster`, and warns that deleting the
file it came from can leave infrastructure behind
(`docs/book/src/user/quick-start.md:2147-2153`). `clusterctl` has no command
that deletes a workload cluster.

## Scope

Included: deleting one Cluster, with what the project deletes after it.

Excluded, and where it goes:

- deleting a Machine: SPEC-0021; pausing and resuming: SPEC-0019;
- taking a finalizer or the annotation of a hook away, and any other way to
  force a deletion that waits: never (G9);
- another propagation policy (F8), several Clusters at once (G11), the
  ClusterClass, the namespace, and what is left at the provider;
- the entry of the workload cluster in Freelens: SPEC-0022. It stays in the
  catalog, and its kubeconfig on the disk, until the user removes it there or from
  the section Access, and "What stays" of the confirmation says so.

## The host and the project, as read

Paths of the project are at `v1.15.1`, `cluster` being
`core/reconcilers/cluster/cluster_controller.go`; `freelens:` is the host at
2.2.0. "Inference" marks what no line says; "Measured", what was measured on a
real project on 2026-12-28: Cluster API `v1.15.1` with its development provider,
an API server `v1.37.0`. At `v1.14.4` F1 to F10 read the same, but for the
finalizer of R4.78.

- **F1.** R4.69 to R4.76 hold: one DELETE of the Cluster is the whole request,
  and its controller then deletes the workers, the control plane and the
  infrastructure, each step when the one before is gone (`cluster:349-521`). The
  control plane Machines of a Cluster that names no control plane go with the
  workers, in one pass (R4.73; `cluster:383-403,694-708`). It has no limit of
  time. Measured: these stages, in this order, 18 seconds for one control plane
  Machine and one worker, with no drain.
- **F2.** The webhook of the Cluster refuses no deletion
  (`core/webhooks/admission/cluster.go:156-159`), but it is asked, and with its
  policy `Fail` no Cluster can be deleted while it does not answer
  (`core/config/webhook/manifests.yaml:181-202`).
- **F3.** Nothing is drained: a Machine of a Cluster in deletion skips the hooks
  before the drain, the drain and the wait for its volumes
  (`core/reconcilers/machine/machine_controller.go:482-489,797-802`). The
  members of the control plane go together
  (`controlplane/kubeadm/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:814-849`).
- **F4.** These hold a deletion that was accepted, for as long as they last:
  - a pause of the Cluster, by either form: its controller returns before
    everything (`cluster:171-173`; `util/paused/paused.go:94-115`). Measured,
    with `spec.paused`: the DELETE answers 200, nothing goes, `Deleting` stays
    `False` and the deletion time alone says it; the deletion starts by itself
    at the resume;
  - the pause of one part, which holds that part (R4.60);
  - a ClusterClass that is not there, when the Cluster has the finalizer
    `cluster.cluster.x-k8s.io`: the controller stops with an error before it
    writes any condition (`cluster:178-201`). Not tried: the webhook refuses to
    delete a class in use (`core/webhooks/admission/clusterclass.go:78-93`).
    Measured: a Cluster created with a class that is not there never gets the
    finalizer, and one DELETE removes it at once;
  - a hook before the termination of a Machine, which is not skipped
    (`machine_controller.go:600-621`); the KubeadmControlPlane takes away its
    own alone, `kcp-cleanup`
    (`api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:66`);
  - a hook BeforeClusterDelete of a runtime extension (`cluster:353-361`);
  - a provider whose controller does not run. Inference: its objects keep their
    finalizers.
- **F5.** What had the deleted objects as owner is garbage collected (R4.79;
  `docs/book/src/reference/api/owner-references.md:30-74`). Measured with a
  KubeadmControlPlane, about 10 seconds after: the MachineHealthChecks, the
  templates made for the Cluster and every Secret of it, the certificates and
  the kubeconfig among them, are gone; the ClusterClass with its templates and
  the ClusterResourceSet with its ConfigMap stay.
- **F6.** Load balancers and volumes that the workloads asked for from inside:
  the core does nothing about them. Inference: they can stay at the provider.
- **F7.** With a body, the API server takes the options of a DELETE from it and
  does not read the query; a `preconditions.uid` that does not match answers 409
  (Kubernetes v1.35.0, `endpoints/handlers/delete.go:95-126` and
  `registry/rest/delete.go:83-87` under `staging/src/k8s.io/apiserver/pkg/`).
  Measured, both; and a second DELETE answers 200 and changes nothing. The `del`
  of the client of SPEC-0018, H1, sends a body
  (`freelens:packages/utility-features/json-api/src/json-api.ts:383-389`).
- **F8.** Inference: `Background` alone leaves the order of F1 to the project,
  which finds what to delete by its owner references (`cluster:661-717`).
- **F9.** Nothing on a Cluster says that it is the management cluster itself,
  which the book calls "self-hosted"
  (`docs/book/src/reference/versions.md:383-392`), and nothing refuses its
  deletion. Inference: the controllers stop with their machines, halfway, and
  leave the rest at the provider with nobody to delete it.
- **F10.** The project writes on each Node of a workload cluster the annotations
  `cluster.x-k8s.io/cluster-name` and `cluster.x-k8s.io/cluster-namespace`, for
  a Machine and for a MachinePool (`util/annotations/helpers.go:94-99`;
  `core/reconcilers/machinepool/machinepool_controller_noderef.go:259-264`), and
  finds the Node of a Machine by the `providerID` that both have
  (`core/reconcilers/machine/machine_controller_noderef.go:86,227-229`).
  Inference: an annotation can be old, after a `clusterctl move` or from a
  bootstrap cluster that used the same name; so one proof alone can mislead.

## User scenarios

1. **A cluster nobody needs.** Given a Cluster with 3 control plane Machines and
   a MachineDeployment of 5, when the user presses the bin in its details, reads
   what goes and what stays, types the name and presses "Delete Cluster", then
   one DELETE leaves, the confirmation closes, a notification says that the
   deletion was asked, and the details show each step until the Cluster is gone.
2. **The management cluster itself.** Given a Cluster whose machines are the
   Nodes of the cluster that Freelens has open, when the user presses the bin,
   then the confirmation says so, asks for no name, and cannot be confirmed.
3. **A paused Cluster.** Given one, when the user reaches the bin, then it is
   off and says to resume the Cluster first.
4. **A Cluster kept in Git.** Given a Cluster that another tool applied, when
   the user presses the bin, then the confirmation names the tool and says that
   it can create the Cluster again; the user can go on.
5. **No permission.** Given a user who may only read, when they press the bin,
   then the confirmation says which permission is missing, and nothing is sent.
6. **Another Cluster of the same name.** Given an open confirmation, when
   somebody deletes the Cluster and creates it again, then nothing of the new
   one is touched and the confirmation says that the Cluster is not there any
   more.
7. **A refusal.** Given a policy of the cluster that refuses the deletion, when
   the user confirms, then the confirmation stays open with the name typed and
   the words of the API server, and the Cluster is as it was.
8. **A deletion that waits.** Given a runtime extension that holds the deletion,
   when the user looks at the details, then Deleting reads Blocked, with the
   words of the hook.

## Requirements

| ID      | Contract                                                                                                                                                                                                                                                                                                                                        | Check              |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| **P1**  | The button is in the toolbar of the details of a Cluster, on the page of the Clusters and on the root of its tree, and nowhere else. It is not there while the Cluster is loading, not found or never read                                                                                                                                      | U3, D1, D2         |
| **P2**  | It is off, and says why, while the Cluster is being deleted, while the model says that it is paused, by either form (F4), and while its last refresh failed                                                                                                                                                                                     | U3, D2             |
| **P3**  | The request is one DELETE of the Cluster, with `Background` and as its only precondition the `uid` of the Cluster as the confirmation opened: "The request". No dry run is sent (G10: a refusal deletes nothing)                                                                                                                                | U1, D1, D5, R1     |
| **P4**  | The confirmation lists what goes, by kind and count, from the reads that the details show, live until the click; then what stays, what happens then, and what is not undone: "The confirmation". A kind that was not read is said, never counted as none. "Not read", here and below, is also a kind whose last refresh failed (SPEC-0004, P25) | U2, D1, D6         |
| **P5**  | As the confirmation opens, the Nodes of the management cluster are listed once, and compared with the Cluster by two proofs: "The management cluster itself". Both: refused. One: warned. No answer in 5 seconds, or a refusal: said as not checked, and the user may go on; a later answer still counts                                        | U2, U4, D3, D6     |
| **P6**  | What can bring the Cluster back, and what can hold its deletion, is said, each line only while it is true: "What can hold it"                                                                                                                                                                                                                   | U2, D4             |
| **P7**  | The name of the Cluster is typed (G4). It is not asked while P2 or P5 refuses the deletion                                                                                                                                                                                                                                                      | U4, D1             |
| **P8**  | A Cluster that is paused, whose deletion somebody else asked, or whose refresh failed, while the confirmation is open, turns the button off, with the words of P2                                                                                                                                                                               | U2, U4, D5         |
| **P9**  | After the request the views show what the status model gives, nothing else: "After the request"                                                                                                                                                                                                                                                 | U5, D1, D2, R1, R2 |
| **P10** | The permissions: `delete` on `clusters.cluster.x-k8s.io`, by namespace and name (G6); `list` on `nodes`, over the whole cluster, for P5 alone, whose lack disables nothing                                                                                                                                                                      | U4, D6             |
| **P11** | The list of the Nodes goes through one module of reads, which keeps of each Node its name, its two annotations and its `providerID`, stores nothing, and is asked for by this confirmation alone                                                                                                                                                | U4, U6, D1, D3     |

## Design

### The request

```http
DELETE /apis/cluster.x-k8s.io/v1beta2/namespaces/default/clusters/md
content-type: application/json

{ "kind": "DeleteOptions", "apiVersion": "v1",
  "propagationPolicy": "Background",
  "preconditions": { "uid": "<the uid as the confirmation opened>" } }
```

The action keeps that `uid`, and never takes another from the store: when the
store has a Cluster of that name with another one, the state is Gone, with the
button off. No query: the policy would not be read there (F7). No
`resourceVersion`: the status of a Cluster changes all the time, and no change
of it alters what a deletion means.

It is the `DeleteRequest` of SPEC-0021, with the read after its outcome and the
words of a 409 as that spec has them; `ALLOWED_WRITES` gains one line: DELETE,
`cluster.x-k8s.io`, `clusters`.

### The button

The icon of SPEC-0021 ("Where the controls are"), leftmost in the toolbar, so
that Pause (SPEC-0019) stands between it and the icon that closes the details.
Its tooltip and accessible name are "Delete this Cluster". When it is off, the
tooltip says why:

| When                    | Words                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| The Cluster is deleting | "It is already being deleted."                                                                                                                   |
| The Cluster is paused   | "This Cluster is paused: its deletion would wait, and start by itself when somebody resumes it. Resume it first, in the toolbar of its details." |
| Its last refresh failed | "This Cluster could not be read again: whether it is paused or being deleted now is not known."                                                  |

The toolbar is the property that G11 gives to `ClusterDetailsDrawer` and to
`TreeDetailsDrawer`, which fills it for the root alone. The panel in the details
of the host has none: the host has its own Delete there (SPEC-0001, A7).

### The management cluster itself

`src/renderer/reads/management-nodes-read.ts` sends one `GET /api/v1/nodes` to
the cluster of the frame, with a client of `forCluster` (SPEC-0018, H2), from
the `opened` of the action ("The confirmation"). Its answer is observable, and
`plan` reads it: reading, late after 5 seconds, the Nodes, or failed with its
message. The request lives until the confirmation closes, so Nodes that come
late still warn, or refuse and turn the button off; a DELETE that has left is
not called back. `selfManagedOf`, pure, compares:

- **By name**: a Node has both annotations of F10, with the name and the
  namespace of this Cluster.
- **By machine**: a Node has a `spec.providerID` that is not empty and is that
  of a Machine of this Cluster, or one of `spec.providerIDList` of a MachinePool
  of it. Not known when those kinds were not read.

| By name                                       | By machine | The confirmation                                                                                                                                                                                                       |
| --------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Yes                                           | Yes        | Refused: "You are in this cluster: the Node <node> is one of its machines. What deletes a Cluster runs here, and would stop halfway, leaving the rest at your provider. Move the management to another cluster first." |
| Yes                                           | No         | Warned: "This may be the cluster that you are in: the Node <node> is marked as a machine of it. If it is, the deletion stops halfway and leaves the rest at your provider."                                            |
| Yes                                           | Not known  | The same                                                                                                                                                                                                               |
| No                                            | Yes        | Warned: "This may be the cluster that you are in: the Node <node> has the same machine as <Machine or MachinePool>. If it is, the deletion stops halfway and leaves the rest at your provider."                        |
| No                                            | No         | Nothing is said                                                                                                                                                                                                        |
| No                                            | Not known  | "Not checked whether this is the cluster that you are in: its Machines could not be read."                                                                                                                             |
| The Nodes could not be listed, or not in time |            | "Not checked whether this is the cluster that you are in: its Nodes could not be read." and the message, if any                                                                                                        |

### The confirmation

`src/common/views/cluster-deletion.ts` holds `deletionOf(cluster)`, offered, off
with why, or not there, and `deletionPlanOf(parts, nodes)`, the `ActionPlan`;
both pure. The refusals of P2 and P5 are the `problem` of an action with no form
(SPEC-0021, "When an action is off"), and "What can hold it" its `others`.
`Action` and `ActionPlan` gain two members each, which other specs may use:

```typescript
// Action.object: an object of that name with another uid in the store is Gone.
readonly uid?: string;
// Action: called once by `openAction`, not by an effect, which runs twice in
// development; `closeAction` aborts the signal.
readonly opened?: (signal: AbortSignal) => void;

// ActionPlan: sections of the spec's own, after "What is written".
readonly lists?: readonly {
  readonly title: string;
  readonly tone?: "warning";
  readonly lines: readonly string[];
}[];
// ActionPlan: what is read before the user can confirm; the button is off.
readonly waiting?: string;
```

```text
  Delete Cluster md
  Namespace   default
  Written in  management

  What is written
    DELETE Cluster default/md
  Look at this first
    another-tool also wrote this Cluster, and can create it again, new and empty.
  What goes
    2 MachineDeployments, with 5 Machines
    KubeadmControlPlane md-4kcdh, with 3 Machines
    DevCluster md-n2jlv, the infrastructure of the cluster
    What was made for it alone: health checks, templates, certificates and
    the Secret of its kubeconfig
  What stays
    Load balancers and volumes that its workloads asked for can stay at your
    provider, and cost. Delete them from inside the cluster first.
    The ClusterClass quick-start, and everything else in the namespace default.
    Its entry in Freelens, if you added one, which opens nothing any more, until
    you remove it.
  What happens then
    The workers go first, then the control plane, then the infrastructure.
    What runs on them is not moved away first: it stops with its machine.
  What can hold it
    MachineDeployment md-0-8dcql is paused: the deletion waits there until it is
    resumed.
  What is not undone
    A deletion cannot be taken back once it is asked: a pause only holds what is
    left. The state of the cluster, and what is stored only on its machines, are
    lost.

  Type md to confirm.  [            ]
                                        [ Cancel ]  [ Delete Cluster ]
```

"Look at this first" is drawn in the mark of a warning (DESIGN.md, "Tones and
their tokens"), and is the only part that is. It holds the lines of "The
management cluster itself", of a kind that was not read, and of another manager.

**What goes**, in the order in which it goes, from the parts that the details
hold (`ClusterParts`) and with the numbers that they show, a line only for what
is there, one of a kind in the singular:

| Part                                           | Words                                                                                                                                    |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| The MachineDeployments                         | "n MachineDeployments, with m Machines", m the sum of their current Machines; "Machines not counted" when one of them has not written it |
| The MachineSets that the Cluster owns          | "n MachineSets, with m Machines", the same                                                                                               |
| The worker Machines that it owns               | "n Machines on their own"                                                                                                                |
| The MachinePools                               | "n MachinePools, with m machines", m the sum of their current replicas                                                                   |
| The control plane that it names                | "<Kind> <name>, with m Machines", in the word of what it counts (SPEC-0028, P10); no count when it writes none                           |
| Control plane Machines with no such object     | "n control plane Machines"                                                                                                               |
| The infrastructure that it names               | "<Kind> <name>, the infrastructure of the cluster"                                                                                       |
| What is garbage collected, KubeadmControlPlane | "What was made for it alone: health checks, templates, certificates and the Secret of its kubeconfig"                                    |
| The same, any other control plane              | "What was made for it alone: health checks, templates and what its control plane keeps"                                                  |
| A kind that was not read                       | "The <kinds> could not be read: more can go than this list says."                                                                        |

No Secret is read for this (A3). A part that is named and not found has no line.

**What stays**: the ClusterClass is named only for a managed topology, with its
namespace when it is another one. **What happens then**, for a Cluster that
names no control plane and has the Machines of one, begins with "The workers and
the control plane Machines go together, then the infrastructure." (F1). For one
without the finalizer of F4 it is one line instead: "Nothing holds this Cluster:
it goes at once, and what it owns after it."

**What can hold it**, and what can bring the Cluster back, each line only while
it is true, from the status model where it is a state; three names at most, then
"and n more":

| Case                                                                                              | Words                                                                                                          |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Another manager wrote the `spec`, in "Look at this first"                                         | "<manager> also wrote this Cluster, and can create it again, new and empty."                                   |
| Its ClusterClass is not found, and the Cluster has the finalizer of F4                            | "Its ClusterClass <name> is not there: the deletion can wait until it is back, and then starts by itself."     |
| A part or a Machine of it is Paused                                                               | "<Kind> <name> is paused: the deletion waits there until it is resumed."                                       |
| A Machine has an annotation of a hook before its termination, but that of the KubeadmControlPlane | "Machine <name> has the hook <what follows the slash of the annotation>: the deletion waits until it is done." |
| A part has the mark "Controller not available" (SPEC-0003, "Freshness")                           | "The controller of <Kind> <name> is not available: the deletion waits there for it."                           |

The other managers are those of `managedFields` with no `subresource` whose
entry holds `f:spec`, but for those that G3 leaves out and `clusterctl`, which
moves a Cluster and applies nothing again. One function of `managed-fields.ts`
gives their names, and looks at no key under `f:spec`. The view cannot tell a
tool that applies for ever from one that did once, so it refuses nothing.

### The states of the confirmation

Those of SPEC-0018 and SPEC-0021. One is added to the table of SPEC-0018, after
Input refused and before Asking: **Reading**, while `waiting` is there, with the
button off. So a pause is said at once, and a `problem` that needs the Nodes
takes the place of Reading when they answer. Its words are "Reading what goes
with this Cluster." until each kind that the confirmation counts was read once
or failed, then "Looking whether this is the cluster that you are in." until the
Nodes answered, failed or are late. Not allowed reads "Your account may not
delete clusters in the namespace default."; Gone, "The Cluster is not there any
more."; Not known, the words of SPEC-0021 for a Cluster.

The notification: "Asked to delete Cluster md. Its details show how far it is.";
late: "Cluster md is being deleted." None says that the Cluster is gone.

### After the request

| The cluster has                                                            | What the user sees                                                                                                                                                   |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A deletion time                                                            | The activity Deleting in the list, in the tree and in the details, and no health; the button is off                                                                  |
| `Deleting` `True`                                                          | The stage and its message in Status, with the names of the workers that are left; each part and Machine with its own Deleting, in the tree                           |
| A hook BeforeClusterDelete that holds it                                   | Deleting reads Blocked, with the words of the hook (SPEC-0003, P18)                                                                                                  |
| A pause put meanwhile, on the Cluster or on a part                         | Paused, and Deleting reads Blocked, on that object (SPEC-0003, P33). A pause that comes just before the DELETE does not refuse it: the deletion starts at the resume |
| More than 15 minutes since then                                            | The tone of a warning (SPEC-0003, D2)                                                                                                                                |
| `InternalError`                                                            | Deleting reads Unknown, with "Please check controller logs for errors", as the project writes it                                                                     |
| No stage: `Deleting` still `False`, as with a class that is not there (F4) | "Stage: none written yet", **new** in the section Status: it says what is written, and derives no state. The row of the class says that it is not found              |
| No object                                                                  | The row goes; open details say that no such Cluster is in its namespace                                                                                              |

### The refusals

None is parsed; each is shown whole (SPEC-0018, P10).

| From                                                     | Answer         | Where it shows                                    |
| -------------------------------------------------------- | -------------- | ------------------------------------------------- |
| The rights of the user                                   | 403            | Not allowed, before; Refused, if G6 had no answer |
| A policy of the cluster                                  | 403 or 422     | Refused                                           |
| The webhook of the Cluster, when it does not answer (F2) | 500, Inference | Not known, with its message                       |
| The `uid`, for another Cluster of the same name          | 409            | Gone                                              |
| No such Cluster                                          | 404            | Gone                                              |

### Permissions, Safety, themes

- The README gains, in the table "Write": deleting a Cluster, `delete` on
  `clusters`; in the reads: `list` on `nodes` of the management cluster, as this
  confirmation opens, to keep the user from deleting the cluster that they are
  in.
- `read-only.test.ts`: `cluster-writes.ts` may hold one call of `.del(`;
  `management-nodes-read.ts` is the second of the renderer that may call
  `KubeJsonApi.forCluster`, with one `.get(`, of the path `/api/v1/nodes` alone;
  no other module lists the Nodes. `other-cluster-read.ts` of SPEC-0023 gets one
  by its name.
- No new page, no new process, no color of our own.

## Tests

### Tried before the code

By hand on the real project, on 2026-12-28, and written above as facts: F1, F4
for the pause and for a class that was never there, F5, F7. The two proofs of P5,
on the 5 Nodes of the two workload clusters of the real project, as a Cluster
that manages itself would show them: each Node has both annotations, with the
name and the namespace of its Cluster, those of a MachinePool too, and a
`providerID` equal to that of its Machine; that of the instance of the pool is
also in `spec.providerIDList` of the pool. The Node of the management cluster,
which kind made, has neither. Not tried: a Cluster that was moved into itself.

### Unit

| Check | File                                                                                             | Rules                | Cases                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----- | ------------------------------------------------------------------------------------------------ | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1    | `src/renderer/writes/cluster-writes.test.ts`                                                     | P3                   | The DELETE of a Cluster whole: method, path, no query, body; each outcome of SPEC-0021 for it; a DELETE of a resource that is not in the list throws and sends nothing                                                                                                                                                                                                                                                  |
| U2    | `src/common/views/cluster-deletion.test.ts`                                                      | P4, P5, P6, P8       | Each row of the tables "The management cluster itself", "What goes" and "What can hold it"; the sets `healthy`, `without-topology`, `machine-pools` and `kamaji-healthy`; an empty `providerID` on both sides is no proof; the class not found, with the finalizer and without; a kind whose refresh failed; the `uid` of the opening, while the store has another; the managers, each one left out and one that is not |
| U3    | The same, and the tests of the two drawers                                                       | P1, P2               | There, off and not there, for each state of P1 and P2, a failed refresh and each form of the pause included; the root of the tree and another node                                                                                                                                                                                                                                                                      |
| U4    | `src/renderer/writes/action-dialog.test.tsx`, `src/renderer/reads/management-nodes-read.test.ts` | P5, P7, P8, P10, P11 | The state added and its place in the order, no field for the name while there is a `problem`; the Machines still loading while the Nodes answered; the Nodes answered and refused; late, so that the button turns on after 5 seconds, and off again when both proofs come at the seventh; `opened` called once, and its signal aborted by the closing; another `uid` in the store: Gone; what is kept of a Node         |
| U5    | `src/common/views/cluster-details.test.ts`                                                       | P9                   | "none written yet" with `Deleting` `False` and with none, and not for a Cluster that is not being deleted                                                                                                                                                                                                                                                                                                               |
| U6    | `src/renderer/read-only.test.ts`                                                                 | P3, P11              | A planted `.del(` in another module, a second path in the read of the Nodes, another module that lists them, a third one of the renderer that calls `forCluster`                                                                                                                                                                                                                                                        |

### In Freelens, on the definitions

In the session `actions` of SPEC-0018, on Clusters of its namespace. Where no
controller answers, a Cluster with its finalizer keeps its deletion time and
stays, until the session takes that finalizer away with `kubectl`.

| Check | Rules              | Scenario and evidence                                                                                                                                                                                                                                                                                                                                                                                        |
| ----- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1    | P1, P3, P4, P7, P9 | Scenario 1 from the page, and from the tree by the keyboard alone: the lines of each part against numbers written by hand; one wrong letter keeps the button off; one GET of the Nodes and one DELETE, its body as written here; one notification; the deletion time read back, "Deleting", "Stage: none written yet", and the button off; the finalizer taken away, the row gone                            |
| D2    | P1, P2, P9         | Scenario 3 with `spec.paused` and with the annotation; the Cluster of the set `deleting`: off, and its stage                                                                                                                                                                                                                                                                                                 |
| D3    | P5                 | Scenario 2: the session annotates the Node of the kind cluster and applies a Machine with the `providerID` of that Node: refused, no field, no DELETE; the annotations alone, then the Machine alone: warned, with their words; both are undone                                                                                                                                                              |
| D4    | P6                 | Scenario 4 with a Cluster applied by `kubectl apply --server-side --field-manager=another-tool`; a class that is not there, on a Cluster with the finalizer and on one without; a MachineDeployment paused by its annotation; a Machine with a hook                                                                                                                                                          |
| D5    | P3, P8, G7         | Scenario 6, while the confirmation is open and while the DELETE is held on its way: the new Cluster read back with its uid and no deletion time; a pause put while the confirmation is open; scenario 7 with a policy on DELETE, the words shown, the Cluster read back unchanged, then the policy taken away and the same confirmation accepted; a 500 after the DELETE was applied, told as accepted, late |
| D6    | P4, P5, P10        | Scenario 5 in the restricted session, which may not list the Nodes nor the Machines either: the three sentences, no notification of the host, no DELETE                                                                                                                                                                                                                                                      |

### With the real project

In `actions-real` of SPEC-0018, as its last steps, on Clusters of one control
plane Machine and a MachineDeployment of 1, of the class of the environment,
awaited until both Machines exist; R1 takes that of SPEC-0024, R2, if any.

| Check | Rules  | Scenario and evidence                                                                                                                                                                                                                                                                                                      |
| ----- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1    | P3, P9 | Deleted from its details: the stages that the details show are those that `kubectl` reads, in the order of F1; then no Cluster, no object with its label, none of its Secrets, looked for by their names alone, and no container of its Machines; the ClusterClass, `freelens-capi-md` and `freelens-capi-mp` as they were |
| R2    | P6, P9 | A second one, whose worker Machine has a hook before its termination: the line of the confirmation; after the DELETE, the Machine says that it waits and the Cluster names it; the session takes the annotation away, and the Cluster goes                                                                                 |

## Pull requests

1. **A deletion that says when it has no stage.** The words of SPEC-0004, U5. It
   needs nothing of M3.
2. **The request.** After the first of SPEC-0018. The `DeleteRequest` and the
   `toolbar` of the drawers, if no spec brought them yet, the line for the
   Clusters, the new members of `Action` and `ActionPlan`, Reading, the check of
   Safety; U1, U4 for the dialog, U6 for `.del(`. No action uses it.
3. **The action.** After the second of SPEC-0018. First the measurement of
   "Tried before the code"; then the read of the Nodes, `cluster-deletion.ts`,
   the button on the two drawers, D1 to D6, R1, R2, the README, DESIGN.md, the
   walk of SPEC-0007. The roadmap row becomes Done. The refusal of the
   management cluster is never left for later.

## Success criteria

- From open details: one click, the name and Enter.
- Nobody has to read a log to know what the deletion waits for, but for
  `InternalError`, where the project itself says to.
- It fails if a deletion leaves for a Cluster that the view reads as paused, for
  one that both proofs, once read, say is the management cluster, or for another
  Cluster of the same name; if a kind that was not read is counted as none; or
  if a word says that a Cluster is gone while it is there.

## Changes to the approved specs

- **SPEC-0018**: the members of `Action` and `ActionPlan`, the state Reading,
  Gone for another `uid`, a second module of the renderer with `forCluster`.
- **SPEC-0004**: the button in the toolbar of the details; "Stage: none written
  yet". **SPEC-0005**: the button on the root of the tree.
- **SPEC-0001**: A2 gains the Nodes of the management cluster, for P5 alone. In
  its "Notes and deviations", with no rule changed: R4.77, the hook before the
  termination is not skipped, and a MachinePool still tries to delete its Nodes
  (`core/reconcilers/machinepool/machinepool_controller.go:266-304`); R4.78, at
  `v1.15.1` a MachineDeployment no longer has a finalizer of its topology.
- **SPEC-0007**: the confirmation in the catalog, with the GET of the Nodes.
  **ROADMAP.md**: the row of SPEC-0026 alone.

## Assumptions and decisions

Decided while drafting:

- The Nodes are listed, not read one by one from the `nodeRef` of the Machines:
  one request gives both proofs.
- A missing ClusterClass warns and does not refuse, unlike a pause: nobody asked
  for it, and the view can be wrong about a class that it may not read.

Answered on 2026-12-28, each as this spec proposed, under the delegation for M3:

1. The management cluster itself: refused or warned, as P5 says.
2. A paused Cluster: refused (P2), since a pause is somebody's will, and the
   deletion would start at a resume made for another reason. One whose class is
   not there cannot be resumed either (SPEC-0019, F13): `kubectl` deletes it.
3. A Cluster that another tool applies: warned, with the name of the tool (P6).
4. The Nodes of the management cluster, which the extension does not read today,
   are read for this confirmation alone (P10, P11).

## Notes and deviations

Decided while implementing the requests and the confirmation, before this
action, under the delegation for milestone 3 and not by the maintainer:

- **`uid`, `opened`, `lists` and `waiting`** are as "The confirmation" gives
  them. The action keeps the `uid` of the opening in its `object`, and the
  `DeleteRequest` of its plan carries the one that the store has now, unlike what
  "The request" says: the confirmation sees no store, and finds "Gone" by the
  difference of the two. It never sends the second: with another uid the button
  is off, and the plan is read again as the user presses it. A plan that gave the
  uid of the opening would never be "Gone" by it. The `uid` is compared with a
  write on the object of the action alone: a write on another object has another
  uid by right. `opened` is called after the
  action is the open one; its signal is aborted by the close and by the next
  action. One that throws is logged, and leaves the confirmation open.
- **`deleting`** of the plan says that the object has its `deletionTimestamp`.
  So a DELETE whose answer was lost is seen to have arrived, and is accepted,
  late. The same holds when the Cluster has left the store: after such an answer
  that is not "Gone".
- **The name to type** is not asked for while there is a `problem`: its field is
  not drawn. An action with a form keeps it.
- **A Cluster with no finalizer**, as one whose ClusterClass is not there, goes
  at once, and its DELETE is answered with a `Status` and not with the Cluster
  (measured): the module takes it as accepted.
- **Not here**: the read of the Nodes, with its rule in the check of Safety, the
  line of `ALLOWED_WRITES` and that of the README, which come with the action.

Decided while implementing the first pull request, on 2026-12-28, under the
delegation for M3 and not by the maintainer:

- **Where the line is** ("After the request"). "Stage: none written yet" is
  drawn wherever the section Status of a Cluster is: in the details that the
  page of the Clusters and the overview open, in the panel in the details of the
  host, and in the details of the root of the tree.
- **When it shows.** The case that was measured is the Cluster deleted while it
  is paused (F4): `Deleting` stays `False` with `NotDeleting`. The class that is
  not there, which the table names, stays untried (F4). The line can show in an
  ordinary deletion too, until the first write of the controller: measured from
  the resume of that Cluster, `Deleting` was `True` after about one second. A
  Cluster with no `status` has the line as well, since nothing is written.
- **A stage with no reason** is not "none written yet": a `Deleting` that is
  `True` with no reason keeps "Stage: N/A", and one that is `Unknown` its
  reason, as before.
- **Conditions that could not be read** give no line: "none written yet" would
  say more than what was read. The notes of the model name the field.
- **The Cluster alone** has the line. A part that is deleted while it is paused
  has none, and its cell in the tree still says "The stage of its deletion is in
  its details.", as before.
- **D1 and D2 come with the action**, in the third pull request, and the first
  adds no session: no fixture holds a Cluster that is deleted with no stage.
  Until then the unit tests alone (U5) prove the line, and nobody saw it in
  Freelens.

Measured on 2026-12-28 on the real project at `v1.15.1`, with its Docker
provider, by hand and not from Freelens:

- **The two proofs** ("Tried before the code", P5) hold on each of the 5 Nodes of
  two workload clusters, those of a control plane, of a MachineDeployment and of
  a MachinePool among them: both annotations, with the name and the namespace of
  the Cluster, and a `providerID` equal, letter by letter, to that of the Machine.
  That of the Node of the MachinePool is in `spec.providerIDList` of the pool
  too. The name of a Machine is not always that of its Node, so names prove
  nothing. The Node of the management cluster, made by kind, has none of the
  annotations, and no Machine has its `providerID`. So P5 stays as it is. Not
  tried: a Cluster that manages itself, after a `clusterctl move`.
- **F1**: the message of the first stage names the MachineSets and the worker
  Machines too, and not the MachineDeployments alone. The last stage,
  `DeletionCompleted`, lasted 0.04 seconds: a view can miss it.
- **F7**: a third DELETE, while the deletion runs, answers 200 too and changes
  nothing. A DELETE with a body ignores its query for `dryRun` as well: one with
  `?dryRun=All` and no `dryRun` in the body deleted the object.

Decided while implementing the action, under the delegation for M3 and not by
the maintainer:

- **The overview** (P1): the details that it opens are the same drawer and do
  not have the button, since P1 names two places and G11 of SPEC-0018 leaves the
  overview out.
- **A Cluster that went** (P1): its button goes, though the details keep what
  they showed, and an open confirmation reads Gone.
- **`deletionOf`** takes what is read of the Cluster and not the Cluster alone,
  since P2 needs its last refresh; `deletionPlanOf` takes the Cluster of the
  opening too, whose `uid` it compares with that of now and gives to the request.
- **The two proofs on two different Nodes** refuse, as both on one do.
- **Nodes that are late and Nodes that failed** have the same words, and a
  failure adds its message.
- **"Look at this first"** is a list as the others, so it stands after "What is
  written", as in the sketch.
- **`waiting`** does not wait for the health checks nor for the class, which no
  line counts: the lines that rest on them appear as they are read.
- **A reference that was not read** is named by its kind in "could not be read".
- **The controller of the Cluster itself**, when it is not available, is said in
  "What can hold it" too, beside those of its parts.
- **A Cluster without its finalizer** has no "What can hold it". That nothing
  holds it is said only when it has no finalizer at all: the API server keeps an
  object while it has any, so with those of other owners alone "What happens
  then" has another line, "The finalizer example.com/a holds this Cluster until
  its owner takes it away.", with three names at most. Beside the finalizer of
  F4 they are not named: who set them takes them away in the ordinary course.
- **A control plane that is named and not found** has no line of its own, and
  the Machines with the label of a control plane are then counted from it, "n
  control plane Machines", as for a Cluster that names none.
- **The hook before a termination** is looked for as the project does, by the
  beginning of the key and with no slash after it
  (`core/reconcilers/machine/machine_controller.go:602-605`): with nothing after
  the slash, or no slash, the whole key is its name.
- **Several objects without their controller** share one line, "a, b and c have
  a controller that is not available: the deletion waits there for it.", since
  their controllers can be one or more.
- **The focus of the bin** has the outline in `--primary` that the walk of
  SPEC-0007 looks for (P11), and around it the ring of the icons of the host:
  many themes give the title of the drawer the color of `--primary`, where the
  outline alone would not show.
- **The steps D1 to D5** have a namespace of their own and not that of the
  scaling, where the same sets are already, under the same names. The set
  `deleting` is made there too.
- **The pause and the deletion** (P2, P8) are read from the activities of the
  status model alone, and no field by hand: the model gives both forms of the
  pause, the condition `Paused`, and the deletion time, also for a Cluster that
  has no status.
- **A ClusterClass that is not found** is not named in "What stays", which then
  has the line of a Cluster with no topology: "What can hold it" says that it is
  not there.
- **"its Machines could not be read"** (P5) is not said while they are only being
  read, which the state Reading says. The Nodes that answered meanwhile are
  compared with what is there.
- **The kinds that were not read** (P4) count too the MachineSets and the
  Machines of the whole Cluster, which the proof by machine and "What can hold
  it" need.
- **What can hold it** (P6) looks at every MachineSet and every Machine of the
  Cluster, and not at those alone that "What goes" counts by themselves: each
  holds what owns it. Several names of one line are joined as in the other views,
  "a and b", "a, b, c and 2 more"; of the hooks, three have a line each, then
  "and 2 more".
- **A Cluster that is not read any more** while the confirmation is open has the
  third words of P2, and none of the lists.
- **`waiting`** is given beside a `problem` too: the order of the states puts the
  problem first.
- **The source and the address** of a drawer are kept together, by the one hook
  of the two drawers: a drawer that goes from one Cluster to another never has
  the bin of the one before.
- **The check of Safety** leaves out one text, the key of the annotation of the
  hook, which holds ".delete" and calls nothing.
- **D3** adds the Machine while the first confirmation is open, which also shows
  that the Machines are live; the Machine alone is a second opening. **D6** is
  case 66 of the restricted session. **R1 and R2** check the order of every stage
  that they saw, and must see those of the workers and of the control plane: the
  others can be shorter than the half second between two reads.
- **One stage more than F1** has: on the real project a Cluster with a topology
  first says `WaitingForBeforeDeleteHook` (R4.72), for an instant, though no
  extension serves the hook. The details show it as they show the others.

Corrected on 2026-12-31, under the delegation for milestone 3 and not by the
maintainer, for F1 and "What happens then":

- **The order of a Cluster that names no control plane** was that of the others also
  where it has the Machines of one. Its controller deletes these with the workers, so
  the first line says that they go together. A Cluster that names a control plane
  keeps its line, that object there or not.

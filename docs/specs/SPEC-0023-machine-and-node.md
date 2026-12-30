# SPEC-0023: From a Machine to its Node, and back

- **Status:** Approved
- **Milestone:** `M3` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.15.1`, commit
  `b56eefae9e83115018d55dcd0e449a9322545f92`, and `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, for what differs
- **Freelens:** 2.2.0, tag `v2.2.0`, commit `29ebe74`
- **Dependencies:** [SPEC-0001](SPEC-0001-reconnaissance.md) (A1 to A3),
  [SPEC-0008](SPEC-0008-machines.md), [SPEC-0010](SPEC-0010-machine-pools.md),
  [SPEC-0018](SPEC-0018-ground-rules-and-scaling.md) (G6, G9, G11, H7), and
  SPEC-0022 for its third pull request
- **Approval:** Approved on 2026-12-28 under the maintainer's delegation for the
  work inside M3 (SPEC-0018), after an independent review applied in full and a
  last one over SPEC-0022 and SPEC-0023 together, with what was measured the same day.
  That one Node of a workload cluster is read on a click, by the maintainer
  directly

This feature writes to no cluster, and it alone reads one that is not that of
its frame.

## Goal

Who looks at an unhealthy Machine wants its Node next, with its Pods; who looks
at a Node wants its Machine, which is what gets replaced. One click goes from
one to the other, across two clusters, and never opens the wrong one.

## Upstream reference

A functional reference only: the project has no command for it.

## Scope

Included: from the details of a Machine to its Node, and of a MachinePool to
each of its Nodes; from the details of a Node in the host to its Machine, or to
its MachinePool when it has none.

Excluded: any write on a Node, cordoning and draining included (SPEC-0001, A3);
adding a workload cluster to Freelens, SPEC-0022; a link in a list, in a row of
the tree, in the overview or in the members of a control plane.

## The host and the project, as read

Read in the sources, none tried. Paths of the project are at `v1.15.1`, and the
facts hold at `v1.14.4` too; in those of the host, `core/` stands for
`freelens:packages/core/src/`. "Inference" marks what no line says,
and "T" what was tried in Freelens 2.2.0 on 2026-12-28, with a small extension
that is not merged.

### What ties a Machine to a Node

- **F1.** `Machine.status.nodeRef` holds the name of the Node and nothing else
  (`api/core/v1beta2/machine_types.go:651-660`). An item of
  `MachinePool.status.nodeRefs` holds its name and its `uid`, taken from the
  Node, and that name has no pattern in the schema
  (`core/reconcilers/machinepool/machinepool_controller_noderef.go:217-223`;
  `api/core/v1beta2/machinepool_types.go:142`).
- **F2.** The controller finds the Node by one equality, that of the two
  `spec.providerID`, inside one workload cluster
  (`core/reconcilers/machine/machine_controller_noderef.go:86,227-253`). Across
  clusters it proves little: that of the development provider is `docker:////`
  and the name of a container
  (`test/infrastructure/docker/internal/docker/machine.go:177-179`).
- **F3.** `Machine.status.nodeInfo` is a copy of that of the Node, made again at
  each reconcile that finds it (`machine_controller_noderef.go:128`):
  `machineID`, `systemUUID`, `bootID`. Inference: `bootID` is stale after a
  reboot, and machines cloned from one image can share a `machineID`.
- **F4.** The Node carries `cluster.x-k8s.io/cluster-name`, `cluster-namespace`,
  and `machine`, with `owner-kind` and `owner-name` when the Machine has a
  controller (`util/annotations/helpers.go:94-104`). For a MachinePool:
  `owner-kind` `MachinePool`, `owner-name`, and `machine` only if the provider
  makes Machines (`machinepool_controller_noderef.go:258-263`). They are put
  back at each reconcile, and none is written while the Cluster or the Machine
  is paused (`machine_controller.go:225`). Whoever may write the Node may write
  them, its kubelet included (inference).
- **F5.** So nothing on a Node names its management cluster (inference), and
  only the Node, read and compared, proves the pair.
- **F6.** `clusterctl move --to-directory` deletes nothing in its source and
  resumes it (`cmd/clusterctl/client/cluster/mover.go:422-474`). Inference: once
  made again from that directory, a Machine is in two management clusters, with
  two uids, and both pass the proof.

### The host

- **H1.** `Renderer.Catalog.getAllClusters()` gives every cluster of the catalog
  in every frame, observable: `id`, `name`, `status`, `labels` (SPEC-0022, H9).
- **H2.**
  `Renderer.K8s.getResource(<id>, { apiVersion, kind, namespace, name })` sends
  one GET through the main process, and connects nothing: a cluster that is not
  connected answers "Cluster not available. Ensure cluster is connected."
  (`core/extensions/common-api/k8s-functions.ts:100-119`;
  `core/features/cluster/execute/main/execute-handler.injectable.ts:49-59`). A
  404 is `null`, for an object and for a kind that is not served. A 403 brings
  the words of the API server; any other status, a 500 of the proxy of the host
  included, reads "Unknown error" (inference:
  `execute-handler.injectable.ts:143`;
  `freelens:packages/utility-features/json-api/src/json-api.ts:228-262,458-462`).
  It has no limit of time. The names enter the path as they are
  (`freelens:packages/utility-features/kube-api/src/kube-api-parse.ts:100-115`).
  At level debug main logs each with its address, which holds the id of the
  cluster (SPEC-0022, H6). T: from the frame of the management cluster it gives
  the Node of another connected cluster in 10 ms; a refusal is an `Error` with
  the words of the API server and no code; an API server that is silent reads
  "fetch failed", after 30 seconds. `KubeJsonApi.forCluster` of a frame reaches
  the cluster of that frame alone: any other is stopped by the browser, as a
  request of another origin.
- **H3.** The window has a root frame and a frame for each cluster opened. Only
  the root has the route `/cluster/<id>`, which shows a cluster, connects it
  when it is not, and takes no details
  (`core/renderer/components/cluster-manager/cluster-view.tsx:89-107`).
  `Renderer.Navigation.navigate` moves the frame that calls it, and
  `Main.Navigation.navigate` the root (SPEC-0022, H9). T: `navigate` to
  `/cluster/<other>` in the frame of a cluster leaves the window where it is.
- **H4.** `Ipc` carries messages inside one extension (SPEC-0022, H7). Nothing
  keeps a `broadcast` for a frame that has not started
  (`core/common/ipc/ipc.ts:84-99`). T: one sent before a frame has loaded, or
  while it loads, is lost; one sent after reaches every frame, and the root.
- **H5.** The extension runs in a cluster frame only once the cluster is ready
  (`core/renderer/frames/cluster-frame/init-cluster-frame/init-cluster-frame.ts:44-62`).
  A frame starts at `/`, which redirects to its start page with no parameters:
  details opened before are lost
  (`core/renderer/frames/cluster-frame/cluster-frame-layout-child-component.injectable.tsx:38-43`).
  T, in 8 loads: when the components of the extension mount, the path is already
  that of the start page, `/overview`, or `/workloads` for who may not list the
  Nodes, and details opened then stay. In `pnpm dev` React mounts a component
  twice at the start, and the first mount, whose effect is cleaned up at once, is
  the one that takes the visit.
- **H6.** `Renderer.Navigation.showDetails("/api/v1/nodes/<name>")` opens the
  drawer of the host over the page that is shown
  (`core/renderer/components/kube-detail-params/show-details.injectable.ts:27-32`).
  T: for who may not get the Node it opens a drawer with no title and no reason,
  so the GET that proves the Node comes first.

## User scenarios

1. **To a Node.** Given a workload cluster added to Freelens by hand and
   connected, when the user presses the name of the Node in the details of a
   Machine, then the window shows that cluster with the details of the Node
   open, and the management cluster keeps its page and its drawer.
2. **Not connected.** Given one added from its Cluster (SPEC-0022) and not
   connected, when the user presses the name, then a line says that Freelens
   connects it, and nothing is connected; when they press "Connect and open",
   then the Node opens there once it is connected.
3. **Back.** Given the details of a Node of a workload cluster, when the user
   presses the name of its Machine in the section "Cluster API", then the
   management cluster shows the details of that Machine.
4. **A Node of the same name elsewhere.** Given two connected workload clusters
   that each have a Node `worker-0`, when the user goes there from a Machine,
   then the one of that Machine opens; and when only the other is connected,
   none opens, and the line says why it is not the one.
5. **No permission.** Given a connected workload cluster where the user may not
   read Nodes, when they press the name, then nothing opens, and the line has
   the words of that API server.
6. **Not in Freelens.** Given no entry for the workload cluster, when the user
   presses the name, then the line names the cluster to add.
7. **A cluster that manages itself.** Given Machine and Node in one cluster,
   when the user presses either name, then the other opens in the same frame.

## Requirements

| ID      | Contract                                                                                                                                                                                                                                                                                                                              | Acceptance check   |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| **P1**  | In the section Node of a Machine, in its three places (page, panel, tree), the name of the Node is a button; so is each name in the section Nodes of a MachinePool. It is text, as today, with the mark Gone, and there is none with no Node. A Machine that is being deleted keeps it: who waits for a drain looks at the Node (G11) | U3, D1, R2         |
| **P2**  | The details of a Node of the host have a section "Cluster API" when the Node has both the annotations of the name and of the namespace of a Cluster, and nothing at all otherwise. Drawing it sends no request                                                                                                                        | U4, D3             |
| **P3**  | Before a press, this feature sends no request. A press sends the GETs of "The search", in its order, and no other; after "Connect and open" the arrival sends one more. No list, no watch, no write, nothing sent again                                                                                                               | U1, U2, U6, D1, D2 |
| **P4**  | Every connected cluster is asked only when no label names the right one, or when, from a Node, the entry that the label names does not prove it; the tooltip says it before the click                                                                                                                                                 | U2, D2, R2         |
| **P5**  | Nothing opens without the proof of "The proof". One function decides it for both ways                                                                                                                                                                                                                                                 | U1, D2, R1         |
| **P6**  | This feature connects only an entry that SPEC-0022 made for that Cluster, and only after "Connect and open". For any other it names what to connect                                                                                                                                                                                   | U2, U3, R1         |
| **P7**  | After the proof the window goes to the cluster and opens the details: of the host for a Node, of the page of the extension for a Machine or a MachinePool. In the cluster of the frame, the window stays                                                                                                                              | U5, D1, D2, R1     |
| **P8**  | Every end that opens nothing is one of the lines of "What the line says", under the name that was pressed, and stays until the next press or the close of the details; once the window has moved, it is a notification                                                                                                                | U2, U3, D2         |
| **P9**  | Every namespace and name that enters a path is a DNS name (RFC 1123, 253 characters): an annotation of a Node is a claim, and a name in a pool has no pattern (F1). One that is not is text with no button, and `other-cluster-read.ts`, which looks again, sends nothing                                                             | U1, D3             |
| **P10** | The messages hold ids, kinds, namespaces, names and the fields of the proof, and nothing is stored on disk or logged by the extension                                                                                                                                                                                                 | U5                 |

## Design

### The requests

Each is a `getResource` (H2) on a cluster whose status is `connected` then.

| From                                       | Request                                                                        | To                                 |
| ------------------------------------------ | ------------------------------------------------------------------------------ | ---------------------------------- |
| A Machine, a MachinePool                   | `GET /api/v1/nodes/<name>`                                                     | The cluster that may have the Node |
| A Node with `machine`                      | `GET /apis/cluster.x-k8s.io/v1beta2/namespaces/<ns>/machines/<machine>`        | The cluster that may manage it     |
| A Node of a MachinePool, with no `machine` | `GET /apis/cluster.x-k8s.io/v1beta2/namespaces/<ns>/machinepools/<owner-name>` | The same                           |
| The arrival after "Connect and open"       | `GET /api/v1/nodes/<name>`                                                     | The cluster of its own frame       |

An answer after more than 10 seconds counts as none. Closing the details, or
pressing another name, drops the search.

### The search

| Step            | From a Machine or a MachinePool                                                                                                                                                                                              | From a Node                                                                                                                                                                               |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. The label    | An entry whose label holds the uid of this Cluster. Of several, a connected one first, then the one whose label names this management cluster, then by name. It is the right one: the search ends there, whatever it answers | The entry that the label of this one names as its management cluster. Not in the catalog, or no proof there: step 2, since the Cluster may have moved                                     |
| 2. This cluster | Its own Node                                                                                                                                                                                                                 | Its own Machine                                                                                                                                                                           |
| 3. The others   | Every other connected cluster, all at once. The first proof wins: two entries that prove one Node are one cluster                                                                                                            | The same, but every answer is waited for. Proofs of one uid are one cluster: the first in the order of the catalog opens. Of more than one uid (F6), none opens, and the line offers each |

The labels are those of SPEC-0022, "The entry in the catalog":
`cluster-api/uid`, the Cluster, and `cluster-api/management`, the id of the
entry of its management cluster. A Cluster made again, or moved, has another
uid.

When the entry of step 1 is not connected, the line asks, from a Machine (P6),
or says what to connect, from a Node. A proof in step 1 or 2 ends the search
from a Node too, so a copy that a move left there (F6) is what opens.

### The proof

Of a Machine and a Node, every row must hold:

| Field                                          | Rule                                                                                           |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Name                                           | `status.nodeRef.name` is the name of the Node                                                  |
| Provider ID                                    | `spec.providerID` is set and equal on both                                                     |
| `machineID`, `systemUUID` of `nodeInfo`        | Each is equal, when the Machine holds it; never `bootID` (F3)                                  |
| `cluster-name`, `cluster-namespace`, `machine` | Each names this Machine and its Cluster, when the Node has it: a paused one may have none (F4) |
| At least one more than the provider ID         | `machineID`, `systemUUID` or the annotation `machine` was there and equal (F2)                 |

Of a MachinePool and a Node: an item of `status.nodeRefs` has its name and its
`uid`, which is set.

### Where the control is

The name is the `TextButton` that opens the other objects, with its line under
it. On a Node, by `detailsFor(Renderer.K8sApi.Node)`, after the metadata of the
host, at priority 250:

```text
 Cluster API
 Cluster          default/freelens-capi-md
 Machine          md-0-x7k2p-9vq4d
 Owner            MachineSet md-0-x7k2p
```

Cluster and Owner are text. For a MachinePool with no Machine, the row "Machine
pool" stands in the place of the last two; with neither, Cluster is alone. The
tooltip of a button, and its description for a screen reader:

| Case                                                | Tooltip                                                                                                   |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| From a Machine, the label names an entry, connected | "Opens this Node in `<entry>`."                                                                           |
| The same, not connected                             | "Opens this Node in `<entry>`, which is not connected yet."                                               |
| From a Machine, no label                            | "Looks for this Node in the connected clusters of Freelens, and opens it there."                          |
| From a Node, the label names an entry, connected    | "Opens this Machine in `<entry>`, or looks for it in the other connected clusters when it is not there."  |
| From a Node, the same, not connected                | "`<entry>` manages this Cluster and is not connected."                                                    |
| From a Node, no label                               | As from a Machine, with "Machine" or "MachinePool"; a label whose entry is not in the catalog is no label |

It is never disabled, and no access review is sent: G6 is for writes.

### What the line says

One live region. While it looks, the button keeps its focus, with `aria-busy`,
and a second press does nothing.

| End                                                                    | Words                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Looking                                                                | "Looking for this Node in `<entry>`.", or "in `<n>` connected clusters."                                                                                                                                                                                                                                                                     |
| Not connected, made by SPEC-0022                                       | "`<entry>` is not connected. Freelens connects it, then opens the Node. Nothing is changed in either cluster.", and the button "Connect and open"                                                                                                                                                                                            |
| The management cluster of the label is not connected                   | "`<entry>` manages this Cluster and is not connected. Connect it, then try again."                                                                                                                                                                                                                                                           |
| The cluster of the label has no such Node                              | "`<entry>` has no Node `<name>` now."                                                                                                                                                                                                                                                                                                        |
| None has it, from a Machine                                            | "No connected cluster of Freelens has this Node."; last, "Connect the workload cluster `<cluster>`, or add it to Freelens, then try again.", with the name of the Cluster a button to its details, where SPEC-0022 adds it                                                                                                                   |
| None has it, from a Node                                               | "No connected cluster of Freelens has the Machine `<ns>/<name>` at v1beta2." (H2); last, "Connect the cluster that manages it, then try again."                                                                                                                                                                                              |
| The same two, when one gave no answer                                  | "No cluster that answered has" in the place of "No connected cluster of Freelens has"                                                                                                                                                                                                                                                        |
| One has an object of that name that is not it: a line for each, second | "`<entry>` has a Node `<name>`, but not the one of this Machine: its `<field>` differs.", the first of the table above that does, as "provider ID", "machine ID", "system UUID", "UID" or "annotation `machine`"; with nothing more to compare, "but only its provider ID matches, which is not enough."; from a Node, the same of a Machine |
| One gave no answer: a line for each, third                             | "`<entry>` could not say: `<words of the server>`", "did not answer in 10 seconds", or, for "Unknown error", "it gave an error that Freelens does not name"                                                                                                                                                                                  |
| More than one has it, from a Node                                      | "`<n>` clusters have a Machine that matches this Node. Open the one in:", and a button for each entry                                                                                                                                                                                                                                        |
| Main refuses the visit                                                 | "`<entry>` is not connected any more. Connect it, then try again."                                                                                                                                                                                                                                                                           |

After step 1 from a Machine the second or the third stands alone. The question
before connecting is all the confirmation there is: nothing is written.

### Going there

Main moves the window, as for the "Open" of SPEC-0022, and holds one visit:

```typescript
export interface Visit {
  readonly cluster: string; // the id of the entry to show
  readonly target: { kind: "Node" | "Machine" | "MachinePool"; namespace?: string; name: string };
  readonly prove?: NodeIdentity; // only after "Connect and open": what the arrival compares
}
```

1. In its own cluster the frame that asked opens the details itself. For another
   it invokes `visit`. Main throws on a message of another form, a defect, and
   returns `not-connected` when the entry is not in the catalog or, without
   `prove`, not connected; with `prove` it takes an entry that has the labels of
   SPEC-0022 alone, so no message connects a cluster that the user added. Else it keeps the visit, in the place of any other,
   goes to `/cluster/<id>`, broadcasts `arrive`, with no argument since the host
   logs it, and returns `opened`.
2. Each cluster frame has a component that draws nothing, in
   `clusterFrameComponents`. When it mounts, and at each `arrive`, it invokes
   `take` with the id of its cluster, and uses the answer also when that mount is
   over (H5): main gives it its visit, once, marked as
   late after two minutes, since a connection can take longer (H5).
3. A late visit opens nothing, and a notification of the host says "`<entry>` is
   connected. Open the Node again from its Machine.", or the Machine from its
   Node. Any other waits until the path of the frame is no longer `/` (H5),
   sends the GET of the arrival when it has `prove`, and opens the details. With
   no proof, or no answer, nothing opens, and the notification has the line of
   the table above.

A Node opens with `showDetails` (H6), over the page that the user had there; a
Machine or a MachinePool through the doors of `view-doors.ts`.

### The permissions, the safety

- **Permissions**, for `docs/permissions.md`: `get` on `nodes` in the workload
  cluster, and on `machines` and `machinepools` of `cluster.x-k8s.io` in the
  management cluster. Without them scenario 5 follows.
- **Safety.** `read-only.test.ts` gains: `Renderer.K8s` is named in
  `other-cluster-read.ts` alone, for its `getResource` alone and for the kinds
  of "The requests", equal to a list in the test; no module calls `connect(` or
  `onRun(` of an entry. `Renderer.Ipc.invoke` is in
  `src/renderer/visits/channel.ts` too, for `visit` and `take` alone, and
  `broadcast` in `src/main/visits.ts` alone, for `arrive` with no argument.

## Tests

**Tried before the code**, by hand, on 2026-12-28, and written above as facts: a
visit to a frame that is there and to one that is not, also for a user who may
not list Nodes (H4, H5); the words that a 403, a silent and a stopped API server
give through H2. On the 5 Nodes of the two workload clusters of the real project
`machineID`, `systemUUID` and `providerID` are set and all different, `bootID` is
the same on all, and each Machine holds the first three equal to those of its
Node.

| Check | Layer                                                                                           | Requirements       | Scenario and expected evidence                                                                                                                                                                                                                                                                                                                                                                        |
| ----- | ----------------------------------------------------------------------------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1    | Unit, `src/common/views/node-identity.test.ts`, `src/renderer/reads/other-cluster-read.test.ts` | P3, P5, P9         | Each row of the proof broken alone, absent alone, and all together; a pool with another uid, with none; a claim `../../secrets/x`, one of 254 characters, an empty one; a pool that names a Node `../x`; the request of each kind, whole; an entry not connected is never asked; `null`, a refusal, "Unknown error", 10 seconds, a late answer dropped                                                |
| U2    | Unit, `src/common/views/node-search.test.ts`                                                    | P3, P4, P6, P8     | Each step from each side; the order; the label of the uid of an earlier Cluster of the same name; two entries with one uid, one of them connected or none; from a Node, a label whose entry has no proof, or is not in the catalog; two proofs with one uid and with two, the slower first in the catalog; scenario 5 with no label; every row of the two tables of words, in singular and plural     |
| U3    | Unit, `src/renderer/details/node-door.test.tsx` and the tests of the details of the two kinds   | P1, P6, P8         | The button in the three places, the text with Gone; no request before the press; a second press; close and change of name in flight; "Connect and open" sends one visit                                                                                                                                                                                                                               |
| U4    | Unit, `src/renderer/details/node-panel.test.tsx`                                                | P2                 | Nothing drawn, not even a title, with no annotation or with one of the two; the rows of each case                                                                                                                                                                                                                                                                                                     |
| U5    | Unit, `src/main/visits.test.ts`, `src/renderer/visits/arrival.test.tsx`                         | P7, P10            | Main and two frames on one stub of the channel: a frame that is there, one that comes later, one after two minutes, with the words of the late visit; `take` twice, and from another cluster; a second visit; a cluster that disconnected, or left the catalog, meanwhile: `not-connected`; a message of another form; a proof that fails there, and no answer there; the keys of each message, whole |
| U6    | Unit, `read-only.test.ts`                                                                       | P3                 | The rules of "Safety", each seen failing on a planted line                                                                                                                                                                                                                                                                                                                                            |
| D1    | In Freelens, on the definitions                                                                 | P1, P3, P7         | Scenario 7, by the keyboard alone once: a Machine of the session names the Node of the kind cluster, with its fields; Node, then back, in the same frame                                                                                                                                                                                                                                              |
| D2    | The same                                                                                        | P3, P4, P5, P7, P8 | Two entries of the cluster, the first an identity that may read no Node: scenario 1, with the frame of the second opened before and not. Then the second disconnected: scenario 5, as "No cluster that answered has this Node.", the words of the API server for the first, the advice; and the second stays disconnected. Then a Machine with another provider ID: the line of scenario 4            |
| D3    | The same                                                                                        | P2, P9             | A Node with no annotation has no section; with a claim that is no name, the text and no button; on a pool, its row                                                                                                                                                                                                                                                                                    |
| R1    | With the real project                                                                           | P5, P6, P7         | `freelens-capi-md` added as SPEC-0022 does: scenario 2, then 3, then to the Node with no question; the uid of the Node that opened is the one that `kubectl` reads by its provider ID. Both workload clusters connected: a Node of each                                                                                                                                                               |
| R2    | The same                                                                                        | P1, P4             | `freelens-capi-mp` added by hand, with no label: from its MachinePool to its Node, and back                                                                                                                                                                                                                                                                                                           |

D1 to D3 are steps of the session `actions` of SPEC-0018, R1 and R2 of
`actions-real`. The session writes the status of its Machine and the annotations
of the kind Node with `kubectl`, and puts the Node back. D1 and D2 count the
GETs, with their clusters, in the log of the main process at level debug (H2):
none before the press, those of "The search" after it.

## Pull requests

1. **A Machine to its Node.** After the second of SPEC-0018, for its session.
   The proof, the read, the visit, the button on a Machine, steps 2 and 3 of the
   search, both amendments; U1 to U3, U5, U6, D1 one way, D2.
2. **The MachinePools, and back.** The Nodes of a pool, the section on a Node;
   U4, D1 whole, D3, R2.
3. **The label.** Step 1 and "Connect and open", after the third of SPEC-0022;
   R1; the roadmap.

## Success criteria

One click from a Machine to the open details of its Node when the cluster is
connected, two when SPEC-0022 added it and it is not. It fails if the wrong
object opens, if a cluster is connected or asked that the user was not told of,
or if a press ends in nothing said.

## Changes to the approved specs

- **SPEC-0001, A2**: the workload clusters are not used, but for this action, on
  a click: one GET of one Node by its name in each cluster of "The search", with
  the kubeconfig that the user has in the catalog; and back, one of a Machine or
  of a MachinePool. **A3**, last point: `v1` of a Node. **R7.24**: the read is
  that of H2. **A1**: main also moves the window, here and in SPEC-0022.
- **SPEC-0018, G9**: "a request to any cluster but that of the frame" gains "but
  the GETs of SPEC-0023".
- **SPEC-0022**, "Safety": its rules on `invoke` and on `broadcast` admit the
  two modules of "Safety" here, whichever spec comes first.
- **SPEC-0008** ("Scope"; "The details", 4), **SPEC-0010** ("Scope"; "A name is
  never a link"), **SPEC-0005** ("Scope"): the name of the Node is this button
  in the details; the row of the tree still links nothing.
- **DESIGN.md**, "Navigation": a way to another cluster.

## Assumptions and decisions

Decided while drafting:

- `getResource`, not `forCluster`, which reaches a cluster that the user left
  disconnected (`freelens:docs/extensions/migrating-from-v1.md:1394`).
- A late visit opens nothing: details that open long after the press surprise.
- No hint from the name of a context, a guess, nor from the address of a server,
  which takes the file of the user or a Secret.
- One proof everywhere, also for the entry of a label: a machine installed again
  differs until the controller has copied its new ids.

Answered on 2026-12-28, each as this spec proposed, the first by the maintainer
directly and the others under the delegation for M3:

1. The amendment of A2 and of G9, for this action alone.
2. Asking every connected cluster, as P4 says: without it, every cluster added
   in another way is left out.
3. A section on the Nodes of the host, the first on no kind of the project.
4. Connecting only an entry of SPEC-0022, so never a management cluster.

## Notes and deviations

Tried by hand in Freelens 2.2.0, in development mode, on 2026-12-28, as "Tests"
asks; nothing of it was tried in a packaged application, nor on macOS or
Windows:

- **The visit arrives** (H4, H5), in a frame that is open and in one that is
  not, whose cluster was disconnected: the window goes there, connects it, and
  the details open 9 to 23 seconds later. A user who may not read Nodes gets the
  visit too, and the details of the host then say "Resource loading has
  failed:[object Object]", with no reason: the GET before the visit is what
  keeps it from them.
- **The path** (H5): when the extension runs, the frame is already at its start
  page and no longer at `/`, in all seven loads seen. The start page does not
  take the place of details opened then. The wait of "Going there", 3, stays,
  and does no harm.
- **The words through H2.** A 403 brings those of the API server. A refused
  connection reads "Unknown error" while the entry is still `connected`. An API
  server that takes the connection and is silent reads "fetch failed" after 30
  seconds, and not "Unknown error": the limit of 10 seconds comes first, so the
  line says that the cluster did not answer. A 401 was not seen: 12 seconds
  after its token was taken back, the entry was no longer `connected`.
- **An entry whose API server goes away, or whose token is taken back**, becomes
  `connecting` in 6 to 12 seconds and stays so: the search does not ask it.
- **`KubeJsonApi.forCluster` of another cluster** is stopped by CORS in a frame,
  whatever that cluster would answer: `getResource` is the one way ("Assumptions
  and decisions", first point).
- **`machineID` and `systemUUID`** differ on all five Nodes of the development
  provider, and each Machine holds those of its Node: the proof holds. `bootID`
  is the same on all five, one more reason for "never `bootID`" (F3).
- **React.StrictMode**, in development mode alone, mounts the component of
  "Going there", 2, twice, and the first mount, already cleaned up, is the one
  that takes the visit. What follows the answer of `take` does not depend on
  that mount, so the visit is not lost.

Decided while implementing, under the delegation for M3 and not by the
maintainer:

- **Main refuses a visit with `prove`** to an entry that has not the labels of
  SPEC-0022, or whose labels name another Cluster by its namespace, its name or
  its `uid`: no message can make Freelens connect a cluster that the user added
  by hand (P6). It answers `not-connected`, as for an entry that left, and not
  an error. For this the identity in `prove` carries the `uid` of the Cluster,
  one field more than "The proof" compares.
- **The button** has the style of the `TextButton` and is an element of its own,
  `NodeDoor`: a `TextButton` says in `data-capi-opens` what it opens, which here
  is known only after the search, and the walk of SPEC-0007 would press it.
- **Not connected** is every status but `connected`, `connecting` too.
- **The fields that differ** have three names that "What the line says" does not
  give: "Node", "annotation cluster-name" and "annotation cluster-namespace".
  The words have no backticks: in the tables they mark what is replaced.
- **The Node of a MachinePool** is proved by its name and its `uid` alone, as
  "The proof" says; its annotations are not compared.
- **A frame that stays at `/`** for two minutes takes its visit as late.
- **The catalog of a frame that has just started** may say `connecting` a moment
  more: before the GET of the arrival, the frame waits until its entry is
  `connected`, 10 seconds at most.
- **The section on a Node** draws nothing on the clusters of the walk of
  SPEC-0007, where no Node has the annotations: it is in a list of its own of
  the catalog of the walk, `SILENT_VIEWS`, with its reason, and the session of
  the actions reads it (D3).
- **The steps close the details of a Node** before its cluster goes away: while
  they are open, the host lists the events of the Node again as it changes, and
  that list would fail.
- **What has no identity.** A Machine or a MachinePool with no
  `spec.clusterName`, which the schema requires, has none, and the name of its
  Node is text. An empty provider ID, `machineID`, `systemUUID` or `uid` counts
  as not held.
- **An annotation that is there and empty is a claim.** It differs in the proof.
  An empty name or namespace of the Cluster draws no section, and an empty
  `machine` draws neither the row Machine nor, in its place, the row Machine
  pool.
- **From a Node**, a Machine or a MachinePool that comes back and names no such
  Node differs by its "Node". "Only its provider ID matches" cannot happen: the
  annotation that named the Machine is itself the one more that the proof asks
  for. The words stay, since the type of the proof allows them.
- **Answers that are missing.** From a Node, one `uid` that is proved opens also
  when another cluster gave no answer, and the line that offers several entries
  stands alone then too. An answer that is neither `null` nor an object, and an
  error with no words, count as the "Unknown error" of the host.
- **"Connect and open" and the choices** are buttons under the live region and
  not in it, so that what is read aloud is the words. A press takes them away
  and gives the focus to the name, with `aria-busy` until main answers. A visit
  that main opened leaves no line.
- **The tooltip** of the name prefers the place above it, so that it does not
  cover the line.
- **A new version of the same object** keeps the search and its line; another
  object in the same place drops them.
- **Main keeps the visit before it moves the window**, and broadcasts `arrive`
  after. When the move fails, main keeps it no longer, so that nothing opens
  later by itself. The frame that asked then says "Freelens could not go to
  `<entry>`. Try again.", as for any other error of main: "is not connected any
  more" is the answer `not-connected` alone. The extension writes no log of it,
  since `read-only.test.ts` lets no module of the visits write one.
- **One search for the whole frame.** A press on another name, of the same list
  or of other details that are open, drops the search in flight, with its line
  and its `aria-busy`. The line of a search that has ended stays under its name.
- **A late visit to a Node** says "from its Machine" or "from its MachinePool"
  when it has `prove`, which holds the kind. Without it the words end at "Open
  the Node again."
- **SPEC-0013 and DESIGN.md** quote two sentences of the views that said of the
  Nodes and of the Pods of a workload cluster "which the extension does not
  read". They say "which this view does not read" now.
- **D2** makes one new entry and not two: the second is the entry of the kind
  cluster itself. Its frame is loaded first, and gone after the step that
  disconnects it, so the steps run in that order. D3 counts its GETs as D1 and
  D2 do, those of the Machines and of the MachinePools among them.
- **R1** adds `freelens-capi-md` with the button of SPEC-0022, after the steps of
  that spec, and removes the entry at its end. **R2** copies the kubeconfig from the Secret of the Cluster with `kubectl`,
  and comes back to the Machine of the Node when its annotations name one, else
  to the MachinePool.
- **The three points of "Pull requests"** came in one.

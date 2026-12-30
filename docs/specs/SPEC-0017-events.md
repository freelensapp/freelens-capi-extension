# SPEC-0017: Events of the objects, in their details and in the tree

- **Status:** Approved
- **Milestone:** `M2` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, and, for what the next minor
  changes, `v1.15.1`
- **Freelens:** 2.2.0, tag `v2.2.0`, commit `29ebe74`
- **Dependencies:** [SPEC-0001](SPEC-0001-reconnaissance.md),
  [SPEC-0003](SPEC-0003-status-model.md), [SPEC-0004](SPEC-0004-clusters.md),
  [SPEC-0005](SPEC-0005-cluster-tree.md), [SPEC-0006](SPEC-0006-overview.md),
  [SPEC-0008](SPEC-0008-machines.md),
  [SPEC-0028](SPEC-0028-other-control-plane.md); the move of the extension to
  Freelens 2.2.0, whose extension API this spec reads; its code, but for the
  first pull request ("Pull requests"), comes after the move of the test
  environment and of the extension to the latest `v1.15.x` of Cluster API, at
  which this spec is read again against that release
  ([ROADMAP.md](../development/ROADMAP.md), "Changes of scope", 2026-12-25)
- **Approval:** Approved on 2026-12-25 by the maintainer directly, and not
  under the delegation for M2, together with SPEC-0013 to SPEC-0016, after two
  independent reviews applied in full and a last review of the five side by
  side; the spec as drafted at that date, P1 to P14 included, with the questions
  that it asked answered as it proposed ("Notes and deviations")

## Goal

An operator who opens the details of an object of Cluster API sees what its
controllers reported about it lately, the history that a status does not keep
(SPEC-0001, A2, point 3): each event with its reason, its message, who wrote it,
how many times and when. In the tree of a Cluster, a row says when a controller
last wrote a Warning about its object, so that the node to read next is found
without opening every one. A Warning is not always a failure, and a failure does
not always write one (E8): the health of an object stays what the status model
says. The view only reads.

## Upstream reference

The sources were read at the tag of each. They are a reference for behavior and
for the domain: no code, text or style is copied from them.

| Source                        | At        | Read for                                                                                                                              |
| ----------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `kubernetes-sigs/cluster-api` | `v1.14.4` | Every call of an event recorder: the kind it is about, its type, its reason, its message                                              |
| `kubernetes-sigs/cluster-api` | `v1.15.1` | The same calls, for what changes                                                                                                      |
| `freelensapp/freelens`        | `v2.2.0`  | The events section of the details of the host, the event store, the lists and the watches of its client, what the extension API gives |

A path with no prefix is in `kubernetes-sigs/cluster-api` at `v1.14.4`, and
`kcp:` stands for its `controlplane/kubeadm/reconcilers/kubeadmcontrolplane`.
`freelens:` is the host at `v2.2.0`; `core:` stands for
`freelens:packages/core/src/renderer/components`, `kube-api.ts` for
`freelens:packages/utility-features/kube-api/src/kube-api.ts`, and
`kube-object.store.ts` for
`freelens:packages/core/src/common/k8s-api/kube-object.store.ts`. A rule that
the approved specs and the kit do not settle is numbered from P1; a rule of
another spec is cited with its spec.

## Scope

Included:

- In every drawer of the extension that shows one object, a section, Events, and
  a first line when the events hold a Warning: the drawers of a Cluster, of a
  Machine, of a MachinePool and of a node of the tree, an object of a provider
  and a KubeadmConfig included, and those that SPEC-0009 to SPEC-0015 add (P1 to
  P7).
- In the tree of a Cluster, one read of the Warning events of its namespace and
  a column, Events (P8 to P13).
- The states that are not the happy one, and the permissions (P6, P12, P14).
- The documents that it changes: DESIGN.md ("Words", "A tree of objects", "The
  states that are not the happy one"), ARCHITECTURE.md ("What it reads"),
  TESTING.md (the session and its writes), the README (the permissions, as
  SPEC-0001, A12).

Excluded, and where it goes:

- The events section in the details of the host, which the host draws for every
  object (E3).
- The drawer of a provider (SPEC-0016), which shows a manifest label and no one
  object: the events of its Deployments and of the objects of the operator stay
  in the details of the host.
- A page of the events, a timeline, and a column of events in the lists of the
  kinds or in the overview: the row of the roadmap names the details and the
  tree.
- The events of the Nodes, of the Pods and of anything in a workload cluster
  (SPEC-0001, A2, "Not used").
- The logs of the controllers: out of scope in the roadmap.
- Any rule of the status model: the events stay out of SPEC-0003 (P13).

## The host and the project, as read

### The host

- **E1. The section of the host.** A table, newest first by the last time seen,
  with the columns Reason, Message, Source, Count and Last Seen; the reason of a
  Warning is painted with the error color, by color alone; with no event it says
  "No events found" (`core:/events/kube-event-details.tsx:46-48, 201, 275-281,
  286`; `core:/events/kube-event-details.module.scss:15-17`). A click on a row,
  a `div` with no role, opens the details of that Event
  (`core:/events/kube-event-details.tsx:199`;
  `core:/table/table-row.tsx:37-46`).
- **E2. Its reads.** It subscribes the event store of the host, which holds the
  events of the namespaces of the filter with no limit
  (`core:/events/store.ts:25-33`), so its rows are live there; and it lists the
  events of its object by the field selector `involvedObject.uid=<uid>`, again
  when the object changes, at most once in ten seconds, and only logs a list
  that fails (`core:/events/kube-event-details.tsx:66-70, 78-79, 104, 122-171`).
- **E3. Where it is.** The last item of the details of the host, for every kind
  (`core:/kube-object-details/kube-object-detail-items/implementations/kube-event-detail-item.injectable.ts:15-18`).
  The drawers of the extension are not those details, and show no event today.
- **E4. What the extension API gives.** The API, the store and the model of the
  Events (`freelens:packages/core/src/extensions/renderer-api/k8s-api.ts:80,
  116`; `freelens:packages/core/src/extensions/common-api/k8s-api.ts:117`), an
  API that the host does not register, with `autoRegister` false (`:79-92`), the
  list page of the Events and the details of one Event
  (`freelens:packages/core/src/extensions/renderer-api/components.ts:105`;
  `core:/events/index.ts`), and not the section of E1.
- **E5. An event, as the host reads it.** The last time seen is
  `series.lastObservedTime`, then `lastTimestamp`, then `firstTimestamp`, then
  `eventTime`; the count is `series.count`, then `count`, then 1; these
  functions are not in the extension API
  (`core:/events/event-occurrence.ts:17-43`). The source is `source.component`
  with `source.host`, then `reportingComponent` with `reportingInstance`, else
  `<unknown>` (`freelens:packages/kube-object/src/specifics/events.ts:117-131`).
- **E6. A list and a watch with a field selector.** The list of a store takes
  the query of the store, its watch takes none (`kube-object.store.ts:299-339,
  739-757`): an API of one's own gives the watch its selector through its own
  `getWatchUrl`, as the read of the providers does
  (`src/renderer/reads/providers-read.ts:71-90`), and the address treats a field
  selector as a label selector (`kube-api.ts:590-600, 926-932`). Such an API
  also leaves alone the versions from which the watches of the host start again
  (`kube-api.ts:613-614`). A list with no limit asks for pages of 500
  (`kube-api.ts:130, 679-682, 742-762`). A watch that the cluster refuses
  reaches the callback that the store gives to `watch` of its API as the answer
  itself (`kube-object.store.ts:860`; `kube-api.ts:1008-1018`); the store asks
  again for ever and tells no view (`kube-object.store.ts:882-917`). The details
  of the host `get` an Event that the store of the host does not hold, and say
  an answer that refuses it
  (`core:/kube-object-details/current-kube-object-in-details.injectable.ts:111`;
  `core:/kube-object-details/kube-object-details.tsx:92`).

### The project

- **E7. Who emits.** Eight controllers hold a recorder that they call: the
  Cluster, the topology, the Machine, the MachineSet, the MachineDeployment, the
  MachinePool, the MachineHealthCheck and the KubeadmControlPlane
  (`core/reconcilers/cluster/cluster_controller.go:126`;
  `core/reconcilers/topology/cluster/cluster_controller.go:169`;
  `core/reconcilers/machine/machine_controller.go:180`;
  `core/reconcilers/machineset/machineset_controller.go:171`;
  `core/reconcilers/machinedeployment/machinedeployment_controller.go:138`;
  `core/reconcilers/machinepool/machinepool_controller.go:120`;
  `core/reconcilers/machinehealthcheck/machinehealthcheck_controller.go:139`;
  `kcp:kubeadmcontrolplane_controller.go:177`). The name given there is the
  source that an event shows.
- **E8. What they emit**, every call at `v1.14.4`:

  | About               | Normal                                                                                                                                                                                                                                                                                          | Warning                                                                                                               | At                                                                                                                                                                                                                                                                      |
  | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Cluster             | the phase as it changes, as the reason; `InfrastructureReady`; `ControlPlaneInitialized`; `Deleted`; `TopologyCreate`, `TopologyUpdate`, `TopologyDelete` for what the topology writes, but the health checks, whose events are on the check, and the templates that it deletes, which get none | none                                                                                                                  | `core/reconcilers/cluster/cluster_controller_status.go:48`, `cluster_controller_phases.go:243, 345`, `cluster_controller.go:502`; `core/reconcilers/topology/cluster/reconcile_state.go:58-60, 534-1329`                                                                |
  | Machine             | `SuccessfulSetNodeRef`; `SuccessfulSetInterruptibleNodeLabel`; `SuccessfulDrainNode`; `NodeVolumesDetached`; `SuccessfulStartInPlaceUpdate`; `MachineMarkedUnhealthy`                                                                                                                           | `FailedDrainNode`; `FailedWaitForVolumeDetach`; `FailedDeleteNode`; `Failed to retrieve Node by ProviderID`           | `core/reconcilers/machine/machine_controller.go:557-669`, `machine_controller_noderef.go:103-153`; `core/reconcilers/machineset/machineset_controller.go:426`, `kcp:inplace_trigger.go:137`; `core/reconcilers/machinehealthcheck/machinehealthcheck_controller.go:573` |
  | MachineSet          | `SuccessfulCreate`; `SuccessfulDelete`; `SuccessfulAdopt`                                                                                                                                                                                                                                       | `FailedAdopt`                                                                                                         | `core/reconcilers/machineset/machineset_controller.go:636-1140`                                                                                                                                                                                                         |
  | MachineDeployment   | `SuccessfulCreate`; `SuccessfulScale`; `SuccessfulDelete`; `SuccessfulAdopt`                                                                                                                                                                                                                    | `FailedCreate`; `FailedUpdate`; `FailedScale`; `FailedDelete`; `FailedAdopt`                                          | `core/reconcilers/machinedeployment/machinedeployment_controller.go:396-545`, `machinedeployment_sync.go:300-356`                                                                                                                                                       |
  | MachinePool         | `SuccessfulSetNodeRefs`                                                                                                                                                                                                                                                                         | `FailedSetNodeRef`                                                                                                    | `core/reconcilers/machinepool/machinepool_controller_noderef.go:130, 146`                                                                                                                                                                                               |
  | MachineHealthCheck  | `TopologyCreate`, `TopologyUpdate`, `TopologyDelete`, on the check of a topology                                                                                                                                                                                                                | `RemediationRestricted`                                                                                               | `core/reconcilers/topology/cluster/reconcile_state.go:465-501`; `core/reconcilers/machinehealthcheck/machinehealthcheck_controller.go:340`                                                                                                                              |
  | KubeadmControlPlane | none                                                                                                                                                                                                                                                                                            | `ControlPlaneUnhealthy`; `FailedInitialization`; `FailedScaleUp`; `FailedScaleDown`; `FailedDelete`; `AdoptionFailed` | `kcp:preflight.go:290`, `kcp:scale.go:47, 86, 154`, `kcp:kubeadmcontrolplane_controller.go:786, 1815`                                                                                                                                                                   |

  A Warning is not always a failure. The control plane writes
  `ControlPlaneUnhealthy` while it waits for a new Machine to get its Node, at
  least every 15 s, in the creation of a control plane of more than one replica
  and in a rollout, and its message joins the Machines in the order of a map, so
  that one wait can write several events (`kcp:preflight.go:143-158, 184-198,
  290`; `kcp:consts.go:28`; `kcp:scale.go:74, 121`;
  `util/collections/machine_collection.go:41`). A failure does not always write
  one: `MachineMarkedUnhealthy` is Normal
  (`core/reconcilers/machinehealthcheck/machinehealthcheck_controller.go:573-576`),
  and a MachineSet that cannot create a Machine writes no event
  (`core/reconcilers/machineset/machineset_controller.go:995-996, 1005-1019`).

  The `TopologyCreate` of a MachineHealthCheck has no `involvedObject.uid`: it
  is recorded on the object that the topology built, while the apply works on a
  copy (`core/reconcilers/topology/cluster/reconcile_state.go:456-465`;
  `core/reconcilers/topology/cluster/structuredmerge/serversidepatchhelper.go:64-72,
  157`). No read by uid returns it, that of the host included.
- **E9. Who does not.** No call of a recorder is in the kubeadm bootstrap
  provider, in the controllers of the ClusterResourceSets, of the IP addresses,
  of the ExtensionConfigs, of the ClusterClasses and of the MachineDrainRules,
  nor in the development provider, whose two pool controllers hold a recorder
  and never call it
  (`test/infrastructure/docker/internal/controllers/devmachinepool_controller.go:101`,
  `dockermachinepool_controller.go:207`; a search of the calls of `Event`,
  `Eventf` and `AnnotatedEventf` over the tree, the tests left out). So the
  section of such an object is empty unless another controller writes about it.
- **E10. What a message holds.** Names of objects and the text of an error of
  the API server or of a drain
  (`core/reconcilers/machine/machine_controller.go:557`;
  `core/reconcilers/machinedeployment/machinedeployment_controller.go:396`). Two
  reasons can carry more: `FailedInitialization` and `FailedScaleUp` repeat the
  refusal of the KubeadmConfig that the control plane makes from
  `spec.kubeadmConfigSpec` (`kcp:scale.go:47, 86`; `kcp:helpers.go:263-264`), in
  which the webhook of the project puts the whole entry of `files` or of `users`
  (`bootstrap/kubeadm/webhooks/admission/kubeadmconfig.go:147-154, 184-188,
  202-209`), which SPEC-0001, A3 never shows (R3.36). The control plane passes
  the same check when it is written
  (`controlplane/kubeadm/webhooks/admission/kubeadmcontrolplane.go:88`), so such
  a refusal needs a control plane written before that check, or another policy
  of the cluster. A reason can be a sentence
  (`core/reconcilers/machine/machine_controller_noderef.go:103`) or a phase
  (`core/reconcilers/cluster/cluster_controller_status.go:48`): it is no word of
  a closed set.
- **E11. At `v1.15.1`.** The same calls with the same reasons on the same kinds,
  at other lines.
- **E12. Not in the pinned sources**, and marked so wherever a rule leans on it:
  the API server keeps an event for one hour unless `--event-ttl` says
  otherwise, and a watch then says that it went; the recorder of the client
  library folds an event that repeats into one object whose count grows, and
  writes in `default` the events of an object with no namespace; `type` is a
  field selector of the Events.

## Design

### What the views read

No page and no list: an event explains one object, so it is read where that
object is read.

| Read                          | Request                                                                              | When                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| The events of one object (P2) | One `list` and one `watch` of Events in its namespace, `involvedObject.uid=<uid>`    | While its drawer is open                                                    |
| The warnings of a tree (P8)   | One `list` and one `watch` of Events in the namespace of the Cluster, `type=Warning` | While the page of the tree shows a Cluster, once its first loads have ended |

Of an Event the views read `type`, `reason`, `message`, `involvedObject`,
`source`, `reportingComponent`, `reportingInstance`, `count`, `series`,
`lastTimestamp`, `firstTimestamp`, `eventTime` and its metadata. No object is
fetched to follow an event.

### The details

**P1.** Every drawer of the extension that shows one object ends with one
section titled "Events", after the conditions, one component for all,
`EventsSection` of `src/renderer/details/events-section.tsx`. The details of a
spec of this milestone implemented after this one place it last and state
nothing more. A node of the tree with no uid, one that is not read, not found or
still loading, has no section: its Status says why. The node of a KubeadmConfig
has the section, and its cell (P10), like any other, as the maintainer decided
on 2026-12-25: its events are found by its uid (P2, P9), never by a list of
KubeadmConfigs.

**P2.** The drawer holds one read of the events of its object, from
`src/renderer/reads/events-read.ts`: a store and an API of its own, never
registered, in the namespace of the object alone, `default` for an object with
none (E12), whose list and watch carry the selector of the table above. An own
property `watch` of that API, beside its `getWatchUrl`, sees the refusal that
the store keeps to itself (E6); a list that is refused or fails starts no watch.
The read starts as the drawer shows the object, ends as the drawer closes or
shows another, and never loads or subscribes the event store of the host.

**P3.** `src/common/views/events.ts` holds the pure functions of an event, over
plain data: its last time seen, its count and its source, with its host or its
instance, by the order of E5; its message, through `shownMessage` (P4); the
newest Warning of an object, whose age is left out of every text when it has no
time; and whether it is about an object, which is true when `involvedObject.uid`
equals the uid, never by name, so that the events of a former object of the same
name are not shown.

**P4.** The section is the `Table` of the host, with no selection, no sort by
the user and no click on a row, newest first by the last time seen, ties by name
of the Event; a missing value is N/A, with "Not set by its writer" in its
tooltip:

| Column    | Shows                                                                                                                                                                                                     |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reason    | The type as written when it is set and is not `Normal`, as "Warning"; then the reason as written, the link that opens the details of the host for that Event over those of the extension (SPEC-0004, P18) |
| Message   | The message as written, whole and wrapped; under it "Sub-object: `<fieldPath>`" when the event names one                                                                                                  |
| Source    | The source                                                                                                                                                                                                |
| Count     | The count, right aligned                                                                                                                                                                                  |
| Last seen | The duration since the last time seen, its instant in the tooltip (DESIGN.md, "Time and duration"); a row with none sorts last                                                                            |

- The type is text, no badge: a badge with no tone reads as Unknown (DESIGN.md,
  "Tones and their tokens"), and a Warning is no state (E8).
- By the decision of the maintainer of 2026-12-25 for four specs, a message is
  shown, cut in one place of the code, the function `shownMessage` of
  `src/common/status/shown-message.ts` (SPEC-0014, P12), which `views/events.ts`
  calls where it reads the message of an Event. That of `FailedInitialization`
  and that of `FailedScaleUp`, whoever writes them, are not shown (E10), and in
  their place: "Not shown: it can repeat the kubeadm configuration of the
  control plane. The details of the host show it."
- The 20 newest rows are drawn; past them a button, "Show all `<n>` events",
  draws the rest in the same table and then reads "Show the newest 20"; it says
  whether it is open and keeps the focus, as More (DESIGN.md, "Words").
- When the events hold a Warning, the first line of the drawer is a button,
  "Newest warning: `<reason>`, `<age>`", which brings the section into view and
  gives its title the focus. It opens nothing, so it carries no
  `data-capi-opens`, as More.

**P5.** The section is live, as that of the host (E2): a new event, a count that
grows and an event that goes show with no reload, also while the object does not
change, as in the wait of E8.

**P6.** The states of the section, each said in the section and nowhere else:

| State              | What the section shows                                                                                                                                                                                                                                                                             |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading            | The spinner of the host with "Reading the events"                                                                                                                                                                                                                                                  |
| Empty              | About a kind of E8: "No events. The cluster keeps an event for a limited time, one hour unless its administrator set another, so an object that has not changed lately usually has none." About any other kind (E9): "No events. Cluster API writes none about this kind; another controller may." |
| Refused (403)      | That the events could not be read, the message of the cluster, and "Reading them takes list and watch on events of the core group, in that namespace or over the whole cluster."; never the words of Empty (SPEC-0004, P25)                                                                        |
| Failed             | That the events could not be read, with the reason; when a later read fails, the rows that it had, under "The events could not be read again, at `<time>`" and the reason                                                                                                                          |
| Not followed       | The list read and the watch refused: the rows, or the words of Empty, under "Read at `<time>`, not followed", with the message of the refusal and the permission. The read then ends its watch, which the store would ask for again for ever (E6)                                                  |
| The object is gone | The section as it is, still live, where the drawer keeps its sections: the events outlive their object                                                                                                                                                                                             |

**P7.** The panel of the extension in the details of the host has neither the
section nor the first line: the host draws its own section there (E3; SPEC-0004,
P16).

### The tree

**P8.** The read of the tree, `ClusterNamespaceRead`, holds one more store of
the module of P2, in the namespace of the Cluster alone, with the selector
`type=Warning`: one list and one watch whatever the number of nodes. It is held
as that of the tenants (SPEC-0028, P16): built once the first loads of the tree
have ended, so that the tree never waits for it nor fails with it, and refreshed
and ended with the others (SPEC-0005, P23).

**P9.** The tree keeps the events whose `involvedObject.uid` is that of an
object that is a node of the tree: an event about a Pod, a Secret or an object
of another Cluster of the namespace is never drawn, counted or logged.

**P10.** A new column, "Events", between Status and Age, with no empty cell and
no tone:

| The row                                                    | Its cell                                                      | Its tooltip                                                          |
| ---------------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------- |
| An object with a Warning                                   | "Warning, `<age>`", the age of the newest, as Last seen of P4 | Each reason once, newest first, with its age; never a message        |
| An object with none                                        | "None"                                                        | "No Warning is kept about it. This does not say that it is healthy." |
| An object that still loads                                 | The spinner of the host                                       | No tooltip                                                           |
| A node not read or not found, that of a kind included      | The word of its cell Condition (SPEC-0005, P12)               | "The object was not read, so its events cannot be told."             |
| An object of another namespace, as the ClusterClass may be | N/A                                                           | "The tree reads the events of the namespace of the Cluster alone."   |
| A virtual node, an entry of a binding                      | N/A                                                           | "It is no object, so no event is about it."                          |

After it, on every row with such objects under it, expanded or not, "`<n>`
below": how many objects under it, at any depth, have a Warning, as the counts
of SPEC-0005, P11 count objects; on a virtual node it takes the place of N/A.
Its tooltip names the newest: the reason, the object and the age. Of this column
the search of the tree matches the word "Warning" alone, never "below", as it
leaves out those counts (SPEC-0005, P15). In a narrow window the column gives
its room before Status does, down to the word "Warning", and what is cut is
whole in the tooltip; under a window about 1100 px wide it is not drawn (amended
on 2026-12-28, "Notes and deviations").

**P11.** The cell follows the watch: it appears, moves its age and goes as the
events arrive and as the cluster deletes them (E12). The view computes no expiry
of its own and polls nothing.

**P12.** The states of the read of P8:

| State                                                | The cells of the objects                                                                                         | Above the tree                                                                                                                                         |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Loading                                              | The spinner of the host                                                                                          | Nothing                                                                                                                                                |
| Refused, or failed at the first load or at a refresh | "Not read", the message of the answer in the tooltip, since a load that fails empties its store (SPEC-0005, P23) | The notice below                                                                                                                                       |
| Not followed                                         | What was read                                                                                                    | "The events were read once, at `<time>`, and are not followed", the message of the refusal, the permission, and "Refresh the tree to read them again." |

The notice is that of a kind of the tree (SPEC-0005, P19), with its title, "The
events could not all be read" or "The events could not be read again, at
`<time>`", the message of each answer, and two lines of its own: for a refusal,
the permission in the words of P6; and "Until they can be read, the column
Events reads Not read. The health, the activity and the counts of the tree do
not rest on events." A new value of `KindFeeds`, `events`, gives them in
`src/common/views/read-state.ts`, whose words today name no core group and speak
of nodes.

**P13.** An event changes its cell, its section and its first line, and nothing
else: no health, activity, condition or count of the cell Condition, not what
the tree expands at its first load, not the order of the rows.

### The permissions

**P14.** The section and the tree need `list` and `watch` on `events` of the
core group in the namespace that they read (P2, P8), and the link of P4 needs
`get`, whose refusal the host says in the details that it opens (E6; SPEC-0001,
"Permissions", the row of the events). A tenant refused any of them keeps every
other part of the view. `docs/permissions.md` states them with the others
(SPEC-0001, A12).

### What it costs

One list and one watch for the drawer that is open, ended with it, and one of
each for a tree. With fifty Clusters in one namespace the list of a tree returns
the warnings of all fifty, in pages of 500 (E6), which P9 filters; what the
cluster keeps bounds them (E12), not the nodes. An estimate, which the measure
of the third pull request replaces: 500 warnings of about 1 kB each, one page of
half a megabyte for each tree opened. Measured since: 501 warnings, two pages,
558 kB ("Notes and deviations"). Fifty Clusters in fifty namespaces cost a
tree the events of one.

### Theme, keyboard, words

The view paints no event: words alone say a Warning, which departs from the host
(E1). The link of the reason, the button of the rows and the first line are
native controls, in the order of Tab of the details; the column of the tree adds
no stop of Tab. The reason, the message, but for the two of P4, and the source
are shown as the project writes them (DESIGN.md, "Words"); the words of P4, P6,
P10 and P12 go to DESIGN.md.

### Safety

The extension reads Events with `GET` alone, by the requests of "What the views
read", and writes nothing. It reads no Secret and shows nothing of an event
about one (P9). A message is shown in the section alone, never in the tree, a
tooltip or a log, and two are not shown (P4). `read-only.test.ts` gains a case:
no module but `events-read.ts` names the API, the store or the model of the
Events of the host, as for the Deployments (SPEC-0006, "Safety").

## Tests

### Unit

| File                                            | Cases                                                                                                                                                                                                                                                                                     |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/common/views/events.test.ts`               | P3: each order of E5 for the time, the count and the source, the newer shape, no time at all, the match by uid, a former object of the same name, an event with no uid; P4: each message through `shownMessage`; the newest Warning, several events of one reason; P10: the objects below |
| `src/common/status/shown-message.test.ts`       | P4: the two messages not shown, whoever writes them; another message as written                                                                                                                                                                                                           |
| `src/renderer/reads/events-read.test.ts`        | P2, P8: the selector in the list and in the watch, one namespace, `default` for an object with none, an API that is not registered and leaves the versions of the host alone; no watch after a refused list; a watch answered 403 told once and ended                                     |
| `src/renderer/details/events-section.test.tsx`  | P4: columns, order, "Warning", the link, the sub-object, N/A, a reason that is a sentence, the button in both its states, the first line and the focus; P5; P6: each state, both words of Empty                                                                                           |
| `src/renderer/details/*.test.tsx`               | P1: the section last in each drawer, none for a node not read, not found or loading; P7                                                                                                                                                                                                   |
| `src/common/views/read-state.test.ts`           | P12: the words of the notices                                                                                                                                                                                                                                                             |
| `src/renderer/pages/cluster-tree-page.test.tsx` | P8: one list and one watch, after the first loads; P9; P10: each row of the table, "below" on an expanded and on a collapsed row, the search; P11; P12; P13: the tree of the fixtures the same with and without events                                                                    |
| `src/renderer/read-only.test.ts`                | The case of "Safety"                                                                                                                                                                                                                                                                      |

Every new test is seen failing once on the rule that it holds.

### In Freelens, on the definitions

The session `events`, in the full scope alone (TESTING.md, "What runs when"), in
a step of its own with no new apply of the fixtures. It uses no state of them: an
Event names a uid, which exists only once its object is applied. As the session
of the controllers (SPEC-0006, P21), it makes through the scripts, with
`applyObjects`, in `freelens-capi-events`, the objects of `healthy` from their
files (SPEC-0005, P22), reads their uids, creates the Events below, and at its
end, also when a step failed, deletes the namespace and checks that it is gone.
TESTING.md records its writes.

| Object                                        | Its events                                                                                                             | For                                                        |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| A worker Machine                              | `FailedDrainNode`, Warning, count 7; `SuccessfulSetNodeRef`, Normal                                                    | P4, P5, P10                                                |
| The control plane Machine                     | One of the newer shape, `eventTime` and `series`; `Failed to retrieve Node by ProviderID`, Warning                     | P3, P4                                                     |
| The KubeadmControlPlane, Healthy              | Three `ControlPlaneUnhealthy`, Warning, with three messages; `FailedScaleUp`, Warning, with a made-up entry of `files` | P10, "Warning" on a healthy row; P4, the message not shown |
| The Cluster                                   | Three `TopologyUpdate`, Normal                                                                                         | P4; "None" and "below", P10                                |
| The MachineDeployment                         | None                                                                                                                   | P6                                                         |
| The MachineSet                                | 25, Normal                                                                                                             | P4, the button                                             |
| A KubeadmConfig                               | A Warning of a source that is not of the project; another KubeadmConfig has none                                       | P1, P6                                                     |
| A Pod; the name of a Machine with another uid | A Warning each                                                                                                         | P9, P3                                                     |

1. The details of each object, from the list of its kind where one exists and
   from the tree: the rows, their order and their words, against those of the
   details of the host of the same object.
2. The tree: the cells, "below" on expanded and collapsed rows, the search for
   "Warning"; the session raises the count of `FailedDrainNode` and the open
   section follows (P5), adds a Warning and deletes one, and the cells follow
   with no reload (P11).
3. The requests of the frame for events: one list and one watch for each drawer
   and one of each for the tree, every one with its selector.
4. In the restricted session, a case of its own: `list` and `watch` on events
   refused in the namespace of `healthy`, the words of P6 and of P12, then
   `list` alone given, Not followed; every other part as with the full identity.
   The refusals that a session expects are never a watch today
   (`integration/__tests__/expected-refusals.ts:64`): they gain the watch of the
   Events by its selector, with a unit case.
5. In the step of the large Cluster of the session of the tree (SPEC-0005, P22),
   501 warnings in its namespace, whose list takes two pages: the time to the
   first row with and without them, and that of their list, recorded in
   TESTING.md in place of the estimate of "What it costs".

The pass of SPEC-0007 gains the section, the first line and the column, in a
dark and in a light theme.

### With the real project

After the worker that `machines-real.tests.ts` deletes, the details of the node
of its MachineSet show `SuccessfulCreate` of the replacement, from
`machineset-controller` (E7, E8). The check writes nothing more.

### Manual verification

None beyond the pass of SPEC-0007.

## Pull requests

Each can be merged alone, in this order; every module has an importer from the
pull request that adds it, so knip needs no entry. 1 waits for the move to
Freelens 2.2.0 and for no other spec, and may land before the move to `v1.15.x`
("Dependencies"), since nothing in it depends on what that release changes
(E11): the sooner it lands, the fewer drawers are written twice. 2 and 3 come
after that move.

1. **The details.** `views/events.ts`, the row of SPEC-0014, P12, with its
   function when this is the first of the four specs that needs it,
   `reads/events-read.ts`, the section and the first line in the drawers that
   exist, the case of "Safety", the grant of the restricted session ("Changes to
   the approved specs"), the parts of the walk, DESIGN.md, ARCHITECTURE.md and
   the README (P1 to P7, P14).
2. **The tree.** The read, the column and the notices, `TREE_COLUMNS` of the
   walk, the readers and the expectations of the session of the tree, DESIGN.md
   (P8 to P13).
3. **The session.** `events` with its steps, the restricted case, the measure,
   the check on the real tier, the themes, TESTING.md, and the roadmap row
   Done.

## Changes to the approved specs

- **SPEC-0005**: the column Events (P9 of that spec, "Every node"), the read of
  P8 beside those of its P6, the notice (P19) and the word that its search
  matches (P15).
- **SPEC-0004, SPEC-0008, SPEC-0010**, the details: the first line and the
  section (P1, P4). SPEC-0009 and SPEC-0011 to SPEC-0015 take them with the pull
  request that draws their drawer, or with this one if theirs is merged.
- **SPEC-0004, P23, SPEC-0006 and SPEC-0008**, the restricted session: its
  identity lists events in `default` alone
  (`integration/__tests__/restricted-access.ts:135-141`), so `events` joins
  `READ_KINDS`, what each access grants in the namespaces of the fixtures. The
  cases that open a tree (5 to 9, 12, 13, 15) or a drawer (3, 12 to 15, 17 to
  19) then gain no refusal; cases 12, 13, 15 and 19 stop expecting the list of
  the host refused there, and case 15 keeps that of the namespace of the
  Deployments.
- **SPEC-0007**: `TREE_COLUMNS` and the parts of the details in its catalog.
- **SPEC-0001**, "Permissions": the row of the events gains `get`, for the link
  of P4, and its emitters are those of E7 to E9.
- **ROADMAP.md**: the row of SPEC-0017 becomes Approved, then as the pull
  requests land. No change of scope.

## Notes and deviations

Decided by the maintainer on 2026-12-25, on the two questions of safety that the
draft of this spec asked:

- **The message of an event** is shown whole, as the host shows it, but for the
  reasons `FailedInitialization` and `FailedScaleUp`, whose message can repeat
  the content of a file or the password hash of a user (P4; E10), by the answer
  that serves four specs (SPEC-0014, P12). Not taken: every message shown, or
  none, with the reason a link to the details of the host.
- **The events about a KubeadmConfig** show in its node of the tree like those
  of any other object, found by its uid and never by a list of KubeadmConfigs
  (P1). The project writes none about one (E9): another controller may.

Decided while drafting, under the delegation of the maintainer for M2:

| Rule | Decision                                                       | Why, in one line                                                                                  |
| ---- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| P1   | A section of the extension's own, in the columns of the host   | The host exports no component for the events of an object (E4)                                    |
| P4   | The reason is the link, not the row; the message whole         | A row of the host is no control (E1); nothing important in a tooltip alone (kit)                  |
| P5   | A watch for the open drawer, by uid                            | A failure that repeats changes the event and not the object                                       |
| P6   | The empty words name the hour, or that the project writes none | An empty section is the usual state and must not read as a fault                                  |
| P10  | No number of events                                            | One wait of a healthy control plane can write several (E8): the number would grow with no news    |
| P10  | No tone, nor under an age                                      | A tone says a state, which the status model gives; a Warning is written in a healthy rollout (E8) |
| P10  | "below" on every row, in objects                               | A long branch hides a warning when it is expanded too                                             |

Not checked, and to check in the pull request named:

- The section in a narrow window, where a long message wraps and nothing scrolls
  sideways, and in a light and in a dark theme, which no unit test shows
  (first). A static page with the markup of the section and the stylesheets of
  the host, not the app, showed both so at drawers of 300 to 1000 px; under 725
  px some heads of the columns end in an ellipsis, as the host cuts them.
- The width of the tree with the new column at 1280 and 1024 px (second).
  Measured in the app with that pull request ("The widths of the tree", below).
- E12, which no pinned source shows. The session writes the counts and deletes
  an Event itself, so it proves how a folded event and one that went are shown,
  not that the cluster folds or deletes them.
- The recorders of the Cluster API Operator and of the control plane provider of
  SPEC-0028: a search of the same three calls found none at their pins; other
  ways of writing an event were not searched.

Decided while implementing the first pull request, on 2026-12-25, under the
delegation for M2, and not by the maintainer:

| Rule   | Decision                                                                                                                                  | Why, in one line                                                                                                                   |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| P1, P4 | One component, `ObjectEvents`, holds the sections of a drawer and draws the first line, those sections and `EventsSection`, in this order | The first line and the last section share one read, and a later drawer takes both with one line (AGENTS.md, "Renderer Components") |
| P4     | The first line stands above the one that says that the object is not there any more                                                       | It is the first line of the drawer, as P4 says                                                                                     |
| P4     | A message that holds an address shows as written, as text and never as a link                                                             | The row of SPEC-0014, P12 that cuts an address is of other messages, not of an event                                               |
| P4     | An event of one of the two reasons, with no message, reads N/A                                                                            | Nothing is kept back there, and the words of P4 would say that something is                                                        |
| P4     | A Warning with no reason reads "Newest warning: N/A", and a row with no reason has no link                                                | A missing value is N/A, and N/A is no name for a link                                                                              |
| P4     | A reason breaks between the words of its name, and the source has a little more room than in the host                                     | `SuccessfulScale` and `machinedeployment-controller` broke inside a word in the app                                                |
| P4, P6 | The words of the section live in `src/common/views/events.ts`                                                                             | They stand beside the rows and the states that they say, and a test reads them there                                               |
| P6     | A later read that failed and left no row shows its words alone, never those of Empty                                                      | Whether an event is there is what the view does not know                                                                           |
| P6     | No button reads the events again                                                                                                          | The store tries a watch again by itself, and opening the details again reads anew                                                  |
| P6     | Not followed is said of a watch that the cluster answers with 403, and of no other answer                                                 | The store of the host ends a watch answered with 401 or 404, and tells no view; it tries again after any other                     |
| P6     | The states come from the reducer of the reads and the adapter of the stores that every view has (SPEC-0004, P25)                          | A failure is read in one way; the value `events` of `KindFeeds` comes with the tree (P12)                                          |
| P6     | The events of an object that is gone stay for a Machine, MachineDeployment, MachineSet, MachinePool, control plane and ClusterClass       | Those are the drawers that keep their sections; the others say in their place that the object is not there                         |
| P6     | A watch that the cluster refuses is ended in `eventsStoreOf`                                                                              | The read of the tree, which is to use it, takes the same rule with no code of its own                                              |
| P5     | The error boundary of the section and of the first line resets on the version of every event                                              | A count and a newest event can stay the same while the event that failed changes                                                   |
| Safety | The case names the group `events.k8s.io`, `EventStore` and `KubeEventData` too                                                            | A module could reach the Events of the host by each of them                                                                        |
| Safety | A case checks that no field of a row holds a message of the two reasons                                                                   | The cut is proved on what a view gets, not on the call alone                                                                       |

The drawers that this pull request finds, joined with the details of the
MachinePools (SPEC-0010) and with the page of the MachineDeployments
(SPEC-0009), decided the same way: the view of one MachinePool takes the section
and the first line where it shows the metadata of the host, as the views of a
Cluster and of a Machine do, so its panel has neither (P7); and the shell of the
kinds whose whole details are not there yet
(`src/renderer/details/kind-details-drawer.tsx`) takes them once for all of
these kinds, the MachineDeployments, the MachineSets and, with the second pull
request of SPEC-0012 alone, the ClusterClasses. A pull request that gives one of
them a view of its own adds `ObjectEvents` there, as the third of SPEC-0012 does
in the view of one ClusterClass and the fourth of SPEC-0009 in that of one
MachineDeployment, whose panels have neither (P7): the shell is then of the
MachineSets alone, until the fifth of SPEC-0009 does the same in the view of one
MachineSet. From there none of these kinds takes the shell, which is that of the
MachineHealthChecks, of the ClusterResourceSets and of the IPAddressClaims, each
from the second pull request of its spec until the third (SPEC-0013, SPEC-0014,
SPEC-0015). The view of a claim and of an address, from that third one, takes
`ObjectEvents` itself, and their panels have neither (P7). The drawer of the
control planes, which the first pull request of
SPEC-0011 draws outside that shell, takes them itself, for a KubeadmControlPlane
and for a control plane of another provider, and keeps them for one that is not
there any more and for one that no Cluster names any more (SPEC-0011, "Notes and
deviations"); the details of a KubeadmControlPlaneTemplate, which open in that
drawer, take them too. The sixth of SPEC-0011 keeps them in that drawer for a
KubeadmControlPlane read through stores of its own too, and the panel of the
KubeadmControlPlanes, which it adds, has neither (P7).

The tests that compare the sections of a Machine, of a MachineDeployment, of a
MachineSet, of a MachinePool, of a KubeadmControlPlane or of a ClusterClass in
their three places leave the events out, which the panel has not (P7), and those
that count the stores that a view builds leave out the store of the events,
which is no store of the view (P2).

The walk of SPEC-0007 follows one link of the section for each entry, and not
every one, which the notes of that spec record.

The details of a node of the tree (SPEC-0005, P17) take the section and the
first line with this pull request too, as P1 says, which "Changes to the
approved specs" does not name for SPEC-0005: its note comes with the second pull
request, which changes its page.

What the next two pull requests find ready:

- the second, for the tree: `eventsStoreOf` of
  `src/renderer/reads/events-read.ts`, given the selector `type=Warning` and
  what to call when the cluster refuses the watch; `isAbout`, for P9, and
  `EVENTS_PERMISSION`, for P12, of `src/common/views/events.ts`;
- the third, for the restricted case: `selectedListsNotRefused` of
  `integration/__tests__/expected-refusals.ts`, which finds the refused lists of
  the events of one object and which no session calls since this pull request.

SPEC-0014 to SPEC-0016, whose messages the same function cuts (SPEC-0014, P12),
find `shownMessage` with the row of the events alone: each adds its own member of
`MessageSource`.

Decided while implementing the second pull request, on 2026-12-26, under the
delegation for M2, and not by the maintainer:

| Rule    | Decision                                                                                                                                                                         | Why, in one line                                                                                                                        |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| P9, P10 | The rules of the column are a module of their own, `src/common/views/tree-events.ts`, and its test holds the cases of the objects below, which "Tests" gives to `events.test.ts` | `events.ts` knows no tree; it gives the warnings of a list by the `uid` of their object, in one pass                                    |
| P8      | The store is made once for the life of the read, and for the page of the tree alone: a view of one object, which takes the same read with other kinds, builds none               | Those views have the section, which reads its own events (P2)                                                                           |
| P8      | A list that is refused or that fails starts no watch                                                                                                                             | It is the rule of the drawer (P2), and a user refused both gets one notice, not two                                                     |
| P8      | The refresh of the tree is disabled until the first list of the events has ended                                                                                                 | The rule of every first load of the read, that of the tenants included (SPEC-0005, P23)                                                 |
| P8      | The watch of the events enters no budget of the watches (SPEC-0004, P19)                                                                                                         | Each store of the tree reads one namespace, with one watch, about twenty in all                                                         |
| P10     | A row that is no object, and an object of another namespace, read N/A in every state of the read                                                                                 | What they say never depends on it                                                                                                       |
| P10     | No row counts a Warning below it until the events are read; a virtual node reads N/A until then                                                                                  | A count that is not known is never shown                                                                                                |
| P10     | "`<n>` below" counts each object once, whatever the number of its reasons                                                                                                        | It counts objects, as the counts of SPEC-0005, P11                                                                                      |
| P10     | The line of the count in the tooltip starts with the words of the cell, as "2 below, the newest: `<reason>`, on `<object>`, `<age>`"                                             | A cell that is cut is whole in its tooltip                                                                                              |
| P10     | The tooltip of a node not read or not found, and that of "Not read" while the events are held back, start with the word of the cell too                                          | Its smallest width cuts "Not found" before a count of the objects below                                                                 |
| P10     | A row whose own part still loads and that has such objects under it shows the spinner and the count together                                                                     | P10 wants the count on every row with such objects, and a reference still being read can have some; the cell Condition does the same    |
| P10     | An object with no namespace, and a Cluster with none, count as in `default` when the two are compared                                                                            | The events of such an object are written there (E12)                                                                                    |
| P10     | A Warning with no valid time reads "Warning" alone, after those with a time in the tooltip; one with no reason reads N/A there                                                   | No age is made up, and a missing value is N/A                                                                                           |
| P10     | The column Condition, which never shrank (SPEC-0005, P9), gives 2.95em in a narrow window; the name goes down to 9em, from 10em, and Replicas and Version to 2.95em, from 3em    | Eight columns do not fit a window of 1016 px otherwise; Status gives nothing, as P10 asks                                               |
| P12     | The cells read "Not read" also when a list that the store starts by itself, after a watch that ended, fails while the store still holds its events                               | The tree holds back every kind so (SPEC-0005, "Notes and deviations"); the section, which shows the rows of one object, keeps them (P6) |
| P12     | The tooltip of "Not read" says once a message that the first load and the refresh both gave; the notice says each answer                                                         | One cause needs one line in a cell, and the notice is that of every kind of the tree                                                    |
| P12     | After a first list that failed and a refresh that failed again, the title of the notice is a third: "The events could not all be read, and could not be read again at `<time>`"  | It is that of every kind of the tree, and P12 names only the title of each failure alone                                                |
| P12     | The events are none of the kinds that the read gives to the details of the root                                                                                                  | Those details would say in their Status the refusal that their own section says (P6)                                                    |
| P12     | `EVENTS_PERMISSION` is in `src/common/views/read-state.ts`, no longer in `events.ts`                                                                                             | The notices use it, and `events.ts` imports from that module                                                                            |
| P12     | The notice of a list that is not followed takes the place of the notice of the kind, and never stands beside it                                                                  | While the events are held back nothing was read that could be not followed                                                              |
| Safety  | `events-read.ts` gives the kind too, as `EVENT_KIND`, and the read of the tree takes it there                                                                                    | The case of "Safety" lets no other module name it                                                                                       |

The second pull request comes after the move to `v1.15.1`, as "Pull requests"
asks. What it rests on was read again at that release on 2026-12-26: the 55
lines of `core/` and `controlplane/` that call `Event` or `Eventf` of a
recorder, the tests left out, are the same as at `v1.14.4`, with the same
reasons and types, but for the name of a variable in the message of
`FailedDeleteNode`, and no other controller calls one (E8, E9, E11).

The widths of the tree were worked out first, and then measured in Freelens
2.2.0, on 2026-12-26, on the trees of the 39 states of the fixtures, those of
`health-check-states` and of `bootstrap-content` once they had landed, every
node expanded, in windows 1280 and 1024 px wide, and, for the three states about
whose objects the measure wrote Warnings, 1016 px too. Beside the scrollbar of a
long tree a row has 973 px for its eight columns at 1280 px, 717 at 1024 and 709
at 1016, 32 more than was worked out, and with the first widths:

- at 1024 px the word "Warning" was cut by the ellipsis of its age, against P10,
  and so were "Not found" and the N/A of Replicas, which most rows read;
- there too, the counts after "Unhealthy" and "stale" started at 128.7 of 134.5
  px, which left no room for their ellipsis, 9.4 px: it took the place of the
  word "stale";
- at 1280 px "Warning, 4m25s", an age of less than ten minutes, was cut.

The widths that the tree has now hold them all: 8.5em and a smallest width of
5.65em for Events, a smallest width of 11.05em for Condition, and one of 2.95em
for Replicas and for Version, which had 3em before the column came. The bases
add up to 952 px, the smallest widths to 708.4, and nothing scrolls sideways
from 1016 px up. The name gives the rest: at 1024 px it has 135 px, where the
widths before the column left it 171. The indentation takes 16 px of them for
each level, so a row at the fourth level under the Cluster, such as the Machine
of a worker, shows there two letters of its kind, and its DevMachine, at the
fifth, one; both are whole in their tooltip and in their details.

Amended on 2026-12-28, after the approval of milestone 2, under the delegation
and not by the maintainer: in a table narrower than what a window 1100 px wide
gives it, 825 px, the column Events is not drawn, its head and its cells
together, by a container query on the element of the tree. At 1024 px it took 79
px of the row to say "None" on nearly every row, while the name showed two
letters at the fourth level and the version was cut to "v1...". Its room makes
the version whole, with the minimum of the lists, 4.75em, at every width, and
gives the name 205 px, 194 beside a scrollbar, in the place of 135. The events
of a node are in the section Events of its details, and the notices of the
events stay over the tree (P12); the counts below a row, and the word that the
search for "Warning" matches, are not in sight there, and the search still finds
the rows. Nothing sorts by the column, since the tree has no sort (SPEC-0005,
"Not the list layout"). The smallest widths of the eight columns add up to 733.6
px now, for the 793 px of a row in a window 1100 px wide, and those of the seven
to 654.5 px. Those sums are worked out; the widths of the name and of the
version are measured in Freelens 2.2.0, on the trees of three Clusters, where
nothing scrolls sideways at 1280, 1120, 1080 and 1024 px: the column Events has
79 px in a window 1120 px wide and is not drawn in one of 1080.

Changed on 2026-12-30 under the delegation, seen in the app: Replicas has a
basis of 5em, 70 px, in the place of 3.5em, so that its title is whole from a
window 1280 px wide up. It was cut there, in 50 px, and in the window that
Freelens opens, 1440 px wide, in 56. The bases of the eight columns add up to
973 px now, what a row has at 1280 px, and the smallest widths are as they were.
In a wider window Replicas, the Version, the Events and the Age grow half as
much as they did, so that at 1440 px the name and the Status are as wide as they
were, and "Scaling down 14m" is whole.

The second pull request takes `eventsStoreOf` as the first left it. It does not
use `isAbout`, which compares an event with one object: the warnings of the tree
are grouped by `uid` once for all its nodes.

What the third pull request finds open: the check of "Safety" of the session of
the tree, `writesOfTheFrame`, does not look at the requests to the core group,
where the Events are, and the third, whose session writes Events, decides
whether it does; and no session reads yet that a tree asks for its events with
one list and one watch and with the selector.

Decided while implementing the third pull request, on 2026-12-26, under the
delegation for M2, and not by the maintainer:

| Rule                    | Decision                                                                                                                                                                                                                                              | Why, in one line                                                                                                                                                |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tests, 1                | The session makes the objects of `healthy` in `freelens-capi-events` with `movedTo` of `large-cluster.ts`, the function that moves the set of the large Cluster, and finds the object of each row of the table by its structure and never by its name | One function moves a set to a namespace, and the names of a set change when it is captured again                                                                |
| Tests, 1                | The KubeadmConfigs are not compared with the details of the host                                                                                                                                                                                      | Only the tree shows a KubeadmConfig, never the details of the host (decided by the maintainer on 2026-12-08)                                                    |
| Tests, 1                | The rows that the session expects are written by hand, and a unit test compares them with `eventRowsOf` on the same events                                                                                                                            | An expectation computed with the code under test proves nothing; the unit test finds one written wrong before a run in CI                                       |
| Tests, 1                | The cell Last seen is checked by its form, as an age, and its instant by the tooltip of one row                                                                                                                                                       | The age moves between two reads                                                                                                                                 |
| Tests, 1                | The rows are compared with those of the host by their place, but for the time last seen, for the type and for the message not shown                                                                                                                   | The host keeps the order of the API server, by name, for two events of one second, as P4 does; two reads of an age can differ                                   |
| Tests, 2                | The cells of the tree are written by hand for the start, for the Warning added and for the one deleted, and a unit test compares them with `tree-events.ts`                                                                                           | As for the rows of the details                                                                                                                                  |
| Tests, 3                | A list that failed with no answer counts for none, one that failed once its answer had come counts; the pages of a list count once                                                                                                                    | The first gave its view nothing, and Chromium tells some lists of a view that goes as failed, answered as they were (below)                                     |
| Tests, 3                | The requests are counted in windows that hold no details of the host                                                                                                                                                                                  | The host sends the same selector for the same object (E2), and an address does not tell who sent it                                                             |
| Tests, 3                | A watch counts also when it was aborted                                                                                                                                                                                                               | A watch ends with its view, by an abort                                                                                                                         |
| Tests, 4                | The restricted case is one, in two parts, number 30; the numbers 20 to 24 are those of the MachinePools (SPEC-0010), and 25 to 29 those of the ClusterClasses (SPEC-0012)                                                                             | The three pull requests are written at the same time, and a number names one case                                                                               |
| Tests, 4                | No event is written in the namespace of `healthy`, so Not followed is seen there with the words of Empty; its rows under Not followed are proved by the unit cases of the section                                                                     | The other sessions read that namespace and expect None in every cell of an object                                                                               |
| Tests, 4                | `list` without `watch` is a field of an access, `unwatched`, with a role of its own for that namespace, and the session asks the cluster about the watch too before it reads                                                                          | A role shared with another namespace would take the watch away there; a review tells a refusal that is not in place yet                                         |
| Tests, 4                | An expected refusal of a watch names its field selector, and takes no list; an expected refusal of a list takes no watch, as before                                                                                                                   | A watch that a session does not expect stays an error                                                                                                           |
| Tests, 4                | That a refused watch is not asked again is read six seconds after it was sent                                                                                                                                                                         | The host tries a watch that failed once again within about four seconds (`create-watch-reconnect.ts`), so a count read sooner proves nothing                    |
| Tests, 4                | The frame is not loaded again between the two parts of the case                                                                                                                                                                                       | The extension reads the events through an API of its own, so the host keeps no version from which it would start a watch of them                                |
| Tests, 5                | The measure has no limit on a time. What is checked is the count of the objects below, the two pages, and that the first rows are drawn before the list ends, not before it is asked (P8)                                                             | A time of a shared runner is no rule. The tree asks for the list as its first loads end, a moment before React draws the rows, so a list asked first is no wait |
| Tests, 5                | The size of the list is logged when the browser gives it, and is no check; the planted run leaves the last worker with no warning                                                                                                                     | The timing of a request may not say the size                                                                                                                    |
| Safety                  | `writesOfTheFrame`, the check of the session of the tree, counts the writes of Events of the core group too, beside those of the groups of the tree; what the first draw waits for does not change                                                    | The tree reads Events since the second pull request, and the session writes them; the first rows never wait for them (P8)                                       |
| Safety                  | The session of the events counts the writes to any group                                                                                                                                                                                              | It writes Events itself, through the scripts, so a write of the frame to the core group must not pass for one of its own                                        |
| Safety                  | The session does not undo its writes one by one, the planted label of the worker included                                                                                                                                                             | All are in its namespace, which its end deletes                                                                                                                 |
| Tests                   | The catalog of the pass of SPEC-0007 does not change. On the cluster of the definitions the walk sees the words of Empty and None; rows with Warnings are in the screenshots of the session of the events                                             | The first two pull requests gave the walk the section, the first line and the column, and no controller writes an event there                                   |
| Tests                   | The session has a step of its own in the full scope, after the restricted session, with a limit of 600 seconds, from an estimate                                                                                                                      | It reads no mark that holds for a time only, so it needs no apply; the first run in CI measures it                                                              |
| Tests, the real project | The event of the replacement is read in a case of its own after that of the deletion, which leaves it the name of the replacement                                                                                                                     | A failure says which of the two did not hold, and nothing more is deleted                                                                                       |
| Tests, the real project | The planted run of that case looks for a Machine that nothing created, and not for the deleted one                                                                                                                                                    | The cluster may still keep the event of the creation of the deleted Machine                                                                                     |

Decided with the review of the third pull request, on 2026-12-26, under the
delegation for M2, and not by the maintainer:

| Rule     | Decision                                                                                                                                                                                          | Why, in one line                                                                                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tests    | A second former object, a KubeadmConfig of the name of the one with no event and another `uid`, with a Warning: 40 Events                                                                         | The worker has a Warning of its own, so the cell of the tree says Warning whether or not the tree takes the Event of the former Machine for one of its own (P3, P9) |
| Tests, 3 | The requests of the drawers of the kinds that have no list are counted over the tree, with those of the tree beside them, told apart by their selectors; no other request for Events may be there | Those details open nowhere else in the extension, and the step asks for each drawer                                                                                 |
| Tests, 4 | "Every other part" of the details of the worker is its sections, its health and its activity, with no refusal of the events in a section but Events; the rest of their text is not compared       | The ages in the text move between two reads                                                                                                                         |
| Tests, 5 | The measure stays in both scopes, at an estimate of half a minute, until its first run; it goes to the full scope if that run takes the short one past its ten minutes                            | The session of the tree, where step 5 puts it, runs in both                                                                                                         |

Decided while joining the second and the third pull request on 2026-12-26, under
the delegation for M2 and not by the maintainer, with the pages that landed
before them, those of the MachineSets (SPEC-0009), of the MachinePools
(SPEC-0010), of the control planes, with the details of their templates
(SPEC-0011), of the ClusterClasses (SPEC-0012), of the IP addresses (SPEC-0015)
and of the providers (SPEC-0016):

- **The objects of the session** are four more than those of the table of "In
  Freelens, on the definitions", one of each other kind whose details have the
  section, with 42 Events in all. Two are of `healthy`, with no event, and of
  kinds about which the project writes none: the ClusterClass and the
  KubeadmControlPlaneTemplate that it names. The other two are a MachinePool,
  with a Warning, `FailedSetNodeRef`, and an IPAddressClaim, with a Warning of a
  source that is not of the project. The set of `healthy` holds neither kind, so
  the session takes the pool of `machine-pool-without-machines` and the claim of
  `no-status`, each alone and with no owner: their Clusters are not there, and
  the tree holds nothing of them (P9).
- **The way to the details.** Each kind has a page now, so a list opens those of
  every object of the session but the KubeadmConfigs, which only the tree shows,
  and the template, which has no list and is no node of the tree (SPEC-0011,
  P13): its details are opened from those of the control plane made from it and
  from those of the class. The page of the providers has no part in the session:
  a provider is a label and no object, and its details have no section Events
  (SPEC-0016, "Notes and deviations").
- **The limits of the workflow.** The session of the events is the eighth step
  of the full scope, with 10 minutes, and the restricted session has one minute
  more: the limits of the steps add up to 156. The job has 188 minutes: those,
  three applies of the fixtures of 319 seconds, the slowest in CI, and 16 for
  its setup and the start of Freelens dev. Two unit cases hold them to one
  constant: one adds up the steps that it names, in their order, and the other
  every step that runs a session, so that a new one without a limit, or that the
  job has no room for, is seen.
- **The step of the restricted session** has a limit of 1260 seconds, and had
  1200: one and a half times the 782 that it took at most in its first three
  runs with cases 25 to 29, the wait of a case that failed left out, and about
  45 for case 30, until a run in CI measures it; on a workstation the case took
  30 and 57 seconds in two runs.

Found by the first runs of the session in Freelens, on a workstation with 16
CPUs on 2026-12-26, before any run in CI, and decided under the delegation for
M2 and not by the maintainer:

- **What the API server takes.** It created the 42 Events of the session, those
  with `eventTime` too, which must have `reportingComponent`,
  `reportingInstance`, `action` and `reason`: that rule is in no pinned source,
  and the objects follow it from general knowledge.
- **A repeated key of the details of the host.** To compare the rows of the
  section with those of the host, the session is the first that opens the
  details of the host of a MachineDeployment and of a KubeadmControlPlane. They
  key their rows by the names of the printer columns of the definition, two of
  which are `Available` at `v1beta2`, and React logs that as an error in
  Freelens dev. The sessions left such an error out on a list of the host alone,
  where React names the key after the place of its column, `.1:$Available`. They
  leave it out in those details too, where the key is the name alone, when the
  definition gives them the name twice at the version of the object (SPEC-0002
  and SPEC-0009, amended). Any other repeated key still counts.
- **A list that was answered and failed.** Of the 166 lists for the Events of
  one run, 22 were answered and then told as failed by Chromium,
  `net::ERR_ABORTED`, as their view went; none failed with no answer. The check
  of the requests left out every list that failed, and so found none for a
  drawer whose one list had ended so. It leaves out those with no answer alone,
  and its words say how each list ended.
- **The end of a drawer in a screenshot.** What a screenshot keeps in view was
  cut by the `main` of the layout, which does not clip the drawer of the details
  over it: the section Events, at the end of a drawer, was refused as not inside
  the window while it showed whole (SPEC-0007, P12, amended).
- **The tooltip of a cell that was not read.** Case 30 expected the answer of
  the cluster alone in it: it starts with the words of the cell, "Not read", as
  the second pull request decided (P10, above).
- **A watch of the host's own.** The frame of the restricted identity opens on
  the overview of the workloads, which lists and watches the Events of the
  namespace `default`. That a refused list starts no watch is therefore checked
  in the namespace of `healthy` alone ("In Freelens", 4).

On that workstation the session took from 54 to 111 seconds in five runs, where
the estimate of its step is five minutes, and the 501 warnings of the large
Cluster have their numbers in TESTING.md, "The large Cluster of the session of
the tree", as "In Freelens", 5, says. What the steps of the session and of the
restricted session take in CI is in TESTING.md, "What the steps take".

Still not checked once this pull request is written, of the list above:

- the section in a narrow window of the app, where a long message wraps: the
  session has one window, of 1280 px;
- E12, which no session can prove;
- the other ways of writing an event in the Cluster API Operator and in the
  control plane provider of SPEC-0028.

The section and the column with Warnings, and the two notices of the section,
were looked at in the dark and in the light theme of Freelens on 2026-12-26, in
the screenshots that the session and case 30 of the restricted session take
under `TEST_SCREENSHOTS_DIR`: nothing is cut but by its ellipsis. No workflow
sets that variable. The screenshots of the pass show the empty section and None
in both themes.

Amended by SPEC-0014, in its second pull request: the drawer of a
ClusterResourceSet has the section, last, and the line of the newest Warning,
through the shell of `src/renderer/details/kind-details-drawer.tsx`, which is
then that of the MachineHealthChecks (SPEC-0013), of the ClusterResourceSets and
of the IPAddressClaims. The objects of the session are five more than those of
the table: the fifth is the ClusterResourceSet of `healthy`, with no event, of a
kind about which the project writes none, read over its list, in the tree and in
the details of the host. The Events stay 42, and the limit of the step stays the
same.

Amended by SPEC-0014, in its third pull request: the view of one
ClusterResourceSet takes `ObjectEvents` itself, last in its drawer, with the
line of the newest Warning first, and its panel has neither (P7). No page takes
the shell of `src/renderer/details/kind-details-drawer.tsx` any more; it stays
for the kinds whose page comes before their whole details.

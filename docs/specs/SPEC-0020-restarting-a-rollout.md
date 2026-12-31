# SPEC-0020: Restarting a rollout

- **Status:** Approved
- **Milestone:** `M3` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.15.1`, commit
  `b56eefae9e83115018d55dcd0e449a9322545f92`, and `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, for what differs
- **Freelens:** 2.2.0, tag `v2.2.0`, commit `29ebe74`
- **Dependencies:** [SPEC-0018](SPEC-0018-ground-rules-and-scaling.md) (G1 to
  G12, its module and its confirmation), [SPEC-0001](SPEC-0001-reconnaissance.md)
  (A11, S10), [SPEC-0003](SPEC-0003-status-model.md),
  [SPEC-0009](SPEC-0009-machine-deployments-and-machine-sets.md),
  [SPEC-0011](SPEC-0011-control-planes.md)
- **Approval:** Approved on 2026-12-28 under the maintainer's delegation for the
  work inside M3 (SPEC-0018), after an independent review applied in full and a
  last one over SPEC-0019 to SPEC-0021 together, with what was measured the same
  day

This feature writes to the cluster. G1 to G12 of SPEC-0018 bind it; here is only
what it adds.

## Goal

Machines sometimes have to be made again with nothing changed in their spec: a
node image rebuilt under the same name, a fault that grows with the age of a
node, certificates to renew early. The user presses one button in the details of
the control plane or of the worker pool, reads how many Machines go and whether
any moment has none, and follows the count of the new ones where the date is.

## Upstream reference

A functional reference only. `clusterctl alpha rollout restart` writes the same
field of the object, by the clock of the machine it runs on, and says nothing of
a topology (`cmd/clusterctl/client/alpha/rollout_restarter.go:32-66`; the same
at `v1.14.4`).

## Scope

Included: restarting the rollout of one MachineDeployment or of one
KubeadmControlPlane, and following it.

Excluded:

- a MachineSet, a MachinePool and a control plane of another provider: they have
  no such field, or need not have it (F1);
- a date chosen by the user, and clearing the date;
- holding a rollout halfway: SPEC-0019; one Machine alone: SPEC-0021.

## The host and the project, as read

Read in the sources at `v1.15.1`; "inference" marks what no line says, and
"measured" what was measured on a real project of that release on 2026-12-28.

- **F1.** `spec.rollout.after`, a date to the second, asks for a rollout "after
  the specified time even if no changes have been made"
  (`api/core/v1beta2/machinedeployment_types.go:312-327`;
  `api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:576-598`). A
  topology has it for its control plane and for each of its MachineDeployments
  (`api/core/v1beta2/cluster_types.go:687-697,1197-1212`). A MachineSet and a
  MachinePool have none; for another control plane it is optional
  (`docs/book/src/developer/providers/contracts/control-plane.md:67`).
- **F2.** Once the date has passed, a MachineSet, or a control plane Machine,
  created before it is old, and is replaced from the spec of now, never updated
  in place (`core/reconcilers/machinedeployment/mdutil/util.go:436-499`;
  `util/collections/machine_filters.go:217-228`;
  `controlplane/kubeadm/pkg/filters.go:87-93`). One created in the same second
  is not old. The date stays, and does nothing more.
- **F3.** So a second restart halfway makes old again what the first one made,
  and nothing refuses it nor warns: 2 replicas took 3 new Machines (measured).
- **F4.** A date ahead starts nothing, and no line asks for a new look at that
  instant: the start can be as late as the periodic one, 10 minutes by default
  (`core/main.go:247`) (inference); it came 75 seconds late, and nothing said
  that it was coming (measured). A clock that is ahead does this.
- **F5.** There is no way back: with the date taken away halfway the old and the
  new Machines are both good, and a MachineDeployment goes on with the
  MachineSet that has more (`mdutil/util.go:436-476`) (inference).
- **F6.** The webhooks fill the strategy of both kinds, so `/spec/rollout`
  exists on every object, and refuse no date
  (`core/webhooks/admission/machinedeployment.go:107-119`;
  `controlplane/kubeadm/webhooks/admission/kubeadmcontrolplane.go:79-81`).
- **F7.** The topology gives a MachineDeployment the date of its own entry
  alone; a control plane that of the topology, or else that of the template of
  its class (`exp/topology/desiredstate/desired_state.go:449-454,942-945`;
  `api/controlplane/kubeadm/v1beta2/kubeadmcontrolplanetemplate_types.go:100-104`).
  It writes as the manager `capi-topology`, forces what it sets, and leaves
  alone a field that it does not set
  (`core/reconcilers/topology/cluster/structuredmerge/serversidepatchhelper.go:31-32,142-161`,
  `serversidepatchhelper_test.go:366-418`). A date on the object therefore stays
  while neither sets one, also after the topology has written the object again
  (measured), and is put back otherwise, after some harm (SPEC-0018, F8).
- **F8.** At `v1.14.4` an entry of the topology that has any `rollout` replaces
  the strategy of the class too; at `v1.15.1` it does not
  (`exp/topology/desiredstate/desired_state.go:922-945` there, `942-964` here).
  Where the entry has a date already, a new date changes no strategy at either.
- **F9.** A control plane replaces one Machine at a time: with `maxSurge` 1, the
  default, it adds one and then deletes one; with 0, which needs 3 replicas, the
  reverse
  (`controlplane/kubeadm/reconcilers/kubeadmcontrolplane/update.go:110-192`;
  `controlplane/kubeadm/webhooks/admission/kubeadmcontrolplane.go:356-376`).
  Each step waits, with no limit, while the control plane waits for an upgrade
  (SPEC-0018, F11), while a Machine is deleting, and until the components and
  etcd are healthy (`preflight.go:62-151`). With one Machine one request to the
  API server of the workload cluster failed, while `Available` of the control
  plane and of the Cluster was `False` for most of 47 seconds (measured with the
  development provider: other machines take their own time).
- **F10.** A MachineDeployment under `RollingUpdate`, by default `maxSurge` 1
  and `maxUnavailable` 0, keeps at least the replicas less `maxUnavailable`
  available (`machinedeployment_rollout_rollingupdate.go:369-470`). Of a
  percentage the surge rounds up and the unavailable down, and when both come to
  0 the unavailable is 1 (`mdutil/util.go:688-715`). So with 1 replica and
  `maxSurge` 0 the only Machine goes first.
- **F11.** Under `OnDelete` the new MachineSet is made and no Machine is touched
  until somebody deletes it (`machinedeployment_rollout_ondelete.go:70-140`).
- **F12.** `RollingOut` of a MachineDeployment is counted from the `UpToDate`
  that the Machine controller writes on the Machines
  (`machinedeployment_status.go:190-222`;
  `core/reconcilers/machine/machine_controller_status.go:676-701`): for one
  second after the request it was still `False` with the generation observed
  (measured). For a control plane both are written together
  (`kubeadmcontrolplane_controller.go:1172-1240`).
- **F13.** On a paused object the date is accepted, and the rollout starts by
  itself when the pause ends (`machinedeployment_sync.go:42-56`;
  `util/paused/paused.go:94-115`) (inference; that none starts before, measured).
- **F14.** A client of `forCluster` hands each answer to the listeners of its
  `onData`, or `onError`, as a `Response` with its headers
  (`freelens:packages/utility-features/json-api/src/json-api.ts:452,466`). The
  cluster of the frame is of the same origin as the frame
  (`freelens:packages/core/src/renderer/k8s/cluster-api-address.injectable.ts:15-25`),
  so its `Date` header can be read (measured by D1 at each run). The answer of a dry
  run of the PATCH has the time of the API server too, as the latest `time` of
  `managedFields` (measured).

## User scenarios

1. **A worker pool.** Given a MachineDeployment with 3 Machines and no date,
   when the user presses "Restart rollout" in its row Rollout after and
   confirms, then one PATCH writes the date on the MachineDeployment, the
   confirmation closes, a notification says it was asked, and the row reads "0
   of 3 Machines created since", then 1, 2 and 3.
2. **The topology sets the date.** Given a topology whose entry has
   `rollout.after`, when the user restarts that pool, then the PATCH is of the
   Cluster, and the MachineDeployment keeps its strategy.
3. **A control plane of one.** Given one control plane Machine, when the user
   opens the confirmation, then it says that a second Machine is added before
   the first is deleted and what the risk is meanwhile, and its button waits for
   the name.
4. **A rollout already on.** Given 3 Machines of which a rollout has replaced 2,
   when the user opens the confirmation, then it says that those 2 are replaced
   again, and lets them confirm.
5. **Paused.** Given a paused Cluster, when the user reaches the button, then it
   is off and says that the pause has to end first.
6. **Somebody else restarted it.** Given an open confirmation, when another
   user's restart writes the date, then the button turns off, the confirmation
   says when that was, and nothing is written over it unseen.
7. **No permission, or a refusal.** Given a user who may only read, or a policy
   of the cluster that refuses the date, then the confirmation says which
   permission is missing, or stays open with the words of the policy, and the
   object keeps its date.

## Requirements

| ID      | Contract                                                                                                                                                                                                                                                                                                                                 | Check          |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| **P1**  | The button "Restart rollout" ends the row Rollout after, in the section Rollout of a MachineDeployment and of a KubeadmControlPlane: the drawer of the page, the panel in the details of the host and the node of the tree. The row is always there: with no date it reads "not set". A KubeadmControlPlaneTemplate gains neither        | U1, D1         |
| **P2**  | What is written, by who sets the date: the table "What is written". It is one PATCH, by G2                                                                                                                                                                                                                                               | U1, U2, D1, D2 |
| **P3**  | The date is the instant of the click by the clock of the API server, truncated to the second, in UTC: "The clock"                                                                                                                                                                                                                        | U2, D1         |
| **P4**  | The button is off, and says why as that of SPEC-0018, P4, does, in the cases of the table "When it is off". When one of them begins while the confirmation is open, its words turn the confirming button off                                                                                                                             | U1, D3         |
| **P5**  | The confirmation says what goes, how many at a time, what is replaced twice, what holds it, and what is not undone: the table "What the confirmation says", each line only while its case holds                                                                                                                                          | U1, D1, D2     |
| **P6**  | The name is typed when F10 allows a moment with no Machine available, and for a control plane whose `spec.replicas` is 1. In every other case one click confirms                                                                                                                                                                         | U1, D2, R3     |
| **P7**  | After it, the row says how far it is: the table "The row". It never says that the rollout is over: it gives the count, beside the activity Rolling out of the status model, which is not computed here                                                                                                                                   | U1, D1, R1     |
| **P8**  | A change of the date to one that this confirmation did not send, while the confirmation is open, or found by the read after a 422, reads "This date changed while you were here: it is now <instant>, so a restart may be on already." and the button "Go on", which takes the new date as the one shown and draws the lines of P5 again | U1, U3, D4     |
| **P9**  | Every refusal is shown as SPEC-0018 says (G7, P10). No dry run is sent (G10): no webhook refuses a date (F6), and what else it refuses the request itself meets, writing nothing                                                                                                                                                         | D4             |
| **P10** | The permission: `patch` on `machinedeployments` of `cluster.x-k8s.io`, on `kubeadmcontrolplanes` of `controlplane.cluster.x-k8s.io`, or on `clusters` of `cluster.x-k8s.io` when the topology sets the date                                                                                                                              | D5             |

## Design

### What is written

`restartOf` takes who sets the date from what the views have read already, the
entry of the topology being found by its name as in SPEC-0018.

| Case                                                                                                                   | What is written                       |
| ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| No topology, or a topology whose entry sets no date                                                                    | The object                            |
| The topology sets the date                                                                                             | The Cluster, in the entry of the part |
| A control plane whose date the class sets: the topology has none, and `capi-topology` is the manager of the field (F7) | Nothing: the button is off            |

```text
PATCH /apis/cluster.x-k8s.io/v1beta2/namespaces/<ns>/machinedeployments/<name>
PATCH /apis/controlplane.cluster.x-k8s.io/v1beta2/namespaces/<ns>/kubeadmcontrolplanes/<name>
content-type: application/json-patch+json

[{"op":"test","path":"/metadata/uid","value":"<uid>"},
 {"op":"test","path":"/spec/rollout/after","value":"<the date shown, or null>"},
 {"op":"replace","path":"/spec/rollout/after","value":"2026-12-28T15:20:31Z"}]
```

With no date the last operation is an `add`. When the topology sets the date,
the same operations go to the Cluster,
`.../cluster.x-k8s.io/v1beta2/namespaces/<ns>/clusters/<cluster>`, with its uid,
at `/spec/topology/controlPlane/rollout/after`, or at
`/spec/topology/workers/machineDeployments/<i>/rollout/after`, there with one
more `test` after that of the uid, of
`/spec/topology/workers/machineDeployments/<i>/name`. The `rollout` is there,
since it holds the date. The date shown is sent as it was read, never parsed and
written again. `ALLOWED_WRITES` gains these four paths, each with its resource.

### The clock

A clock of the user that is ahead would hold the restart (F4), and one that is
behind would spare Machines. `cluster-writes.ts` keeps the difference between
the `Date` header of its last answer (F14) and the clock of the computer: the
question of G6, sent as the confirmation opens, brings the first. It exposes
`serverNow()`, observable: the clock of the computer, corrected by the
difference when there is one. `sendWrite` writes `serverNow()` at the click,
truncated and never rounded: the header has no fraction and arrives late, so the
date is not ahead of that server. "Ahead" and "passed", below, are by
`serverNow()` too.

While there is no difference, the line of the write ends in "by the clock of
this computer, since the cluster gave no time: if that clock is wrong, the
restart can start minutes late, or spare the newest Machines".

### When it is off

The first that holds is said.

| Case                                                                    | Its words                                                                                                                                                                |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The object or its Cluster is being deleted                              | "It is being deleted."                                                                                                                                                   |
| Who sets the date is not known, by the cases of SPEC-0018, P4           | "Its Cluster was not read, so who sets this date is not known.", or "The topology of its Cluster has no entry for it."                                                   |
| The class sets the date                                                 | "The class of its Cluster sets this date, and would put it back. Set controlPlane.rollout.after once in the topology of the Cluster, and it can be restarted from here." |
| The object is paused, by the status model                               | "It is paused, by itself or with its Cluster. End the pause first: a restart asked now would start by itself then."                                                      |
| `spec.paused` of a MachineDeployment                                    | "Its rollouts are paused. Resume them first: a restart asked now would start by itself then."                                                                            |
| The topology sets the date, and the Cluster is paused by its annotation | "The topology of its Cluster is paused. End the pause first: a restart asked now would start by itself then."                                                            |
| The date, of the object or of the topology, is ahead                    | "A rollout is already set to start at <instant>."                                                                                                                        |
| The Machines were read, and there is none, or `spec.replicas` is 0      | "There is no Machine to replace."                                                                                                                                        |

### What the confirmation says

```text
 Restart the rollout of MachineDeployment md-md-0-x7k2p
 Namespace   default
 Cluster     md
 Written in  management

 What is written
   PATCH MachineDeployment default/md-md-0-x7k2p
   spec.rollout.after: not set -> now
 What happens then
   All 3 Machines are replaced by new ones made from its spec of now. An old one
   goes only when a new one is available, with 1 more Machine at most meanwhile.
   The Node of each is drained first, with no limit of time.
 What is not undone
   Once begun it cannot be taken back, and what is only on the disks of the old
   Machines is lost.

                                          [ Cancel ]  [ Restart rollout ]
```

n counts the Machines read that are not deleting; not read, "All its Machines"
and no number. One is said in the singular.

| Case                                                                                        | Words                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MachineDeployment, no unavailable allowed                                                   | "All n Machines are replaced by new ones made from its spec of now. An old one goes only when a new one is available, with s more Machines at most meanwhile."                                                                                                                                                             |
| MachineDeployment, u unavailable, fewer than its replicas                                   | "All n Machines are replaced by new ones made from its spec of now. Meanwhile up to u of them can be missing, and there can be up to s more." The last words only with a surge                                                                                                                                             |
| MachineDeployment, u unavailable, as many as its replicas or more                           | "All n Machines can go before a new one is available: for a while there may be no Node of this MachineDeployment, and its workloads have nowhere to run." The name is typed                                                                                                                                                |
| MachineDeployment under `OnDelete`                                                          | "Nothing is replaced by itself: its strategy is OnDelete, so each of the n Machines is replaced when somebody deletes it."                                                                                                                                                                                                 |
| Control plane, `spec.replicas` over 1, `maxSurge` 1                                         | "The n Machines of the control plane are replaced one at a time, while the others are healthy: a new one is added, then an old one is deleted."                                                                                                                                                                            |
| Control plane, `maxSurge` 0                                                                 | "The n Machines of the control plane are replaced one at a time, while the others are healthy: an old one is deleted, then a new one is added. Meanwhile there is one fewer."                                                                                                                                              |
| Control plane, `spec.replicas` 1, also while a rollout gives it 2 Machines                  | "The control plane has one member, and it is replaced: a second Machine is added, then the first is deleted. While there are 2, and with an etcd of its own, the loss of either stops the control plane. Meanwhile the Cluster can show as not available, though its API server should go on answering." The name is typed |
| Any but `OnDelete`                                                                          | The line of the drain of SPEC-0018, "What the confirmation says"                                                                                                                                                                                                                                                           |
| Rolling out, by the model, and k Machines are new already                                   | "A rollout is on, and has made k new Machines: they are replaced again." With none new yet: "A rollout is on, and this restart takes its place."                                                                                                                                                                           |
| Rolling out, and the Machines were not read                                                 | "A rollout is on: the Machines that it has made are replaced again."                                                                                                                                                                                                                                                       |
| The Cluster is Upgrading, the object has not its version yet, and the topology sets no date | "The Cluster is upgrading: at the turn of this <kind> its Machines are replaced again."                                                                                                                                                                                                                                    |
| The topology sets the date, and the Cluster is Upgrading                                    | "The Cluster is upgrading: the topology can hold the date until the turn of this <kind>, and the restart starts by itself then."                                                                                                                                                                                           |
| The same, and that Upgrading is Blocked by a deferred reason                                | "An upgrade of the Cluster is deferred: a <kind> that waits for it gets the date only when somebody lets it go on, and the restart starts by itself then."                                                                                                                                                                 |
| The topology sets the date, and `TopologyReconciled` is False with `ReconcileFailed`        | "The topology of the Cluster is failing, so the date may wait until that is repaired, and the restart starts by itself then: see its condition TopologyReconciled."                                                                                                                                                        |
| The control plane is not Healthy; or what holds new Machines back (SPEC-0018, F11, F12)     | The words of SPEC-0018 for the same case                                                                                                                                                                                                                                                                                   |
| The topology sets the date                                                                  | "The topology of the Cluster sets this date, so it is written there, and the topology gives it to the <kind>."                                                                                                                                                                                                             |
| The topology sets no date                                                                   | "The topology of the Cluster does not set this date, and does not put it back."                                                                                                                                                                                                                                            |
| Another manager wrote the date last (G3)                                                    | "<manager> wrote this date last, and can write it again."                                                                                                                                                                                                                                                                  |
| What is not undone, `OnDelete`                                                              | "The old Machines count as out of date from now on, and there is no way back from here."                                                                                                                                                                                                                                   |
| What is not undone, the others                                                              | "Once begun it cannot be taken back, and what is only on the disks of the old Machines is lost."                                                                                                                                                                                                                           |

- s and u are the two numbers of the strategy, resolved as F10 says; one that is
  not written is the default of the webhook.
- A Machine is new when it is of the current MachineSet of the
  MachineDeployment, as the table of the section Rollout tells it, or when
  `UpToDate` of a control plane Machine is `True`.
- The line of the write says "now" for the new date, whose second is that of the
  click, and the old one in the time of the host, as in the row.
- The confirming button reads "Restart rollout". The notification: "Asked to
  replace the n Machines of <kind> <name>. Its details show how far it is.";
  under `OnDelete`, "Asked for a new rollout of MachineDeployment <name>: each
  Machine is replaced when it is deleted."; late: "The cluster has the date: the
  rollout of <kind> <name> starts again."

### The row

| Case                                               | The row Rollout after                                                                                 |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| No date                                            | "not set"                                                                                             |
| Ahead                                              | The instant, as today                                                                                 |
| Passed, and the Machines were read                 | "<instant>, passed: 2 of 3 Machines created since"                                                    |
| Passed, and they load or could not be read         | "<instant>, passed", as today: no count is made of what was not read                                  |
| The topology sets another date than the object has | One line more: "The topology of its Cluster asks for <instant>, which this <kind> does not have yet." |

- "Created since": of a MachineDeployment, the Machines of its MachineSets whose
  creation is not before the date; of a control plane, its Machines whose own
  creation is not. The rule is that of the controllers (F2). Those that are
  deleting do not count. "of 3" is `spec.replicas`, left out when not set.
- The tooltip: "The Machines created before this instant are replaced once it
  has passed.", and under `OnDelete` "Each is replaced only once it is deleted."
- "0 of 3" says that the request arrived, in the second in which the model still
  reads Idle (F12). A Machine that is "created" can still be starting: the
  counters say how many are available.

### The code

| Module                                    | What it gains                                                                                                                                    |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/common/views/restarting.ts`          | `restartOf(object, row, cluster, machines, now)`: offered, off with why; `restartPlanOf(restart)`: an `ActionPlan`; `createdSince(...)`; pure    |
| `src/renderer/details/restart-button.tsx` | The button, that opens an `Action` with no form                                                                                                  |
| `src/common/views/replica-sections.ts`    | `rolloutAfterOf` also gives the count and the date of the topology, for the two sections that draw the row                                       |
| `src/common/views/managed-fields.ts`      | The function of SPEC-0018 for the manager of a field follows a path given by the caller, one of two in a closed list: the replicas and this date |

The keyboard, the focus and the themes are those of SPEC-0018, whose shared
parts gain:

- `FieldPatch.to` can be `SERVER_NOW`, which `sendWrite` turns into a date once,
  before it sends; the read after an outcome compares with that date, and an
  outcome `unknown` carries it;
- the dialog keeps the date of each `unknown`, since a second send makes
  another: a live value, or that of an outcome `changed`, equal to one of them
  is `accepted`, late, and not "Changed";
- the words of the state Changed and of its button (P8), the `changed` that
  SPEC-0019 gives an `ActionPlan`, and those of what the object still has when
  the outcome is not known: "and the date is still the one shown";
- in an action with no form, a `problem` stands in the line over the buttons,
  and the focus starts on Cancel or in the field of the name.

## Tests

### Tried before the code

By hand on the real project, and written here as facts: that the frame reads a
`Date` header in the answer of the review, and that it is of the API server and
of no hop: with the clock of the computer moved 10 minutes from that of the
cluster, it equals, within a second, the time of a dry run (F14), which else
takes its place in "The clock"; and S10 at `v1.14.4`, a MachineDeployment of a
class with a strategy of its own, restarted on the object: its strategy, and the
date after the topology has written it again.

### Unit

| Check | File                                                                | Rules            | Cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----- | ------------------------------------------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1    | `src/common/views/restarting.test.ts`, the tests of the two details | P1, P2, P4 to P8 | Each row of the four tables, with both kinds; the percentages that both round to 0; a creation in the second of the date, and one second before; the entry found by its name when the indexes moved; the order when several cases of "off" hold; a date just written with the computer 10 minutes behind, which reads "0 of 3" and leaves the button on; a control plane of one with 2 Machines; a date last written by `clusterctl`; the button in the three places, and none for a template |
| U2    | `src/renderer/writes/cluster-writes.test.ts`, `read-only.test.ts`   | P2, P3, G8       | The four requests whole, with a date there and not there; the date with a clock of the computer 10 minutes ahead and 10 behind, and at x.999 seconds; a review refused, whose header counts; no `Date` header; one date for one send and its read after; `unknown` with its date; the list with its four lines                                                                                                                                                                                |
| U3    | `src/renderer/writes/action-dialog.test.tsx`                        | P8               | No form: the focus, a `problem` in the state line; a live date that changes, its words, "Go on"; after "Not known", the live value of the date sent; "Not known", a second send, and a read that finds the first date: accepted, late                                                                                                                                                                                                                                                         |

### In Freelens, on the definitions

Steps of the session `actions` of SPEC-0018, on its objects, with its evidence:
the requests of the frame that are no GET, and the object read back.

| Check | Rules            | Scenario and evidence                                                                                                                                                                                                                                                                                                                                                     |
| ----- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1    | P1 to P3, P5, P7 | Scenario 1 from the page, and from the node of the tree by the keyboard: one PATCH, its date, with the `Date` of the frame moved 10 minutes ahead by the session, within 5 seconds of the `time` that `managedFields` gives that write; every other field of the spec as it was, one notification, "0 of 3 Machines created since", which stays, since no controller runs |
| D2    | P2, P5, P6       | A date set in the topology with `kubectl`, then scenario 2 for the MachineDeployment and for the control plane: the Cluster written, the object not, the line of the topology's date in the row; the name typed for a control plane of one, and for a MachineDeployment with 1 replica and `maxSurge` 0; one wrong letter                                                 |
| D3    | P4               | The words of the button for a paused Cluster, for the MachineDeployment of `rollout-states` whose rollouts are paused, for a date ahead and for 0 replicas; a Cluster paused with `kubectl` while the confirmation is open                                                                                                                                                |
| D4    | P8, P9           | Scenario 6, with the date written by `kubectl` while the confirmation is open, and while its PATCH is held on its way; then "Go on" and the date read back. The refusal of scenario 7, with a policy of the session                                                                                                                                                       |
| D5    | P10              | The missing permission of scenario 7, in the restricted session, with no PATCH sent                                                                                                                                                                                                                                                                                       |

### With the real project

Steps of the session `actions-real` of SPEC-0018, each read back with `kubectl`.

| Check | Rules       | Scenario and evidence                                                                                                                                                                                                                                                                                                                                                                                     |
| ----- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1    | G12, P2, P7 | The MachineDeployment of `freelens-capi-md`, whose topology sets no date: the PATCH on the object; a new MachineSet; the uids of its 2 Machines all new; the count in the row up to 2;      `status.availableReplicas`, followed all the while, never under 2 less u; at the end Rolling out gone, the date still there after a reconcile of the topology that the session causes, the strategy as before |
| R2    | G12, P2, P5 | Its topology given a date with `kubectl`, which starts a rollout; halfway, the restart from the app: the confirmation counts the new Machine, the PATCH is of the Cluster, the date reaches the MachineDeployment, that Machine is replaced too, the strategy is as before (S10). Then the date is taken out of the topology                                                                              |
| R3    | G12, P6, P7 | The control plane of `freelens-capi-md`, of one Machine: the name typed; 2 Machines, then 1 with a new uid; the Cluster `Available` at the end                                                                                                                                                                                                                                                            |

A control plane of three, and one worker with `maxSurge` 0, are tried by hand
once, for the same counts, and written in "Notes and deviations".

## Pull requests

Each with its documents, its words in DESIGN.md, its lines in the README, its
checks seen failing, and the suites that it touches started by hand.

1. **The date on the object**, after the second of SPEC-0018. `restarting.ts`,
   the button, the row and its count, `SERVER_NOW`, the `changed` of an
   `ActionPlan` if SPEC-0019 did not bring it; two lines of `ALLOWED_WRITES`; U1
   to U3, D1, the names of D2, D3 to D5, R1, R3. No button yet where the
   topology sets the date.
2. **The date in the topology**, after the third of SPEC-0018, which finds an
   entry by its name. The other two lines; D2, R2. The roadmap row becomes Done.

## Success criteria

- From open details: two clicks for a worker pool, and the count moves in the
  row that was pressed.
- It fails if a restart starts late and the confirmation had not said so, if one
  changes a strategy, if fewer Machines are left at any moment than the
  confirmation said, or if a view says that a rollout is over before it began.

## Changes to the approved specs

- **SPEC-0009**, P9, **SPEC-0011**, P12, and DESIGN.md: the row Rollout after is
  no longer hidden when unset, holds the button, and counts the Machines created
  since. A percentage is resolved in the confirmation alone. **SPEC-0011**, P4:
  the manager of one more field, the date (G3).
- **SPEC-0001**: the last sentence of A11 and R4.68 hold up to `v1.14.5` and not
  at `v1.15.1` (F8); R4.68 leaves out the template of the class for a control
  plane (F7); S10 is answered by R2 at `v1.15.1`, and at `v1.14.4` by a trial that
  is still to be made ("Notes and deviations", "Not tried yet"). Corrections in its
  "Notes and deviations".
- **SPEC-0018**: the additions of "The code", its list of allowed writes; and in
  G3 `clusterctl` counts as a manager of the project for this date: it writes one
  only when somebody runs it, so it is no rival that writes it again.
- **ROADMAP.md**: the row of SPEC-0020 alone.

## Assumptions and decisions

Decided while drafting:

- The button is in the row that holds the date (G11), not in the toolbar of the
  drawer: there it is in the three places that share the section.
- The object is written while the topology sets no date: A11 asks for the
  topology "when it sets it". The end-to-end test of the project writes the
  topology always (`test/e2e/clusterclass_rollout.go:502-546`).
- A date that the class sets on a control plane is refused, with the way out:
  writing it would need a `rollout` made in the topology, for a rare class.
- A frame that has opened no confirmation yet has only the clock of the
  computer: one that is minutes behind shows the count, and gives the button
  back, that much later.

Answered on 2026-12-28, each as this spec proposed, under the delegation for M3:

1. The name is typed only where no Machine may be left for a while, and for a
   control plane of one. G4 asks it for what takes away "a member of a control
   plane": that is read here as taken away for good, not replaced.
2. A restart over a rollout that is on is warned and not refused: it is the way
   out when the new Machines come up wrong.
3. On what is paused it is refused, where the project would accept it for later.
   On a topology that fails it is warned: a pause is somebody's will, a failure
   is not.

## Notes and deviations

Measured on 2026-12-28, for the first pull request, on the real project at
`v1.15.1`, by hand and not from Freelens, one run of each, so that the seconds are
only an order of size:

- **A second restart over the first** (F3) is accepted with no warning. Sent
  42 seconds after the first, on 2 replicas, it ended 113 seconds later, with 3 new
  Machines made by the two.
- **A date one minute ahead** (F4) gave no condition, counter or event. The rollout
  began 75 seconds after the date; what woke it was not looked for.
- **A control plane of one** (F9): the new Machine was running after 47 seconds,
  the old one was gone after 77, and the new one was Available after 80. One
  request in the whole time failed.
- **`RollingOut`** (F12) of a MachineDeployment was True about 1 second after the
  request, with the generation observed before; of the control plane it was
  True 0.3 seconds after it.
- **`phase`** of a MachineDeployment never said a rollout: it said ScalingDown.
- **On a MachineDeployment with `spec.paused`** (F13) the date is accepted, the
  condition `Paused` stays False, and `RollingOut` turns True with "Blocked because
  spec.paused is set to true"; no MachineSet and no Machine is made. The date taken
  away while it is paused leaves nothing behind. So F5 does not hold there, but the
  button is off. That the rollout starts by itself at the end of the pause stays an
  inference.
- **A date on an object of a topology that sets none** (F7) was still there after
  the topology had written the object twice.

Measured since, by D1, with the clock of the frame ten minutes ahead: the frame
reads the `Date` of the API server (F14), and writes that one. Not measured yet: S10
at `v1.14.4`; a control plane of three; a worker with `maxSurge` 0.

Decided while implementing the first pull request, under the delegation and not by
the maintainer:

- **An object whose topology sets the date has no button**, not one that is off: in
  the first pull request alone, since the second gives it one (below).
  The line of the row on the date that the topology asks is there: it needs no
  write. When the topology begins to set the date while the confirmation is open,
  the button turns off with "The topology of its Cluster sets this date now, and
  would put it back."
- **`SERVER_NOW` is a symbol**, so that no text can be taken for it, and the clock
  is a module of its own, `src/renderer/writes/server-clock.ts`, beside
  `cluster-writes.ts`.
- **The words of "Changed", of its button and of "Not known"** follow the write, a
  `FieldPatch` to `SERVER_NOW`, and not a member `changed` of `ActionPlan`: a member
  could not hold a date that an answer brought before the store did, nor speak in
  the notification after a close.
- **A date in a sentence** is the text of the object, and one component,
  `DatedText`, draws it in the time of the host.
- **With no time of the cluster** the words of "The clock" are a sentence of their
  own, the first of "What happens then", and not the end of the line of the write.
- **Words that this spec does not give**: "Its Cluster is still loading.", "The
  <kind> is not there any more.", "This date changed while you were here: it is not
  set any more." and the sentence on the topology above.
- **Upgrading of the Cluster** is the activity that the status model gives it. The
  control plane of a MachineDeployment is named only where the view has read it: no
  read is added.
- **The rollouts paused of a MachineDeployment** are read from `spec.paused`, as its
  row Rollouts reads them, since the condition `Paused` does not say it.
- **A date that is no instant** is neither ahead nor passed, and leaves the button
  on.
- **What the actions share** is in two modules, `src/common/views/action-facts.ts`,
  the words on a deletion, on a drain and on what a Cluster is doing, which the
  scaling and the pause call too, and `src/renderer/details/action-button.tsx`, the
  button, which the scaling draws too. The button hands the value of now to the open
  confirmation also while it draws nothing, and only while that value is of the
  object that the confirmation was opened for.
- **The title "Who else writes this date"** is the `othersTitle` of the plan
  (SPEC-0018).
- **The row and its count** are `rolloutAfterRowOf` and `createdSince` of
  `restarting.ts`, and not `rolloutAfterOf` of `replica-sections.ts`, which stays for
  the template alone.
- **The status of the Cluster** is that of its node in the tree, else that of its row
  among the Clusters; the status of its control plane is always that of its row.
- **An object that the view shows no more** has the button off with "The <kind> is not
  there any more.", also a KubeadmControlPlane that is still there and that no Cluster
  names any more: a line over its details gives the precise reason.
- **The date that the topology asks** is compared with that of the object as an
  instant: the same instant written with another offset gives no line.
- **A second send on its way** when the first date arrives: the end is told by the
  answer to the second, so that it is told once.
- **A date that is not in the calendar** stays the text that it is in a sentence.
- **`SERVER_NOW` in a dry run** is turned into a date too, though no restart sends
  one: a symbol would leave the JSON without a word.
- **An answer of 500 or above** does not set the clock: the proxy of Freelens gives
  one by itself, with the time of the computer, when it does not reach the cluster
  (`freelens:packages/core/src/main/freelens-proxy/freelens-proxy.ts:431`). The
  difference known before stays, or the words on the clock of the computer.
- **Before the first confirmation** of a frame no answer has given the time, so the
  row and the button are by the clock of the computer. When that is behind, a date
  that another tool has just written reads as ahead, and the button is off, until
  the computer reaches it: it waits, and writes nothing wrong. When it is ahead the
  button is on, and the confirmation gets the time.
- **Under `OnDelete`** nothing is replaced again by itself, so the lines on what goes
  on have words of their own: "A rollout is on, and has made k new Machines: they
  count as out of date too.", "A rollout is on: the Machines that it has made count
  as out of date too." and "The Cluster is upgrading: at the turn of this
  MachineDeployment its Machines count as out of date again."
- **A date that has passed, with n Machines from before it, while the model says no
  rollout**, as in the second after a restart (F12), has a line in the
  confirmation: "This date has passed, and n Machines were created before it: a
  restart may be on already." It says what the row counts, and no activity, which
  is of the model alone. A Machine from before a date that has passed never counts
  among the new ones that a rollout has made (F2).
- **A control plane that asks for more Machines than the one that it has** is said in
  the singular: "The 1 Machine of the control plane is replaced: a new one is added,
  then the old one is deleted.", and the reverse with `maxSurge` 0.
- **The accessible name of the button** is "Restart rollout of <kind> <name>", which
  holds the words that it shows; the title of the confirmation stays.
- **The steps in Freelens** are functions of `integration/__tests__/actions-restart.ts`
  that the sessions of SPEC-0018 call. D5 is one, in case 65 of the restricted
  session, whose access it needs. D1 restarts a MachineDeployment of 2 Machines, not 3.
- **The first count of the row** may be more than 0: the watch brings the new date
  together with the Machines made meanwhile, and a control plane had its first new
  one 2.4 seconds after the request (run 52351959942). The steps hold that the
  count never goes back and ends at all of them.
- **The walk of SPEC-0007** gets no entry for this confirmation: a restart sends no
  other kind of request than the action that it opens already.

For the second pull request, the date in the topology: SPEC-0018 brought the write
of an item of a list, and its third and fourth pull requests are on one branch.
`placeOfItem` of `src/common/views/write-requests.ts` gives the guard on the name of
the entry and the path of the write from the list, the index, the name and the rest
of the pointer, `/rollout/after` for this spec, and `itemOf`, `placeOfPath`,
`indexOfItem` and `atIndex` are what `cluster-writes.ts` uses to hold it to the
closed list and to find the entry again after the write. A line of `ALLOWED_WRITES` has `<n>` in the
place of the index, as
`/spec/topology/workers/machineDeployments/<n>/rollout/after`. The control plane
has no list: its line is `/spec/topology/controlPlane/rollout/after`.

Decided while implementing the second pull request, under the delegation for M3 and
not by the maintainer:

- **The button is there always**, for both kinds: no object that has the row Rollout
  after is left without it, so the state of a restart that meant "no button" is gone.
- **The field in the topology** is given by `fieldOfEntry` and `fieldOfControlPlane` of
  `src/common/views/action-facts.ts`, to the scaling too. The confirmation names it by
  the name of the entry, as `spec.topology.workers.machineDeployments[md-0].rollout.after`,
  so an entry that moved in its list has the same words, and is written at its new
  index.
- **Two dates can be ahead**, that of the topology and that of the object. The one of
  the topology is said first, since it takes the place of the other.
- **The two dates count apart**: the line "This date has passed, and n Machines were
  created before it" is of the date that is written over, that of the topology; what a
  rollout has made is counted from the date that the object has.
- **Under `OnDelete`** the three lines on what holds the topology, its upgrade, a
  deferred one and its failure, end in "and its Machines count as out of date then":
  nothing starts by itself there.
- **A date that changes place** while the confirmation is open stops it, both ways: "The
  topology of its Cluster sets this date now, and would put it back.", or "The topology
  of its Cluster does not set this date any more.", words that this spec does not give.
  The button of the row stays on, and opens a confirmation on the new place, with one
  exception. A control plane keeps the date that its topology gave it until the
  topology takes it off again: a second or two, or as long as something holds the
  topology. Its object alone does not tell that date from one of the class (F7), so
  its button is off meanwhile and names the class, while a confirmation that was open
  on the topology has the words above. A date that changes where it is follows P8.
- **A Cluster that goes** while the confirmation is open is "The Cluster is not there
  any more.", when the topology owns the object, as SPEC-0018 has it for the scaling.
  The button of the row says "Its Cluster was not read, so who sets this date is not
  known." An object that no topology owns goes on being restartable: who sets its date
  is known.
- **A Cluster paused by its annotation** turns the button off only where the topology
  sets the date, since the annotation holds the topology and not a date on the object.
  A Cluster paused by its field pauses the object too, and has the words of that case,
  which come first.
- **The table Parts has no button of a restart**: P1 names three places, and that table
  has no column for a date.
- **`clusterctl` stays named** among who else writes the date, in the topology as on the
  object, as the notes of SPEC-0018 have it.
- **The name typed and the notification** are those of the object, also when the Cluster
  is what is written.
- **The steps in Freelens** of a date that the topology sets are in modules of their own,
  `restart-topology-steps.ts` and `restart-topology-real-steps.ts`, the first in a
  namespace of its own. The permission on the Clusters (P10) is held by a unit case
  alone, since no object of the restricted session has a date in its topology.
- **What those steps leave to the ones on the object**, whose request goes the same
  way: the name typed for a MachineDeployment of 1 replica with `maxSurge` 0 (D2), the
  date that changes while the PATCH is on its way, and the refusal of a policy (D4).
  They add what the topology alone has: an entry that moves in its list, a date taken
  out of it, and the Cluster that goes, deleted by the step with what it owns left, so
  that the MachineDeployment does not go first.
- **R2 begins** by taking out of the topology the date that a run that was killed left,
  and takes out its own at its end, also when a check failed.
- **R2 gives the class a strategy**, `maxSurge` `30%`, which it takes away at its end:
  the class of the demo has none, so the MachineDeployment has the default of the
  webhook, which would come back by itself after a loss, and S10 would look answered
  whatever happened. Of 2 Machines it is a surge of 1, as the default is.
- **The row and its button are drawn again** at the first of the two dates that is
  still ahead, so that the button goes on when that of the topology passes too.

Measured by R2 on 2026-12-30, on the real project at `v1.15.1`, with Freelens
`v2.2.0` on a workstation:

- **The date reaches the object**: the MachineDeployment had the one of the restart
  1.8 seconds after the click, and every Machine was another one 118 seconds after
  it, the one that the first rollout had made among them (F3, F7).
- **The strategy of the class stays** (S10, F8), with a date in the entry and once the
  date is out of it.
- **A date taken out of the topology**, with the rollout over, was gone from the
  MachineDeployment within 0.7 seconds, and no Machine and no MachineSet was made for
  that. What it does halfway stays an inference (F5).

Not tried yet:

- S10 at `v1.14.4`, with a class that has a strategy: the scripts install one version
  of the project, `v1.15.1`, so it takes a cluster made by hand. It rests on the
  sources alone (F8), and SPEC-0001 keeps it open;
- a control plane of three, and a worker with `maxSurge` 0, for the counts of their
  rollouts: no cluster of the scripts has either on the real project. The words and
  the names typed for them are held by unit cases.

The two are left to the checks by hand of the review of milestone 3. The row of the
roadmap says that the two pull requests are there, and not that these were tried.

Corrected on 2026-12-31 with SPEC-0018 ("The live value"), for P4, P5 and P8, by a
decision of the implementation and not of the maintainer: a date that the read after a
422 or after no answer found, and that the view does not have yet, is the one that the
whole confirmation starts from. "Go on" left the lines of P5 as they were, by the date of
the view, and the button on over a date ahead. Now the Machines are counted from that
date, and one that is ahead turns the button off, as P4 has it. In that state alone the
clock is read at each render of the confirmation, and not at the tick of the view.

Corrected on 2026-12-31 with SPEC-0018 and SPEC-0021, under the delegation for
milestone 3 and not by the maintainer, for F9 and "What the confirmation says":

- **What holds new Machines back** was said of a control plane that is Provisioning or
  Upgrading alone. It comes from `newMachineHoldOf` of
  `src/common/views/action-facts.ts` now, with the words of the scaling: also an upgrade
  that the control plane waits for, and two versions that do not go together.
- **A KubeadmControlPlane that waits for its upgrade** has the line of the scaling too,
  before that of its health: each step of its rollout makes the same check.

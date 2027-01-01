# SPEC-0019: Pausing and resuming a Cluster

- **Status:** Approved
- **Milestone:** `M3` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.15.1`, commit
  `b56eefae9e83115018d55dcd0e449a9322545f92`, and `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, for what differs
- **Freelens:** 2.2.0, tag `v2.2.0`, commit `29ebe74`
- **Dependencies:** [SPEC-0018](SPEC-0018-ground-rules-and-scaling.md),
  [SPEC-0001](SPEC-0001-reconnaissance.md) (R4.44, R4.57 to R4.63, A3),
  [SPEC-0003](SPEC-0003-status-model.md) (P19, P33),
  [SPEC-0004](SPEC-0004-clusters.md), [SPEC-0005](SPEC-0005-cluster-tree.md),
  [SPEC-0009](SPEC-0009-machine-deployments-and-machine-sets.md)
- **Approval:** Approved on 2026-12-28 under the maintainer's delegation for the
  work inside M3 (SPEC-0018), after an independent review applied in full and a
  last one over SPEC-0019 to SPEC-0021 together, with what was measured the same
  day

This feature writes to the cluster. The rules G1 to G12 of SPEC-0018 bind it, and
are not repeated.

## Goal

Who has to keep Cluster API from touching a Cluster, during a repair by hand or
a deletion started by mistake, does it in two clicks, and sees which objects say
that they stopped. Who ends the pause knows first what starts with it.

## Upstream reference

A functional reference only: no code, style or text is copied. No command of
`clusterctl` pauses a Cluster but its `move` (F10); `clusterctl alpha rollout
pause` and `resume` write `spec.paused` of a MachineDeployment (R4.63).

## Scope

Included: **Pause** and **Resume** of one Cluster, with the row that says how
many of its objects say that they are paused; **Pause rollouts** and **Resume
rollouts** of one MachineDeployment, in a pull request of their own.

Excluded, and why:

- the annotation `cluster.x-k8s.io/paused` on any object but the Cluster, a
  MachineSet and a control plane included (F11). The views go on saying how such
  an object is paused;
- the annotation as a way to pause a Cluster: its machines would not stop (F2);
- a pause that ends by itself: no field of the project holds an end.

## The project, as read

Read in the sources at `v1.15.1`, the same at `v1.14.4`. "Measured" says what a
real project at `v1.15.1` answered on 2026-12-28, "inference" what no line says.
Paths that begin with the name of a kind are under `core/reconcilers/`, and
`contracts/` is `docs/book/src/developer/providers/contracts/`.

- **F1. The field.** `Cluster.spec.paused` stops the controllers of the Cluster,
  the MachineDeployments, the MachineSets, the Machines, the MachinePools, the
  MachineHealthChecks, the KubeadmControlPlane, the KubeadmConfigs and the
  topology (`util/paused/paused.go:94-115`;
  `topology/cluster/cluster_controller.go:314-317`). Not set means `false`.
- **F2. The annotation on the Cluster**, by its presence, stops the controller
  of the Cluster and its topology (the same lines;
  `util/annotations/helpers.go:43-46`) and, by their contract, the IP address
  providers (`contracts/ipam.md:34-38`). Nothing else: the Machines go on being
  created, repaired and deleted.
- **F3. What does not stop.** A ClusterResourceSet goes on applying to a paused
  Cluster (`clusterresourceset/clusterresourceset_controller.go:147,281-288`).
  The contracts say that a provider SHOULD stop, and do not oblige it
  (`contracts/infra-cluster.md:58,517-519`, and the others alike). The workload
  cluster runs without any of these controllers (inference).
- **F4. What says it.** Each controller of F1 writes the condition `Paused`,
  `True` or `False`, on its object, and then nothing else while it is paused
  (`util/paused/paused.go:45-123`). A provider SHOULD write it too
  (`contracts/infra-cluster.md:519`); that of Kamaji takes it away at the resume
  (`cluster-api-control-plane-provider-kamaji:controllers/kamajicontrolplane_controller.go:132`).
- **F5. A deletion.** The controllers look at the pause before the deletion
  (R4.60). So a DELETE is accepted and nothing follows until the resume: a
  Machine kept its phase `Running` and its `Deleting` `False`, with the deletion
  timestamp alone to tell it (measured), and the Machines of a deleted
  MachineDeployment have no timestamp yet
  (`machinedeployment/machinedeployment_controller.go:189,226`). A pause also
  holds a deletion that has begun, at the step that it had reached (measured by
  R2 on 2026-12-30: a MachineDeployment whose Machine a hook held stayed for a
  minute once the hook was gone, and all of it went at the resume), but not what
  was already asked of the infrastructure (inference). Nothing takes a deletion
  back (inference).
- **F6. When they notice.** The objects of F1 and those of the development
  provider said `Paused` `True` within a second of the pause, and `False` within
  a second of the resume, the MachineHealthChecks after 7 (measured, with no
  MachinePool). Another provider can take longer, or never say it.
- **F7. What waits starts at the resume, together**: deletions, rollouts,
  scaling, and what the topology would write (a deletion and a scale up:
  measured; the others: inference). No object lists it, so no view can say that
  nothing waits. An object tells its deletion timestamp, and a
  `metadata.generation` over the `status.observedGeneration` that the pause
  froze (measured), which a DevCluster and a DevMachine do not have. Two things
  that wait raise no generation: the annotation
  `cluster.x-k8s.io/remediate-machine` of a Machine
  (`machinehealthcheck/machinehealthcheck_targets.go:84`), and a
  `spec.rollout.after` that passes meanwhile
  (`machinedeployment/mdutil/util.go:456,473`;
  `controlplane/kubeadm/pkg/filters.go:89`). Of the Cluster the generation tells
  nothing, since writing `spec.paused` raises it; what its topology will change
  no view knows.
- **F8. A health check counts the time spent paused**, from the instant of a
  condition or from the creation of the Machine
  (`machinehealthcheck/machinehealthcheck_targets.go:205,250-275`).
- **F9. The token** with which a Machine joins lasts 15 minutes by default, and
  the paused controller of its KubeadmConfig does not renew it
  (`bootstrap/kubeadm/reconcilers/kubeadmconfig/kubeadmconfig_controller.go:71-72,217,341-352`).
  A Machine that boots later cannot join (inference).
- **F10. `clusterctl move`** sets the field on the source, creates the objects
  on the target group by group, the Cluster first and paused, its Machines
  later, deletes the source, and only then drops the field on the target
  (`cmd/clusterctl/client/cluster/mover.go:356-419,594-620,1003-1050`). So until
  its last step the target is paused and incomplete, and a Resume there can
  create machines that the source has already (inference). An interrupted move
  leaves the Cluster paused, in one management cluster or in both, and resuming
  both sets two groups of controllers on the same machines (inference; R4.96,
  R4.97). The API server records its manager as `clusterctl` (measured, with
  another command of it). No topology writes the field, on a Cluster or on a
  MachineDeployment (looked for, not found).
- **F11. The annotation on a part.** A MachineDeployment does not read that of
  its MachineSet, and waits for it without a word (inference: no reader in
  `machinedeployment/`). A control plane Machine that is being deleted waits for
  its KubeadmControlPlane
  (`api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:62-66`;
  `controlplane/kubeadm/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:517-521`).
- **F12. `MachineDeployment.spec.paused`** is another thing: the project makes
  no new MachineSet and moves no Machine between two, while the deletion goes on,
  and so does the scaling, but under `OnDelete`
  (`machinedeployment/machinedeployment_controller.go:226,355`;
  `machinedeployment/machinedeployment_sync.go:44-61,114-225`). There a number
  waits for the resume with Machines of more than one MachineSet, and a higher
  one also with those of an older one alone (SPEC-0018, F13). The last step of a
  rollout goes on too. Once no older MachineSet asks for a Machine, the current one
  gets the number whole; and once the current one asks for just the number, with
  all its Machines available, the older ones go, whatever the strategy
  (`machinedeployment/machinedeployment_sync.go:126-150`;
  `machinedeployment/mdutil/util.go:236-256,673-686`). What several ask for is
  brought to the number and `maxSurge` first (SPEC-0018, F13), which can bring the
  current one there, or past it. With one Machine that step is the whole rollout.
  While the current one asks for no Machine yet, as with a `maxSurge` of 0 until the
  first old Machine is gone, an older one gets the number back, and makes another
  Machine of its template, unless a check refuses its version (SPEC-0018, F12), as
  after an upgrade of the control plane: it makes none then, and nothing takes the
  place of one that is going before the resume.
  `Paused` stays `False`; a scale down went on, and a change that asked for a
  rollout made no MachineSet (measured). Repairs go on only in the MachineSet whose
  revision is that of the MachineDeployment
  (`machineset/machineset_controller.go:1813-1832`). So a rollout stopped before
  its last step leaves the Machines of the old one with no repair; and while a
  change waits that has no MachineSet, the revision of the MachineDeployment is empty
  (measured; `machinedeployment/machinedeployment_controller.go:486-487`) and no
  Machine of it is repaired (measured by R3 on 2026-12-30: a minute after its
  mark, `OwnerRemediated` of a Machine was `False`, `CannotBeRemediated`, and it
  went at the resume, with the others). In an upgrade the MachineDeployments
  whose turn comes after can wait too (inference:
  `exp/topology/desiredstate/desired_state.go:1156-1160`).
- **F13. The webhooks.** None has a rule on the pause. That of a Cluster with a
  topology validates it whole at each update, so a pause and a resume are both
  refused while its ClusterClass is not there, or a variable set earlier is not
  valid any more (`core/webhooks/admission/cluster.go:136-141,325-335`). The
  object can come back with the defaults of new variables (`:138`).
- **F14. The proof.** A `test` with null passes on a field that is not set, one
  with `false` does not; with null it fails when the parent is not there either.
  A failed `test`, and a `remove` of what is not there, give the same 422.
  Writing the value of now changes nothing, the manager included (all measured).

## User scenarios

1. **Pause.** Given a Cluster `md` that nothing pauses, when the user presses
   Pause in the toolbar of its details and confirms, then one PATCH sets
   `spec.paused`, a notification says that it was asked, the activity Paused
   appears, and the row "Paused objects" counts those that say it.
2. **Resume.** Given that Cluster, with a MachineDeployment scaled and a Machine
   deleted meanwhile, when the user presses Resume, then the confirmation names
   both; after it the Machine goes and the new ones come.
3. **A pause of `clusterctl`.** Given a Cluster whose field `clusterctl` set,
   when the user opens Resume, then the warning on a move comes first, and the
   button stays off until the name is typed.
4. **A deletion by mistake.** Given a Cluster that is being deleted, when the
   user pauses it, then the confirmation says that the deletion stops and is not
   cancelled; a Resume asks for the name.
5. **No permission.** Given a user who may only read, when they press Pause,
   then the confirmation says what is missing, with its button off.
6. **Changed meanwhile.** Given Resume open on both forms, when somebody takes
   the annotation away, or on the field alone when somebody adds it, then the
   button turns off, and "Show it as it is now" lists what is there now.
7. **Rollouts.** Given a MachineDeployment that is rolling out, before the last
   step (F12), when the user confirms "Pause rollouts", then no other Machine is
   replaced, and scaling still works.

## Requirements

| ID     | Contract                                                                                                                                                                                                                                                                                         | Check                  |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------- |
| **P1** | Pause writes the field, never the annotation. Resume takes away each form that pauses the Cluster, in one PATCH, and leaves no `false` behind: "The requests"                                                                                                                                    | U1, U2, D1, D2, R1, R2 |
| **P2** | Resume is offered while either form is there, and Pause while the field is not `true`: so both under the annotation alone, which leaves the machines running (F2), and one in every other state. Where: "Where the actions are". Nothing is offered while the Cluster is loading or was not read | U3, D1                 |
| **P3** | A Cluster that is being deleted keeps both, against the common case of G11: only the pause holds a deletion (F5)                                                                                                                                                                                 | U3, D3                 |
| **P4** | The confirmation says the words of "What the confirmation says", each line only while its case holds                                                                                                                                                                                             | U2, D1 to D3           |
| **P5** | The name of the Cluster is typed for a Resume when an entry of `managedFields` whose manager is `clusterctl` holds `spec.paused`, or when the Cluster is being deleted. Pause never asks for it: it takes nothing away, and one click ends it                                                    | U2, D3                 |
| **P6** | The row "Paused objects" says how many objects say that they are paused, which do not yet, and which say nothing: "After the write"                                                                                                                                                              | U3, U4, D1, R1         |
| **P7** | Pause rollouts and Resume rollouts write `spec.paused` of the MachineDeployment itself, also under a topology, which does not set it (F10). The word "Pause" alone is never used for them                                                                                                        | U1, U2, D4, R3         |
| **P8** | The permissions: `patch` on `clusters`, and on `machinedeployments`, of `cluster.x-k8s.io`, in the namespace. The README adds the two lines to its table "Write"                                                                                                                                 | D5                     |

## Design

### The requests

Each is one PATCH with `content-type: application/json-patch+json`, sent by
`sendWrite`, of `/apis/cluster.x-k8s.io/v1beta2/namespaces/<namespace>/` and
`clusters/<name>` or `machinedeployments/<name>`. Each begins with
`{"op": "test", "path": "/metadata/uid", "value": "<uid>"}`; then:

| Action                    | The operations after the uid                                                                                                                        |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pause; Pause rollouts     | `test /spec/paused null`, `add /spec/paused true`; when the field is there with `false`, `test false` and `replace`                                 |
| Resume, by the field      | `test /spec/paused true`; `test` null of the annotation, when `metadata.annotations` is there; `remove /spec/paused`                                |
| Resume rollouts           | `test /spec/paused true`, `remove /spec/paused`                                                                                                     |
| Resume, by the annotation | `test /metadata/annotations/cluster.x-k8s.io~1paused "<its value>"`; `test /spec/paused` with null or `false`, as shown; `remove` of the annotation |
| Resume, by both           | The two tests, then the two removals                                                                                                                |

Removed, and not `false`, as `clusterctl move` does: nobody owns the field
afterwards, and a manifest that does not name it leaves it alone. The form that
is not there is tested too, or a Resume could be told as done over one still
paused; with no annotations at all, one added on the way is left to the view,
which shows the pause. No dry run: a refusal writes nothing (G10).

The types of SPEC-0018 gain:

```typescript
// FieldPatch: `to` can be null, the field is taken away; the value of a guard can be null or a boolean.
readonly also?: readonly Pick<FieldPatch, "path" | "label" | "from" | "to">[]; // more changes of the same object
// ActionPlan
readonly basis?: string; // the values of the forms that the plan rests on, as text
readonly changed?: { readonly words: string; readonly button?: string }; // no button: nothing is left to do
```

The dialog keeps the `basis` and the writes first shown. While the plan of now
has another basis, one form more included, the state is "Changed", with the
words and the button of the plan of now, which that button takes.

`ALLOWED_WRITES` gains, of `cluster.x-k8s.io`: `/spec/paused` of `clusters`, and
of `machinedeployments` with pull request 2, to `true` or taken away;
`/metadata/annotations/cluster.x-k8s.io~1paused` of `clusters`, taken away
alone. The module holds these values too: a request that would set the
annotation throws. Every `test` comes before every change. In the read of
SPEC-0018 after a 422 or no answer, a request of two fields has its `to` or its
`from` when both fields do, and is `changed` otherwise, as when the other form
is there now; a `spec.paused` found `false` counts as taken away.

`src/common/views/pause.ts`, pure, says which action is offered, builds the four
plans and the row of P6. `src/renderer/details/pause-button.tsx` has the icon of
the toolbar and the text button, over the same `Action`. The function of
`managed-fields.ts` (G3) takes two paths more, `f:spec`, `f:paused` and
`f:metadata`, `f:annotations`, `f:cluster.x-k8s.io/paused`.

### Where the actions are

- **The toolbar** of the drawer of a Cluster, from its list and at the root of
  its tree: the icon `pause`, "Pause this Cluster", and the icon `play_arrow`,
  "Resume this Cluster", each while P2 offers it, as Edit is in the details of
  the host. The tooltip is the accessible name, and it takes the keyboard
  (`freelens:packages/core/src/renderer/components/drawer/drawer.tsx:44,224`).
- **The line that says how the Cluster is paused**, under the activity Paused of
  the section Status, ends with the text button "Resume", also in the panel in
  the details of the host. That panel has no Pause: its toolbar is of the host.
- **The row "Rollouts"** of the section Rollout of a MachineDeployment, in its
  three places. It is there always now: "not paused", with "Pause rollouts", or
  "paused by spec.paused" and the words of today, with "Resume rollouts", and,
  while a rollout is paused with no current MachineSet, "No unhealthy Machine is
  replaced until the resume." (F12). Under `OnDelete`, while a number can wait for
  the resume, "The rollouts stop, and with Machines of an older template the
  object may not scale until the resume." takes the place of "The rollouts stop,
  and the object still scales." (F12). The button is off, with "It is being
  deleted.", while the MachineDeployment or its Cluster is.

### What the confirmation says

The frame, the states and the refusals are those of SPEC-0018. A field that is
absent or taken away reads "not set" under "What is written", as in
`spec.paused: true -> not set`. The button says what the action is called. All
but Resume Cluster say of a manager that G3 names, under "Who else writes":
"<manager> wrote this field last, and can write it again."

**Pause Cluster md**

| Part       | Case                                                        | Words                                                                                                                                                                                                                                                                |
| ---------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Then       | Always                                                      | "Cluster API stops working on this Cluster: no machine is created, replaced, repaired or deleted, and no upgrade goes on.", "The workload cluster, and what runs on it, keeps running.", "What is asked meanwhile, a deletion too, waits, and starts at the resume." |
| Then       | The Cluster has activities in progress, other than Deleting | "Stopped halfway: <Upgrading, Scaling up>."                                                                                                                                                                                                                          |
| Then       | The annotation alone is there                               | "The Cluster alone is paused: this stops its machines too."                                                                                                                                                                                                          |
| Then       | It is being deleted                                         | "Its deletion stops where it is, and goes on at the resume. What was already asked of the infrastructure goes on. The deletion is not cancelled, and nothing can cancel it."                                                                                         |
| Then       | An object that a provider controls is among those read      | "What a provider runs stops only if the provider honours the pause. The details say which objects do."                                                                                                                                                               |
| Then       | The section Add-ons counts a ClusterResourceSet             | "Its ClusterResourceSets go on applying."                                                                                                                                                                                                                            |
| Then       | It has a topology                                           | "The API server may also fill in defaults of its class that this Cluster does not have yet."                                                                                                                                                                         |
| Not undone | A Machine that reads a KubeadmConfig is Provisioning        | "A Machine that is still starting may never join: its token lasts 15 minutes by default, and nobody renews it."                                                                                                                                                      |

**Resume Cluster md**. What waited is what the status model says of the objects
that the view reads; more than five names of a kind end in "and 3 more". "Field"
is a line of "What happens then" that is said only while the field is there.

| Part       | Case                                                                                                                                     | Words                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| First, P5  | `clusterctl` holds the field                                                                                                             | "clusterctl set this pause, as it does while it moves a Cluster to another management cluster. If a move is running, do not resume here: clusterctl resumes the Cluster by itself at its end. If a move stopped halfway, resume only in the management cluster where the Cluster is to stay, and only when all its Machines are there: 3 are here now. Resumed in both places, or with Machines missing, controllers can create and delete machines that are in use." When the Machines were not read: "its Machines could not be read here." in the place of the number |
| First, P5  | The Cluster is being deleted                                                                                                             | "This Cluster is being deleted: its deletion goes on at once, and takes its machines."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Then       | The field is there                                                                                                                       | "Cluster API works on this Cluster again. What waited starts at once, all together."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Then       | The annotation alone                                                                                                                     | "The topology of the Cluster works again. Its machines were not paused: the annotation does not stop them." Without a topology: "Cluster API works on the Cluster object again. Its machines were not paused." With an IPAddressClaim among those read: "Its claims of IP addresses go on too."                                                                                                                                                                                                                                                                          |
| Field      | Objects of it are being deleted                                                                                                          | "Being deleted: Machine md-1-abc, MachineDeployment md-0, with its 3 Machines.": a MachineDeployment, a MachineSet, a MachinePool and a control plane with the Machines that it owns, which are not named again                                                                                                                                                                                                                                                                                                                                                          |
| Then       | The Cluster has other activities, Blocked by the pause                                                                                   | "Goes on from where it stopped: <Upgrading, Rolling out>."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Field      | `changed` of an object that is not being deleted                                                                                         | "Changed meanwhile: MachineDeployment md-0, KubeadmControlPlane md."; for a kind of `not-known`: "These do not say whether they changed: DevMachine."                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Field      | A Machine has the annotation `remediate-machine`, and is not being deleted                                                               | "Marked for remediation: Machine md-0-abc."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Field      | A `spec.rollout.after` passed since the object is paused                                                                                 | "Its date for a rollout has passed: MachineDeployment md-0."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Field      | A kind of its objects could not be read, or is not read in this place, as the KubeadmConfigs and the infrastructure machines in the list | "Not read here: <kinds>. What waits there is not listed.", and in the list and the panel of the host "The tree reads more."                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Field      | None of the rows on what waits holds                                                                                                     | "Nothing read here says that it waits. Other work can still start."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Then       | It has a topology                                                                                                                        | "The topology may change more: what changed in the Cluster or in its class is not listed here." and the sentence of Pause on the defaults                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Field      | It has a MachineHealthCheck                                                                                                              | "A health check counts the time spent paused: a Machine that was unhealthy for longer than its limit is replaced at once."                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Then       | Objects of it have their own annotation                                                                                                  | "Still paused after this, by their own annotation: Machine md-0-def."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Others     | A manager of the field, or of the annotation, is known                                                                                   | "Set by <manager>.", with "It can set it again." when G3 names it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Not undone | Always                                                                                                                                   | "A new pause stops what has started where it is, and brings nothing back."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

**The rollouts of MachineDeployment md-0**

| Action | Case                                                                                  | Words                                                                                                                                                                                                 |
| ------ | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pause  | Always                                                                                | "A change of its template waits: no Machine is replaced for it. Scaling and deletions go on. Unhealthy Machines are replaced only until such a change waits: from then on none is, until the resume." |
| Pause  | The same, under `OnDelete`                                                            | "Scaling and deletions go on, but with Machines of an older template a new number may wait until the resume.", in the place of "Scaling and deletions go on." (F12)                                   |
| Pause  | Rolling out                                                                           | "The rollout stops halfway, with Machines of two kinds. Those of the old one are not repaired."                                                                                                       |
| Pause  | The same, before its first new Machine (F12)                                          | In its place: "The rollout stops before its first new Machine: one that is going is replaced by another of the older template. Those are not repaired."                                               |
| Pause  | The same, and a check holds back the Machines of that older template (SPEC-0018, F12) | After it, what a scaling says of it, as "With its rollouts paused a new Machine is at v1.36.4, and the control plane is at v1.37.0: new ones can wait until the resume."                              |
| Pause  | The same, at the last step (F12)                                                      | In its place: "The rollout that is on still ends: a pause does not stop its last step, and the older Machines go."                                                                                    |
| Pause  | The same, with an older MachineSet that still asks for a Machine                      | In its place: "The rollout that is on still ends: a pause does not stop its last step, and the older Machines go once all the new ones are available. Until then those are not repaired."             |
| Pause  | Its Cluster is Upgrading                                                              | "The upgrade of the Cluster waits for it."                                                                                                                                                            |
| Resume | Not all its Machines are up to date                                                   | "Its rollout starts at once: 1 of its 3 Machines is up to date."                                                                                                                                      |
| Resume | All are                                                                               | "All its Machines are as its template asks."                                                                                                                                                          |
| Resume | The same, and its date for a rollout passed                                           | "Its date for a rollout has passed: its Machines are replaced once it is resumed.", in the place of that sentence (F7)                                                                                |
| Resume | A number waits, under `OnDelete` (F12)                                                | "It asks for 5 Machines and has 3: the scaling starts at once."                                                                                                                                       |
| Resume | New Machines are asked for, and a check holds them back (SPEC-0018, F12)              | What a scaling says of it, as "The control plane is upgrading: new Machines can wait until it is done."                                                                                               |
| Both   | Its strategy is `OnDelete`                                                            | "Its strategy is OnDelete: a Machine is replaced only when somebody deletes it.", in the place of the two on the rollout that is on and of "Its rollout starts at once"                               |
| Both   | Its Cluster, or its own annotation, pauses it                                         | "The MachineDeployment is paused as a whole too, so nothing rolls out until that pause ends."                                                                                                         |

**Changed**: "The pause changed while you were here." and the button "Show it as
it is now"; when nothing is left to do, "This Cluster is paused already." or
"This Cluster is not paused any more.", or the same of "Its rollouts".

**The notification**: "Asked to pause Cluster md. Its details say which objects
have stopped.", "Asked to resume Cluster md.", "Asked to pause the rollouts of
MachineDeployment md-0.", or "to resume" them. Late: "Cluster md is paused.",
"Cluster md is not paused any more.", "The rollouts of MachineDeployment md-0
are paused.", or "are not paused any more."

### After the write

The activities are those of today: Paused from the request at once, and every
other one Blocked (P19, P33). There is no limit of time.

The row **Paused objects** stands under Activities in the section Status of a
Cluster, while `spec.paused` is true, and after it while an object still says
that it is paused and nothing asks it. It counts the objects of the Cluster that
the view reads and whose controllers are asked to stop (P19): all of them at the
root of the tree, those of the sections in the other two places.

| Case                                      | Words                                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------ |
| All that say anything say it              | "11 of 11 say that they are paused"                                            |
| Some do not yet                           | "9 of 11 say that they are paused. Not yet: Machine md-cp-1, Machine md-cp-2." |
| Some have no condition `Paused`           | They are left out of the count: "2 do not say: <kind> <name>, <kind> <name>."  |
| After the resume                          | "2 of 11 still say that they are paused: Machine md-cp-1, Machine md-cp-2."    |
| In the list, and in the panel of the host | It ends in "The tree counts every object."                                     |
| A kind was not read                       | "Not counted: <kinds>, which could not be read."                               |

An object that its own annotation pauses is counted as paused, and not as still
paused after the resume. Under the annotation of the Cluster alone there is no
row (F2).

### The refusals and the words

Each refusal is shown whole (G7): F13 for a Cluster with a topology, also while
the gate ClusterTopology is off; a MachineDeployment when another field of it is
not valid any more (`core/webhooks/admission/machinedeployment.go:58-59`); both
by a policy of the cluster. The words above go to DESIGN.md, "Actions" and "The
status model in lists and details". The rest is as SPEC-0018 says.

## Tests

### Unit

| Check | File                                                                         | Rules          | Cases                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----- | ---------------------------------------------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1    | `cluster-writes.test.ts`, `write-requests.test.ts`, `action-dialog.test.tsx` | P1, P7         | The body of each row of "The requests", whole; every `test` before every change; a request that sets the annotation throws; the dialog with a basis that loses a form, gains one, has nothing left; the read after a 422 with two fields: both done, both as before, one of the two, `false` for taken away, the other form there now                                                                             |
| U2    | `src/common/views/pause.test.ts`                                             | P1, P4, P5, P7 | Each row of the three tables of words, alone and absent; an annotation with the value `"false"` still offers Resume; `clusterctl` beside another manager of the same field; no `managedFields` at all; a deleted owner with its Machines, named once and not as changed; the two signals that raise no generation; a kind not read, and a place that does not read it, are named; no case says that nothing waits |
| U3    | `pause.test.ts`, the tests of the details and of the drawers                 | P2, P3, P6, P7 | The actions by the state, both under the annotation alone, in each place; the panel of the host without Pause; the row in each case of its table; a deleting Cluster and a deleting MachineDeployment                                                                                                                                                                                                             |
| U4    | `src/common/status/freshness.test.ts`                                        | P6             | What `PauseWord` says for each kind of P19: the condition `True`, `False`, absent; the field, the annotation, both; `changed` with a generation not observed, with no `observedGeneration` on a kind of F1 and on a DevMachine; on the objects of `paused` and `kamaji-paused`                                                                                                                                    |

### In Freelens, on the definitions

Steps of the session `actions`, on `healthy`, `paused`, `deleting` and
`rollout-states`, as SPEC-0018 says.

| Check | Rules          | Scenario and evidence                                                                                                                                                                                                                                                                                                                                        |
| ----- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1    | P1, P2, P4, P6 | Scenario 1 from the list and, by the keyboard alone, from the root of the tree. `kubectl` reads `spec.paused` `true` and the rest of the spec as it was, since no webhook runs there; the toolbar turns to Resume; every object reads "Not yet", since no controller runs; then `kubectl` writes `Paused` `True` in the status of one, and the row counts it |
| D2    | P1, P4         | Resume over both forms, from the text button of the panel of the host: one PATCH, and neither is there after it. Scenario 6 both ways, with the change made while the dialog is open and while its PATCH is held on its way                                                                                                                                  |
| D3    | P3, P4, P5     | Scenario 3, with the field written by `kubectl patch --field-manager=clusterctl`; scenario 4; one wrong letter of the name keeps the button off, read back unchanged                                                                                                                                                                                         |
| D4    | P7             | Pause rollouts of a MachineDeployment under a topology, and Resume rollouts of the paused one of `rollout-states`: the object changes, the Cluster does not                                                                                                                                                                                                  |
| D5    | P8             | Scenario 5 in the restricted session, for the Cluster and for a MachineDeployment; a policy of the session refuses the pause, and its sentence stays in the dialog, with nothing written                                                                                                                                                                     |

### With the real project

Steps of the session `actions-real`, read back with `kubectl` until each holds.
They end with nothing paused, also after a failure.

| Check | Rules      | Scenario and evidence                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1    | P1, P4, P6 | Scenarios 1 and 2 on `freelens-capi-md`: `Paused` turns `True` on every kind of F1 and on the objects of the development provider, and the row counts them all; a MachineDeployment outside the topology is scaled from 1 to 2 and makes no Machine for a minute; one of its Machines is deleted, keeps its infrastructure, and is still there. Resume names both; then the Machine goes, and 2 run                                                  |
| R2    | P1 to P3   | The annotation alone: the topology stops, a Machine that is deleted goes all the same. Pause beside it, then one Resume: `Paused` is `False`, and the Cluster has neither. For F5, a MachineDeployment made for this, with one Machine, is deleted while a hook, an annotation `pre-drain.delete.hook.machine.cluster.x-k8s.io/<name>`, holds that Machine; Pause, the hook is taken away, and nothing goes for a minute; Resume, and all of it goes |
| R3    | P7         | On that MachineDeployment: Pause rollouts, a change of its template makes no MachineSet and `RollingOut` is `True`, a scale from 1 to 2 makes a Machine; a Machine marked with `remediate-machine`, under a MachineHealthCheck of the session, is there a minute later with `OwnerRemediated` `False` (F12); Resume rollouts replaces them all                                                                                                       |

Not tried there: a resume in the middle of a `clusterctl move`, which needs two
management clusters, and a class that is gone.

## Pull requests

Each can be merged alone, with its documents and its checks seen failing, after
the second of SPEC-0018, which brings the function of `managed-fields.ts`, the
two sessions and their MachineDeployment outside the topology.

1. **The pause of a Cluster**: the types above and the state "Changed" by
   `basis`, the `toolbar` of the drawers (G11) if no spec brought it yet,
   `PauseWord` in the model, the row "Paused objects", Pause and Resume; U1 to
   U4, D1 to D3, D5, R1, R2.
2. **The rollouts of a MachineDeployment**: the row Rollouts, its two actions;
   the cases of U1 to U3 for them, D4, D5, R3. The roadmap row becomes Done.

## Success criteria

From open details to a paused Cluster: two clicks, one write. It fails if an
object is said to be paused that does not say it, if a Resume over a pause of
`clusterctl` needs no name, or if a confirmation says that nothing waits.

## Changes to the approved specs

- **SPEC-0003**, P19 and "What it takes and returns": the model returns, beside
  the pause, a `PauseWord`: `asked`, by the Cluster, the object, both or none;
  `said`, `paused`, `not-paused`, or `nothing` with no condition `Paused`; and
  `changed`, `yes`, `no` or `not-known`: `yes` for a `metadata.generation` over
  the generation observed, or for none observed on a kind of F1; `not-known` for
  none observed on another; always `no` for a Cluster (F7). No mark, health or
  tone changes.
- **SPEC-0004**, "The details": the button at the line of the pause, the row
  "Paused objects", the toolbar. **SPEC-0005**: the toolbar, at the root alone.
- **SPEC-0009**, P9: the row "Rollouts" is always there. Its "Excluded": the
  rollouts are here, and the annotation is not offered.
- **SPEC-0011**, P4: the closed list of paths of `managedFields` (G3).
- **SPEC-0018**: the types of "The requests", the values that `ALLOWED_WRITES`
  holds, `basis` in the state "Changed".
- **SPEC-0001**, a note at R4.58 and R4.60: at `v1.15.1` the topology
  controllers of the two kinds are merged into their main ones, with the same
  reach (`machinedeployment/machinedeployment_controller.go:230-236`).
- **ROADMAP.md**: the row of SPEC-0019 names the rollouts too.

## Assumptions and decisions

Decided while drafting:

- Two icons under the annotation alone, a rare state: with Resume alone, who has
  to stop the machines would first start the topology.
- The manager `clusterctl` is looked for in every entry that holds the field,
  not in the last alone: writing the value of now leaves its manager (F14).
- The other deletions that a Resume sets going are named with no typed name:
  they were confirmed when they were asked.

Answered on 2026-12-28, each as this spec proposed, under the delegation for M3:

1. The rollouts of a MachineDeployment come in, which the roadmap does not name.
2. A Resume over a pause of `clusterctl` is warned and confirmed by name, not
   refused: an interrupted move leaves this state behind, and nothing in the
   cluster tells it from a move that is running.
3. A MachineSet and a control plane are never paused by the extension.

## Notes and deviations

Measured on 2026-12-28, for the first pull request, on the real project at
`v1.15.1`, by hand and not from Freelens:

- **A class that is not there** (F13): a PATCH of its Cluster, of a label and of
  `spec.paused` alike, each sent as a dry run, is a 422 after 4 seconds, whose
  cause is on `spec.topology.classRef`, with the reason `InternalError` and
  "Internal error: ClusterClass <namespace>/<name> not found". So such a Cluster
  can be neither paused nor resumed, and the message does not speak of the
  pause.
- **A deletion that waited** (F5) starts by itself at the resume. A Machine that
  was deleted while its Cluster was paused was `Deleting` about a second after
  the resume, and gone after about 4. A Cluster that was paused and then deleted
  kept its phase `Provisioned` and all its Machines, none of them with a
  deletion timestamp.
- **What is refreshed while paused** (F7): the condition `Paused` alone had a
  newer `observedGeneration`, and `status.observedGeneration` stayed behind
  `metadata.generation`. So the first never tells that a change was carried out.
- **A field that is not set** (F14) is tested with null: a `test` with `false`
  fails on it, with the words of every failed `test`.

Decided while implementing the first pull request, under the delegation for
milestone 3 and not by the maintainer:

- **What the list and the panel count** ("After the write"): every object that
  they read of the Cluster, each Machine and each MachineSet included, and not
  only the parts that their sections show. The row and the confirmation so speak
  of the same objects.
- **The two warnings "First"** of a Resume are the first lines of "What happens
  then": the confirmation has no part of its own for them.
- **The title "Who else writes"** is the `othersTitle` of the plan (SPEC-0018),
  since a pause is no number.
- **An answer that found another form** than the one sent, before the store of
  the view has it: "Changed" with no button, until the store follows and the
  plan of now can be shown.
- **A plan with nothing left to do** keeps writes that would change nothing,
  which cannot be sent. By them the confirmation knows that a write with no
  answer arrived, and says it as accepted, late, and not as "Changed".
- **What the tree counts** ("After the write"): the row and the confirmation
  leave out, beside the class, the templates, the ClusterResourceSets with their
  bindings and the IPAddresses, and do not name them under "Not counted" or "Not
  read here": no controller of theirs waits for the pause of a Cluster.
- **While a kind is loading** the row "Paused objects" shows that it loads, but
  after a resume, when there may be nothing to say, it waits without a word; and
  the confirmation names that kind under "Not read here".
- **"Nothing read here says that it waits"** is left out also when the Cluster
  itself is being deleted, since its deletion waits. A MachineSet that goes with
  its MachineDeployment is not named under "Changed meanwhile".
- **"Not read here"** always names, in the list and in the panel, the bootstrap
  configs, the infrastructure machines and the IPAddressClaims, which only the
  tree reads.
- **A `spec.paused` that is there with `false`** is part of the proof of a
  Resume by the annotation, as it is, and counts as taken away in the read after
  a write.
- **With its class missing** a Cluster is offered both actions all the same: the
  view does not foresee the refusal, and shows it whole.
- **The focus** goes to the icon that takes the place of the one that had it.
  Each icon is a button of the extension around the icon of the host,
  `ToolbarIcon`: with the interactive icon of the host alone the other icon was
  drawn and the focus did not go to it, in Freelens, though the unit cases saw
  it go. When the text button "Resume" goes with the pause that it ended, no other
  control takes its focus: the next Tab goes on from where the button stood, as
  the walk of SPEC-0007 (F5) relies on, and the focus on the icon "Pause this
  Cluster" would put the opposite action under the next Enter.
- **The generation observed of a provider** (F7): a DevCluster, a DevMachine and
  a KamajiControlPlane have no `status.observedGeneration`, but their condition
  `Ready` or `Available` has one, which SPEC-0003 reads for their freshness.
  `changed` reads it too, so that on the fixtures they say `no`, and `not-known`
  is of an object with neither, or whose generation cannot be read. So the
  DevMachine of the example in "What the confirmation says" is such an object only
  before its controller has written its status.
- **What goes with an owner that is being deleted**: a MachineSet that is being
  deleted with its MachineDeployment is named with no number, so that a Machine
  is counted once. A Machine that goes with its owner is named all the same under
  "Still paused after this" when it has its own annotation.
- **"Goes on from where it stopped"** is a line of the field, against its row in
  "What the confirmation says": under the annotation alone the rollouts and the
  scaling of the parts never stopped (F2), and the line before it says that the
  machines were not paused. A Pause over the annotation alone does not say
  "Stopped halfway" either, though what the machines do stops then: for the model
  each activity of a paused Cluster is Blocked, those of the Cluster come from its
  own conditions, which stopped with the annotation, and this line does not read
  them from the parts. Its line "this stops its machines too" stands for it.
- **"Leaves no `false` behind"** (P1) is true of what is written. A Resume by the
  annotation leaves a `spec.paused` that was there with `false` as it was: it
  pauses nothing.
- **The words of the line that says how the Cluster is paused** (SPEC-0004, "The
  details") follow F2 and F3 now: the field reaches every object "whose controller
  honours it", and the annotation "the Cluster, its topology and its claims of IP
  addresses, not its machines".
- **The class after a move that stopped halfway** (F10): `clusterctl move` pauses
  the ClusterClasses of the source too, by the annotation, after their Clusters
  (`cmd/clusterctl/client/cluster/mover.go:356-365`; SPEC-0001, R4.96). A Resume of
  the Cluster leaves its class paused, and once that class changes the topology
  stops (`core/reconcilers/topology/cluster/cluster_controller.go:353`). The
  confirmation does not say it: the class is of other Clusters too, and the list
  may not read it. Its own details, and its node in the tree, say that it is
  paused.
- **The count of "Paused objects"** ends with a full stop also when all say it,
  as the other lines of the row do.
- **"Its date for a rollout has passed"** is said of a MachineDeployment and of a
  KubeadmControlPlane alone.
- **The name of a kind that was not read** is its plural, "MachinePools", when
  the whole kind was not, and the kind, "KubeadmControlPlane", for the one object
  that a reference names.
- **A Cluster that went, or was not read**, while the confirmation is open: its
  own words are said, and not "Changed", over the plan shown before. A Cluster
  made again with the same name counts as gone, by its uid.
- **Nothing left as the confirmation opens**, when the store moved between the
  drawing of the icon and the click: the button is off, with the words of
  "Changed" for nothing left, "This Cluster is paused already." or "This Cluster
  is not paused any more."
- **The confirmation has no row "Cluster"**: the object is the Cluster, which the
  title names.
- **The order of the tests** of a Resume by the field: that of the annotation, a
  guard, comes before that of the field. Every one still comes before the change.
- **The steps of the sessions**: R1 acts from the root of the tree, where every
  kind is counted, and R2 from the list; R2 reads that the topology stopped from
  the condition `TopologyReconciled`, `False` with the reason `Paused`; in D2 the
  Cluster has another annotation when one is added while the PATCH is on its way,
  since with none that case is left to the view ("The requests"); and the policy
  of D5 names one Cluster alone, so that it cannot refuse the end of the steps.
- **The property of the toolbar** is on the drawer of every kind (G11 of
  SPEC-0018), and only those of a Cluster fill it: that of the list, and that of
  the tree at its root.
- **The walk of SPEC-0007** has no entry of its own for this confirmation, which
  is the one of the scaling with other lines. The button "Resume" is among the
  stops of Tab that it expects in the details of a Cluster.
- **An annotation** is a `FieldPatch` here and an `AnnotationPatch` in SPEC-0021.
  Both stay: the pause is taken away alone and tests a second field, while a
  mark is set too, on an object that may have no annotations (SPEC-0018, "Notes
  and deviations"). Decided while implementing the requests, under the
  delegation for milestone 3 and not by the maintainer.

Decided while implementing the second pull request, under the delegation for
milestone 3 and not by the maintainer:

- **The module** of the rollouts is `src/common/views/rollout-pause.ts`, and not
  `pause.ts`, which is of the Cluster: the two share the type of the plan and the
  words of the states of the confirmation, and no function.
  So the cases of U2 and U3 for them are in `rollout-pause.test.ts` and in
  `rollouts-item.test.tsx`.
- **How many are up to date** is read from the counters of the status,
  `upToDateReplicas` of `replicas`, those of the section Replicas beside the row,
  and not from the Machines, which a view may not read. That a date for a rollout
  has passed over them is the one thing that the counters do not tell in time (the
  last of these notes).
- **When that is not known** the table of the words has a sentence more: "Its
  rollout starts at once if a change of its template waits: how many of its
  Machines are up to date is not known here." It is said when a counter is not
  written, when the status is older than the spec, when a date for a rollout has
  passed and the Machines were not read, and when the counters are equal
  while the model says that a change waits, by Rollout paused or, under
  `OnDelete`, by its note that Machines differ from the spec: `RollingOut` and the
  counters do not agree for about a second after a change (measured on a real
  project). From the generation observed, at 0.08 seconds, to `RollingOut`, at
  1.07, the counters are still those of before: there the revision of the
  MachineDeployment tells. While its rollouts are paused the controller empties it
  for a change that has no MachineSet, and writes it before the generation that it
  observed (measured that it is emptied; the order is an inference from
  `machinedeployment/machinedeployment_controller.go:213-227,486-487` and
  `util/patch/patch.go:167-183`). So an empty revision, or none, counts as a change
  that waits. A change back to the template of a MachineSet that is still there has
  a revision at once, and is not told by it.
- **"The upgrade of the Cluster waits for it."** is said of a MachineDeployment of
  the topology alone, by its label `topology.cluster.x-k8s.io/owned`: the upgrade
  of a Cluster goes over those, and waits for no other
  (`exp/topology/desiredstate/desired_state.go:205-210,1156-1160`). And only while
  it is not done with the upgrade: its version is not that of the topology, or its
  status does not report all its Machines at it, since the project waits for a
  Machine of another version and for nothing else
  (`internal/topology/check/upgrade.go:34-66`; `desired_state.go:1133-1137`). With
  no count of the Machines the line is said. One at the version of the topology
  whose rollout still ends (F12) keeps it waiting for nothing that the pause stops,
  and has no such line.
- **Paused as a whole too**: nothing of the MachineDeployment is reconciled then,
  its scaling and its deletion included (F1, F5), so the row "Always" of the table
  is two lines. "A change of its template waits: no Machine is replaced for it." is
  always said, and what goes on only while nothing pauses it as a whole. Its own
  line reads "The MachineDeployment is paused as a whole too: until that pause ends
  it neither rolls out nor scales, and its deletion waits."; of the repairs it says
  nothing, since under the annotation of the MachineDeployment alone its MachineSets
  go on. That line is said in the place of the two on the rollout that is on and of
  "Its rollout starts at once", as that of `OnDelete` is, and of the sentence for a
  number that is not known, none of which would be true then. "All its Machines are
  as its template asks." is still said when it holds. For the same reason the row
  Rollouts, and the activity Rollout paused of the section Status, do not say then
  that the object still scales.
- **What goes on** reads "Scaling and deletions go on. Unhealthy Machines are
  replaced until its template is changed during the pause: from then on none is,
  until the resume.", and not "until such a change waits": in a rollout that the
  pause stops halfway a change waits already, and the Machines of the new
  MachineSet are still repaired (F12). Under `OnDelete` its first sentence is that
  of the table.
- **Under `OnDelete`** its line is always said, for both actions, and "All its
  Machines are as its template asks." beside it on a Resume when that holds. That
  the number is not known is not said there: no rollout starts at once.
- **What turns the button off** is a deletion alone, and an object that is gone.
  A Cluster that is loading or was not read does not, since no topology sets the
  field (F10): what is not known of it is then not said.
- **The titles** are "Pause the rollouts of MachineDeployment md-0" and "Resume the
  rollouts of MachineDeployment md-0". No name is typed, and nothing stands under
  what is not undone.
- **"Who else writes"** names a manager for both actions, `clusterctl` too: its
  `alpha rollout pause` writes this field, and its `resume` leaves a `false`
  (measured on a real project), which a Pause tests and replaces.
- **Pause rollouts and Resume rollouts are one button** whose words change, so
  that the focus stays on it.
- **An open confirmation keeps the action that it was opened with**, and rests on
  the field alone. With nothing left to do it says "Its rollouts are paused
  already." or "Its rollouts are not paused any more.", with no button.
- **D5 of a MachineDeployment** is a part of case 65 of the restricted session,
  that of Restart rollout, on the same object and under the same access.
- **R3 makes a MachineDeployment of its own**, as R2 does, and not that of the
  session, with a MachineHealthCheck and a copy of its infrastructure template.
  The change of its template is the name of that copy, which rolls out and depends
  on no image. The MachineHealthCheck is written whole, from the selector of the
  MachineDeployment. After each write the step compares the rest of the spec, and
  not of the annotations, since the controller changes that of the revision as the
  rollouts go on.
- **The order of the lines**: a Pause says what waits, then why no rollout goes on
  by itself, or else what becomes of the one that is on, then the upgrade; a Resume
  that all is as the template asks, when it holds, then the number that waited,
  before the same reasons.
- **"No unhealthy Machine is replaced until the resume."** is said once the
  MachineSets of the MachineDeployment were read and none is the current one: with
  none of them, or while they load or could not be read, the row does not say it.
- **No session pauses a rollout halfway**: R3 pauses a MachineDeployment at rest and
  changes its template after, so scenario 7 is not tried whole. "The rollout stops
  halfway" is held by the unit cases, over the sets of the fixtures that are
  rolling out.
- **D4 has a case more**: another tool that wrote the field last is named, and a
  field that goes while the confirmation of Resume is open leaves nothing to do.

Corrected on 2026-12-31, when the words of the two confirmations were read against
the sources at both releases, and not by the maintainer:

- **F12 said that the scaling goes on, with no exception.** Under `OnDelete` a
  number can wait for the resume, and the row Rollouts, a Pause and a Resume say
  so. Under `RollingUpdate` one of its MachineSets gets the number during the pause,
  so a Resume says nothing of it there.
- **Whether a number waits** is one question for this spec and for the scaling,
  `heldScalingOf` of `rollout-pause.ts`. It does with more than one MachineSet
  whose `spec.replicas` is above 0. It may with an older one that alone has
  Machines, or with none that is current: a lower number is then carried out during
  the pause, and a Resume says a higher one alone. Where the MachineSets were not
  read the counters answer, with "may" at most, since they do not tell the two
  apart.
- **The number** is that of the spec beside `status.replicas`, and is not said while
  the status is older than the spec, or while the MachineDeployment is paused as a
  whole too: nothing starts then.
- **"All its Machines are as its template asks."** was said also of Machines that
  the resume replaces, once `spec.rollout.after` had passed during the pause: the
  counters stay those of before until the controller looks at the object again, 10
  minutes later at most by default (SPEC-0020, F4). The date is compared now with
  the creation of the MachineSets, as for a restart (SPEC-0020, F2), by the clock
  of the API server. Counters that say that some are not up to date come first, and
  the line of `OnDelete` stays as it was.
- **Left as it was**: a MachineDeployment made with its rollouts paused has no
  MachineSet, and gets none before the resume under either strategy
  (`machinedeployment/machinedeployment_rollout_planner.go:184-187`). Under
  `RollingUpdate` its row says all the same that it still scales. So does, under
  `OnDelete`, the row of one whose `spec.rollout.after` has passed during the
  pause, until the controller looks at the object again, 10 minutes later at most
  by default: a higher number then waits for the resume, and neither the row nor
  the confirmation of Scale says it.
- **No session has these states**: the unit cases hold them. A script that is not in
  the repository opened two of them on the real project, at `v1.15.1` in Freelens 2.2.0
  on the same day. Under `OnDelete` a Resume said "It asks for 5 Machines and has 2: the
  scaling starts at once.", and the 5 were there 22 seconds later. Under
  `RollingUpdate`, with a date that had passed during the pause, both Machines were
  replaced 51 seconds after the resume.

Corrected on 2027-01-01, after an independent reading of the corrections of the day
before, by a decision of the implementation and not of the maintainer, for F12 and
"What the confirmation says":

- **"The rollout stops halfway"** was said at any step of a rollout. At the last one it
  does not (F12), which with one Machine is the whole of it. The confirmation says then
  that it still ends, by what the project does with the MachineSets that the view has
  read (`isAtLastStep` of `src/common/views/rollout-pause.ts`); where they were not
  read the line is that of before.
- **"The upgrade of the Cluster waits for it"** is not said at that step, of one that
  has the version of the topology already: what it lacks comes during the pause.
- **The older Machines go** then once all the new ones are available, and not before: a
  new one that does not come up keeps the old one beside it, and is a usual reason to
  press Pause. The confirmation says so while an older MachineSet still asks for one,
  and that none of those is repaired until then (F12).
- **Before the first new Machine** there are no Machines of two kinds, and the pause
  takes the step back (F12): it has a line of its own. In an upgrade a check can refuse
  the version of that older MachineSet, and so no other Machine comes in the place of
  the one that is going until the resume: the line of a scaling says it after that one.
- **A Resume** says what holds back the new Machines that it asks for, as a scaling and
  a restart do (SPEC-0018, F12): it said only that the rollout starts at once, also
  while the control plane was upgrading, or past the version of the template.
- **Compared with the same model as in SPEC-0018**, over 4,240 states of a rollout with
  up to three MachineSets, the lines are where that model ends the rollout, or stops it;
  and so they are over 1,248 more, each with the new Machines that come up and with some
  that never do. Left out of these is the moment in which all the new ones are available
  already and an older one is still asked for, which ends at the next pass.
- **Seen on the real project**, at `v1.15.1` in Freelens 2.2.0 on the same day, by
  scripts that are not in the repository:
  - at the last step, with a new Machine that was slow to start, the confirmation of the
    pause said "The rollout that is on still ends: a pause does not stop its last step,
    and the older Machines go once all the new ones are available. Until then those are
    not repaired." The older Machine was then marked for remediation. It was unhealthy 14
    seconds later, with an `OwnerRemediated` that said "Machine won't be remediated
    because it is pending removal due to rollout", and it began to go 85 seconds after the
    mark, once the new one was available, with `spec.paused` still true;
  - of 3, with a `maxSurge` of 0 and the first older Machine held by a hook as it was
    being deleted, it said "The rollout stops before its first new Machine: one that is
    going is replaced by another of the older template. Those are not repaired." The
    older MachineSet asked for 3 again at once. It had 3 again 5 seconds after the hook
    was removed, and there was no new one until the resume;
  - the resume of that one said "Its rollout starts at once: 0 of its 3 Machines are up
    to date.", and the first new Machine was there 9 seconds later;
  - that of a MachineDeployment at v1.36.4 beside a control plane at v1.37.0 said after it
    "It is at v1.36.4 and the control plane at v1.37.0: new Machines can wait until they
    are the same." There was no new Machine after a minute (SPEC-0018).
- **Left as it was**: the row Rollouts, and the activity Rollout paused, say that the
  rollouts stop also at that step, until the older Machines are gone.

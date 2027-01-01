# SPEC-0021: The actions on a Machine

- **Status:** Approved
- **Milestone:** `M3` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.15.1`, commit
  `b56eefae9e83115018d55dcd0e449a9322545f92`, and `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, for what differs
- **Freelens:** 2.2.0, tag `v2.2.0`, commit `29ebe74`
- **Dependencies:** [SPEC-0018](SPEC-0018-ground-rules-and-scaling.md) (G1 to
  G12, the module, the confirmation), [SPEC-0001](SPEC-0001-reconnaissance.md)
  (R4.80 to R4.94), [SPEC-0003](SPEC-0003-status-model.md),
  [SPEC-0008](SPEC-0008-machines.md), [SPEC-0011](SPEC-0011-control-planes.md),
  [SPEC-0013](SPEC-0013-health-checks-and-drain-rules.md)
- **Approval:** Approved on 2026-12-28 under the maintainer's delegation for the
  work inside M3 (SPEC-0018), after an independent review applied in full and a
  last one over SPEC-0019 to SPEC-0021 together, with what was measured the same
  day

This feature writes to the cluster. G1 to G12 are those of SPEC-0018: only what
is added to them is here.

## Goal

One Machine is replaced, spared or chosen from its details, by who knows before
the click whether a new one comes and what can hold the deletion.

| Who needs it                    | When                                                                          | Action            |
| ------------------------------- | ----------------------------------------------------------------------------- | ----------------- |
| Who runs the workers            | A Node misbehaves, or its host must be emptied                                | Delete            |
| Who is about to scale down      | One Machine should go rather than another                                     | Mark to go first  |
| Who runs a control plane        | A member is broken, or is to be replaced with the checks of its control plane | Force remediation |
| Who looks into a broken machine | A health check would delete the evidence                                      | Skip remediation  |

## Upstream reference

A functional reference only: no code, style or text is copied. `clusterctl` has
no command for any of the four. The book deletes with `kubectl delete machine`
(`docs/book/src/user/guide/lifecycle/machine_deletions.md:7`) and marks with an
annotation (`docs/book/src/user/guide/lifecycle/scaling.md:63`).

## Scope

Included: deleting one Machine; setting and taking off three annotations on it:
`cluster.x-k8s.io/delete-machine`, `cluster.x-k8s.io/remediate-machine`,
`cluster.x-k8s.io/skip-remediation`; a row that says which are set; why a
control plane holds the deletion of its Machine.

Excluded, and where it goes:

- the number of replicas: SPEC-0018; the pause: SPEC-0019; deleting a Cluster:
  SPEC-0026;
- the hooks of a deletion, which who set them takes off, and the two annotations
  that skip its drain and its wait for the volumes;
- the time limits of a deletion, an edit of its owner; the retries of a
  remediation (R4.93); a mark in the template of an owner.

## The host and the project, as read

With the conventions of SPEC-0018; `reconcilers/` is `core/reconcilers/`, `kcp/`
is `controlplane/kubeadm/reconcilers/kubeadmcontrolplane/`. What follows
"Measured" was measured on a real project on 2026-12-28.

### The host and the API server

- **H1.** `del` of the client of SPEC-0018, H1 takes a body, so a DELETE carries
  `preconditions.uid` (`freelens:utility/json-api/src/json-api.ts:383-405`).
  Measured: a 409 for another uid, a 404 for a Machine that is gone, and a 200
  that changes nothing for one that is going already.
- **H2.** `Drawer` draws its `toolbar` between the title and its closing icon
  (`freelens:core/renderer/components/drawer/drawer.tsx:216-226`). It closes on
  Escape, and on a click outside every drawer (`:138-168`).
- **H3.** `Menu` in a portal is outside the drawer, so a click on an item would
  close it; `usePortal={false}` keeps it inside. It hears Escape on the window
  as the key goes down to its target, closes itself and lets the key go on to
  the drawer, which hears it on the way up. A click on an item closes it, unless
  its handler prevents the default. A `disabled` `MenuItem` is out of reach of
  the keyboard
  (`freelens:core/renderer/components/menu/menu.tsx:132,297-303,508-529,550`;
  `menu-actions.tsx:198-207`; `drawer.tsx:93`).
- **K1.** Measured: a DELETE with a body **ignores its query**: with
  `dryRun=All` only there, the Machine was deleted for real.
- **K2.** Measured: in a JSON patch a `test` with null passes on an annotation
  that is not there, and fails with the 422 of SPEC-0018, K1 when the object has
  no annotations at all, as the Machines of a MachineSet had; `remove` takes one
  off.

### Deleting

- **F1.** No webhook of the project sees the DELETE of a Machine, whatever the
  Machine is: every refusal has to be the extension's. An annotation is an
  update, and meets the webhooks, whose `failurePolicy` is `fail`
  (`core/webhooks/admission/machine.go:47-48`).
- **F2.** The order: hooks before the drain, drain, volumes, hooks before the
  end, infrastructure, bootstrap, Node (SPEC-0008, fact 9). The Node is not
  touched when the Machine has none, when its Cluster or its control plane is
  deleting, or when no other control plane Machine is active. Then the hooks
  before the drain are not waited for, and those before the end are. Of a Machine
  that has no Node and has a `spec.providerID` the Node is looked for once more
  (`reconcilers/machine/machine_controller.go:494-517,600-621,797-885`).
- **F3.** With the workload cluster not answering, the drain and the wait for
  the volumes each end in an error and are tried again (`:895-898,997-1000`),
  each time after a longer pause, 1000 seconds at most, unless something else
  wakes the controller (`util/controller/builder.go:249,314-333`). A limit that is
  over counts only at the next try, so the Machine can stay well past it. Each of
  the two waits has no limit of time unless `spec.deletion` sets one, and an annotation
  that leaves it out, `machine.cluster.x-k8s.io/exclude-node-draining` and
  `machine.cluster.x-k8s.io/exclude-wait-for-node-volume-detach` (`:699-774`).
  The volumes of a Pod that stays are waited for, but where a drain rule skips it
  (`:1032-1047`). The Node is deleted after them, and with no answer the deletion
  goes on without it once `nodeDeletionTimeoutSeconds` is over, 10 seconds by
  default; at 0 it never does (`:656-677,776-793`).
- **F4.** A pause of the Machine or `spec.paused` of its Cluster stops the
  controller before anything else (`:225-227`). Measured: the DELETE is accepted
  and waits, and on resume it goes on by itself.
- **F5.** A MachineSet makes a new Machine when it has fewer than its number,
  those being deleted included, so only once the old one is gone, and others that
  are being deleted with it. For one too many it takes those first, and deletes
  no other (`reconcilers/machineset/machineset_controller.go:727`;
  `machineset_deletion_order.go:48-57`): so whether it makes one in the place of
  a Machine is told by those that stay. An older one makes none all the same where
  the rollout, under `RollingUpdate`, takes one off its number meanwhile, while the
  current one can still make one of its own as the rollout goes on. That can
  take what the MachineSets ask for past the Machines that it keeps available and
  the new ones that are not available yet, and those that it took before count until
  they are gone. So while some of them still go, with a surge and a `maxUnavailable`
  that are 2 or more together, the last ones that stay are to go as well
  (`machinedeployment_rollout_rollingupdate.go:369-508,594-754`). Elsewhere too it
  makes its own only if the rollout does not take that number first, as when a new
  Machine comes to be available while the old one still goes. With `spec.paused` only
  the last step does, once the current MachineSet asks for all of them and has them
  available (`machinedeployment_sync.go:137-146`). It makes none with
  `cluster.x-k8s.io/disable-machine-create` "true", which an old MachineSet has
  under `OnDelete`: the current MachineSet then makes it, from the new template
  (`reconcilers/machinedeployment/mdutil/rollout_planner.go:73-84`;
  `machinedeployment_rollout_planner.go:246-254`;
  `machinedeployment_rollout_ondelete.go:82-147`). It makes none while one of
  its checks fails (SPEC-0018, F12), so an older MachineSet whose own version a
  check refuses makes none for good: that version never changes
  (`machinedeployment_rollout_planner.go:306`), its number goes to the current
  one, and that one makes it here too. Measured: created 1 second after the old
  one was gone. That current MachineSet gets its number from the
  MachineDeployment, which gives none while it is paused: as a whole it does
  nothing, and with `spec.paused` it leaves each MachineSet as it is until the
  resume (`machinedeployment_controller.go:189-191,355-357`;
  `machinedeployment_sync.go:44-86,119-146`). Nor does it give any once the
  current one asks for all that it wants, as at the end of a rollout with a surge
  (`mdutil/util.go:650-651`): that one then makes what it lacks, and nothing more,
  once its own checks let it and its own Machines that are being deleted are gone. No
  pause but its own holds it then. And under `RollingUpdate` it takes a number off an
  older MachineSet only as the new Machines come to be available, so with new ones
  that are not the number can stay where it is
  (`machinedeployment_rollout_rollingupdate.go:440-448`); under `OnDelete` it goes
  over at once (`machinedeployment_rollout_ondelete.go:107-122`).
- **F6.** Nothing makes again a Machine that no controller owns.
- **F7.** For a Machine of a MachinePool the provider decides, and some
  providers cannot delete one
  (`docs/proposals/20220209-machinepool-machines.md:177-185,231-233`). So does
  the provider of another control plane.

### Deleting a member of a KubeadmControlPlane

- **F8.** Each of its Machines has the hook
  `pre-terminate.delete.hook.machine.cluster.x-k8s.io/kcp-cleanup`
  (`controlplane/kubeadm/pkg/desiredstate/desired_state.go:125-127`). With the
  drain done the control plane, one Machine at a time, asks: that one Machine
  that stays has its API server, controller manager, scheduler and etcd Pods
  healthy; and that etcd keeps its quorum. Then it removes the etcd member and
  its hook (`kcp/kubeadmcontrolplane_controller.go:1488-1646`;
  `kcp/remediation.go:914-936`). It reaches the workload cluster before it comes
  to that, and with no answer it leaves both, with no limit of time
  (`kcp/kubeadmcontrolplane_controller.go:508-521,1129-1148`).
- **F9.** The quorum: with V members left, those whose `EtcdMemberHealthy` is
  True must be V / 2, rounded down, plus 1. One that is Unknown counts as
  unhealthy, and a member still joining makes the answer no
  (`kcp/remediation.go:836-853`). With an external etcd, or a Machine that has
  no member that can be told, this is not asked.
- **F10.** When the answer is no the Machine waits, and only the log of the
  controller says why
  (`kcp/kubeadmcontrolplane_controller.go:1556-1559,1607-1610`). By then its
  Node is empty.
- **F11.** The last member goes with no check at all (`:1530-1538`), its etcd
  with it. Measured: a new Machine is made 6 seconds after the DELETE and never
  joins, while `EtcdClusterHealthy` stays True: it tries to join the cluster
  that is gone, since the Cluster stays `ControlPlaneInitialized`
  (`bootstrap/kubeadm/reconcilers/kubeadmconfig/kubeadmconfig_controller.go:358-372,1344-1350`).
  Before the first initialization it initializes instead. That condition, once
  True, stays; before, it is False, or Unknown with `ControlPlaneDoesNotExist`
  or `InternalError`
  (`core/reconcilers/cluster/cluster_controller_status.go:551-660`).
- **F12.** While one is being deleted the control plane neither scales nor
  remediates (`kcp/preflight.go:100-111`; `kcp/remediation.go:249-261`), nor
  while its topology asks for a version that it has not got yet (SPEC-0018, F11;
  `kcp/remediation.go:168-201`). Before it makes a new one each of the others has
  to have its Node, its API server, controller manager and scheduler Pods healthy,
  and its etcd Pod and member too where it manages etcd
  (`kcp/preflight.go:122-148,155-207`). In the place of one that it remediated it
  asks for one alone with healthy Pods, and for the quorum
  (`kcp/scale.go:101-109`; `kcp/preflight.go:214-246`).

### The three marks

- **F13.** Each is read by its presence, whatever its value, and no controller
  of the project sets or removes one by itself; the owner applies those of its
  template (`reconcilers/machineset/machineset_controller.go:1503-1507`).
- **F14.** `delete-machine`: a MachineSet takes it first when it scales down,
  after those already deleting
  (`reconcilers/machineset/machineset_deletion_order.go:48-57,78-87`); its
  MachineDeployment chooses the MachineSet first, and can pass it by (R4.88). A
  KubeadmControlPlane takes it first when it scales down, and at the next step
  of a rollout, up to date or not (`kcp/scale.go:213-243`). A provider of
  MachinePools should read it, and need not. Nobody reads it on a Machine that
  no controller owns.
- **F15.** `remediate-machine`: a MachineHealthCheck that selects the Machine
  declares it unhealthy, healthy or not, `HealthCheckSucceeded` False with
  `HasRemediateAnnotation`
  (`reconcilers/machinehealthcheck/machinehealthcheck_targets.go:84-95`), at its
  next pass, up to half a minute later. It counts then among the unhealthy ones,
  so it can close the remediation of all, itself included
  (`machinehealthcheck_controller.go:300-384`).
- **F16.** Then the owner deletes it, with limits of its own that it says in
  `OwnerRemediated` (SPEC-0003, P21). Only a MachineSet of the current revision
  and a KubeadmControlPlane do; that one never with a single Machine once
  initialized, and it asks F8 and F9 **before** the drain
  (`reconcilers/machineset/machineset_controller.go:1810-1828`;
  `kcp/remediation.go:221-233,293-304`). What holds a new Machine of either back
  (F5, F12) holds this too, before anything is deleted, with
  `RemediationDeferred` (`machineset_controller.go:1896-1930`). With a
  `templateRef` an external controller is asked instead (R4.91). At `v1.14.4` a
  control plane with an external etcd always waits (its
  `kcp/remediation.go:275`; inference). Measured, on the only Machine of a
  control plane, healthy: `CannotBeRemediated`, not deleted, and `Ready` and
  `Available` False, until 20 seconds after the mark was off.
- **F17.** Taken off before the deletion begins, the health check judges again,
  and the owner drops the request once it is healthy
  (`machinehealthcheck_targets.go:435-447`).
- **F18.** `skip-remediation`: the health check leaves the Machine out, and wins
  over F15 (`:334-340,493-502`). A remediation that its owner already began goes
  on (R4.92), and it protects from no scale down, rollout or deletion. Taken
  off, a time already passed can make the Machine unhealthy at once (inference).

## User scenarios

1. **A bad worker.** Given a worker of a MachineSet, when the user presses the
   delete icon of its details, reads that a new Machine is made once this one is
   gone, types its name and presses Enter, then one DELETE leaves, a
   notification says so, and the open details show its stages.
2. **The only control plane Machine.** Given a Cluster with one, when the user
   reaches Delete, then it is off, and says that the workload cluster would be
   lost with it.
3. **A member that etcd cannot lose.** Given three members, one with its etcd
   False, when the user reaches Delete on a healthy one, then it is off and
   names the member that is not healthy; on the unhealthy one it is on.
4. **It turns unsafe meanwhile.** Given the confirmation open on a member, when
   the etcd of another turns False, then the button turns off with the words of
   scenario 3.
5. **Choosing who goes.** Given two workers, when the user marks one to go first
   and then scales their MachineDeployment to one, then the marked one is the
   one deleted.
6. **Forcing with no health check.** Given a Machine that none watches, when the
   user opens the menu, then "Force remediation" is off and says so.
7. **No permission.** Given a user who may only read, when they press Delete,
   then the confirmation says which permission is missing, and nothing is sent.
8. **Another Machine of the same name.** Given a confirmation open, when another
   Machine takes the name, then the button turns off and the confirmation says
   that the Machine is gone; a DELETE that has left already is not carried out.

## Requirements

| ID     | Contract                                                                                                                                                                                                                                                                                                  | Check                    |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| **P1** | The four actions are in the toolbar of the drawer of a Machine, on the page of the Machines and at its node in the tree, and nowhere else: a delete icon, and a menu of the three marks                                                                                                                   | U3, D1                   |
| **P2** | A mark that is set turns its item into the one that takes it off: the table "The menu"                                                                                                                                                                                                                    | U3, D3                   |
| **P3** | Delete sends one DELETE with `preconditions.uid`, the uid of the Machine as the action opened; a mark one JSON patch: "What is written". None sends a dry run: a DELETE meets no check of the project (F1), and a refused mark writes nothing (G10)                                                       | U1, D1, D3               |
| **P4** | An action that cannot work, that would stop halfway, or that would lose the workload cluster is off and says why: "When an action is off". It is computed again from the live objects at each render of the confirmation and at the click                                                                 | U2, U3, D2               |
| **P5** | What the loss of a control plane Machine does is one function of the status model, `memberRemovalOf` ("What the control plane loses"). It refuses what the conditions prove, and warns of what rests on one that is Unknown                                                                               | U2, D2, R4               |
| **P6** | The confirmation says what comes back, what happens before, what can hold it and that it cannot be stopped: "What the confirmations say". The name is typed (G4) for Delete, for Force remediation, which ends in the same deletion, and for a Mark to go first that a control plane would act on at once | U3, D1, D4               |
| **P7** | After it: the notification of G7, then what the model already says; a row Marks in the section Place; and, on a deletion that its control plane holds, why (F10)                                                                                                                                          | U2, U3, D2, D3, R1 to R4 |
| **P8** | The permissions: `delete` and `patch` on `machines` of `cluster.x-k8s.io`, asked for as G6 says. They go in the table "Write" of the README                                                                                                                                                               | D5                       |

## Design

### Where the controls are

Delete is an icon, "Delete" in its tooltip, with the sign that the host gives
it: it needs no explanation, and is looked for in a hurry. The marks are in a
menu beside it, "More actions": they are rarer, and no sign would tell one from
another. The panel in the details of the host has none: the Delete there is the
host's, and says none of this.

`MachineDetailsDrawer` and `TreeDetailsDrawer` take a `toolbar` (G11). The icon
is a button of our own around the host's `Icon`, so that it keeps its stop of
Tab while off, with `aria-disabled` and its reason as its description
(SPEC-0018, "Where the button is"). The menu is the `MenuActions` of the host
with `usePortal={false}`, its icon and its items in a wrapper of ours. The
Escape that closed the menu stops at the wrapper, which remembers it, since the
menu is closed by then: so the drawer stays open (H3). An item that is off has
`aria-disabled` and never `disabled`, its reason in a second line, and a handler
that only prevents the default of the click, so the menu stays open.

### The menu

| Mark                | Not set           | Set                       |
| ------------------- | ----------------- | ------------------------- |
| `delete-machine`    | Mark to go first  | Unmark as first to go     |
| `remediate-machine` | Force remediation | Withdraw the remediation  |
| `skip-remediation`  | Skip remediation  | Stop skipping remediation |

### What is written

```text
DELETE /apis/cluster.x-k8s.io/v1beta2/namespaces/<ns>/machines/<name>
content-type: application/json
{ "kind": "DeleteOptions", "apiVersion": "v1",
  "propagationPolicy": "Background", "preconditions": { "uid": "<uid>" } }

PATCH /apis/cluster.x-k8s.io/v1beta2/namespaces/<ns>/machines/<name>
content-type: application/json-patch+json
```

| Mark                                  | Operations after the `test` of `/metadata/uid`                               |
| ------------------------------------- | ---------------------------------------------------------------------------- |
| Set                                   | `test` of the key with null, `add` of the key with `""`                      |
| Set, on a Machine with no annotations | `test` of `/metadata/annotations` with null, `add` of it with that key alone |
| Taken off                             | `test` of the key with the value shown, `remove` of the key                  |

The key is `/metadata/annotations/cluster.x-k8s.io~1delete-machine`, and so on.
In the confirmation a mark is the line
`metadata.annotations[cluster.x-k8s.io/delete-machine]: not set -> set`, or
back. The second row is the usual one for a worker, which has no annotations.
Measured on 2026-12-28 with a dry run on the real project: it is accepted there,
and is a 422 on a Machine that has some; the first row, sent to a Machine with
none, is a 422.

In both, `<uid>` is that of the Machine as the action opened: another one under
that name in the store is never taken, and the state is Gone, the button off.
`Action.object` gains `uid?: string` for it, the member of SPEC-0026.

SPEC-0018's `WriteRequest` gains two members, and `ALLOWED_WRITES` a line for
the DELETE of `machines` and one PATCH of `machines` for each of the three keys,
the second row of the table included; any other key throws. `checkWrite` takes
no DELETE, and throws on one: `dryRun` in the query would delete (K1):

```typescript
export interface DeleteRequest {
  readonly verb: "delete";
  readonly target: WriteTarget; // its uid is the precondition
}

export interface AnnotationPatch {
  readonly verb: "annotate";
  readonly target: WriteTarget;
  readonly key: string;
  readonly from: string | null; // null: not there
  readonly to: string | null; // null: taken off
  readonly bare: boolean; // the object had no annotations when the plan was made
}
```

The read of the outcome (SPEC-0018, "The modules") finds:

| It finds                                                        | After a DELETE                                     | After a mark                          |
| --------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------- |
| No object, or another uid                                       | `gone` after a 404 or a 409; else `accepted`, late | `gone`                                |
| `deletionTimestamp`                                             | `accepted`, late                                   | As the rows below                     |
| What was asked: the key there, whatever its value, or not there |                                                    | `accepted`, late                      |
| The key with another value than `from`, to be taken off         |                                                    | `changed`                             |
| `from`, but the annotations came or went as a whole (`bare`)    |                                                    | `moved` after a 422, else `unknown`   |
| None of these, or the read failed                               | `refused` after a 4xx, else `unknown`              | `refused` after a 422, else `unknown` |

A DELETE is read after a 409 too, which for the mark is `refused`. The words:
`moved`, "The Machine changed meanwhile, and nothing was written. Send it
again."; `changed`, "Somebody set this mark again meanwhile.", with the button
"Use it"; `unknown`, "The cluster did not say whether it was done, and the
Machine is as it was. The request may still arrive: look at it before you send
it again." A second DELETE of the same uid changes nothing, and a second mark
fails its `test`.

### What the control plane loses

Proposed as a change of SPEC-0003, in `src/common/status/control-plane.ts`:
`memberRemovalOf(machine, input)`, from the Cluster, its control plane and its
Machines, all of which the views of a Machine read (`MACHINE_VIEW_KINDS`). For a
control plane Machine, the first that holds:

| Answer                                                | When                                                                                                                                                                  | Fact    |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `free`                                                | Its Cluster or its control plane is deleting; or `ControlPlaneInitialized` of the Cluster is False, or Unknown with `ControlPlaneDoesNotExist`                        | F2, F11 |
| `not-known`                                           | The Cluster, its control plane or its Machines were not read, or are held back after a failed refresh; or that condition is not there, or Unknown with another reason | F11     |
| `last`                                                | No other control plane Machine of the Cluster is without a `deletionTimestamp`                                                                                        | F11     |
| `another-going`, with its name                        | Its owner is a KubeadmControlPlane and another of its Machines is deleting                                                                                            | F12     |
| `components`, proven or not                           | No other Machine of that owner has the four Pod conditions of F8 True, three when etcd is not managed                                                                 | F8      |
| `etcd`, proven or not, with the numbers and the names | F9 says no for the others of that owner, when etcd is managed and the Machine has a `nodeRef`                                                                         | F9      |
| `free`                                                | None of these, so also for a member of another provider that is not the last                                                                                          |         |

"Proven" is that the answer stays no with every condition that is Unknown or
missing, and every member still joining (no `nodeRef`), taken as healthy. etcd
is managed or not by the rule of SPEC-0011, P10, which moves to the model. The
members that etcd itself counts are not read: the Machines stand for them.

The same function answers for a Machine that is already deleting, on the others,
without its row `another-going`: while the reason of `Deleting` is
`WaitingForPreTerminateHook` and `kcp-cleanup` is its only hook of that kind,
`components` and `etcd` are `heldByControlPlane`, a cause beside the activity
Deleting. The activity keeps its state and its tone: the project names no stop
(SPEC-0003, D4), and past 15 minutes it warns already.

### When an action is off

For each action the first line that holds is the tooltip of the icon, or the
second line of the item, and, while a confirmation is open, its state line. A
health check watches a Machine that is in one of the three groups of SPEC-0013,
P4, so also one that `cluster.x-k8s.io/paused` leaves out: there the
confirmation warns, as for every pause. A `problem` of an `ActionPlan` with no
form takes that line, with the button off.

| Action                                                | When                                                                                   | Words                                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| All four                                              | The Machine is being deleted                                                           | "It is already being deleted."                                                                                                                                                                                                                                                          |
| Delete, of a control plane Machine; Force remediation | Its Cluster, its Machines or its owner; for Force the health checks; are still loading | "Still loading what this rests on."                                                                                                                                                                                                                                                     |
| Delete                                                | `not-known`                                                                            | "What would be left of its control plane is not known: it was not read.", or ": its Cluster does not say whether it ever started."                                                                                                                                                      |
| Delete                                                | `last`                                                                                 | "It is the last control plane Machine: the workload cluster would be lost with it. To remove the cluster, delete the Cluster."                                                                                                                                                          |
| Delete                                                | `another-going`                                                                        | "<name>, of the same control plane, is being deleted. Wait until it is replaced: one at a time."                                                                                                                                                                                        |
| Delete                                                | `etcd` or `components`, proven (F10)                                                   | "The deletion would stop halfway, with its Pods already moved: ", then for `etcd` "etcd, the database of the control plane, would have <h> healthy of <v> members, and needs <q>. Not healthy: <names>.", for `components` "no other Machine of the control plane is healthy: <names>." |
| Force remediation                                     | `skip-remediation` is set                                                              | "Remediation is skipped for this Machine. Stop skipping it first."                                                                                                                                                                                                                      |
| Force remediation                                     | The health checks were not read                                                        | "The health checks were not read, so who would act on it is not known."                                                                                                                                                                                                                 |
| Force remediation                                     | No health check watches it                                                             | "No health check watches this Machine, so nothing would act on it."                                                                                                                                                                                                                     |
| Force remediation, by its owner                       | A MachinePool, another control plane or nobody owns it                                 | "Its <kind> does not remediate its Machines.", or "Nothing owns this Machine, so nothing remediates it."                                                                                                                                                                                |
| Force remediation, by its owner                       | It is the only Machine of an initialized KubeadmControlPlane                           | "It is the only Machine of its control plane, which cannot replace it."                                                                                                                                                                                                                 |
| Force remediation, by its owner                       | Its MachineSet is not the current one (SPEC-0009, P9)                                  | "Its MachineDeployment is replacing it already, or will when its rollouts are resumed."                                                                                                                                                                                                 |
| Force remediation, by its owner                       | The same, and the strategy of its MachineDeployment is `OnDelete`                      | "Its MachineSet is not the current one, and remediates none. The strategy of its MachineDeployment is OnDelete: a Machine is replaced only when somebody deletes it."                                                                                                                   |
| Force remediation, by its owner (F16)                 | `etcd` or `components`, proven                                                         | "Its control plane would refuse: ", then the words of Delete from "etcd" or "no other" on                                                                                                                                                                                               |
| Mark to go first                                      | No controller owns it                                                                  | "Nothing scales it down."                                                                                                                                                                                                                                                               |

Taking a mark off is off only on a Machine that is being deleted. While its
confirmation is open, a mark that is there already reads "Somebody marked it
meanwhile.", and one that went "Somebody took the mark off meanwhile."

### What the confirmations say

The dialog of SPEC-0018. Title and button: "Delete Machine <name>" and "Delete";
for a mark, "<item>: Machine <name>" and "<item>".

```text
 Delete Machine md-md-0-x7k2p-9tqlz
 Namespace  default
 Cluster    md
 Written in management
 What is written
   DELETE Machine default/md-md-0-x7k2p-9tqlz
 What happens then
   Its Pods are moved to other Nodes. Then its Node and its machine go away.
   Once it is gone, its MachineSet makes a new one.
 What can hold it
   Moving the Pods has no limit of time: one that may not be moved holds it.
 What is not undone
   A deletion cannot be stopped once it has begun.
 Type md-md-0-x7k2p-9tqlz to confirm.
 [                        ]          [ Cancel ]  [ Delete ]
```

"What can hold it" is the title of `others` for these actions. Each line is
there only while its case holds.

**Delete, what happens then.** Of the first six, on its Node, the first that
holds, by the rule that tells the stages of a deletion (SPEC-0008, fact 9), the
Machine itself counted as deleting; of the others, each.

| Case                                                                                                             | Words                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| It has no Node                                                                                                   | "Its machine goes away."                                                                                                                              |
| Its Cluster or its control plane is deleting (F2)                                                                | "Its machine goes away, and its Pods are not moved first: its <kind> is being deleted."                                                               |
| Its Cluster has no other active control plane Machine, and its control plane is not externally managed (F2)      | "Its machine goes away. Its Pods are not moved first and its Node is not removed: the Cluster has no other control plane Machine."                    |
| What this takes was not read                                                                                     | "Its machine goes away. Whether its Pods are moved first is not known: <what> was not read."                                                          |
| `exclude-node-draining` is set                                                                                   | "Its Pods are not moved first: it is marked not to be drained. Its Node and its machine go away."                                                     |
| None of these                                                                                                    | "Its Pods are moved to other Nodes. Then its Node and its machine go away."                                                                           |
| Its MachineSet has no more Machines that stay than it wants (F5)                                                 | "Once it is gone, its MachineSet makes a new one."                                                                                                    |
| The same, an older MachineSet whose rollout goes on (F5)                                                         | "Once it is gone, its MachineSet makes a new one, unless the rollout goes on first."                                                                  |
| The same, a MachineSet that makes none (F5)                                                                      | "Once it is gone, a new one is made from the new template of its MachineDeployment."                                                                  |
| Its MachineSet, or its KubeadmControlPlane, has more Machines that stay than it wants                            | "No new one is made: its <kind> has more Machines than it wants."                                                                                     |
| The rollout takes one off the number of its older MachineSet meanwhile (F5)                                      | "Its MachineSet makes no new one: the rollout was to take one of its Machines away anyway."                                                           |
| The current MachineSet of the MachineDeployment that would make it asks for all that it wants, and has them (F5) | "No new one is made: its MachineDeployment has more Machines than it wants."                                                                          |
| A KubeadmControlPlane                                                                                            | "Its etcd member is removed.", when etcd is managed; "Once it is gone, its control plane makes a new one. Until then it has one member less."         |
| Another control plane; a MachinePool                                                                             | "Its <kind> decides whether a new one is made.", "Its infrastructure provider decides whether a new one is made. The MachinePool still asks for <n>." |
| The owner is deleting, or nobody owns it                                                                         | "No new one is made.", with ": nothing owns this Machine." in the second case                                                                         |
| The owner was not read                                                                                           | "Its <kind> was not read, so whether a new one is made is not known."                                                                                 |

**Delete, what can hold it.**

| Case                                                                                                   | Words                                                                                                               |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| It is drained, with no limit                                                                           | "Moving the Pods has no limit of time: one that may not be moved holds it."                                         |
| It is drained, with a limit, and its volumes are waited for next (F3)                                  | "After <10m> it stops waiting for the Pods."                                                                        |
| The same, and they are not                                                                             | "After <10m> it stops waiting for the Pods, and goes on."                                                           |
| Its volumes are waited for, and it is not drained, or with a limit (F3)                                | "The volumes of its Node have to be detached first, with no limit of time: a Pod that stays keeps its own."         |
| The same, with a limit for the volumes                                                                 | "The volumes of its Node have to be detached first: it waits for <5m> at most."                                     |
| Workload cluster unreachable (SPEC-0003, P25), with no limit of time                                   | "The workload cluster does not answer: the deletion can wait for as long as that lasts."                            |
| The same, and each wait that there is has a limit                                                      | "The workload cluster does not answer: the deletion can wait well past these limits, then it goes on by itself."    |
| Hooks but `kcp-cleanup`; one before the drain only if waited for (F2)                                  | "It waits until somebody takes off: <keys>."                                                                        |
| Paused, the Machine or its Cluster                                                                     | "It is paused, by itself or with its Cluster: nothing moves until the pause ends."                                  |
| Its KubeadmControlPlane alone is paused                                                                | "Its control plane is paused: the deletion stops halfway, with the Pods already moved, until the pause ends."       |
| Its MachineSet alone is paused                                                                         | "Its MachineSet is paused: no new one is made until the pause ends."                                                |
| Its MachineDeployment makes the new one (F5), and is paused as a whole                                 | "Its MachineDeployment is paused: no new one is made until the pause ends."                                         |
| The same, and its rollouts alone are paused                                                            | "The rollouts of its MachineDeployment are paused: no new one is made until they are resumed."                      |
| The same, and its current MachineSet alone is paused                                                   | "The current MachineSet of its MachineDeployment is paused: no new one is made until the pause ends."               |
| Its MachineSet has more than it wants with those being deleted (F5)                                    | "Other Machines of its MachineSet are being deleted already: the new one can wait until they are gone too."         |
| The current MachineSet has the whole number to make, and as many as that with those being deleted (F5) | "Other Machines of its MachineDeployment are being deleted already: the new one can wait until they are gone too."  |
| Its MachineDeployment makes the new one, by a rollout that waits for its new Machines (F5)             | "The new Machines of its MachineDeployment are not all available: the new one can wait until they are."             |
| The control plane is Provisioning or Upgrading, and a MachineSet owns it                               | "The control plane is <upgrading>: the new one can wait until it is done."                                          |
| In its place, while the control plane waits for an upgrade (F5)                                        | "The control plane waits for its upgrade to <version>: the new one can wait until it is done."                      |
| With neither, while the versions of the two do not go together (F5)                                    | "Its <kind> is at <version> and the control plane at <version>: the new one can wait until they are the same."      |
| A KubeadmControlPlane makes the new one, and waits for an upgrade (F12)                                | "Its control plane waits for its upgrade to <version>: no new one is made until that begins."                       |
| The same, and another of its Machines is not healthy, or not known to be (F12)                         | "Its control plane makes a new one only once its other Machines are healthy. Not healthy, or not known: <names>."   |
| `etcd` or `components`, not proven                                                                     | "Its control plane may refuse to let it go, with its Pods already moved: whether <names> are healthy is not known." |
| A KubeadmControlPlane owns it, and Force remediation is on                                             | "Force remediation is safer here: the control plane checks its etcd before the Pods are moved, not after."          |

Where the current MachineSet makes the new one and has the whole number to make (F5),
the pauses of its MachineDeployment and of the older MachineSet have no line: that one
waits for none of them.

The two waits are those for the Pods and for the volumes. With a workload cluster
that does not answer there is no limit of time where one of them has none, and,
whatever they have, for a Machine with the hook of its KubeadmControlPlane (F8)
and for one whose Node is deleted with no limit (F3). That the Pods have been
moved is said, here and in "When an action is off", only of a Machine whose Node
is drained first: one with no Node, or that is marked not to be drained, has the
same words without it. What holds a new
Machine back is the first check of its MachineSet that fails (SPEC-0018, F12); a
control plane waits for an upgrade while the topology asks for a version that it
has not got yet.

**The marks.** "What is not undone" is there for Force remediation alone: "Until
the deletion begins you can withdraw it. After that it cannot be stopped."

| Action                    | What happens then                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | What can hold it, or what else                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mark to go first          | "Nothing is deleted now. When its <MachineSet> scales down, this Machine goes first." For a MachinePool or another control plane: "Its <kind> may follow the mark, and need not." While its KubeadmControlPlane is Upgrading, Rolling out or Scaling down, in place of all this and with the name to type: "Its control plane is removing Machines now: its next step can delete this one, up to date or not."                                                                                                             | In a MachineDeployment: "Its MachineDeployment can take a Machine of an older MachineSet before it." A KubeadmControlPlane: "A rollout takes it first too."                                                                                                                                                                                                                                                                                                                                                                                       |
| Unmark as first to go     | "When its <MachineSet> scales down, it goes by the usual order."                                                                                                                                                                                                                                                                                                                                                                                                                                                           | The case below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Force remediation         | "The health check <name> declares it unhealthy, and its <MachineSet> deletes it, as with Delete: its Pods are moved first, and a new one is made." For a KubeadmControlPlane, first: "Its control plane checks that it can do without it. If it cannot, nothing is deleted, and the details say why." Always: "From then on it counts as not ready and not available, until it is deleted or you withdraw this." With a `templateRef`: "The health check <name> asks an external controller to repair it, in its own way." | "It can wait behind other remediations: the details say so." Each cause of the row Held back of the check (SPEC-0013, P5), in its words: the check is paused, the workload cluster cannot be reached, and the others. At 0 more allowed, and it healthy: "With this one too many Machines are unhealthy: <name> then starts no remediation at all, this one included, until fewer are." The lines on the waits, the hooks, the pauses and the not proven, as for Delete; of a workload cluster that does not answer, always the one with no limit |
| Withdraw the remediation  | "The health check judges it again. A Machine that is healthy stays."                                                                                                                                                                                                                                                                                                                                                                                                                                                       | The case below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Skip remediation          | "Its health checks leave it out: it is not replaced when it turns unhealthy. It can still go by a scale down, a rollout or a deletion." With none that watches it: "No health check watches it now. The mark counts if one does later."                                                                                                                                                                                                                                                                                    | While it is Remediating: "A remediation has begun already, and goes on."                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Stop skipping remediation | "Its health checks look at it again, and can replace it at once if it is unhealthy."                                                                                                                                                                                                                                                                                                                                                                                                                                       | The case below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

Force remediation also says, while its owner would make no new Machine and so
deletes none (F16): "The control plane waits for its upgrade to <version>: its
MachineSet can delete nothing until it is done.", "The control plane is
<upgrading>: its MachineSet can delete nothing until it is done." or "Its
MachineSet is at <version> and the control plane at <version>: it can delete
nothing until they are the same."; and, of a KubeadmControlPlane, "Its control
plane waits for its upgrade to <version>: it deletes nothing until that begins."

The case below, for a mark to take off: when a manager that G3 names set it,
"<manager> set this mark, and can set it again."; when it is one of the project,
which writes a mark only from a template (F13), "The template of its <kind> sets
this mark, and puts it back." It is the last manager of
`f:metadata.f:annotations.f:<key>`, read by the function of SPEC-0018 on
`managed-fields.ts`, for these three keys alone.

**The notifications.** "Asked to delete Machine <name>. Its details show how far
it is."; "Asked to remediate Machine <name>. Its details show how far it is.";
"Machine <name> is marked to go first."; "Remediation is skipped for Machine
<name>."; "The mark is off Machine <name>." Late: "Machine <name> is being
deleted, or is gone already."; "Machine <name> is marked to be remediated."; the
others the same.

### What the user sees afterwards

| After             | Where                                                 | What, from the model that exists but for the two marked                                                                                                                                                                                    |
| ----------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Delete            | The Machine                                           | The activity Deleting; the section Deletion with its stages, limits and Pods (SPEC-0008, P6)                                                                                                                                               |
|                   | The same, `heldByControlPlane` (**new**)              | On the stage of the hooks before the end: "Its control plane holds it: ", then "etcd, its database, has <h> healthy of the <v> members that stay, and needs <q>. Not healthy: <names>." or "no other of its Machines is healthy: <names>." |
|                   | Its owner                                             | Replacing, then Provisioning (SPEC-0003, D3)                                                                                                                                                                                               |
|                   | The Machine gone                                      | "not there any more", as today (SPEC-0008)                                                                                                                                                                                                 |
| Force remediation | The Machine                                           | Unhealthy with the message of `HealthCheckSucceeded`; Remediating, Blocked when its owner cannot, with its message (SPEC-0003, P21); then as after Delete                                                                                  |
|                   | Its health check                                      | Its unhealthy targets and what holds remediation back (SPEC-0013, P6)                                                                                                                                                                      |
| A mark            | The Machine, row Marks (**new**), under Health checks | A line for each, its annotation in the tooltip: "Goes first at a scale down"; "To be remediated", with ", and no health check has acted on it yet" until the reason of F15 is there; "Left out by its health checks"                       |

`marksOf(machine)`, of the status model, gives the marks and whether F15 is
there. The row has no control: the menu is the one way to change it.

### The refusals

A mark meets the webhook of the Machine, which can refuse another field that is
not valid: "Refused", in its words. When the webhooks do not answer, a mark gets
a 500, "Not known", while a DELETE still passes (F1; inference).

### Safety, processes, themes

All in the renderer (A1), through `cluster-writes.ts` (G8). The check of Safety
allows there one `.del(` and the four lines of `ALLOWED_WRITES`. No key turns
off a webhook or a preflight check (A3): `skip-remediation` is read by the
MachineHealthCheck alone. No new page; only the button around the icon and the
wrapper of the menu are ours. The toolbar and the menu are checked in a dark and
in a light theme. DESIGN.md gains, in "Actions", what is an icon and what is in
the menu, and these words.

## Tests

### Unit

| Check | File                                                                                                                         | Rules              | Cases                                                                                                                                                                                                                                                                                                                                                                     |
| ----- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1    | `cluster-writes.test.ts`, `write-requests.test.ts`, `read-only.test.ts`                                                      | P3, G1, G2, G8     | The DELETE whole, with nothing in its query, and each PATCH whole, the Machine with no annotations included; each cell of the table of the read; a key that is not one of the three, and a DELETE of another resource, throw; so does `checkWrite` on a DELETE; a second `.del(` planted                                                                                  |
| U2    | `src/common/status/control-plane.test.ts`, `machines.test.ts`                                                                | P5, P7             | Each row of `memberRemovalOf`, in its order: 1, 2, 3 and 5 members with one True, False, Unknown, missing, joining; `ControlPlaneInitialized` missing, Unknown with each reason, False; each of the four Pod conditions; etcd not managed; another provider; what is held back; `heldByControlPlane` with another hook beside, with none, and at another stage; `marksOf` |
| U3    | `src/common/views/machine-actions.test.ts`, `machine-details.test.tsx`, `machine-toolbar.test.tsx`, `action-dialog.test.tsx` | P1, P2, P4, P6, P7 | Each line of the tables of words, with what makes it go; the order when several hold; the plan computed again as an object changes; the Machine replaced under its name while the dialog is open: Gone, nothing sent; the icon and the items by the keyboard, off and on; an Escape that leaves the wrapper only with the menu closed; the row Marks                      |

### In Freelens, on the definitions

In the session `actions` of SPEC-0018, on `healthy`, `without-topology`,
`machine-pools`, `control-plane-single`, `control-plane-remediating`,
`health-check-states` and `kamaji-healthy`. No controller answers, so a deleted
Machine keeps its finalizer: its `deletionTimestamp` is the proof, and the
session takes the finalizers off with `kubectl` as it cleans up.

| Check | Rules      | Scenario and evidence                                                                                                                                                                                                                                                                                                                                                                     |
| ----- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1    | P1, P3, P6 | Scenario 1 from the page and from the tree, by the keyboard alone once: one wrong letter keeps the button off; then one DELETE with its body whole, `deletionTimestamp` read back, Deleting in the drawer, which stayed open; the four actions off. The words for a MachineSet, a MachinePool and a Machine with no owner                                                                 |
| D2    | P4, P5, P7 | Scenario 2 on `control-plane-single`; scenario 3 on `control-plane-remediating`; scenario 4, `kubectl` writing the status of the third member while the dialog is open, once to False and once to Unknown, which warns and leaves the button on. Then, with that third member deleted, its `Deleting` written as at its last hook, and another turned False: "Its control plane holds it" |
| D3    | P2, P3, P7 | Each mark set and taken off, the annotations read back, those that were there unchanged; on a Machine whose annotations `kubectl` removed; one set by `kubectl --field-manager=another-tool`, named; Escape in the open menu leaves the drawer open; the row Marks in the drawer, the tree and the panel                                                                                  |
| D4    | P4, P6     | Scenario 6; "Force remediation" on the Machine that skips it, on that of a MachinePool, and with its name typed on a target of a check, one PATCH; Enter on the item while it is off sends nothing and leaves the menu open                                                                                                                                                               |
| D5    | P8, G6, G7 | Scenario 7 with the restricted identity, on a DELETE and on a mark; a policy of the session refuses a DELETE with a sentence of its own, shown whole with the typed name kept; scenario 8, the Machine made again with its name while the dialog is open, where no DELETE leaves, and while the DELETE is held on its way: the new one is there, untouched                                |

### With the real project

In `actions-real` of SPEC-0018, on `freelens-capi-md` and `freelens-capi-mp`,
read back with `kubectl`. It takes every mark off, and leaves the numbers as
they were.

| Check | Rules      | Scenario and evidence                                                                                                                                                                                                                                                                                                                                               |
| ----- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1    | P3, P6, P7 | Scenario 1 on a worker: its uid gone, a new Machine of the same MachineSet Running after it, never two at once; Replacing on the MachineSet meanwhile. The Machine of a MachinePool likewise, whatever its provider then does written here as a fact                                                                                                                |
| R2    | P2, P7     | Scenario 5: the mark on the worker that the order would not take first, 2 to 1 through the topology, that one gone; back to 2                                                                                                                                                                                                                                       |
| R3    | P2, P6, P7 | A worker with the pre-drain hook of the scripts: Force remediation gives `HasRemediateAnnotation` with `Ready` and `Available` False, then `OwnerRemediated` with `MachineDeleting`, both shown; the hook off, it is replaced. Skip remediation on another: its name leaves `status.targets`, and comes back after "Stop skipping". A force on a skipped one is off |
| R4    | P5, P7     | With the control plane at 1: Delete off, and Force remediation from pull request 4 on. In the step of SPEC-0018, R3 that has it at 3: one member deleted, three again, `EtcdClusterHealthy` True. While it is being deleted the two others are off                                                                                                                  |

Not tried there: a quorum that is lost, which would break the cluster of the
session (D2 and U2 hold it), and the last member, which is refused.

## Pull requests

Each can be merged alone, with its documents and its checks seen failing, once
the pull request of SPEC-0018 that it names is there.

1. **Delete a worker**, after its 2, which brings the two sessions.
   `DeleteRequest`, the `uid` of the action and the `toolbar` of the two
   drawers, if no spec brought them, `machine-actions.ts`; a control plane
   Machine has no icon yet. U1, U3 for it, D1, D5, R1.
2. **Delete a member of a control plane**, after its 4, whose R3 has the step of
   R4. `memberRemovalOf` and `heldByControlPlane` with the change of SPEC-0003.
   U2, D2, R4 for Delete.
3. **Mark to go first, skip remediation**, after its 3, by which R2 scales.
   `AnnotationPatch`, the menu without Force remediation, the row Marks. D3, R2,
   R3 for skipping.
4. **Force remediation**, after 2 and 3 here. D4, R3, R4 for it. The roadmap row
   becomes Done.

## Success criteria

- From the open details of a worker: one click, its name and Enter.
- It fails if a DELETE reaches a Machine of another uid, if "a new one is made"
  is said where none is, or if a mark takes away another annotation.

## Changes to the approved specs

- **SPEC-0003**: `memberRemovalOf`, `heldByControlPlane` and `marksOf`, three
  outputs more; no health, activity or tone changes.
- **SPEC-0004**, **SPEC-0005**, **SPEC-0008**: the toolbar of the drawer, for a
  Machine. **SPEC-0008**: the row Marks in Place; the line of the held deletion
  in P6. "It writes nothing" gains a pointer here.
- **SPEC-0011**, P4 and P10: `managedFields` is read for three annotations more;
  whether etcd is managed moves to the model, with the same rule.
- **SPEC-0018**: in G7, the notification of a write whose whole effect is there
  when it is accepted, as a mark, says so and not "Asked to"; two members of `WriteRequest`, `Action.object.uid`, the read
  after a 409 of a DELETE, a `problem` with no form, the title "What can hold
  it", and the state words above.
- **SPEC-0001**, "Notes and deviations": R4.86, the new Machine comes only after
  the old one is gone, from the new template under `OnDelete`, and not for the
  last member (F5, F11); R4.84, the hooks before the end are not skipped.
- **SPEC-0007**: the toolbar and the open menu in the catalog. **ROADMAP.md**:
  the row of this spec.

## Assumptions and decisions

Decided while drafting:

- The `uid` does not prove that a member is still safe to delete, and a
  `resourceVersion` fails at every write of a status: P4 computes it again.
- Force remediation is off only for what makes it useless for certain. What an
  owner or a pause can defer is a line of the confirmation, with what the mark
  costs meanwhile (F16).

Answered on 2026-12-28, each as this spec proposed, under the delegation for M3: the last control plane
Machine is refused, but for the row `free`; a deletion that breaks etcd is
refused when proven, else warned; Force remediation asks for the name; the
Machine of a MachinePool can be deleted, the one way to replace a bad instance.

## Notes and deviations

Decided while implementing the requests and the confirmation, before the
actions, under the delegation for milestone 3 and not by the maintainer:

- **An annotation** is an `AnnotationPatch` here and a `FieldPatch` in
  SPEC-0019. Both stay: the pause is taken away alone and tests a second field,
  while a mark is set too, on an object that may have no annotations (SPEC-0018,
  "Notes and deviations").
- **The patch of a mark on a Machine with no annotations**, which is the usual
  path of a mark, since a Machine of a MachineSet has none, was measured as "What
  is written" gives it, on the real project on 2026-12-28: a `test` of
  `/metadata/annotations` with null and an `add` of the whole are a 200, and the
  same patch is a 422 with a wrong uid, and with an annotation that came
  meanwhile, which stays as it was. The `remove` of the last annotation leaves the
  Machine with none, so that the next mark takes the same path. On annotations
  that are an empty object the `test` with null is a 422.
- **A write with no uid** throws before anything leaves, a deletion as well as a
  mark: a DELETE would have no precondition, and delete whatever has the name.
- **The lines of `ALLOWED_WRITES`** and of the README come with the actions, and
  not with the requests.
- **A DELETE that is accepted** is a 2xx with the Machine, by its uid, or a
  `Status` of success, which the API server answers for an object with no
  finalizer (measured).
- **The read of a DELETE** comes after a 409, a 422, a 5xx, a 2xx that is
  neither of those, or no answer. A 404
  is `gone` with no read, and any other 4xx is `refused` with none. When the
  read finds no object, or another uid, a 409 is `gone` and the others are
  `accepted`, late.
- **The read of a mark** comes after a 422, a 5xx, a 2xx that does not hold the
  Machine, or no answer, and the rows of
  "What is written" hold in their order.
- **A deletion that is seen in the store** after an answer that did not say it:
  the plan says it as `deleting`, when the object has its `deletionTimestamp`.
  An object that left the store after such an answer is a deletion that arrived,
  and not "Gone".
- **"Changed" of a mark** has three sentences: "Somebody set this mark again
  meanwhile." for one to be taken off, "Somebody marked it meanwhile." and
  "Somebody took the mark off meanwhile.", which this spec does not give. "Use
  it" is not there when the live state is already the one asked for: nothing is
  left to do.
- **The line of a mark** shows its empty value as `""`:
  `metadata.annotations[cluster.x-k8s.io/delete-machine]: not set -> ""`.
- **The title "What can hold it"** is `othersTitle` of the plan.

Decided while implementing the deletion, under the delegation for milestone 3
and not by the maintainer:

- **One pull request for points 1 and 2** of "Pull requests": so a Machine of a
  control plane has the icon from the start, with what turns it off.
- **A Machine of another control plane.** When the KubeadmControlPlane that
  controls a Machine is not the one that its Cluster names, `memberRemovalOf`
  answers `not-known` and Delete is off: the two do not say together what would
  be left. The same holds when the Cluster names no control plane at all.
- **A control plane that is not there.** One that the Cluster names, and that
  the view read and did not find, counts as none and not as not read. The last
  control plane Machine stays refused.
- **The numbers of a proven refusal** count as healthy the members that say True
  alone. A member of which it is not known is named among those not healthy
  there, and alone in the warning of an answer that is not proven.
- **What is proven comes first.** With `components` in doubt and `etcd` proven,
  the answer is `etcd`, against the order of the table: P5 refuses what the
  conditions prove. When both are proven, or neither, the order of the table
  holds. With neither proven the warning names the members not known of both,
  since each of them can stop the deletion.
- **A member still joining** is one of which it is not known, also with a
  condition False. While there is one, `etcd` answers no even when the others
  have the quorum (F9). That is not proven, so it is a warning.
- **A Machine whose member etcd does not list** has `EtcdMemberHealthy` False
  too, with the same reason, `NotHealthy`, and only the message tells it apart
  (`controlplane/kubeadm/pkg/workload_cluster_conditions.go:133-147`). The
  project leaves it out of the quorum, and here it counts as a member that is
  not healthy. So Delete can be off, as proven, where the control plane would
  let the Machine go: a known refusal too many, since no rule reads a message. A
  member of etcd that has no Machine, which the project counts, is not seen here
  at all.
- **The last of its own.** A KubeadmControlPlane that has no other Machine
  answers `last`, even when a control plane Machine of another owner stays.
- **No line on the etcd member** while the KubeadmControlPlane is being deleted:
  it takes its hooks off then and leaves the members as they are
  (`kcp/kubeadmcontrolplane_controller.go:821-827`). None either for its only
  Machine, whose hook it takes off with nothing more (`:1530-1538`), nor for a
  Machine with no Node, whose member it can only infer (`:1590-1605`), nor when
  the Machines were not read.
- **A control plane that is replacing its Machines.** The row "has more Machines
  than it wants" is wrong for a KubeadmControlPlane that is Rolling out or
  Upgrading: with `maxSurge` 1 it stands at one more than its number, and once
  one is gone it makes another while fewer than that number are up to date
  (`kcp/update.go:131-180`). It says there "Its control plane is replacing its
  Machines, and can still make a new one." The row holds for one that is
  neither, and for a MachineSet, which counts its number alone.
- **What holds a new one back** is said only where a new one is made: the lines
  on a paused MachineSet and on a control plane that is Provisioning or Upgrading
  are not there when the MachineSet has more Machines than it wants, is being
  deleted, or was not read well enough to know.
- **The number of the words.** With one name the warning reads "whether <name>
  is healthy is not known", and with one member "of 1 member" and "of the 1
  member that stays".
- **The words on the successor.** A MachineSet or a KubeadmControlPlane that was
  read and is not there counts as not read. A MachinePool, or a control plane of
  another provider, that is being deleted gives "No new one is made."
- **The words of a write in the source.** The check of Safety takes `remove`,
  `delete` and a text with `.delete.` for a method that writes. So the offer of
  the action is `deletion`, its label `deleteLabel`, and the start of the hooks
  before the drain is a constant of the status model.
- **"What can hold it" has only what was read.** The pause of an owner and the
  upgrade of a control plane that the view did not read have no line. What was
  not read is said by the lines on the new Machine, for its MachineSet, and on
  its Node, for its control plane, unless the Machine has no Node.
- **In the tree** the index of the read holds no Cluster, so `memberRemovalOf`
  would never know the answer there. The drawer gives the icon and the stages of
  the deletion an index with the Clusters of the same read, and shows no icon for
  a Machine of another Cluster. The other sections of the Machine take that
  index too. The tree reads no drain rule, so none is chosen there by the labels
  of the Cluster.
- **The icon** is the `ToolbarIcon` of SPEC-0026, with its focus: the outline of
  every other button, and around it the ring of the icons of the host, since the
  accent of the outline is the background of the title in many themes. Its
  tooltip is shorter than its accessible name.
- **D5** is in case 67 of the restricted session.
- **At its own hook** the control plane waits for an Unknown as for a False
  (F9), so the line "Its control plane holds it" does not tell one from the
  other. The members that stay are there all the others that it controls, those
  being deleted included, as the project counts them
  (`kcp/kubeadmcontrolplane_controller.go:1530-1558`). With two that are being
  deleted, the control plane waits for one whose hook is off already to leave,
  then takes the one that began first (`:1495-1505`): the other one waits for its
  turn, and has no line.
- **A worker is never off for what is loading.** The confirmation says what is
  not known, with one more form of words: "Whether its Pods are moved first is
  not known: <what> is still loading."
- **The uid** of the DELETE is that of the Machine at the click that opened the
  confirmation, also when another has its name by then. The confirmation says
  then "The Machine is not there any more.", and nothing can be sent from it.
- **After the Machine left** the icon stays, off, with the same words, until the
  details close: the focus comes back to it from the confirmation.
- **A Machine that cannot be read again** while its details are open turns the
  icon and the button off, with "The Machine could not be read again, so what
  this rests on is not known."
- **"Force remediation is safer here"** is not said yet: it comes with that
  action.
- **R4 with three members** takes the control plane from 1 to 3 and back in a
  step of its own, until that of SPEC-0018, R3 is there to share.
  The member that goes has a pre-drain hook of the step, so that the icon of the
  two others can be read before it is gone.
- **The walk of SPEC-0007** has no entry for this confirmation: that of the
  scaling opens the same dialog, and the places of the details of a Machine show
  the icon.

Measured on a real project at `v1.15.1` on 2026-12-28, with the body of "What is
written":

- **The answers to a DELETE.** With another uid, a 409 `Conflict`, "the UID in
  the precondition (...) does not match the UID in record (...)". With the right
  one, a 200 with the Machine, its `deletionTimestamp` set and its
  `status.phase` still Running. Sent again while it goes, a 200 with the same
  `deletionTimestamp`. Once it is gone, a 404.
- **No dry run** is sent, and one would have to be `dryRun: ["All"]` in the
  body: in the query beside a body it is ignored, and the Machine is deleted
  (K1).
- **A worker with no Pod to move** was gone 3 seconds after the DELETE. The new
  one was created 1 second later, and was Available 47 seconds after the DELETE.
- **A healthy member of three**, with no Pod to move: at its hook after 0.2
  seconds, the hook off after 0.5, its etcd member gone after 1.3, the Machine
  after 5.1. The new one was created 0.3 seconds later, and had its Node 106
  seconds after the DELETE. `Available` of the control plane stayed True. From
  53 seconds on, and for four minutes, the API server of the workload cluster
  often failed its probe; the host of the test was under load, and it was not
  tried again, so this is not put down to the deletion.
- **The last member.** Nothing refuses it and nothing warns. The API server of
  the workload cluster was gone for good after 5.4 seconds, the Machine after 6.
  The new one, created 0.2 seconds later, was still Pending after 200, and only
  the log of the bootstrap controller said why. Meanwhile `EtcdClusterHealthy`,
  `ControlPlaneComponentsHealthy` and `Initialized` of the control plane stayed
  True: what told the loss was `RemoteConnectionProbe` and `Available` False on
  the Cluster, and `Available` Unknown on the control plane. So the control
  plane itself does not say that it is lost, and the refusal comes before.

For R4, with the control planes of SPEC-0018: its step R3, which has the control
plane at three too, is there now, and the case stays a step of its own all the same,
so that neither of the two fails for the other.

Decided while implementing the marks, under the delegation for milestone 3 and
not by the maintainer:

- **One pull request for points 3 and 4** of "Pull requests": so the menu has its
  three items from the start, and Force remediation has its way back.
- **"And a new one is made"** is said of Force remediation only where the Pods are
  moved first and a new Machine is made. Elsewhere the sentence ends at "as with
  Delete.", and the lines of Delete on the Pods, on the Node and on the new
  Machine follow it, as for an owner that has more Machines than it wants, for one
  that was not read, and for a control plane that is replacing its Machines.
- **Three lines of Delete are false for a forced remediation**, since a control
  plane is asked before the Pods are moved and a paused owner deletes nothing. It
  has words of its own: "Its control plane may refuse to delete it: whether <names>
  are healthy is not known.", "Its control plane is paused: it deletes nothing
  until the pause ends." and "Its MachineSet is paused: it deletes nothing until
  the pause ends." With one name the first reads "is healthy", as for Delete. Those
  on what holds the new Machine back are false too, and that a deletion goes on by
  itself with a workload cluster that does not answer (the last of these notes).
- **Several health checks can watch a Machine.** The owner remediates for the
  first by name that has no `templateRef`, and each one that has it gives a line of
  its own. The reasons of the owner turn Force remediation off only when none of
  them has a `templateRef`; beside one that has it, the reason is a line of "What
  happens then", in the place of what the owner would do, and a Machine that no
  controller owns has no such line.
- **When the owner is not the one to act**, since only checks with a `templateRef`
  watch the Machine or since the owner would refuse, "It can wait behind other
  remediations" and the lines of Delete are not said. The pause of the Machine or
  of its Cluster still is: it stops the health check too.
- **"Still loading"** counts, for a Machine of a MachineSet, its MachineDeployment
  too, which tells whether that set is the current one. It does not count the
  control plane of another provider, on which nothing rests, nor one whose kind no
  Cluster of the view names, which is never read.
- **"Nothing scales it down."** is said also by the confirmation that takes the mark
  to go first off a Machine that no controller owns.
- **A cluster that serves no MachineHealthCheck** counts as read with none, so
  "No health check watches this Machine, so nothing would act on it."
- **An owner that could not be read** turns nothing off. The lines of Delete in the
  confirmation of Force remediation say that it was not read, and Mark to go first
  says, for a KubeadmControlPlane, "Whether its control plane is removing Machines
  now is not known: if it is, its next step can delete this one, up to date or
  not.", with the name to type and with no "Nothing is deleted now". The same holds
  for one whose activities the status model cannot tell. While that control plane,
  its Cluster or the Machines of the Cluster are loading, the item is off with
  "Still loading what this rests on."
- **An owner that is being deleted** scales nothing down and remediates nothing: a
  KubeadmControlPlane waits for the workers to go, and then deletes its Machines
  (`cluster-api-v1.15.1:controlplane/kubeadm/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:320`).
  Mark to go first and Force remediation are off with "Its <kind> is being deleted,
  and all its Machines with it.", the second as for each reason of the owner, so not
  beside a health check with a `templateRef`.
- **With no health check that watches the Machine**, "Withdraw the remediation" and
  "Stop skipping remediation" say "No health check watches it now, so taking the
  mark off changes nothing until one does.", since no check judges it or looks at
  it again.
- **A KubeadmControlPlane that is not initialized** remediates with no check of its
  other Machines (`remediation.go:216`), so "Its control plane checks that it can do
  without it" is not said there.
- **A Machine that could not be read again** while the confirmation is open is a
  `problem` for every ask, also when the mark was set or taken off meanwhile.
- **A mark that somebody else set or took off meanwhile** is the state "Changed"
  of the confirmation, and not a `problem` of the plan.
- **"Is removing Machines now"** is told by the activities Upgrading, Rolling out
  and Scaling down of the KubeadmControlPlane, from the status model. Mark to go
  first asks for the name then, and when that is not known.
- **The button of the menu** is there also when the three items are off, on a
  Machine that is being deleted, so that the reason can be read. It is the opener
  of the confirmation, and has the focus back.
- **The row Marks** is not there without a mark. In the tree it ends the section
  Place of the node, which has no row Health checks.
- **"The template of its <kind> sets this mark"** rests on the last manager of the
  annotation being one of the project (F13). For a mark set by Freelens or by
  `kubectl` nothing is said.
- **"Force remediation is safer here"** is said now in the confirmation of Delete,
  for a Machine of a KubeadmControlPlane whose remediation can be forced. It is not
  there once the mark is set, nor while Delete is off, nor when the health checks
  that watch the Machine ask an external controller alone, since the control plane
  checks nothing then. Nor is it for a control plane that checks no etcd: one that
  does not manage it (`remediation.go:266,307`), that is not initialized yet, or
  that is being deleted.
- **The keys in the open menu** (H3). The host hears a key that comes from an item
  twice, on the window and on its list
  (`freelens:core/renderer/components/menu/menu.tsx:128,307-336,414`), so an arrow
  would move by two and pass the second of the three items by: the wrapper stops the
  arrows there. It knows the Escape that closed the menu as the very event that the
  host heard while it closed it, and not by a time. An open menu takes one choice, so
  an Enter that is heard twice opens one confirmation.
- **The open menu** is one entry of the walk of SPEC-0007.
- **R2 scales with `kubectl`**, on the entry of the Cluster, since the scaling
  through a topology of SPEC-0018 was not there when the step was written.
- **R3 does not wait to see Unhealthy and Remediating** in the details: the owner
  deletes the Machine 0.2 seconds after the verdict, and one that is being deleted
  has no health and names the deletion alone. The step reads the four conditions with
  `kubectl`, and in the details the two reasons, Deleting and the row Marks.
- **D3 and D4 have a namespace and a health check of their own**: the workers of
  `without-topology` have none in the fixtures. "Those that were there unchanged" is
  tried on a member of a control plane, which has two annotations.

Measured on a real project at `v1.15.1` on 2026-12-28:

- **The patch.** With `dryRun=All` both rows of "What is written" are accepted on
  the Machine that each is for, and each is a 422 that says nothing on the other. A
  Machine of a MachineDeployment had no annotation at all, one of a
  KubeadmControlPlane had one, its hook. The extension sends no dry run of a mark.
- **Mark to go first**, on the last by name of two healthy workers: nothing for 10
  seconds; then, from 2 to 1, the marked one went 1 second later. With no mark the
  first by name went, in each of the times that a MachineSet chose between two
  healthy ones; one without a Node went before one that had it.
- **Force remediation with no health check**: a 200, and no condition of health in
  40 seconds. With one, on a worker: up to 20 seconds of wait, then
  `HasRemediateAnnotation`, 0.2 seconds later `OwnerRemediated` with
  `MachineDeleting` and the deletion, the Machine gone after 4 more, and the new
  one Available 40 seconds after that.
- **Skip remediation**: within 35 seconds the health check left the Machine out of
  `expectedMachines` and of `status.targets`, and its `HealthCheckSucceeded` stayed
  True, so no condition says it: the row Marks does. With both marks nothing
  happened for 35 seconds; the skip taken off, the other one acted.

Corrected on 2026-12-31, under the delegation for milestone 3 and not by the
maintainer, after the words of the confirmations were read against the sources at
`v1.14.4` and at `v1.15.1`, which do the same here:

- **What holds a new Machine back** was said of a control plane that is Provisioning
  or Upgrading alone. A MachineSet makes none either while the topology asks for a
  version that its control plane has not got, nor while a check refuses its own version
  (SPEC-0018, F12), and a KubeadmControlPlane none while it waits for its upgrade
  (F12). `newMachineHoldOf` of `src/common/views/action-facts.ts` gives the first of
  these that holds, to Delete, to Force remediation and to the scaling.
- **The version that counts** is that of the MachineSet that makes the new Machine.
  Where its own makes none (F5), that is the current one of its MachineDeployment, and
  the line begins with "Its MachineDeployment is at".
- **A pause of that MachineDeployment** was not said, nor that of its rollouts, while
  "Once it is gone, a new one is made" was, and nobody makes it before the resume (F5).
  Each has a line now, after the pauses of the Machine and of its MachineSet, and one
  pause alone is said. There is none where its own MachineSet makes the new one, which
  goes on while its MachineDeployment is paused. Of the two pauses that of the
  rollouts was tried on a cluster, below; the other is read in the sources.
- **Provisioning** is what the check of the project reads, a control plane that reports
  no version yet (`internal/contract/controlplane.go:277-293`), and no more the
  activity of the status model. A KubeadmControlPlane has that one while any of its
  Machines comes up, and the line was there then with nothing that held a worker back.
- **A KubeadmControlPlane that waits for its upgrade** makes its first Machine all the
  same, with no check (`kcp/preflight.go:69-73`), so the line is not there for the only
  one of a control plane that is not initialized yet. One that is replacing its
  Machines has it: each step of a rollout makes the same check
  (`kcp/update.go:110-192`; `kcp/scale.go:106,164`).
- **Force remediation** had the line of Delete, that the new Machine can wait, while
  its owner deletes nothing at all (F16). It has lines of its own, above. What happens
  then is said as before, as with an owner that is paused. In Delete, "Force
  remediation is safer here" stays meanwhile: the remediation begins only later, and
  checks etcd before the Pods are moved then too.
- **The wait for the volumes** (F3) was not said. It has a line where a Pod can stay on
  the Node: after a drain with no limit none does, and the line of the drain says what
  holds it. ", and goes on" is said only where the volumes are not waited for.
- **A workload cluster that does not answer** holds that wait too, so the line is there
  also for a Machine that is excluded from the drain, and it says "for as long as that
  lasts" only while one of the two waits has no limit. The section Deletion and the
  confirmations take the limits and the annotations from one function, `nodeWaitOf` of
  `src/common/views/machine-details.ts`.
- **A hook before the drain** was said also where the Node is not touched, and there the
  deletion does not wait for it (F2).
- **What is not read has no line**: the annotation of a bootstrap template, the gate and
  the flag of the controllers that turn a check off, for which the words say "can
  wait"; and an infrastructure machine that is gone or being deleted, with which neither
  the drain nor the volumes are waited for (`machine_controller.go:708-710,730-732`).

Seen on the real project on the same day, at `v1.15.1` in Freelens 2.2.0, by a script
that is not in the repository. It wrote down each confirmation, confirmed, and watched
the Machines for 45 seconds:

- **The rollouts paused halfway**, under `OnDelete`: the Machine of the older
  MachineSet that was deleted went, and no new one came before the resume.
- **Two versions that do not go together**, a MachineSet at v1.36.4 beside a control
  plane at v1.37.0. After Force remediation the Machine stayed, with an
  `OwnerRemediated` that is False and names two checks, `KubeadmVersionSkew` and
  `ControlPlaneVersionSkew`. After Delete it went and no new one came: `ScalingUp` of
  its MachineSet said "Blocked because", and the same two.
- **An upgrade that the control plane waits for**, held by the annotation of a hook:
  after Delete no new one came either, blocked by `ControlPlaneIsStable`, since the
  KubeadmControlPlane "has a pending version upgrade to v1.37.0".

Corrected on 2026-12-31, after a second reading of the changes of that day, by a
decision of the implementation and not of the maintainer. Read in the sources at both
releases, which do the same; the first two were seen on a cluster later, which corrected
them again, below:

- **A workload cluster that does not answer** can hold a deletion for as long as that
  lasts also when each wait has a limit, by the hook of a KubeadmControlPlane (F8) or by
  a deletion of the Node with no limit (F3). The confirmation said "until these limits
  are over", and nothing at all of a member with neither of the two waits.
- **An older MachineSet whose version a check refuses** makes no new Machine, and never
  will (F5). The confirmation said that it makes one, once the versions are the same. It
  says now what it says of a MachineSet that makes none: the version and the pauses that
  count are those of the current MachineSet and of its MachineDeployment.
- **"with its Pods already moved"** was said also of a Machine whose Pods are not moved,
  since it has no Node or is marked not to be drained.

Corrected on 2026-12-31, by a decision of the implementation and not of the
maintainer, after the lines above were read in the app beside what the real project
did, at `v1.15.1` in Freelens 2.2.0:

- **A limit with a workload cluster that does not answer.** The confirmation said that
  the deletion can wait until the limits are over. A Machine with 10 seconds for the
  Pods and 10 for the volumes was still there after 4 minutes and went once its cluster
  answered again, 4 minutes and 35 seconds after its deletion. The controller had come
  back to it three times in the first 3 seconds, and then no more (F3).
- **The new Machine of a rollout halfway.** With the older Machines at a version that a
  check refuses, and a new one that never started, nothing took the place of the older
  one that was deleted, in 45 seconds: the older MachineSet went on asking for 2 with 1,
  and the current one for the 1 that it had (F5). The confirmation said that a new one
  is made, and nothing of the wait: it has a line now.
- **The last older Machines of a rollout** have no new one in their place, since the
  current MachineSet asks for all of them by then (F5): with 1 Machine to have, that is
  the whole of a rollout. The confirmation said there too that a new one is made. Read
  in the sources, and held by the unit cases.

The new sentences were then read in the app the same way:

- halfway, with a new Machine that took 100 seconds to start, the confirmation said that
  the new Machines are not all available. The number of the older MachineSet went from 2
  to 1, and that of the current one from 1 to 2, within 5 seconds of the moment in which
  that Machine was available, 112 seconds after the deletion;
- with 1 Machine to have, it said "No new one is made: its MachineDeployment has more
  Machines than it wants." In the 45 seconds after the older one was gone none came;
- with a workload cluster that never answered again, on a Machine with 10 seconds for
  each of the three waits, it said "The workload cluster does not answer: the deletion can
  wait well past these limits, then it goes on by itself." Another with the same limits,
  deleted there, went by itself after 31 minutes and 43 seconds. Its controller had come
  back to it after 13, 22 and 32 minutes, and each time found one limit over and went on
  to the next wait. One with no limit for the deletion of its Node was still at that wait
  then (F3).

Read the same way on that day, and left as they were:

- **A forced remediation that is one too many for its health check** (F15). With a check
  that allows no unhealthy Machine the confirmation said that it then starts no
  remediation at all, this one included. The Machine was unhealthy 24 seconds later, and
  still there after a minute, with no `OwnerRemediated`. With the mark withdrawn it was
  healthy again in 14 seconds.
- **One that waits behind another** (F16). With `maxInFlight` at 1, and a first Machine
  that a hook held, the second had `OwnerRemediated` False with `RemediationDeferred`,
  which its details show. Both were gone 7 seconds after the hook was.
- **A control plane of three halfway through a rollout** (F8, F14). After the deletion of
  an old member, with one new Machine still starting, the control plane made another as
  soon as that one was ready: it "can still make a new one". The new member that was then
  marked to go first was deleted at the next step, a minute later, with two old ones
  still there: "up to date or not".

Corrected on 2027-01-01, by a decision of the implementation and not of the
maintainer, after a reading of these words by somebody who had not written them, in
the sources at both releases, which do the same:

- **Whether a new one is made** was told by all the Machines of the MachineSet, those
  being deleted included. So after a scale down, for as long as the Machine that went
  was draining, the confirmation of the one that stays said that no new one is made:
  one is, since the MachineSet has it as one of its number. It is told by those that
  stay now, and a line of "What can hold it" says that the new one can wait for the
  others (F5). In a rollout that is not so of every older MachineSet: where the rollout
  takes one off its number meanwhile that one makes none, and the confirmation says so of
  it alone, since the current one can make one of its own then. Where
  it depends on what the rollout does before the old one is gone, it says that one is
  made unless the rollout goes on first.
- **The last older Machine of a rollout** was said to have nothing in its place as soon
  as the current MachineSet asks for all of them, also while that one has not made its
  own yet, as when the control plane of a Cluster with no topology is upgraded together
  with it: with 1 Machine to have, somebody was told that the only worker is one too
  many. It is said now only once the current one has them (F5), and until then what
  holds that one back is said instead, and that alone: its own Machines that are being
  deleted, which had no line, and no pause of the MachineDeployment or of the older
  MachineSet, for which it does not wait.
- **The other members of a KubeadmControlPlane** that are not healthy keep it from
  making a new one in the place of one that somebody deletes (F12), and nothing said
  it, while the confirmations of the scaling and of the restart did. A line names them
  now. It is not there for Force remediation, after which the control plane asks for
  less. `notReadyForAnother` of the status model says which they are.
- **An older Machine under `OnDelete`** was said to be on its way to be replaced, as
  the reason why its remediation cannot be forced. Nothing replaces it by itself there,
  and the reason says so.
- **A pause of the current MachineSet**, where that one is to make the new Machine, had
  no line, although the note on an older MachineSet above says that it counts.
- **Force remediation with a workload cluster that does not answer** said, where each
  wait has a limit, that the deletion then goes on by itself. It does not begin at all:
  the health check needs that cluster before it judges any Machine
  (`reconcilers/machinehealthcheck/machinehealthcheck_controller.go:262-274`).
- **Not said**: that a KubeadmControlPlane makes no new member either while its
  `CertificatesAvailable` is not True (`kcp/scale.go:111-119`), as after somebody
  removed a Secret of its certificates. No confirmation of the extension says it.

The words on the new Machine of an older MachineSet were then compared with a model of
the two controllers, kept out of this repository, over the states in which a rollout
comes to rest: all those with up to 5 Machines, also with its rollouts paused or the
whole MachineDeployment; those with up to 4 after somebody also changed the number or
deleted a Machine, once, and those with up to 3 after two such changes, also with one of
the two MachineSets paused by itself. None says the contrary of what always happens
there, but in a few states with a current MachineSet that is paused by itself. Where the
rollout can take the number first, no state says that one is made without saying so.
Some say so where it cannot, most of them with the current MachineSet paused by itself.
Where the words say that none is made and it depends on which of two Machines goes
first, they take it that the one that was being deleted already does, but in a few
states.

Some of them were then read in the app, at `v1.15.1` in Freelens 2.2.0 on the same day, by
scripts that are not in the repository:

- with 2 Machines scaled to 1 and the first held by a hook, the confirmation of the
  other said "Once it is gone, its MachineSet makes a new one." and "Other Machines of
  its MachineSet are being deleted already: the new one can wait until they are gone
  too." It was gone after 4 seconds. No new one was there for the minute that the hook
  stayed, and one was within 24 seconds of its removal;
- with 3 members of a control plane, of which one had just been made again, the
  confirmation of another said "Its control plane makes a new one only once its other
  Machines are healthy." with the name of that one. 6 seconds after the deletion the
  `ScalingUp` of the KubeadmControlPlane was waiting for its components and for etcd to
  become healthy, with 2 members of 3. The new one came after 26 seconds, with the other
  two ready;
- with a workload cluster that did not answer, the confirmation of a forced remediation
  said that its health check is held back: "The workload cluster cannot be reached: no
  target is judged." For a minute and a half after it the Machine was as before, with no
  `OwnerRemediated`. It was found unhealthy and deleted within 30 seconds of the moment
  in which the cluster answered again;
- with 1 Machine to have, at the last step of a rollout and with the new Machine not
  available yet, the confirmation of the older one said "Once it is gone, its MachineSet
  makes a new one." Another older one was there 5 seconds after the deletion, and went
  once the new one was available;
- with 2 Machines to have, at the same step, one of the two older ones held by a hook as
  it was being deleted and the new one still starting, the confirmation of the other said
  the same. 15 seconds after the deletion the new Machine was available and the number of
  the older MachineSet went to 0: none was made, then or once the hook was gone. The
  words "unless the rollout goes on first" come from there. They were not seen on a
  cluster: the unit cases hold them;
- with 1 Machine to have, at v1.36.4 beside a control plane at v1.37.0, the rollouts
  paused and the new Machine held by a hook as it was being deleted, the confirmation of
  the older one said "Once it is gone, a new one is made from the new template of its
  MachineDeployment." and "Other Machines of its MachineDeployment are being deleted
  already: the new one can wait until they are gone too.", and nothing of the pause. None
  was there for the 45 seconds that the hook stayed, and one was 5 seconds after its
  removal, with the rollouts still paused;
- under `OnDelete`, the entry Force remediation of an older Machine was off, with "The
  strategy of its MachineDeployment is OnDelete: a Machine is replaced only when
  somebody deletes it."

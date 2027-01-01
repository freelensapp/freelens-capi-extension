# SPEC-0025: Upgrading a Cluster, with its plan and a preview

- **Status:** Approved
- **Milestone:** `M3` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.15.1`, commit
  `b56eefae9e83115018d55dcd0e449a9322545f92`, and `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, for what differs
- **Freelens:** 2.2.0, tag `v2.2.0`, commit `29ebe74`
- **Dependencies:** [SPEC-0018](SPEC-0018-ground-rules-and-scaling.md) (the
  ground rules G1 to G12, the module that writes, the shared confirmation),
  [SPEC-0012](SPEC-0012-cluster-classes.md) (P11, P12),
  [SPEC-0003](SPEC-0003-status-model.md),
  [SPEC-0001](SPEC-0001-reconnaissance.md) (A3, A10, A11)
- **Approval:** Approved on 2026-12-28 under the maintainer's delegation for the
  work inside M3 (SPEC-0018), after an independent review applied in full and a
  last one over SPEC-0024 to SPEC-0026 together, with what was measured the same day

This feature writes to the cluster. "G" and a number is a ground rule of
SPEC-0018; what its shared confirmation does already is not said again here.

## Goal

Who runs a Cluster made from a ClusterClass asks for a newer Kubernetes in the
place where its version is written, and sees before the click, which cannot be
taken back, the versions that each part goes through, what is replaced, and what
would hold the upgrade halfway.

## Upstream reference

A functional reference only: no code, style or text is copied. The book upgrades
a managed topology with a JSON patch of one field, `spec.topology.version`
(`docs/book/src/user/guide/configuration/cluster-class/operate-cluster.md:26-31`).
No command of the project shows the plan before the change (SPEC-0001, R4.105).

## Scope

Included: the upgrade of one Cluster with a managed topology, its plan computed
from the ClusterClass, the preview by parts, and what the views say afterwards.

Excluded, and where it goes:

- a Cluster with no topology: its control plane and each MachineDeployment take
  the version, with new templates of their provider, as several writes in an
  order in time (`docs/book/src/user/guide/lifecycle/upgrades.md:14-66`), which
  is no G1. Its details say nothing of an upgrade;
- a lower version, which the project refuses (F1), and the annotation that lifts
  the refusal (G9);
- deferring a part, holding the sequence, how many parts go at once, and the
  version of a single pool: an edit of the topology;
- another ClusterClass, the versions of the providers, several Clusters at once
  (G11), and stopping an upgrade, which is the pause of SPEC-0019.

## The host and the project, as read

Paths are of the project at `v1.15.1`, read in the sources; "measured" is
measured on a real project on 2026-12-28, the versions by dry runs. `webhook` is
`core/webhooks/admission/cluster.go`, `plan` and `desired` are `upgrade_plan.go`
and `desired_state.go` of `exp/topology/desiredstate/`. The host adds nothing to
H1 to H10 of SPEC-0018.

- **F1.** A lower version is always refused, also before a Machine moved
  (webhook:486-493). So a version that was accepted and that the controller
  cannot carry out stays, and a third one is refused until every part has it
  (F2): only the annotation of G9 leads out.
- **F2.** The webhook refuses a change of version while the hook
  AfterClusterUpgrade is pending, while the control plane has another version,
  is being provisioned or upgrades, and while a MachineDeployment or a
  MachinePool of the topology has another version or a Machine at one, a
  deferred one included (webhook:525-556, 561-727).
- **F3.** With MachinePools in the topology it asks the workload cluster for
  their Nodes, and refuses when it cannot reach it (webhook:679-685).
- **F4.** It looks neither at a pause, nor at a health, nor at a rollout, nor at
  the annotations of F11. A paused Cluster takes the version (measured), and the
  topology controller returns early
  (`core/reconcilers/topology/cluster/cluster_controller.go:314-317`): with F1,
  the version is locked in and starts at the resume.
- **F5.** A class that lists `spec.kubernetesVersions` allows those alone, as
  the same text (webhook:1486-1493; measured). One with neither a list nor an
  extension for the plan allows up to the next minor (webhook:467, 495-509;
  measured). A class that is not there refuses (webhook:325-334); one that is
  not reconciled only warns, after about 4 seconds (measured for a creation).
- **F6.** Who makes the plan: the extension of
  `spec.upgrade.external.generateUpgradePlanExtension`; else the list of the
  class; else the version asked, in one step (desired:121-135). An extension is
  asked by the controller alone, after the write (plan:449-509).
- **F7.** From the list, the control plane takes the last version of each minor
  after its own, up to the one asked; a higher patch of its own minor is a step
  only when the version asked has that minor (plan:361-432). It never skips a
  minor (plan:189-192). The workers take the version asked, and before it a stop
  at each third minor after their own, at the version that the control plane
  takes there (plan:214-234).
- **F8.** The webhook orders versions with no regard to pre-releases and build
  metadata (webhook:487), so it accepts (measured) two changes that the
  controller cannot plan: one to a version that comes before the present one by
  these alone, as from `v1.36.4` to `v1.36.4-rc.1` (plan:183-187); and, with a
  list, one that changes the build metadata alone, since the list is read with
  no regard to them and gives no step (plan:384-389, 196-199). With no list the
  second works.
- **F9.** The control plane goes first at each step, and waits at a stop of the
  workers until all of them have it, a deferred one included (desired:636-657).
  Then as many MachineDeployments, and as many MachinePools, go at once as the
  annotation `upgrade-concurrency` says, 1 when it is not set (SPEC-0012, fact
  12). A part that waits gets no other change either: the topology writes it
  with the version (SPEC-0018, F8). And until a MachineSet has the version of
  the control plane it makes, by default, no new Machine (SPEC-0018, F12): one
  that is lost is not replaced, for as long as its part is deferred.
- **F10.** Every step of the control plane replaces every one of its Machines. A
  kubeadm control plane does it one at a time, the new one first with `maxSurge`
  1, the default, the old one first with 0
  (`controlplane/kubeadm/reconcilers/kubeadmcontrolplane/update.go:110-192`),
  and only while its Machines, its etcd and its components are healthy
  (`preflight.go:62-207` beside it): it can stop halfway. Under `OnDelete` a
  MachineDeployment replaces a Machine only when somebody deletes it
  (`core/reconcilers/machinedeployment/machinedeployment_rollout_ondelete.go:34-78`),
  and counts as upgrading until none is old
  (`internal/topology/check/upgrade.go:34-66`).
- **F11.** An annotation that starts with
  `before-upgrade.hook.cluster.cluster.x-k8s.io` holds the start, only with the
  gate RuntimeSDK on (`exp/topology/desiredstate/lifecycle_hooks.go:42-70`;
  desired:685), and no API tells a gate (A10).
- **F12.** `workers.machineDeployments[].version` and `machinePools[].version`
  are new in `v1.15`, behind a gate that is off by default. The types say that
  such a part is upgraded by that field alone; no code out of the webhooks reads
  it, and the controller gives the part the version of the topology
  (`api/core/v1beta2/cluster_types.go:913-930`; desired:1118, 1456).
- **F13.** The webhook of a KubeadmControlPlane validates the whole object at
  each update
  (`controlplane/kubeadm/webhooks/admission/kubeadmcontrolplane.go:123-249`), so
  an object that it would refuse stops an upgrade that the Cluster accepted.
  Measured, with a number of replicas that this webhook refuses: the Cluster
  took it, `TopologyReconciled` was False with `ReconcileFailed` and the words
  of the webhook after 0.3 seconds, and the workers waited too. A
  KamajiControlPlane passes, and its tenant can refuse later: the fixture
  `kamaji-version-refused` holds that state.
- **F14.** The steps left are in `status.controlPlane.upgradePlan` and
  `status.workers.upgradePlan`, also while a hook holds the start
  (`core/reconcilers/topology/cluster/status.go:46-72`; desired:121-139).
  Measured, one step: for 9 seconds, after the control plane had its version.
- **F15.** What the class changes with the version (images, configuration) is in
  its patches, which this extension does not evaluate (SPEC-0012, "Scope"). No
  object of the API says whether a version exists (the webhook takes one that
  does not: measured), whether a machine image has it, how long a step takes, or
  whether Machines are updated in place.
- **F16.** While the only Machine of a KubeadmControlPlane is replaced, the
  Cluster has `Available` False (measured with a restart: some 45 seconds).
- **F17.** At `v1.14.4` the plan and the refusals are the same, without the
  field of F12; the gate ClusterTopology is off by default there, on at
  `v1.15.1`.

## User scenarios

1. **One minor up.** Given a healthy Cluster at `v1.36.4` whose class lists no
   version, when the user presses Upgrade in the row Version asked, types
   `1.37.0`, reads the plan, ticks the box and presses "Upgrade to v1.37.0",
   then one PATCH of the Cluster writes `v1.37.0`, one notification says that it
   was asked, and the section Topology shows the upgrade until every part has
   the version.
2. **Two minors, by the list of the class.** Given `v1.35.2` and a class that
   lists `v1.35.2`, `v1.36.3`, `v1.36.4` and `v1.37.0`, when the user chooses
   `v1.37.0`, then the plan says: control plane `v1.36.4`, control plane
   `v1.37.0`, workers `v1.37.0`.
3. **A paused Cluster.** Given one, when the user reaches Upgrade, then it is
   off and says why, and nothing opens. When the pause comes over an open
   confirmation, its button turns off, with the same words.
4. **An upgrade that is not finished.** Given a deferred MachineDeployment still
   at the earlier version, when the user reaches Upgrade, then it is off and
   names what the Cluster still waits for.
5. **A refusal of the control plane.** Given a policy that refuses the version
   on the control plane, when the user chooses it, then the confirmation shows
   the words of the refusal, its button stays off, and the Cluster is not
   written.
6. **A refusal of the write.** Given a Cluster with a variable that its class no
   longer takes, when the user confirms, then the words of the webhook are in
   the confirmation, which stays open, and the version is the one of before.
7. **No permission.** Given a user who may only read, when they press Upgrade,
   then they can read the plan, the confirmation says which permission is
   missing, and its button is off.

## Requirements

| ID      | Contract                                                                                                                                                                                                                                                                                                                       | Check          |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------- |
| **P1**  | The button "Upgrade" ends the row Version asked of the section Topology of a Cluster, in the three places of that section (SPEC-0012, P11). It is not there without a topology or while the Cluster is being deleted. A deletion that begins while the confirmation is open is its `problem`: "This Cluster is being deleted." | U3, D1         |
| **P2**  | The button is off, and says why (as P4 of SPEC-0018), in the cases of the table "When the button is off", the first that holds. A case that begins, or is learned, while the confirmation is open is its `problem`, with the same words                                                                                        | U2, U3, D3, D4 |
| **P3**  | The form: with a list in the class, one choice among its versions that come after the present one by their numbers and pre-release, build metadata left out (F8), in the order of the list, chosen already when it is one alone; else a text field. What the form refuses: the table "What the form refuses"                   | U2, U3, D1, D2 |
| **P4**  | One PATCH of `spec.topology.version` of the Cluster, with the proofs of G2, and no other write ("The requests")                                                                                                                                                                                                                | U4, D1, R1     |
| **P5**  | The plan is computed by the extension by F6 and F7, for this dialog alone, and its heading says so. With an extension in the class, or a class that could not be read ("The class"), no step is shown and the dialog says why. A plan that the rules of F7 refuse is a refusal of the form                                     | U1, D2, R2     |
| **P6**  | The preview has a row for each part: its version of now, the number of its Machines with their names folded behind it, the steps that replace them and how. What cannot be known (F15) is said in one line                                                                                                                     | U2, U3, D1, D2 |
| **P7**  | When the first step is known and the control plane was read, a dry run of G10 writes it in `spec.version` of the control plane object that the Cluster names, 500 ms after the last change of the form (F13). With no such check, "Look at this first" says so                                                                 | U2, D6, R3     |
| **P8**  | What can hold the upgrade is said first, in the tone of a warning, and refuses nothing: the table "Look at this first"                                                                                                                                                                                                         | U2, D2         |
| **P9**  | No name is typed: an upgrade replaces Machines and takes none away for good. A check box, "I know that this cannot be taken back.", turns the confirming button on. A change of the version of now or asked, of a step or of a line of "Look at this first" clears it                                                          | U3, D1         |
| **P10** | After the write: the notification of G7, then the rows of an upgrade of SPEC-0012, P12, from the model as it is. No state is added to SPEC-0003, and the preview is not kept                                                                                                                                                   | U3, D1, R1     |
| **P11** | A refusal is shown as it came (G7), and none is parsed. Those known are in "The refusals"                                                                                                                                                                                                                                      | D5, R3         |
| **P12** | The permission: `patch` on that Cluster; for P7, `patch` on that control plane too; `get` on the ClusterClass that the Cluster names, when the view did not read it                                                                                                                                                            | D7             |

## Design

### The words of the button when it is off

"Paused", "provisioning" and "an upgrade is on" are the answers that the section
has already: the activities of the model and the upgrade of SPEC-0012, P12.

| When the button is off                                                                                    | Its words                                                                                                                                                                                     | Rests on |
| --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| The Cluster is paused, by its field or its annotation                                                     | "This Cluster is paused. It would take the version, start nothing, and could not go back to v1.36.4. Resume it first."                                                                        | F1, F4   |
| Its control plane is Provisioning                                                                         | "The control plane is still being created."                                                                                                                                                   | F2       |
| An upgrade is on, every part is "done", and AfterClusterUpgrade is among the pending hooks of the section | "Every part has v1.37.0, and the Cluster still waits for its hook AfterClusterUpgrade. Another version can be asked after it."                                                                | F2       |
| An upgrade is on, in any other case                                                                       | "The upgrade to v1.37.0 is not finished. Another version can be asked once every part has this one." and, for each part that an annotation keeps back, "md-1 waits: its upgrade is deferred." | F2       |
| An entry of the topology has a `version` of its own                                                       | "md-0 has a version of its own, which this release of Cluster API accepts and does not follow: the upgrade would take md-0 along."                                                            | F12      |
| The class was read, and is not there                                                                      | "Its ClusterClass is not there, and no version can be asked without it."                                                                                                                      | F5       |
| The class lists no later version                                                                          | "The class lists no version after v1.37.0."                                                                                                                                                   | F5       |
| The version of now is no semantic version                                                                 | "The version of now cannot be compared with another."                                                                                                                                         | F8       |
| The Cluster, its class or its parts are still loading                                                     | "Still reading its parts."                                                                                                                                                                    |          |

### What the form refuses

The text field is empty as it opens, and takes a version with or without its
"v", which is added: what is written always has it. Its hint: "After v1.36.4, up
to v1.37."; with an extension, "After v1.36.4."; with a class not read, "After
v1.36.4. Which versions the ClusterClass allows is not known here."

| Typed                                                                         | Its words                                                           |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Nothing, or no whole semantic version (F5 parses strictly, webhook:401)       | "Write the whole version, such as v1.37.0."                         |
| The version of now                                                            | "It is the version of now."                                         |
| One that comes before, a pre-release of the present one included (F8)         | "It comes before v1.36.4, and a version cannot go back."            |
| Another build metadata alone, with a class not read (F8)                      | "Whether the class allows this is not known: it could not be read." |
| More than one minor up, with a class that has neither a list nor an extension | "At most one minor at a time: up to v1.37."                         |

Two versions are compared by `compareKubernetesVersions` of
`src/common/parsers/kubernetes-version.ts`, which orders them as the project
does. "Unordered", build metadata that differ by words, passes in the text field
(F8). A choice of the list whose plan would skip a minor is off, with "The class
lists no version of v1.36, and a control plane takes one minor at a time."

### The class

A ClusterClass that the view did not read, as one in another namespace that the
filter does not select (SPEC-0004, P2 and P31), is read by its name as the
dialog opens: one GET, by the module of G8, so that a refusal gives no
notification of the host (SPEC-0018, H2), and no watch. Until it answers the
button is off, with "Reading the ClusterClass." (`waiting`, of SPEC-0026). A 404
is a class that is not there, any other failure, or 5 seconds, one not read.

### The confirmation

```text
 Upgrade Cluster md
 Namespace   default
 Written in  management

 Version     ( ) v1.36.3   ( ) v1.36.4   (o) v1.37.0      v1.35.2 now

 What is written
   PATCH Cluster default/md
   spec.topology.version: v1.35.2 -> v1.37.0
 Look at this first
   ! md-1 stays at v1.35.2: its upgrade is deferred. Until that annotation is
     removed the upgrade is not finished, no other version can be asked, and a
     Machine of it that is lost is not replaced.
 The plan, computed here from the objects of now
   1  Control plane   v1.36.4
   2  Control plane   v1.37.0
   3  Workers         v1.37.0

   Part                      Now      Machines  What happens
   KubeadmControlPlane md-x  v1.35.2  > 3       Replaced at steps 1 and 2, one
                                                at a time, each new one first
   MachineDeployment md-0    v1.35.2  > 12      Replaced at step 3, max surge 1,
                                                max unavailable 0
   MachineDeployment md-1    v1.35.2  > 2       Stays: its upgrade is deferred
   Not known from here: whether v1.37.0 exists and a machine image has it, how
   long it takes, whether an extension holds a step, whether a Machine is
   updated in place, and what the class changes with the version.
 What happens then
   Each step waits for the one before. The workers go one MachineDeployment at a
   time.
   A Node is drained before its Machine goes: what runs there moves to other
   Nodes, and a Pod that may not move can hold the upgrade there.
   Until its turn a part gets no other change of the topology, and a
   MachineDeployment makes no new Machine: one that is lost is not replaced.
 What is not undone
   The version cannot go back to v1.35.2, not even before the first Machine is
   replaced. If the control plane cannot reach v1.37.0 the upgrade stops there,
   and no other version can be asked. A pause of the Cluster stops the upgrade
   where it is, and takes nothing back.

 [ ] I know that this cannot be taken back.
                                      [ Cancel ]  [ Upgrade to v1.37.0 ]
```

It is the shared confirmation. "Look at this first" is a section of the member
`lists` of `ActionPlan` with the tone of a warning. SPEC-0026 defines it, and
`waiting`; the first of the two specs to be implemented brings both.
`ActionPlan` gains three members more, each optional, for any later spec:

| Member                                          | What it draws                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `preview: ComponentType`                        | A part of its own after the `lists`, in an `ErrorBoundary` with the address of the object as its key                                                                                                                                                                                                                                                        |
| `acknowledge: { label: string; of: string }`    | A check box over the buttons, the `Checkbox` of the host. `of` is the text of what is acknowledged, here what P9 names: another text clears the box. A state "To acknowledge" stands after "Name to type": "Tick the box to go on.", the button off                                                                                                         |
| `checkWords: { checking, refused, notChecked }` | The three sentences of SPEC-0018 on the control plane, which say "number" there. Here: "Checking the version with the control plane. Nothing is written."; "The control plane would refuse this. Nothing was written."; "Not checked with the control plane:" and why, "If it refuses v1.36.4, the upgrade does not start, and the version cannot go back." |

- **The steps.** One line for each, the control plane before the workers at the
  same version, as F9 orders them; with no workers, the control plane alone.
  With an extension: "The class asks an extension for the steps: they are known
  once the upgrade starts."; with a class not read: "The steps are not known:
  the ClusterClass could not be read."
- **The parts** are those of the table Parts, in its order, with its words for
  one with no object or not read. The number is that of the Machines that the
  view read, else `spec.replicas` with no names, folded by the `Disclosure`.
- **What happens** to a part: for a KubeadmControlPlane, "Replaced at steps 1
  and 2, one at a time, each new one first", or "each old one first" with
  `maxSurge` 0; for another control plane, "Its provider upgrades it in its own
  way.", with the steps; for a MachineDeployment, its limits in the words of its
  section Rollout, or, under `OnDelete`, "Waits for you to delete its
  Machines."; for a MachinePool, "Its infrastructure provider replaces its
  machines."; for a part that `defer-upgrade` or `hold-upgrade-sequence` keeps
  back, "Stays:" and which.
- **What happens then.** The line on the drain stands only when Machines of a
  KubeadmControlPlane or of a MachineDeployment are replaced, as in SPEC-0018;
  that on lost Machines only with a MachineDeployment. With a
  KubeadmControlPlane of one Machine: "The control plane has one Machine: while
  it is replaced the Cluster can be shown as not available." (F16)
- **The workers go** by the concurrency of the Cluster, each kind counted apart:
  "one MachineDeployment and one MachinePool at a time", the kinds that it has.
- **Who else writes this version** has a line only for the last manager of the
  field that G3 names: "<manager> wrote this version last. Change it there too:
  otherwise it goes on asking for v1.35.2, which is refused."
  `managed-fields.ts` follows the keys to `f:topology`, `f:version` alone.

| Look at this first, when                                                            | Its words                                                                                                                                                                                                  | Rests on       |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| The control plane is not Healthy                                                    | "The control plane is <health>. It replaces a Machine only while the others are well, so the upgrade can wait, or stop halfway."                                                                           | F10            |
| It is Rolling out, Scaling or Remediating                                           | "The control plane is <rolling out> already: the upgrade adds to it."                                                                                                                                      | F4             |
| A part of the workers is not Healthy                                                | "<name> is <health>: its replacement can stop, and what comes after it waits."                                                                                                                             | F9             |
| A part is paused by itself, or the rollouts of a MachineDeployment are              | "<name> is paused: it replaces nothing until its pause ends, and what comes after it can wait until then."                                                                                                 | SPEC-0003, P33 |
| The same, of one of the workers with no Machine, or kept back by an annotation too  | In its place: "<name> is paused: it replaces nothing until its pause ends."                                                                                                                                | F2, F9         |
| `TopologyReconciled` is False and weighs as a failure                               | "The topology of the Cluster is failing, as the row Reconciled says. The version would be taken, and nothing starts until that is solved."                                                                 | F1             |
| The topology has MachinePools, and the model marks the workload cluster unreachable | "The workload cluster is not reached, and with MachinePools Cluster API refuses an upgrade then."                                                                                                          | F3             |
| The class has an extension for the plan                                             | "Nothing checks v1.37.0 before the write: the class asks its extension for the steps after it. If the extension or the control plane refuses, the upgrade does not go on, and the version cannot go back." | F1, F6         |
| The class, or the control plane, was not read                                       | "Not checked with the control plane: <the ClusterClass> could not be read. If it refuses v1.37.0, the upgrade does not start, and the version cannot go back."                                             | F1, F13        |
| A part is kept back by an annotation                                                | The words of the mock, the lost Machine for a MachineDeployment alone; with a stop of the workers before the last step, also "The control plane waits for it at v1.38.1."                                  | F2, F9         |
| A MachineDeployment replaces its Machines under `OnDelete`                          | "<name> replaces a Machine only when you delete it. The upgrade is not finished before."                                                                                                                   | F10            |
| An annotation of F11 is there                                                       | "The annotation <key> can hold the start until somebody removes it."                                                                                                                                       | F11            |
| The annotation of G9 is there                                                       | "The annotation <key> turns off the checks of Cluster API on this version."                                                                                                                                | F1             |

Several parts in one case share a line, three names and "and 4 more".

### The requests

The write, by `sendWrite`; the values are examples:

```text
PATCH /apis/cluster.x-k8s.io/v1beta2/namespaces/default/clusters/md
content-type: application/json-patch+json

[
  { "op": "test", "path": "/metadata/uid", "value": "<uid>" },
  { "op": "test", "path": "/spec/paused", "value": null },
  { "op": "test", "path": "/spec/topology/version", "value": "v1.35.2" },
  { "op": "replace", "path": "/spec/topology/version", "value": "v1.37.0" }
]
```

The check of P7, by `checkWrite`: the first step of the plan, on the control
plane of `spec.controlPlaneRef`, at the version that the view read it:

```text
PATCH /apis/controlplane.cluster.x-k8s.io/v1beta2/namespaces/default/kubeadmcontrolplanes/md-x?dryRun=All
content-type: application/json-patch+json

[
  { "op": "test", "path": "/metadata/uid", "value": "<uid>" },
  { "op": "add", "path": "/spec/version", "value": "v1.36.4" }
]
```

- The Cluster has no dry run: its real request is refused as harmlessly (G10).
  The control plane has one because its refusal would come after a write that
  cannot be taken back (F1, F13). It covers the first step, with nothing of what
  the class changes with it: a later one is two minors away for the webhook of
  the control plane, which would refuse it for that alone
  (`kubeadmcontrolplane.go:645-660`).
- `/spec/paused` is a guard with the value read, null when it is not set, so
  that a view that is late locks no version in (F4). A pause by the annotation
  is not tested: a `test` under annotations that are not there fails (measured).
- The answer of the check holds the kubeadm configuration of the control plane:
  only its code and, for a refusal, its message leave the module (A3).
- `ALLOWED_WRITES` gains `/spec/topology/version` of `clusters`, and, marked as
  a check alone so that `sendWrite` throws on it, `/spec/version` of the control
  planes that its lines for `/spec/replicas` admit, under the same limits.

### After the write

The notification: "Asked for Kubernetes v1.37.0 for Cluster md. The section
Topology of its details shows how far it is."; late: "The cluster has the
version: v1.37.0 is asked for Cluster md."

| Then                                    | What the user sees, all of it from SPEC-0012, P11 and P12, and SPEC-0003                                                                                                                                                                             |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| At once                                 | Version asked `v1.37.0`; the rows of the upgrade, since the parts ask another version; Upgrade off, "not finished"                                                                                                                                   |
| The controller has answered             | The activity Upgrading, Blocked when a hook or an annotation holds it; "Still to apply", the steps left, now of the project; each part "in progress", "at the step", "done" or "not yet"; the message of the project, line by line, under Reconciled |
| The control plane, or the plan, refuses | Reconciled: No, `ReconcileFailed`, with the words of the project, in the tone of an issue; the parts stay at "not yet"                                                                                                                               |
| The control plane stops halfway         | The health and the message of the control plane, in its own row and details                                                                                                                                                                          |
| Every part has the version              | Reconciled: Yes; the rows of the upgrade go away; Upgrade is on again. No notification: the views say it                                                                                                                                             |

### The refusals

None is parsed (P11). Those of the webhook of the Cluster are a 422 with its
causes, which tells them from a failed `test` (SPEC-0018, "The modules"):

| Refused                                                                                                | Shown by the view before the request               |
| ------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| A lower version, one not listed, two minors up (webhook:486-509, 1486-1493)                            | Yes, the form                                      |
| The last upgrade is not finished, or its hook AfterClusterUpgrade is pending (F2)                      | Yes, the button; the refusal when the view is late |
| The class is not there (F5)                                                                            | Yes, the button                                    |
| MachinePools, and the workload cluster is not reached (F3)                                             | As a warning                                       |
| A variable of the Cluster no longer fits its class, a reason that is not the version (webhook:114-141) | No                                                 |
| The gate ClusterTopology is off (webhook:246-253)                                                      | No                                                 |
| A policy of the cluster                                                                                | No                                                 |

### Permissions, and an identity that sees less

P12. The table "Write" of the README gains two rows. Denied `patch` on the
Cluster: the plan can be read, and the words of G6 stand over the buttons.
Denied on the control plane alone: "Not checked", and the user may confirm. A
class, a kind of the parts or the Machines that may not be read: the words
above; the button stays, and the API server decides.

### Modules, themes, keyboard

| Module                                    | What it holds                                                                                                                                                                                                                                                    |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/common/views/upgrade-plan.ts`        | `upgradeTargetsOf(now, listed)` and `upgradePlanOf({ now, to, source, workers })`: the steps of each side, or why there are none (F6 to F8). `source` is one step, the list with its versions, an extension, or not read; `workers`, whether there are any; pure |
| `src/common/views/upgrading.ts`           | `upgradingOf(section, details)`: offered, off with why, or not there; `upgradeActionOf(...)`: the `ActionPlan`; pure, from the answers of `topologySectionOf`                                                                                                    |
| `src/renderer/details/upgrade-button.tsx` | The button, a `TextButton` named "Upgrade Cluster md", the form and the preview                                                                                                                                                                                  |

The choice is the `RadioGroup` of the host, in a `fieldset` whose legend is
"Version". Nothing sends on Enter from it, since the host takes Enter there as a
choice. The preview is a table with its heads, and scrolls sideways in its own
box under 480 px, so never in the dialog at its width, which leaves it 496 px
beside a scroll bar. The dialog is checked in a dark and in a light theme. All runs
in the renderer. The words above go to DESIGN.md, "Actions".

## Tests

### Tried before the code

By hand, on the real project, and written above as facts: the PATCH of the
Cluster with the `test` of its version; a lower and a third version refused
while an upgrade is on. Left to the first step of the pull request that needs
each: the three `test` in one, the check of P7, the plan while a hook holds.

### Unit

| Check | File                                                              | Rules                 | Cases                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----- | ----------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1    | `src/common/views/upgrade-plan.test.ts`                           | P3, P5                | A patch, one, two, three, four and seven minors, with one and with several versions for a minor; a higher patch of the present minor, asked and skipped; a list with a gap; build metadata by number and by word, with a list and without; a pre-release on either side; each `source`; no workers. The expected plans are written by hand from F7                                                                                                                  |
| U2    | `src/common/views/upgrading.test.ts`                              | P2, P3, P6 to P9      | Each row of the four tables of words; the order when several hold; `upgradingOf` on the objects of every set of the fixtures with a topology, `topology-deferred`, `topology-hook-blocked`, `topology-pending` and `paused` among them; each kind of part and of strategy; Machines not read; a class not read, with and without its GET; one Machine in the control plane; no line on a drain for a MachinePool; the manager of `f:version`; the text of the check |
| U3    | The tests of the details and of `action-dialog.test.tsx`          | P1 to P3, P6, P9, P10 | The button in its three places, off with its words, absent; one version chosen already; the box cleared by a change of the version, and by a warning that appears after the tick, which turns the button off; the state "To acknowledge" in the order of the others; a pause, and a deletion, that come while it is open; the names folded; a preview that throws leaves the dialog                                                                                 |
| U4    | `src/renderer/writes/cluster-writes.test.ts`, `read-only.test.ts` | P4, P7                | Both requests whole, `spec.paused` not set and false; the GET of the class and its outcomes; `sendWrite` on the line of the check throws; the two lines in the list written by hand                                                                                                                                                                                                                                                                                 |

### In Freelens, on the definitions

No controller and no webhook answers there. Steps of the session `actions` of
SPEC-0018, under its rules, on a copy of `healthy` and of `machine-pools` in its
namespace; the class gets and loses its list with `kubectl`. Each reads the
Cluster back.

| Check | Rules                       | Scenario and evidence                                                                                                                                                                                                                                                                                                                                       |
| ----- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1    | G1, P1, P3, P4, P6, P9, P10 | Scenario 1, by the keyboard alone: the requests are the reviews, the dry run and one PATCH; the version read back, every other field of the spec as it was, the control plane too; one notification; the rows of the upgrade, the parts "not yet", and Upgrade off                                                                                          |
| D2    | P3, P5, P6, P8              | Scenario 2, up to the plan and no further: the steps, the rows, the names behind the fold; then the class with an extension for the plan, its line and no dry run; the class of `topology-shared-class`, read by one GET; an entry with `defer-upgrade`; a MachineDeployment with `OnDelete`; a version written with `kubectl --field-manager=another-tool` |
| D3    | P2                          | The words of the button on `paused`, `upgrading`, `topology-deferred`, on an entry with a `version` of its own and on a class with no later version; no request that is no GET                                                                                                                                                                              |
| D4    | G2, P2                      | Scenario 3, open; then `kubectl` changes the version while the dialog is open: "Changed", and after "Use" the words of an upgrade that is on; a pause set while the PATCH is held on its way: refused, the version read back unchanged                                                                                                                      |
| D5    | G7, P11                     | A `ValidatingAdmissionPolicy` of the session refuses a version on the Cluster: its sentence in the dialog, which stays open with its version and its box, the version read back unchanged                                                                                                                                                                   |
| D6    | G10, P7                     | Scenario 5, with that policy on the control plane: no PATCH of the Cluster                                                                                                                                                                                                                                                                                  |
| D7    | G6, P12                     | Scenario 7, in the restricted session; an identity with `patch` on `clusters` alone reads "Not checked", and may confirm; one that may not read the class reads that the steps are not known                                                                                                                                                                |

### With the real project

Steps of `actions-real`, on the workload cluster `freelens-capi-upgrade` of
`pnpm e2e:upgrade`, which `startUpgrade` makes in a namespace of its own and
`endUpgrade` deletes, also after a failure. The status is read with `kubectl`
until it holds, within a limit for each step.

| Check | Rules        | Scenario and evidence                                                                                                                                                                                                                                                                                                                                         |
| ----- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1    | G12, P4, P10 | From `workloadKubernetesUpgradeFrom` to `workloadKubernetesVersion` of the pins, asked in the dialog. The control plane has the version first, then the MachineDeployment; every Machine is a new one; the stages of Parts pass through "in progress" to "done"; `TopologyReconciled` ends True, and Upgrade is on again                                      |
| R2    | P5           | The computed plan is that of the project: after R1 the class gets a list of the present version and one for each of the four minors after it, and the Cluster an annotation of F11. The last is asked in the dialog. The two `upgradePlan` of the status equal the steps that the dialog showed, a stop of the workers among them, and no Machine is replaced |
| R3    | P7, P11      | During R1 `kubectl` asks a lower and a third version with a dry run, and both are refused with the words of F1 and F2; before R1 the check of the dialog on the KubeadmControlPlane is accepted, and changes neither its `metadata.generation` nor its version                                                                                                |

The versions of R2 need not exist: no Machine is made while the hook holds. An
upgrade of several steps with its Machines needs the images of three versions,
and is not tried on the real project: it has U1 and the set `topology-states`,
written by hand.

## Pull requests

Each can be merged alone, after the fourth of SPEC-0018, with its documents and
its checks seen failing.

1. **The confirmation learns to warn, to preview and to be acknowledged.** The
   three members of `ActionPlan`, `lists` and `waiting`, the state "To
   acknowledge", the line that is a check alone, DESIGN.md; their cases of U3
   and U4. No user sees a change.
2. **One step.** `upgrade-plan.ts` for a class with neither a list nor an
   extension, `upgrading.ts`, the button, the form with its field, the preview;
   D1, D3 to D7, R1, R3; the README. For any other class, one that the view did
   not read included, there is no button yet.
3. **The plan of the class.** The list and its choice, the steps, the stops of
   the workers, the extension, the GET of the class; D2, R2, and of D3 the class
   with no later version, of D7 the class that may not be read. The roadmap row
   becomes Done.

## Success criteria

- From open details of a Cluster whose class lists one later version: Upgrade,
  the box, and the confirming button, three clicks.
- It fails if a version is written that the view could know the project not to
  carry out (a pause, no plan for it, one that comes before), if the dialog says
  how long a step takes, or if it shows a plan without saying who computed it.

## Changes to the approved specs

- **SPEC-0012**: P11, the button in the row Version asked; P12, "the view
  computes no plan" stays true of the section, and is amended for the dialog of
  this spec alone, which computes one before the write and says so.
- **SPEC-0018**: the three members of `ActionPlan` and the state "To
  acknowledge"; the two lines of `ALLOWED_WRITES`, one a check alone; a guard
  can be a boolean or null; the module reads one ClusterClass by its name; in
  G4, that an upgrade takes no typed name, since what it replaces comes back.
- **SPEC-0001**, a correction in its "Notes and deviations": R4.107 is
  measured: the dry run of a Cluster gives back the new value and no effect of
  it; the gate ClusterTopology is on by default at `v1.15.1`.
- **SPEC-0004**, P2 and P31: this dialog alone reads a ClusterClass that they
  leave out. With **SPEC-0005**, the note of SPEC-0018 that their details hold
  actions; **SPEC-0007**, this dialog in the catalog of the walk.

## Assumptions and decisions

Decided while drafting:

- **The dry run is on the control plane, not on the Cluster** ("The requests").
  Its cost: a refusal that the class would have avoided, by a change of its own
  with the version, keeps the button off here.
- **A topology that is failing is a warning, a pause a refusal.** A pause is
  ended by one action, and nothing is gained by asking before; an upgrade can be
  what mends a failure, and the view cannot tell.

Answered on 2026-12-28, each as this spec proposed, under the delegation for M3:

1. The upgrade is refused on a paused Cluster, and only warned about when the
   control plane is not healthy or a rollout is on.
2. No typed name, and the check box of P9 in its place.
3. A Cluster with a part that has a version of its own cannot be upgraded here
   while the project does not follow that field (F12).
4. The plan is computed by the extension, against P12 of SPEC-0012, for this
   dialog alone, and is said to be computed.

## Notes and deviations

Decided while implementing the confirmation, before this action, under the
delegation for milestone 3 and not by the maintainer:

- **`lists` and `waiting`** are those of SPEC-0026, and are made with the
  members of this spec, before both actions.
- **`checkWords`** has `notChecked` in two parts, `before` and `after`, since
  the why stands in the middle: "Not checked with the control plane:", the why,
  "If it refuses v1.36.4, the upgrade does not start, and the version cannot go
  back." SPEC-0024 uses the same member for its own words.
- **The box** of the host cannot be reached by the keyboard nor by a screen
  reader: its sheet gives the input `display: none`
  (`freelens:packages/core/src/renderer/components/checkbox/checkbox.scss`). The
  sheet of the confirmation gives it back, with an outline when it has the
  focus. It is left out of the first focus, which goes to a field or to Cancel.
  It is off while the write is in flight. How it looks and how the keyboard
  reaches it in Freelens is for this action to try: a unit test sees no sheet.
- **A line that is a check alone** is marked `checkOnly` in `ALLOWED_WRITES`,
  and the module throws when it is asked to write it.

Measured on 2026-12-28 on a real project at `v1.15.1`, by hand and not from
Freelens, with dry runs and with one upgrade from v1.36.1 to v1.37.0 of a control
plane of one Machine and of one worker:

- **The conditions are late.** `TopologyReconciled` was still True 14 seconds
  after the write; the control plane had its version after 8, and the annotation
  of the pending hook was there after 6. The rows of the upgrade, and Upgrade off,
  rest on the versions that the parts ask, as "After the write" says.
- **The plan in the status is short-lived**: that of the control plane was there
  for 9 seconds, from 18 to 27 after the write, and that of the workers until
  their turn, after almost 7 minutes (F14). It is no measure of progress.
- **`Available` was False twice**, for 33 and for 21 seconds, while the only
  Machine of the control plane was replaced (F16), with a message on the members
  of etcd.
- **The hook AfterClusterUpgrade is pending in every upgrade there**, where the
  gate RuntimeSDK is on, with no extension registered for it. A third version is
  refused by the words of that hook alone, "version cannot be changed when the
  "AfterClusterUpgrade" hook is still blocking", and not by those of the parts
  (F2). So the hook in a refusal does not say that somebody registered one.
- **The refusals write the versions with no "v"**: "version cannot be decreased
  from "1.36.1" to "1.36.0"". They are shown as they come (P11).
- **A class whose list skips a minor is refused by its own webhook**
  (`core/webhooks/admission/clusterclass.go:605-611`), so a choice that is off for
  a missing minor is for a list that this webhook did not check.
- **Not tried**: an upgrade of more than one step, the plan of an extension, an
  upgrade with MachinePools, and one with the gate RuntimeSDK off.

Decided while implementing the action, under the delegation for milestone 3 and
not by the maintainer:

- **Points 2 and 3 of "Pull requests" are one pull request**, so no class is left
  for a while without its button.
- **`upgradingOf` takes the parts and the index too**, beside the section and the
  details: the Machines, the limits of a rollout and the annotations are not in
  the section.
- **"The control plane is still being created."** reads the activity Provisioning
  of the Cluster, and only while its control plane is not initialized. The model
  gives that activity also while a part that works has a new Machine, and the
  webhook accepts an upgrade then (F2). That of the Cluster is there also when the
  control plane has no name or no Machine yet.
- **A Cluster never loses its topology** (`core/webhooks/admission/cluster.go:228-232`
  of `v1.15.1`, "cannot be removed from an existing Cluster"), so an open
  confirmation has no words for it. Of a Cluster that somebody deleted and made
  again with the same name and no topology, the button leaves the view, and the
  `test` of the uid refuses the request.
- **A Cluster that is gone**, and that the open details still show, has no
  button; an open confirmation reads "The Cluster is not there any more."
- **A button that goes off keeps its request** in the open confirmation, so that a
  version that somebody else changed reads "Changed" first, and then why the
  button is off (D4).
- **The one GET of the class** is made for every class that the view did not read
  but one that it knows not to be there, a list that was refused included: a user
  who may not list the classes may still read one.
- **"This version changed while you were here"**: the word follows the field,
  where SPEC-0018 says "number".
- **Who wrote the version last** (G3) is, of two that wrote it within one second,
  the one that can write it again. The time of an entry has no fraction, and the
  API server lists what was applied before what was updated. An apply that
  changes nothing leaves an entry with no time (seen on Kubernetes v1.37.0), as
  that of a tool that adopts a Cluster: it counts as the last, since a change of
  the version would have taken the field from its entry.
- **The one version of a list** is chosen by itself also when the class arrives
  after the dialog opened.
- **A part that `hold-upgrade-sequence` keeps back** reads "its upgrade is held by
  <entry>", where the tables have words for a deferral alone.
- **The check on a control plane that is not a kubeadm one** goes through a line of
  `ALLOWED_WRITES` for any group of a provider, marked as a check, under the limits
  that SPEC-0018 sets for `/spec/replicas`, `x-k8s.io` among the groups that it
  refuses, as the notes of that spec say.
- **A control plane that is not Healthy and is no KubeadmControlPlane** reads "The
  control plane is <health>: the upgrade can wait, or stop halfway." F10, on which
  the row of "Look at this first" rests, is about kubeadm alone, and the control
  plane of another provider may have no Machines.
- **A choice with nothing chosen** says "Choose a version." as the form opens, as
  a hint: with no text field there is no hint, and the button would be off with
  no reason. The text field, which has one, says nothing before it is written in.
- **With no steps the title is "The plan"**: P5 has one heading, which says who
  computed the plan, and there nothing was computed.
- **The pause** that turns the button off is the activity Paused of the model,
  which reads the field and the annotation. "Still reading its parts." rests on the
  row of the Cluster, which waits for every part and its Machines, and on the
  class.
- **Words that this spec does not give**: "The Cluster is not there any more.",
  "Choose a version.", "The list of the class gives no step to this version.",
  "At step 1." before what another control plane does, and the plural of a line
  that several parts share.
- **The health of a part** is written in a line as the model writes it,
  "Degraded", and its activity in lower case, "rolling out".
- **An `upgrade-concurrency`** that is no whole number of 1 or more counts as 1.
- **The box of P9** is there only once a version is accepted: before that the form
  already says what is missing.
- **A part that is kept back** is not said to be unhealthy, nor to wait under
  `OnDelete`, in "Look at this first": it is not replaced. Its pause is said, and so
  is that of its rollouts.
- **With the control plane not read**, the line of "Look at this first" names the
  version of the first step, the one that the control plane would refuse.
- **A part with no object, or not read,** has "N/A" under "What happens", unless it
  is kept back: how it would be replaced is written in the object.
- **A control plane that is paused** is named by its kind and its name, on a line
  of its own, since its name can be that of an entry.
- **The button is the last thing of its row**, after the versions that the class
  allows when the section shows them.
- **The keyboard in the choice.** The host draws no input for a choice, whose label
  is the stop of Tab until it is chosen. The focus then goes to its input. A form
  that waited for its class takes the focus as it arrives, unless the user went
  elsewhere in the dialog.
- **The folds of the preview** stay open while the version changes: the preview is
  one component for the life of the confirmation.

Decided for the sessions, in the same way:

- **The steps on the definitions have a namespace of their own**,
  `freelens-capi-actions-upgrade`, with the objects under their names of the files.
- **The copy of `machine-pools` has a case of D2**, its plan and no more. That set
  has no MachineDeployment: the line on the workers of the two kinds is of U2.
- **D7 is whole in the restricted session**: the frame of the session `actions` is
  that of an administrator, whom no role can deny the control plane.
- **In D2 the version of another tool** is written with a server-side apply of the
  same version: a patch that changes nothing leaves no name.
- **R3 before R1 is a case of its own.** It ticks the box, since "ready" is then the
  state of a check that was accepted, and leaves the confirmation.
- **R1 does not ask to see "done" for the MachineDeployment**: the upgrade can end,
  and the stages with it, between two looks.
- **The steps on the real project delete a `freelens-capi-upgrade` that is there**
  before they make their own, one of a review included (TESTING.md).
- **The limits of the steps of the workflows** have room for the upgrade, though
  no run had measured it when they were set. The sessions of the real tier have
  150 minutes and their job 200: they took 1901 seconds on 2026-12-28, and R1 to
  R3 can take 43.5 minutes at worst, 20 until the workload cluster is healthy, 2
  for the hook of the upgrade, 16 for the upgrade, 3.5 for the plan that a hook
  holds and 2 left to the deletion, on a project that has no
  `freelens-capi-upgrade` yet, as in CI. The session `actions` has 1800 seconds:
  it took 581 on the same day, before the eleven cases of the upgrade. The first
  run of each says whether they hold (TESTING.md, "The workflows").

Corrected on 2026-12-31 with SPEC-0018 ("The live value" and "A guard that only lets a
write in"), for P2, P5, P6 and P9, by a decision of the implementation and not of the
maintainer:

- **A version that the read after a write found**, and that the view does not have yet,
  is the one that the form, the plan and the box start from: the button is off with "The
  upgrade to v1.37.2 is not finished." while a part that was read has another version, as
  once the view has it. After "Use v1.37.2" the confirmation was ready to ask for
  v1.37.0, with the box still ticked for the version of before, and the webhook of the
  Cluster alone refused it.
- **A pause that the view does not have yet**, and that keeps the version out, is said by
  the refusal: "The Cluster was paused meanwhile, and nothing was written." The button
  stays on, as in the state "Moved", and once the view has the pause its own words come
  first.
- **A version that arrived** with its answer lost is accepted, late, also when the Cluster
  was paused after it.

Corrected on 2027-01-01, after an independent reading of the code of the actions, for "Look
at this first", by a decision of the implementation and not of the maintainer:

- **A MachineDeployment whose rollouts are paused** had its line only while the status
  model gives it Rollout paused, which it does while some of its Machines are not up to
  date, and never under `OnDelete`. One that was paused ahead of the upgrade, with all of
  them up to date, was not named: the topology gives it the new version all the same
  (`exp/topology/desiredstate/desired_state.go`, with no look at that field), no Machine
  of it is replaced before the resume, and the upgrade waits for it until then (SPEC-0019,
  F12). `spec.paused` of the object is read now, as the restart (SPEC-0020) and the
  actions on a Machine (SPEC-0021) do.
- **The line on a paused part** said nothing of the others. One that is paused is not
  passed over, as one that is deferred is: it takes its turn and keeps it until its pause
  ends, and with one at a time nothing that comes after it goes meanwhile
  (`exp/topology/desiredstate/desired_state.go:1139-1143`). The words say "can": with a
  higher concurrency others go on. One with no Machine is not waited for, and one that is
  kept back never takes its turn: of these the line is that of before.
- **Seen on the real project**, at `v1.15.1` in Freelens 2.2.0 on the same day, by
  scripts that are not in the repository, each time from v1.36.4 to v1.37.0:
  - of two MachineDeployments with a Machine each the rollouts of the first were paused
    before, and the confirmation said "first is paused: it replaces nothing until its
    pause ends, and what comes after it can wait until then." The first had the new
    version 35 seconds later, as soon as the control plane had it. For the minute and a
    half before the resume it replaced nothing, and the second stayed at v1.36.4. The
    first new Machine was there 4 seconds after the resume, the second had the version
    after 30, and the upgrade was over after 58;
  - with a first one that had no Machine the confirmation said "first is paused: it
    replaces nothing until its pause ends." The second did not wait for it: both had the
    new version within 3 seconds of one another.

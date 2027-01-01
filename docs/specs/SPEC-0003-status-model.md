# SPEC-0003: Status model

- **Status:** Verified
- **Milestone:** `M1` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, and the Cluster API Operator
  `v0.30.1`, commit `2b43298`
- **Freelens:** 2.1.0, tag `v2.1.0`
- **Dependencies:** [SPEC-0001](SPEC-0001-reconnaissance.md),
  [SPEC-0002](SPEC-0002-test-environment.md)
- **Approval:** Approved on 2026-11-22 under the maintainer's delegation for
  the work inside M1, after four independent reviews; it is reviewed with
  the rest of M1 at its review, with the decisions D1 to D4
- **Review of M1:** the maintainer approved M1 on 2026-12-08, by their word and
  with no session in the application, and with it this spec as it was approved
  under the delegation ([ROADMAP.md](../development/ROADMAP.md), M1)

## Goal

Every view of the extension says the same of an object of Cluster API: its
health, what it is doing, how fresh that is, and how much each of its
conditions weighs. One set of pure functions computes it from the object as
its controller wrote it, and the lists, the details and the overview of the
next specs are built on them. An unknown value is shown as Unknown, never as
healthy. The health is always what the project says of the object, and a
change in flight is shown in flight: it changes only the tone of the health,
never its word.

## Upstream reference

The sources were read at the tag and commit of each. They are a reference
for behavior: no code, text or status logic is copied from them. The facts
come from SPEC-0001, which every rule below cites; where a rule needs a fact
that SPEC-0001 does not hold, it cites the source.

| Source                                  | At                        | Read for                                                                                                                                                                                |
| --------------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kubernetes-sigs/cluster-api`           | `v1.14.4`, `4356c154f4a7` | The condition types and reasons in `api/`, the code that writes status, `util/conditions`, the webhooks, and the contracts of the book in `docs/book/src/developer/providers/contracts` |
| `kubernetes-sigs/cluster-api-operator`  | `v0.30.1`, `2b43298`      | When the conditions of its seven kinds are written                                                                                                                                      |
| `freelensapp/freelens`                  | `v2.1.0`, `c4700f9`       | The component that shows a duration, to which the views hand the times                                                                                                                  |
| `freelensapp/freelens-velero-extension` | `v1.0.0`, `fd68262`       | Where an extension of the organization keeps its status model                                                                                                                           |

As in SPEC-0001, a path with no prefix is in `kubernetes-sigs/cluster-api`
at `v1.14.4`, and any other path is prefixed with the name of its source and
a colon. A rule that SPEC-0001 does not settle, or on which two of its facts
disagree, is marked "Proposed:" with its reason and the facts it rests on,
and numbered from P1 in the order the rules were first proposed, so that
the approval can confirm or reopen each one. A rule marked "Decided:" was
decided under the delegation for M1, while the milestone was under way, and
is numbered from D1. Every rule of either kind that adds to H1 to H3, or
departs from them or from the design rules of the kit, is listed again under
"Notes and deviations", for the review of the milestone, with why it stays
within them or why it departs.

## Scope

Included:

- The closed sets of SPEC-0001, H1 to H3, turned into the rule of each kind
  of R1 that has a status, of the objects of a provider that R1.15
  describes, and of the kinds with no status.
- What a change in flight changes: the tone of the health, never its word,
  with the thresholds past which progress turns into a warning, and the
  duration of every activity.
- The marks of freshness of H1: paused, an older generation, a controller
  not available, a workload cluster not reachable.
- The parsers of A4: the value of a contract label, the messages of
  conditions, Kubernetes versions, the annotations that hold lists, and the
  times.
- The tokens of the theme that each state maps to.
- Where the code lives, what it takes and returns, and how a view uses it.
- The unit tests, and S7 of SPEC-0001, tried on the real tier of SPEC-0002.

Excluded:

- Every view. The lists and details of Clusters (SPEC-0004), the tree
  (SPEC-0005), the overview (SPEC-0006) and the views of M2 use the model
  and say how they lay it out.
- Reading anything. The views read the objects through the stores of the
  host (A2) and hand them to the model.
- Any change to SPEC-0001: the model reads only what A2 and A12 let the
  views read.
- The health of an installed provider as a row of its own (SPEC-0016), which
  takes as an input the availability of controllers defined here.
- The events of the objects (SPEC-0017).
- What `v1.15` changes (R1.29 to R1.33), reasons and messages included: the
  drift watch at the start of a milestone brings it in; as amended on
  2026-12-25, it enters inside M2, and as amended on 2026-12-26 the rules that
  are true on both releases are here before it ("Notes and deviations").

## Design

### No view

This spec adds no page, panel, menu item or preference, and registers
nothing with the host: it is neither a standard nor an ad hoc view. It is
the classifier that the kit asks of each family of kinds: pure functions
from the object to small closed sets, covered by unit tests, with no markup
and no color in them (kit, `docs/design.md`, "Status"). The views that use
it declare their own design.

### Where it lives

Two folders of `src/common/`, each module with its test file next to it:

- `src/common/status/`: `types.ts`, `conditions.ts`, `health.ts`,
  `activity.ts`, `tone.ts`, `freshness.ts`, one module per family
  (`cluster.ts`, `cluster-class.ts`, `machines.ts`, `health-checks.ts`,
  `control-plane.ts`, `add-ons.ts`, `providers.ts`), `deprecated-reason.ts`
  for the note of that name (SPEC-0014, P6), and `index.ts`, which exports the
  three entry points.
- `src/common/parsers/`: `contract-label.ts`, `condition-message.ts`,
  `kubernetes-version.ts`, `list-annotation.ts` and `time.ts`.

**P35.** Proposed: the model lives in those two folders, for these reasons:

- `src/common/` holds code that uses only what both runtimes have, and the
  environment tests compile it in a program with neither the DOM nor Node
  (AGENTS.md, "Main, renderer and common" and "Environment tests"). A rule
  that reached for markup, the DOM or a Node module would fail the type
  check, and Biome rejects a Node module there too (AGENTS.md, "Biome"):
  the purity that the kit asks for is checked, not only promised.
- The renderer, where every view runs (A1), imports it, and so can the main
  process when a spec brings one.
- The extension of the organization that follows the kit keeps its status
  model there, with the fields it reads as plain-data types
  (freelens-velero-extension:src/common/phases.ts:1-2;
  freelens-velero-extension:src/common/types.ts:1-4).

`types.ts` holds, as plain data, the fields of each kind that its rule
reads, written from the schemas of the release as AGENTS.md asks ("Adding an
API"). The host hands a view instances of its own `KubeObject`, not of the
classes of the extension, and a method that a class of the extension defines
is not there (AGENTS.md, "CRD KubeObject Pattern"): the rules read the
fields of the object and call no method, so they are functions of the
object. Each spec that later adds the model of a kind adds a type test that
the model fits the input of its rule.

### What it takes and returns

Three entry points, in `index.ts`:

- `statusOf(object, context)` returns the status of one object: its health,
  with the condition it rests on and its issues; the tone of the mark of its
  health, with the activity that sets it (D2); its activities, each with its
  state, the start of its duration and its tone; its marks of freshness; its
  phase; and its notes. The health of a ClusterResourceSet names, for each
  binding that holds an entry for it, the state of each resource and the time
  of its last apply (P12). One of the notes, `deprecated-reason`, gives the
  reason and the time of a deprecated condition that is `False`, never its
  message (SPEC-0014, P6).
- `conditionsOf(object, context)` returns its conditions, in the order that
  the controllers keep (R2.94), each with its weight (H3), its parsed
  message, the time of its last transition and whether it describes an older
  generation.
- `healthCheckOf(object, context)` returns what a MachineHealthCheck says beside
  its health and its mark (P11; SPEC-0013, P5), with what it looks for, and
  undefined for an object of another kind.

The object is the one the host hands over, at the version A2 names: a kind
of Cluster API at `v1beta2`, `Provider` at `v1alpha3`, the kinds of the
operator at `v1alpha2`, and an object of a provider at the version that the
contract label of its definition gives. The context holds what a rule needs
beyond the object:

- `now`, the time of the evaluation. The model never reads the clock.
- `cluster`, the Cluster of the object, for its pause, its creation, which
  starts the 30 minutes of its first provisioning, that first provisioning,
  which every object of it takes for its tone while its control plane is
  not initialized (D2), and its probe of the workload cluster; and, in
  `healthCheckOf`, for its `InfrastructureReady` and `ControlPlaneInitialized`.
- `healthChecks`, the MachineHealthChecks of the namespace, for the
  threshold of a Machine (D2), that of the remediation of a target in
  `healthCheckOf` included.
- `machines`, the Machines of the object: those it controls, for a
  MachineSet, a MachinePool and a KubeadmControlPlane; those of its
  MachineSets, for a MachineDeployment; those labelled with its name, for a
  Cluster; those that its `status.targets` names, for a MachineHealthCheck;
  the one that owns it, for a bootstrap config or an infrastructure machine
  (R2.70, R3.1, R3.4). They are found by the owner reference, never by the
  labels `cluster.x-k8s.io/set-name`, `pool-name` or `control-plane-name`,
  whose value is a hash when a name is longer than 63 characters
  (api/core/v1beta2/machine_types.go:38-51;
  core/reconcilers/machinepool/machinepool_controller_phases.go:524).
- `parts`, for a Cluster: the result of `statusOf` for its control plane and
  for each of its MachineDeployments (P1, D2, D3).
- `machinePools`, for a Cluster: the result of `statusOf` for each of its
  MachinePools, read by P10 (H1), and with `parts` by D2 and D3.
- `clusterClass`, for a Cluster whose `spec.availabilityGates` is unset, its
  class, whose gates then apply (R2.21).
- `bindings`, for a ClusterResourceSet: the ClusterResourceSetBindings of
  its namespace, the result of `statusOf` for the Cluster of each (R3.17),
  and whether the ClusterResourceSet reaches that Cluster now, where the view
  can say it (SPEC-0014, P5, P6).
- `role` and `contract`, for an object of a provider: the reference that
  names it (R1.15) and the contract of its definition (R1.16, A2).
- `controllers`, the availability of the controller of each provider
  (Freshness).

An input that a rule needs and that the view did not give is never assumed:
the result notes what was not read, and the rule goes on with what it has.
Every result also carries the earliest time at which it would change with
the passing of time alone, such as the threshold of an activity, so that a
view evaluates the object again then, and not at every tick.

### The closed sets

As SPEC-0001 has them, with the names the views show:

- **Health (H1):** Healthy, Degraded, Unhealthy, Unknown. A kind with no
  status, and an object that is deleting, have no health, and the result
  says which of the two.
- **Activity (H2):** Deleting, Paused, Rollout paused, Provisioning,
  Upgrading, Rolling out, Scaling up, Scaling down, Remediating, Updating,
  and Replacing (D3), listed in this order; Idle when every source of
  activity was read and none holds; and Unknown, next to the activities that
  hold, when a source cannot be read (P1). An activity is in progress when
  it is one of Provisioning to Replacing and its state is Progressing.
- **State of an activity:** Progressing, Blocked, Unknown (P1, D4).
- **Tone of the mark of health (D2):** progress, warning, or the tone of the
  health itself.
- **Weight of a condition (H3):** Ok (positive, `True`), Issue (positive,
  `False`), Activity (negative, `True`), At rest (negative, `False`),
  Unknown (`Unknown`, or any status other than `True` and `False`).
- **Types of negative polarity (H3):** `Paused`, `Deleting`, `RollingOut`,
  `ScalingUp`, `ScalingDown`, `Remediating` and `Updating`, and a gate
  declared `Negative`. Every other type is positive, a condition of a
  provider and an unknown type included, and so is a gate declared
  `Positive` or with no polarity (H3, R2.20; P22 for any other value).
- **Causes of a stale health (H1):** Paused, Older generation, Controller
  not available, Workload cluster unreachable, and, on an ExtensionConfig
  alone, CA not injected (SPEC-0015, P12).

**P1.** Proposed: the activities come from the conditions of the same names
on any kind that writes them, a control plane of a provider included, and
from the fields that the table under "Activity" names. An activity is
Blocked when the project names a failure or a stop (D4); Unknown when
the reason of its condition is `InternalError` or, on a kind of Cluster API,
a reason that the closed sets of "Activity" do not hold for that condition,
but for the Provisioning of an IPAddressClaim, which three reasons of its
`Ready` block and no reason makes Unknown (P18; SPEC-0015, P6); and Progressing
otherwise. The reasons of a condition of a provider are an open set (R2.26,
R2.51), so there only `InternalError` makes the state Unknown. The activity
Unknown takes the place of Idle when a source of activity cannot be read: a
condition of an activity that is `Unknown` or has a status other than
`True` and `False`; a value that does not parse (P20, P28); an object of a
kind that writes conditions, with no status yet, but for an
IPAddressClaim, whose one source is its `status.addressRef`, so that an
absent status is the answer that it waits; a control plane of a
provider that writes none of `RollingOut`, `ScalingUp` and `ScalingDown`,
and a Cluster whose control plane, in `parts`, is such a one; a
MachinePool, which writes neither `RollingOut` nor `Remediating` (R2.69);
and an owner or a Cluster whose Machines or parts the view did not give,
since D3 reads Provisioning and Replacing from them.
H2 takes the activities from the conditions of those names, the Cluster
reads them from any control plane that writes them and leaves out one that
writes none, and the contract recommends them to every control plane
(core/reconcilers/cluster/cluster_controller_status.go:906-911, 977-982,
1054-1059;
docs/book/src/developer/providers/contracts/control-plane.md:768-769).
The Cluster writes `RollingOutUnknown`, `ScalingUpUnknown` and
`ScalingDownUnknown` (api/core/v1beta2/cluster_types.go:373, 396, 419), the
window of R2.9 and an error while listing Machines give `InternalError`
(core/reconcilers/machineset/machineset_controller_status.go:111-120), and
the next release adds reasons (R1.31). Idle there would be a guess, and the
kit forbids one (kit, `docs/design.md`, "Status").

### Health

#### The rule every kind follows

1. An object with a deletion timestamp has no health: its activity is
   Deleting, and the reason of its `Deleting` condition says how far it is
   (H1).
2. The rule of each kind below names the condition that sums the object
   up, or what stands for one. When it is `False` the object is Unhealthy;
   when it is `Unknown`, missing or of any other status, or the object has
   no status yet, it is Unknown (H1, R2.1).
3. When it is `True`, the object is Degraded if another condition of
   positive polarity is `False` and point 4 does not leave it out, and
   Healthy otherwise (H1).
4. These are never issues of health: a condition other than the summary
   that is `Unknown` (H1); a condition of negative polarity that is `True`,
   which is an activity (H1, H3); `TopologyReconciled` `False` with a reason
   other than `ReconcileFailed` and `ClusterClassNotReconciled` (H3, R2.22);
   the pending changes of P4 and P5; and what the rule of a kind below
   leaves out, with its reason (P11, P12, P14).
5. No activity holds, suspends or replaces the health (D1): an activity in
   progress changes only the tone of its mark (D2).
6. A mark of freshness never changes the health (H1).

**D1.** Decided: the health is always the verdict of the project, as points
1 to 4 and the rule of each kind map it, with the exceptions of H1 for
MachinePools, for the Machines that the `Available` of a Cluster leaves
out, for the bindings of a ClusterResourceSet, for the targets of a
MachineHealthCheck, for the three conditions of a kind of the operator, and
for the kinds with no status. It is never held, suspended or replaced while
a change is in flight. The exception of H1 for the conditions that a
normal rollout or scale down turns `False` is met by the tone of D2 rather
than by the word: those conditions count, and the object reads Degraded or
Unhealthy, as the project reports it, in the tone of progress while the
activity lasts. Only the conditions that say that a change is pending, and
not that something is wrong, stay out of the health (P4, P5). Holding a
health while a change is in flight needs a rule for every way in which a
change can stall, and each such rule left a case where an issue was hidden
or a normal operation read broken; the conditions of the project have
neither fault, and the activity next to them says what is in flight.

#### The tone of the health

**D2.** Decided: what an activity changes is the tone of the mark of
health, never its word. While the object has an activity in progress, or
one that it takes for its tone, an Unhealthy or Degraded health takes the
tone of progress; once that activity has lasted longer than its threshold,
the tone of a warning; with no activity in progress, Idle, Unknown, Paused
or Blocked, the tone of its health. Healthy and Unknown keep their own
tone. An object takes for its tone:

- for every object of a Cluster in its first provisioning, while its
  control plane is not yet initialized, its control plane included, that
  first provisioning;
- for a ClusterResourceSet, the first provisioning of the Clusters of its
  bindings that cannot be reached yet, whose `RemoteConnectionProbe` is not
  `True`;
- along the chain of a part: for an owner, a MachineSet, a
  MachineDeployment, a MachinePool or a KubeadmControlPlane, the
  Provisioning and the Updating of its Machines, and its own Replacing; for
  a Cluster, the activities of its parts. After the first provisioning, this
  chain is the only one: a part lends its tone to its owner and to its
  Cluster, never to a sibling, so an object that has nothing in flight keeps
  the tone of its health.

The thresholds are three:

- For what concerns one Machine: the shortest
  `spec.checks.nodeStartupTimeoutSeconds` above zero of the
  MachineHealthChecks whose `status.targets` names it, else 600 seconds,
  the default that the project gives that field, the time it allows a Node
  to start; 600 seconds also when a MachineHealthCheck sets 0, which stops
  the count of the project but not that of the views (R2.97;
  api/core/v1beta2/machinehealthcheck_types.go:42-46, 89-103;
  core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:216-221).
- For a Cluster and its first provisioning: 30 minutes from its creation.
  No controller of the project bounds a first provisioning, and the
  project's own end-to-end tests with the development provider allow 5
  minutes for the Cluster, 10 for its control plane and 5 for its workers
  (test/e2e/config/docker.yaml:256-262): 30 minutes is a generous bound of
  that order.
- For a deletion: the 15 minutes after which the project itself calls a
  deletion stale, and writes "since more than 15m" in the `Ready` of a
  Machine (core/reconcilers/machine/machine_controller_status.go:835-836;
  api/core/v1beta2/machine_types.go:130; R2.47).

These are the only clocks, and they change only a tone. The duration of
each activity is always shown next to it, computed from the times that the
project wrote (P34), and is zero while the clock of the desktop is behind
them.

**P2.** Proposed: the threshold and the start of each activity in progress,
from the three of D2:

- The threshold of one Machine: for the Provisioning of a Machine, from its
  creation, except that its wait of `minReadySeconds` (D3) counts as within
  its threshold, since that setting bounds it; for that of an owner, from
  the creation of the oldest of its Machines that are Provisioning, with the
  threshold of that Machine (D3);
  for that of the bootstrap config and the infrastructure machine of a
  Machine, the threshold of their Machine; for the Updating of a Machine,
  from the transition of `Updating` to `True`, which only the update moves,
  since its reason changes with no transition
  (core/reconcilers/machine/machine_controller_status.go:634-656;
  util/conditions/setter.go:62-64), and which the project bounds nowhere
  (core/reconcilers/machine/machine_controller_inplace_update.go:102-117);
  and for the Remediating of a Machine (P21), from the transition of its
  condition. Rolling out, Scaling up, Upgrading and the Remediating of an
  owner or of a Cluster go from one Machine to the next, and take the
  threshold of one Machine from their own start: the shortest of those of
  the Machines of the owner or of the Cluster.
- The 15 minutes of a deletion: for Replacing, from the deletion timestamp
  of the oldest of the Machines that make it so (D3); for Scaling down, from
  the transition of its condition; and for the mark of Deleting itself, from
  the deletion timestamp.
- The 30 minutes of a Cluster: for its own Provisioning, from its creation
  (D3). They are also a floor: within the 30 minutes after the creation of a
  Cluster, no activity of the Cluster or of an object of it has outlasted its
  threshold, since what starts then waits on the first provisioning, as a
  worker waits for its control plane (R2.82). An object of P17 that serves
  no Machine, an infrastructure cluster, a control plane of a provider or
  what a MachinePool provisions, takes the threshold of one Machine, 600
  seconds, with that floor.
- An IPAddressClaim that waits for its address takes 600 seconds from its
  creation, with that floor when it names a Cluster (P19; SPEC-0015, P6).
- A kind of the operator, which no MachineHealthCheck selects, takes 600
  seconds (P14).
- An activity whose start the project did not write (P34) counts as past its
  threshold: it gives no tone of progress by itself.

An activity that an object takes for its tone (D2) keeps the start and the
threshold that it has on the object that holds it: each Machine of an owner
its own, the part of a Cluster its own, and the first provisioning of a
Cluster, for its objects and for a ClusterResourceSet, the 30 minutes from
the creation of the Cluster. With
several activities in progress, its own and those it takes, the tone is that
of progress while one of them is within its threshold, and that of a warning
once every one has outlasted its own: a long rollout stays in progress while
its current Machine starts, and a stuck one turns into a warning. The result
carries the activity that sets the tone, which the details show, and the
earliest time at which the tone would change.

#### What is no issue of health

**P4.** Proposed: `UpToDate` on a Machine, `MachinesUpToDate` on a
MachineSet, a MachineDeployment, a KubeadmControlPlane and a MachinePool,
which `v1.15` alone writes on the last
(cluster-api-v1.15.1:core/reconcilers/machinepool/machinepool_controller_status.go:113-172), and
`ControlPlaneMachinesUpToDate` and `WorkerMachinesUpToDate` on a Cluster say
that a change is pending, not that something is wrong: they weigh Activity
when `False`, never Issue, and an object whose only `False` conditions of
positive polarity are of that family is not Degraded. A change of the
template makes them `False` before any Machine is replaced (R2.52), and they
stay `False` under the strategy `OnDelete`, which replaces a Machine only
once the user deletes it, and while a rollout is held by `spec.paused`
(api/core/v1beta2/machinedeployment_types.go:43-44, 311-321; R2.65,
R4.44). What is pending shows as the activity Rolling out when the
controller of the object rolls it: its `RollingOut` is `True`, which the
project computes from those conditions (R2.64, R2.78), and, for a
MachineDeployment, its `spec.rollout.strategy.type` is not `OnDelete`;
`spec.paused` makes it Rollout paused (H2). Otherwise the object carries a
note: a MachineDeployment under `OnDelete`, that its Machines differ from its
spec while nothing rolls them out; and a MachineSet or a Machine, which write
no `RollingOut`, that its Machines are not up to date, or that it is not up to
date with its owner, with the name of the condition that says why, and nothing
about a rollout, since their owner can be rolling them out meanwhile, or a
Machine can be updating in place. A Cluster, whose `RollingOut` aggregates
those of its parts, shows Rolling out while its control plane or one of its
MachineDeployments does, and the first of the two notes otherwise, when the
view gave `parts`. So a MachineDeployment under `OnDelete`, or with a paused
rollout, is never Degraded for good. A MachinePool carries no such note: the
controller sets the `UpToDate` of its Machines to `False` only while they are
deleting, so its `MachinesUpToDate` `False` says that a Machine goes away, and
not that one differs from the spec
(cluster-api-v1.15.1:core/reconcilers/machinepool/machinepool_controller.go:461-483).

**P5.** Proposed: the `Available` of a Machine that is `False` with the
reason `WaitingForMinReadySeconds` is not an issue, and weighs Activity. It
is the wait of `spec.minReadySeconds` after `Ready` turned `True`, and the
only other `False` it takes follows from `Ready` itself
(core/reconcilers/machine/machine_controller_status.go:874-916). Its owners
count the Machine as not available meanwhile (R2.56), and the wait makes it
Provisioning (D3), which they take for their tone (D2).

**P6.** Proposed: the failure reason and message under `status.deprecated`,
and the phase `Failed`, are never inputs of health. The result carries them
as a note, which the views show with a "deprecated" label (A5). The
controllers never clear the failure fields (R2.16), so they can outlive the
failure they recorded, and no controller sets `Failed` (R2.17, R2.43,
R2.61, R2.68).

#### The rule of each kind

The tables follow the groups of R2. "Sums it up" names the condition of
point 2, or what stands for one; "Degraded from" names the conditions of
positive polarity outside it that point 3 counts.

Cluster:

| Kind    | Sums it up  | Degraded from                                                                                                                                                                                                | Facts                                       |
| ------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| Cluster | `Available` | `ControlPlaneMachinesReady` and `WorkerMachinesReady`; `ControlPlaneInitialized`; a `TopologyReconciled` that fails while `Available` keeps an older `True`; and a MachinePool that is Unhealthy or Degraded | R2.8, R2.19, R2.21, R2.22, R2.24, R2.29, H1 |

- Its `Available` leaves out its MachinePools (R2.29). So a Cluster is at
  most Degraded when one of them is Unhealthy or Degraded by the rule of the
  MachinePool below; one whose MachinePools are Unknown says how many next to
  its health; and when the view gave no `machinePools`, the result notes
  that they were not read (H1).
- While its ClusterClass cannot be read, the controller stops computing the
  status, and only `TopologyReconciled` changes (R2.8). A
  `TopologyReconciled` `False` with `ReconcileFailed` next to an `Available`
  `True` makes it Degraded by point 3 (R2.24).
- While the contract version of its control plane cannot be read, the
  controller writes nothing at all, not even its conditions (R2.8;
  core/reconcilers/cluster/cluster_controller_status.go:52-57;
  core/reconcilers/cluster/cluster_controller.go:177-182). Its last health
  stays, Healthy included, and no mark can tell it, as after a restart of
  the controller (P25).
- **P7.** Proposed: a Cluster with neither a topology nor
  `spec.controlPlaneRef`, or with neither a topology nor
  `spec.infrastructureRef`, keeps the health its `Available` gives, Unknown
  or Unhealthy but never Healthy, with a note that the project never reports
  such a Cluster available. The missing part reports `Unknown`
  `InternalError`, so its `Available` never turns `True` (R2.27), and the
  note tells the user why rather than leaving an Unknown with no cause. S7
  tries it (Tests).
- Phase: the closed set of R2.17, shown as the project writes it. A value
  outside it reads Unknown, as the getter of the project does (R2.17), and
  `Failed` takes the "deprecated" label (P6).

ClusterClass and ExtensionConfig:

| Kind            | Sums it up                                                                                                         | Degraded from         | Facts        |
| --------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------- | ------------ |
| ClusterClass    | `VariablesReady`, which the topology controller and the Cluster webhook require; an older generation is a mark, P8 | `RefVersionsUpToDate` | R2.33, R2.34 |
| ExtensionConfig | `Discovered`                                                                                                       | none                  | R2.37        |

- **P8.** Proposed: a ClusterClass whose `status.observedGeneration` is
  below its `metadata.generation` keeps the health that its conditions give,
  with the mark Older generation, and the mark says that the topology of its
  Clusters is not reconciled until the class is. The project counts such a
  class as not reconciled (R2.34), and its Clusters then report
  `TopologyReconciled` `False` `ReconcileFailed` (R2.24), while H1 marks an
  older generation as stale instead of changing the health. A class with a
  status that holds no `status.observedGeneration` reads as observed at 0, and
  has the same mark: its controller writes its conditions at every reconcile,
  and the generation only after one with no error
  (cluster-api-v1.15.1:core/reconcilers/clusterclass/clusterclass_controller.go:150-153),
  so one whose first reconcile never succeeded holds its Clusters too. A class
  with no status yet has no mark. The two facts
  disagree for this kind, and the mark keeps both: the generation also lags
  for good while a template of the class is missing (R2.35), and the
  Clusters carry the failure in their own health.
- An ExtensionConfig that is not paused still gets no new `Discovered`, which
  keeps its last value, `True` included, in three cases (R2.37): while its CA
  was never copied from the Secret that its annotation names, while a later
  copy fails, and while `RuntimeSDK` is off. The first takes a mark of
  freshness, CA not injected, since the object says it (SPEC-0015, P12). The
  two others stay unmarked: a later copy that fails leaves no trace in the
  object, which keeps the bundle of the copy before (SPEC-0015, fact 8), and
  the gates are not read (A10). The generation of `Discovered` marks a change
  of its spec not yet observed (Freshness).

Machine:

| Kind    | Sums it up | Degraded from                                                                                                                                                                                                                                                                       | Facts                             |
| ------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Machine | `Ready`    | another condition of positive polarity: in practice one of a third party, since `Ready` merges the others, `OwnerRemediated` and `ExternallyRemediated` count only while `HealthCheckSucceeded` is not `True` (P21), and P4 and P5 leave out `UpToDate` and the wait of `Available` | R2.31, R2.45, R2.46, R2.53, R2.54 |

- `Ready` already merges `BootstrapConfigReady`, `InfrastructureReady`,
  `NodeHealthy`, `HealthCheckSucceeded` and the readiness gates, the six of
  KubeadmControlPlane included, each with its polarity (R2.46, R2.55).
  `NodeReady` is not an input, but `NodeHealthy` covers the `Ready` of the
  Node (R2.45). `Available` and `UpToDate` follow P5 and P4.
- A Machine that waits for its Node, with bootstrap and infrastructure ready,
  has `NodeHealthy` `Unknown`, so its `Ready` is `Unknown` and it is Unknown,
  unless a MachineHealthCheck marks it
  (core/reconcilers/machine/machine_controller_status.go:398-412; R2.46,
  R2.53). While it provisions, its health stays the project's: Unknown, which
  keeps its own tone (D2), next to its activity Provisioning.
- A Machine whose Node was deleted stays in the phase `Running`, and
  `NodeHealthy` `False` `NodeDeleted` makes it Unhealthy (R2.44).
- Phase: the closed set of R2.43; a value outside it reads Unknown (R2.43),
  and `Failed` takes the "deprecated" label (P6).

MachineSet, MachineDeployment and MachinePool:

| Kind              | Sums it up                                                                   | Degraded from                                               | Facts               |
| ----------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------- |
| MachineSet        | What stands for one (P9): `status.availableReplicas` against `spec.replicas` | `MachinesReady`                                             | R2.56, R2.57, R2.58 |
| MachineDeployment | `Available`                                                                  | `MachinesReady`                                             | R2.62, R2.63        |
| MachinePool       | What stands for one (P10): its Machines, when it has them                    | one of its Machines that is not deleting and is not `Ready` | R2.66 to R2.69, H1  |

- **P9.** Proposed: a MachineSet is Unknown while `spec.replicas` or
  `status.availableReplicas` is unset, Unhealthy while fewer Machines are
  available than `spec.replicas`, and otherwise read by point 3, with
  `MachinesReady`. R2.58 makes `MachinesReady` and the counters against
  `spec.replicas` stand for a summary. `MachinesReady`
  alone would make a MachineSet Unhealthy at every scale down, since it
  counts the deleting Machines, which are never `Ready`
  (core/reconcilers/machineset/machineset_controller_status.go:236-281;
  api/core/v1beta2/machine_types.go:122-124). The counters leave the
  deleting Machines out, since they are not available, and so are the
  Machines of an in-place update (R2.56;
  core/reconcilers/machineset/machineset_controller_status.go:80-108): a
  MachineSet then reads as the `Available` of a MachineDeployment with
  `maxUnavailable` 0 does (R2.60, R2.63). It reads Unhealthy while one of its
  Machines starts, waits for `minReadySeconds`, updates in place or is
  replaced, in the tone of progress that the activities of its Machines give
  it (D2).
- **P10.** Proposed: a MachinePool with Machines is read as a MachineSet
  (P9), on its `status.availableReplicas`, which then counts the `Available`
  of its Machines (R2.67), and is Degraded when one of its Machines that is
  not deleting is not `Ready`. Its Machines are those it
  controls (R3.4). With no Machine and `spec.replicas` above zero it is
  Unknown, with the reason that no Machine stands for its instances, and the
  deprecated `v1beta1` `Ready` next to it with its label, as the evidence it
  is (H1, A2, A5). With `spec.replicas` 0 and no Machine it is Healthy, where
  H1 says Unknown: a pool asked to run nothing has no instance whose
  readiness is unknown, and a MachineSet without Machines reports
  `MachinesReady` `True` `NoReplicas` (R2.57). When the view gave no
  `machines`, it is Unknown and notes that they were not read. A MachinePool
  writes no health condition at `v1beta2`, its counters copy the instances
  of its provider when the provider keeps no Machines, and its `v1beta1`
  readiness does not follow a Node that turns not ready after joining
  (R2.67, R2.69).
- The phases are the closed sets of R2.61 and R2.68; a value outside them
  reads Unknown, and `Failed` takes the "deprecated" label (P6). The phase
  `Running` of a MachineDeployment says nothing of readiness (R2.61).

MachineHealthCheck:

| Kind               | Sums it up                             | Degraded from | Facts                   |
| ------------------ | -------------------------------------- | ------------- | ----------------------- |
| MachineHealthCheck | What stands for one (P11): its targets | none          | R2.70, R2.71, R2.72, H1 |

- **P11.** Proposed: a MachineHealthCheck is Unknown while its status or
  `RemediationAllowed` is missing, and Healthy when `status.currentHealthy`
  equals `status.expectedMachines`. Otherwise, with the Machines of its
  targets from the view, it is Degraded when one of them has
  `HealthCheckSucceeded` `False`, and Healthy when none has: the others are
  starting, deleting or inside a timeout, which the check counts as not
  healthy for its limit only (R2.71;
  core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:384-416;
  core/reconcilers/machinehealthcheck/machinehealthcheck_controller.go:792-794).
  Without them it is Unknown, with the note that the targets were not read,
  since the count alone does not tell a target that starts from one that
  failed. It is never Unhealthy: its targets carry their own health. Whether
  remediation is allowed is a mark of its own, next to the health: allowed,
  or not allowed, from `RemediationAllowed`, with the weight of that
  condition (H3, P31) and the message of the project. The reason
  `TooManyUnhealthy` covers both a count above the limit and, with
  `unhealthyInRange`, a count below the range, none included, which only
  the message tells apart (R2.72;
  core/reconcilers/machinehealthcheck/machinehealthcheck_controller.go:731-756).
  Beside the two, which do not change with them, the model gives four outputs,
  through `healthCheckOf` and nowhere else, by the rules of SPEC-0013, P5: how
  many targets are healthy, unhealthy and waiting; for each target that is not
  unhealthy, the earliest time at which it can turn so and what makes it so,
  as far as the check, the Machine and the Cluster tell; the remediation of each
  unhealthy target; and what holds remediation back, a list in a fixed order.
  They are codes and data, and the views have the words. The counts come from
  the status of the check and from the conditions of the Machines: the model
  never judges a target again, so they hold at `v1.14.4` and at `v1.15.1`, which
  count a target inside a timeout differently (SPEC-0013, F14). With the four
  comes what the check looks for, from one reader, `checksOf`, which reads the
  `healthCheck` of a part of a ClusterClass too: the startup timeout, the
  conditions of a Machine and of a Node, and how many expressions of `v1.15`.
  Those of a Node and the expressions have no part in the time above.

KubeadmControlPlane and KubeadmConfig:

| Kind                | Sums it up  | Degraded from                                                                                                     | Facts                   |
| ------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------- |
| KubeadmControlPlane | `Available` | `EtcdClusterHealthy`, `ControlPlaneComponentsHealthy` and `MachinesReady`; `Initialized`; `CertificatesAvailable` | R2.78, R2.79, R2.80, H1 |
| KubeadmConfig       | `Ready`     | none: its other two conditions are the inputs of `Ready`                                                          | R2.83                   |

- KubeadmControlPlane has no `Ready` (R2.79). With external etcd,
  `EtcdClusterHealthy` can stay `Unknown`, which changes nothing (R2.80, H1).
- Before it is initialized, its `Available` is `False` (R2.78): it reads
  Unhealthy, in the tone of progress of the first provisioning of its
  Cluster, which every object of the Cluster takes for its tone (D2).
  After its initialization, a control plane of one replica reads Unhealthy
  until its Machine is `Available`, in the tone of progress while that
  Machine is Provisioning (D2, D3).
- Its `EtcdClusterHealthy` and `ControlPlaneComponentsHealthy` go `False`
  while a Machine joins or leaves, also for an etcd member that has no
  Machine yet, which the project calls an error since it cannot tell a
  member that starts from one that does not (R2.80;
  controlplane/kubeadm/pkg/workload_cluster_conditions.go:438-447): the
  KubeadmControlPlane then reads Degraded, in the tone of progress while it
  rolls out, scales or replaces a Machine (D1, D2).
- The `DataSecretAvailable` of a KubeadmConfig is `False` `NotAvailable`
  both while it waits for the infrastructure or the control plane and when
  its data cannot be built, which only the message tells apart (R2.83). It
  reads Unhealthy while it waits, in the tone of progress while it is
  Provisioning within its threshold (P17, D2); a worker waits for the
  control plane only until it is initialized (R2.82), and the 30 minutes of
  its Cluster are the floor of that threshold (P2).

ClusterResourceSet, IPAM and providers:

| Kind                            | Sums it up                                                         | Degraded from                                                                                            | Facts            |
| ------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ---------------- |
| ClusterResourceSet              | `ResourcesApplied`, with its bindings (P12)                        | a resource of `spec.resources` missing from, or not applied in, the binding of a Cluster                 | R2.84, R2.85, H1 |
| IPAddressClaim                  | `Ready`, else `status.addressRef` (P13)                            | none                                                                                                     | R2.86            |
| The seven kinds of the operator | `Ready`, else `ProviderInstalled` and `PreflightCheckPassed` (P14) | `PreflightCheckPassed` but while it waits for the core provider, `ProviderInstalled`, `ProviderUpgraded` | R2.88, H1        |

- **P12.** Proposed: a ClusterResourceSet whose `ResourcesApplied` is `True`
  is Degraded when, in a binding that holds an entry for it, a resource of
  its `spec.resources` has no entry or has `applied` false, and Healthy
  otherwise. A binding of which the view says that the ClusterResourceSet no
  longer reaches its Cluster gives no issue, since nothing will apply the
  resource there; one of which the view does not say it counts. For each
  binding that holds an entry for it, of a Cluster that it reaches or not, the
  result gives each resource one of five states: applied; not applied,
  `applied` false with a hash; content not read, `applied` false with no hash;
  missing, with no entry; and no longer named, an entry whose resource
  `spec.resources` does not name, which is no issue. It gives each its
  `lastAppliedTime`, and reads whether there is a hash, never the hash
  (SPEC-0014, P6). The details list the result Cluster by Cluster. With no entry
  in any binding and no `ResourcesApplied`, it is Unknown with the note that
  it applied to no Cluster; without `bindings` from the view, its health
  rests on `ResourcesApplied` alone, with the note that the bindings were
  not read. The project sets `ResourcesApplied` `True` with a resource
  missing, and records that resource only by the absence of an entry
  (R2.84); a failed apply records `applied` false
  (core/reconcilers/clusterresourceset/clusterresourceset_controller.go:387-440).
  The controller writes the entry of a Cluster before it tries to reach it,
  and reports one that it cannot reach yet as `ResourcesApplied` `False`
  `InternalError`, the reason it also writes when it cannot list the
  Clusters or read a resource
  (core/reconcilers/clusterresourceset/clusterresourceset_controller.go:170-180,
  317-324, 347-384). So a ClusterResourceSet reads Unhealthy while a new
  Cluster of its bindings comes up, as the project says (D1), with the
  message of the project, in the tone of progress while that Cluster is in
  its first provisioning, its control plane not yet initialized, which the
  ClusterResourceSet takes for its tone (D2); the test tier of SPEC-0002
  applies its network add-on in this way.
- **P13.** Proposed: an IPAddressClaim with no `Ready` is Healthy when its
  `status.addressRef` is set, and Unknown otherwise. The provider writes
  both (R2.86), but the contract of the book asks for a `Ready` condition on
  the pool only, asks the provider to set `status.addressRef` on the claim,
  and has the infrastructure provider wait for that reference
  (docs/book/src/developer/providers/contracts/ipam.md:17-24, 36-49, 78). A
  provider that writes no `Ready` on its claims would otherwise leave every
  claim Unknown. That a claim waits for its address, and since when, is no
  health: it is its activity Provisioning (D3; SPEC-0015, P6).
- **P14.** Proposed: a kind of the operator is Provisioning while its
  `status.installedVersion` is unset, which the operator writes after the
  first installation that succeeds (R2.88), and Upgrading while that
  version is set and differs from `spec.version`, which is when the
  operator upgrades it
  (cluster-api-operator:internal/controller/phase_lifecycle.go:43-56). Both
  are Blocked when `ProviderInstalled` or `ProviderUpgraded` is `False`, or
  `PreflightCheckPassed` is `False` with a reason other than
  `WaitingForCoreProviderReady` (D4, P18).
  - The wait for the core provider, `PreflightCheckPassed` `False` with the
    reason `WaitingForCoreProviderReady`, is a step of those activities,
    Progressing, since the operator treats it as no error
    (cluster-api-operator:internal/controller/preflight_checks.go:51,
    147-158, 246-259;
    cluster-api-operator:internal/controller/genericprovider_controller.go:193-198).
    It looks only for a `CoreProvider` object of the operator, so without
    one it lasts for good: past the threshold of the activity, 600 seconds
    (P2), the mark of the activity takes the tone of a warning, and so does
    that of a health that is Degraded (D2, P31). When the kind is installed and
    up to date, the wait is no activity of its own, and the kind reads
    Degraded in the tone of its health: the operator holds it back while the
    core provider, which carries the failure, is not ready.
  - The health follows H1. With `Ready`, the kind is Healthy only when
    `PreflightCheckPassed`, `ProviderInstalled` and `Ready` are all `True`,
    Unhealthy when `Ready` is `False`, and Degraded otherwise. `Ready` is
    not written while `ProviderInstalled` is not `True` (R2.88); with no
    `Ready`, the kind is Unhealthy when `ProviderInstalled` is `False`, or
    `PreflightCheckPassed` is `False` with another reason than the wait,
    since a first installation that failed is the project's own statement
    that the provider does not run
    (cluster-api-operator:internal/controller/genericprovider_controller.go:240-248),
    and Unknown otherwise.
  - `ProviderUpgraded`, which H1 does not name, counts by point 3 while
    `status.installedVersion` differs from `spec.version`: it is `False`
    after an upgrade that failed
    (cluster-api-operator:internal/controller/phase_lifecycle.go:62-76), and
    `ProviderInstalled` also turns `False` when an upgrade cannot fetch its
    manifests
    (cluster-api-operator:internal/controller/phase_lifecycle.go:78-79),
    which reads as an upgrade that failed and not as an installation, since
    the installed version stays. Once the two versions match again,
    `ProviderUpgraded` `False` is stale: only an upgrade that succeeds
    writes it `True`, and the operator returns before it when the versions
    match (cluster-api-operator:internal/controller/phase_lifecycle.go:49-54,
    71-76). It is then no issue of health, weighs At rest and is noted as
    stale, as P6 does for the failure fields that the project never clears.

Objects of a provider:

| Role                                         | Sums it up                                            | Degraded from                          | Facts                                                                              |
| -------------------------------------------- | ----------------------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------- |
| Infrastructure cluster                       | `Ready`                                               | another condition of positive polarity | R2.26; docs/book/src/developer/providers/contracts/infra-cluster.md:381-399        |
| Control plane other than KubeadmControlPlane | `Available`, else `Ready`                             | another condition of positive polarity | R2.26, R4.22; docs/book/src/developer/providers/contracts/control-plane.md:740-758 |
| Infrastructure machine                       | `Ready`                                               | another condition of positive polarity | R2.51; docs/book/src/developer/providers/contracts/infra-machine.md:364            |
| Bootstrap config other than KubeadmConfig    | `Ready`                                               | another condition of positive polarity | R2.51; docs/book/src/developer/providers/contracts/bootstrap-config.md:304         |
| Infrastructure machine pool                  | `Ready`                                               | another condition of positive polarity | docs/book/src/developer/providers/contracts/infra-machinepool.md:377               |
| IPAM pool                                    | `Ready`                                               | another condition of positive polarity | docs/book/src/developer/providers/contracts/ipam.md:17-24                          |
| Remediation request                          | none: no contract of the book names a condition of it | none                                   | R1.15, R3.15                                                                       |

- **P15.** Proposed: the role comes from the reference that names the
  object (R1.15), and the conditions from `status.v1beta2.conditions` when
  that list is present, else from `status.conditions`, as the project reads
  them (R2.93, R4.29). The `severity` of a condition of the `v1beta1`
  contract is shown in the list of conditions with a "deprecated" label and
  has no weight, since the mirror of the project copies only the status, the
  reason, the message and the time (R2.93, R2.95, A5). A remediation
  request is Unknown, with the note that no contract names its status, and
  its conditions are listed with their weights. An object whose role the
  view did not give is Unknown, with the note that its role is not known:
  the summary depends on it.

  The contracts of the five roles that a Cluster rests on, all but the IPAM pool
  and the remediation request, ask for a field, the one that ends the
  Provisioning of P17, and speak of the condition as one that can be missing:
  "If a condition with type `Ready` exist"
  (docs/book/src/developer/providers/contracts/infra-cluster.md:397,
  infra-machine.md:364, infra-machinepool.md:377, bootstrap-config.md:304, and
  control-plane.md:756 with `Available`). An object of one of the five that
  writes no condition that sums it up rests on that field: Healthy when it is
  `true`, or Degraded when another condition of positive polarity is `False`;
  until then it is Unknown, as with any missing summary. With no `contract`
  given, the fields read are those of `v1beta2`. The project falls back
  on the same field for the `InfrastructureReady` and the `ControlPlaneAvailable`
  of a Cluster
  (cluster-api-v1.15.1:core/reconcilers/cluster/cluster_controller_status.go:367-374,
  468-475) and for the `BootstrapConfigReady` and the `InfrastructureReady` of a
  Machine
  (cluster-api-v1.15.1:core/reconcilers/machine/machine_controller_status.go:89-96,
  160-167). As soon as the object writes the condition, the condition alone
  counts, whatever the field says.

  The contract asks for that field to orchestrate the first provisioning
  (docs/book/src/developer/providers/contracts/control-plane.md:680-687): it says
  that the object was ready once. So it stands for the condition only while
  nothing else that the object writes says that it is not ready, and with any of
  these the object is Unknown, as with a missing summary:
  - the condition that sums it up, other than `True`, in a list that its reading
    leaves aside: `status.conditions` beside `status.v1beta2.conditions`, or
    `status.deprecated.v1beta1.conditions`;
  - `status.failureReason` or `status.failureMessage`, the terminal failure of the
    contract `v1beta1`
    (docs/book/src/developer/providers/contracts/control-plane.md:807-809);
  - for a control plane, fewer replicas available than `spec.replicas`, as the
    project counts them at each contract
    (core/reconcilers/cluster/cluster_controller_status.go:150-164), or fewer
    ready, by `status.readyReplicas`; and at `v1beta1` a `status.ready` that is
    `false`, since the field is another there;
  - one of these fields that cannot be read, which may say so too, with its note.

Kinds with no status:

- **P16.** Proposed: MachineDrainRule, KubeadmConfigTemplate,
  KubeadmControlPlaneTemplate, IPAddress, ClusterResourceSetBinding, the
  `Provider` of `clusterctl` and the templates of a provider have no health
  (H1; R1, R2.73, R2.85, R2.86, R2.87). Their one activity is Deleting, from
  the deletion timestamp (H2); neither Idle nor Unknown is shown for them,
  since either would speak of a status they do not have. A view of one of
  these kinds alone shows no column of health or activity, and shows
  Deleting as the state of a row that is deleting; a view that shows them
  next to kinds with a status, such as the tree, shows N/A in the cell of
  health, as the kit asks of a missing value (kit, `docs/design.md`,
  "Lists").

### Activity

The sources of each activity of H2, the time it has lasted from, and when it
is Blocked. The views show every activity that holds, with its state and
how long it has lasted, through the duration component of the host.

| Activity       | Kinds                                                                                                                          | Holds when                                                                                                                                                                                                                                                                                                                          | Since                                                                                | Blocked when                                                                                                                                        | Facts                                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Deleting       | every kind                                                                                                                     | `metadata.deletionTimestamp` is set                                                                                                                                                                                                                                                                                                 | the deletion timestamp                                                               | `DeletingNode` on a Machine; on a Cluster, a `TopologyReconciled` whose message says `Following hooks are blocking delete`; while paused (P18, P33) | H2, R2.25, R2.49, R2.81                              |
| Paused         | every kind with a status                                                                                                       | `Paused` is `True`, or the pause is requested (P19)                                                                                                                                                                                                                                                                                 | the transition of `Paused` to `True`; none when it is only requested                 | never                                                                                                                                               | H2, R4.59                                            |
| Rollout paused | MachineDeployment                                                                                                              | `spec.paused` is true while `RollingOut` is `True`; it takes the place of Rolling out                                                                                                                                                                                                                                               | none: no time is written for it                                                      | the reason `RolloutBlocked`; while paused (P18, P33)                                                                                                | H2, R2.65, R4.44, P18                                |
| Provisioning   | Cluster                                                                                                                        | its control plane is not initialized, or one of its parts is Provisioning (D3)                                                                                                                                                                                                                                                      | its creation, else the start of the Provisioning of the part                         | `TopologyReconciled` is `False` `ClusterCreating`; while paused (P18, P33)                                                                          | H2, R2.11, R2.23, R2.28, D3                          |
| Provisioning   | Machine                                                                                                                        | its phase is `Pending`, `Provisioning` or `Provisioned`, and it has no Node; or it is not `Available` and younger than its threshold; or its `Available` is `False` `WaitingForMinReadySeconds` (D3)                                                                                                                                | its creation                                                                         | while paused (P33)                                                                                                                                  | H2, R2.42, R2.43, D3, P5                             |
| Provisioning   | MachineSet, MachineDeployment, MachinePool, KubeadmControlPlane                                                                | one of its Machines is Provisioning; a MachinePool with no Machine as P17 says, and never at 0 replicas                                                                                                                                                                                                                             | the creation of the oldest of those Machines; none for a MachinePool with no Machine | while paused (P33)                                                                                                                                  | H2, R2.66, R2.68, D3, P17                            |
| Provisioning   | bootstrap config, infrastructure machine, infrastructure cluster, control plane of a provider, infrastructure machine pool     | the field of its contract that P17 names is not true                                                                                                                                                                                                                                                                                | its creation                                                                         | while paused (P33)                                                                                                                                  | P17                                                  |
| Provisioning   | a kind of the operator                                                                                                         | `status.installedVersion` is unset (P14)                                                                                                                                                                                                                                                                                            | its creation                                                                         | as P14 says                                                                                                                                         | P14, R2.88                                           |
| Provisioning   | IPAddressClaim                                                                                                                 | `status.addressRef.name` is unset or empty (SPEC-0015, P6)                                                                                                                                                                                                                                                                          | its creation                                                                         | `Ready` `False` with `AllocationFailed`, `PoolNotReady` or `PoolExhausted` (P18); while paused (P33)                                                | R2.86; SPEC-0015, facts 2 and 5                      |
| Upgrading      | Cluster with a topology                                                                                                        | `TopologyReconciled` is `False` with `ClusterUpgrading`, `MachineDeploymentsUpgradeDeferred` or `MachinePoolsUpgradeDeferred`                                                                                                                                                                                                       | the transition of `TopologyReconciled` (P34)                                         | a deferred reason, or a message that says `Following hooks are blocking upgrade`; while paused (P18, P33)                                           | H2, R2.23                                            |
| Upgrading      | KubeadmControlPlane, and a control plane through the contract                                                                  | the project says that it is upgrading: `spec.version` is greater than an entry of `status.versions`, or than `status.version` when the list is absent or empty, or differs from it only by words of its build metadata; never when neither is set or the version is empty, and never for a downgrade, which reads Rolling out (P28) | none: no time is written (P34)                                                       | while paused (P33)                                                                                                                                  | H2, R2.75; internal/contract/controlplane.go:295-352 |
| Upgrading      | a kind of the operator                                                                                                         | `status.installedVersion` is set and differs from `spec.version` (P14)                                                                                                                                                                                                                                                              | none: no time is written (P34)                                                       | as P14 says                                                                                                                                         | P14                                                  |
| Rolling out    | every kind that writes `RollingOut`: Cluster, MachineDeployment, KubeadmControlPlane, a control plane of a provider            | `RollingOut` is `True` while its controller rolls the object, not under `OnDelete`; a Cluster through a part that rolls out (P4)                                                                                                                                                                                                    | its transition                                                                       | the reason `RolloutBlocked`; while paused (P18, P33)                                                                                                | H2, R2.19, R2.62, R2.64, R2.78, P1, P4, P18          |
| Scaling up     | every kind that writes `ScalingUp`: Cluster, MachineSet, MachineDeployment, KubeadmControlPlane, a control plane of a provider | `ScalingUp` is `True`                                                                                                                                                                                                                                                                                                               | its transition                                                                       | while paused (P33), and never for a message that says ` is blocked because` (D4)                                                                    | H2, R2.19, R2.57, R2.59, R2.62, R2.78, P1            |
| Scaling up     | MachinePool                                                                                                                    | P20                                                                                                                                                                                                                                                                                                                                 | none: no time is written (P34)                                                       | while paused (P33)                                                                                                                                  | P20                                                  |
| Scaling down   | every kind that writes `ScalingDown`, as Scaling up                                                                            | `ScalingDown` is `True`                                                                                                                                                                                                                                                                                                             | its transition                                                                       | as Scaling up (D4, P33)                                                                                                                             | H2, R2.19, R2.57, R2.62, R2.78, P1                   |
| Scaling down   | MachinePool                                                                                                                    | P20                                                                                                                                                                                                                                                                                                                                 | none: no time is written (P34)                                                       | while paused (P33)                                                                                                                                  | P20                                                  |
| Remediating    | every kind that writes `Remediating`: Cluster, MachineSet, MachineDeployment, KubeadmControlPlane                              | `Remediating` is `True`                                                                                                                                                                                                                                                                                                             | its transition                                                                       | none of its Machines in remediation can be remediated (P21); while paused (P33)                                                                     | H2, R2.31, R2.57, R2.62, R2.78                       |
| Remediating    | Machine                                                                                                                        | P21                                                                                                                                                                                                                                                                                                                                 | the transition of that condition                                                     | the reasons of P21; while paused (P33)                                                                                                              | P21                                                  |
| Updating       | Machine                                                                                                                        | `Updating` is `True`                                                                                                                                                                                                                                                                                                                | its transition                                                                       | the reason `InPlaceUpdateFailed` or `InPlaceUpdateBlocked`; while paused (P18, P33)                                                                 | H2, R2.45; api/core/v1beta2/machine_types.go:177-186 |
| Replacing      | MachineSet, MachineDeployment, MachinePool, KubeadmControlPlane                                                                | one of its Machines is deleting, and it has fewer Machines that are not deleting than `spec.replicas` (D3)                                                                                                                                                                                                                          | the deletion timestamp of the oldest of those Machines                               | while paused (P33)                                                                                                                                  | D3                                                   |
| Idle           | every kind with a status                                                                                                       | every source was read and none of the above holds                                                                                                                                                                                                                                                                                   | none                                                                                 | never                                                                                                                                               | H2, P1                                               |
| Unknown        | every kind with a status                                                                                                       | a source cannot be read (P1)                                                                                                                                                                                                                                                                                                        | none                                                                                 | never                                                                                                                                               | P1                                                   |

At `v1.14.4`, a condition of an activity that is `True` gives the state
Progressing with one of these reasons, unless D4 makes it Blocked:
`RollingOut`, `ScalingUp`, `ScalingDown` and `Remediating`
(api/core/v1beta2/condition_consts.go:125-144); `Paused`
(api/core/v1beta2/condition_consts.go:176); `InPlaceUpdating` and
`InPlaceUpdateFailed` for `Updating`; and the stages of `Deleting` of R2.25,
R2.49 and R2.81, with `Deleting` on a MachineSet and a MachineDeployment
(api/core/v1beta2/machineset_types.go:253;
api/core/v1beta2/machinedeployment_types.go:229). `v1.15` adds three, which
`v1.14.4` never writes, and the sets hold them too:
`WaitingForRolloutDecision` and `RolloutBlocked` for `RollingOut`, on a
MachineDeployment and a KubeadmControlPlane
(cluster-api-v1.15.1:api/core/v1beta2/machinedeployment_types.go:163-169;
cluster-api-v1.15.1:api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:250-256),
and `InPlaceUpdateBlocked` for `Updating`
(cluster-api-v1.15.1:api/core/v1beta2/machine_types.go:203-204). `InternalError`
and any other reason of these conditions give the state Unknown (P1).

**D3.** Decided: the activities that the Machines of an object make, with
no clock:

- A Machine is Provisioning while its phase is `Pending`, `Provisioning` or
  `Provisioned`, the phases of a Machine with no Node yet, which the
  project computes from its bootstrap data, its infrastructure and its
  `status.nodeRef` (R2.43;
  core/reconcilers/machine/machine_controller_status.go:918-954); its tone
  turns to a warning past its threshold (D2). It is Provisioning also while
  it is not `Available` and is younger than its threshold, whatever its
  phase: a Machine that has its Node is not ready at once, and a provider
  can say that the infrastructure is provisioned before the bootstrap ends,
  as the development provider does
  (test/infrastructure/docker/internal/controllers/backends/docker/dockermachine_backend.go:124-142).
  And it is Provisioning, whatever its age, while its `Available` is `False`
  with the reason `WaitingForMinReadySeconds`, a wait that
  `spec.minReadySeconds` bounds (P5).
- A MachineSet, a MachineDeployment, a MachinePool and a
  KubeadmControlPlane are Provisioning while one of their Machines is,
  since the oldest such Machine was created; and Replacing, a member that
  this spec adds to the closed set of H2, while one of their Machines is
  deleting and they have fewer Machines that are not deleting than they
  want, their `spec.replicas`. A Machine deleted by hand, a remediation, or a
  rollout with `maxUnavailable` above zero leaves its owner short with no
  activity of the project: `ScalingUp` and `ScalingDown` stay `False`, since
  the deleting Machine still counts, and the owner creates the replacement
  only once it is gone
  (core/reconcilers/machineset/machineset_controller.go:621-622, 778-789;
  core/reconcilers/machineset/machineset_controller_status.go:138-153).
- A Cluster is Provisioning until its control plane is initialized, its
  `ControlPlaneInitialized` `True`, which never changes once `True`
  (R2.19), or while one of its parts, its control plane, a
  MachineDeployment or a MachinePool, is Provisioning.
- The other activities come from the conditions of the same names (H2,
  P1). Nothing is Provisioning or Replacing once the Machines that make it
  so are gone or no longer are, nor while the object itself is deleting:
  its deletion is then what it does (H1, H2).

**P17.** Proposed: Provisioning holds also, with no clock, for the objects
that provision with the kinds of D3, until the field of their contract says
that they are ready: `status.initialization.provisioned` for an
infrastructure cluster or machine,
`status.initialization.controlPlaneInitialized` for a control plane of a
provider, `status.initialization.dataSecretCreated` for a bootstrap config,
a KubeadmConfig included (R2.82), and under the `v1beta1` contract
`status.ready`, or `status.initialized` for a control plane (R2.10, R2.11,
R2.38; internal/contract/bootstrap.go:36-46;
internal/contract/controlplane.go:182-192;
internal/contract/infrastructure_cluster.go:58-68;
internal/contract/infrastructure_machine.go:46-56). An infrastructure
machine pool is provisioned when either `status.initialization.provisioned`
or `status.ready` is true: the contract of `v1.14.4` names the first, and
the MachinePool controller of `v1.14.4` reads the second
(docs/book/src/developer/providers/contracts/infra-machinepool.md:313-315;
controllers/external/util.go:271-278;
core/reconcilers/machinepool/machinepool_controller_phases.go:284-289;
R2.66). A MachinePool with no Machine is Provisioning while its
`spec.replicas` is above zero and its `status.nodeRefs` is empty, as H2
says; at 0 replicas it is not, since its `status.nodeRefs` stays or becomes
empty with nothing to provision
(core/reconcilers/machinepool/machinepool_controller_noderef.go:72-104,
227-230). A kind of the operator is Provisioning as P14 says. These objects
provision with the kinds of H2 and D3, and each reports itself not ready
while it does: without the activity they would read Unhealthy, in the tone
of their health, for the whole creation of every cluster (R2.78, R2.83).
An IPAddressClaim is Provisioning while its `status.addressRef` names no
address: nothing asks its provider for a `Ready` on it (P13), so its health
alone would not say that it waits (SPEC-0015, P6).

**D4.** Decided: an activity is Blocked only when the project names a
failure or a stop: a reason such as `InPlaceUpdateFailed`;
`CannotBeRemediated`, except when its message says that the Machine is
pending removal due to a rollout (P21); a lifecycle hook whose message says
that it is blocking; `ClusterCreating`; a deferred upgrade; and a pause
(P33). The text ` is blocked because`, which KubeadmControlPlane,
MachineSet and MachineDeployment add to the message of a scale, is never
read as Blocked: it stays in the message shown, and the tone of D2 tells a
wait that lasts. The same text carries the waits of the preflight checks,
which come with every creation of a control plane of several Machines,
every rollout and every topology upgrade, and which the project logs as on
hold until the checks pass
(controlplane/kubeadm/reconcilers/kubeadmcontrolplane/status.go:336-344,
381-389, 873-899;
controlplane/kubeadm/reconcilers/kubeadmcontrolplane/preflight.go:111-121,
166-217; core/reconcilers/machineset/machineset_preflight.go:143,
154-193), and real blocks, missing certificates, for which the preflight
check says that the intervention of the user is required, and a template
that does not exist
(controlplane/kubeadm/reconcilers/kubeadmcontrolplane/preflight.go:99-108;
controlplane/kubeadm/reconcilers/kubeadmcontrolplane/status.go:339-341,
888-890; core/reconcilers/machineset/machineset_controller_status.go:157-167;
core/reconcilers/machinedeployment/machinedeployment_status.go:290-294).
Read as Blocked, it made every normal rollout read blocked; read as a wait
within a clock, it needed the holds that D1 removes. The message, shown as
the project wrote it, says which.

**P18.** Proposed: D4 counts these, each a failure or a stop that the project
names, at `v1.14.4` where a bullet names no release:

- `Updating` `True` `InPlaceUpdateFailed` on a Machine (R2.45;
  core/reconcilers/machine/machine_controller_inplace_update.go:102-106).
- `Updating` `True` `InPlaceUpdateBlocked` on a Machine, which `v1.15` writes
  when an extension answers that the update in place is blocked
  (cluster-api-v1.15.1:core/reconcilers/machine/machine_controller_inplace_update.go:258-261).
- `RollingOut` `True` `RolloutBlocked` on a MachineDeployment and a
  KubeadmControlPlane, which `v1.15` writes when an extension allows no
  operation that the rollout can use
  (cluster-api-v1.15.1:core/reconcilers/machinedeployment/machinedeployment_status.go:236-247;
  cluster-api-v1.15.1:controlplane/kubeadm/reconcilers/kubeadmcontrolplane/status.go:312-322).
  `WaitingForRolloutDecision` is progress: the project waits for an answer.
- `Deleting` `True` `DeletingNode` on a Machine, which the controller writes
  only when it fails to delete the Node, with "Error deleting Node"
  (core/reconcilers/machine/machine_controller.go:666-676).
- On a deleting Cluster, a `TopologyReconciled` with the reason `Deleting`
  whose message says `Following hooks are blocking delete`, which the
  topology controller writes while a `BeforeClusterDelete` hook holds the
  deletion (core/reconcilers/topology/cluster/status.go:134-153;
  exp/topology/scope/hookresponsetracker.go:84-105). The reason
  `WaitingForBeforeDeleteHook` of its `Deleting` alone is progress: the
  Cluster controller writes it until the Cluster is marked as ready to be
  deleted, which happens at once when no extension serves the hook (R2.25;
  core/reconcilers/cluster/cluster_controller.go:347-352;
  core/reconcilers/topology/cluster/cluster_controller.go:560-571).
- `TopologyReconciled` `False` `ClusterCreating`, which is written only
  while a `BeforeClusterCreate` hook holds the creation (R2.23;
  core/reconcilers/topology/cluster/status.go:180-197). The Cluster has no
  reference to a control plane yet, for which the project writes its
  `ControlPlaneInitialized` `Unknown` `DoesNotExist`, never `False`
  (cluster-api-v1.15.1:core/reconcilers/cluster/cluster_controller_status.go:551-573):
  so that reason makes it Provisioning by itself, while
  `ControlPlaneInitialized` is not `True`, with `TopologyReconciled`, whose
  message names the hook, as the condition of the activity; and the deferred
  reasons, an upgrade that the annotations hold (R2.23, R3.21;
  core/reconcilers/topology/cluster/status.go:263-301).
- A `ClusterUpgrading` whose message says
  `Following hooks are blocking upgrade`, which the topology controller
  writes for a hook that holds the upgrade
  (core/reconcilers/topology/cluster/status.go:240-243).
- `Ready` `False` on an IPAddressClaim with no address, with one of the
  three reasons that its types define for it, `AllocationFailed`,
  `PoolNotReady` and `PoolExhausted` (SPEC-0015, P6;
  api/ipam/v1beta2/ipaddressclaim_types.go:28-41).
- The reasons of P21, for the remediation of a Machine and of its owner;
  and the steps of a kind of the operator that failed (P14).
- Any activity of an object that is paused (P33).

The text of a hook is matched anywhere in the message of the
`TopologyReconciled` of the Cluster, which the topology controller writes
itself, and never in an aggregate, which puts the message of a part under
its own line (util/conditions/merge_strategies.go:488-496, 561-596). The
message is read for meaning only there and for the remediation of P21
(P27), so a new wording in a later minor (R1.32) changes nothing but them,
which the drift watch checks.

**P19.** Proposed: the pause is also read from its request when the
`Paused` condition does not say it yet, for the kinds whose controllers
honour the request and as they honour it (R4.57, R4.58). For Cluster,
MachineDeployment, MachineSet, Machine, MachinePool, MachineHealthCheck,
KubeadmControlPlane and KubeadmConfig, and for an infrastructure cluster,
machine or machine pool and a control plane of a provider, whose contracts
ask the same of their controllers, the request is the annotation
`cluster.x-k8s.io/paused` on the object, by its presence, whatever its
value, or `spec.paused` of its Cluster
(docs/book/src/developer/providers/contracts/infra-cluster.md:538-542;
docs/book/src/developer/providers/contracts/infra-machine.md:526-530;
docs/book/src/developer/providers/contracts/infra-machinepool.md:354-358;
docs/book/src/developer/providers/contracts/control-plane.md:967-971). For
ClusterResourceSet, ClusterClass and ExtensionConfig it is their own
annotation alone (R2.3). For an IPAddressClaim it is the field or the
annotation of its Cluster, and not its own, as the contract of the book asks
of its provider (docs/book/src/developer/providers/contracts/ipam.md:37-41).
Its Cluster is the one that `spec.clusterName` names, else the one of its
label `cluster.x-k8s.io/cluster-name`, which the same lines read and call
deprecated (SPEC-0015, P5). A Cluster of another name that a view gives, as the
tree of the Cluster of the label does when the field names another (SPEC-0005,
P7), reads as not given, for its pause, the floor of its thresholds and its first
provisioning.
For the kinds of the operator there is none: no code of the operator reads
the annotation or the field. Among the kinds of Cluster API, the annotation
on a Cluster pauses only the Cluster (R4.57). The controllers check the
request before they write anything else (R2.2), so it is in effect from
their next reconcile, and a kind that writes no `Paused` condition, such as
an IPAddressClaim or many a provider object, has only the request. A pause
that is only requested has no time, since none is written.

**P20.** Proposed: a MachinePool is Scaling up while its `status.replicas` is
below `spec.replicas`, and Scaling down while it is above, unless its
annotation `cluster.x-k8s.io/replicas-managed-by` has a value other than
`"false"`, which says that something outside Cluster API sets the count, so
that `spec.replicas` is not the target; the project reads the annotation so
(util/annotations/helpers.go:68-71, 133-144). With either count unset, the
scale cannot be read, and the activity is Unknown (P1). A MachinePool writes
no `ScalingUp` or `ScalingDown` at `v1beta2` (R2.69); its phases `ScalingUp`
and `ScalingDown` compare `spec.replicas` with the deprecated count of ready
replicas, so they also report a Node that is not ready as a scale
(core/reconcilers/machinepool/machinepool_controller_phases.go:69-100), and
H2 forbids an activity from the phase alone; its `status.replicas` is the
count of instances of its provider (R2.66;
api/core/v1beta2/common_types.go:181-185).

**P21.** Proposed: a Machine is Remediating while its `OwnerRemediated` or
`ExternallyRemediated` condition says that a remediation is pending: it is
present, it is not itself `True`, and the `HealthCheckSucceeded` of the Machine
is not `True`. The activity is Blocked when the reason says that the
remediation cannot be started: `CannotBeRemediated` for the first, which covers
a control plane of one replica, one that a remediation would break, a move of
the etcd leader that failed and a remediation that failed `maxRetry` times; and
`RemediationTemplateNotFound` or `RemediationRequestCreationFailed` for the
second. `CannotBeRemediated` with the message that the MachineSet writes for a
Machine that its rollout removes anyway, "Machine won't be remediated because
it is pending removal due to rollout", is no stop: the rollout removes the
Machine, and the activity is Progressing
(core/reconcilers/machineset/machineset_controller.go:1680-1692). It is Unknown
with `InternalError`, and Progressing with `WaitingForRemediation`, with
`MachineDeleting`, and with `RemediationDeferred`, which waits behind the
remediations in flight, for the preflight checks of a MachineSet, for a version
that the topology has not propagated yet, for another control plane Machine
that provisions or deletes, for a check of etcd, or for the retry period after
a failure (R2.54; api/core/v1beta2/machine_types.go:329-360;
core/reconcilers/machineset/machineset_controller.go:1722-1787;
controlplane/kubeadm/reconcilers/kubeadmcontrolplane/remediation.go:190-208,
230-243, 246-282, 300-311, 322-330, 543-567). A Machine has no `Remediating`
condition, and the presence of these two alone does not say that a remediation
is pending: once the Machine passes its check again, a MachineSet and a
KubeadmControlPlane remove `OwnerRemediated`, and no controller of the project
removes `ExternallyRemediated` (R2.45). Neither is an issue of the Machine
while its `HealthCheckSucceeded` is `True`. The `Remediating` of a Cluster, a
MachineSet, a MachineDeployment and a KubeadmControlPlane is Blocked when each
of its Machines whose `OwnerRemediated` is pending so is Blocked by this rule,
one at least: the owner keeps its own condition `True` while it writes that
reason on its Machines, which the view has in `machines`.

**P33.** Proposed: while an object is paused, every other activity it holds
is Blocked, with Paused next to it. Its controllers write only the `Paused`
condition while it is paused, so the other conditions keep the values they
had when it stopped (R2.2), and a paused object that is deleting stays so
until it is resumed (R4.60): the pause is the stop that the project
declares (R4.59).

**P34.** Proposed: the duration of an activity runs from the time that the
project wrote for its start (D2): the deletion timestamp; the transition of
its condition; for Provisioning, the creation of the Machine, of the oldest
Machine that makes an owner Provisioning, of the Cluster while its control
plane is not initialized, else of the start of the Provisioning of its part,
of the object of P17 or P14, or of the IPAddressClaim; for Replacing, the
deletion timestamp of the oldest of the Machines that make it so. The duration
is never longer than the age of the object: the times of conditions are
written with the clock of a controller (util/conditions/setter.go:62-64) and
the creation with that of the API server, and the fixtures of SPEC-0002 write
status by hand, so a start before the creation counts from the creation. It is
zero while the start is after `now`, as the host shows it
(freelens:packages/utility-features/utilities/src/formatDuration.ts:55-61).
Where the project wrote no start, none is shown, and the activity counts as
past its threshold (P2): a pause that is only requested, a rollout held by
`spec.paused`, the scale of a MachinePool (P20) and the Provisioning of one
with no Machine, the Upgrading of a control plane, whose version changes with
no time, and that of a kind of the operator. The Upgrading of a Cluster runs
from the transition of its `TopologyReconciled` to `False`, the start of the
upgrade unless the condition was already `False` for another reason, since its
time changes only with its status
(core/reconcilers/topology/cluster/status.go:86-132).

### The weight of a condition

- A condition of positive polarity weighs Ok when `True` and Issue when
  `False`; one of negative polarity weighs Activity when `True` and At rest
  when `False`; any condition weighs Unknown when `Unknown` (H3). The list of
  conditions of the extension never shows a negative condition at rest as an
  error, as the drawer of the host does (R7.6).
- The polarity of a gate is the `polarity` of its entry: in
  `spec.availabilityGates` of a Cluster, or of its ClusterClass when the
  Cluster has none, and in `spec.readinessGates` of a Machine; `Negative`
  makes it negative, and `Positive` or an empty value positive (R2.21,
  R2.46; api/core/v1beta2/cluster_types.go:528-554;
  api/core/v1beta2/machine_types.go:535-551).
- A `TopologyReconciled` `False` with a reason other than `ReconcileFailed`
  and `ClusterClassNotReconciled` weighs Activity (H3); so do the conditions
  of P4 and P5. A `ProviderUpgraded` `False` that P14 finds stale weighs At
  rest. No other condition changes its weight while an activity is in
  flight (D1).
- **P22.** Proposed: a `TopologyReconciled` `False` with a reason that is
  not in the closed set of R2.23 weighs Unknown, and so does a gate with any
  `polarity` other than `Positive`, `Negative` and empty. H3 makes every
  reason but the two failures an activity, and R2.22 shows the project
  counting them as information; a reason that the release does not define
  belongs to a newer one, and the kit maps an unknown value to Unknown. The
  schema accepts only the two polarities
  (api/core/v1beta2/cluster_types.go:523-524), so the second case is tested
  at the unit layer only (kit, `docs/testing.md`, "The test environment has
  two tiers"). The health does not change either way, since a condition
  other than the summary that is `Unknown` is no issue (H1).
- **P23.** Proposed: a condition whose `observedGeneration` is below the
  `metadata.generation` of the object is marked as describing an older
  generation in the list of conditions. Each condition of `v1beta2` carries
  its own generation (R2.6), and one can lag behind the others.

### Freshness

The causes of H1 for which a health is marked stale, and that of SPEC-0015,
P12, what is read for each, and the time it holds from. A stale health keeps
its value (H1).

| Cause                        | Kinds                                                                                      | What is read                                                                                                                                                                                                                                                                                                                                        | Since                                                                       | Facts                                                                                       |
| ---------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Paused                       | every kind with a status                                                                   | the activity Paused (P19)                                                                                                                                                                                                                                                                                                                           | the transition of `Paused` to `True`; none when the pause is only requested | H1, R2.2, R2.3, R4.57, R4.58                                                                |
| Older generation             | the kinds of R2.5, and the kinds of the operator                                           | `status.observedGeneration` below `metadata.generation`, for a ClusterClass with a status also when it is absent, which is 0 (P8); for an ExtensionConfig and an IPAddressClaim, the generation of the condition that sums it up; for an object of a provider, `status.observedGeneration` when present, else that of the condition that sums it up | none: no time is written for it                                             | H1, R2.5, R2.6, R2.88; docs/book/src/developer/providers/contracts/infra-cluster.md:386-393 |
| Controller not available     | every kind with a status                                                                   | the availability of the controller of its provider, from `controllers` (P24)                                                                                                                                                                                                                                                                        | the transition that `controllers` gives                                     | H1, R1.2, R2.88, R3.20                                                                      |
| Workload cluster unreachable | Machine, MachineSet, MachineDeployment, MachinePool, the control plane, MachineHealthCheck | the `RemoteConnectionProbe` of their Cluster is `False` while its `ControlPlaneInitialized` is `True` (P25)                                                                                                                                                                                                                                         | the transition of `RemoteConnectionProbe` to `False`                        | H1, R2.30, R2.50, R2.80                                                                     |
| CA not injected              | ExtensionConfig                                                                            | the annotation `runtime.cluster.x-k8s.io/inject-ca-from-secret`, whatever its value, while `spec.clientConfig.caBundle` is unset or empty and the object is not paused                                                                                                                                                                              | none: no time is written for it                                             | SPEC-0015, fact 8 and P12                                                                   |

An older generation means a change not yet processed, a reconcile that
fails, or a pause (R2.5), and the mark says which of these it can tell: the
pause is its own cause.

**P24.** Proposed: `controllers` gives, for the manifest label of each
provider, whether its controller is available, with the time of the last
change. A kind is served by the provider of the table below. Where the
Cluster API Operator installed the provider, the view reads it from the
`Ready` of the operator's object of that provider, which copies the
`Available` of the Deployment of the controller (R2.88); the object is named
after the provider and its kind gives the type, from which the manifest
label follows (R3.19; cmd/clusterctl/api/v1alpha3/labels.go:45-62). With no
such object the availability is Unknown: the result notes it, and marks
nothing, since a controller is not called unavailable on no evidence. H1
asks for the mark, and A2 reads the kinds of the operator; a management
cluster installed by `clusterctl` has only `Provider` objects, which have no
status (R2.87), and A2 and A12 give the views no other way to the
controllers. The operator copies that `Ready` with a check of its own, so
while the operator itself is stopped, the `Ready` keeps its last value
(cluster-api-operator:internal/controller/healthcheck/healthcheck_controller.go:160-209),
which no mark can tell, as after a restart of a controller (P25).

| Kinds                                                                                                                               | Provider                                                                                               | Facts                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| Cluster, ClusterClass, Machine, MachineSet, MachineDeployment, MachinePool, MachineHealthCheck, ClusterResourceSet, ExtensionConfig | `cluster-api`                                                                                          | R1.1, R1.2                                            |
| KubeadmControlPlane                                                                                                                 | `control-plane-kubeadm`                                                                                | R1.2                                                  |
| KubeadmConfig                                                                                                                       | `bootstrap-kubeadm`                                                                                    | R1.2                                                  |
| IPAddressClaim                                                                                                                      | the label `cluster.x-k8s.io/provider` of the definition of the kind that its `spec.poolRef` names      | R1.15, R2.86, R3.20                                   |
| An object of a provider                                                                                                             | the label `cluster.x-k8s.io/provider` of its definition, which A2 already reads for the contract label | R1.2, R3.20, A2                                       |
| The kinds of the operator                                                                                                           | none: the Deployment of the operator carries no such label                                             | cluster-api-operator:config/manager/manager.yaml:7-16 |

**P25.** Proposed: the mark Workload cluster unreachable holds for the
Machines, MachineSets, MachineDeployments, MachinePools, the control plane
and the MachineHealthChecks of a Cluster whose `RemoteConnectionProbe` is
`False` while its `ControlPlaneInitialized` is `True`, and not for the
Cluster itself. `NodeReady` and `NodeHealthy` of a Machine, and the checks
of etcd and of the components of a KubeadmControlPlane, are read from the
workload cluster and keep their last value for a grace period, counted from
the later of the last probe that succeeded and the initialization of the
control plane, before they turn `Unknown` `ConnectionDown` (R2.50, R2.80;
core/reconcilers/machine/machine_controller_status.go:278-296); the other
kinds aggregate or count them (R2.66, R2.71, R2.92). Before the
initialization those conditions are `Unknown` `InspectionFailed`, with no
last value to keep, while the probe is `False` from the creation of the
Cluster (core/reconcilers/machine/machine_controller_status.go:262-276;
core/reconcilers/cluster/cluster_controller_status.go:311-324): the mark
would then say nothing true. The probe is the one input of the status of the
Cluster that comes from the workload cluster, and its `Available` counts it,
so the health of the Cluster already says it (R2.21, R2.30). After a restart
of the controller an old `True` of the probe stays until a probe succeeds or
five fail (R2.30), which no mark can tell.

The views show each cause next to the health, never in its place, with the
time it began when the project wrote one, through the duration component of
the host. A count of health in the overview keeps the number of stale ones
next to it, and never adds a stale health to the fresh ones without saying
so.

### The parsers

The tested parsers that A4 asks for. Each takes a value as the project
writes it and returns a typed value, or a value marked unknown that the
views show as it is written and never compare.

| Parser             | Input                              | Output                                                                 | A value it does not know                                          | Facts            |
| ------------------ | ---------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------- | ---------------- |
| Contract label     | the labels of a definition         | the contract, `v1beta2` or `v1beta1`, and the version to request       | Unknown when no item is a version of the form of Kubernetes (P26) | A4, R1.16, R1.17 |
| Condition message  | the message of a condition         | its lines, nested by indentation, each with its bullet and its subject | kept as text, with its indentation (P27)                          | A4, R2.91, R2.92 |
| Kubernetes version | a version string                   | major, minor, patch, pre-release and build, and an order between two   | Unknown, never compared (P28)                                     | A4               |
| List annotation    | the key and value of an annotation | its items, each known or not                                           | kept, marked unknown (P29)                                        | A4, R3.21, R3.22 |
| Time               | a time as Kubernetes writes it     | the instant, Absent, or Unavailable                                    | Unavailable (P30)                                                 | A4, R2.6, R2.7   |

**Contract label.** It reads `cluster.x-k8s.io/v1beta2`, or, when that
label is missing or empty, `cluster.x-k8s.io/v1beta1`, ignores any other
contract label, splits the value on `_`, and takes the latest version in the
order of Kubernetes: a version with no `alpha` or `beta` first, then `beta`,
then `alpha`, then the higher major, then the higher minor (R1.16;
internal/contract/version.go:118-144, 183-195). The definitions of the core
carry no label, and those of kubeadm both (R1.17). It serves the references
of A2; a reference whose label gives nothing is shown as group, kind and
name, with no link (A2, S2).

- **P26.** Proposed: an item that is not `v` followed by a major and,
  optionally, `alpha` or `beta` and a minor, an empty item included, is left
  out of the choice, and with no item left the result is Unknown. The order
  of such items comes from a library of Kubernetes, which these sources do
  not hold, and a version the extension does not understand is not one it
  should request (A3).

**Condition message.** Each line keeps its indentation, whether it is a
bullet (`*` and a space after the indentation), its text, and, when the line
is one the project composes, its subject: the type of a line of a summary,
`* <Type>:`; the kind, the names and the count of the others in a line of an
aggregate, `* <Kind> <name>:`, `* <Kinds> <a>, <b>:` or
`* <Kinds> <a>, <b>, <c>, ... (<n> more):`; and the kind and the count of a
line that closes an aggregate, `And <n> <Kind or Kinds> <text>`
(util/conditions/merge_strategies.go:374-379, 490-494, 513-516). A line
indented under another is its child, as the project indents a message of
several lines under its bullet (util/conditions/merge_strategies.go:559-596).
The first line is the headline that a list shows. The names of objects in a
subject are what a view links.

- **P27.** Proposed: a line of any other shape, with tabs or an odd
  indentation for instance, is kept as text with its indentation; no line is
  dropped, merged or reordered, and the parser gives no meaning to any text.
  The project changes its messages across minors (R1.32), and the views show the
  message as the project wrote it, but for the messages of the table of
  SPEC-0014, P12, which `shownMessage` cuts before the parser reads them. Two
  readings give meaning, each
  pinned to this release and checked by the drift watch, both where D4
  names a stop: the text of a hook in the `TopologyReconciled` of a Cluster
  (P18), and the message of a remediation that a rollout makes needless
  (P21). The text ` is blocked because` of a scale is shown, never read
  (D4).

**Kubernetes version.** It reads `spec.version`, `spec.topology.version`,
the entries of `status.versions` and of the plans of
`status.controlPlane.upgradePlan` and `status.workers.upgradePlan`, and
`status.version` of a control plane under the contract (R2.12, R2.14,
R2.75). The entries of `status.versions` are the versions that the kubelets
report, else those of the Machines
(internal/util/version/version.go:62-100). It accepts a semantic version
with the leading `v` that the webhooks require and add (R2.96, R2.97,
R2.99; core/webhooks/admission/machine.go:63, 119-122;
controlplane/kubeadm/webhooks/admission/kubeadmcontrolplane.go:73,
323-326), and orders two versions as the project does when it decides that
a control plane is upgrading: by the precedence of semantic versions, then
by their build metadata, where numeric identifiers compare by number, a
number comes before a word, two different words cannot be ordered, and of
two equal lists the longer comes after (util/version/version.go:52-201;
internal/contract/controlplane.go:296-352). A control plane is Upgrading
when the project says so: when its `spec.version` comes after one of its
versions in status, or differs from it only by words of its build metadata
(internal/contract/controlplane.go:295-352). H2 says "differ"; a downgrade,
which the webhook of KubeadmControlPlane accepts as long as no minor is
skipped upward
(controlplane/kubeadm/webhooks/admission/kubeadmcontrolplane.go:643-658),
is not Upgrading for the project, and reads Rolling out, from the
`RollingOut` that it brings.

- **P28.** Proposed: the same string without the leading `v` is accepted,
  and anything else, a version with two parts, a leading zero, a word or an
  empty string, is Unknown. A comparison with an Unknown is Unknown, and no
  activity is inferred from it: the activity reads Unknown in place of
  Upgrading or Idle (P1). A control plane whose `status.versions` is absent
  or empty, and whose `status.version` is absent or empty, is not
  upgrading, as the project reads it, since its first Machine is still
  provisioning (internal/contract/controlplane.go:296-299, 332-344); one
  with no `spec.version` has no version to upgrade to. Objects written
  without the webhooks, as on the first tier of SPEC-0002, carry what was
  written (R4.117), and the contract asks a control plane provider to add
  the `v`, not to refuse a version without it
  (docs/book/src/developer/providers/contracts/control-plane.md:396-399).
  The project parses these versions with the tolerant parser of the library
  it uses (go.mod:11), whose tolerance these sources do not hold: a version
  that the project reads and this parser does not is shown as written, and
  never guessed.

**List annotation.** It splits the value on commas, drops the empty items
and keeps each item once. Two annotations hold lists, and each is read as
its controller reads it:

- `runtime.cluster.x-k8s.io/pending-hooks`, on a Cluster:
  `AfterControlPlaneInitialized`, `AfterControlPlaneUpgrade`,
  `BeforeWorkersUpgrade`, `AfterWorkersUpgrade` and `AfterClusterUpgrade`;
  and on a Machine: `UpdateMachine` (R3.22;
  core/reconcilers/topology/cluster/reconcile_state.go:189, 426;
  exp/topology/desiredstate/desired_state.go:590, 687, 735-743;
  core/reconcilers/machineset/machineset_controller.go:414;
  controlplane/kubeadm/reconcilers/kubeadmcontrolplane/inplace_trigger.go:131;
  api/runtime/catalog/catalog.go:345-349). The items are not trimmed: the
  tracker of hooks matches an item exactly, so an item with a space is
  another item (internal/hooks/tracking.go:62-82, 174-200).
- `machineset.cluster.x-k8s.io/skip-preflight-checks`, on a MachineSet, a
  MachineDeployment or a bootstrap config template: `All`,
  `KubeadmVersionSkew`, `KubernetesVersionSkew`, `ControlPlaneIsStable` and
  `ControlPlaneVersionSkew` (R2.59, R3.21;
  api/core/v1beta2/common_types.go:144-154, 222-260). The items are trimmed,
  as the MachineSet controller trims them
  (core/reconcilers/machineset/machineset_preflight.go:240-277).

The internal annotations of in-place updates, which also hold lists, are not
read: the views do not show them (api/core/v1beta2/machineset_types.go:43-58).
The lists kept on Nodes are in the workload cluster, which the extension
never reads (R3.40, A2).

- **P29.** Proposed: an item that is not in the set of its key is kept as
  written and marked unknown. For the preflight checks, the views then say
  that it skips nothing, since the controller matches the names exactly
  (core/reconcilers/machineset/machineset_preflight.go:149-152); the names
  that the comment of the annotation itself gives, `KubeadmVersion`,
  `KubernetesVersion` and `ControlPlaneStable`, are such items
  (api/core/v1beta2/common_types.go:144-150). For the pending hooks, an item
  with a space is unknown for the same reason.

**Time.** It reads the times of R2.6 and R2.7, `lastTransitionTime`, Machine
`status.lastUpdated`, `status.certificatesExpiryDate` and the four start
times of `status.deletion`, KubeadmControlPlane `status.lastRemediation.time`
and the `lastAppliedTime` of a binding, and also `creationTimestamp`,
`deletionTimestamp` and the annotation
`machine.cluster.x-k8s.io/certificates-expiry`, which the project reads as
RFC 3339 (core/reconcilers/machine/machine_controller_phases.go:393-410). A
time the project left at zero is not written at all, and reads Absent
(api/core/v1beta2/machine_types.go:585, 606, 733-753). The views hand an
accepted time, as its original string, to the date and duration components
of the host
(freelens:packages/core/src/renderer/components/duration/reactive-duration.tsx:11-55).

- **P30.** Proposed: it accepts RFC 3339 with an upper case `T`, optional
  fractional seconds, and `Z` or a numeric offset, and checks every field
  against the calendar. Anything else is Unavailable: a date that does not
  exist, such as 30 February, an hour 24 or a second 60, is never rolled
  over into another date; the zero time of Go, `0001-01-01T00:00:00Z`, is
  Unavailable; and an Unavailable time is shown as N/A, never replaced by the
  current time. The kit shows only real times, and a time that makes no
  sense as unavailable (kit, `docs/design.md`, "Status"). A time ahead of the
  clock of the desktop is accepted, and the host shows its duration as `0s`
  (freelens:packages/utility-features/utilities/src/formatDuration.ts:55-61),
  and a duration from it is zero (P34).

### How a view uses it

- A view calls `statusOf` and `conditionsOf` for each object it shows, with
  the context it has. It computes them again whenever an input changes: the
  key of a memo holds the `metadata.uid` and `metadata.resourceVersion` of
  the object and of every object that its context carries, its Cluster, its
  ClusterClass, its Machines, its MachineHealthChecks, the objects behind
  `parts`, `machinePools` and `bindings`, and the version of `controllers`,
  together with the time that the result names. A memo keyed on the object
  alone, or on the array of a store, would keep an old result, and the two
  marks that matter when nothing else changes, a controller not available
  and a workload cluster not reachable, would never appear (AGENTS.md,
  "Rules That Fail Silently").
- A list shows the health and the activities as two marks, never pressed
  into one word (kit, `docs/design.md`, "Status"): the word of the health,
  which is the project's, in the tone of D2, and each activity with its
  state and its duration. The marks of freshness stand next to the health,
  and the headline of the message of the condition that sums the object up,
  truncated, with the whole message in its tooltip.
- The details show the same, the issues that make the object Degraded, the
  activity that sets the tone of its health with its threshold, the notes,
  and the list of conditions with their weights, the lines of each message
  nested, and the time of each transition.
- The overview and the tree count and mark from the same two calls, so that
  no view classifies by a rule of its own (SPEC-0001, "Status model").
- The views show the names of the closed sets as this spec writes them, and
  the reasons and messages of the project as the project wrote them.

### Tokens of the theme

**P31.** Proposed: the states map to the tokens of the kit, which the views
apply; the model has no color. The words carry the meaning without the
color, and the host's error class on a negative condition at rest is not
followed (kit, `docs/design.md`, "Status"; R7.6). The tone of progress of D2
takes `--colorInfo`, and not `--colorWarning`, which the kit gives to what
is pending, waiting or in progress: the warning of D2, past a threshold,
takes `--colorWarning`, and must stand apart from progress. The mark of an
activity takes the same tones: in progress within its threshold, that of
progress; past it, or Blocked, `--colorWarning`, which is never the color
of an error, whatever the activity; Unknown, `--colorVague`; Deleting
within its 15 minutes, Paused and Rollout paused, `--colorTerminated`. Idle
and the weight At rest keep `--colorInfo`, which they share with progress,
and their words tell them apart. The mark of remediation of a
MachineHealthCheck takes the token of the weight of `RemediationAllowed`
(P11), so that the mark and the condition next to it never disagree.

| State                                                                                                                              | Token               |
| ---------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Healthy; weight Ok                                                                                                                 | `--colorOk`         |
| Unhealthy or Degraded in the tone of progress; an activity in progress within its threshold; weight Activity; Idle; weight At rest | `--colorInfo`       |
| Degraded in the tone of its health; Unhealthy or Degraded in the tone of a warning; an activity past its threshold, or Blocked     | `--colorWarning`    |
| Unhealthy in the tone of its health; weight Issue                                                                                  | `--colorError`      |
| Deleting within its threshold; Paused; Rollout paused                                                                              | `--colorTerminated` |
| Unknown health; the activity Unknown; an activity whose state is Unknown; weight Unknown; a mark of freshness                      | `--colorVague`      |
| No health                                                                                                                          | none: the text N/A  |

### States that are not the happy one

The model has no loading or failed state of its own: it classifies what the
view hands it. A missing input never turns into a pass or a zero: it is
Unknown, or a note says what was not read (kit, `docs/design.md`, "States
that are not the happy one"). A field of the wrong type, such as a status
that is not an object, conditions that are not a list or a negative count,
makes the result Unknown, and the model never throws, so a view never loses
a panel to an object it cannot read.

### Safety

- **What it reads.** Nothing on its own: it is pure functions of the objects
  and the context that a view hands them. It sends no request, reads no
  store, no Secret, no clock and no storage, and keeps no state.
- **What it writes.** Nothing.
- **What it never touches.** The fields of KubeadmConfig, KubeadmControlPlane
  and their templates that hold a join token, a password, the content of a
  file or the credentials of a discovery (A3, R3.36): no rule reads a field
  of their specs other than `spec.replicas` and `spec.version`.
- **How the tests prove it.** The program of `src/common/` has neither the
  DOM nor Node, and Biome rejects a Node module there (AGENTS.md). A unit
  test reads the modules of both folders, the test files left out, and fails
  on an import from outside them, on `fetch`, `XMLHttpRequest`, `WebSocket`,
  `setTimeout`, `setInterval`, `Date.now`, a `new Date()` with no argument,
  `localStorage` and `indexedDB`, and on the paths under which the fields
  of R3.36 lie, matched from `spec`: `spec.files`, `spec.users`,
  `spec.initConfiguration`, `spec.joinConfiguration` and
  `spec.kubeadmConfigSpec`, which no rule reads; it is seen failing once on
  a line planted for the purpose (kit, `docs/testing.md`, "Checks worth
  trusting"). The test itself reads the files with a Node module, which
  tests may import (AGENTS.md, "Biome").

## Tests

### Unit

The cases start from the objects that SPEC-0002 captures from the real
project at the pinned release, each in a state that the views tell apart,
and pass as `now` the time of the capture, from which the fixtures keep
every time as an offset, or a time past a threshold when the case says so.
A case that needs a state the project does not produce on demand changes one
field of a captured object and says which; a value that the schema rejects is
written at this layer only (kit, `docs/testing.md`, "The test environment has
two tiers"). Every closed set has a case for each of its values, and a case
where a value it does not know maps to Unknown.

- `src/common/parsers/time.test.ts`: a time as Kubernetes writes it; with
  fractional seconds and an offset, as the annotation of the expiry of the
  certificates may carry; absent, null and empty, which read Absent; 30
  February, 29 February of a year that is not a leap year, a month 13, an
  hour 24 and a second 60, which read Unavailable and are never rolled over;
  29 February of a leap year, which is accepted; a lower case `t` or `z`, a
  space in place of the `T`, a date with no time and a number, which read
  Unavailable; the zero time of Go, which reads Unavailable.
- `src/common/parsers/kubernetes-version.test.ts`: `v1.37.0`, and `1.37.0`
  read the same; pre-releases order before their release, and among
  themselves by the rules of semantic versions; build metadata ordered as
  the project orders it, by number, a number before a word, two different
  words not ordered, and the longer of two equal lists after; `v1.37`,
  `v1.037.0`, `latest`, an empty string and four parts read Unknown; a
  comparison with an Unknown is Unknown.
- `src/common/parsers/contract-label.test.ts`: `v1beta2` alone, as on the
  definitions of kubeadm; `v1beta1_v1beta2`; `v1alpha3_v1alpha4_v1beta1`; a
  version with no stability suffix above `v1beta2`; the `v1beta1` label
  used when the `v1beta2` one is missing and when it is empty; another
  contract label ignored; no label, as on the definitions of the core, which
  reads Unknown; only items that are not versions, which read Unknown; empty
  items between two `_`, left out.
- `src/common/parsers/condition-message.test.ts`: an empty message; one
  line; a summary of three bullets, each with its type; a message of
  several lines nested under its bullet; the three forms of a line of an
  aggregate and the line that closes it; a headline followed by bullets, as
  a scale up that waits writes it; the message of `ClusterUpgrading`, whose
  bullets are indented under the headline; tabs, odd indentation, a `*`
  with no space and a line ending in a carriage return, kept as text; for
  every message of the fixtures of SPEC-0002, as many lines out as in.
- `src/common/parsers/list-annotation.test.ts`: two pending hooks; empty
  items and a repeated item; a hook with a space, kept and unknown; a hook
  name outside the set, kept and unknown; `All`; two checks with a space
  after the comma, trimmed; the names of the comment of the annotation,
  marked unknown and skipping nothing; an absent annotation and an empty
  value, which give no item.
- `src/common/status/conditions.test.ts`: each of the seven negative types,
  `True` and `False`; a positive type, `True` and `False`; `Unknown`, a
  missing status and a status `Maybe`; a gate declared `Negative` on the
  Cluster, and on its ClusterClass when the Cluster has none; a gate with a
  `polarity` outside the set; `TopologyReconciled` `False` with each reason
  of R2.23, and with a reason outside it; the conditions of P4 and P5,
  `MachinesUpToDate` of a MachinePool among them, which weigh Activity;
  the wait of P14, which weighs Issue, and a stale
  `ProviderUpgraded`, which weighs At rest;
  a condition with an older `observedGeneration`; a condition of a provider
  with a `severity`; the order of the conditions as stored; the two lists of
  a provider object, `status.v1beta2.conditions` taken whole when present.
- `src/common/status/health.test.ts`: the summary `True` with no other
  issue; `True` with another positive condition `False`; `False`;
  `Unknown`, missing, and with a status outside the set; no status at all;
  a negative condition `True` and a condition other than the summary
  `Unknown`, which change nothing; a deleting object, which has no health;
  an object that provisions, rolls out, scales, replaces a Machine or
  updates in place, whose word of health is the project's before and after
  each threshold; a MachineDeployment whose only `False` conditions are of
  the family of P4, Healthy during a rollout, under `OnDelete` and with its
  rollout paused, and a Machine that waits for `minReadySeconds`, Healthy;
  a stale mark, which changes nothing; a field of the wrong type, which
  gives Unknown and does not throw.
- `src/common/status/tone.test.ts`: Unhealthy and Degraded in the tone of
  progress, then of a warning past the threshold, and in the tone of their
  health with Idle, Unknown, Paused and Blocked; Healthy and Unknown, whose
  tone never changes; a Cluster in the tone of progress through a part; the
  threshold of a Machine with two MachineHealthChecks above zero, the
  shortest winning, with one or every one at 0, which give 600 seconds, and
  with none; an owner Provisioning, dated from its oldest Machine, with the
  threshold of that Machine; Updating at 9 and at 11 minutes from the
  transition of `Updating`; Replacing at 15 minutes less one second and at
  15 minutes and one second from the oldest deletion; Scaling down from its
  transition; a Cluster's own Provisioning at 29 and at 31 minutes; a worker
  Machine created one minute after its Cluster, still in the tone of
  progress at minute 25 though past its own threshold; several activities,
  one within its threshold; an activity with no start written, which gives
  no tone of progress; a kind of the operator at 600 seconds; the earliest
  time at which the tone changes. What an object takes for its tone: a
  Machine with a Node that is not yet `Ready` or `Available`, young and past
  its threshold; a Machine that waits for `minReadySeconds`, Healthy itself,
  seen from its MachineSet and its MachineDeployment, which read Unhealthy in
  the tone of progress; a MachineSet during an in-place update of one of its
  Machines, Unhealthy and Idle in the tone of progress, then of a warning
  past the threshold of the update; a KubeadmControlPlane of one replica
  before its initialization, in the tone of the first provisioning of its
  Cluster, and after it, in that of its Machine until the Machine is
  `Available`; an object of a Cluster, its control plane included, in the
  tone of the first provisioning of the Cluster, and not after its control
  plane is initialized; a Cluster with a MachineDeployment scaling up and an
  unrelated Unhealthy object, which keeps the tone of its health while the
  MachineDeployment and the Cluster take the tone of progress; a
  ClusterResourceSet during the creation of a Cluster that it selects,
  Unhealthy in the tone of progress while that Cluster is in its first
  provisioning and cannot be reached, and in the tone of its health past
  it; and the activity that sets the tone, in the result.
- `src/common/status/activity.test.ts`: each activity of the closed set from
  each of its sources, and Idle; several at once, in the order of H2;
  Rollout paused in place of Rolling out; a MachineDeployment under
  `OnDelete` with `RollingOut` `True`, which shows the note of P4 and not
  Rolling out, a MachineSet and a Machine not up to date, with their own note,
  and a Cluster whose parts that roll out are all under `OnDelete`, with the
  note; a Machine in each phase, Provisioning in `Pending`, `Provisioning`
  and `Provisioned` whatever its age, with a Node and not `Available` while
  it is younger than its threshold and not after it, and while it waits for
  `minReadySeconds` whatever its age; an owner Provisioning since its oldest
  such Machine; Replacing for a Machine deleted by hand, for a remediation
  and for a rollout with `maxUnavailable` 1, and not for a scale down, for a
  rollout that surges, once the deleting Machine is gone, or while the owner
  is deleting; a
  Cluster Provisioning until its control plane is initialized, and again
  through a part that is; a MachinePool with no Machine, Provisioning while
  it has no Node and never at 0 replicas; the activities of a control plane
  of a provider that writes the three conditions, and of one that writes
  none, which reads Unknown, as its Cluster does with it in `parts`; a
  MachinePool, whose activity is never Idle; an owner or a Cluster without
  its Machines or parts, Unknown and noted; a condition of an activity that
  is `Unknown`, one with `InternalError`, an object with no status and a
  version that does not parse, each giving Unknown and never Idle; a control
  plane that the project calls upgrading, with a greater version and with
  other words of build metadata, one with no version in its status or an
  empty one, and a downgrade, which reads Rolling out and not Upgrading;
  each case of Blocked of D4, P14, P18, P21 and P33, `RolloutBlocked` and
  `InPlaceUpdateBlocked` of `v1.15` among them, the first also on a control
  plane of a provider and under `spec.paused`;
  `WaitingForRolloutDecision`, Progressing, and in the tone of a warning past
  the threshold of Rolling out; a rollout with the reason `RollingOut` whose
  message alone says that it is blocked, Progressing; `CannotBeRemediated`
  for a Machine that a rollout removes, Progressing; an owner whose Machines
  in remediation are all Blocked, Blocked; `WaitingForBeforeDeleteHook`
  alone, Progressing, and with the text of a blocking hook in
  `TopologyReconciled`, Blocked; a scale whose message says
  ` is blocked because`, from KubeadmControlPlane, MachineSet and
  MachineDeployment, missing certificates and a missing template included,
  Progressing, with its message; a reason outside the set, which gives the
  state Unknown; the annotation `replicas-managed-by` with the value
  `"false"`, read as absent, and with another value; a kind of the operator
  whose upgrade failed, Upgrading and Blocked, and not Provisioning; the
  duration of each activity of P34, never longer than the age of the object,
  zero when its start is after `now`, and none where none is written, and
  the Provisioning of a MachineDeployment created a year before a rollout,
  dated from its new Machine; and the Remediating of a Machine from one of its
  two conditions, with that one, with both and with none, on a Machine that is
  being deleted and on a paused one.
- `src/common/status/freshness.test.ts`: a pause from the condition, from
  the annotation with the value `"false"`, and from `spec.paused` of the
  Cluster, for a kind that honours both and for each of the three that
  honour only the annotation; an IPAddressClaim paused by the annotation of
  its Cluster and not by its own; a kind of the operator with the
  annotation, not paused; an older generation from the status, from the
  condition that sums up an ExtensionConfig and an IPAddressClaim, and not
  judged without either; a controller available, not available and
  unknown, the last noted and marking nothing; a Cluster whose probe is
  `False` after its initialization, which marks its Machines, MachineSets,
  MachineDeployments, MachinePools, control plane and MachineHealthChecks
  and not itself, and one whose probe is `False` before it, which marks
  nothing.
- `src/common/status/cluster.test.ts`, `cluster-class.test.ts`,
  `machines.test.ts`, `health-checks.test.ts`, `control-plane.test.ts`,
  `add-ons.test.ts` and `providers.test.ts`: every row of the tables of
  each kind, every exception of H1 and every rule that concerns the kind,
  each phase of each closed set and a phase outside it; for the
  KubeadmControlPlane, its checks `False` while a Machine joins, an etcd
  member with no Machine yet included, Degraded in the tone of progress; for
  the MachineHealthCheck, with and without the Machines of its targets, and
  the two values of its mark of remediation, each with the token of its
  weight, and the four outputs of SPEC-0013, P5: each count, each form of the
  trigger, each cause of what can be next, each remediation, and each cause that
  holds it back, alone and together; with what a check looks for, its
  expressions included; for the ClusterResourceSet, the binding
  of a Cluster that cannot be reached yet, Unhealthy, in the tone of progress
  while that Cluster is in its first provisioning and in that of its health
  after it, and an `InternalError` with no such binding; for the operator,
  the wait for the core provider before and after its threshold, with and
  without a `CoreProvider` object, an upgrade whose manifests cannot be
  fetched, and a `ProviderUpgraded` `False` after the version is set back,
  stale and no issue.
- `src/common/status/index.test.ts`: the condition that sums up each kind is
  the one that `clusterctl describe` shows for it, `Available` on a Cluster,
  a MachineDeployment and a control plane, else `Ready`, and `Ready` on a
  Machine and on the other objects of a provider, and neither MachineSet
  nor MachinePool has one there (R4.22, R4.33); an object of a kind the
  model does not know is Unknown with a note; and `healthCheckOf` gives
  undefined for another kind, and adds nothing to what `statusOf` returns.
- `src/common/status/purity.test.ts`: the check of Safety, seen failing on a
  planted line.

Each case of `tone.test.ts` that turns progress into a warning fails against
a tone with no end, and each case of `health.test.ts` that reads the word
of the project fails against a rule that holds a health.

The fixtures of SPEC-0002 give these results, in
`src/common/status/fixtures.test.ts`, which reads each set from its files
with the YAML reader of the scripts of the test environment, and evaluates
each object with the context that a view builds from the same set: its
Machines by their owners, its Cluster by its name, its owner or the
reference that names it, the parts and the MachinePools of a Cluster by
their own results, the bindings of a ClusterResourceSet, and, for an object
of the development provider, the role of its kind, from a table of the test
that gives each kind the role that the reference that names it gives on
these sets, with the contract `v1beta2` of its definitions. Each case first
asserts, on the fixture, the conditions that its row names, so that a
capture in another state fails as such and not as a fault of the model;
then the health with its issues, which the details list whatever the word,
the tone, the activities, the marks and the notes. Each passes
`controllers` with every provider available, since that tier installs with
`clusterctl` and has no object of the operator (SPEC-0002, "Design"), so
that no note of P24 appears. The cases read every set at two times: "at the
capture" passes the time of the capture as `now`, and "past the threshold"
30 minutes and one second after it, past the threshold of every activity of
the row and past the 30 minutes of its Cluster (D2). Every time that a
threshold counts from is at or before the capture, and every
MachineHealthCheck of the sets leaves the threshold of a Machine at 600
seconds, its `nodeStartupTimeoutSeconds` unset, 0 or 600, which the first
cases check. Every set but `provisioning` is read after the 30 minutes of
its Cluster: when the capture falls within them, the case moves the
creation of the Cluster back by 30 minutes, the one field it changes. A
view that reads a set applied with its times moved to the present, as the
sessions of SPEC-0004 do, reads it within those 30 minutes, where the floor
of P2 keeps every activity that is Progressing, Deleting and a pause apart,
and whose start the project wrote, within its threshold, and with it the
tone of progress, while one that is Blocked, as the Remediating of
`control-plane-single` and the Upgrading of `topology-hook-blocked` and of
`topology-deferred`, has the tone of a warning whatever its start (P31): the
rows say what the sets give after them. Each state names its folder of
`integration/fixtures/`.

| State of the fixture                                                                  | Object                                                                                              | The fixture has                                                                                                                                                                                                                                                                                                                                                                                | Health                                                                                                                           | Tone of the health                                                                                                                                                                                             | Activities                                                                                                                                                                                                                                                                                                             | Marks and notes                                                                                                                                      |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| A Cluster provisioning, `provisioning`                                                | the Cluster                                                                                         | `ControlPlaneInitialized` `False`, `Available` `False`, `ControlPlaneMachinesReady` and `WorkerMachinesReady` `False`, `ScalingUp` `False`, a creation less than 30 minutes before the capture                                                                                                                                                                                                 | Unhealthy, with the issues `ControlPlaneInitialized`, `ControlPlaneMachinesReady` and `WorkerMachinesReady`                      | at the capture, progress until 30 minutes after its creation; past them, a warning                                                                                                                             | Provisioning since its creation                                                                                                                                                                                                                                                                                        | none                                                                                                                                                 |
| A Cluster provisioning                                                                | its KubeadmControlPlane                                                                             | `status.initialization.controlPlaneInitialized` unset, `Initialized` and `MachinesReady` `False`, `ScalingUp` `False`, its one Machine without a Node, and its Cluster as above                                                                                                                                                                                                                | Unhealthy, with the issues `Initialized` and `MachinesReady`                                                                     | at the capture, progress until the 30 minutes of its Cluster end; past them, a warning                                                                                                                         | Provisioning since the creation of its Machine (D3)                                                                                                                                                                                                                                                                    | none                                                                                                                                                 |
| A Cluster provisioning                                                                | the DevMachine of its control plane Machine                                                         | `status.initialization.provisioned` true, `Ready` and `BootstrapCompleted` `False`, its other conditions `True`, and its Cluster as above                                                                                                                                                                                                                                                      | Unhealthy, with the issue `BootstrapCompleted`                                                                                   | at the capture, progress until the 30 minutes of its Cluster end, from the first provisioning of its Cluster (D2); past them, a warning                                                                        | Idle: the field of its contract is set (P17)                                                                                                                                                                                                                                                                           | none                                                                                                                                                 |
| A Cluster provisioning                                                                | its ClusterResourceSet                                                                              | `ResourcesApplied` `False` `InternalError`; the binding of its Cluster, which cannot be reached yet, with no entry of its resource; and its Cluster as above                                                                                                                                                                                                                                   | Unhealthy, with the issue of its resource, missing from that binding (P12)                                                       | at the capture, progress until the 30 minutes of that Cluster end, from its first provisioning (D2); past them, a warning                                                                                      | Idle                                                                                                                                                                                                                                                                                                                   | the note `deprecated-reason`, `RemoteClusterClientFailed`, with its time (SPEC-0014, P6)                                                             |
| A Cluster provisioning                                                                | its MachineHealthChecks                                                                             | `RemediationAllowed` `True`, fewer healthy targets than expected, each target a Machine with no Node, none failing its check                                                                                                                                                                                                                                                                   | Healthy: no target fails its check (P11)                                                                                         | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| Provisioned and healthy, `healthy`                                                    | the Cluster, its control plane, MachineDeployments, MachineSets, Machines and KubeadmConfigs        | every summary `True`, and on a MachineSet, which has none, every replica available; no other positive condition `False`, no condition of an activity `True`, every Machine `Ready`                                                                                                                                                                                                             | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| Provisioned and healthy                                                               | its templates and its bindings                                                                      | no status, but the `status.capacity` that the development provider writes into each DevMachineTemplate                                                                                                                                                                                                                                                                                         | none: no status (P16)                                                                                                            | none                                                                                                                                                                                                           | none                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| A Machine that never got a Node, `machine-without-node`                               | the Machine                                                                                         | phase `Provisioned`, no `status.nodeRef`, `BootstrapConfigReady` and `InfrastructureReady` `True`, `NodeHealthy` `Unknown`, no `HealthCheckSucceeded`                                                                                                                                                                                                                                          | Unknown, with the issue `Available`                                                                                              | that of its health                                                                                                                                                                                             | Provisioning since its creation, in the tone of progress at the capture and of a warning past the threshold                                                                                                                                                                                                            | none                                                                                                                                                 |
| A Machine that never got a Node                                                       | its MachineSet                                                                                      | fewer available Machines than `spec.replicas`, that Machine the only one not available, every replica created                                                                                                                                                                                                                                                                                  | Unhealthy, with no issue                                                                                                         | at the capture, progress; past the threshold of that Machine, a warning                                                                                                                                        | Provisioning since the creation of that Machine                                                                                                                                                                                                                                                                        | none                                                                                                                                                 |
| A Machine that never got a Node                                                       | its Cluster                                                                                         | that MachineSet beside the topology, owned by the Cluster and by no MachineDeployment; `Available`, `WorkersAvailable` and `WorkerMachinesReady` `True`: `WorkersAvailable` counts only MachineDeployments and MachinePools, and the Cluster has not computed `WorkerMachinesReady` again since that Machine came, since it does not reconcile on a change of a MachineSet or a worker Machine | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle: that MachineSet is none of its parts                                                                                                                                                                                                                                                                             | none                                                                                                                                                 |
| Rolling out, `rolling-out`                                                            | the MachineDeployment                                                                               | its strategy `RollingUpdate`, `RollingOut` `True`, `Available` `True`, `MachinesReady` and `MachinesUpToDate` `False`, `ScalingDown` `True`, `ScalingUp` `False`; its new Machine not available, with a Node, younger than its threshold; none deleting                                                                                                                                        | Degraded, from `MachinesReady`; `MachinesUpToDate` is no issue (P4)                                                              | at the capture, progress; past the threshold of each activity, a warning                                                                                                                                       | Rolling out and Scaling down since their transitions; Provisioning since the creation of its new Machine, while that Machine, which has its Node, is younger than its threshold (D3)                                                                                                                                   | none                                                                                                                                                 |
| Rolling out                                                                           | its Cluster                                                                                         | `RollingOut` `True`, `ScalingDown` `True`, `Available` `True`, `WorkerMachinesReady` and `WorkerMachinesUpToDate` `False`                                                                                                                                                                                                                                                                      | Degraded, from `WorkerMachinesReady`; `WorkerMachinesUpToDate` is no issue (P4)                                                  | at the capture, progress; past the threshold of its activities and of those of its parts, a warning                                                                                                            | Rolling out and Scaling down since their transitions; Provisioning through its MachineDeployment, while its new Machine is younger than its threshold                                                                                                                                                                  | none                                                                                                                                                 |
| Rolling out                                                                           | its Machines that are not up to date, and their MachineSet                                          | `UpToDate` `False` `NotUpToDate`, `Available` and `Ready` `True`, not deleting, no condition of an activity `True`; on the MachineSet, `MachinesUpToDate` `False`, `MachinesReady` `True`, every replica available                                                                                                                                                                             | Healthy: `UpToDate` and `MachinesUpToDate` are no issue (P4)                                                                     | that of its health                                                                                                                                                                                             | Idle: their MachineDeployment rolls them out                                                                                                                                                                                                                                                                           | the note that they are not up to date (P4)                                                                                                           |
| Scaling up, held by the preflight checks, `scaling-up-held`                           | a MachineDeployment scaling up, and its MachineSet                                                  | `ScalingUp` `True`, the message of the MachineSet saying ` is blocked because`, that of the MachineDeployment not; `Available` `False` and `maxUnavailable` 0 on the MachineDeployment; fewer Machines than `spec.replicas`, each `Available` `True`                                                                                                                                           | Unhealthy, with no issue                                                                                                         | at the capture, progress; past the threshold, a warning                                                                                                                                                        | Scaling up, Progressing, since its transition, each from its own `ScalingUp`, whose message the details show: that of the MachineSet keeps ` is blocked because`, which is never read as Blocked (D4); no Provisioning, since each of their Machines is available (D3)                                                 | none                                                                                                                                                 |
| Scaling up, held by the preflight checks                                              | the Cluster                                                                                         | `Available` and `WorkersAvailable` `False`; `TopologyReconciled` `False` `ClusterUpgrading`, no hook in its message; `RollingOut`, `ScalingUp` and `ScalingDown` `True`; `ControlPlaneMachinesReady` `False`, `WorkerMachinesReady` `True`, `ControlPlaneMachinesUpToDate` `False`; its KubeadmControlPlane with a new Machine that has no Node yet                                            | Unhealthy, with the issue `ControlPlaneMachinesReady`; `ControlPlaneMachinesUpToDate` is no issue (P4)                           | at the capture, progress; past the threshold of each activity, its own and those of its parts, a warning                                                                                                       | Provisioning through its KubeadmControlPlane, which goes on while that Machine has no Node; Upgrading since the transition of `TopologyReconciled`; Rolling out, Scaling up and Scaling down since their transitions                                                                                                   | none                                                                                                                                                 |
| Scaling up, `scaling-up`                                                              | a MachineDeployment whose Machines are created                                                      | `ScalingUp` `False`, `Available` and `MachinesReady` `False`, `maxUnavailable` 0; its new Machine not available, with a Node, younger than its threshold                                                                                                                                                                                                                                       | Unhealthy, with the issue `MachinesReady`                                                                                        | at the capture, progress; past the threshold of that Machine, that of its health                                                                                                                               | Provisioning since the creation of its new Machine, while that Machine is younger than its threshold, then Idle (D3)                                                                                                                                                                                                   | none                                                                                                                                                 |
| Scaling up                                                                            | the Cluster of that MachineDeployment                                                               | `Available` `False` through `WorkersAvailable` alone; `ControlPlaneMachinesReady` and `WorkerMachinesReady` `False`; `ScalingUp` `True`, from its KubeadmControlPlane, which adds a control plane Machine with no Node yet                                                                                                                                                                     | Unhealthy, with the issues `ControlPlaneMachinesReady` and `WorkerMachinesReady`                                                 | at the capture, progress; past the threshold of its activities and of those of its parts, a warning                                                                                                            | Provisioning through its oldest part that provisions, its KubeadmControlPlane, which goes on while its new Machine has no Node; Scaling up since its transition                                                                                                                                                        | none                                                                                                                                                 |
| Scaling down, `scaling-down`                                                          | a MachineDeployment scaling down                                                                    | `ScalingDown` `True`, `Available` `True`, `MachinesReady` `False` for the Machine it deletes, deleting for less than 15 minutes at the capture                                                                                                                                                                                                                                                 | Degraded, from `MachinesReady`                                                                                                   | at the capture, progress; past 15 minutes from the transition of `ScalingDown`, a warning                                                                                                                      | Scaling down                                                                                                                                                                                                                                                                                                           | none                                                                                                                                                 |
| Scaling down                                                                          | the Machine that it deletes                                                                         | a deletion timestamp less than 15 minutes before the capture, `Deleting` `True` `WaitingForPreDrainHook`, `Ready` `False`                                                                                                                                                                                                                                                                      | none: deleting                                                                                                                   | none                                                                                                                                                                                                           | Deleting alone, as decided for a deleting object ("Notes and deviations"), Progressing, with the stage of its reason, in the tone terminated within 15 minutes of the deletion and of a warning past them                                                                                                              | none                                                                                                                                                 |
| Scaling down                                                                          | its Cluster                                                                                         | `Available` `True`, `WorkerMachinesReady` `False`, `ScalingDown` `True`, no other condition of an activity `True`                                                                                                                                                                                                                                                                              | Degraded, from `WorkerMachinesReady`                                                                                             | at the capture, progress; past 15 minutes from the transition of `ScalingDown`, a warning                                                                                                                      | Scaling down                                                                                                                                                                                                                                                                                                           | none                                                                                                                                                 |
| Paused, `paused`                                                                      | the Cluster and its objects with a status, but its ClusterClass and its ClusterResourceSet          | `Paused` `True`                                                                                                                                                                                                                                                                                                                                                                                | the health that their conditions give: Healthy                                                                                   | that of its health                                                                                                                                                                                             | Paused alone: no other activity holds                                                                                                                                                                                                                                                                                  | Paused, since the transition of `Paused`                                                                                                             |
| Paused                                                                                | its ClusterClass and its ClusterResourceSet                                                         | `Paused` `False`: they follow their own annotation alone (P19)                                                                                                                                                                                                                                                                                                                                 | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| Deleting, `deleting`                                                                  | the Cluster                                                                                         | a deletion timestamp less than 15 minutes before the capture, `Deleting` `True` `WaitingForWorkersDeletion`, no hook in the message of `TopologyReconciled`, `ScalingDown` `True`                                                                                                                                                                                                              | none: deleting                                                                                                                   | none                                                                                                                                                                                                           | Deleting alone, as decided for a deleting object ("Notes and deviations"), Progressing, with the stage of its reason, in the tone terminated within 15 minutes of the deletion and of a warning past them                                                                                                              | none                                                                                                                                                 |
| Deleting                                                                              | its MachineDeployment                                                                               | a deletion timestamp less than 15 minutes before the capture, `Deleting` `True` `Deleting`, `ScalingDown` `True`                                                                                                                                                                                                                                                                               | none: deleting                                                                                                                   | none                                                                                                                                                                                                           | Deleting alone, as decided for a deleting object ("Notes and deviations"), its scale down not shown, Progressing, in the tone terminated within 15 minutes of the deletion and of a warning past them                                                                                                                  | none                                                                                                                                                 |
| With a managed topology, upgrading, `upgrading`                                       | the Cluster                                                                                         | `TopologyReconciled` `False` `ClusterUpgrading`, no hook in its message, `RollingOut` and `ScalingDown` `True`, `Available` `True`, `ControlPlaneMachinesReady` `False`; its KubeadmControlPlane rolling out, with a Machine with no Node yet                                                                                                                                                  | Degraded, from `ControlPlaneMachinesReady`                                                                                       | at the capture, progress; past the threshold of each activity, its own and those of its parts, a warning                                                                                                       | Provisioning through its KubeadmControlPlane; Upgrading since the transition of `TopologyReconciled`, Progressing; Rolling out and Scaling down since their transitions                                                                                                                                                | none                                                                                                                                                 |
| With a managed topology, upgrading                                                    | its KubeadmControlPlane                                                                             | `spec.version` `v1.37.0`, and `v1.36.4` among `status.versions`; `RollingOut` and `ScalingDown` `True`, `ScalingUp` `False`, `Available` `True`, `MachinesReady` and `MachinesUpToDate` `False`; a new Machine with no Node yet                                                                                                                                                                | Degraded, from `MachinesReady`; `MachinesUpToDate` is no issue (P4)                                                              | at the capture, progress, set by Scaling down; past the threshold of each activity, a warning                                                                                                                  | Provisioning since the creation of its new Machine; Upgrading, Progressing, with no start, since the project writes no time for the version of a control plane, so past its threshold from the capture, which gives no tone of progress by itself (P28, P34, P2); Rolling out and Scaling down since their transitions | none                                                                                                                                                 |
| An upgrade of two steps, written by hand, `topology-states`                           | the Cluster                                                                                         | (SPEC-0012, P15) `v1.37.0` asked, `v1.36.4` by its parts and `v1.35.2` by a MachineDeployment; `TopologyReconciled` `False` `ClusterUpgrading`, its message naming a deferred part and no hook; `Available`, `ControlPlaneMachinesReady`, `RollingOut` and `ScalingDown` `True`, `WorkerMachinesReady` and `WorkerMachinesUpToDate` `False`; the availability gate of its class `True`         | Degraded, from `WorkerMachinesReady`; `WorkerMachinesUpToDate` is no issue (P4)                                                  | at the capture, progress; past the threshold of each activity, its own and those of its parts, a warning                                                                                                       | Provisioning through its MachineDeployment; Upgrading since the transition of `TopologyReconciled`, Progressing, since its reason is none of the deferred ones, whatever its message says of a part (P18); Rolling out and Scaling down since their transitions                                                        | none                                                                                                                                                 |
| An upgrade of two steps, written by hand                                              | its KubeadmControlPlane and the Machine of it                                                       | `v1.36.4` asked and reported, `Available` and `MachinesUpToDate` `True`, no condition of an activity `True`                                                                                                                                                                                                                                                                                    | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle: it has taken the first step and waits for the second                                                                                                                                                                                                                                                             | none                                                                                                                                                 |
| An upgrade of two steps, written by hand                                              | the MachineDeployment that takes the step                                                           | `Available`, `RollingOut` and `ScalingDown` `True`, `ScalingUp`, `MachinesReady` and `MachinesUpToDate` `False`; its new Machine with no Node yet                                                                                                                                                                                                                                              | Degraded, from `MachinesReady`; `MachinesUpToDate` is no issue (P4)                                                              | at the capture, progress; past the threshold of each activity, a warning                                                                                                                                       | Provisioning since the creation of its new Machine; Rolling out and Scaling down since their transitions                                                                                                                                                                                                               | none                                                                                                                                                 |
| An upgrade of two steps, written by hand                                              | its new MachineSet, and the Machine of it                                                           | on the MachineSet, `MachinesReady` `False` and no condition of an activity `True`; on the Machine, no `status.nodeRef`, `Available`, `InfrastructureReady` and `Ready` `False`, younger than its threshold                                                                                                                                                                                     | Unhealthy, with the issue `MachinesReady`, and with `Available` and `InfrastructureReady`                                        | at the capture, progress; past the threshold of that Machine, a warning                                                                                                                                        | Provisioning since the creation of that Machine                                                                                                                                                                                                                                                                        | none                                                                                                                                                 |
| An upgrade of two steps, written by hand                                              | its old MachineSet, and the Machine of it                                                           | `MachinesUpToDate` on the one and `UpToDate` on the other `False` `NotUpToDate`, not deleting, no condition of an activity `True`                                                                                                                                                                                                                                                              | Healthy: `UpToDate` and `MachinesUpToDate` are no issue (P4)                                                                     | that of its health                                                                                                                                                                                             | Idle: their MachineDeployment rolls them out                                                                                                                                                                                                                                                                           | the note that they are not up to date (P4)                                                                                                           |
| An upgrade of two steps, written by hand                                              | the MachineDeployment that an annotation defers, its MachineSet and its Machine                     | `topology.cluster.x-k8s.io/defer-upgrade` on its entry of the topology, `v1.35.2` asked, `MachinesUpToDate` `True`, no condition of an activity `True`                                                                                                                                                                                                                                         | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle: its Cluster says that it waits, and nothing on it does                                                                                                                                                                                                                                                           | none                                                                                                                                                 |
| An upgrade of two steps, written by hand                                              | its MachinePool                                                                                     | `spec.replicas` 1, `status.replicas` 2, `readyReplicas`, `availableReplicas` and `upToDateReplicas` 1; two Machines, the new one `Ready`, the old one deleting                                                                                                                                                                                                                                 | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Scaling down, with no start and so past its threshold from the capture (P20, P34), and Unknown                                                                                                                                                                                                                         | none                                                                                                                                                 |
| An upgrade of two steps, written by hand                                              | the old Machine of that MachinePool                                                                 | `v1.35.2` asked, a deletion timestamp less than 15 minutes before the capture, `Deleting` `True` `DrainingNode`                                                                                                                                                                                                                                                                                | none: deleting                                                                                                                   | none                                                                                                                                                                                                           | Deleting alone, as decided for a deleting object ("Notes and deviations"), Progressing, with the stage of its reason, in the tone terminated within 15 minutes of the deletion and of a warning past them                                                                                                              | none                                                                                                                                                 |
| An upgrade of two steps, written by hand                                              | the ClusterClass `topology-full`, which the Cluster names                                           | `VariablesReady` and `RefVersionsUpToDate` `True`, `status.observedGeneration` its generation, no condition of an activity `True`                                                                                                                                                                                                                                                              | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| An upgrade of two steps, written by hand                                              | the ClusterClass `topology-conflict`                                                                | `VariablesReady` `False` `VariableDiscoveryFailed`, for variables with conflicting schemas; `RefVersionsUpToDate` `True`, `status.observedGeneration` its generation                                                                                                                                                                                                                           | Unhealthy, with no issue                                                                                                         | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| An upgrade of two steps, written by hand                                              | the ClusterClass `topology-call-failed`                                                             | `VariablesReady` `False` `VariableDiscoveryFailed`, for a call to an extension that failed; `RefVersionsUpToDate` `True`, the generation 2 and `status.observedGeneration` 1                                                                                                                                                                                                                   | Unhealthy, with no issue                                                                                                         | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | Older generation (P8)                                                                                                                                |
| An upgrade of two steps, written by hand                                              | the ClusterClass `topology-old-reference`                                                           | `RefVersionsUpToDate` `False` `RefVersionsNotUpToDate`, `VariablesReady` `True`, `status.observedGeneration` its generation                                                                                                                                                                                                                                                                    | Degraded, from `RefVersionsUpToDate`                                                                                             | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| An upgrade of two steps, written by hand                                              | the ClusterClass `topology-older-generation`                                                        | `VariablesReady` and `RefVersionsUpToDate` `True`, the generation 2 and `status.observedGeneration` 1                                                                                                                                                                                                                                                                                          | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | Older generation (P8)                                                                                                                                |
| A class of another namespace, written by hand, `topology-shared-class`                | the Cluster, its control plane and its workers                                                      | (SPEC-0012, P15) `spec.topology.classRef` naming `topology-full` in the namespace of `topology-states`, and no class in the set; a gate of its own in `spec.availabilityGates`, `True`, and no condition for the gate of that class; `TopologyReconciled` `True`, every summary `True`, no condition of an activity `True`                                                                     | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none, with its class given and without it: its own gates stand for those of the class                                                                |
| A topology not reconciled, written by hand, `topology-failed`                         | the Cluster                                                                                         | (SPEC-0012, P15) `TopologyReconciled` `False` `ReconcileFailed`, for the generation of its class, and `Available` `False` `NotAvailable` for that alone; `ControlPlaneAvailable`, `WorkersAvailable`, `ControlPlaneMachinesReady` and `WorkerMachinesReady` `True`, no condition of an activity `True`                                                                                         | Unhealthy, with the issue `TopologyReconciled`                                                                                   | that of its health, since nothing is in progress                                                                                                                                                               | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| A topology not reconciled, written by hand                                            | its ClusterClass                                                                                    | a template that is not in the set named by its class of workers, the generation 2 and `status.observedGeneration` 1; `RefVersionsUpToDate` `Unknown` `InternalError`, `VariablesReady` `True`                                                                                                                                                                                                  | Healthy: a condition other than the summary that is `Unknown` is no issue                                                        | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | Older generation (P8)                                                                                                                                |
| A topology not reconciled, written by hand                                            | its control plane and its workers                                                                   | every summary `True`, no condition of an activity `True`                                                                                                                                                                                                                                                                                                                                       | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| An upgrade that a hook blocks, written by hand, `topology-hook-blocked`               | the Cluster                                                                                         | (SPEC-0012, P15) an annotation that holds the hook before an upgrade; `v1.37.0` asked and `v1.36.4` by every part; `TopologyReconciled` `False` `ClusterUpgrading`, with the line of the hook in its message; `Available`, `ControlPlaneMachinesReady` and `WorkerMachinesReady` `True`, no condition of an activity `True`                                                                    | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Upgrading, Blocked by the hook since the transition of `TopologyReconciled` (P18), in the tone of a warning (P31); Progressing once that line, the one thing that the case takes away, is not there                                                                                                                    | none                                                                                                                                                 |
| An upgrade that a hook blocks, written by hand                                        | its control plane, its workers and its ClusterClass                                                 | every part at `v1.36.4`, every summary `True`, no condition of an activity `True`                                                                                                                                                                                                                                                                                                              | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| A deferred upgrade, written by hand, `topology-deferred`                              | the Cluster                                                                                         | (SPEC-0012, P15) `topology.cluster.x-k8s.io/hold-upgrade-sequence` on the second of three MachineDeployments of the topology; `TopologyReconciled` `False` `MachineDeploymentsUpgradeDeferred`, naming the second and the third; `Available`, `ControlPlaneMachinesReady`, `WorkerMachinesReady` and `WorkerMachinesUpToDate` `True`, no condition of an activity `True`                       | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Upgrading, Blocked for its reason since the transition of `TopologyReconciled` (P18), in the tone of a warning (P31)                                                                                                                                                                                                   | none                                                                                                                                                 |
| A deferred upgrade, written by hand                                                   | its control plane, its workers and its ClusterClass                                                 | the control plane and the first MachineDeployment at `v1.37.0`, the two others at `v1.36.4`, every summary `True`, no condition of an activity `True`                                                                                                                                                                                                                                          | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| An upgrade pending, written by hand, `topology-pending`                               | the Cluster                                                                                         | (SPEC-0012, P15) `TopologyReconciled` `False` `ClusterUpgrading`, its message naming three of five MachineDeployments and counting two more; `Available`, `WorkerMachinesReady`, `RollingOut` and `ScalingDown` `True`, `ControlPlaneMachinesReady` and `ControlPlaneMachinesUpToDate` `False`; its KubeadmControlPlane as the one of `upgrading`                                              | Degraded, from `ControlPlaneMachinesReady`; `ControlPlaneMachinesUpToDate` is no issue (P4)                                      | at the capture, progress; past the threshold of each activity, its own and those of its parts, a warning                                                                                                       | as the Cluster of `upgrading`: Provisioning through its KubeadmControlPlane; Upgrading, Progressing, Rolling out and Scaling down, each since its transition                                                                                                                                                           | none                                                                                                                                                 |
| An upgrade pending, written by hand                                                   | its KubeadmControlPlane                                                                             | as the one of `upgrading`, with `EtcdClusterHealthy` and `ControlPlaneComponentsHealthy` `Unknown` `HealthUnknown`, since its new Machine has no Node yet                                                                                                                                                                                                                                      | Degraded, from `MachinesReady`; a condition that is `Unknown` is no issue                                                        | at the capture, progress, set by Scaling down; past the threshold of each activity, a warning                                                                                                                  | as the one of `upgrading`: Provisioning since the creation of its new Machine; Upgrading with no start (P34); Rolling out and Scaling down since their transitions                                                                                                                                                     | none                                                                                                                                                 |
| An upgrade pending, written by hand                                                   | the two Machines of it                                                                              | the new one with no `status.nodeRef`, `Available` `False`, younger than its threshold; the first one `UpToDate` `False` `NotUpToDate`, not deleting, no condition of an activity `True`                                                                                                                                                                                                        | the new one Unhealthy, with the issues `Available` and `InfrastructureReady`; the first one Healthy                              | of the new one, progress at the capture and a warning past its threshold; of the first one, that of its health                                                                                                 | Provisioning since its creation, on the new one; Idle, on the first one                                                                                                                                                                                                                                                | on the first one, the note that it is not up to date (P4)                                                                                            |
| An upgrade pending, written by hand                                                   | its five MachineDeployments, their MachineSets and Machines, and its ClusterClass                   | every MachineDeployment at `v1.36.4`, every summary `True`, no condition of an activity `True`                                                                                                                                                                                                                                                                                                 | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle: they wait for the control plane                                                                                                                                                                                                                                                                                  | none                                                                                                                                                 |
| Without a managed topology, `without-topology`                                        | the Cluster                                                                                         | no `spec.topology`, no `TopologyReconciled`, every summary `True`, no condition of an activity `True`                                                                                                                                                                                                                                                                                          | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| States of a MachineDeployment, `rollout-states`                                       | the MachineDeployment under `OnDelete`                                                              | its strategy `OnDelete`, `spec.rollout.after` passed, `RollingOut` `True` with the line `* MachineDeployment spec.rolloutAfter expired`, `Available` and `MachinesReady` `True`, `MachinesUpToDate` `False`; two MachineSets, its revision that of the new one                                                                                                                                 | Healthy: `MachinesUpToDate` is no issue (P4)                                                                                     | that of its health                                                                                                                                                                                             | Idle: under `OnDelete` nothing rolls out (P4)                                                                                                                                                                                                                                                                          | the note that its Machines differ from the spec (P4)                                                                                                 |
| States of a MachineDeployment                                                         | the MachineDeployment whose rollouts are paused                                                     | `spec.paused` true, `spec.rollout.after` passed, `RollingOut` `True` with that line, `MachinesUpToDate` `False`; one MachineSet, and the annotation of its own revision empty                                                                                                                                                                                                                  | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Rollout paused, with no start (P34)                                                                                                                                                                                                                                                                                    | none                                                                                                                                                 |
| States of a MachineDeployment                                                         | the MachineSets that the passed instant made old, and their Machines                                | the old MachineSet under `OnDelete` with `cluster.x-k8s.io/disable-machine-create` `true`, and the one of the paused MachineDeployment; their Machines `UpToDate` `False` `NotUpToDate` with that line alone, `Available` and `Ready` `True`, not deleting                                                                                                                                     | Healthy: `UpToDate` and `MachinesUpToDate` are no issue (P4)                                                                     | that of its health                                                                                                                                                                                             | Idle: no Machine of theirs is replaced                                                                                                                                                                                                                                                                                 | the note that they are not up to date (P4)                                                                                                           |
| States of a MachineDeployment                                                         | the new MachineSet under `OnDelete`                                                                 | the revision of its MachineDeployment, `spec.replicas` 0, no Machine, no condition of an activity `True`                                                                                                                                                                                                                                                                                       | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| States of a MachineDeployment                                                         | the MachineDeployment of the percentages, its MachineSet and its Machines                           | `maxSurge` and `maxUnavailable` `25%`, `spec.remediation.maxInFlight` `20%`, both annotations of the autoscaler, every summary `True`, no condition of an activity `True`                                                                                                                                                                                                                      | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| States of a MachineDeployment                                                         | its Cluster                                                                                         | `RollingOut` `True` through the two MachineDeployments above, `Available` and `WorkerMachinesReady` `True`, `WorkerMachinesUpToDate` `False`                                                                                                                                                                                                                                                   | Healthy: `WorkerMachinesUpToDate` is no issue (P4)                                                                               | that of its health                                                                                                                                                                                             | Idle: none of its parts rolls out (P4)                                                                                                                                                                                                                                                                                 | the note that its Machines differ from the spec (P4)                                                                                                 |
| The content of the bootstrap kinds, written by hand, `bootstrap-content`              | the Cluster                                                                                         | (SPEC-0014) no topology, its control plane initialized; `Available`, `WorkersAvailable` and `WorkerMachinesReady` `False`, `ControlPlaneAvailable` and `ControlPlaneMachinesReady` `True`, no condition of an activity `True`; two of its three Machines with no Node, and no Machine in its MachinePool                                                                                       | Unhealthy, with the issue `WorkerMachinesReady`                                                                                  | at the capture, progress; past the threshold of its MachineDeployment, a warning                                                                                                                               | Provisioning, from its MachineDeployment (D3)                                                                                                                                                                                                                                                                          | one MachinePool of unknown health                                                                                                                    |
| The content of the bootstrap kinds, written by hand                                   | its control plane, the Machine of it and the KubeadmConfig of that Machine                          | every summary `True`, the Machine with its Node; on the KubeadmConfig, `DataSecretAvailable` `True` and `status.initialization.dataSecretCreated` true                                                                                                                                                                                                                                         | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| The content of the bootstrap kinds, written by hand                                   | the Machine of the MachineDeployment and the Machine that no MachineSet owns                        | no `status.nodeRef`, younger than its threshold, `Available`, `Ready`, `BootstrapConfigReady` and `InfrastructureReady` `False`, `BootstrapConfigReady` with the message of `Ready` of its KubeadmConfig                                                                                                                                                                                       | Unhealthy, with the issues `Available`, `BootstrapConfigReady` and `InfrastructureReady`                                         | at the capture, progress; past the threshold of that Machine, a warning                                                                                                                                        | Provisioning since its creation                                                                                                                                                                                                                                                                                        | none                                                                                                                                                 |
| The content of the bootstrap kinds, written by hand                                   | the KubeadmConfig of the Machine of the MachineDeployment                                           | `DataSecretAvailable` `False` `NotAvailable`, `CertificatesAvailable` `True`, `Ready` `False` with the message of the first; deprecated, `DataSecretAvailable` `False` `DataSecretGenerationFailed`                                                                                                                                                                                            | Unhealthy, with no issue                                                                                                         | at the capture, progress; past the threshold of that Machine, a warning                                                                                                                                        | Provisioning since its creation (P17)                                                                                                                                                                                                                                                                                  | the note `deprecated-reason`, `DataSecretGenerationFailed`, with its time (SPEC-0014, P6)                                                            |
| The content of the bootstrap kinds, written by hand                                   | the KubeadmConfig of the Machine that no MachineSet owns                                            | `DataSecretAvailable` `False` `NotAvailable`, `CertificatesAvailable` `Unknown` `InternalError`, `Ready` `False`; deprecated, `CertificatesAvailable` `False` `CertificatesCorrupted` and `DataSecretAvailable` `False` `WaitingForControlPlaneAvailable`                                                                                                                                      | Unhealthy, with no issue                                                                                                         | at the capture, progress; past the threshold of that Machine, a warning                                                                                                                                        | Provisioning since its creation (P17)                                                                                                                                                                                                                                                                                  | the note `deprecated-reason`, `CertificatesCorrupted`, the first of the two, with its time (SPEC-0014, P6)                                           |
| The content of the bootstrap kinds, written by hand                                   | its MachineDeployment and its MachineSet                                                            | one Machine, that one, not available; `MachinesReady` `False`, on the MachineDeployment `Available` `False`, no condition of an activity `True`                                                                                                                                                                                                                                                | Unhealthy, with the issue `MachinesReady`                                                                                        | at the capture, progress; past the threshold of that Machine, a warning                                                                                                                                        | Provisioning since the creation of that Machine                                                                                                                                                                                                                                                                        | none                                                                                                                                                 |
| The content of the bootstrap kinds, written by hand                                   | its MachinePool                                                                                     | one replica asked and none there, no Machine, no `Available`; `status.initialization.bootstrapDataSecretCreated` false; deprecated, `BootstrapReady` `False` `DataSecretGenerationFailed`                                                                                                                                                                                                      | Unknown                                                                                                                          | that of its health                                                                                                                                                                                             | Provisioning, with no start (P17), and Unknown                                                                                                                                                                                                                                                                         | the note of a MachinePool with no Machine                                                                                                            |
| The content of the bootstrap kinds, written by hand                                   | the KubeadmConfig of the MachinePool                                                                | as that of the Machine of the MachineDeployment, owned by the MachinePool                                                                                                                                                                                                                                                                                                                      | Unhealthy, with no issue                                                                                                         | at the capture, progress; past its own threshold, a warning                                                                                                                                                    | Provisioning since its creation (P17)                                                                                                                                                                                                                                                                                  | the note `deprecated-reason`, `DataSecretGenerationFailed`, with its time (SPEC-0014, P6)                                                            |
| The content of the bootstrap kinds, written by hand                                   | its ClusterClass, which no Cluster names                                                            | `VariablesReady` and `RefVersionsUpToDate` `True`, `Paused` `False`                                                                                                                                                                                                                                                                                                                            | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| With MachinePools only, `machine-pools`                                               | the Cluster                                                                                         | `Available` `True`, `ControlPlaneMachinesReady` `False`, `WorkersAvailable` `True` `NoWorkers`, no condition of an activity `True`; its control plane Machine not available, with a Node, younger than its threshold                                                                                                                                                                           | Degraded, where the project says available: `ControlPlaneMachinesReady`, and its MachinePool, Unhealthy (H1)                     | at the capture, progress through its parts; past their thresholds, that of its health                                                                                                                          | Provisioning through its parts, while their Machines are younger than their thresholds, then Idle                                                                                                                                                                                                                      | none                                                                                                                                                 |
| With MachinePools only                                                                | a MachinePool with Machines                                                                         | its Machine not `Ready`, with a Node that is not ready, younger than its threshold; its `status.replicas` equal to `spec.replicas`                                                                                                                                                                                                                                                             | Unhealthy, with the issue of its Machine, which is not `Ready` (H1)                                                              | at the capture, progress; past the threshold of that Machine, that of its health                                                                                                                               | Provisioning since the creation of its Machine, while that Machine is younger than its threshold; no scale, its counters equal (P20); and Unknown                                                                                                                                                                      | none                                                                                                                                                 |
| With MachinePools only, written by hand, `machine-pool-without-machines`              | a MachinePool without Machines                                                                      | no Machine, `spec.replicas` above zero, `status.nodeRefs` with its Node, `status.replicas` equal to `spec.replicas`                                                                                                                                                                                                                                                                            | Unknown                                                                                                                          | that of its health                                                                                                                                                                                             | Unknown; no Provisioning, its `status.nodeRefs` not empty; no scale, its counters equal                                                                                                                                                                                                                                | the reason, and the deprecated `v1beta1` `Ready`                                                                                                     |
| With MachinePools only, written by hand                                               | the same MachinePool at 0 replicas                                                                  | `spec.replicas` set to 0, the one field of the MachinePool that the case changes; `status.nodeRefs` still with its Node                                                                                                                                                                                                                                                                        | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Scaling down while its `status.replicas` is above 0, and Unknown; never Provisioning                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| With MachinePools only, written by hand                                               | its Cluster                                                                                         | that MachinePool, and the conditions of the first row of MachinePools only                                                                                                                                                                                                                                                                                                                     | as that row: the pool adds no issue                                                                                              | as that row                                                                                                                                                                                                    | as that row                                                                                                                                                                                                                                                                                                            | one MachinePool of unknown health                                                                                                                    |
| States of a MachinePool, written by hand, `machine-pool-states`                       | a MachinePool that scales up                                                                        | (SPEC-0010, P12) no Machine, 5 replicas asked and 3 there, three `status.nodeRefs`, phase `ScalingUp`                                                                                                                                                                                                                                                                                          | Unknown                                                                                                                          | that of its health                                                                                                                                                                                             | Scaling up, with no start, so in the tone of a warning at any time (P31), and Unknown                                                                                                                                                                                                                                  | the reason, and the deprecated `v1beta1` `Ready`                                                                                                     |
| States of a MachinePool, written by hand                                              | a MachinePool whose replicas something outside Cluster API sets                                     | no Machine, `cluster.x-k8s.io/replicas-managed-by` with a value, 3 replicas asked and 4 there, phase `Scaling`                                                                                                                                                                                                                                                                                 | Unknown                                                                                                                          | that of its health                                                                                                                                                                                             | Unknown; no scale, its replicas set outside Cluster API (P20)                                                                                                                                                                                                                                                          | the reason, and the deprecated `v1beta1` `Ready`                                                                                                     |
| States of a MachinePool, written by hand                                              | the MachinePools of two versions, of 30 instances and with no Machine yet                           | no Machine, `status.replicas` equal to `spec.replicas`, a `status.nodeRefs` for each                                                                                                                                                                                                                                                                                                           | Unknown                                                                                                                          | that of its health                                                                                                                                                                                             | Unknown; no Provisioning, no scale                                                                                                                                                                                                                                                                                     | the reason, and the deprecated `v1beta1` `Ready`                                                                                                     |
| States of a MachinePool, written by hand                                              | a MachinePool paused by its own annotation                                                          | no Machine, `Paused` `True`, 1 replica of 1, its Cluster not paused                                                                                                                                                                                                                                                                                                                            | Unknown                                                                                                                          | that of its health                                                                                                                                                                                             | Paused, since the transition of `Paused`, and Unknown                                                                                                                                                                                                                                                                  | Paused, since that transition; the reason, and the deprecated `v1beta1` `Ready`                                                                      |
| States of a MachinePool, written by hand                                              | a MachinePool whose infrastructure is not provisioned                                               | no Machine, 1 replica asked, no `status.replicas` and no `status.nodeRefs`; its deprecated `InfrastructureReady` `False` with no severity, its deprecated `Ready` `True`                                                                                                                                                                                                                       | Unknown                                                                                                                          | that of its health                                                                                                                                                                                             | Provisioning, with no start, so in the tone of a warning at any time (P31), and Unknown; no scale, its `status.replicas` not written                                                                                                                                                                                   | the reason, and the deprecated `v1beta1` `Ready`                                                                                                     |
| States of a MachinePool, written by hand                                              | the infrastructure pool of that MachinePool                                                         | `Ready` and `ReplicasReady` `False` `NotReady`, a creation less than 600 seconds before the capture                                                                                                                                                                                                                                                                                            | Unhealthy, with the issue `ReplicasReady`: its `Ready`, the summary, is no issue                                                 | at the capture, progress; past its threshold, a warning                                                                                                                                                        | Provisioning, since its creation                                                                                                                                                                                                                                                                                       | none                                                                                                                                                 |
| States of a MachinePool, written by hand                                              | a MachinePool that is deleting, and its infrastructure pool                                         | a deletion timestamp less than 15 minutes before the capture; 2 replicas of 2                                                                                                                                                                                                                                                                                                                  | none: deleting                                                                                                                   | none                                                                                                                                                                                                           | Deleting alone                                                                                                                                                                                                                                                                                                         | none                                                                                                                                                 |
| States of a MachinePool, written by hand                                              | the six other infrastructure pools                                                                  | every condition `True`                                                                                                                                                                                                                                                                                                                                                                         | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| States of a MachinePool, written by hand                                              | their Cluster                                                                                       | those eight pools, and a control plane as that of `machine-pools`; `Available` `True`, `ControlPlaneMachinesReady` `False`, `WorkersAvailable` `True` `NoWorkers`; `TopologyReconciled` `False` `ClusterUpgrading`, naming the pool of two versions                                                                                                                                            | Degraded, from `ControlPlaneMachinesReady`: no pool adds an issue                                                                | at the capture, progress; past the thresholds, a warning, set by its Upgrading                                                                                                                                 | Provisioning, through its control plane Machine at the capture, then through the pool that is provisioning, with no start; Upgrading, since the transition of `TopologyReconciled` (P18)                                                                                                                               | seven MachinePools of unknown health, the one that is deleting left out                                                                              |
| A remediation in progress, `remediation`                                              | the Machine whose remediation waits                                                                 | `HealthCheckSucceeded` `False`, `OwnerRemediated` `False` `RemediationDeferred`, not deleting, not available and younger than its threshold                                                                                                                                                                                                                                                    | Unhealthy, with the issues `Available`, `HealthCheckSucceeded` and `OwnerRemediated`                                             | at the capture, progress; past the threshold of its remediation, a warning                                                                                                                                     | Remediating, Progressing; Provisioning while it is younger than its threshold (D3)                                                                                                                                                                                                                                     | none                                                                                                                                                 |
| A remediation in progress                                                             | its MachineSet and MachineDeployment                                                                | that Machine not available and not deleting; the other Machine remediated, `OwnerRemediated` `False` `MachineDeleting`, deleting and held by a hook; `Remediating` `True`, `MachinesReady` `False`                                                                                                                                                                                             | Unhealthy, with the issue `MachinesReady`                                                                                        | at the capture, progress; past the threshold of the remediation and the 15 minutes of the replacement, a warning                                                                                               | Remediating since its transition; Replacing since the deletion of the remediated Machine; Provisioning through the waiting Machine while it is younger than its threshold                                                                                                                                              | none                                                                                                                                                 |
| A remediation in progress                                                             | the remediated Machine                                                                              | `OwnerRemediated` `False` `MachineDeleting`, a deletion timestamp less than 15 minutes before the capture, `Deleting` `True` `WaitingForPreDrainHook`                                                                                                                                                                                                                                          | none: deleting                                                                                                                   | none                                                                                                                                                                                                           | Deleting alone, as decided for a deleting object ("Notes and deviations"), Progressing, with the stage of its reason, in the tone terminated within 15 minutes of the deletion and of a warning past them                                                                                                              | none                                                                                                                                                 |
| A remediation in progress                                                             | its MachineHealthCheck of the workers                                                               | `RemediationAllowed` `True`, `status.currentHealthy` 0 of 2 expected, each of its two targets with `HealthCheckSucceeded` `False`                                                                                                                                                                                                                                                              | Degraded, with the two Machines that fail their check as its issues (P11)                                                        | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| A remediation in progress                                                             | its Cluster                                                                                         | `Available`, `WorkersAvailable` and `WorkerMachinesReady` `False`, `Remediating` `True`, no other condition of an activity `True`                                                                                                                                                                                                                                                              | Unhealthy, with the issue `WorkerMachinesReady`                                                                                  | at the capture, progress, set by the Replacing of its MachineDeployment, which it takes for its tone though Replacing is no activity of a Cluster (D2, H2); past the 15 minutes of that replacement, a warning | Provisioning through its MachineDeployment while the waiting Machine is younger than its threshold; Remediating since its transition                                                                                                                                                                                   | none                                                                                                                                                 |
| A control plane of one Machine, written by hand, `control-plane-single`               | the Machine of its control plane                                                                    | (SPEC-0011, P16) the six conditions that the control plane writes on its members and `NodeHealthy` `True`; `HealthCheckSucceeded` `False` `UnhealthyNode`, `OwnerRemediated` `False` `CannotBeRemediated`, `Ready` and `Available` `False`; older than its threshold                                                                                                                           | Unhealthy, with the issues `Available`, `HealthCheckSucceeded` and `OwnerRemediated`                                             | that of its health, at the capture and past the thresholds                                                                                                                                                     | Remediating, Blocked since the transition of its `OwnerRemediated` (P21), in the tone of a warning (P31)                                                                                                                                                                                                               | none                                                                                                                                                 |
| A control plane of one Machine, written by hand                                       | its KubeadmControlPlane                                                                             | initialized, one Machine asked and one there, `readyReplicas` 0, no `status.lastRemediation`; `Available`, `EtcdClusterHealthy` and `ControlPlaneComponentsHealthy` `True`; `MachinesReady` `False`, `Remediating` `True`; `RollingOut`, `ScalingUp` and `ScalingDown` `False`                                                                                                                 | Degraded, with the issue `MachinesReady`                                                                                         | that of its health, at the capture and past the thresholds                                                                                                                                                     | Remediating, Blocked through its Machine, since the transition of the `OwnerRemediated` of that Machine                                                                                                                                                                                                                | none                                                                                                                                                 |
| A control plane of one Machine, written by hand                                       | its Cluster                                                                                         | that control plane; no MachineDeployment, `WorkersAvailable` `True` `NoWorkers`; `Available` and `ControlPlaneAvailable` `True`, `ControlPlaneMachinesReady` `False`, `Remediating` `True`                                                                                                                                                                                                     | Degraded, with the issue `ControlPlaneMachinesReady`                                                                             | that of its health, at the capture and past the thresholds                                                                                                                                                     | Remediating, Blocked through its control plane, since the transition of the `OwnerRemediated` of its Machine                                                                                                                                                                                                           | none                                                                                                                                                 |
| A control plane of one Machine, written by hand                                       | its MachineHealthCheck                                                                              | `expectedMachines` 1, `currentHealthy` 0                                                                                                                                                                                                                                                                                                                                                       | Degraded, with the issue of its one Machine                                                                                      | that of its health, at the capture and past the thresholds                                                                                                                                                     | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| An external etcd, written by hand, `control-plane-external-etcd`                      | its KubeadmControlPlane                                                                             | (SPEC-0011, P16) initialized, its kubeadm configuration with three endpoints of an external etcd; its Machine with the four gates of the components, each `True`, and no gate and no condition of etcd; `EtcdClusterHealthy` `Unknown` `InspectionFailed`; `ControlPlaneComponentsHealthy` `True`, `Available` `True` with an empty message; no condition of an activity `True`                | Healthy: its `EtcdClusterHealthy` `Unknown` changes nothing ("The rule of each kind")                                            | that of its health, at the capture and past the thresholds                                                                                                                                                     | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| An external etcd, written by hand                                                     | its Machine and its Cluster                                                                         | that control plane                                                                                                                                                                                                                                                                                                                                                                             | Healthy                                                                                                                          | that of its health, at the capture and past the thresholds                                                                                                                                                     | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| A control plane deferring a remediation, written by hand, `control-plane-remediating` | the replacement of a remediated Machine                                                             | (SPEC-0011, P16) created after the rollout after of its control plane, the annotation of the remediation; `EtcdMemberHealthy` `False` `NotHealthy` and `APIServerPodHealthy` `False` `Failed`; `HealthCheckSucceeded` `False` `UnhealthyMachine`, `OwnerRemediated` `False` `RemediationDeferred`, `Ready` and `Available` `False`                                                             | Unhealthy, with the issues `Available`, `EtcdMemberHealthy`, `APIServerPodHealthy`, `HealthCheckSucceeded` and `OwnerRemediated` | at the capture, progress, set by its Remediating; past its 600 seconds, a warning                                                                                                                              | Remediating, Progressing, since the transition of its `OwnerRemediated`; Provisioning while it is younger than its threshold (D3)                                                                                                                                                                                      | none                                                                                                                                                 |
| A control plane deferring a remediation, written by hand                              | its two older members                                                                               | created before the rollout after, `UpToDate` `False` `NotUpToDate`, every other condition of a healthy member                                                                                                                                                                                                                                                                                  | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | the note that it is not up to date with its owner                                                                                                    |
| A control plane deferring a remediation, written by hand                              | its KubeadmControlPlane                                                                             | three Machines asked and three there, `readyReplicas` 2, `status.lastRemediation` of the remediated Machine; `Available` `True` with two lines; `EtcdClusterHealthy` and `ControlPlaneComponentsHealthy` `False` `NotHealthy`; `MachinesReady` `False`; `RollingOut` and `Remediating` `True`                                                                                                  | Degraded, with the issues `EtcdClusterHealthy`, `ControlPlaneComponentsHealthy` and `MachinesReady`                              | at the capture, progress, set by its Remediating; past it, a warning                                                                                                                                           | Provisioning through the replacement while it is younger than its threshold; Rolling out since its transition; Remediating since the transition of the `OwnerRemediated` of the replacement, each Progressing                                                                                                          | none                                                                                                                                                 |
| A control plane deferring a remediation, written by hand                              | its Cluster                                                                                         | that control plane; no MachineDeployment; `Available` and `ControlPlaneAvailable` `True` with the lines of the control plane, `ControlPlaneMachinesReady` `False`, `RollingOut` and `Remediating` `True`                                                                                                                                                                                       | Degraded, with the issue `ControlPlaneMachinesReady`                                                                             | at the capture, progress, set by its Remediating; past it, a warning                                                                                                                                           | as its control plane, Rolling out since its own transition                                                                                                                                                                                                                                                             | none                                                                                                                                                 |
| A control plane deferring a remediation, written by hand                              | its MachineHealthCheck                                                                              | `expectedMachines` 3, `currentHealthy` 2                                                                                                                                                                                                                                                                                                                                                       | Degraded, with the issue of the replacement                                                                                      | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| States of a health check, written by hand, `health-check-states`                      | its Cluster                                                                                         | (SPEC-0013, P14) older than its 30 minutes; `Available`, `ControlPlaneMachinesReady` and `WorkersAvailable` `True`, the last `NoWorkers`; `WorkerMachinesReady` `False`, `Remediating` `True`; no MachineDeployment                                                                                                                                                                            | Degraded, with the issue `WorkerMachinesReady`                                                                                   | at the capture, progress; past the threshold of its remediation, a warning                                                                                                                                     | Remediating since its transition                                                                                                                                                                                                                                                                                       | none                                                                                                                                                 |
| States of a health check, written by hand                                             | its MachineSet                                                                                      | no MachineDeployment over it; eleven Machines asked and eleven there, one of them deleting, `readyReplicas` 5; `MachinesReady` `False`, `MachinesUpToDate` `Unknown`, `Remediating` `True`                                                                                                                                                                                                     | Unhealthy, with the issue `MachinesReady`                                                                                        | at the capture, progress; past the 15 minutes of the replacement, a warning                                                                                                                                    | Provisioning since the creation of the oldest Machine with no Node; Remediating since its transition; Replacing since the deletion of its Machine                                                                                                                                                                      | none                                                                                                                                                 |
| States of a health check, written by hand                                             | the Machine that two checks marked                                                                  | `HealthCheckSucceeded` `False` `UnhealthyNode`, `OwnerRemediated` and `ExternallyRemediated` `False` `WaitingForRemediation`, `Ready` and `Available` `False`                                                                                                                                                                                                                                  | Unhealthy, with the issues `Available`, `HealthCheckSucceeded`, `OwnerRemediated` and `ExternallyRemediated`                     | at the capture, progress; past the threshold of its remediation, a warning                                                                                                                                     | Remediating, Progressing, since the transition of its two conditions                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| States of a health check, written by hand                                             | the Machine with no controller                                                                      | `HealthCheckSucceeded`, `NodeHealthy` and `NodeReady` `False` `NodeDeleted`, `OwnerRemediated` `False` `WaitingForRemediation`, `Ready` and `Available` `False`                                                                                                                                                                                                                                | Unhealthy, with the issues `Available`, `NodeHealthy`, `NodeReady`, `HealthCheckSucceeded` and `OwnerRemediated`                 | at the capture, progress; past the threshold of its remediation, a warning                                                                                                                                     | Remediating, Progressing, though no owner acts on it: what says so is `healthCheckOf` of its check (SPEC-0013, P5)                                                                                                                                                                                                     | none                                                                                                                                                 |
| States of a health check, written by hand                                             | the Machine inside a timeout                                                                        | `HealthCheckSucceeded` `True`; `NodeReady` and `NodeHealthy` `False`, `Ready` and `Available` `False`; older than its threshold                                                                                                                                                                                                                                                                | Unhealthy, with the issues `Available`, `NodeHealthy` and `NodeReady`                                                            | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| States of a health check, written by hand                                             | the Machine that never got a Node, judged                                                           | no `status.nodeRef`, older than its threshold; `HealthCheckSucceeded` `False` `NodeStartupTimeout`, no `OwnerRemediated`                                                                                                                                                                                                                                                                       | Unhealthy, with the issues `Available` and `HealthCheckSucceeded`                                                                | a warning, at the capture and past the thresholds                                                                                                                                                              | Provisioning since its creation                                                                                                                                                                                                                                                                                        | none                                                                                                                                                 |
| States of a health check, written by hand                                             | the Machine that never got a Node, with no verdict                                                  | no `status.nodeRef`, older than its threshold; no `HealthCheckSucceeded`, `Ready` `Unknown`, `Available` `False`                                                                                                                                                                                                                                                                               | Unknown, with the issue `Available`                                                                                              | that of its health                                                                                                                                                                                             | Provisioning since its creation                                                                                                                                                                                                                                                                                        | none                                                                                                                                                 |
| States of a health check, written by hand                                             | the Machine annotated to be remediated                                                              | a Node that is ready; `HealthCheckSucceeded` `False` `HasRemediateAnnotation`, no `OwnerRemediated`                                                                                                                                                                                                                                                                                            | Unhealthy, with the issues `Available` and `HealthCheckSucceeded`                                                                | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| States of a health check, written by hand                                             | the Machine that is deleting                                                                        | a deletion timestamp a minute before the capture, its drain in progress, `HealthCheckSucceeded` `True`                                                                                                                                                                                                                                                                                         | none: deleting                                                                                                                   | none                                                                                                                                                                                                           | Deleting alone, Progressing, in the tone terminated within 15 minutes of the deletion and of a warning past them                                                                                                                                                                                                       | none                                                                                                                                                 |
| States of a health check, written by hand                                             | its other Machines, and its KubeadmControlPlane                                                     | every summary `True`; `HealthCheckSucceeded` `True`, or none on the Machine of the control plane, on the one annotated to be skipped and on the healthy one of the check `external` alone                                                                                                                                                                                                      | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| States of a health check, written by hand                                             | the checks `at-the-bound`, `external` and `no-owner`                                                | `RemediationAllowed` `True`; 1 of 3, 1 of 3 and 0 of 1 healthy; one Machine of each with `HealthCheckSucceeded` `False`                                                                                                                                                                                                                                                                        | Degraded, with that Machine as its issue (P11)                                                                                   | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| States of a health check, written by hand                                             | the check `above-the-limit`                                                                         | `RemediationAllowed` `False` `TooManyUnhealthy`, 1 of 4 healthy; two Machines with `HealthCheckSucceeded` `False`, one deleting                                                                                                                                                                                                                                                                | Degraded, with the two Machines as its issues (P11)                                                                              | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| States of a health check, written by hand                                             | the check `below-the-range`                                                                         | `RemediationAllowed` `False` `TooManyUnhealthy`, 1 of 1 healthy                                                                                                                                                                                                                                                                                                                                | Healthy, though remediation is not allowed (P11)                                                                                 | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| States of a health check, written by hand                                             | the check `no-targets`                                                                              | `RemediationAllowed` `True`, 0 of 0 healthy                                                                                                                                                                                                                                                                                                                                                    | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| States of a health check, written by hand                                             | the check `own-pause`                                                                               | its own annotation of a pause, `Paused` `True`; 1 of 1 healthy; `status.observedGeneration` older than its generation                                                                                                                                                                                                                                                                          | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Paused since the transition of its condition                                                                                                                                                                                                                                                                           | Paused                                                                                                                                               |
| States of a health check, written by hand                                             | the checks `range-reversed` and `not-shown`                                                         | no `RemediationAllowed` and no `status.observedGeneration`; 0 of 1 and 1 of 1 healthy                                                                                                                                                                                                                                                                                                          | Unknown (P11)                                                                                                                    | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| Objects with no status, `no-status`                                                   | Cluster, Machine, MachinePool, KubeadmControlPlane, KubeadmConfig, MachineDeployment and MachineSet | no status, no Machine of an owner                                                                                                                                                                                                                                                                                                                                                              | Unknown                                                                                                                          | that of its health                                                                                                                                                                                             | Unknown                                                                                                                                                                                                                                                                                                                | none, every input given from the set, but on the Cluster one MachinePool of unknown health                                                           |
| Objects with no status                                                                | MachineHealthCheck, ClusterResourceSet and ClusterClass                                             | no status                                                                                                                                                                                                                                                                                                                                                                                      | Unknown                                                                                                                          | that of its health                                                                                                                                                                                             | Unknown                                                                                                                                                                                                                                                                                                                | for a ClusterResourceSet the note of P12                                                                                                             |
| Objects with no status                                                                | IPAddressClaim                                                                                      | no status                                                                                                                                                                                                                                                                                                                                                                                      | Unknown                                                                                                                          | that of its health                                                                                                                                                                                             | Provisioning, Progressing, since its creation: its one source is an address that is not there (P1)                                                                                                                                                                                                                     | its provider, since its pool belongs to a group that no provider of the tier serves, so the definition of that kind has no label of a provider (P24) |
| Objects with no status                                                                | each kind with no status                                                                            | no status                                                                                                                                                                                                                                                                                                                                                                                      | none: no status                                                                                                                  | none                                                                                                                                                                                                           | none                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| The claims of an IPAM provider, written by hand, `ip-addresses`                       | its Cluster, its KubeadmControlPlane and its Machine                                                | (SPEC-0015, P15) an initialized control plane of one Machine and no worker; no condition of an activity `True`                                                                                                                                                                                                                                                                                 | Healthy                                                                                                                          | that of its health, at the capture and past the thresholds                                                                                                                                                     | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |
| The claims of an IPAM provider                                                        | the claims `fulfilled`, `fulfilled-v6` and `no-condition`                                           | `status.addressRef`, with `Ready` `True` on the first two and no condition on the third (P13)                                                                                                                                                                                                                                                                                                  | Healthy                                                                                                                          | that of its health, at the capture and past the thresholds                                                                                                                                                     | Idle                                                                                                                                                                                                                                                                                                                   | its provider, since the definition of the kind of its pool carries no label of one                                                                   |
| The claims of an IPAM provider                                                        | the claims that wait and have no `Ready`                                                            | no `status.addressRef`: no status, or the conditions of `status.deprecated.v1beta1` alone; the Cluster by its field, by its label, one that is not there, or none                                                                                                                                                                                                                              | Unknown                                                                                                                          | that of its health, at the capture and past the thresholds                                                                                                                                                     | Provisioning, Progressing, since its creation                                                                                                                                                                                                                                                                          | as above; `cluster-gone` its Cluster too                                                                                                             |
| The claims of an IPAM provider                                                        | the claim `exhausted`                                                                               | no `status.addressRef`, `Ready` `False` `PoolExhausted`                                                                                                                                                                                                                                                                                                                                        | Unhealthy, with no issue                                                                                                         | that of its health, at the capture and past the thresholds                                                                                                                                                     | Provisioning, Blocked, since its creation                                                                                                                                                                                                                                                                              | its provider, since the definition of the kind of its pool carries no label of one                                                                   |
| The claims of an IPAM provider                                                        | the claim `deleting`                                                                                | no status, a deletion timestamp                                                                                                                                                                                                                                                                                                                                                                | none: deleting                                                                                                                   | none                                                                                                                                                                                                           | Deleting, and no Provisioning                                                                                                                                                                                                                                                                                          | its provider, since the definition of the kind of its pool carries no label of one                                                                   |
| The claims of an IPAM provider                                                        | its two ClusterClasses, which no Cluster names                                                      | `VariablesReady` and `RefVersionsUpToDate` `True`, `Paused` `False`                                                                                                                                                                                                                                                                                                                            | Healthy                                                                                                                          | that of its health                                                                                                                                                                                             | Idle                                                                                                                                                                                                                                                                                                                   | none                                                                                                                                                 |

### In Freelens

None: this spec adds no view. The specs of the views check the model in
Freelens, on the fixtures of SPEC-0002.

### With the real project: S7

S7 of SPEC-0001 says that a Cluster with no reference and no topology
reports `Unknown` on the conditions of the missing parts, and so is never
available (R2.27).

**P32.** Proposed: S7 is tried as three cases, since the webhook of Cluster
refuses a Cluster that has neither `spec.controlPlaneRef`,
`spec.infrastructureRef` nor `spec.topology`
(core/webhooks/admission/cluster.go:183-191): the trial of the case of S7
as written is that refusal, and each half of R2.27 is tried on a Cluster
that has the other reference. The project runs a Cluster of the second
kind, with an infrastructure reference and a control plane Machine of its
own, in its own end-to-end tests
(test/e2e/data/infrastructure-docker/main/cluster-template-kcp-adoption/step1/cluster-with-cp0.yaml:1-75;
test/e2e/kcp_adoption.go:140-159), and the trial builds its objects from the
schemas, with that file as a reference only.

The trial is a test of the real tier of SPEC-0002, in the job with the real
project, in a namespace of its own that it deletes at the end, as it does
the objects; it records its outcome under "Notes and deviations". It is
`test/real-project/s7.tests.ts`, which `pnpm test:real-project` runs in that
job alone (TESTING.md, "Tests of the real tier"): it reaches the cluster of
the real project through the scripts of the test environment, reads the
namespace every five seconds until case 2 has settled and four minutes have
passed since the creation of the Clusters, ten minutes at most, takes a
reading that fails again and stops at once on a refusal of the checks of the
target, and checks every reading against the rows below, with the
expectations of `test/real-project/s7-expectations.ts`. Two unit tests, which
`pnpm test:unit` runs, check what it rests on:

- `test/real-project/s7-expectations.test.ts`, "the expectations of S7": they
  hold on readings rebuilt from the trial by hand, from the first run in CI
  and from the code of the release, with the `InfrastructureReady` `False`
  `NotReady` of case 2 from +2s, its older generation from +4s to +6s, and the
  `ScalingUp` `False` of the Cluster of case 3 from +2s; for case 3 they hold
  too on a reading between the first full conditions of its Cluster and the
  rest of its status, and on a generation that its status has not observed
  yet. Case 1 refuses an accepted dry run, a refusal by the schema and a
  Cluster that the dry run wrote; case 2 refuses `Available` `True`,
  `ControlPlaneAvailable` `True`, `WorkersAvailable` with another reason,
  `status.initialization.controlPlaneInitialized` set,
  `ControlPlaneInitialized` `True` before the Node, `InfrastructureReady` with
  another time than the `Ready` of its DevCluster, a probe that never
  succeeds, a kubeconfig that the Cluster owns as its controller, and a watch
  shorter than the trial's; case 3 refuses a mirror with a time after that of
  its source, a mirror with another message, a scale up of the
  KubeadmControlPlane that ends, a probe that succeeds, an infrastructure that
  is ready, a control plane that is initialized, a Machine of the control
  plane, an endpoint, an infrastructure that is never provisioned, not
  provisioned or no longer provisioned, and a Secret of a kubeconfig. "The
  watch of S7" reads again after a reading that fails, until the watch is
  over, and says why; ends at once on a refusal of the checks of the target;
  and ends at the deadline with the readings it has.
- `test/environment.test.ts`, "the trial of S7": a namespace of its own, and
  workload clusters named as the scripts name theirs, which `down` deletes;
  case 1 with neither reference nor topology, and one field in its spec, which
  the schema asks; case 2 with an infrastructure reference only, labelled for
  kindnet, and one control plane Machine; case 3 with a control plane
  reference only, to a KubeadmControlPlane of one replica; the containers of
  case 2 named as `down` takes them, one character from the name that kind
  gives a node, which it refuses; and every object in the namespace of the
  trial, at `v1beta2`.

1. A server-side dry run of a Cluster with neither reference nor topology is
   refused by the webhook of Cluster, on the field `spec`, and writes
   nothing.
2. A Cluster with `spec.infrastructureRef` to an infrastructure cluster of
   the development provider, no `spec.controlPlaneRef` and no topology,
   labelled so that the ClusterResourceSet of the tier selects it and
   applies its network add-on; and one control plane Machine with its
   KubeadmConfig and infrastructure machine.
3. A Cluster with `spec.controlPlaneRef` to a KubeadmControlPlane, no
   `spec.infrastructureRef` and no topology.

Expected, from the code of the release, as the trial by hand of 2026-11-25
confirmed or corrected each row and the first run of the test in CI showed
("Notes and deviations"). The test asserts each row at every reading from the
first full status of each object, but for what a controller writes a moment
after the rest, which it derives from the reading or asserts once written:
the controllers patch the conditions of an object first, then its spec, then
the rest of its status (util/patch/patch.go:171-189), so a reading can find
new conditions next to the status before them, and a generation that the
status has not observed yet.

| Case | What is read              | Expected                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Facts                                                                                                                                                                                               |
| ---- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2    | `ControlPlaneAvailable`   | `Unknown` `InternalError`, for good                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | R2.27                                                                                                                                                                                               |
| 2    | `InfrastructureReady`     | `True`, mirrored from the infrastructure cluster with the time of its `Ready`, since its status changes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | R2.26; util/conditions/mirror.go:77                                                                                                                                                                 |
| 2    | `ControlPlaneInitialized` | `True` once the Machine has a Node; `status.initialization.controlPlaneInitialized` stays unset                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | R2.11, R2.28                                                                                                                                                                                        |
| 2    | `RemoteConnectionProbe`   | `True` once the workload cluster answers, through the Secret `<cluster>-kubeconfig` that the Cluster controller creates and owns, not as its controller                                                                                                                                                                                                                                                                                                                                                                                                                                | R2.30, R3.26                                                                                                                                                                                        |
| 2    | `WorkersAvailable`        | `True` `NoWorkers`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | R2.29                                                                                                                                                                                               |
| 2    | `Available`               | `False` `NotAvailable` until the probe first succeeds, then `Unknown` `AvailableUnknown`, never `True`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | R2.21, R2.22, R2.27, R2.30, R2.90                                                                                                                                                                   |
| 2    | The model                 | Unknown before its first full status, in its first seconds; then Unhealthy until the probe first succeeds, then Unknown, with the note of P7; Provisioning until `ControlPlaneInitialized` is `True`, then Idle; while Unhealthy and Provisioning, in the tone of progress for 30 minutes from its creation, then of a warning; the mark of an older generation while its status has not observed a change of its spec, the endpoint that it takes from its DevCluster among them, as the first run in CI read at +6.361s                                                              | P7, D1, D2, D3, H2; core/reconcilers/cluster/cluster_controller_phases.go:217-220; util/patch/patch.go:150-155                                                                                      |
| 3    | `InfrastructureReady`     | `Unknown` `InternalError`, for good; `status.initialization.infrastructureProvisioned` true from the status that the Cluster writes a moment after its first full conditions, and for good                                                                                                                                                                                                                                                                                                                                                                                             | R2.10, R2.27; core/reconcilers/cluster/cluster_controller_phases.go:146-149; util/patch/patch.go:171-189                                                                                            |
| 3    | `ControlPlaneAvailable`   | `False` `NotAvailable`, mirrored from a KubeadmControlPlane that is not initialized: its reason and its message once the Cluster reconciles after it, and the time of the first `False` that the Cluster wrote, before the KubeadmControlPlane had an `Available`, which the mirror keeps while the status does not change                                                                                                                                                                                                                                                             | R2.26, R2.78; util/conditions/setter.go:64                                                                                                                                                          |
| 3    | `RemoteConnectionProbe`   | `False` `ProbeFailed`, not established yet: the KubeadmControlPlane waits for an endpoint, writes no kubeconfig, and no probe runs; each failed connection counts as a failed probe, and after five the message says that the probe failed                                                                                                                                                                                                                                                                                                                                             | R2.30, R2.75, R3.26; core/reconcilers/cluster/cluster_controller_status.go:311-339; controllers/clustercache/cluster_cache.go:483-519; controllers/clustercache/cluster_accessor.go:259-269         |
| 3    | `Available`               | `False` `NotAvailable`, never `True`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | R2.21, R2.27                                                                                                                                                                                        |
| 3    | The model                 | Unhealthy, with the note of P7; Provisioning for good, since its control plane is never initialized; Unknown too until its KubeadmControlPlane has a full status, since the Cluster writes `ScalingUp` `False` from its first full status while its control plane reports none; then Scaling up for good, Progressing, with its KubeadmControlPlane, which writes `ScalingUp` `True` and, with no endpoint, creates no Machine; in the tone of progress for 30 minutes from its creation, then of a warning, the KubeadmControlPlane too; the mark of an older generation as in case 2 | P1, P7, D1, D2, D3, H2; controlplane/kubeadm/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:438-456; core/reconcilers/cluster/cluster_controller_status.go:88, 976-983, 997-1003 |

### Manual verification

None.

## Notes and deviations

Every rule below is proposed in this draft, or decided under the delegation
for M1, for the review of the milestone to confirm or reopen. Each adds to
H1 to H3, or departs from them or from the design rules of the kit, and the
last column says why it stays within them, or why it departs:

| Rule   | What H1 to H3, or the kit, say                                                                                                                                                                                                          | What the rule adds or changes                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Why                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1     | Degraded when the summary is `True` and another positive condition is `False`; the conditions that a normal rollout or scale down turns `False` do not make the object Degraded while that activity lasts, and the spec names them (H1) | No condition leaves the health while an activity is in flight, but the pending changes of P4 and P5: the object reads Degraded or Unhealthy as the project reports it, and the tone of D2 says that the activity lasts; P3 is removed                                                                                                                                                                                                                                                              | It departs from that exception of H1 in the word and keeps it in the tone: every rule that held a health left a case where an issue was hidden or a normal operation read broken, and the conditions of the project have neither fault                                                                                                                                                                 |
| D2     | An object that is provisioning and Unhealthy is shown as provisioning until the time the project allows a Node to start, then as Unhealthy (H2); lifecycle and health are not pressed into one mark (kit, `docs/design.md`, "Status")   | The mark of health keeps its word, and takes the tone of progress while an activity is in progress within its threshold, then of a warning; three thresholds, which change only a tone; every object of a Cluster in its first provisioning takes that first provisioning for its tone, and a ClusterResourceSet that of the Clusters that it cannot reach yet; after it, a part lends its tone only along its chain, its Machines to their owner and the owner to the Cluster, never to a sibling | "Shown as provisioning first" becomes the tone of progress. The word stays the project's and the activity keeps its own mark, so the two are not pressed into one word; the tone of the health follows the activity, which the kit does not foresee                                                                                                                                                    |
| D3     | Provisioning for a Cluster until its control plane is initialized, a Machine until it has a Node, a MachinePool until it reports its Nodes, and never an activity from the phase alone (H2)                                             | The Provisioning of a Machine read from its phase, and also while it is not `Available` within its threshold and while it waits for `minReadySeconds`; that of an owner from its Machines; that of a Cluster also while a part provisions; Replacing, a new member of the closed set                                                                                                                                                                                                               | The three phases are those that the project computes for a Machine with no Node, from the fields that H2 would read; a Machine that has its Node is not ready at once, and a provider can call it provisioned before its bootstrap ends; an owner or a Cluster whose Machines provision does provision; a deletion that leaves an owner short shows no activity of the project, and Replacing names it |
| D4     | An activity whose reason or message says that it failed or is blocked is shown as blocked (H2)                                                                                                                                          | Blocked only for what the project names as a failure or a stop; ` is blocked because` is never Blocked                                                                                                                                                                                                                                                                                                                                                                                             | It departs: that text carries both the waits of every normal creation and rollout and real blocks, the model cannot tell them apart, and the message shown says which; the tone turns a wait that lasts into a warning                                                                                                                                                                                 |
| P1     | Activity is a closed set, Idle when none holds; a blocked activity is not progress (H2)                                                                                                                                                 | The value Unknown in place of Idle when a source cannot be read, a MachinePool and a Cluster whose control plane writes no activity included; a state Unknown for an `InternalError` or an undefined reason; the activities of a control plane of a provider                                                                                                                                                                                                                                       | H2 takes the activities from their conditions, and an unreadable condition is no evidence of Idle; the kit maps an unknown value to Unknown, never to a guess                                                                                                                                                                                                                                          |
| P2     | Three thresholds (D2)                                                                                                                                                                                                                   | Which threshold each activity takes, from which start; the 30 minutes of a Cluster as a floor for what starts within them; an activity with no start written counts as past its threshold; with several activities, progress while one is within its threshold                                                                                                                                                                                                                                     | Each activity takes the threshold of what it waits on; the floor covers what waits on the first provisioning, as a worker waits for its control plane                                                                                                                                                                                                                                                  |
| P4, P5 | A positive condition `False` is an issue (H3), and Degraded outside the summary (H1); Rolling out from the condition of that name, `True` (H2)                                                                                          | `UpToDate` and its aggregates, and `Available` waiting for `minReadySeconds`, weigh Activity and are no issue; under `OnDelete`, a `RollingOut` `True` shows as a note that the Machines differ from the spec, not as Rolling out                                                                                                                                                                                                                                                                  | They say that a change is pending, not that something is wrong: they are `False` during every rollout, under `OnDelete`, while a rollout is held and while a ready Machine waits; under `OnDelete` the controller replaces a Machine only once the user deletes it, so nothing rolls until then                                                                                                        |
| P8     | An older generation is a mark, not a change of health (H1)                                                                                                                                                                              | The mark of a ClusterClass says that its Clusters do not reconcile                                                                                                                                                                                                                                                                                                                                                                                                                                 | It keeps H1, and adds what R2.34 says of the class                                                                                                                                                                                                                                                                                                                                                     |
| P10    | A MachinePool without Machines is Unknown (H1)                                                                                                                                                                                          | `spec.replicas` 0 with no Machine is Healthy                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Nothing whose readiness is unknown exists                                                                                                                                                                                                                                                                                                                                                              |
| P11    | The health counts the unhealthy targets, and the remediation allowed or not is apart (H1)                                                                                                                                               | Healthy when the targets that are not healthy are only starting, deleting or inside a timeout; never Unhealthy; Unknown without the targets                                                                                                                                                                                                                                                                                                                                                        | It counts the targets that the check marks unhealthy, as H1 says                                                                                                                                                                                                                                                                                                                                       |
| P12    | The health is read from the bindings, Cluster by Cluster (H1)                                                                                                                                                                           | Degraded when a binding misses a resource or has not applied it while `ResourcesApplied` is `True`; Unhealthy, as the project says, while a Cluster of its bindings cannot be reached yet                                                                                                                                                                                                                                                                                                          | The project sets `ResourcesApplied` `True` with a resource missing (R2.84), and reports a Cluster that it cannot reach yet as an `InternalError`, in the tone of progress while that Cluster is in its first provisioning (D2)                                                                                                                                                                         |
| P13    | A missing summary is Unknown (H1)                                                                                                                                                                                                       | An IPAddressClaim with no `Ready` and an address is Healthy                                                                                                                                                                                                                                                                                                                                                                                                                                        | The contract makes the address the mark of a claim served                                                                                                                                                                                                                                                                                                                                              |
| P14    | Healthy only when `PreflightCheckPassed`, `ProviderInstalled` and `Ready` are `True` (H1); Provisioning for a Cluster, a Machine and a MachinePool (H2)                                                                                 | Provisioning and Upgrading of a kind of the operator, from its installed version; the wait for the core provider is progress within 600 seconds; a `ProviderUpgraded` `False` that is stale once the versions match is no issue                                                                                                                                                                                                                                                                    | The operator treats the wait as no error and bounds it nowhere; only an upgrade that succeeds clears `ProviderUpgraded`, so once the version is set back it records a past failure, as the fields of P6 do                                                                                                                                                                                             |
| P15    | A missing summary is Unknown (H1)                                                                                                                                                                                                       | An object of a provider that writes no condition that sums it up is Healthy once the field of its contract is `true`, while nothing else in its status says that it is not ready, for the five roles that a Cluster rests on                                                                                                                                                                                                                                                                       | The contracts ask for the field and not for the condition, and the project reads the field in its place                                                                                                                                                                                                                                                                                                |
| P16    | A kind with no status has no health (H1); Idle when no activity holds (H2)                                                                                                                                                              | Neither Idle nor Unknown for such a kind                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Both would speak of a status it does not have                                                                                                                                                                                                                                                                                                                                                          |
| P17    | Provisioning for a Cluster, a Machine and a MachinePool (H2)                                                                                                                                                                            | Provisioning for the objects that provision with them, until their contract says that they are ready                                                                                                                                                                                                                                                                                                                                                                                               | Each reports itself not ready while it provisions, as the kinds of H2 do                                                                                                                                                                                                                                                                                                                               |
| P18    | An activity whose reason or message says that it is blocked is shown as blocked (H2)                                                                                                                                                    | `WaitingForBeforeDeleteHook` alone is progress                                                                                                                                                                                                                                                                                                                                                                                                                                                     | The reason is written until the Cluster is marked as ready to be deleted, before any hook answers                                                                                                                                                                                                                                                                                                      |
| P19    | Paused from the `Paused` condition (H2)                                                                                                                                                                                                 | Also from the request, for the kinds whose controllers honour it, as they honour it                                                                                                                                                                                                                                                                                                                                                                                                                | The controllers act on the request first                                                                                                                                                                                                                                                                                                                                                               |
| P20    | Never an activity from the phase alone (H2)                                                                                                                                                                                             | The scale of a MachinePool from its counters, unless something outside Cluster API sets them                                                                                                                                                                                                                                                                                                                                                                                                       | It reads the counters, not the phase                                                                                                                                                                                                                                                                                                                                                                   |
| P21    | Remediating from the condition of that name (H2)                                                                                                                                                                                        | Remediating of a Machine from `OwnerRemediated` and `ExternallyRemediated`; the `Remediating` of an owner Blocked when none of its Machines in remediation can be remediated; `CannotBeRemediated` for a Machine that a rollout removes is no stop                                                                                                                                                                                                                                                 | A Machine has no `Remediating`; the owner keeps its condition `True` while it writes the block on its Machines; the rollout removes such a Machine anyway                                                                                                                                                                                                                                              |
| P22    | A `TopologyReconciled` `False` with another reason is an activity (H3)                                                                                                                                                                  | A reason this release does not define weighs Unknown                                                                                                                                                                                                                                                                                                                                                                                                                                               | The kit maps an unknown value to Unknown; the health does not change                                                                                                                                                                                                                                                                                                                                   |
| P24    | A mark when the controller of a kind is not available (H1)                                                                                                                                                                              | The mark only where the Cluster API Operator gives the availability of the controller; Unknown, and noted, otherwise; a `Ready` that a stopped operator keeps is not told                                                                                                                                                                                                                                                                                                                          | It departs: A2 and A12 give the views no other reading of the controllers, this spec does not change them, and a controller is never called unavailable on no evidence                                                                                                                                                                                                                                 |
| P25    | A mark for the conditions computed from a workload cluster, which keep their last value (H1)                                                                                                                                            | Only once the control plane is initialized                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Before it, those conditions keep no last value                                                                                                                                                                                                                                                                                                                                                         |
| P28    | Upgrading, a control plane whose versions in status differ from the version in its spec (H2)                                                                                                                                            | Upgrading when the project says so: a greater version in the spec, or one that differs only by words of build metadata; a downgrade reads Rolling out; no version in status is no upgrade                                                                                                                                                                                                                                                                                                          | The project decides upgrades so, and a downgrade, which the webhook accepts, is a rollout to an older version                                                                                                                                                                                                                                                                                          |
| P31    | Pending, waiting and in progress take `--colorWarning` (kit, `docs/design.md`, "Status")                                                                                                                                                | The tone of progress takes `--colorInfo`; `--colorWarning` is kept for a warning past a threshold and for Blocked                                                                                                                                                                                                                                                                                                                                                                                  | D2 needs progress and warning apart, and the words carry the meaning, as the kit asks                                                                                                                                                                                                                                                                                                                  |
| P33    | A blocked activity is not shown as progress (H2)                                                                                                                                                                                        | The activities of a paused object are Blocked                                                                                                                                                                                                                                                                                                                                                                                                                                                      | The pause is a stop the project declares                                                                                                                                                                                                                                                                                                                                                               |
| P34    | The views show how long an activity has lasted (H2); only real timestamps, and a time that makes no sense is unavailable (kit, `docs/design.md`, "Status")                                                                              | Durations from the times the project wrote, never longer than the age of the object, zero when the start is after `now`, and none where no start is written; the Upgrading of a Cluster from the transition of its `TopologyReconciled`                                                                                                                                                                                                                                                            | It departs from the kit as D2 decides: a start before the creation counts from the creation, and one after `now` gives zero, rather than unavailable; the duration of the upgrade of a Cluster can be longer than the upgrade when the condition was already `False` for another reason                                                                                                                |

Removed by D1: P3, which held a health while a change was in flight, with
the two clocks that ended its holds. Its number is not reused; P2 now names
the threshold of each activity.

This draft went through four independent reviews. The design changed after
the third, into D1 to D4, and the fixes that the fourth asked for are
checked in the main session before the approval.

P32 tries S7 as three cases, since the webhook of Cluster refuses its case
as written; the trial records its outcome here.

Decided while implementing: the spec is implemented in three pull requests.
The first has the parsers, `src/common/parsers/`, with their unit tests; the
second the model, `src/common/status/`, with its unit tests; the third the
cases on the fixtures of SPEC-0002 and the trial S7 on the real tier, once
the fixtures are merged. The case of `condition-message.test.ts` that reads
every message of the fixtures is written down there as left for the third.
In the first, nothing automated keeps a clock or a timer out of
`src/common/parsers/`: the program of `src/common/` has them, and Biome
rejects only the modules of Node. The purity test of "Safety" comes with the
second, and reads `src/common/parsers/` too.

- Decided while implementing the first pull request: the five parsers are
  production entries of `knip.jsonc`, each by its name, until a module
  reached from another production entry imports it: the model, if the second
  pull request gives it a production entry, otherwise the first view of
  SPEC-0004 that imports it. The pull request that brings that import removes
  the entry. The production pass of knip starts from the entries of
  `src/main/` and `src/renderer/`, from which no code reaches a parser yet,
  and it reports a module that only its tests import as an unused file
  (AGENTS.md, "Knip"). An entry for each file keeps the check whole for every
  other file, a new module of the same folder included, ignores no file and
  adds no module.
- Decided while implementing: in P26, an item whose major or minor has a
  leading zero, such as `v01`, or is above 2^53 - 1 (P28), is not of the
  form, and is left out for the reason that P26 gives for any item of another
  form. A `cluster.x-k8s.io/v1beta2` label with no item of the form gives
  Unknown, and the `v1beta1` label is not read in its place: the project
  reads that one only when the first is missing or empty
  (internal/contract/version.go:131-140). Labels that are not an object, and
  a contract label that is not a string, give Unknown.
- Decided while implementing: in P27, a message is split into lines at `\n`
  alone, and an empty message has no line and no headline. A line has the
  shape that the project composes when its indentation is an even number of
  spaces and it does not end in a carriage return; then `* ` right after its
  indentation is a bullet. The subject of a summary or of an aggregate is
  read on a bullet only, and that of the line that closes an aggregate with
  or without one. Any other line, and one with a tab or a `*` with no space
  where the bullet would be, has no bullet and no subject, and keeps all of
  its text after its spaces, a tab or a carriage return included. A line is
  the child of the nearest line before it that is indented less, so the
  bullets that follow a headline at its own indentation, as a scale up that
  waits writes them, stand next to it. In a subject, a kind starts with a
  capital letter, a name holds no white space, comma, colon or slash, a
  count is read up to 2^53 - 1 (P28), and a type is one that the
  definitions of the release allow
  (core/config/crd/bases/cluster.x-k8s.io_clusters.yaml:3552). A line whose
  count is above that limit reads no subject, and a message that is not a
  string gives Unknown.
- Decided while implementing, where P27 is silent: the line that closes an
  aggregate is read also as a bullet, `* And <n> <Kind or Kinds> <text>`,
  since a summary that indents an aggregate under its own line turns it into
  one, two spaces deeper than the line of the summary, and puts the lines of
  the aggregate four spaces deeper (util/conditions/merge_strategies.go:571-590);
  both are children of the line of the summary. The shapes of a subject are
  read where other code of the project writes them too: the lines
  `* Node.<Type>:` of the `NodeReady` and the `NodeHealthy` of a Machine
  (core/reconcilers/machine/machine_controller_status.go:331, 458-499), the
  templates that the `RefVersionsUpToDate` of a ClusterClass names
  (core/reconcilers/clusterclass/clusterclass_controller_status.go:57), and
  the Machines that the checks of a KubeadmControlPlane name
  (controlplane/kubeadm/pkg/workload_cluster_conditions.go:1169). The drain
  of a Machine writes lines of the shape of an aggregate for the Pods of its
  Node, named `<namespace>/<name>`
  (core/reconcilers/machine/drain/drain.go:482-483, 505, 528-529, 550-553):
  Pods of the workload cluster, which the extension never reads (A2, R3.40).
  No name of an object of the management cluster holds a slash, so those
  lines read no subject, and a view links none of them. A line that another
  text happens to shape in the same way reads the same, since the parser
  gives no meaning to the text.
- Decided while implementing: in P28, a number above 2^53 - 1, among the
  three numbers of a version, in its pre-release or in its build metadata,
  gives Unknown, so that the model keeps the exact value of each; the
  project reads a number of build metadata as an unsigned integer of 64
  bits, and ignores the error of a larger one
  (util/version/version.go:92-97). The same limit holds for every number
  that the parsers read: the major and the minor of an item of a contract
  label (P26), and the counts of a message (P27). The order of two versions
  is one of before, equal, after, unordered, for two different words of
  build metadata, and unknown, for an Unknown on either side. The model
  reads Upgrading for after and for unordered, as the project does for the
  results 1 and 2 of its comparison (internal/contract/controlplane.go:325,
  352; util/version/version.go:105-136).
- Decided while implementing: in P29, the set of the pending hooks holds the
  hooks of a Cluster and the one of a Machine together, since the parser
  reads the key and the value of an annotation, not the kind of its object.
  The preflight checks are trimmed of the white space that `strings.TrimSpace`
  of Go trims, as the controller trims them
  (core/reconcilers/machineset/machineset_preflight.go:276): the characters
  of the White_Space property of Unicode, as the documentation of
  `unicode.IsSpace` of Go defines them, which the reviewed sources do not
  hold. The trim of JavaScript would differ on two of them: it trims U+FEFF,
  which Go keeps, and keeps U+0085, which Go trims. An absent annotation
  gives no item, and a value that is not a string gives Unknown.
- Decided while implementing: in P30, the zero time of Go is Unavailable
  however it is written, `0001-01-01T01:00:00+01:00` included; the hours and
  the minutes of an offset are checked as those of the time, up to 23 and
  59; the instant counts to the millisecond, and the digits below it are
  dropped. A value that is not absent, null, empty or a string is
  Unavailable.
- Decided while implementing the second pull request: the entry points of
  the model, `src/common/status/index.ts`, are a production entry of
  `knip.jsonc` until the first view of SPEC-0004 imports them, and the pull
  request that brings that import removes the line. The model reaches every
  module of `src/common/status/` and the parsers it imports, whose entries
  go; each parser that the model does not import keeps its own entry, as the
  first pull request decided.
- Decided while implementing: the reading of every field with a check of its
  type is a module of its own, `src/common/status/fields.ts`, next to those
  that "Where it lives" names, since every family module and freshness read
  through it. A field of the wrong type reads as unreadable, never as a value:
  a status, a spec or a deletion time of the wrong type, conditions that are
  not a list or an entry of them with no type, and a count that is negative,
  not an integer or above 2^53 - 1 make the health Unknown, with a note that
  names the field; a status, a reason, a message, a time, a generation or a
  severity of the wrong type in a condition reads as absent, weighs Unknown
  where it matters, and is noted with the type of its condition (corrected
  while applying the review of the model): where the reason decides the weight
  or the health, the wait of P5 on the `Available` of a Machine and the wait
  for the core provider of P14, a reason that cannot be read gives Unknown,
  and so does an address of an IPAddressClaim of the wrong type, noted. The
  gates are read entry by entry: an entry that cannot be read, one with an
  empty type included, or a list of the wrong type, is noted, and the
  conditions that it might name weigh Unknown, every condition whose polarity
  a gate can set but the summary that the gates feed, since both the
  conditions of the project and those of a third party can be gates
  (api/core/v1beta2/cluster_types.go:536-541;
  api/core/v1beta2/machine_types.go:535-538). An input of the context that is
  not an object reads as not given, and an entry of a list of the context that
  is not an object is left out; so does the Cluster of a binding that is not
  an object, and a role or a contract outside its closed set, null included
  (P15). The objects that the unit tests start from are in
  `test/status-objects.ts`, generated from the fixtures of SPEC-0002 at the
  commit of their pull request, trimmed to the fields that the rules read,
  with a generation that the fixtures leave out written as 1, as the API
  server writes it.
- Decided while implementing, where "What it takes and returns" is silent:
  `now` is in milliseconds since the Unix epoch; `controllers` maps the
  manifest label of a provider to its availability, `true`, `false` or
  `unknown`, with the time of its last change; and the context gives
  `provider`, the manifest label of the provider that serves an object of a
  provider or an IPAddressClaim, which P24 reads from a definition that the
  model does not read. Without `controllers` the result notes it; with an
  entry missing or `unknown`, it notes the controller as unknown (P24); a kind
  of the operator, which no provider serves, notes neither.
- Decided while implementing, where "What it takes and returns" is wrong for
  D2: `bindings` gives each binding with the object of its Cluster, rather
  than the result of `statusOf` for that Cluster. The first provisioning and
  the `RemoteConnectionProbe` of the Cluster, which the tone of a
  ClusterResourceSet reads, are fields of the Cluster that the result does not
  carry, and they are read by the same rule that reads `cluster` for every
  other object.
- Decided while implementing: the issues of a health are what point 3 counts,
  whatever the word, so that the details can list them for an Unhealthy object
  too; the word is Degraded only when the summary is `True`. The column
  "Degraded from" of a kind of Cluster API names the conditions of the closed
  set of the kind that point 3 counts, and a condition outside that set, one
  of a third party, counts too unless it is a gate, as H1 says: the summary
  leaves it out (corrected while applying the review of the model, where the
  column had been read as the whole list). That holds for the Cluster, the
  ClusterClass, the ExtensionConfig, the MachineSet, the MachineDeployment,
  the KubeadmControlPlane and the KubeadmConfig, whose closed sets are those
  of R2.19, R2.33, R2.37, R2.57, R2.62, R2.78 and R2.83; the row "none" of an
  ExtensionConfig and of a KubeadmConfig names none of their own. On each of
  them, every other condition of positive polarity counts but the inputs that
  the summary merges, which count only through it: `RemoteConnectionProbe`,
  `InfrastructureReady`, `ControlPlaneAvailable` and `WorkersAvailable` of the
  `Available` of a Cluster, with its gates (R2.21), and `DataSecretAvailable`
  and `CertificatesAvailable` of the `Ready` of a KubeadmConfig (R2.83); the
  other kinds have none, since their other conditions are those that their
  rows name or the pending changes of P4. A Machine counts every other
  condition already; a MachinePool counts none of its own, since its health
  comes from its Machines (H1); and the rules of P11 to P14 stand on what they
  name. The gates of the availability of a Cluster, its own or those of its
  ClusterClass, and the other inputs of its `Available` count only through
  `Available`.
- Decided while implementing: a kind with no status that is deleting has no
  health because it has no status; its activity Deleting says that it is
  deleting. A deletion time that is text makes an object deleting, an
  unavailable time included, and an empty one does not.
- Decided while implementing: a phase that is not written reads Unknown, as
  the getters of the project read it, and one that is not text reads Unknown
  with a note. The failure reason and message of P6 are read on the kinds
  whose schema keeps them under `status.deprecated.v1beta1`: Cluster, Machine,
  MachineSet, MachinePool, KubeadmControlPlane and KubeadmConfig; a
  MachineDeployment keeps none.
- Decided while implementing, where P22 is silent: the six reasons of
  `TopologyReconciled` that the release deprecates and never sets are reasons
  that it defines, and weigh Activity when the condition is `False`; Unknown
  is for a reason that the release does not define.
- Decided while implementing: P4 is read for the kinds that it names. A
  `MachinesUpToDate` of a control plane of a provider weighs as any condition
  of a provider (P15), since the conditions of a provider are an open set.
- Decided while implementing, where P10 is silent: a Machine of a
  MachinePool is "not `Ready`" when its `Ready` is `False`. One whose `Ready`
  is `Unknown` is no issue, as it is no issue in the `MachinesReady` that a
  MachineSet writes for its Machines (R2.90), and point 4 leaves an `Unknown`
  out. A MachinePool with no Machine is Healthy only at 0 replicas; with
  `spec.replicas` unset it is Unknown, with the note of P10. The Machines
  that the view did not give are noted with or without a status, as the other
  inputs are; with no status the MachinePool is Unknown, as point 2 says.
- Decided while implementing, where P11 is silent: a MachineHealthCheck whose
  `status.expectedMachines` or `status.currentHealthy` is unset is read by its
  targets, as when the two differ.
- Decided while implementing, where P12 is silent: the binding of a Cluster
  that holds an entry for the ClusterResourceSet with no resource, as the
  controller writes it before it reaches the Cluster, records each resource as
  missing; the health is then the `ResourcesApplied` `False` of the project,
  and the issues list the resources.
- Decided while implementing, where P14 is ambiguous: "Degraded otherwise" is
  read with `Ready` `True`, and a `Ready` that is `Unknown` gives Unknown, as
  point 2 says. With `Ready` `True`, the issues are `PreflightCheckPassed` and
  `ProviderInstalled` when either is not `True`, missing included, and a
  `ProviderUpgraded` that is `False` while the versions differ. The versions
  are compared as text, as the operator compares them
  (cluster-api-operator:internal/controller/phase_lifecycle.go:49-54).
- Decided while implementing, where P15 is silent: an object of a kind that
  the model does not know and for which the view gave no role is Unknown with
  one note, whether it is an object of a provider whose role is missing or an
  object of another kind; its conditions are listed as those of an object of
  a provider, and it carries no mark of freshness. A kind of Cluster API at a
  version that A2 does not name is such a kind.
- Decided while implementing, where P19 is wrong: the bootstrap config of a
  provider other than KubeadmConfig honours the request of a pause as an
  infrastructure machine does, since its contract asks the same of its
  controller (docs/book/src/developer/providers/contracts/bootstrap-config.md:474-476).
  An IPAM pool and a remediation request are paused by their `Paused` alone.
- Decided while implementing, where "Freshness" is ambiguous: a paused object
  carries no mark Older generation. Its controllers write no
  `status.observedGeneration` while it is paused (R2.2, R2.5), so the pause is
  the cause of the generation they do not observe, and the mark Paused says
  it; the table of the fixtures gives the Cluster of `paused`, at generation 2
  and observed at 1, the mark Paused alone. The marks are read for an object
  that is deleting too, since they say what its status still describes. A
  paused ClusterClass whose generation is not observed says on its mark Paused
  that the topology of its Clusters is held, which P8 asks of its mark, since
  the topology controller refuses a class whose generation it has not
  observed, paused or not
  (core/reconcilers/topology/cluster/cluster_controller.go:343-353); every
  other mark Paused says it does not (corrected while applying the review of
  the model). A kind with no status carries no mark, whatever its fields say,
  a template of a provider with a generation and a status included (P16).
- Decided while implementing, and corrected while applying the review of the
  model, whose premise did not hold: the result and the list of the conditions
  both note a ClusterClass that the view did not give, for a Cluster with a
  topology and no gates of its own. Its gates can name the conditions of the
  project as well as those of a third party
  (api/core/v1beta2/cluster_types.go:536-541), so a gate that declares
  `ControlPlaneMachinesReady` `Negative` changes the health, and the health
  read without the class says so.
- Decided while implementing: the check of Safety matches the five names under
  which the fields of R3.36 lie wherever a module reads or declares them: as a
  property by a dot, an optional chain or a key in brackets, as the key of an
  object or of a type, as a name taken by destructuring, or as a quoted name,
  which is how the rules read a field with `fieldOf` (added while applying the
  review of the model). The paths matched from `spec` are among them, and so
  is a read through a cast, `(spec as T).files`, which a match from `spec`
  alone lets pass; none of the five names is read or declared anywhere in the
  two folders. The check is three cases over every module, each seen failing
  on a line planted in one module, a quoted name passed to `fieldOf` included.
  It also finds the clock that `Date` called as a function and
  `performance.now` read, and a dynamic import of a module named at run time,
  by a template literal or a computed name, which the list of the imports
  cannot check.
- Decided while implementing: the result names the object it describes, and
  its health carries what it rests on: the summary as read, or what stands for
  one, the counters of P9 and P10, the targets of P11, the address of P13 and
  the bindings of P12, Cluster by Cluster. The mark of remediation of P11 is a
  field of the result, with `RemediationAllowed` and its weight.
- Decided while implementing the second half of the model, where P1 is silent:
  a condition of an activity that a kind of Cluster API writes leaves the
  source unread when it is missing, as the project counts a missing input of
  its own merges (R2.89, R2.92): `RollingOut`, `ScalingUp`, `ScalingDown` and
  `Remediating` of a Cluster, a MachineDeployment and a KubeadmControlPlane,
  the last three of a MachineSet, and `Updating` of a Machine. A MachinePool
  writes neither `RollingOut` nor `Remediating`, so the same rule makes its
  activity never Idle. A missing `Paused` or `Deleting` leaves nothing unread:
  the pause falls back to its request, and Deleting comes from the deletion
  timestamp. With no Node, a phase of a Machine that is not written, that is
  outside its set, or that is `Unknown`, inside the set, leaves the source
  unread, since the phase decides the Provisioning and `Unknown` says that the
  project could not tell it.
- Decided while implementing, where P1 is ambiguous: a Cluster reads Unknown
  when its control plane or one of its MachineDeployments in `parts` reads
  Unknown, a control plane of a provider that writes none of the three
  conditions included: the Cluster reads its Provisioning and its Rolling out
  from them (D3, P4). It does not read Unknown for a MachinePool, whose
  Unknown comes from the two conditions it does not write, which the Cluster
  leaves out of its own (R2.29), so a Cluster whose workers are MachinePools
  reads Idle, as the table of the fixtures has it. The limit of that choice: a
  MachinePool whose own Provisioning cannot be read, with no status yet or no
  Machines from the view, leaves its Cluster reading no Provisioning through
  it, while the pool's own result says Unknown and why.
- Decided while implementing, where "What it takes and returns" is silent on
  when each input is needed: an owner always needs its `machines`, and a
  Cluster its `parts` and its `machinePools` (D3), noted with or without a
  status and leaving the activity Unknown; a Cluster reads its `machines` only
  for the threshold of its activities and for the remediation of its Machines
  (P2, P21), and notes them only then, without Unknown; `healthChecks` are
  noted only when the threshold of a Machine is needed, and 600 seconds stand
  in; `cluster` only when the floor of P2 or the first provisioning of D2 is
  needed; and `contract` for an object of a provider whose field of P17
  depends on it, which is then unread. The bootstrap config of a MachinePool
  has no Machine, and takes 600 seconds.
- Decided while implementing, where D3 says it of Provisioning and Replacing
  alone: a deleting object holds Deleting and nothing else, with Paused while
  it is paused, since its deletion is what it does; a scale down that its
  deletion makes, such as the `ScalingDown` of the Cluster of `deleting`, is
  not shown, as the table of the fixtures shows that Cluster with Deleting
  alone. A `Deleting` that is still `False` was written before the deletion
  and gives the state Progressing; one that is `Unknown` gives the state
  Unknown; its stages are a closed set on the five kinds that write it and an
  open one on any other. Paused is never Blocked, and a reason outside its set
  gives it the state Unknown (P1).
- Decided while implementing, where P2 is ambiguous: the floor of the 30
  minutes of a Cluster applies to the activities in progress and not to
  Deleting, whose 15 minutes are the project's own staleness, and which waits
  on no first provisioning: a Machine with no Node skips the stages of its
  deletion that need one (R2.41). The floor raises a threshold counted from a
  start that the project wrote, and gives none to an activity whose start it
  did not write, which stays past its threshold (P34). "Younger than its
  threshold" in D3 reads the threshold of the Machine with that floor, so a
  Machine that has its Node and is not available is Provisioning through the
  first 30 minutes of its Cluster, while its Node may wait for the network
  add-on that its Cluster gets once it can be reached (P12).
- Decided while implementing, where P2 is silent on how long: the wait of
  `minReadySeconds` counts as within the threshold of its Machine until
  `spec.minReadySeconds` after the transition of its `Ready` to `True`, which
  is when the project turns `Available` `True`
  (core/reconcilers/machine/machine_controller_status.go:874-916); a wait that
  lasts longer outlasts it, as a stuck one should.
- Decided while implementing, where P2 is silent on several Machines: the
  Provisioning of an owner dates from the oldest of its Machines whose
  Provisioning is in progress, with the threshold of that Machine; it is
  Blocked when the owner is paused or every such Machine is. A Cluster reads
  its parts the same way, and takes the state of that part; a hook that holds
  its creation does so before its control plane is initialized (P18), so it
  blocks only its own first provisioning. Replacing dates from the earliest of
  the deletions that make it hold. Each activity takes the threshold of P2 by
  its kind: one Machine for the Provisioning, the Updating and the Remediating
  of a Machine; the shortest of the Machines of an owner or of a Cluster for
  its Rolling out, Scaling up, Upgrading and Remediating, and for the scale up
  of a MachinePool (P20), 600 seconds when it has none; 15 minutes for Scaling
  down, Replacing and Deleting; 30 minutes for the first provisioning of a
  Cluster; 600 seconds for what serves no Machine and for a kind of the
  operator. A MachineHealthCheck counts for a Machine of its own namespace,
  with an unset `nodeStartupTimeoutSeconds` read as the 600 that the project
  defaults.
- Decided while implementing: an activity has a threshold while it is in
  progress, and so has Deleting, whose tone needs its 15 minutes (P31);
  Paused, Rollout paused and an activity that is Blocked or Unknown have none.
  An activity outlasts its threshold at the instant that the threshold ends,
  which is the instant that the result names. With no time of the evaluation
  that is a number, nothing is within its threshold, the Provisioning of a
  Machine by its age cannot be told, and the result notes `now` as a field of
  the wrong type.
- Decided while implementing, where P31 is silent on the order of its rules:
  an activity whose state is Unknown takes the tone vague; one that is Blocked
  the tone of a warning, Rollout paused and Deleting included; Paused and
  Rollout paused the tone terminated; Deleting terminated within its 15
  minutes and a warning past them; an activity in progress that of progress
  within its threshold and a warning past it. P33 comes before P1: an activity
  of a paused object is Blocked whatever its reason.
- Decided while implementing, where D2 does not say which objects belong to a
  Cluster: those whose controllers honour the pause of their Cluster (P19): a
  Machine, a MachineSet, a MachineDeployment, a MachinePool, a
  MachineHealthCheck, a KubeadmControlPlane, a KubeadmConfig, an
  IPAddressClaim, and an infrastructure cluster, machine or machine pool, a
  control plane and a bootstrap config of a provider. An IPAM pool serves no
  one Cluster, and a remediation request, which is always Unknown, needs no
  tone. The first provisioning that they take is the Provisioning of their
  Cluster while its `ControlPlaneInitialized` is `False` and nothing blocks
  it; a paused Cluster, or one whose creation a hook holds, lends none.
- Decided while implementing, where D2 is silent: a paused object takes
  nothing for its tone, since its controllers stop with it and "Paused" is
  among what gives the tone of the health. A ClusterResourceSet takes the
  first provisioning of the Clusters of the bindings that hold an entry for
  it, as P12 reads them, and notes a binding whose Cluster the view did not
  give. A Cluster takes from each part, its MachinePools included, its
  activities in progress and the activity that sets the tone of the part, so
  that a part lends its tone, the Machine of a MachineDeployment included. Of
  the activities in progress, own and taken, the one that sets a tone of
  progress is the one within its threshold that lasts the longest, whose end
  is the instant that the tone names; the one that sets a warning is the one
  that outlasted its threshold last, an activity with no start last; on a tie,
  the object's own comes first, then the order of H2.
- Decided while implementing, where P4 is silent: a Cluster whose `RollingOut`
  is `True` while none of its parts shows Rolling out, a paused rollout
  included, carries the note, unless a part cannot be read, which may roll
  out, and the Cluster then reads Unknown; one whose parts that roll out are
  all Blocked reads Rolling out Blocked, as its Provisioning through its parts
  does (both corrected while applying the review of the model); one whose view
  gave no `parts` reads Rolling out from its condition alone, with the note
  that the parts were not read. A MachineDeployment under `OnDelete` carries
  the note with or without `spec.paused`, since nothing rolls out to be held;
  a `spec.rollout`, its `strategy`, a strategy type or a `spec.paused` of the
  wrong type is noted with its own path and leaves the source unread. A
  Machine and a MachineSet carry their own note whenever their `UpToDate` or
  `MachinesUpToDate` is `False`.
- Decided while implementing, where P14, P17, P20, P21 and P28 are silent: a
  kind of the operator is Provisioning while `status.installedVersion` is
  unset or empty, and its activity carries the condition that blocks it, or
  `PreflightCheckPassed` while it waits for the core provider. A KubeadmConfig
  reads `status.initialization.dataSecretCreated` with no `contract`, since
  its kind is at `v1beta2`; a field of P17 of the wrong type is noted and
  unread. An annotation `replicas-managed-by` with an empty value is an
  outside count, as the project reads any value other than "false". When a
  Machine has both `OwnerRemediated` and `ExternallyRemediated`, the first is
  read, and a `Remediating` on a Machine, which the project does not write
  (R2.45), is read after them as any condition of an activity (P1); the
  message of a remediation that a rollout makes needless is matched anywhere
  in the message; the Remediating of an owner reads the `OwnerRemediated` of
  its Machines alone, as P21 says, and with no Machines from the view it is
  Progressing and noted. The entries of `status.versions` are read in their
  order, as the project reads them: the first one that `spec.version` comes
  after, or is apart from by words of build metadata, decides Upgrading, and
  one that does not parse stops the reading as unread, where the project
  returns an error; with no `spec.version` there is no upgrade, and one that
  does not parse, an empty one included, leaves the source unread. On a
  Cluster with a topology, a `TopologyReconciled` that is missing, `Unknown`,
  or `False` with a reason that the release does not define leaves its
  Upgrading unread (P22).
- Decided while implementing: the activities of an object of a kind that the
  model does not know are Unknown, with Deleting from its deletion timestamp.
  The activities change with time where their thresholds end, those that an
  owner or a Cluster takes from a Machine or a part included, since each keeps
  its own threshold: the earliest of those ahead is the instant that the
  result names. The trial of S7 showed a KubeadmControlPlane with no endpoint
  that writes `ScalingUp` `True` for good and creates no Machine, which the
  row of case 3 does not name: the model reads it Scaling up, Progressing,
  whose tone turns to a warning past its threshold, and no rule assumes that
  such a scale ends.
- Found while implementing, where the table of the fixtures and P14 are wrong
  or silent: the Machine of "A remediation in progress" is 73 seconds old and
  not available at the capture, so D3 makes it Provisioning next to
  Remediating, and its MachineSet and MachineDeployment Provisioning through
  it, which the two rows do not name; the Cluster of "With a managed topology,
  upgrading" writes `ScalingDown` `True` and reads Scaling down next to
  Upgrading, which its row does not name, and reads Rolling out through its
  KubeadmControlPlane, which rolls out, when the view gives its parts (P4);
  and the KubeadmControlPlane of case 3 of S7 scales up for good, as the note
  above says. P14 says that past its 600 seconds the wait for the core
  provider turns to a warning the mark of the activity and a health that is
  Degraded: while the kind installs, its health is Unknown, whose tone never
  changes, so only the mark turns; a Degraded health comes with the wait
  during an upgrade, whose Upgrading has no start and takes the tone of a
  warning at once (P34). Nothing in the object tells a wait that ends from one
  with no `CoreProvider`, which only the operator looks for: the clock alone
  tells them apart. The third pull request corrects the rows with its cases
  on the fixtures (below).
- Decided while applying the review of the model: a field that the activities
  read is read level by level, so that a parent of the wrong type is noted
  with its own path and leaves the source unread, never read as a field that
  is not set and so as an activity in progress: the `status.initialization` of
  P17, the `spec.rollout` of P4 and its `strategy`, and the `spec.topology` of
  a Cluster, which would otherwise read Idle while it upgrades. A
  MachineHealthCheck whose `status`, `status.targets`, `spec` or `spec.checks`
  is of the wrong type is noted and left out of the threshold of a Machine. A
  creation time that cannot be read is noted, and a Machine whose age decides
  its Provisioning, with a Node and not available, then reads unread, as with
  no time of the evaluation, and so does its owner. A kind of the operator
  that is installed and has no `spec.version`, which the operator writes
  before it installs
  (cluster-api-operator:internal/controller/manifests_downloader.go:91-97), is
  noted and unread, never Upgrading; a `PreflightCheckPassed` `False` whose
  reason cannot be read leaves its activity Unknown, as it leaves its health,
  and Blocked while the kind is paused, since P33 comes before P1. A contract
  of the context outside `v1beta1` and `v1beta2` reads as not given, and the
  field of P17 that depends on it is unread with the note.
- Decided while applying the review of the model, where the code departed from
  P7 with no decision: a Cluster with the note of P7 is never Healthy, as P7
  says, so one whose `Available` is `True`, which only a status written by
  hand can hold (R2.27), reads Unknown, with what it rests on and its issues;
  one whose `Available` is `False` reads Unhealthy.
- Decided while applying the review of the model, where P19 is silent: an
  IPAddressClaim whose `spec.clusterName`, an optional field
  (api/ipam/v1beta2/ipaddressclaim_types.go:44-49), is unset or empty, and
  whose label `cluster.x-k8s.io/cluster-name` is too (SPEC-0015, P5), belongs
  to no Cluster: no pause is requested of it, its thresholds have no floor, it
  takes no first provisioning for its tone, and nothing notes a Cluster that
  the view did not give.
- A question for the review of the milestone, found while applying the review
  of the model, with no change to the model: P9 and P10 read the counters of a
  MachineSet and of a MachinePool as the project writes them. A MachineSet
  controller that cannot list its Machines keeps its last counters and writes
  `MachinesReady` `Unknown` `InternalError`
  (core/reconcilers/machineset/machineset_controller_status.go:77-81,
  236-247), so the MachineSet reads Healthy on counters that may be stale, as
  P9 says to the letter. Whether a `MachinesReady` `Unknown` with
  `InternalError` should make such an owner Unknown is left to that review.
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: it stays Healthy. The state lasts while the controller cannot read
  its own cache, and the details show the condition with its message.
- Decided while implementing the third pull request: the cases on the
  fixtures, `src/common/status/fixtures.test.ts`, read each set with the YAML
  reader of the scripts and build the context of each object from the same
  set as a view builds it, with `test/status-views.ts`, which the test of S7
  shares: the Machines of an object by their owner references, as "What it
  takes and returns" names them; its Cluster by its `spec.clusterName` or its
  label, else by the Cluster that owns it, else through the object that names
  it in a reference, so that an object written by a user, with neither, has
  its Cluster; the parts and the MachinePools of a Cluster by their own
  results, its class when it has a topology and no gates of its own, the
  bindings of a ClusterResourceSet with their Clusters, the MachineHealthChecks
  of the set, and, for a kind of the development provider, its role from a
  table of the test keyed by the kind, which on these sets gives each kind the
  role that the reference that names it gives, the contract `v1beta2`, the
  highest label of its definitions, and the label `infrastructure-docker` of
  its provider (test/infrastructure/docker/config/crd/kustomization.yaml:5-6;
  test/infrastructure/docker/config/default/kustomization.yaml:8). "Past the
  threshold" is 30 minutes and one second after the capture, which the first
  cases show is past every threshold of every set. The guard of a row read
  after the first provisioning of its Cluster also asserts that its control
  plane is initialized and its probe `True`, since the tone of an object of a
  Cluster (D2) and the mark of P25 follow them: a capture in which they
  differ fails on the fixture. Two rows about a Cluster itself leave out one
  or both, harmlessly, since a Cluster carries no mark of P25 and a deleting
  one holds Deleting alone: the Cluster of `deleting` asserts neither, and
  that of `without-topology` asserts its control plane initialized but not
  its probe; the MachineDeployment of `deleting`, which follows its workload
  cluster, asserts both.
  The table of the results expects the health with its issues, the tone with
  the instant at which it changes, and the activities with their starts,
  computed from the times of the set.
- Corrected while implementing the third pull request, where a set does not
  bear its row out: the sets are the project at the pinned release, or, for
  `machine-pool-without-machines`, written by hand from what SPEC-0001 says of
  it, and each row now says what its set holds.
  - `provisioning`: the Cluster and its KubeadmControlPlane do not scale up,
    and the Provisioning of the KubeadmControlPlane dates from the creation of
    its Machine, as D3 and the Provisioning of an owner say, not from its own.
  - `healthy`: the DevMachineTemplates hold the `status.capacity` that the
    development provider writes into every template, no status of health
    (P16); a MachineSet, which has no summary, has every replica available.
  - `machine-without-node`: the MachineSet of the Machine with no Node is
    beside the topology, owned by the Cluster and by no MachineDeployment. The
    Cluster counts only its MachineDeployments and MachinePools in
    `WorkersAvailable`
    (core/reconcilers/cluster/cluster_controller_status.go:660-714), and its
    worker Machines in `WorkerMachinesReady` (:68, :84, :731-741), which it has
    not computed again since that Machine came: it reconciles on a change of
    its control plane Machines, MachineDeployments and MachinePools, not of a
    MachineSet or a worker Machine (the README of the set). So it reports
    `Available`, `WorkersAvailable` and `WorkerMachinesReady` `True`: the
    MachineDeployment leaves the row, and the Cluster reads Healthy and Idle.
  - `rolling-out` and `scaling-up`: the Machine that starts has a Node, not
    ready yet, so it is Provisioning only while it is younger than its
    threshold (D3); past it, the MachineDeployment of `scaling-up` reads Idle
    in the tone of its health, not of a warning. `rolling-out` scales down
    too, and so does its Cluster. In `scaling-up` the KubeadmControlPlane
    scales up as well, with a control plane Machine that has no Node yet: its
    Cluster is Provisioning through it, the oldest part that provisions, and
    past the thresholds in the tone of a warning, where the row said "as its
    MachineDeployment".
  - `scaling-up-held`: the MachineDeployment scaling up and its MachineSet
    have their one Machine available, so neither is Provisioning (D3); only
    the `ScalingUp` of the MachineSet says ` is blocked because`, and each
    owner shows its own condition, with its message.
  - `scaling-down`: `MachinesReady` is `False` for the Machine that the
    MachineDeployment deletes, so the set shows Degraded alone; a Healthy
    MachineDeployment scaling down is left to the unit tests.
  - `paused`: the ClusterClass and the ClusterResourceSet follow their own
    annotation alone (P19) and report `Paused` `False`, in a row of their own;
    no activity holds but Paused, so its Blocked activities have nothing to
    show in the set.
  - `deleting`: the Cluster is at the stage `WaitingForWorkersDeletion`, with
    no hook in `TopologyReconciled`, and its `ScalingDown` `True` is not shown,
    since a deleting object holds Deleting alone, as decided while
    implementing where D3 says it of Provisioning and Replacing alone (above).
  - `upgrading`: the Cluster also reads Scaling down and Provisioning through
    its KubeadmControlPlane, whose new Machine has no Node yet; its health is
    Degraded from `ControlPlaneMachinesReady`.
  - `machine-pools`: the Machines of the pool have their Nodes, since the
    capture waits for one on each (e2e/scripts/states.mts:815), so the pool is
    Provisioning only while its Machine is younger than its threshold, and past
    it in the tone of its health; its Cluster counts the Unhealthy pool among
    its issues, and is Provisioning through its parts while their Machines are
    young.
  - `machine-pool-without-machines`: the set, which the development provider
    cannot show since it keeps Machines for its pools (its README), gives the
    MachinePool `status.nodeRefs` with its Node and counters equal to its
    replicas, as the project writes them once its Node exists (SPEC-0001,
    R2.66 to R2.69), so it is neither Provisioning nor scaling; at 0 replicas,
    its `status.nodeRefs` stays.
  - `remediation`: the Machine whose remediation waits has `OwnerRemediated`
    `False` `RemediationDeferred`, and the remediated one `MachineDeleting`;
    `WaitingForRemediation` is only in a deprecated `v1beta1` condition. The
    waiting Machine, not available 73 seconds after its creation, is
    Provisioning too (D3), and its owners through it, and they are Replacing
    since the deletion of the remediated Machine.
  - `no-status`: every input is given from the set, so the only notes are the
    MachinePool of unknown health of the Cluster (H1), the note of P12 and the
    provider of the IPAddressClaim, since its pool belongs to a group that no
    provider of the tier serves; no set holds an ExtensionConfig (below).
- States that the corrections above dropped, found while applying the reviews
  of the third pull request, each a capture still missing or one that the
  views do not need:
  - A MachinePool without Machines that is Provisioning, its
    `status.nodeRefs` still empty (P17): not needed by the views. Only the set
    written by hand has a MachinePool without Machines, and its Provisioning
    has no start (P34), so it shows as the Upgrading of the KubeadmControlPlane
    of `upgrading` shows, an activity with no duration; the unit tests read
    P17.
  - A MachinePool that scales, read from its counters (P20): not needed by
    the views. Every pool of the sets of SPEC-0002 has its counters equal, and
    the case at 0 replicas changes one field to show the scale, which has no
    start either and shows as above. The set `topology-states` of SPEC-0012,
    P15, written by hand, has a pool that scales down.
  - A paused object whose other activities are Blocked (P33): a capture still
    missing. The Cluster of `paused` was paused with nothing in flight, so
    Paused is all it does; a Cluster paused during a rollout shows its other
    activities Blocked with no feature of the project turned on, and no row
    shows an activity that a pause blocks, which the views say (SPEC-0004):
    what is Blocked in the rows is the Remediating of `control-plane-single`,
    for a remediation that cannot be started (P21), and the Upgrading of
    `topology-hook-blocked` and of `topology-deferred`, for a hook and for an
    annotation of the user (P18). The scripts can capture it as they capture
    `paused`, from the Cluster of `rolling-out`.
  - A Healthy MachineDeployment that scales down: not needed by the views, and
    not a state that the sets can hold: the Machine that it deletes turns
    `Ready` `False` within a second of its deletion, as `scaling-down` shows,
    and the `MachinesReady` of its owners with it, so it reads Degraded. A
    Healthy health keeps its own tone whatever the object does (D2), as other
    rows show, and the unit tests read the rule.
  - The other corrections drop no state that the views show apart from the
    rows they have: a Cluster and its control plane that scale up during the
    first provisioning (`scaling-up` scales after it), a MachineDeployment
    Provisioning through a Machine with no Node (the MachineSet of
    `machine-without-node` shows it), Provisioning next to a scale on hold,
    and `WaitingForRemediation`, which this release writes only in a
    deprecated `v1beta1` condition.
- Captures still missing, found while implementing the third pull request: no
  set holds an ExtensionConfig, which is cluster-scoped
  (core/config/crd/bases/runtime.cluster.x-k8s.io_extensionconfigs.yaml:19),
  while the fixture sets hold only kinds with a namespace
  (e2e/scripts/fixtures.mts:28-30), and which its webhook refuses while the
  feature RuntimeSDK is off, as it was on the real project of the tier until
  the sixth pull request of SPEC-0015 (P16), on 2026-12-28
  (core/webhooks/admission/extensionconfig.go:81-88): turning the feature on
  would not be enough. Nor does a set hold a lifecycle hook that holds a Cluster
  (P18), which needs that feature and a runtime extension: the stage
  `WaitingForBeforeDeleteHook` of the deletion of a Cluster with a topology
  (core/reconcilers/cluster/cluster_controller.go:345-353), the hook
  `BeforeClusterCreate`, which holds its creation with `TopologyReconciled`
  `False` `ClusterCreating`
  (core/reconcilers/topology/cluster/status.go:180-197), and those of an
  upgrade. The unit tests read them; the views that show them, those of
  ExtensionConfigs (SPEC-0015) and the Blocked of a Cluster, need such captures,
  which no row claims. In the place of a capture, SPEC-0015 (P15) gives the
  ExtensionConfigs as static objects to the cluster of the definitions, which
  runs no webhook, since its fourth pull request, in a file beside the sets. A Cluster paused during a
  rollout is missing too (above).
- A question for the review of the milestone, found while implementing the
  third pull request, with no change to the model: D3 reads a Machine that is
  not `Available` and younger than its threshold as Provisioning, whatever its
  phase. The Machine of `remediation` whose remediation waits had been
  available, and lost it when it was marked for remediation, 68 seconds after
  its creation: at the capture, five seconds later, it reads Provisioning next
  to Remediating, and its owners through it, until its threshold ends.
  Whether a Machine that has been `Available` once is still Provisioning is
  left to that review.
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: it is, until its threshold ends. The object keeps no history that
  says that it was available, and the threshold ends 600 seconds after its
  creation, or with the first 30 minutes of its Cluster.
- Decided while applying the reviews of the third pull request: the cases
  assert the issues of every row, whatever the word of its health, since the
  details list them for an Unhealthy object too (above), and the rows say
  them. Rows and cases are added for the objects whose rules no row showed:
  the DevMachine of the control plane Machine, the ClusterResourceSet and the
  MachineHealthChecks of `provisioning`; the Machines of `rolling-out` that
  are not up to date, and their MachineSet; the Clusters of
  `scaling-up-held`, `scaling-down` and `remediation`; the Machine that
  `scaling-down` deletes; the MachineDeployment of `deleting`; the
  KubeadmControlPlane of `upgrading`; and the remediated Machine and the
  MachineHealthCheck of the workers of `remediation`. The guard of the
  thresholds asserts that every MachineHealthCheck of the sets leaves a
  Machine its 600 seconds, as the expectations assume. Two readings that the
  new rows show are as the spec says, and the rows say why. The
  KubeadmControlPlane of `upgrading` is Upgrading with no start, in the tone
  of a warning from the capture: the project writes no time for the version
  of a control plane, and such an activity counts as past its threshold and
  gives no tone of progress by itself (P34, P2), while its other activities
  keep its health in the tone of progress. The Cluster of `remediation` takes
  for its tone the Replacing of its MachineDeployment, which is not one of its
  own activities: a Cluster takes the activities of its parts for its tone
  (D2), Replacing is an activity of an owner of Machines (H2), and the result
  names the MachineDeployment that holds it.
- Seen on 2026-11-25 in the trial by hand of S7 on the real tier (P32),
  Cluster API `v1.14.4` with its development provider, which its test of the
  real tier asserts only once its run in CI has passed (below): the webhook of
  Cluster refuses a Cluster with
  neither reference nor topology, on the field `spec` with the cause
  `Forbidden`, and nothing is written; one with no field in its `spec` is
  refused before, by the schema, whose `spec` has `minProperties: 1`. Case 2
  confirmed every row: `ControlPlaneAvailable` `Unknown` `InternalError`,
  `InfrastructureReady` `True` with the time of the `Ready` of its DevCluster
  (+4s), `RemoteConnectionProbe` `True` at +36s through the Secret of its
  kubeconfig, which the Cluster owns, not as its controller (+7s),
  `ControlPlaneInitialized` `True` at +38s, a second after its Machine got its
  Node, with `status.initialization.controlPlaneInitialized` unset,
  `WorkersAvailable` `True` `NoWorkers`, and `Available` `False` until the
  probe, then `Unknown` `AvailableUnknown`; its first seconds have no status.
  Case 3 confirmed `InfrastructureReady` `Unknown` `InternalError`, the probe
  `False` `ProbeFailed` and `Available` `False`, and corrected three rows:
  `ControlPlaneAvailable` mirrors the reason and the message of the
  `Available` of its KubeadmControlPlane but keeps the time of the first
  `False` that the Cluster wrote (+2s), before the KubeadmControlPlane had an
  `Available` (+4s): a mirror takes the time of its source when it is first
  written from a source that has the condition and when its status changes,
  and otherwise keeps its last transition, while one first written from a
  source that has none yet, as here, takes the time of that write
  (util/conditions/mirror.go:76-77; util/conditions/setter.go:62-64,
  101-110), which makes R2.26 precise (SPEC-0001, "Notes and deviations");
  after five failed connections, each counted as a failed probe, the message
  of the probe says that it failed
  (controllers/clustercache/cluster_accessor.go:259-269;
  core/reconcilers/cluster/cluster_controller_status.go:311-339); and the
  KubeadmControlPlane, with no endpoint, writes `ScalingUp` `True` from +4s
  for good and creates no Machine
  (controlplane/kubeadm/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:438-456),
  and its Cluster with it from +5s, so the model reads Scaling up next to
  Provisioning. The table of S7 says each. The trial saw too, with no change
  to the model: case 2 keeps `ControlPlaneMachinesUpToDate` `Unknown` for
  good, since a Machine outside a MachineDeployment and a
  KubeadmControlPlane never has `UpToDate`
  (core/reconcilers/machine/machine_controller_status.go:658-679), which is
  no issue; a Cluster with no control plane object stops following its
  control plane Machines once it is initialized, so its
  `ControlPlaneMachinesReady` and its counters can be minutes old
  (core/reconcilers/cluster/cluster_controller.go:724-748); and
  its deprecated `v1beta1` conditions, which the model does not read, call
  case 2 ready.
- Decided while implementing the third pull request: S7 is a test of the real
  tier written with Vitest, `test/real-project/s7.tests.ts`, which
  `pnpm test:real-project` runs with `vitest.real-project.config.ts`, and only
  the job of the real project of `test-environment.yaml`, before it takes the
  environment down. It opens the cluster with `openRealProject` of the
  scripts, which sets the private umask of the scripts, checks the local
  Docker, takes the lock of the state folder, runs the checks that a capture
  runs before it makes workload clusters, the tools and the limits of inotify
  among them, refuses a real project without the providers of the pins, and
  checks the target before every request, as every command does; outside CI it
  skips when the real project cannot be reached, and in CI it fails. Its
  namespace is `freelens-capi-s7`, and its workload clusters are named as
  those of the scripts, `freelens-capi-s7-*`, so that `down` deletes their
  containers as it deletes those of the captures. It reads the namespace every
  five seconds until case 2 has settled and 240 seconds have passed since the
  creation of the Clusters, which spans the reconciles of the
  KubeadmControlPlane that the trial saw at +100s and +183s and the fifth
  failed connection to the workload cluster of case 3 at +153s, and 600
  seconds after the creation at most, ten times what case 2 took to settle in
  the trial. A reading that fails is taken again until then, as the waits of
  the scripts take theirs, and a refusal of the checks of the target ends the
  test at once; it reads the kubeconfig Secrets by their metadata alone. Its
  expectations are in `test/real-project/s7-expectations.ts`, whose unit tests
  rebuild the readings of the trial and of the first run in CI, follow the
  code where neither could see, contradict each row, and drive the watch with
  a clock of their own. The mirror of case 3 is compared with its source at
  the end of the watch, since the Cluster follows a change of its
  KubeadmControlPlane on its next reconcile. The job of the real project has
  75 minutes, the hour it had and the quarter of an hour of the step of the
  tests of the real tier, which has that limit of its own: the test reads for
  ten minutes at most and deletes its namespace in the rest, and a step cut by
  its limit leaves its workload clusters to the step that takes the
  environment down. The workflow runs on a pull request that changes the code
  that the test loads, `src/common/status/` and `src/common/parsers/` without
  their unit tests, or the tests of the real tier, as the kit asks of the
  suites of the real project (kit, `docs/testing.md`, "What runs when"); its
  paths start both of its jobs, the fixtures too, and the pull request of
  SPEC-0004 that adds its sessions to the job of the real project widens them
  to what those load.
- Seen on 2026-11-26 in the first run of the test of S7 in CI, in the job of
  the real project dispatched on the branch of the third pull request: cases
  1 and 3 passed, and case 2 failed at +6.361s, where its Cluster had a
  generation that its status had not observed yet, which the model marks as
  an older generation, as it should, and the expectation wanted no mark. The
  Cluster writes into its spec the endpoint of its DevCluster, and the status
  of that reconcile observes the generation that it read
  (core/reconcilers/cluster/cluster_controller_phases.go:217-220;
  util/patch/patch.go:150-155): the expectation now derives the mark from
  each reading, in case 3 too. The same question, whether the code of the
  release writes a field from the first status or only later, asked of every
  expectation found two more. The Cluster of case 3 writes `ScalingUp`
  `False` from its first full status while its KubeadmControlPlane reports
  none, which leaves that part unread, so the model reads Unknown next to
  Provisioning until the KubeadmControlPlane has a full status
  (core/reconcilers/cluster/cluster_controller_status.go:88, 976-983,
  997-1003); the trial could not see it, its first reading at +30s, and no
  reading of the run in CI found it, since its case 3 passed. And the
  controllers patch the conditions of an object before the rest of its status
  (util/patch/patch.go:171-189), so the
  `status.initialization.infrastructureProvisioned` of case 3 is asserted
  once written. The job took about 8 minutes in all, on a warm cache. The
  test asserts these facts only once its run in CI has passed: the run on the
  branch with these corrections is recorded in the pull request.
- Decided while implementing the third pull request: the mutations of the
  model that the cases on the fixtures do not catch are left to the unit tests
  of the model, which catch every one of them but the two equivalent ones
  (the second pull request). After the review of this one, 12 of them still
  change a reading of the sets: 9 on objects that have no row (the objects of
  the workers of `provisioning`, the DevMachinePools, the KubeadmControlPlane
  of `scaling-up`) and 3 on `changesAt` alone, which the rows assert on one
  Machine. A row for each object of the sets would make the table a copy of
  the sets; the rows keep to what the views show.
- Verified on 2026-11-26: the three pull requests of the spec, the parsers,
  the model and its cases on the fixtures with the trial S7, are merged, and
  every job of CI ran green on `main` after them, that of the real project
  included, where S7 ran its three cases on the real project and passed. The
  spec has no manual check.
- Amended by SPEC-0028, P9, for P1: a control plane of a provider that has none
  of `RollingOut`, `ScalingUp` and `ScalingDown`, and its Cluster, keep the
  activity Unknown, and the model gives each, with that Unknown, a note,
  `activities-not-written`, with the three types and, for the Cluster, the kind
  and the name of its control plane; one that is deleting holds Deleting alone,
  with no note; no result changes but the notes.
- Amended by SPEC-0006. Decided by the maintainer: the overview reads the
  Deployments that carry the label of a provider, and of them the label and
  their availability alone, to say whether the controller of a provider
  installed by `clusterctl` runs (2026-11-29), and every view reads them through
  the same read (2026-11-30). P24 says: "Where the Cluster API Operator
  installed the provider, the view reads it from the `Ready` of the operator's
  object of that provider", and "With no such object the availability is
  Unknown", since "A2 and A12 give the views no other way to the controllers".
  It now says, its first sentence as decided and the rest as SPEC-0006 proposes
  it in P10 and P20: every view gives `controllers` from the read of the
  providers, which reads the Deployments that carry the label
  `cluster.x-k8s.io/provider`. It gives the availability of a provider first
  from its Deployments, whoever installed it (SPEC-0006, P10, the Deployment
  winning over the operator). A Deployment is available while it writes
  `Available` `True` and at least one available replica in its status; not
  available while it writes `Available` `False`, or `True` with no available
  replica, as one scaled to none does; not known otherwise (SPEC-0006, P10,
  decided under the delegation for M1 on 2026-11-30). A provider is available
  while every one of its Deployments is, since the latest of their transitions;
  not available while one is not, since the earliest transition of those that
  are `False`, with no time where none is; unknown otherwise. For a provider
  whose Deployments the view does not hold, it gives it from the `Ready` of the
  operator's object, as before, which copies the `Available` of the Deployment
  alone, so that there a controller scaled to none reads available. With
  neither, for what a read did not cover, and from a read that was refused or
  that failed, the availability is unknown: the result notes it, and marks
  nothing, as before. From a read that the host does not follow the availability
  is given as it was read, and the views say that it was read once (SPEC-0006,
  P20). The input `controllers` and the mark gain the reason of a controller
  that is not available, as decided under the delegation for M1 on 2026-12-01
  (SPEC-0006, P10, "Notes and deviations"). P24 says that `controllers` gives
  "whether its controller is available, with the time of the last change", and
  its notes that it "maps the manifest label of a provider to its availability,
  `true`, `false` or `unknown`, with the time of its last change"; it now gives,
  beside those, the reason of a controller that is not available: the reason
  that the cluster wrote with the `Available` `False` of a Deployment, or with
  the `Ready` `False` of an object of the operator, or "no replica runs" for a
  Deployment that writes `Available` `True` with no available replica
  (`ControllerAvailability` of `src/common/status/types.ts:459-464` gains
  `reason`). The row Controller not available of the table of the marks gives as
  its evidence "the availability of the controller of its provider, from
  `controllers` (P24)"; the mark now carries that reason beside its provider and
  its time (`FreshnessMark` of `src/common/status/freshness.ts:50`, built at
  :192), and the views show it after the provider in the tooltip of the mark and
  in the cause of the details (SPEC-0006, P20). The model, the table of the
  kinds and their providers, the time of the mark and every other rule do not
  change, and no rule of status is added: the reason is evidence of the mark, as
  its provider is. With it change: the row of P24 in the table of these notes,
  "A mark when the controller of a kind is not available (H1)", which gains the
  Deployments and the reason; and the note "Decided while implementing" on
  `controllers`, which gains the reason.
- Amended by SPEC-0009, P14: the table "The fixtures of SPEC-0002 give these
  results" gains the rows of `rollout-states`, its Cluster, its three
  MachineDeployments, their MachineSets and their Machines, with
  `src/common/status/fixtures.test.ts`; no rule changes, and the rows read the
  rules as they are (SPEC-0009, "Changes to the approved specs").
- Amended by SPEC-0012, P15: the same table gains the rows of the six sets of a
  managed topology, written by hand, with their cases in the same file; no rule
  changes, and the rows read the rules as they are (SPEC-0012, "Changes to the
  approved specs"). They are the first rows of a ClusterClass that is Unhealthy
  or Degraded or has an older generation (P8), of an Upgrading that is Blocked
  (P18), and of a Cluster whose class the view reads in another namespace: with
  availability gates of its own it has one result with that class and without
  it, which a case holds. The class of `topology-failed` names a template that
  is not there (R2.35), so its older generation lasts until someone acts: the
  class stays Healthy with the mark, and its Cluster carries the failure in its
  own health, as P8 says of the two.
- Amended on 2026-12-23 (SPEC-0002, "Notes and deviations", which keeps the
  decision of the maintainer apart from what was decided while implementing it):
  the job of the real project, which runs S7, runs at night on `main` and when it
  is started by hand, and no longer on a pull request that changes the code that
  the test loads: those paths start the job of the fixtures alone. A change to
  the status model that S7 proves has that workflow started by hand on its branch
  (TESTING.md, "The long suite"). The test does not change.
- Decided by the maintainer on 2026-12-25, amending "Scope" above, which left
  what `v1.15` changes to the drift watch at the start of a milestone: it enters
  inside M2. The test environment and the extension move to the latest `v1.15.x`
  after the last pull request of SPEC-0012 and before the first code of
  SPEC-0013 ([ROADMAP.md](../development/ROADMAP.md), "Changes of scope"). No
  rule of the model changes with this note: what that release asks of one, its
  reasons and its messages included, comes with the pull request that brings it.
- Amended on 2026-12-26, so that the model says nothing false on a management
  cluster at `v1.15` where one rule is true on both releases. The pinned release
  does not change, and no rule asks which release it reads. The sources of
  `v1.15.1`, commit `b56eefa`, are cited as `cluster-api-v1.15.1:`. Decided while
  implementing, under the delegation for M2, for the review of the milestone:
  - P4 names the MachinePool for `MachinesUpToDate`, which weighed Issue there,
    as a condition that P4 did not name, whenever a Machine of the pool was
    deleting. It gives the weight alone, and no note that the Machines differ
    from the spec. The health of a pool does not change (P10).
  - The closed sets hold `WaitingForRolloutDecision`, `RolloutBlocked` and
    `InPlaceUpdateBlocked`, which read Unknown; P1 names those sets, where it
    named what the release defines. The first is progress, with the threshold of
    Rolling out; the other two are stops that the project names, so Blocked
    (D4, P18). The `RollingOut` of a Cluster never carries them, since its
    aggregate writes a reason of its own
    (cluster-api-v1.15.1:core/reconcilers/cluster/cluster_controller_status.go:930-947):
    a Cluster is Blocked through its parts, as before.
  - `RolloutBlocked` under `spec.paused` reads Rollout paused, Blocked: the
    name says the stop of the user, and the state the one that a resume does not
    lift. A rollout that `spec.paused` alone holds stays Progressing. `v1.15.1`
    leaves the pair only from an earlier reconcile, since a paused rollout asks
    no extension
    (cluster-api-v1.15.1:core/reconcilers/machinedeployment/machinedeployment_controller.go:353-359).
  - A reason that names a stop is read on any kind that writes the condition, as
    `InPlaceUpdateFailed` was: a control plane of a provider that writes
    `RolloutBlocked` reads Blocked too, and its other reasons stay an open set
    (P1).
  - `InternalError` keeps the state Unknown (P1), also for the `RollingOut` of a
    MachineDeployment and of a KubeadmControlPlane, where `v1.15` writes it and
    `v1.14.4` does not
    (cluster-api-v1.15.1:core/reconcilers/machinedeployment/machinedeployment_status.go:238-240;
    cluster-api-v1.15.1:controlplane/kubeadm/reconcilers/kubeadmcontrolplane/status.go:314-315),
    while a Cluster can carry it on both releases
    (core/reconcilers/cluster/cluster_controller_status.go:894-903, 948-957):
    it says that the controller failed to tell, and not that the rollout stopped.
    The same holds for `Updating` on a Machine, where `v1.15` writes it for an
    error that `v1.14.4` calls `InPlaceUpdateFailed`, a failure of the call of
    the hook among them
    (cluster-api-v1.15.1:core/reconcilers/machine/machine_controller_inplace_update.go:98-101,
    187-226; core/reconcilers/machine/machine_controller_inplace_update.go:88-91,
    102-106): the update reads Blocked at `v1.14.4` and Unknown at `v1.15`.
  - Not done: P17 for an infrastructure machine pool, provisioned when either
    field is true. For the pair `status.initialization.provisioned` `false` with
    `status.ready` `true`, the controller of `v1.14.4` reads `status.ready`
    alone, so the pool is provisioned
    (core/reconcilers/machinepool/machinepool_controller_phases.go:284-289;
    controllers/external/util.go:270-278), and `v1.15.1` reads `status.ready`
    only when the first field is not set, so it is not
    (cluster-api-v1.15.1:internal/contract/infrastructure_machinepool.go:46-57,
    75-92). No rule is right on both, and nothing in the object tells the
    release: the rule stays the one of the pinned release, and changes with the
    pin. No provider is known that writes the pair.
- Amended by SPEC-0010, P12: the same table gains the rows of
  `machine-pool-states`, written by hand, its eight MachinePools, their
  infrastructure pools and their Cluster, with their cases in the same file; no
  rule changes, and the rows read the rules as they are (SPEC-0010, "Changes to
  the approved specs"). They are the first rows of a MachinePool that scales up,
  that is paused, deleting or provisioning, or whose replicas are set outside
  Cluster API, which the entry above on what the sets do not hold left out as
  not needed by the views of M1.
- Decided while implementing the move to Cluster API `v1.15.1` on 2026-12-26,
  under the delegation for M2, amending P17 for an infrastructure machine pool,
  which it takes as provisioned when either of its two fields is true: the model
  reads the fields as the contract of `v1.15.1` does. At `v1beta2`, and when no
  contract is known, `status.initialization.provisioned` decides when it is set,
  `false` included, and `status.ready` only when it is not; at `v1beta1`
  `status.ready` decides alone
  (cluster-api-v1.15.1:internal/contract/infrastructure_machinepool.go:46-57,
  80-92). The first of them that is met with a value of the wrong type, or under
  a parent of the wrong type, is noted as unreadable, as that code fails on it.
  - At `v1beta2` the answer of the model changes for one pair of values,
    `status.initialization.provisioned` `false` with `status.ready` `true`: the
    controller of `v1.14.4`, which reads `status.ready` alone
    (controllers/external/util.go:271-278), takes that pool as provisioned, and
    the one of `v1.15.1` does not. The two controllers also differ on
    `status.initialization.provisioned` `true` with `status.ready` `false` or not
    set, which only `v1.15.1` takes as provisioned; there P17 already answered as
    `v1.15.1` does. At `v1beta1` a pool with
    `status.initialization.provisioned` `true` alone is no longer provisioned,
    as neither release takes it.
  - Why `v1.15.1` is followed: no rule answers as both releases do for those
    pairs, it is the release that the extension follows, and its contract says
    which of the two fields decides. No provider is known to write the pair whose
    answer changes; the sources of the providers were not searched for one.
  - The rule is in one place, `src/common/status/contract.ts`, which the model
    reads for Provisioning and the details of a node of the tree for the fact
    "Ready by its contract" (SPEC-0005, P17). That fact names the field that
    answered, and both fields of a pool only at `v1beta2`, when neither is set.
  - The unit cases hold the pool as each release writes it: `status.ready` `true`
    alone from the development provider of `v1.14.4`, and
    `status.initialization.provisioned` `true` alone from that of `v1.15.1`.
  - The rows of `machine-pools`, of `machine-pool-without-machines` and of
    `machine-pool-states` in the table "The fixtures of SPEC-0002 give these
    results" do not change with the sets at `v1.15.1`. That release adds the
    condition `MachinesUpToDate` to a MachinePool whose provider keeps Machines,
    `True` in the sets.
- Amended on 2026-12-26 by SPEC-0015, with its first pull request, whose rules
  hold at `v1.14.4` and at `v1.15.1` alike:
  - P19 and the note on a claim that names no Cluster: the Cluster of an
    IPAddressClaim is its field, else its label (SPEC-0015, P5), where the model
    read the field alone. A claim by label takes the pause of its Cluster, the
    floor of its thresholds and its first provisioning, and a claim takes none
    of them from a Cluster that it does not name.
  - P1, P2, D3, P18 and P34, with the table of "Activity": an IPAddressClaim
    with no address is Provisioning from its creation, Blocked for three reasons
    (SPEC-0015, P6). The claim of `no-status` read the activity Unknown, and
    reads Provisioning. A `Ready` `False` with `InternalError`, or with any
    other reason than the three, leaves it Progressing. P13 and the health of a
    claim do not change.
  - "Freshness", "The closed sets" and the paragraph on an ExtensionConfig under
    P8: one more mark, CA not injected (SPEC-0015, P12). That paragraph said
    that nothing marks a `Discovered` that is not written, and counted among the
    causes the start of the controllers, which does write the status of every
    ExtensionConfig (SPEC-0015, fact 10).
  - The table "The fixtures of SPEC-0002 give these results" gains the rows of
    `ip-addresses`, with their cases in `src/common/status/fixtures.test.ts`.
- Amended on 2026-12-26 by SPEC-0016, with its second pull request, for P27: the
  message of a condition of the seven kinds of the Cluster API Operator is given
  by the model with each address cut to its scheme, its host and its port, or to
  its scheme alone, by `shownMessage` of `src/common/status/shown-message.ts`
  (SPEC-0014, P12). The cut is made where the model reads the condition, before
  the parser, so that `conditionsOf` and `statusOf` hold nothing of the message
  as written. No other rule changes, and the messages of every other kind are as
  the project wrote them until the pull requests of SPEC-0014 and of SPEC-0015
  add their rows.
- Amended by SPEC-0013, P5 and P14: P11 gains four outputs of a
  MachineHealthCheck, with a third entry point, `healthCheckOf`, and its cases;
  the health and the mark of P11 do not change, nor does what `statusOf` returns,
  but for the note of a target whose conditions cannot be read. The table "The
  fixtures of SPEC-0002 give these results" gains the rows of
  `health-check-states`, written by hand, each with its case in
  `src/common/status/fixtures.test.ts`, at the capture and past the thresholds,
  the checks with the four outputs of each (SPEC-0013, "Changes to the approved
  specs" and "Notes and deviations").
- Amended by SPEC-0014, P6: P12 gives the resources of a binding five states,
  each with its time, in place of three without; "What it takes and returns"
  gains, for each binding, whether the ClusterResourceSet reaches its Cluster
  now, and a resource missing or not applied where it does not is no issue; and
  the note `deprecated-reason` gives the reason and the time of a deprecated
  condition that is `False`, with no change of a health or of a tone. Without
  the new input every health is the one that it was. The table "The fixtures of
  SPEC-0002 give these results" gains the rows of `bootstrap-content`, written
  by hand, and that note on the ClusterResourceSet of `provisioning`, with
  `src/common/status/fixtures.test.ts`, which also reads the DevCluster, the
  DevMachines and the DevMachinePool of the set. Three more captured objects
  gain the note, with no other change: the KubeadmConfig of the worker of
  `provisioning`, `WaitingForControlPlaneAvailable`, and the ClusterResourceSets
  of `kamaji-not-ready` and `kamaji-sleeping`, `RemoteClusterClientFailed`. What
  P6 left open is in SPEC-0014, "Notes and deviations".
- Amended by SPEC-0014, in its second pull request, for "Architecture":
  `index.ts` exports one function more, `appliedToClustersOf` of `add-ons.ts`,
  which gives the states of the resources of a ClusterResourceSet, Cluster by
  Cluster, those that P12 puts in its health. A set that is deleting has no
  health, and so carries none of them, while the list of the sets still counts
  its Clusters. The rule of P12 calls the same function, and no health, note or
  tone changes (SPEC-0014, "Notes and deviations").
- Amended by SPEC-0015, with its fourth pull request, as its "Changes to the
  approved specs" says, for P27: the message of a condition of an
  ExtensionConfig of `runtime.cluster.x-k8s.io` is given by the model with each
  address cut, as that of a kind of the Cluster API Operator is, by the third
  row of SPEC-0014, P12. No health, activity, note or tone changes. The
  ExtensionConfigs that were still missing among the captures are static objects
  of the fixtures, in no set (SPEC-0015, P15), and the table "The fixtures of
  SPEC-0002 give these results" stays that of the sets: it gains the two
  ClusterClasses of `ip-addresses`, both Healthy.
- Amended by SPEC-0014, in its fourth pull request, as its "Changes to the
  approved specs" says, for P27: the model gives the message of a condition of
  every object cut by the first two rows of SPEC-0014, P12. A line that holds
  "Failed to prepare spec.files:" ends at that colon, with "(the rest is not
  shown: it can quote a file)", and the lines that belong to the same error go;
  the message of a deprecated condition whose reason is
  `DataSecretGenerationFailed` is "(not shown: it can quote a file)".
  `shownMessage` makes the cut where the model reads the condition, before the
  parser, so the headline, the children of the message and the issues hold
  nothing of the rest, and the messages with neither are as the project wrote
  them. With it `index.ts` exports `deprecatedConditionsOf`, which gives the
  deprecated conditions of an object with their messages cut, for the views that
  show them. No health, activity, note or tone changes.
- Amended by SPEC-0014 on 2026-12-28, in a pull request of its own, for P27: by
  the fifth row of SPEC-0014, P12, the message of a condition of every object is
  given with "(not shown: it can hold a file, a password or a token)" in the place
  of a refused value of the files, of the users, of the bootstrap tokens or of the
  discovery of a kubeadm configuration, as the `TopologyReconciled` of a Cluster
  can repeat it. The path of the field and why it was refused stay as the project
  wrote them. No health, activity, note or tone changes.
- Corrected on 2026-12-28, for P21 and the row of a Machine in "The rule of each
  kind", which said that `OwnerRemediated` and `ExternallyRemediated` are present
  only while a remediation is pending. A check that asks for an external
  remediation writes `ExternallyRemediated`, and leaves it there when the Machine
  passes again
  (cluster-api-v1.15.1:core/reconcilers/machinehealthcheck/machinehealthcheck_controller.go:429-470),
  and so does every other controller of the project: a Machine that was healthy
  again read Degraded and Remediating for good, unless the external controller
  removed the condition. A MachineSet and a KubeadmControlPlane remove
  `OwnerRemediated` when they next reconcile, and nothing does on a Machine of
  another owner. A MachineHealthCheck reads the two conditions as before, since it
  reads them for its unhealthy targets alone (SPEC-0013, P5). The list of the
  conditions still weighs a condition that is left as an Issue, by its polarity.
- Corrected on 2026-12-28, for P8: a ClusterClass whose status holds no
  `status.observedGeneration` had no mark, so one that names a template that does
  not exist, from its creation, read Healthy and Idle with nothing to look at,
  while no Cluster of it can be reconciled. The mark says "generation 1, observed
  0", and a paused class says by its mark Paused that its Clusters are held. The
  0 is that of the project, whose field is a number that is left out when it is 0.
  No other kind reads an absent generation so, a MachineHealthCheck included
  (SPEC-0013, "Notes and deviations").
- Corrected on 2026-12-28, for P18: the Blocked of a creation that a
  `BeforeClusterCreate` hook holds asked for `ControlPlaneInitialized` `False`,
  which the project never writes in that state, so such a Cluster read Unhealthy
  with an activity that could not be read, and no word on the hook. The unit test
  passed on an object that no controller writes, and now reads one with the
  conditions and with no references, as the project writes it.
- Corrected on 2026-12-28, for P4: the note of a MachineSet and of a Machine had
  the words of that of a MachineDeployment under `OnDelete`, "Its Machines differ
  from its spec while nothing rolls them out.", also during an ordinary rollout
  and an update in place, and on a Machine, which has no Machines. It is a note of
  its own, `not-up-to-date`, with the type of the condition: "Its Machines are not
  up to date: MachinesUpToDate says why." and "It is not up to date with its
  owner: UpToDate says why.". The second does not say that the Machine differs
  from the spec of its owner, which it matches already while it updates in place
  (cluster-api-v1.15.1:api/core/v1beta2/machine_types.go:181-183). When the note
  shows does not change.
- Amended by SPEC-0014 on 2026-12-28, for P27: by the sixth row of SPEC-0014,
  P12, the message of a condition of every object that says that a call to a
  runtime extension failed is given with each address cut, as that of an
  ExtensionConfig is. No health, activity, note or tone changes.
- Amended by SPEC-0024 on 2026-12-28, for P8: `index.ts` exports
  `acceptsClusters(clusterClass)`, which says whether the webhook of Cluster
  would check a new Cluster against the class, by the rule of SPEC-0024, F9. The
  answer is yes, or no with its cause. `not-ready`: the condition
  `VariablesReady` is missing or `False`, with its message when it has one; an
  `Unknown` one accepts, as in the project. `older-status`:
  `status.observedGeneration` is not `metadata.generation`, a missing one
  included; a class with no `metadata.generation` does not accept either, where
  the project would compare 0 with 0. When both hold the second is given, as the
  webhook looks at it first: the message can be of the class before its last
  change. No health, activity, note or tone changes, and the mark
  Older generation stays as P8 has it.
- Amended by SPEC-0019 on 2026-12-28, in its first pull request, for P19 and
  "What it takes and returns": the result of an object has one member more,
  `pause`, a `PauseWord` of `src/common/status/freshness.ts`. Its `asked` says
  what asks the pause of the controllers of the object, as P19 reads it: its
  Cluster, the object by its own annotation, both or none. Its `said` is the
  condition `Paused`: `paused`, `not-paused`, or `nothing` when there is none.
  Its `changed` says whether the spec changed since the controllers observed it:
  `yes` for a `metadata.generation` over the generation observed, or for none
  observed on a kind that Cluster API controls; `not-known` for none observed on
  another, and for a generation that cannot be read; and always `no` for a
  Cluster, whose generation the pause itself raises (SPEC-0019, F7). The
  generation observed is the one that the freshness of the object reads: for a
  kind of a provider with no `status.observedGeneration`, that of its summary
  condition. The `observedGeneration` of the condition `Paused` is not read for
  it: it goes on being refreshed while the object is paused (measured). No mark,
  health, activity, note or tone changes.
- Amended by SPEC-0021 on 2026-12-28, in its first pull request: `index.ts`
  exports three functions more, of `src/common/status/control-plane.ts`.
  `managesEtcd` says whether a KubeadmControlPlane manages its etcd, by the rule
  of SPEC-0011, P10, which moves here from the view. `memberRemovalOf` says what
  a control plane loses with one of its Machines, and `heldByControlPlane` why
  it holds the deletion of one that is going, both from the Cluster, its control
  plane and its control plane Machines, each of which can be not read
  (SPEC-0021, "What the control plane loses"). They are outputs beside the
  result of `statusOf`: no health, activity, note, mark or tone changes, and a
  deletion that its control plane holds stays Deleting, which D4 gives no stop.
  `index.ts` exports too the names of the hooks that hold a deletion.
- Amended by SPEC-0021 on 2026-12-30, in its second pull request, for the marks:
  `index.ts` exports `MACHINE_MARKS`, the keys of the three annotations, and
  `marksOf` of `src/common/status/machines.ts`, which says which of them a
  Machine has, by their presence and whatever their value, and whether a health
  check has acted on the forced one: `HealthCheckSucceeded` False with the reason
  `HasRemediateAnnotation` (SPEC-0021, F13, F15). It is one more output beside
  the result of `statusOf`: no health, activity, note, mark or tone changes.
- Corrected on 2026-12-31, for P15: an object of a provider that writes no
  `Ready` read Unknown for good, although its contract does not ask for that
  condition, so a Cluster that was Healthy stayed among those that need a look,
  with "Infrastructure cluster: Unknown". So did the Clusters in memory of the
  demo, whose DevCluster writes `Paused` and
  `status.initialization.provisioned` alone, while their `InfrastructureReady` was
  `True`. It rests now on the field of its contract, as the project reads it,
  while nothing else in its status says that it is not ready, and
  `HealthBasis` has a form more, `contract`, with the path of the field. An IPAM
  pool, a remediation request and an object whose role is not known read as
  before, and so does every object that writes its condition.
- Corrected on 2026-12-31, for P15, after a second reading: a control plane of a
  provider that writes no `Available`, and leaves out the counter of its contract
  for the available replicas, read Healthy with 1 of 3 replicas ready. The ready
  ones count too, since one that is not ready is not available. The project does
  not look at them there, and gives the `ControlPlaneAvailable` of the Cluster as
  `True`
  (cluster-api-v1.15.1:core/reconcilers/cluster/cluster_controller_status.go:468-475).
- Amended by SPEC-0021 on 2027-01-01: `index.ts` exports `notReadyForAnother` of
  `src/common/status/control-plane.ts`, the Machines of a KubeadmControlPlane that
  keep it from making a new one in the place of one that somebody deletes, by the
  conditions that `memberRemovalOf` reads (SPEC-0021, F12). It is one more output
  beside the result of `statusOf`: no health, activity, note, mark or tone changes.

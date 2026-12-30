# SPEC-0013: Health checks and drain rules, lists and details

- **Status:** Approved
- **Milestone:** `M2` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, and, for what the next minor
  changes, `v1.15.1`, commit `b56eefa`
- **Freelens:** 2.2.0, tag `v2.2.0`
- **Dependencies:** [SPEC-0001](SPEC-0001-reconnaissance.md),
  [SPEC-0003](SPEC-0003-status-model.md), [SPEC-0004](SPEC-0004-clusters.md),
  [SPEC-0005](SPEC-0005-cluster-tree.md), [SPEC-0006](SPEC-0006-overview.md),
  [SPEC-0008](SPEC-0008-machines.md),
  [SPEC-0009](SPEC-0009-machine-deployments-and-machine-sets.md) and
  [SPEC-0010](SPEC-0010-machine-pools.md) for the parameters of a page and the
  words of the walk, [SPEC-0012](SPEC-0012-cluster-classes.md) for the health
  check of a class; its code comes after the move of the test environment and of
  the extension to the latest `v1.15.x` of Cluster API, at which this spec is
  read again against that release ([ROADMAP.md](../development/ROADMAP.md),
  "Changes of scope", 2026-12-25)
- **Approval:** Approved on 2026-12-25 by the maintainer directly, and not
  under the delegation for M2, together with SPEC-0014 to SPEC-0017, after two
  independent reviews applied in full and a last review of the five side by
  side; the spec as drafted at that date, P1 to P14 included, with the questions
  that it asked answered as it proposed ("Notes and deviations")

## Goal

An operator opens a MachineHealthCheck and sees which Machines it watches,
which are unhealthy and why, whether a remediation is going on or held back
and by what, and what can be next; and opens a MachineDrainRule and sees what
it does to which Pods, in which order, and which Machines it applies to.

## Upstream reference

Functional and domain reference only; nothing is copied from it. The book of the
project, `docs/book/src/tasks/automated-machine-management/healthchecking.md` and
`machine_deletions.md` beside it, and the inventory of SPEC-0001, R2.70 to R2.73,
R3.15, R3.16, R4.85, R4.89 to R4.92 and A13.

## User stories and acceptance

| Story                                                                                      | Accepted when                                                                                                                                          | Rules      |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| U1. Which health checks are in trouble, in the fleet or in one Cluster                     | The list shows, per check, its targets, how many are unhealthy and whether remediation is allowed                                                      | P1, P2, P3 |
| U2. Which Machines does this check watch, and which does it leave out                      | The details count the targets and open them on the page of the Machines, and name the Machines that are skipped                                        | P4, P6, P8 |
| U3. Which targets are unhealthy now, why, and which can be next                            | Each unhealthy target is a line with the reason and the message that the check wrote on it, and each timeout that the view can read shows when it ends | P5, P6     |
| U4. Is a remediation going on, or held back, and by what                                   | The details say the remediation of each unhealthy target and each cause of P5 that holds, in the words of P5                                           | P5, P6     |
| U5. What does the check look for, who remediates, and where is that set                    | The details show the checks, the trigger and the way of the remediation, in the forms of P7, and whether a class or a Cluster sets them                | P6, P7     |
| U6. What does this drain rule do, to which Pods, and which of my Machines does it apply to | The details show the behavior, the order, the selectors, and count and open the Machines                                                               | P8 to P10  |
| U7. Which rules apply when this Machine drains, and which check watches it                 | The details of a Machine name its health checks and its drain rules, each a door                                                                       | P12        |

## Scope

In: the page, the list and the details of the MachineHealthChecks and of the
MachineDrainRules; the filter by Cluster of both lists; two filters of the
page of the Machines; what a topology turns off or sets of the health checks
of its class, which SPEC-0012 left to this spec (F9; P6, P12); the doors of
P12; the change of the status model of P5.

Out, and where it goes:

- Forcing and skipping a remediation, pausing a check: SPEC-0021, SPEC-0019.
- The Nodes and the Pods of a workload cluster, which the extension does not
  read in this milestone (SPEC-0008, "Scope"). So the view cannot say when a
  condition of a Node passes its timeout (F4), nor which Pods a rule matches;
  it says so in its place (P6, P10).
- The template of an external remediation and the requests made from it: named,
  not read, as the maintainer decided on 2026-12-25 (P7).
- The health check of a class before it is an object: SPEC-0012, "The
  details", 6 and 7.
- How an owner remediates, its limits and its own conditions: SPEC-0009, fact
  8, and SPEC-0011; this view shows what the owner wrote on the Machine.
- The events of the two kinds: SPEC-0017.

## The project, as read

Each fact was checked at `v1.14.4`. `mhc/` stands for
`cluster-api:core/reconcilers/machinehealthcheck/`, `drain/` for
`cluster-api:core/reconcilers/machine/drain/`, `types` for
`cluster-api:api/core/v1beta2/machinehealthcheck_types.go`, `rule-types` for
`machinedrainrules_types.go` beside it, and `webhook` for
`cluster-api:core/webhooks/admission/machinehealthcheck.go`. Lines with no file
are of the file named last.

- **F1. The targets.** The Machines of the namespace of the check that match
  `spec.selector` with the label `cluster.x-k8s.io/cluster-name` of
  `spec.clusterName` added (`mhc/machinehealthcheck_targets.go:344-361`), less
  those annotated `cluster.x-k8s.io/paused` or
  `cluster.x-k8s.io/skip-remediation` (`:306-313`, `:457-466`).
  `status.expectedMachines` counts them and `status.targets` holds their names,
  sorted (`mhc/machinehealthcheck_controller.go:268-275`). The webhook refuses
  an empty selector (`webhook:109-115`); without it, an empty one selects every
  Machine of the Cluster, and one that Kubernetes refuses fails the pass
  (`mhc/machinehealthcheck_targets.go:345-350`).
- **F2. Paused.** A paused check, by its annotation or by its Cluster, ends its
  pass before it reads a target: its status keeps what it held
  (`mhc/machinehealthcheck_controller.go:206-208`).
- **F3. The workload cluster.** Once `ControlPlaneInitialized` of the Cluster
  is `True` the pass needs a client of the workload cluster, and ends with an
  error, the status untouched, when it gets none (`:250-260`).
- **F4. How a target is judged** (`mhc/machinehealthcheck_targets.go:80-164`).
  The annotation `cluster.x-k8s.io/remediate-machine` makes it unhealthy at
  once, reason `HasRemediateAnnotation` (`:81-92`). Otherwise no worker is
  judged until `ControlPlaneInitialized` is `True` (`:96-100`) and no Machine
  until `InfrastructureReady` of the Cluster is `True` (`:103-107`). Then: a
  Machine condition of `checks.unhealthyMachineConditions` in the status named
  for longer than its timeout, `UnhealthyMachine` (`:166-203`); a Node that is
  gone, `NodeDeleted` (`:209-213`); no Node after the startup timeout,
  `NodeStartupTimeout` (`:216-252`); a Node condition of
  `checks.unhealthyNodeConditions` for longer than its timeout, `UnhealthyNode`
  (`:259-291`). The startup timeout runs from the latest of the creation of the
  Machine, its `InfrastructureReady`, and the `InfrastructureReady` and the
  `ControlPlaneInitialized` of its Cluster, each once `True`; it is off at 0,
  and 600 seconds when unset, which the webhook stores (`webhook:74-76`).
- **F5. Healthy.** A target is healthy when nothing failed, nothing is inside a
  timeout, it is not deleting and it has a Node, and it then gets
  `HealthCheckSucceeded` `True`; one that is neither healthy nor unhealthy
  keeps the condition it had, a `True` included (`:400-415`; SPEC-0001, R2.71).
  `status.currentHealthy` counts the healthy ones
  (`mhc/machinehealthcheck_controller.go:285`). The limit reads the others,
  `expectedMachines` less `currentHealthy` (`:792-794`), called the count here:
  a target that starts, deletes or is inside a timeout is in it.
- **F6. The limit** (`:731-755`). `triggerIf.unhealthyInRange`, "[a-b]", allows
  remediation when the count is from a to b; otherwise
  `triggerIf.unhealthyLessThanOrEqualTo`, a number or a percentage of
  `expectedMachines` rounded down, 100% when unset (`:78`, `:782-788`), allows
  it when the count is not above it. The bound is b, or that number:
  `status.remediationsAllowed` is the bound less the count when allowed, and 0
  when not (`:322`, `:388`), and only a bound under `expectedMachines` can stop
  remediation. A range whose b is under its a, which the schema and the webhook
  accept, or a limit that is neither, fails each pass before it writes
  `RemediationAllowed` or a verdict (`:288-291`, `:775-777`, `:782-786`).
- **F7. Not allowed.** `RemediationAllowed` is `False` `TooManyUnhealthy`, above
  the limit and below the range alike, with a message that holds the total, the
  limit and the unhealthy targets alone, not the count (`:293-336`). The check
  still writes its verdicts (`:347-364`), marks no target, and asks for no
  later pass (`:368`).
- **F8. Allowed.** With no `remediation.templateRef`, each unhealthy target that
  is not deleting is marked, `OwnerRemediated` `False` `WaitingForRemediation`,
  when it has none or a `True` one (`:539-554`), whoever its owner is. A
  MachineSet and a KubeadmControlPlane alone act on the mark (SPEC-0001, R4.91);
  neither the limit nor a pause of the check stops them then, and a pause of the
  Cluster does (R4.92;
  `cluster-api:core/reconcilers/machineset/machineset_controller.go:1663-1665`).
  With a `templateRef`, the check creates a request named as the Machine, of the
  kind of the template without `Template`, in its own namespace
  (`mhc/machinehealthcheck_controller.go:517`, `:797-803`), and writes
  `ExternallyRemediated` `False` `WaitingForRemediation` with the verdict
  (`:534-538`, `:569`). The Machines then carry a part of its verdicts: a
  healthy target that has no request is not patched (`:420-428`), a request
  already open ends the pass over the unhealthy ones before those after it
  (`:473-475`), and a template not found or a request not created ends it before
  the patch (`:485-532`). The one trace is a condition of
  `status.deprecated.v1beta1.conditions` of the check, which no view reads,
  since nothing turns it `True` again.
- **F9. Where a check comes from.** Every check gets the label of its Cluster
  and an owner reference to it (`:230-246`). A topology creates one for a
  control plane that has Machines and one for each MachineDeployment, none for a
  MachinePool, when the class or `healthCheck` of the part in `spec.topology`
  sets one and `healthCheck.enabled` is not `false`; it is named as the object
  of the part and has the label `topology.cluster.x-k8s.io/owned`
  (`cluster-api:exp/topology/desiredstate/desired_state.go:190`, `:1083`,
  `:1665-1686`), and its selector names the part, by
  `topology.cluster.x-k8s.io/deployment-name` or by the label of a control plane
  (`cluster-api:internal/topology/selectors/selectors.go:27-48`). Its values are
  those of the class, or all those of the part once `checks` or `remediation`
  is set there (`cluster-api:exp/topology/scope/blueprint.go:101-193`):
  `remediation.maxInFlight` alone drops every check of the class, as the set
  `remediation` shows.
- **F10. What the schema lets a user write.** The type and the status of a Node
  condition have a minimum length and no pattern (`types:225-236`); the type of a
  Machine condition has the pattern of a condition type, and its status is one of
  three words (`:250-262`); `unhealthyInRange` has a pattern (`:162`);
  `unhealthyLessThanOrEqualTo` is a number or any string, which the webhook
  alone checks (`webhook:152-164`); the three members of `templateRef` have
  patterns of names (`types:169-194`).
- **F11. A drain rule** has no status (`rule-types:204-216`). Its behavior is
  `Drain`, `Skip` or `WaitCompleted` (`:30-44`); `order` belongs to `Drain`, is 0
  when unset (`:134-140`), and the webhook refuses it on the other two
  (`cluster-api:core/webhooks/admission/machinedrainrules.go:65-76`). A Pod of
  `WaitCompleted` always has the order 0 (`rule-types:129-130`;
  `drain/filters.go:163-169`).
- **F12. Which Machines.** At the drain of a Machine the controller lists the
  rules of its namespace (`drain/drain.go:171`); one selector that Kubernetes
  refuses, in any of them, fails that drain (`:175-184`). A rule applies when
  `spec.machines` is empty, or when one entry matches the labels of the Machine
  with `selector` and those of its Cluster with `clusterSelector`
  (`:203-219`), an absent or empty selector matching all
  (`drain/filters.go:362-374`). The rules that apply are sorted by name
  (`drain/drain.go:195-198`). A Machine annotated
  `machine.cluster.x-k8s.io/exclude-node-draining` is not drained
  (`cluster-api:core/reconcilers/machine/machine_controller.go:688-691`).
- **F13. Which Pods.** Each Pod passes the filters in order, and the first that
  says skip or wait ends it (`drain/drain.go:134-160`, `:227-235`). So no rule
  reaches a static Pod, a Pod of a DaemonSet that has not finished and whose
  DaemonSet exists, or a Pod whose label `cluster.x-k8s.io/drain` is `skip` or
  `wait-completed` (`drain/filters.go:204-241`, `:284-299`). Then the first rule
  by name whose `spec.pods` is empty or matches the Pod and its Namespace gives
  the behavior and the order (`:309-343`), and a Pod that no rule matches is
  drained at order 0 (`:333-334`). The Pods of the lowest order go first, and
  the drain waits until they are gone from the Node, those of `WaitCompleted`
  included, completed or not (`drain/drain.go:274-295`, `:416-429`, `:461-466`).
- **F14. At `v1.15.1`** a target that is inside a timeout, has a Node and is not
  deleting is healthy, gets `True` and leaves the count
  (`cluster-api-v1.15.1:core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:431-446`).
  `spec.checks` gains `unhealthyExpressions`, each a CEL expression and a
  message of free text that becomes that of `HealthCheckSucceeded`
  (`cluster-api-v1.15.1:api/core/v1beta2/machinehealthcheck_types.go:124-133`,
  `:283-320`). `WaitCompleted` skips a Pod that has completed
  (`cluster-api-v1.15.1:core/reconcilers/machine/drain/filters.go:292-295`,
  `:328-331`). No other fact of this section changes. What the three ask of the
  words of P5 and of P10, and of the message of a check, is decided at the move
  to that release ("Notes and deviations").

## Design

### Two lists with their details, and why

Each kind has objects by the ten in a fleet, read one row at a time and opened
for its details: the list of the host with a drawer, as the page of the
Machines (kit, `docs/design.md`, "Lists"). The two kinds share no column, so
they do not share a page.

**P1.** Each kind has a page of its own, a child of the root entry by SPEC-0008,
P10, text only:

| Kind               | Page id                 | Sidebar title         | Order | Id of the list                       |
| ------------------ | ----------------------- | --------------------- | ----- | ------------------------------------ |
| MachineHealthCheck | `machine-health-checks` | Machine Health Checks | 90    | `clusterApiMachineHealthChecksTable` |
| MachineDrainRule   | `machine-drain-rules`   | Machine Drain Rules   | 100   | `clusterApiMachineDrainRulesTable`   |

Each page has the parameters `details` (SPEC-0004, P6) and `cluster` (P3), and
tells apart the four cases of SPEC-0004, P20 for its kind before its list.

### The list of the health checks

The props of the list are those of SPEC-0008, "The list". The default sort is
the Cluster column. In both lists of this spec a missing value sorts last.

**P2.** The columns, left to right: Name and Namespace, as SPEC-0008; those of
the table; Activity, Condition and Age, as SPEC-0008.

| Column      | Shows                                                                                                                                                                                                                                                          | Sorts by                                                                                                            | When missing                                                             |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Cluster     | `spec.clusterName`, as the Cluster column of SPEC-0008                                                                                                                                                                                                         | The Cluster, then the name                                                                                          | Not missing                                                              |
| Targets     | "<currentHealthy> of <expectedMachines> healthy"; "No targets" at 0, tooltip "no Machine matches its selector, or each is skipped"                                                                                                                             | The count (F5), highest first, "No targets" before a count of 0                                                     | N/A, tooltip "not written yet"                                           |
| Unhealthy   | How many targets are unhealthy (P5), their names in the tooltip, 10 at most and "and <n> more"                                                                                                                                                                 | That number, highest first                                                                                          | N/A, tooltip "the Machines were not read"; 0 is shown as 0               |
| Remediation | The mark Allowed or Not allowed of SPEC-0003, P11, with the token of its weight; after Allowed, "<remediationsAllowed> more" when the bound is under `expectedMachines` (F6); in the tooltip, the words of `not-allowed` (P5) and the message of the condition | Not allowed, but one below the range; Allowed with a number, the lowest first; Allowed; Not allowed below the range | N/A, tooltip "not written yet", or the words of `trigger-not-valid` (P5) |

There is no Status column: the kind has no condition that sums it up with a
message (SPEC-0003, P11). The search matches the name, the namespace, the
Cluster, the names of `status.targets`, so that the name of a Machine finds the
checks that watch it, the words of Activity and Condition, "No targets" and "Not
allowed"; "Allowed" is no search word, since it is a part of the other.

**P3.** Each page takes the parameter `cluster` with the chip, the words and
the cases of SPEC-0009, P5, whose rule says which health checks are of a
Cluster. A drain rule is of a Cluster when it is in the namespace of the Cluster
and `spec.machines` is empty or one of its entries has a `clusterSelector` that
matches the labels of the Cluster, absent and empty included (F12): the rule can
then apply to a Machine of that Cluster. With a selector that is not valid (P11)
the rule is of every Cluster of its namespace, since it fails the drain of each.
A rule names no Cluster, so with one that the page did not find there is no row,
under the words "The page did not find the Cluster <name> in the namespace
<namespace>, so it does not know which rules apply to its Machines."

### The targets of a health check

**P4.** The view tells three groups apart, by the name and the namespace of
each Machine that it read:

| Group      | Which Machines                                                                                                              | Fact |
| ---------- | --------------------------------------------------------------------------------------------------------------------------- | ---- |
| Targets    | Those that `status.targets` names                                                                                           | F1   |
| Skipped    | Those that the selector of F1 selects, that `status.targets` does not name, and that carry one of the two annotations of F1 | F1   |
| Not yet in | Those that the selector selects, that `status.targets` does not name, and that carry neither                                | F2   |

The selector is read by `selectorSelects` of P11, empty as all, on the labels
of the Machines whose label `cluster.x-k8s.io/cluster-name` is
`spec.clusterName`. A name of `status.targets` that no Machine has is text, "Not
found." in a namespace that was read, else "Not read." with why (DESIGN.md,
"Words"). The function is `src/common/views/health-check-targets.ts`; it gives
no health and no tone.

**P5.** Proposed as a change of SPEC-0003, P11, in
`src/common/status/health-checks.ts`, and computed nowhere else. The health and
the mark of P11 do not change; the model gives four outputs more.

How many targets are in each state:

| State     | How many                                                                                        | Words                                                                   |
| --------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Healthy   | `status.currentHealthy`, never the Machines whose verdict is `True` (F5, F8)                    | "Healthy"                                                               |
| Unhealthy | The targets whose `HealthCheckSucceeded` is `False`; not known when the Machines were not given | "Unhealthy"                                                             |
| Waiting   | The rest of `expectedMachines`, never under 0                                                   | "Waiting: starting, deleting, inside a timeout, or with no verdict yet" |

What can be next: for each target whose verdict is not `False`, the earliest time
at which it can turn unhealthy, the first of the end of the startup timeout,
while it has no `status.nodeRef`, and of the timeout of each of
`unhealthyMachineConditions` whose status its condition has, with which of them it
is. A target that F4 does not judge yet has none, and no target has one while one
of the first three causes below holds. The conditions of a Node are not known
here.

The remediation of an unhealthy target, the first that holds:

| Remediation | When                                                                                                                                                                                                                | Words                                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| No owner    | The check has no `templateRef`, `OwnerRemediated` of the Machine is present and not `True`, and its controller is absent or a MachinePool (F8)                                                                      | "Marked, and no owner remediates it"                                                                                       |
| Marked      | The Machine has the activity Remediating of SPEC-0003, P21; of a Machine with both of its conditions, that of the way of this check is read, `ExternallyRemediated` with a `templateRef`, `OwnerRemediated` without | "By its owner" or "External", by the condition read, with the state, the start, the reason and the message of the activity |
| Deleting    | The Machine has a deletion timestamp, and the check no `templateRef`                                                                                                                                                | "Not marked: the Machine is deleting"                                                                                      |
| Not marked  | None of these                                                                                                                                                                                                       | "Not marked for remediation"                                                                                               |

What holds remediation back, a list in this order, each cause read from one
source:

| Cause                           | When                                                                                        | Words                                                                                                                                                                                                          | Fact |
| ------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| `paused`                        | The activity Paused of the check (SPEC-0003, P19)                                           | "The check is paused", or "Its Cluster is paused" with `spec.paused` of the Cluster                                                                                                                            | F2   |
| `workload-cluster-unreachable`  | The mark of SPEC-0003, P25                                                                  | "The workload cluster cannot be reached: no target is judged"                                                                                                                                                  | F3   |
| `trigger-not-valid`             | The range ends before it begins, or the limit is neither a number nor a percentage          | "The range ends before it begins", or "The limit is not valid", then ": remediation never starts"                                                                                                              | F6   |
| `not-allowed`                   | `RemediationAllowed` `False`                                                                | "<count> of <expectedMachines> targets are not healthy", then ", above the limit" or ", below the range", by the count; when it is neither, as with a status older than the spec, "Remediation is not allowed" | F7   |
| `infrastructure-not-ready`      | `InfrastructureReady` of its Cluster is not `True`                                          | "The infrastructure of the Cluster is not ready: no target is judged, but one annotated to be remediated"                                                                                                      | F4   |
| `control-plane-not-initialized` | `ControlPlaneInitialized` of its Cluster is not `True`                                      | "The control plane is not initialized: no worker is judged, but one annotated to be remediated"                                                                                                                | F4   |
| `not-asked`                     | A `templateRef`, `RemediationAllowed` `True`, and n targets, above 0, Waiting or Not marked | "<n> targets are not healthy and show no request: they wait, or the check stopped before them, at a request already open or at one that it could not create"                                                   | F8   |
| `cluster-not-read`              | The Cluster was not given, so the second, the fifth and the sixth are not known             | "The Cluster was not read: what holds a remediation back is not all known"                                                                                                                                     | P13  |

Under the causes, while targets are Marked and the Cluster is not paused, the
line "<n> targets already marked are not held back by this" (F8).

### The details of a health check

They open as SPEC-0008, "The details" opens those of a Machine, and are one
component in the three places of SPEC-0008, P1: the drawer of the page, the
panel of the host and the node of the tree. In the tree the sections take the
place of the facts of the check (SPEC-0005, P17), the metadata and the place stay
those of the node, followed by the rows Topology and Set by, and no button opens
the page of the Machines: the row Watched holds the links to the nodes of the
targets that the tree has today (SPEC-0009, P7, P10). A section with nothing to
show is left out.

**P6.** The sections, in order:

1. **The metadata of the host**, as SPEC-0008.
2. **Status**, as SPEC-0008, "The details", 2, without `Ready` and the phase,
   which the kind lacks; the health rests on "<currentHealthy> of
   <expectedMachines> targets healthy".
3. **Place**: the Cluster, a link. With the label of F9, two rows of text, since
   the view reads neither the part nor the class: Topology, "Created by the
   topology of its Cluster, for its control plane <name>" or "for its
   MachineDeployment <name>", the name being that of the check; and Set by, where
   its values are changed, "The Cluster, `<path>`", the path in `spec.topology` of
   `healthCheck` of the part that its selector names, when `checks` or
   `remediation` is set there, else "The ClusterClass <name>", or "Not read." with
   the Cluster not read. Without the label, "Not managed by a topology".
4. **Targets**: the row Watched, `expectedMachines`, a door to the page of the
   Machines under the filter of P8, worded as the doors of SPEC-0009, P5; at 0,
   the words and the tooltip of "No targets" (P2), and no door. The rows Healthy,
   Unhealthy and Waiting of P5, the last with "the limit counts them as not
   healthy". The row Next, the five first of P5, by time: "<Machine>, not before
   <duration>: no Node", or "<type> <status>" in the place of "no Node", and "due"
   for a time that passed. When the check names Node conditions, "A Node condition
   inside its timeout is not shown: the Nodes are in the workload cluster, which
   this view does not read." The rows Skipped, each Machine a link with the
   annotation that skips it, and Not yet in, each Machine a link, with "the check
   has not counted it yet"; both are left out when empty. The selector, in the
   form of P7.
5. **Unhealthy targets**: one line per unhealthy target, by name: the Machine,
   a link to its details (SPEC-0008, P2 and the word `machine`); the reason and
   the message of `HealthCheckSucceeded`, nested (SPEC-0004, P11); its
   remediation in the words of P5; and "also watched by" with a link to each other
   check that names it, since a Machine has one verdict for every check that
   watches it. 20 lines at most, then "and <n> more", the door of Watched. With
   none: "No target is unhealthy."
6. **Remediation**: the mark of SPEC-0003, P11 with its message nested; the row
   Trigger, in the form of P7, then "now <count> of <expectedMachines> not
   healthy" (F5); while the mark is Allowed and the bound is under
   `expectedMachines`, the row Allowed now, "<remediationsAllowed> more", and at 0
   "0 more: one more target that stops being healthy stops remediation"; the row
   By, "The owner of each Machine" or "An external controller, by a request made
   from <Kind> <name>" (P7); and the row Held back, the causes of P5, one line
   each, left out with none.
7. **Checks**: the Node startup timeout, a duration (DESIGN.md, "Time and
   duration"), "off" at 0, 10 minutes when unset; the Machine conditions and the
   Node conditions, one line each, "<type> <status> for more than <duration>", in
   the forms of P7; and the fixed line that a Machine annotated
   `cluster.x-k8s.io/remediate-machine`, or whose Node was deleted, is unhealthy
   whatever the checks (F4).
8. **Conditions**, as SPEC-0008.

**P7.** A value that a user wrote is shown when its form says it is a number, a
word of a closed set or a name, and otherwise is replaced by "not shown: not
<what it should be>", with the count kept (the roadmap, "Changes of scope",
2026-12-08; F10):

| Value                              | Shown when                                                                                                                                               |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A timeout, `templateRef`           | Always: the schema holds the form of a number and of three names                                                                                         |
| The type of a condition to check   | It matches the pattern that the schema gives a Machine condition alone (F10)                                                                             |
| The status of a condition to check | It is `True`, `False` or `Unknown`, which the schema asks of a Machine condition alone (F10)                                                             |
| `unhealthyInRange`                 | It matches `[a-b]`; shown as "from <a> to <b> not healthy"                                                                                               |
| `unhealthyLessThanOrEqualTo`       | It is a whole number, "at most <n> not healthy", or digits and `%`, "at most <p>%, <bound> of <expectedMachines>, not healthy"; unset, "no limit (100%)" |
| A selector                         | `selectorIsValid` of P11 accepts it; shown as `key=value`, `key in (a, b)`, `key notin (a)`, `key`, `!key`, joined by commas; empty, "all"               |

The forms of a type and of a status hold for a Node condition too, whose two
values the schema leaves free, as the maintainer decided on 2026-12-25.

The template of an external remediation and the request of a target whose
`ExternallyRemediated` is present, of the kind and the name of F8, are text, the
kind and the name with the group in the tooltip, as the tree shows the template
(SPEC-0005, P17): the extension reads neither, nor their definitions, as the
maintainer decided the same day.

### The page of the Machines, two more filters

**P8.** The page of the Machines takes two more parameters. Each has what
SPEC-0009, P10 and P15 give `owner`: the chip, the entry of the history, the
filters that hold together, the empty state, and the cases of a value of another
form, of one that names nothing and of a namespace not read. The words are those,
with MachineHealthCheck or MachineDrainRule as the kind, and "health check" or
"drain rule" in the place of "owner":

| Parameter      | Value                | Rows                                                                                                                       |
| -------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `health-check` | `<namespace>/<name>` | The targets of that check (P4)                                                                                             |
| `drain-rule`   | `<namespace>/<name>` | The Machines that the rule applies to (P10); none with a selector that is not valid (P11), which the empty state then says |

### The list of the drain rules

**P9.** The columns, left to right: Name and Namespace, as SPEC-0008; those of
the table; Age, as SPEC-0008. The kind has no status, so there is no Activity
and no Condition (SPEC-0003, P16).

| Column   | Shows                                                                                                                                                                    | Sorts by                                                     | When missing                                                                         |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| Behavior | `spec.drain.behavior` when it is one of the three words of F11; after it, the mark Deleting for a rule that is deleting                                                  | The word                                                     | N/A, tooltip "not set" or "not one of Drain, Skip, WaitCompleted"                    |
| Order    | `spec.drain.order` of a rule that drains, 0 when unset, tooltip "not set: 0"; for WaitCompleted, 0, tooltip "fixed by the project"                                       | The number, lowest first                                     | N/A, for Skip with the tooltip "its Pods are not waited for"                         |
| Machines | "All of the namespace" when `spec.machines` is empty, else "<n> Machines" (P10), a door to the page of the Machines under `drain-rule` (P8); "Selector not valid" by P11 | Selector not valid, then all, then the number, highest first | "Machines", with no number, while the Machines or the Clusters load or were not read |
| Pods     | "All" when `spec.pods` is empty, else "1 selector" or "<n> selectors"                                                                                                    | All, then the number, highest first                          | Not missing                                                                          |

The default sort is the Namespace column, the namespace and then the name, by
their code units, as the project sorts them: the order in which the rules of a
namespace are tried (F12, F13). The search matches the name, the namespace, the
behavior, "Deleting" and "Selector not valid".

### The details of a drain rule

**P10.** A rule applies to a Machine of its namespace as F12 says, with
`selectorSelects` of P11, empty as all, on the labels of the Machine and on those
of the Cluster that its `spec.clusterName` names; with a Cluster that is not
found, only an entry whose `clusterSelector` is absent or empty matches. The
function is `src/common/views/drain-rule-machines.ts`. The sections, in two
places, the drawer of the page and the panel of the host, since a rule, which
would be a node of several trees, is a node of none:

1. **The metadata of the host**, as SPEC-0008.
2. **Rule**: Behavior, with one fixed line under it: Drain, "The Pods are
   evicted, in the order below"; Skip, "The Pods are left on the Node and the
   drain does not wait for them"; WaitCompleted, "The Pods are not evicted, and
   the drain waits until they complete or are gone from the Node; before Cluster
   API v1.15, until completed ones are gone too" ("Notes and deviations"). Order,
   as the column, with "Pods of a lower order go first, and the drain waits for
   them", and for WaitCompleted "The Pods of an order above 0 wait for these"
   (F13).
3. **Machines**: one line per entry of `spec.machines`, "Machines <selector>
   of Clusters <selector>", each in the form of P7, "all" when absent or empty;
   with more than one, the heading says that an entry is enough; with none,
   "Every Machine of the namespace". Then the row Applies to, "<n> Machines of
   <m> Clusters", a door to the page of the Machines under `drain-rule` (P8),
   and the Clusters, each a link, 10 at most and "and <n> more".
4. **Pods**: one line per entry of `spec.pods`, "Pods <selector> in Namespaces
   <selector>", as above; with none, "Every Pod". Then "The Pods are in the
   workload clusters, which this view does not read."
5. **Order among the rules**: the fixed lines of F13, "A static Pod, a Pod that a
   DaemonSet still runs, and a Pod whose label `cluster.x-k8s.io/drain` is `skip`
   or `wait-completed` are decided before any rule" and "Of the rules that apply
   to a Machine, the first by name that matches a Pod decides", and that of F12,
   "A Machine annotated `machine.cluster.x-k8s.io/exclude-node-draining` is not
   drained"; then "Tried before this rule", the rules of the namespace with a
   lower name (P9) that apply to a Machine that this one applies to, each a link,
   or "None: this rule is tried first".
6. A rule with a selector that is not valid (P11) shows, first in the details,
   the notice of the extension: "A selector of this rule is not valid. While it
   stays, the drain of a Machine of this namespace fails" (F12).

### The selector

**P11.** `selectorSelects` of `src/common/views/label-selector.ts` takes a third
argument, what an absent or empty selector selects, `"none"` by default, which
keeps SPEC-0005, P7, and `"all"` for the selector of a health check, with the
label of its Cluster (F1), and for the four selectors of a drain rule (F12).
The module also exports `selectorIsValid`, true when Kubernetes would accept
the selector, by the rule that the module has, and `selectorText`, the form of
P7. A selector that is not valid selects nothing for a health check (F1), and
makes a drain rule "Selector not valid" (P9, P10).

### The doors

**P12.** Each button says its word in `data-capi-opens`, as SPEC-0009, P10:

| Word                    | Value                               | The buttons that say it                                                                                  |
| ----------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `machine-health-check`  | `<namespace>/<name>`                | A reference to a check from a page of a kind: the row Health checks of a Machine, "also watched by" (P6) |
| `machine-drain-rule`    | `<namespace>/<name>`                | The row Drain rules of a Machine, "Tried before this rule" (P10)                                         |
| `machine-health-checks` | `<namespace>/<name>` of the Cluster | The door "n MachineHealthChecks" of the details of a Cluster                                             |
| `machine-drain-rules`   | `<namespace>/<name>` of the Cluster | The door "MachineDrainRules" of the details of a Cluster                                                 |
| `health-check`          | `<namespace>/<name>`                | The row Watched and "and <n> more" of a check (P6)                                                       |
| `drain-rule`            | `<namespace>/<name>`                | The Machines cell of the list of the rules and the row Applies to (P9, P10)                              |

- The details of a Machine gain two rows in their section Place (SPEC-0008, "The
  details", 3), each "Not read." with why when its kind was not read. Health
  checks: each check whose `status.targets` names the Machine, or "None watches
  this Machine", with "the topology of its Cluster turns it off" when
  `healthCheck.enabled` of its part is `false` (F9). Drain rules: each rule that
  applies to it, by name, or "None: every Pod that its drain evicts has the order
  0"; and in their place "This Machine is not drained" with the annotation of F12.
- The details of a Cluster gain two doors after those of SPEC-0009, P5 and
  SPEC-0010, by the rule of those doors. That of the rules has no number and is
  always there: no page of the Clusters reads the kind for one count.
- From the two pages, the Clusters and the Machines open as SPEC-0008 sends its
  references.

### The reads

**P13.** Each read is a list and a watch through the stores of the host, in the
namespaces of the filter (SPEC-0004, P19), and the read of the providers
(SPEC-0006, P20):

| View                                                        | Reads                                                                                                                                                              |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The page of the health checks                               | MachineHealthChecks; Clusters, Machines as dependent stores                                                                                                        |
| The page of the drain rules                                 | MachineDrainRules; Clusters, Machines as dependent stores                                                                                                          |
| Details opened outside the filter                           | The same kinds in the namespace of the object, by SPEC-0009, P13                                                                                                   |
| The page of the Machines                                    | Gains the MachineDrainRules, a dependent store whatever the filters, for P8 and for the details of a Machine: one that came with a chip would mount the list again |
| The details of a Machine outside the filter (SPEC-0008, P7) | Gain the MachineDrainRules of the namespace of the Machine                                                                                                         |

No view of this spec reads a Secret, a KubeadmConfig, a Node, a Pod, a
remediation template or a remediation request. The models are
`src/renderer/api/machine-health-check/machine-health-check-v1beta2.ts`, which
takes the place of the model of the context (SPEC-0005, P6), and
`src/renderer/api/machine-drain-rule/machine-drain-rule-v1beta2.ts`, typed
from the schemas of `v1.14.4`; both enter `customResources`.

### The states that are not the happy one

As SPEC-0008, "The states that are not the happy one", with these words:

| State           | Health checks                                                                                                                                                                                                                                                      | Drain rules                                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Empty           | "No MachineHealthChecks in the selected namespaces"; under the chip, "No MachineHealthChecks of <cluster> in <namespace>"                                                                                                                                          | The same with MachineDrainRules, and under the words, "Every Pod that a drain evicts has the order 0"              |
| Refused         | Said once, with `get`, `list` and `watch` on `machinehealthchecks` of `cluster.x-k8s.io`                                                                                                                                                                           | The same on `machinedrainrules`                                                                                    |
| Refused in part | Machines refused: Unhealthy N/A, the Condition as SPEC-0003, P11, the rows Unhealthy, Waiting, Next, Skipped and Not yet in and the section Unhealthy targets "Not read." with the permission. Clusters refused: the Cluster as text, the cause `cluster-not-read` | Machines or Clusters refused: the Machines cell with no number, the row Applies to "Not read." with the permission |
| No status yet   | Targets and Remediation N/A, the Condition Unknown (SPEC-0003, P11), the sections of the spec shown                                                                                                                                                                | Does not apply                                                                                                     |

The theme, the keyboard and the focus are those of SPEC-0008, "The theme" and
"Keyboard and focus", the chips of P8 as the chip of SPEC-0008, P2.

### Words

DESIGN.md, "Words", gains the two sidebar titles, the titles of the columns and
of the rows, "No targets", "Selector not valid", "not shown: not <what>", and the
words of P5, P8, P10 and P12. Allowed and Not allowed are of SPEC-0003, P11.

### Safety

The views list and watch, and write nothing, which
`src/renderer/read-only.test.ts` holds for the new files as for the others (P7,
P13). `docs/permissions.md` has the two kinds among those read, with their
permissions.

## Tests

### Unit

| File                                                                                                          | Cases, each seen failing once                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/common/views/label-selector.test.ts`                                                                     | The third argument on an absent, an empty and a refused selector; `selectorIsValid`; `selectorText` on every operator                                                                                                                                                                                                                          |
| `src/common/status/health-checks.test.ts`, `fixtures.test.ts`                                                 | The three states, with a `True` kept inside a timeout and while deleting, and with no verdict under a `templateRef`; what can be next, due, off, not judged yet; each remediation, a Machine with both conditions under each way; each cause, alone and in order, the count above, below and neither; the health of P11 unchanged on every set |
| `src/common/views/health-check-targets.test.ts`                                                               | The three groups of P4; each annotation; a target with no Machine, its namespace read and not; a selector that is not valid                                                                                                                                                                                                                    |
| `src/common/views/health-check-cells.test.ts`                                                                 | Each cell of P2 with its sort and its missing value; "No targets"; `remediationsAllowed` 0 while allowed; the search                                                                                                                                                                                                                           |
| `src/common/views/health-check-details.test.ts`                                                               | Each row of P6; the values set by the class, by `checks` and by `remediation` alone; each form of P7 shown and not shown, the count kept                                                                                                                                                                                                       |
| `src/common/views/drain-rule-machines.test.ts`                                                                | F12: no entry, one, two; each of the two selectors absent, empty, matching, not matching; a Cluster not found; the rules of a Cluster of P3                                                                                                                                                                                                    |
| `src/common/views/drain-rule-cells.test.ts`, `drain-rule-details.test.ts`                                     | Each cell of P9 with its sort; the order unset, set, on WaitCompleted, on Skip; the rules tried before; the notice of a selector that is not valid                                                                                                                                                                                             |
| The tests of the two models, beside them                                                                      | The two models on the fixtures                                                                                                                                                                                                                                                                                                                 |
| `src/renderer/pages/machine-health-checks-page-v1beta2.test.tsx`, `machine-drain-rules-page-v1beta2.test.tsx` | The four cases of P1, the columns, the chip of P3 and its Cluster not found, each state of the table of the states                                                                                                                                                                                                                             |
| `src/renderer/pages/machines-page-v1beta2.test.tsx`                                                           | The two parameters of P8, alone and with `cluster`: rows, chip, removal, a value that names nothing, a namespace not read                                                                                                                                                                                                                      |
| `src/renderer/details/*.test.tsx`                                                                             | The sections of P6 in the three places and of P10 in two; the rows and the doors of P12, each with its word, on `machine-states`, whose topology turns its checks off, too                                                                                                                                                                     |
| `test/pre-review-checks.test.ts`                                                                              | Each word of P12 judged right on what it opens and wrong on another page, parameter or details                                                                                                                                                                                                                                                 |

### The fixture sets

The sets of SPEC-0002 hold no check with a limit, none that is not allowed, no
external remediation, no skipped Machine, and one drain rule.

**P14.** A set written by hand, `health-check-states`, as `machine-states` is
(SPEC-0008, P9), each status as the controller of `v1.14.4` writes it (F1 to
F8), in one Cluster with no topology, `freelens-capi-health-check-states`, with
the label `stage: production`, in the namespace of the same name. Its Machines
are of one MachineSet, but that of `no-owner`:

| Object                    | State                                                                                                                                                                                                                                               |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Check `at-the-bound`      | Limit 2; three targets: one healthy, one `UnhealthyNode` and marked, one that keeps a `True` inside the timeout of a Machine condition; a fourth Machine of its selector with `cluster.x-k8s.io/skip-remediation`; allowed, `remediationsAllowed` 0 |
| Check `above-the-limit`   | Limit 40%; four targets: one healthy, `NodeStartupTimeout`, `HasRemediateAnnotation`, one deleting that keeps a `True`; not allowed, a message that says 2 unhealthy for a count of 3; no mark on any                                               |
| Check `below-the-range`   | Range `[1-2]`; one healthy target; `RemediationAllowed` `False` while its health is Healthy (SPEC-0001, R2.72)                                                                                                                                      |
| Check `range-reversed`    | Range `[5-2]`; one target past its startup timeout with no verdict; no `RemediationAllowed`                                                                                                                                                         |
| Check `no-owner`          | One target, a stand-alone Machine, `NodeDeleted` and marked                                                                                                                                                                                         |
| Check `external`          | A `templateRef`; three targets: the unhealthy one of `at-the-bound`, with both conditions, one healthy, and one past its startup timeout with no verdict, after a request already open                                                              |
| Check `own-pause`         | The annotation `cluster.x-k8s.io/paused`; `Paused` `True`, reason `Paused`, message "MachineHealthCheck has the cluster.x-k8s.io/paused annotation"; a status older than its generation                                                             |
| Check `no-targets`        | A selector that no Machine has; 0 of 0, allowed                                                                                                                                                                                                     |
| Check `not-shown`         | A Node condition whose type and status are free text, and a limit that is neither a number nor a percentage, which the cluster of the definitions accepts having no webhook; no `RemediationAllowed`                                                |
| Rule `10-logging-first`   | Drain, order -10, no `machines`, one entry of `pods` with a selector                                                                                                                                                                                |
| Rule `20-skip-monitoring` | Skip; `machines`, the selector of `at-the-bound`; `pods`, a selector and a `namespaceSelector`                                                                                                                                                      |
| Rule `30-wait-jobs`       | WaitCompleted; two entries of `machines`, one whose `clusterSelector` is `stage=production`, one whose `clusterSelector` matches no Cluster                                                                                                         |
| Rule `40-drain-rest`      | Drain, no order, no `machines`, no `pods`                                                                                                                                                                                                           |

A selector that is not valid, which the webhook refuses, has unit cases alone.

### In Freelens, on the definitions and the fixtures

In the full scope alone, in a step of its own after an apply of the fixtures
(TESTING.md, "The scopes of the integration tests"), with the namespaces of
every state selected:

- The two lists: every row as the cells say, the default order, the search by
  the name of a Machine.
- The details of every check and rule of P14, and of the checks of `no-status`,
  `paused`, `provisioning` and `remediation`, in each place, the sections equal.
- Each door of P12, there and back, by the mouse and by the keyboard; the two
  filters of P8 and the chip of P3 removed both ways.
- The restricted identity: the kind, the Machines, the Clusters refused; and the
  cluster with no definitions, or with an older version alone.
- The pass of SPEC-0007 on both pages and their details, dark and light.

### With the real project

On the demo cluster of SPEC-0002, a worker that got the pre-drain hook of the
scripts and then `cluster.x-k8s.io/remediate-machine`, as the capture of
`remediation` gives them, reads Unhealthy with `HasRemediateAnnotation` in the
details of its check within the wait of the walk, then its remediation by its
owner, which the hook holds until the scripts remove it; and a rule that the
scripts create counts the Machines it applies to.

## Pull requests

Five, each mergeable alone, in this order, after the move to `v1.15.x`
("Dependencies"). Then 1 and 2 wait for nothing else; 3 and 4 for the second
pull request of SPEC-0010, which brings `owner`. The third of SPEC-0012, which 3
needs too, comes before the move.

1. The set of P14 with its README, `HAND_WRITTEN_STATES` and what the sessions
   that select every state expect of it; the change of the model of P5 with its
   cases; the selector of P11; SPEC-0002, SPEC-0003 and TESTING.md.
2. The health checks: the model, the page and its entry (P1), the list (P2, P3)
   with a drawer of the metadata and the Status section, the reads (P13), the
   states; the README, AGENTS.md, ARCHITECTURE.md, DESIGN.md.
3. The details of a health check (P4, P6, P7) in the three places, with the read
   of one opened outside the filter (P13; "Notes and deviations", second pull
   request), the parameter `health-check` (P8), the doors of P12 that open or
   leave a check.
4. The drain rules: the model, the page and its entry, the list (P9), the
   details (P10), the parameter `drain-rule` and its read (P8, P13), their doors
   of P12, and the documents as in 2.
5. The sessions in Freelens, the walk on the real project, the entries of the
   pass of SPEC-0007, TESTING.md, TRY-IT.md, and the roadmap row Done.

Each pull request that registers a page or a panel lists it in `PENDING_VIEWS`
until 5 brings its entries (SPEC-0009, "Pull requests"), and each door comes with
its word of the walk.

## Changes to the approved specs

| Spec                 | Change                                                                                                                                                                                   | With    |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| SPEC-0002            | The sets written by hand gain that of P14                                                                                                                                                | 1       |
| SPEC-0003            | P11 gains the four outputs of P5                                                                                                                                                         | 1       |
| SPEC-0005            | P7: `selectorSelects` gains its third argument (P11). "The MachineDrainRules": settled here, a rule is no node of the tree                                                               | 1       |
| SPEC-0005            | P6: the model of the check is that of P13 (2). P17: the facts of a check become the sections of P6, its targets still links to their nodes, its template still text (3)                  | 2, 3    |
| SPEC-0008            | P2: the parameters `health-check` and `drain-rule` (P8). "The details", 3: the rows Health checks and Drain rules. "The reads" and P7: the drain rules (P13). P10: the orders 90 and 100 | 2, 3, 4 |
| SPEC-0004            | "The details": the two doors of the row "List" (P12)                                                                                                                                     | 3, 4    |
| SPEC-0007, SPEC-0009 | P10 of each: the six words of P12                                                                                                                                                        | 3, 4    |
| SPEC-0007            | P2, P6, "Safety" and "Tests": the two laps of the walk on the cluster of the definitions, with an apply of the fixtures between them, and its 50 minutes                                 | 5       |
| SPEC-0012            | "The details", 6: the trigger and the conditions of the health check of a class take the forms of P7, where it says "as written"                                                         | 3       |

In DESIGN.md, the row on the remediation template loses its "until" with 3, since
the template stays text (P7).

## Notes and deviations

Decided by the maintainer on 2026-12-25, on the three questions that the draft
of this spec asked:

- **The type and the status of a Node condition**, free text in the schema
  (F10), are shown in the form that the project asks of a Machine condition, and
  otherwise "not shown" (P7). Not taken: a count alone, as SPEC-0012 does.
- **The remediation request and its template**, objects of any provider, which
  SPEC-0005 left to this spec, are named, as text, and not read (P7): their
  content is of a kind that the extension does not know.
- **What `v1.15` changes** (F14) changes nothing here now. A target inside a
  timeout can be healthy and a completed Pod holds no drain, so the words of
  Waiting (P5) and of WaitCompleted (P10) change with it, and the message of an
  expression is free text that every view would show as the message of a
  condition: each is decided at the move to that release, when this spec is read
  again before its code.

Decided while drafting, under the delegation for M2:

- Two pages, at the next two orders of SPEC-0008, P10. With those of SPEC-0014 to
  SPEC-0016 the root entry has fourteen children: groups are for the review of M2.
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: the root holds groups since that day (SPEC-0008, P10).
- The list of the health checks has no Status column (P2), a departure from
  SPEC-0004, P7. A selector has one form (P7), in SPEC-0014 and SPEC-0015 too;
  SPEC-0009, "Words" shows the string of `status.selector` as written.
- No table of the Machines inside the details: a count and a door, as SPEC-0009,
  P10; the unhealthy targets alone are lines, since their reason is the answer.
- "Selector not valid" is words with no tone: the model has no mark for it.

Not checked while drafting: the host at `v2.2.0` against `v2.1.0`; the facts by a
run of the tests of the project, or on a cluster with an external remediation.

Decided while implementing the first pull request, under the delegation for M2:

- **The four outputs of P5** come from a third entry point of the status model,
  `healthCheckOf`, and not from `statusOf`, which every view calls for every
  object. They are codes and data; the words of P5 come with the views of the
  pull requests 2 and 3. The trigger is among them, with the count that the limit
  allows (F6), since P2, P6 and P7 all need it.
- **A target that its owner is remediating is being deleted**, and the activities
  of a Machine that is being deleted name the deletion alone (SPEC-0003, "Notes
  and deviations"): read from them, P5 would say "Not marked: the Machine is
  deleting" of it. So the Remediating of a target is read from its condition,
  by the rule of SPEC-0003, P21, and that target is Marked, by its owner.
- **A target with the condition of the other way alone**, as after a change of
  `templateRef`, is Marked by that one: P5 speaks only of a Machine with both.
- **A pause of the check and of its Cluster at once** is said of the Cluster,
  whose pause alone also stops the owners (F8). With the Cluster not read, the
  annotation of the check tells: with none, the pause is that of its Cluster,
  since there is no third source (F2). A check that still says `Paused` `True`
  under a Cluster that was read and is not paused is said to be paused itself,
  as its status says, until its next pass.
- **What `unhealthyExpressions` can turn unhealthy next** is not in the model:
  an expression can hold a duration, which the extension does not evaluate. The
  third pull request says so in the view, from the count of the expressions:
  `checksOf`, the one reading of what a check looks for, gives with it the
  startup timeout, the Machine conditions and the Node conditions, of a
  MachineHealthCheck and of the `healthCheck` of a part of a class or of a
  topology, whose `checks` have the same shape. The details of a ClusterClass
  count with it (SPEC-0012, "The details of a ClusterClass", 6 and 7), so an
  entry that the model cannot read is in no count there either.
- **The facts at `v1.15.1`**, read again once the move to it had landed: F1 to
  F8 and F14 hold. An expression that is true gives the reason
  `UnhealthyMachine`; one that names the Node is false while the Machine has
  none; and one that fails ends the pass as a trigger that is not valid does
  (F6), before `RemediationAllowed` and the verdicts
  (`cluster-api-v1.15.1:core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:118-123`,
  `:147-150`, `cel/cel.go:230-254`, `machinehealthcheck_controller.go:296-300`).
- **A trigger that no pass can read** is `limit-not-valid`, not absent: a limit
  or a range of another type, a percentage with a sign, and a range with an end
  over 32 bits, which the schema accepts and the controller fails to parse
  (`mhc/machinehealthcheck_controller.go:758-790`). The parser of the project
  would take the sign. Any other field of the wrong type reads as absent, with a
  note.
- **The threshold of the remediation of a target** is that of its Machine
  (SPEC-0003, D2), which needs `healthChecks` in the context: without them it is
  the 600 seconds of an unset startup timeout, and the outputs note it, as the
  Machine does.
- **A selector that is not a mapping**, such as a number or a list, is not valid,
  while `null` is an absent one. `selectorText` takes the words of an empty
  selector, "all" by default, since SPEC-0014 has a kind whose empty selector
  selects nothing. It joins the requirements with a comma and a space.
- **The set of P14** has a KubeadmControlPlane with one Machine that no check
  watches, so that `ControlPlaneInitialized` is `True`, without which no worker
  is judged (F4): it is the second Machine that is not of the MachineSet. The
  selector of `own-pause` takes in the Machines of `at-the-bound` too, which its
  status, older than its generation, does not name: no other set holds a target
  that a check does not count yet (P4). `range-reversed` and `not-shown`, on
  which no pass ever ended, have no `status.observedGeneration`, so they have no
  mark of an older generation.
  The checks name `Ready` `Unknown` of a Node beside `False`, and the Node of
  the unhealthy target of `at-the-bound` stopped reporting: with `Ready` `False`
  the `NodeReady` `False` that this check names too would make the reason
  `UnhealthyMachine`, and not the `UnhealthyNode` of P14.
  No worker has `UpToDate`, which Cluster API sets on no Machine of a MachineSet
  that no MachineDeployment owns, so the `upToDateReplicas` of the MachineSet is
  0 and its `MachinesUpToDate` `Unknown`. `c7fpx` is marked and not deleted,
  which on a real project lasts one pass: the README says so.
- **The rules that hold the sets together** (`test/fixture-coherence.ts`) learned
  what this set is the first to have: a Machine that an annotation keeps out of a
  check, a paused check, whose status may be older than its Machines, a trigger
  that is not valid, a healthy target with no verdict under a `templateRef`, and
  a MachineSet and a Machine that the Cluster owns itself and counts.
- **The two releases** (F14): the definitions of both accept every object of the
  set, whose statuses are those of `v1.14.4`. Two things of them are of that
  release alone: at `v1.15.1` the target of `at-the-bound` that is inside a
  timeout is healthy, so that check would have 2 healthy of 3 and
  `remediationsAllowed` 1, and each Machine with a Node would have
  `status.version` and `status.nodeInfo.runningInUserNamespace`. The README of
  the set says both, and a unit case that reads the set by the rules of
  `v1.15.1` finds no other.
- **The words that F14 left to the move**, proposed here for the pull requests
  that bring them. Waiting (P5; 3): "Waiting: starting, deleting, or with no
  verdict yet; before Cluster API v1.15, inside a timeout too". WaitCompleted
  (P10; 4): "The Pods are not evicted, and the drain waits until they are gone
  from the Node; before Cluster API v1.15, completed ones too". The message of an
  expression is shown as that of any condition (3).
- **The sessions that read every state** gain the set: the Machines are 100, of
  36 sets, and the entries of the pass on the cluster of the definitions 160.
  The seconds by which its twelve places share their 1100 (SPEC-0012, "Notes and
  deviations") hold as they are: each place ends at 1.72 times or more what the
  entries up to it take, where the unit case asks one and a half.
- **After an apply** the set does not read as at the capture: its Cluster is an
  hour old there, and the API server creates every object anew. So the four
  Machines that are not available, had a Node and are not being deleted read
  Provisioning too in a session, within their threshold, and the groups of "Why"
  and the panel of the Machines of the overview differ. The expectations hold
  both, `atCapture` on the rows of those Machines and `AFTER_APPLY` for the
  overview, and a unit case holds what the overview reads after an apply for
  every state.

Decided while implementing the second pull request, under the delegation for M2:

- **The types of the model** (P13) are those of `v1.15.1`, the release that the
  repository has moved to since the draft: they are those of `v1.14.4` with
  `unhealthyExpressions`, which an object of `v1.14` does not have.
- **The Machines of a row** (P2, P13) are those of the Cluster of the check, by
  their label, that `status.targets` names, by the one function that gives them
  to the overview too, so that a check reads the same in both. The tree keeps
  its own lookup, by the address of each target, and now asks for the label too:
  a target that lost the label of its Cluster since the last pass (F1) counted
  in the tree alone. A target whose Machine is not there counts in Targets, as
  the status says, and never in Unhealthy.
- **The outputs of P5** go through the memo of the page with the status, under
  the same key, and are computed again at the time that they name themselves,
  which can come before that of the status.
- **Targets with one count missing** reads N/A, as with no status: the cell
  gives no half of the pair. "No targets" is of an `expectedMachines` that is
  written, and 0. The two counts are read from the status, and not from what the
  health rests on, so a check that is deleting, which has no health, keeps them.
- **Unhealthy of a check with no status** reads N/A, "not written yet", as
  Targets and Remediation do, though the table of the states names those two
  alone: with neither the targets nor their number in the status, as with a
  check created paused, a 0 would say that nothing is unhealthy, and a missing
  input never turns into a zero (SPEC-0003, "States that are not the happy
  one").
- **The Clusters refused** leave out of a check, beside its pause and its link,
  the first provisioning of its Cluster, which sets the tone of the Condition,
  and its probe of the workload cluster, which marks the check as stale (F3):
  the notice names them with the words of the Machines. The notices of the lists
  of the MachineDeployments, the MachineSets and the MachinePools, whose kinds
  follow the workload cluster too, name the pause without them: that is of their
  specs.
- **An N/A in Unhealthy** sorts after every number and before a row that shows
  the spinner.
- **While an input of the model loads**, the Machines, the Clusters or the read of
  the providers, Unhealthy, Activity and Condition show the spinner. Targets and
  Remediation do not wait, since they rest on the check alone.
- **"<n> more"** (P2, F6) needs the three: Allowed, a bound under
  `expectedMachines`, and a `remediationsAllowed` that is written. 0 is shown:
  one target more that is not healthy stops remediation.
- **A trigger that is not valid beside a condition of an earlier pass** keeps
  the mark, which is what the project last wrote, with the words of
  `trigger-not-valid` before the other lines of its tooltip; without that
  condition they are the tooltip of the N/A.
- **The tooltip of Targets, of Unhealthy and of Remediation** begins with the
  text of the cell, whole, when it has lines to say, since the column can cut it;
  that of an N/A holds the reason alone.
- **Rows that tie** on Targets, Unhealthy or Remediation keep the order that the
  host gives them: P2 names no second key.
- **A `RemediationAllowed` that is neither `True` nor `False`** reads N/A, with
  the lines of the condition in the tooltip, and not "not written yet", since it
  is written.
- **What proves the group in the Custom Resources tree of the host** is the
  entry of the MachineDrainRules, since that of the MachineHealthChecks leaves
  the tree with this page (SPEC-0009, "Notes and deviations"). Once the fourth
  pull request gives the rules their page, no kind of `cluster.x-k8s.io` is left
  without one: the session then expects no entry of that group, and the other
  groups, such as `controlplane.cluster.x-k8s.io` with the
  KubeadmControlPlaneTemplates, prove that the tree is drawn.
- **The text of what the health rests on** (P6, 2), "<n> of <m> targets
  healthy", is one function, for the Status section and for the tree. A count
  that is not written is N/A in it, as the tree said before.
- **The details are short** until the third pull request: the metadata of the
  host, the Status section and the events (SPEC-0017), in the shell that the
  kinds with no whole details share. The read of a check outside the filter
  (P13) comes with the whole details, in the third pull request: until then the
  drawer of one says that its namespace is not selected. The kind has no panel
  in the details of the host yet, and its node in the tree does not change.
- **The widths of the list**: nine columns, by the method of the list of the
  Machines (SPEC-0008, "Notes and deviations", the widths of the list), then
  measured in Freelens 2.2.0, in windows 1024 and 1280 px wide: nothing scrolled
  sideways, but the number beside "Allowed" was cut at 1280 px, and at 1024 px
  "1 of 4 healthy" and "Degraded" were. At 1280 px the Remediation took the room
  of its number from the Targets and from the Unhealthy, and at 1024 px the
  Targets and the Condition took theirs from the Unhealthy. A second measure
  shows the three whole there; at 1024 px the number beside "Allowed" stays cut,
  and the tooltip of its cell carries it. The bases add up to 63.15em, for the
  63.3em of a window 1280 px wide, and the minimums to 44.4em, for the 44.4em of
  one 1016 px wide.

Decided while implementing the third pull request, under the delegation for M2:

- **The three groups of P4** are written with this pull request, in
  `src/common/views/health-check-targets.ts`: the first two needed none of them.
  A target is found by its name and its namespace alone, so one that lost the
  label of its Cluster, or that carries an annotation of F1, is still a target.
  A selector that is not valid gives neither Skipped nor Not yet in, and leaves
  the targets.
- **A target with no Machine** is text with why under Watched. With the Machines
  not read, the page and the panel name no target and say "Not read." with the
  permission, while the tree keeps each name, since its row Watched is made of
  the names.
- **The row Health checks of a Machine** (P12) is on the page and in the panel.
  In the tree the section Place is that of the node (SPEC-0008, P1), and does
  not gain it.
- **"also watched by" and the row Health checks** follow `status.targets`, as
  P12 says, and never the selector. In the tree another check is a link to its
  node, or text.
- **The outputs of P5 in the tree** are computed when its section is drawn, with
  the clock of the section: the tree computes its nodes again at the times of
  the status alone, and a time of Next would stay ahead after it had passed.
- **Waiting** has the words that the first pull request proposed, true on both
  releases. Under Next, a note counts the `unhealthyExpressions`, which the
  extension does not evaluate; section Checks counts them too, and shows none.
- **A count of 1** has its words in the singular, in the list too, as "1 of 3
  targets is not healthy" and "1 target already marked is not held back by
  this".
- **The health check of a class** has no count of targets, so its percentage
  reads "at most 40% not healthy", and a trigger that is unset has no row, as
  before. In a MachineHealthCheck it reads "no limit (100%)" (P7).
- **The filter by a check** (P8) is `src/common/views/object-filter.ts`, a table
  that the drain rules join with a row, with the words of the filter by owner.
  The filters by Cluster, by owner and by check hold together.
- **The door "n MachineHealthChecks"** (P12) is in the row "List" of the
  Workers, after that of the MachinePools, and is left out at 0. It counts the
  check of the control plane too, so a Cluster whose only check is that one has
  the section for the door.
- **The view of one object** that the MachineDeployments and the MachineSets
  share (`replica-details.tsx`, `replica-details-drawer.tsx`; SPEC-0009, P7)
  serves this kind, which names no template to read.
- **The path of Set by** (P6, 3) names a MachineDeployment as
  `spec.topology.workers.machineDeployments[name=<name>].healthCheck`, not by
  its index, which changes when the list does.
- **A range that ends before it begins** is of the form of P7, so the row
  Trigger shows it as it is written, and Held back says that remediation never
  starts. So is one with an end above 32 bits, which the project cannot read:
  Held back then says that the limit is not valid. The output of P5 for a
  trigger that is not valid says which of its two members it is, and holds the
  two numbers of such a range.
- **The line on the targets already marked** (P5) is left out also with the
  Cluster not read, since a pause of it, which stops the owners too, is then not
  known. While the Clusters load, Held back does not say that the Cluster was
  not read.
- **A check with no status** has no section Unhealthy targets, since no pass has
  judged a Machine; Unhealthy reads N/A, as in the list. While the Machines are
  not read, the section and the row say why, whatever the status holds.
- **Set by** (P6, 3) reads "Not found." for a Cluster that is not in a namespace
  that was read. A check with the label of F9 whose selector names no part,
  which no topology writes, has the words of the other kinds, "managed by the
  topology of its Cluster", in the row Topology, and no row Set by.
- **A selector that is not valid** (P7) reads "not shown: not a valid selector",
  for which the spec had no words.
- **The Machines not read** are said once with the answer of the cluster, in the
  row Unhealthy, and again in the section Unhealthy targets. The rows Waiting,
  Next, Skipped and Not yet in read "Not read.", with why and the permission in
  the tooltip. The note of Waiting on the limit is in its tooltip too.
- **A target that the tree does not hold**, though its Machine was read, as one
  that lost the label of its Cluster, reads "No such object is in the tree of the
  Cluster." With the Machines refused, a target is still a link when another
  object of the tree names that Machine, whose node says why it was not read.
- **The words in the place of the rows** under several filters (P8) are those of
  the Cluster first, then of the owner, then of the check, each once the one
  before could give a row. With no row, while the checks load or are held back,
  the header shows no count of 0. A cluster that serves no MachineHealthChecks
  has none, so the page says that the check has no Machine, as the filter by a
  MachineDeployment does where no MachineSet is served.
- **The condition of a line of Next** takes the forms of P7 too, since its type
  is what the user wrote in the check.
- **The words of By and of a request** (P6, 5 and 6) take the lines that they
  need. Each holds names of any length, and the host cuts a text with a tooltip
  at the end of its line.
- **A trigger that is not valid** ends each pass before a verdict is written
  (F6), so a count of 0 would say of a target past its timeout that nothing is
  unhealthy. While `currentHealthy` leaves a target that is not healthy and no
  target has a verdict that is `False`, Unhealthy reads N/A in the list (P2) and
  in the details (P6, 4), "the check fails before it writes a verdict", and the
  section Unhealthy targets (P6, 5) "No verdict: the check fails before it writes
  one." in the place of "No target is unhealthy." With every target healthy, 0
  and that sentence stay.
- **The line on the targets already marked** (P5) is left out also while the
  workload cluster cannot be reached, which corrects the condition that P5 gives
  it: that cause holds back more than the check. The pass of a
  KubeadmControlPlane ends in an error before it remediates
  (`cluster-api-v1.15.1:controlplane/kubeadm/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:508`,
  `:539`, `:1126`; at v1.14.4 `:486`, `:515`, `:1068`). A MachineSet still
  deletes a marked Machine, but the drain of its Node needs a client of the
  workload cluster
  (`cluster-api-v1.15.1:core/reconcilers/machine/machine_controller.go:895-898`),
  so the line would promise too much there too.
- **The row Next without the Cluster** (P6, 4) reads "Not read.", or "Not
  found.", with why in the tooltip, and the spinner while the Clusters load,
  since the model then does not know what can be next, which is not that nothing
  is. It is left out as before when every target is unhealthy already, or there
  is none, and when the check judges no target whatever its Cluster says: its
  trigger is not valid, or its own annotation pauses it. The states above did
  not name this row for the Clusters refused.
- **The check of "Safety"** keeps, for the modules that read the cluster for
  these views, the rule that they name no remediation template and no Node. The
  modules of the texts of the details must name both, to say what is not read,
  so they have another: they name no Secret and no Pod, and import nothing that
  makes a read.

Not checked in this pull request: the details in Freelens, whose sessions are
the fifth, so whether the panel repeats a column that the host prints from the
definition of the kind.

Decided while implementing the fourth pull request, under the delegation for M2:

- **WaitCompleted** (P10, 2) has words that hold on both releases, and not those
  that the first pull request proposed: at `v1.15` a Pod that has completed no
  longer holds the drain (F14), so the Pods "complete or are gone from the
  Node", and before it the completed ones must be gone too. The line on its
  order says that the Pods of an order above 0 "wait for these", which does not
  say until when. The text of P10 has them.
- **Which selectors make a rule not valid** (P11): the four of a rule, those of
  its Machines, of their Clusters, of its Pods and of their Namespaces, since
  the project checks them all, in every rule of the namespace, before it drains
  a Machine (F12). A rule with one of them applies to no Machine in the views.
- **The Clusters not read** leave with no number every rule that names its
  Machines, and the row Applies to of every rule "Not read.", also of one that
  asks no label of a Cluster: the row counts the Clusters and names them. The row
  Drain rules of a Machine is not read only when a rule that selects the Machine
  asks a label of its Cluster. Under the filter of P3 the page then says that the
  Clusters were not read, so that it does not know which rules apply.
- **A rule that applies to no Machine** says so in "Tried before this rule",
  "None: this rule applies to no Machine", since no drain tries it, first or
  later.
- **The notice of a selector that is not valid** (P10, 6) stands before the
  metadata, which are first otherwise, and the rows Applies to and "Tried before
  this rule" then read "Selector not valid".
- **The row Drain rules of a Machine** (P12) says, while a rule of the namespace
  has a selector that is not valid, that the drain of the Machine fails, with a
  link to each such rule, and then the rules that apply, with nothing after the
  first when none does. The annotation of F12 comes before all, also before the
  read of the rules, since a Machine that is not drained asks no rule, and it
  counts by its presence, whatever its value, as in the project. As the row
  Health checks, it is on the page and in the panel, and not in the tree.
- **The filter by a rule** (P8) whose selector is not valid says so, and that the
  drain fails. With the Clusters not read, a rule that selects a Machine and asks
  the labels of its Cluster says that they could not be read; a rule that asks
  none lists its Machines and counts them, since no Cluster changes them. While
  the rules, the Machines, or the Clusters that such a rule asks load, the page
  shows the spinner, and never that there is no Machine. The selector is said
  before the Clusters are read, since no label of a Cluster changes it. Beside
  the other filters the words of the Cluster, of the owner and of the health
  check come first, in this order, when one of them alone tells why there is no
  row.
- **An empty list** says "Every Pod that a drain evicts has the order 0" under the
  chip of a Cluster too, as the table of the states says, once the page read the
  rules and the Cluster.
- **"Machines" with no number** (P9) stays a door, since the page of the Machines
  says what is missing. Its tooltip names the read that failed once it ended, and
  says no reason while it loads.
- **An order that is not a whole number**, which the schema refuses, reads N/A
  with "not a whole number". A negative one is an order like the others. With no
  behavior of F11 the Order is N/A too, and Behavior says why.
- **Deleting in the details** stands beside Behavior, as in the list: a kind with
  no status has no section Status (SPEC-0003, P16). In the list the behavior
  stood on the baseline, off the line of the mark: since the small corrections
  at the end of M2 it stands at the middle, as the marks do (decided under the
  delegation for M2). The page holds the read of the providers (P13) as every
  list does, and hands the model nothing of it, since the model of such a kind
  takes nothing from it.
- **A rule is of no Cluster**, so the view of one object that the kinds with
  replicas share (`replica-details.tsx`) no longer asks for the Cluster of its
  object, and without one opens no node of a tree.
- **The reads say what is missing, each by its own words**: the MachineDrainRules
  over the list of the Machines, and the Clusters and the Machines over the list
  of the rules, have a sentence of their own in `read-state.ts`. The kind is not
  among those of the context of the model, so neither the page of the Clusters
  nor the tree reads it.
- **The page of the Machines has one store more** for the budget of its watches
  (SPEC-0004, P19), so fewer namespaces chosen one by one reach it.
- **The Custom Resources tree of the host** has no group `cluster.x-k8s.io` any
  more, as the second pull request foresaw, and the session of the Clusters
  expects that. The entries of the KubeadmControlPlaneTemplates, of the
  ClusterResourceSetBindings and of the IPAddresses prove that the tree is drawn.
- **The widths of the list of the drain rules** are worked out by the method of
  the other lists, then measured in Freelens 2.2.0, in windows 1024 and 1280 px
  wide: nothing scrolled sideways, but the title of the Namespace was cut at 1280
  px, beside the arrow of the default sort, and "1 selector" at 1024 px. Both
  have their room now. "All of the namespace" stays cut at 1024 px, and the
  tooltip of its cell carries it whole.

The page, the details over it, the row Drain rules of a Machine and the door of a
Cluster were looked at in Freelens 2.2.0, dark and light, over the fixtures. Not
checked in this pull request: the panel in the details of Freelens, whose session
is the fifth. The definition of the kind has the printer columns Behavior and
Order, which the host may show in its own details above the panel (SPEC-0001).

Decided while implementing the fifth pull request, the sessions, under the
delegation for M2 and not by the maintainer, each for the review of the
milestone:

- **The walk of the pass has two laps** on the cluster of the definitions, with
  one more apply of the fixtures between them. The entries of this pull request
  no longer fit with the others in the 25 minutes of one apply, as the notes of
  SPEC-0009 and of SPEC-0014 foresaw. SPEC-0007, P6 asked, for that day, for two
  invocations, each after an apply of its own: it is one session with two laps,
  since two invocations would change the command of the pass, its records, its
  report and three steps of the workflows. The session makes that apply
  itself, `pnpm e2e:fixtures:up all` in a process of its own, with the cluster
  disconnected from the frame, whose stores the writes would fill, and with its
  session of the scripts closed, since that holds the lock of the state folder.
  Before it the session checks that the first lap wrote nothing, and after it
  reads the versions again, so that "Safety" covers both laps. When the apply
  fails, the entries of the second lap are not run, with why.
- **The seconds of the laps.** The places of the first share 900 and those of
  the second 950: with the 319 of the slowest apply in CI and 15 before the
  first entry, each lap ends inside its 1500. The limit of the step is 2460: the
  two, one apply with its 15, and 240 for the start and the end. The end of a
  place is again at least one and a half times what the entries of its lap up to
  it take, and no longer 1.25 times (SPEC-0014, "Notes and deviations"). The
  seconds of the four new places are those of the ClusterResourceSets, estimates
  until a run in CI measures them.
- **The sessions of a walk of the pass** on the cluster of the definitions have
  50 minutes, no longer 25: with the walk, the apply between its laps, the
  restricted session and that of the two extensions they should take 1755
  seconds, and one and a half times that is 44 minutes. The rest is for the
  sessions of SPEC-0015. The steps and the jobs of `pre-review.yaml` have 25
  minutes more for each such walk.
- **The step of the session asks for no apply of its own.** "In Freelens, on the
  definitions and the fixtures" puts it after one: that is the apply made for the
  session of the Machines, which the steps before it read too. One more would
  cost about 5 minutes in each full run. The step can start after the 25 minutes
  of the marks, so what a clock changes is compared with the model at the times
  before and after the reading, and the walk photographs those states while they
  are young.
- **The job of the full scope** has 243 minutes: thirteen steps, whose limits add
  up to 211, and 32 beside them. The step of the new session has 600 seconds,
  and took 85 to 152 in the full runs of 2026-12-28.
- **A cluster that serves an older version alone** stays in the unit tests of the
  two pages: no cluster of the scripts serves one. The cluster with no
  definitions is seen in Freelens, on the cluster with no Cluster API.
- **The session writes nothing** on the cluster of the definitions, neither from
  the frame nor through the scripts: the sets hold every state that it reads.
- **The search by the name of a Machine** finds the checks that watch it, and no
  rule: P9 lists what the search of the rules matches, and a Machine is not in
  it. The session checks both, and a behavior for the rules.
- **Every rule is opened, not every check.** Only `health-check-states` and
  `no-status` hold drain rules, and the details of each are read. The checks of
  the sets that "Tests" does not name are read in the list alone, against the
  model. What is opened is opened in each place: the drawer, the panel of the
  host and, for a check, its node in the tree.
- **The focus as the details close** is checked on the names of both lists, which
  opened them: SPEC-0008, "Keyboard and focus" gives it back to that name, and
  asks nothing of a door that Back returns to.
- **The narrow window is 1024 px wide**, the width that the notes of the second
  and of the fourth pull request measured, beside the 1280 px of the session. In
  it the session asks that the cells that those notes leave whole are whole, and
  not the number beside "Allowed" nor "All of the namespace", which their
  tooltips carry. Of the Condition it asks for the word of the first mark, and of
  the Activity too at 1280 px: the duration after "Paused", and "stale" after a
  health, are cut at both widths, as in the list of the Machines (SPEC-0008,
  "Notes and deviations", the widths of the list), and the tooltips carry them.
- **The date of the row Created breaks at 300 px**, the least width of the
  drawer: Freelens draws the metadata of the object, as in all its details. The
  instants that the session holds on one line are those that the views write.
- **"and <n> more"** of the unhealthy targets stays in the unit tests: no check
  of the fixtures has enough of them.
- **The entries of the drain rules in the pass** have no rule of the colors and
  none of the contrast, since the kind has no status (SPEC-0007, "Notes and
  deviations").
- **The session on the real project never skips a case.** With no health check
  for the workers of `freelens-capi-md` the case of the remediation fails and
  says so, and with a drain rule already there both cases that count on none
  fail. When a check fails after the annotation, the case still removes the hook
  and waits for the replacement, ten minutes at most from the annotation, and
  takes the annotation back from a worker that its owner did not delete by then.
- **What a killed run of that session left** the next one removes before its
  first case: the rule by its name, and the hook and the annotation from the
  workers of `freelens-capi-md`. It then waits for them to run and for their
  checks to count every target healthy, ten minutes at most, and not at all when
  it finds them so.
- **The session on the real project runs last but three**, before those of the
  MachineDeployments, of the MachinePools and of the Machines: its remediation
  replaces a worker, and the sessions that write nothing read the project before
  it. Its step has 70 minutes, no longer 55, for the 15 that the remediation and
  the rest after it take at worst and the entries of the walk on the demo.
- **The restricted cases, 51 to 55**, use the namespaces of `healthy`, of
  `paused`, of `no-status` and of `health-check-states`, and no set of their own.
  Their step keeps its 1380 seconds: it took 638 with 50 cases in the full run
  of the evening of 2026-12-27, and 739 to 1341 in the full runs of 2026-12-28,
  with these and with the six of SPEC-0014 and of SPEC-0015.

Seen in Freelens 2.2.0 on 2026-12-28, on a workstation, over the fixtures:

- The session took 103 seconds and its 12 cases passed. With seven errors
  planted at once the cases that hold them failed and the others passed: a row
  of the list, the parameter of a chip, a write, and the reads of a Secret, of
  the Nodes, of a KubeadmConfig and at `v1beta1`.
- The restricted cases 51 to 55 passed and took 64 seconds.
- The panel of a rule stands above the custom resource section of the host, as
  that of every kind (SPEC-0004, P16). That section draws every printer column
  of the definition (R7.5), so the host repeats Behavior and Order there, under
  the panel and not above it.
- **The first walk stopped between its laps.** A disconnect leaves the window of
  Freelens at the address of the cluster, and going to where it is opens
  nothing: the session waited for a frame that nothing made. `openCluster`
  leaves that address first since then, and the cluster opens again in about 6
  seconds.
- **Amended by SPEC-0023**, in "The details": the two sentences on the Nodes and
  on the Pods end with "which this view does not read", since the extension now
  reads one Node of a workload cluster on a click.

The seconds of the two laps, those of the same steps in CI and those of the
session on the real project come from the first full run that has them.

Amended by SPEC-0021, in its second pull request, for the marks, for "Scope", P4
and P5: forcing and skipping a remediation are actions on the Machine, in its
details, and the pages of this spec still write nothing. The confirmation takes
two answers from this view, so that the two never disagree: `watchOf` of
`src/common/views/health-check-targets.ts` says in which of the three groups of a
check a Machine is, and `heldBackOf` of `src/common/views/health-check-details.ts`
gives the causes of the row Held back. The details of a check show what they
showed.

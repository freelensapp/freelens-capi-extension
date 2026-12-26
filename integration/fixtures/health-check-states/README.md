# The states of a health check and of a drain rule, written by hand

Nine MachineHealthChecks and four MachineDrainRules, each in a state that the
views tell apart and most of them in one that no capture holds (SPEC-0013,
P14), in one Cluster of thirteen Machines. This set is written by hand, and is
no capture: the scripts reach no workload cluster, where a kubelet stops and a
Node is deleted; nothing in the test environment remediates a Machine from
outside Cluster API; and the webhook of the real project refuses one of the
limits. "The times" lists what a real project would not hold together.

Each status is the one that the controllers of Cluster API `v1.14.4` write
for the state, each condition with its type, status, reason and message as
their code builds them, each counter as it counts them. The lines named below
are those of the sources of that release, in
`core/reconcilers/machinehealthcheck/` where a file has no folder.

It starts from the set of `without-topology`, a Cluster without a managed
topology with one control plane Machine, at Kubernetes `v1.37.0`. It takes its
objects into the namespace `freelens-capi-health-check-states`, with that name
in place of `freelens-capi-without-topology`, and every time 3521 seconds
earlier, so that the Cluster was there an hour before the time of the set. It
leaves out the MachineDeployment, the ClusterResourceSet and its binding, and
adds the label `stage: production` to the Cluster, a MachineSet of eleven
Machines, `...-workers`, and one Machine alone, `...-alone`, each Machine with
its DevMachine and its KubeadmConfig. A Machine is named below by the last
part of its name. The states of the Machines that have no Node come from the
set of `machine-without-node`, and the drain in progress from that of
`machine-states`.

## The checks

The labels `health-check` and `external-remediation` of the Machines, which
the selectors read, are put on each Machine by hand: the template of the
MachineSet has neither. Every check has a startup timeout of 600 seconds, and
every one but `not-shown` names the condition `Ready` of a Node, `Unknown` and
`False`, with a timeout of 300. Its label and its owner, the Cluster, are those that
its controller writes (`machinehealthcheck_controller.go:230-246`), and its
counts and its targets, sorted, too
(`machinehealthcheck_controller.go:268-285`).

- `at-the-bound`, a limit of 2 and 1 healthy of 3. `bk4zt` is healthy;
  `c7fpx` is `UnhealthyNode`, its kubelet having stopped, and is marked for its
  owner (`machinehealthcheck_controller.go:539-554`); `g5rnd` has `NodeReady`
  `False` since 120 seconds, which the check waits 300 seconds for, so it is
  counted in neither and keeps the `HealthCheckSucceeded` `True` of before
  (`machinehealthcheck_targets.go:400-404`). `h8wqj` has the labels of the
  selector and the annotation `cluster.x-k8s.io/skip-remediation`, so it is no
  target (`machinehealthcheck_targets.go:457-466`) and has no verdict. The
  difference between the limit and the two that are not healthy is
  `remediationsAllowed`, 0 (`machinehealthcheck_controller.go:745-754`).
- `above-the-limit`, a limit of `40%`, which is 1 of 4, and 1 healthy.
  `j2vmc` is healthy; `l6tkd` never had a Node, `NodeStartupTimeout`
  (`machinehealthcheck_targets.go:216-252`); `m9xhs` has the annotation
  `cluster.x-k8s.io/remediate-machine`, `HasRemediateAnnotation`
  (`machinehealthcheck_targets.go:81-92`); `n4bgw` is in deletion, so it is not
  counted healthy and keeps its `True` (`machinehealthcheck_targets.go:406`).
  The message says 2 unhealthy, which are those with a verdict, where the
  count is of 3 (`machinehealthcheck_controller.go:293-336`), and no Machine
  is marked (`machinehealthcheck_controller.go:347-368`).
- `below-the-range`, a range of `[1-2]` and 1 healthy of 1, `p7ldz`: with
  nothing unhealthy the range does not allow a remediation, and
  `RemediationAllowed` is `False` `TooManyUnhealthy` all the same.
- `range-reversed`, a range of `[5-2]`: each pass ends in an error after the
  counts and before any verdict (`machinehealthcheck_controller.go:285-291`,
  `775-777`). So it has its counts and its targets and neither
  `RemediationAllowed` nor `remediationsAllowed` nor `observedGeneration`
  (`machinehealthcheck_controller.go:222-224`), and its one target, `q3cyr`,
  is past its startup timeout with no verdict.
- `no-owner`, no trigger and 0 healthy of 1: `alone`, whose Node is deleted,
  `NodeDeleted` (`machinehealthcheck_targets.go:209-213`), and which waits for
  the remediation of an owner that it does not have.
- `external`, a `templateRef` and 1 healthy of 3. `c7fpx` has
  `ExternallyRemediated` beside the `OwnerRemediated` that `at-the-bound`
  wrote (`machinehealthcheck_controller.go:534-538`). `q3cyr` is past its
  startup timeout and has no verdict: the pass finds the request for `c7fpx`
  and returns before it writes the ones that follow
  (`machinehealthcheck_controller.go:471-475`). `r5snk` is healthy and has no
  verdict either: a healthy target with no request to delete is passed over
  (`machinehealthcheck_controller.go:420-428`). The template and the request,
  of a kind that no provider has, are in no file.
- `own-pause`, the annotation `cluster.x-k8s.io/paused`, and a selector that
  was changed while the check was paused. A pass that finds the pause writes
  `Paused`, with the new generation, and nothing else
  (`machinehealthcheck_controller.go:206-208`), so the rest is that of the
  selector of before, `p7ldz` alone, of the generation 1 where the object is
  at 2.
- `no-targets`, a selector that no Machine has: 0 of 0, allowed, and no
  `targets`, which an empty list leaves out.
- `not-shown`, a condition of a Node whose type and status are free text, and
  a limit that is neither a number nor a percentage. No view may show the
  three texts, `never-shown: a type`, `never-shown: a status` and
  `never-shown-limit`, which are in this check alone. The webhook refuses such
  a limit (`core/webhooks/admission/machinehealthcheck.go:152`), and the
  cluster of the definitions, which has none, takes it. Its status is that of
  `range-reversed`: the limit is read after the counts
  (`machinehealthcheck_controller.go:782-788`).

Every object is valid at `v1.15.1` too, which would write two things
otherwise. It counts a target inside the timeout of a condition as healthy
(`cluster-api-v1.15.1:core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:412-449`),
so `at-the-bound` would have 2 healthy of 3 and 1 remediation allowed; and each
Machine with a Node would have two fields more, `status.version` and
`status.nodeInfo.runningInUserNamespace`.

## The drain rules

A MachineDrainRule has no status. `10-logging-first` drains the Pods of its
selector before the others, at the order -10, on every Machine;
`20-skip-monitoring` skips those of the namespace `monitoring` on the Machines
of `at-the-bound`; `30-wait-jobs` waits for the Pods of a Job on the Machines
of the Clusters with `stage: production`, which is this one, and with
`stage: staging`, which is none; `40-drain-rest` names no Machine and no Pod,
so it applies to all.

## The MachineSet and the Cluster

- The MachineSet has the Cluster for its owner, since no MachineDeployment has
  it (`core/reconcilers/machineset/machineset_controller.go:523`), and no
  worker has `UpToDate`, which Cluster API leaves to whoever made a MachineSet
  or a Machine of its own
  (`core/reconcilers/machine/machine_controller_status.go:658-671`). So
  `upToDateReplicas` is 0 and `MachinesUpToDate` is `Unknown`, and in the
  Cluster `WorkerMachinesUpToDate` too.
- Its counters: 11 replicas, 5 ready and 5 available
  (`core/reconcilers/machineset/machineset_controller_status.go:78-109`). The
  deprecated ones are 7, because they count the Nodes that are ready
  (`core/reconcilers/machineset/machineset_controller.go:1505-1541`), with
  those of `m9xhs` and of `n4bgw`.
- `Remediating` is `True` with the one Machine that is marked for it, `c7fpx`
  (`machineset_controller_status.go:343-390`); that of the Cluster has `alone`
  too.
- The counters of the workers of the Cluster are those of the MachineSet and
  of `alone`, 12 desired and 12 there, 5 ready and 5 available
  (`core/reconcilers/cluster/cluster_controller_status.go:208-309`).

## The times

Every time is written as its offset from `2026-01-01T00:00:00Z`, as in every
set of the fixtures. Before it:

- 3000 seconds, nine Machines of the MachineSet and `alone` are created; 2400,
  the checks and the rules; 900, the MachineSet scales up to eleven, with
  `l6tkd` and `q3cyr`;
- 602 seconds, the infrastructure of `q3cyr` is ready, late, so that its
  startup timeout passed 2 seconds before the time of the set; 600, `m9xhs`
  has its annotation, and `above-the-limit` is no longer allowed;
- 420 seconds, the Node of `alone` is gone; 303, the kubelet of `c7fpx` stops,
  so its verdict and its marks came 2 seconds before the time of the set; 300,
  `own-pause` is paused; 284, the verdict of `l6tkd`;
- 120 seconds, the Node of `g5rnd` is not ready, so its timeout passes 180
  seconds after the time of the set; 60, `n4bgw` is deleted, and its drain
  waits.

What a real project would not hold for longer than a moment:

- `c7fpx` marked for its owner and not in deletion. The MachineSet deletes it
  in the pass that finds the mark
  (`core/reconcilers/machineset/machineset_controller.go:1615-1803`).
- The verdicts that are to come. The unit tests read every set again 1801
  seconds after its time, when `g5rnd` would have its own.

The other changes of a capture are those of `without-topology`: what the API
server adds is left out, what the machine that ran the capture tells of itself
is written with the same made up values, and what SPEC-0001 A3 forbids showing
is not there. A new capture of `without-topology` does not change this set.
`pnpm e2e:fixtures:up health-check-states` applies it to the cluster of the
definitions, and `pnpm e2e:fixtures:check health-check-states` applies it,
reads it back and compares it with its files.

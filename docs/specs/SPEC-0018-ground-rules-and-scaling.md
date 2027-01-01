# SPEC-0018: Ground rules of the actions, and scaling

- **Status:** Approved
- **Milestone:** `M3` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.15.1`, commit
  `b56eefae9e83115018d55dcd0e449a9322545f92`, and `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, for what differs
- **Freelens:** 2.2.0, tag `v2.2.0`, commit `29ebe74`
- **Dependencies:** [SPEC-0001](SPEC-0001-reconnaissance.md) (A1, A3, A7, A11
  to A14), [SPEC-0003](SPEC-0003-status-model.md),
  [SPEC-0004](SPEC-0004-clusters.md), [SPEC-0005](SPEC-0005-cluster-tree.md),
  [SPEC-0009](SPEC-0009-machine-deployments-and-machine-sets.md) to
  [SPEC-0012](SPEC-0012-cluster-classes.md),
  [SPEC-0028](SPEC-0028-other-control-plane.md)
- **Approval:** Approved on 2026-12-28 under the maintainer's delegation for the
  work inside M3, given that day on the terms of the one for M2, after two
  independent reviews applied in full and a last review; G5, that there is no
  write mode, by the maintainer directly. The spec as drafted at that date, G1 to
  G12 and P1 to P11 included, with what was measured the same day

This feature writes to the cluster. The rules G1 to G12 bind every action of M3:
SPEC-0019 to SPEC-0026 cite them by their letter and say only what they add.

## Goal

Who reads "3 Machines" in the details of a worker pool can ask for 5 in ten
seconds, in the place where the number is written that lasts, and knows before
the click what is written, what happens then, and who may change it again.

## Upstream reference

A functional reference only: no code, style or text is copied. `clusterctl` has
no command to scale. The book scales a MachineDeployment and a
KubeadmControlPlane with `kubectl scale`, and a managed topology with a JSON
patch of the Cluster by index
(`docs/book/src/user/guide/lifecycle/scaling.md:33,58,94-99`;
`docs/book/src/user/guide/configuration/cluster-class/operate-cluster.md:81,156`).
The same field is written here, with the guards of G2.

## Scope

Included:

- the ground rules, the one module that sends the writes, the shared
  confirmation, and what the README, AGENTS.md and the check of Safety gain;
- scaling one KubeadmControlPlane, MachineDeployment, MachineSet, MachinePool,
  or control plane of another provider that has the replicas of the contract,
  through the topology when it sets the number.

Excluded, and where it goes:

- every other action: SPEC-0019 to SPEC-0026; choosing which Machine goes
  first: SPEC-0021;
- several objects in one action, and an action on a row of a list (G11);
- the bounds of an autoscaler, and turning a number that the topology leaves
  unset into one that it sets, or back: an edit of the topology, which clearing
  makes dangerous (F9);
- the Machines of a TenantControlPlane, and anything in a workload cluster.

## The host and the project, as read

Each fact was read in the sources. What follows "Measured" was also tried on
2026-12-28, on the real project of the test environment: Cluster API `v1.15.1`
with its development provider, an API server `v1.37.0`, and the requests of the
frame sent by hand. Paths of the project are at `v1.15.1`; `freelens:` is the host at
2.2.0, with `core/` for `packages/core/src/` and `utility/` for
`packages/utility-features/`. "Inference" marks what no line says.

### The host

- **H1.** `Renderer.K8sApi.KubeJsonApi.forCluster(<id>)` gives a client of any
  path, with a query and headers of the caller; `create`, `update` and `patch`
  of a `KubeApi` send no query, so no dry run
  (`freelens:utility/kube-api/src/kube-api.ts:785-829,865-901`;
  `freelens:utility/json-api/src/json-api.ts:332-389`).
- **H2.** The default client of the frame shows every 403 by itself; a client of
  `forCluster` shows nothing
  (`freelens:core/renderer/k8s/api-kube.injectable.ts:31-38`;
  `freelens:core/common/k8s-api/create-kube-json-api-for-cluster.injectable.ts:22-31`).
- **H3.** A refused write rejects with an object that is no `Error`: its
  `toString()` has the message of the API server and `K8sApi.getStatusCode()`
  its code, `undefined` with no answer
  (`freelens:utility/json-api/src/json-api.ts:227-302,464-492`).
- **H4.** The proxy of the host sends nothing twice, ends a request that is idle
  for 30 seconds, and answers 500 when it loses the API server: after no answer,
  a 5xx or a 2xx whose body does not parse, the write may have been applied
  (`freelens:core/main/freelens-proxy/freelens-proxy.ts:427-431,654-665`).
- **H5.** `ConfirmDialog` closes when its `ok` settles, on a failure too, and
  shows the refusal of an API as "Unknown error"
  (`freelens:core/renderer/components/confirm-dialog/confirm-dialog.tsx:72-93`).
- **H6.** `Dialog` closes on Escape, on a click outside and on any change of the
  address of the frame; it has no role, no trap and no return of the focus
  (`freelens:core/renderer/components/dialog/dialog.tsx:85-160`).
- **H7.** `clusterFrameComponents` of an extension are mounted once in the frame
  of a cluster, outside its pages
  (`freelens:core/extensions/lens-renderer-extension.ts:64`).
- **H8.** A `Button` that is `waiting` still answers the keyboard, and a
  `disabled` one has no focus and no tooltip by default
  (`freelens:packages/ui-components/button/src/button.tsx:30-66`).
- **H9.** The host gives an extension no question "may I?": it is a POST of a
  `SelfSubjectAccessReview`. The API server knows the user of the kubeconfig,
  whose name the host gives to nobody, and records a write of the frame under
  the field manager `Freelens`
  (`freelens:core/main/freelens-proxy/user-agent.ts:8-29`). Measured: a denial
  comes with no reason, and a mistake in the group, in the resource or in the
  namespace is answered as a missing right is.
- **H10.** `Renderer.Catalog.getActiveCluster()` gives the id and the name of
  the cluster of the frame
  (`freelens:core/extensions/renderer-api/catalog.ts:130-146`).

### The API server

- **K1.** A JSON patch whose `test` fails answers 422 with a generic sentence,
  the code of a refusal by a webhook too, which can also be a 403; an index past
  the end of a list answers 422 as well. A `test` with null passes on an absent
  field (Kubernetes v1.35.0,
  `staging/src/k8s.io/apiserver/pkg/endpoints/handlers/patch.go:393-415`).
  Measured: that 422 is the same, to the byte, whichever operation failed, with
  the reason `Invalid` and empty `details`, while a refusal by the schema or by a
  webhook names the object and its causes there; and a `test` with null fails
  when the parent of the field is absent too.
- **K2.** A stale `metadata.resourceVersion` answers 409. It changes at every
  write of a status, and the controllers of Cluster API write the status of
  these objects often. Measured: the 409 comes from a version in the body of the
  patch, while a `test` of it answers the 422 of K1.
- **K3.** A merge patch replaces a list whole: one item of
  `machineDeployments` sent alone deletes the others
  (`docs/book/src/reference/versions.md:132-133`).
- **K4.** A definition with a scale takes only a whole number from 0 to
  2147483647 in its replicas
  (`staging/src/k8s.io/apiextensions-apiserver/pkg/registry/customresource/validator.go:131-147`).

### The project

- **F1.** A PATCH of `spec.replicas` on the object and one on its `scale` do not
  meet the same webhooks. On `scale` the KubeadmControlPlane alone has one, and
  it skips the rule on `maxSurge` (F3); the other kinds have none
  (`core/webhooks/admission/machinedeployment.go:58-59`, `machineset.go:60-61`,
  `machinepool.go:52-53`;
  `controlplane/kubeadm/webhooks/admission/kubeadmcontrolplane.go:59-60`,
  `kubeadmcontrolplane_scale.go:44-79`). Measured: a number that the
  KubeadmControlPlane refuses is a 422 with its causes on the object, and on
  `scale` a 403, the code of a missing permission.
- **F2.** A KubeadmControlPlane refuses 0, and an even number unless its etcd is
  external (`kubeadmcontrolplane.go:263-287`). This extension never reads the
  field that tells the etcd (SPEC-0011; `read-only.test.ts`).
- **F3.** It refuses fewer than 3 while its `maxSurge` is 0
  (`kubeadmcontrolplane.go:356-367`).
- **F4.** The webhook of the Cluster reads no `topology.controlPlane.replicas`:
  a number that the KubeadmControlPlane refuses is accepted there. The
  controller of the topology then fails, `TopologyReconciled` turns False with
  `ReconcileFailed`, and the workers, which come after, are not reconciled
  either (`core/webhooks/admission/cluster.go:1616-1671`;
  `core/reconcilers/topology/cluster/reconcile_state.go:88-116`). Measured: the
  condition turns after 0.3 seconds, the Cluster reads not Available with the
  words of the webhook, and a worker pool scaled by the same request waits until
  the number of the control plane is put back.
- **F5.** A dry run of the Cluster runs its two webhooks and gives back the
  defaulted Cluster, and nothing of what the topology would then change
  (`core/webhooks/admission/cluster.go:71-72`;
  `core/reconcilers/topology/cluster/cluster_controller.go:401-410`). Measured:
  the answer differs from the object by the number and by `metadata.generation`
  alone.
- **F6.** A dry run of `spec.replicas` on the control plane itself meets the
  webhook that would refuse the topology later (F4); its webhooks have
  `sideEffects=None`. Measured: 2 and 0 are refused there in the words that the
  topology then gives, while the dry run of the Cluster takes them.
- **F7.** The Cluster refuses the replicas of a MachineDeployment that carries
  an autoscaler annotation, in the topology or in its class; of a MachinePool it
  does not (`core/webhooks/admission/cluster.go:1627-1669`).
- **F8.** The topology puts back a number that it sets, at once, and leaves
  alone one that it does not set
  (`exp/topology/desiredstate/desired_state.go:440-447,1094,1443`;
  `docs/book/src/user/guide/lifecycle/scaling.md:94-96`). It holds a new number
  while the object waits for an upgrade, one that is deferred included, which
  waits until somebody lets it go on
  (`reconcile_state.go:333-338,731-740,1023-1028`;
  `desired_state.go:1139-1143,1476-1480`). Measured: a number that it sets,
  written on the MachineDeployment itself, is put back after one to three
  seconds, and that is not without harm: from 1 to 0, the one running worker was
  deleted meanwhile. So P3 never writes there. A control plane that carries the
  annotation of a pause is the exception: no change of it makes the topology
  look at it (`controllers/external/tracker.go:59-64`), and a number written
  there can stay until the pause ends.
- **F9.** Removing `replicas` from a MachineDeployment, a MachineSet or a
  MachinePool sets 1, unless both autoscaler annotations are there
  (`core/webhooks/admission/machinedeployment.go:361-431`).
- **F10.** A MachineDeployment brings a MachineSet that it controls back to its
  own number
  (`core/reconcilers/machinedeployment/machinedeployment_rollout_rollingupdate.go:316-363`).
- **F11.** The control plane adds or removes one Machine at a time, while the
  others are healthy and after a rollout has ended, which takes the new number;
  it takes a Machine marked to go first, else the oldest in the failure domain
  that has most
  (`controlplane/kubeadm/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:512-610`,
  `preflight.go:62-207`, `scale.go:225-243`). It does neither, but for its first
  Machine, while it waits for an upgrade: the topology asks for a version that it
  has not got, and that of the step in the annotation
  `topology.internal.cluster.x-k8s.io/upgrade-step` of the Cluster, if any, is
  another one too (`preflight.go:69-98`).
- **F12.** A MachineSet creates or deletes all the missing or exceeding Machines
  together, and a MachineDeployment that scales down does not look at
  `maxUnavailable`; a rollout goes on with the new number
  (`core/reconcilers/machineset/machineset_controller.go:1076-1200`;
  `machinedeployment_rollout_rollingupdate.go:294-365`). The order: marked to go
  first, updating in place, unhealthy, then `spec.deletion.order`
  (`machineset_deletion_order.go:47-191`). While one of its checks fails, a
  MachineSet creates none, tries again, and says why in its own `ScalingUp` alone
  (`machineset_controller.go:1052-1075`, `machineset_preflight.go:48-285`). They
  fail while the control plane that its Cluster names waits for an upgrade, as in
  F11; while that is provisioning, which is to report no version yet, or
  upgrading; and for its own version beside that of the control plane: any other
  one with a topology; with one or without, one of another minor with a
  `KubeadmConfigTemplate`, one of a higher minor, and one more than 3 minors
  behind. The annotation `machineset.cluster.x-k8s.io/skip-preflight-checks`, on
  it or else on its bootstrap template, turns off those that it names, or `All`.
  Measured: `ScalingUp` holds only until the Machine objects exist, about three
  seconds, and for the minute that follows the counters and `Available` alone
  say that a Machine is missing; `ScalingDown` holds until the Machine is gone.
  The order above is that inside one MachineSet. When a MachineDeployment has
  Machines of more than one, which of them loses some is decided before it, and
  no mark counts there: the older ones, the oldest before the others
  (`machinedeployment_rollout_rollingupdate.go:367-508`;
  `machinedeployment_rollout_ondelete.go:82-147`), or the largest while the
  rollouts are paused under `RollingUpdate` (F13).
- **F13.** `spec.paused` of a MachineDeployment stops its rollout, but for its
  last step, and its scaling under `OnDelete` alone. A MachineSet that alone asks
  for Machines gets the number whole, and with none that does the current one, or
  else the newest (`machinedeployment_sync.go:126-139`). Once the current one asks
  for the number, with all its Machines available, the older ones go to 0,
  whatever the strategy (`:141-150`): a rollout that is paused then still ends.
  With several, under `RollingUpdate`, what they ask for together is brought to
  the number and `maxSurge`, or to 0 for a number of 0, and the whole difference
  goes to the largest, of two as large to the newer when it grows and to the older
  when it shrinks (`:152-222`). The share of each by its size, which the project
  computes first, is always nothing: it compares the number of now with an
  annotation that the same pass has just written from it
  (`machinedeployment_rollout_planner.go:211,237,366`;
  `mdutil/util.go:190-191,306-326`). So one that is paused between two steps rests
  at its number and `maxSurge`, and a higher number can make Machines of an older
  MachineSet, which the resume replaces. Under `OnDelete` several get nothing: the
  number waits for the resume. There an older MachineSet makes no Machine either:
  when it alone has Machines a lower number is carried out at once, and a higher
  one waits too
  (`machinedeployment_rollout_planner.go:246-254`;
  `mdutil/rollout_planner.go:73-84`). The resume then lowers the older ones, or
  raises the current one (`machinedeployment_rollout_ondelete.go:70-147`).
  `spec.paused` of the Cluster, or the annotation `cluster.x-k8s.io/paused` on
  the object, stops both the rollout and the scaling, whatever the strategy: the
  write is accepted, and waits. That annotation on the Cluster stops its topology
  alone, not the objects (`util/paused/paused.go:94-115`;
  `core/reconcilers/topology/cluster/cluster_controller.go:315`). Measured: a
  number written while `spec.paused` of the Cluster holds stays without effect,
  and goes on by itself one second after the end of the pause. While the rollouts
  alone are paused no MachineSet is made for a new template
  (`machinedeployment_sync.go:50`; `machinedeployment_rollout_planner.go:185-188`),
  so a Machine that is made then has the version of the MachineSet that makes it,
  and it is that version that the checks of F12 compare.
- **F14.** The Node of a Machine that goes is drained first, with no limit of
  time unless `spec.deletion.nodeDrainTimeoutSeconds` sets one
  (`api/core/v1beta2/machine_types.go:534-545`).
- **F15.** The infrastructure provider resizes a MachinePool, and nothing in the
  core says which instance goes; `replicas-managed-by` marks one that is scaled
  from outside, and refuses no write
  (`core/reconcilers/machinepool/machinepool_controller_phases.go:86-106,416-423`).
- **F16.** A control plane of another provider need not have replicas; one that
  has them has `spec.replicas` and the scale subresource
  (`docs/book/src/developer/providers/contracts/control-plane.md:64,298-359`).
  Its refusals are its own, and its API group can be any (`:92-105`).

## User scenarios

1. **A worker pool of a topology.** Given a MachineDeployment whose topology
   sets 3, when the user presses Scale in its row Desired, types 5 and presses
   Enter, then one PATCH of the Cluster sets 5 in the entry of that
   MachineDeployment, the confirmation closes, a notification says that 5 were
   asked, and the row Desired ends in "which asks for 5" until the
   MachineDeployment has the number.
2. **A pool that nobody else scales.** Given a MachineDeployment with no
   topology and 5 replicas, when the user types 3, then the confirmation says
   that 2 Machines are deleted together, each after its Node is drained, and
   that they do not come back; one PATCH of the MachineDeployment follows.
3. **A control plane of a topology, with a number that the project refuses.**
   Given 3 control plane Machines with their own etcd, when the user types 4,
   then the confirmation shows the words of the KubeadmControlPlane, its button
   stays off, and the Cluster is not written.
4. **A refusal.** Given a policy of the cluster that refuses 7, when the user
   confirms 7, then the confirmation stays open with 7 in its field and the
   words of the API server, and the object still has its number.
5. **No permission.** Given a user who may only read, when they press Scale,
   then the confirmation says which permission is missing, its button is off,
   and nothing is written.
6. **The number changed meanwhile.** Given a confirmation open on 3, when
   somebody else sets 4, then the button turns off and the confirmation says
   that the number is now 4; after "Use 4" the user can confirm 4 to 5. The same
   when the change comes while the request travels.
7. **A paused Cluster.** Given a Cluster with `spec.paused`, when the user opens
   Scale, then the confirmation says that the number is written and nothing
   moves until the pause ends.
8. **A MachineSet of a MachineDeployment.** Given one, when the user reaches its
   Scale, then it is off and says that its MachineDeployment sets the number
   back, and the row links to that MachineDeployment.

## Requirements

### The ground rules of every action

The words below are final. The checks are in "Tests".

| Rule                            | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Why                                                                                    | Check                  |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------- |
| **G1, one request**             | An action sends the writes that its confirmation lists, in that order, and no other: one PATCH, DELETE or POST wherever it can be one. Nothing is sent again by itself. A write that would change nothing is not offered                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | One request leaves the object as it was or changed; two can stop between them          | U1, D1                 |
| **G2, never over what changed** | A PATCH of a value that the confirmation shows is a JSON patch whose first operations are a `test` of `metadata.uid`, of what places the field (the name of an item of a list) and of the value shown, null for one that is not set. After a 422 the module reads the object once and tells a change from a refusal. A change of the value while the confirmation is open turns its button off until the user takes the new value. A DELETE carries `preconditions.uid`. An action whose proof is another says it in its spec                                                                                                                                                                | A number that somebody set a moment ago is not lost                                    | U1, U2, U4, D3, D4     |
| **G3, the owner of the field**  | What a managed topology sets is written in `Cluster.spec.topology` (SPEC-0001, A11). The confirmation names who else writes the field and can change it again: the topology, a controller, an autoscaler, and the last manager of the field in `managedFields` when it is neither of the project (`manager`, or a name that starts with `capi-`), nor `Freelens`, nor one whose name starts with `kubectl`                                                                                                                                                                                                                                                                                   | A number that is put back a minute later looks like a defect                           | U3, D2                 |
| **G4, the confirmation**        | It names the kind, the object, its namespace, its Cluster and the management cluster; lists each write as its verb and its object, and for a PATCH its field and the value before and after; says what the controllers then do in words that need no knowledge of the project; and says what is not undone. Before it is confirmed nothing is written. The name of the object is typed for what takes away a workload cluster, a Machine that the user picked, the last instances of a part, or a member of a control plane                                                                                                                                                                  | Who confirms knows what they confirm                                                   | U2, U4, D1, D6         |
| **G5, no switch**               | There is no write mode to turn on. A write goes out with the rights of the user, as those of the host do                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | The host offers Edit on the same objects with no switch, and the API server decides    | D5                     |
| **G6, the permission**          | As a confirmation opens, the API server is asked whether the user may do that verb on that resource, in that namespace and, when the request has one, on that name. A denial turns the confirming button off and says which permission is missing. No answer in 5 seconds, or a question that is itself refused, leaves it on, and the refusal of the write is shown                                                                                                                                                                                                                                                                                                                         | Asked as details open, it would be a POST for every object that somebody only reads    | U1, U4, D5             |
| **G7, after the write**         | No view changes by itself: it shows what the cluster says. A write that was accepted closes the confirmation and gives one notification of the host, in words of asking and not of having done. Any other outcome stays in the confirmation, with what was typed and the message of the API server as it came, and gives no notification; when the user closed the confirmation meanwhile, it is the notification. "Nothing was written" is said only of a refusal (4xx): after any other end that is no success the module reads the object once and says what it found                                                                                                                     | The outcome is told once, and never better than it is                                  | U1, U2, U4, D1, D3, D4 |
| **G8, one module**              | Every write, dry run and question of G6 goes through `src/renderer/writes/cluster-writes.ts`, which sends only what its closed list holds, by verb, resource and field. The check of Safety, `src/renderer/read-only.test.ts`, allows writes there alone, compares the list with one written by hand in the test, and is seen failing                                                                                                                                                                                                                                                                                                                                                        | A write that nobody listed fails a test before it reaches a cluster                    | U1, U5                 |
| **G9, never**                   | A `status`, a finalizer, an annotation that turns off a check of a webhook or a preflight check, a request to any cluster but that of the frame (but the GETs of SPEC-0023), so none to a workload cluster through its kubeconfig, a Secret but in SPEC-0022, a `force`, a merge patch that holds a list                                                                                                                                                                                                                                                                                                                                                                                     | SPEC-0001, A3; K3                                                                      | U5                     |
| **G10, the dry run**            | A request is first sent with `dryRun=All` when the API server would accept a write that the project refuses or changes later, or when its answer holds what the confirmation must show. It goes to the object whose admission decides, which can be another than the one that is written, and the confirmation says that it is a check. G6 is asked for it too: denied, it is not sent. A 400, a 422, or a 403 to who has the permission is a refusal and turns the button off, with its words; everything else that is no success, no answer in 5 seconds included, reads "Not checked", with why, and leaves it on. An action whose real request would be refused as harmlessly sends none | A refused write writes nothing, so its dry run tells nothing more                      | U1, U4, D7, R3         |
| **G11, where an action is**     | At the field that it writes, in the details of the object, as a button of the extension; an action on the object as a whole is in the toolbar of the drawer, which `DetailsDrawer` and the three drawers of their own take as a property. No action is in a cell of a list or of the tree, in the overview, or on many objects. An object that is being deleted offers none, but one that the spec of the action keeps, with its reason                                                                                                                                                                                                                                                      | The menu of the host stays away (A7); the number and what changes it are read together | U3, D1                 |
| **G12, its tests**              | Each action has: its request, alone, in a unit case; its write, a refusal and a missing permission in Freelens on the cluster of the definitions, read back; the action and what the project then does on the real project, read back                                                                                                                                                                                                                                                                                                                                                                                                                                                        | ROADMAP.md, M3                                                                         | The tables of tests    |

**G5 departs from a recommendation of the kit**, a write mode enforced in the
main process (`docs/safety.md`, "Write mode, recommended"), for writes that the
API server does not see or that the main process sends. No write to a cluster is
one (A1), and SPEC-0022 guards what its main process does. DESIGN.md records it.

### Scaling

| ID      | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Check              |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| **P1**  | The kinds: KubeadmControlPlane, MachineDeployment, MachineSet, MachinePool, and a control plane of another provider that holds a number in `spec.replicas`, or whose definition, already read for its reference, gives its version a scale on `.spec.replicas` (F16). One with neither shows no button beside its N/A                                                                                                                                                                                             | U3, D1, D2         |
| **P2**  | The button "Scale" ends the row Desired of the section Replicas, which the drawer of the page, the panel in the details of the host and the node of the tree share; and the cell Replicas of each row of the table Parts, in the section Topology of a Cluster. Nowhere else                                                                                                                                                                                                                                      | U3, D1, D6         |
| **P3**  | What is written, by who owns the number: the table "Who owns the number". It is always the field of the object or of the topology, never the scale subresource (F1)                                                                                                                                                                                                                                                                                                                                               | U3, D1, D2, R1, R2 |
| **P4**  | The button is off, and says why on hover, on focus and to a screen reader, when: a MachineDeployment controls the MachineSet; the object or its Cluster is being deleted; its Cluster is still loading or was not read while the object carries the label of a topology; the topology has no entry for it; the row of Parts has no object, or one that was not read                                                                                                                                               | U3, D2             |
| **P5**  | The form is one number, focused and selected as it opens, with the present one beside it. What it refuses before the request, with its words: the table "What the form refuses"                                                                                                                                                                                                                                                                                                                                   | U3, U4, D1         |
| **P6**  | For a control plane whose topology sets the number, the dry run of G10 is a PATCH of `spec.replicas` on the control plane object that the Cluster names, 500 ms after the last change of a number that the form accepts. It tests the uid alone: the object can still hold an earlier number. An answer about an earlier input is dropped (F4, F6)                                                                                                                                                                | U3, U4, D7, R3     |
| **P7**  | What happens then, who else writes, what holds it and what is not undone: the table "What the confirmation says", each line only while its case holds                                                                                                                                                                                                                                                                                                                                                             | U3, D1, D2         |
| **P8**  | The name of the object is typed when a part goes to 0 from more, or a control plane goes to fewer; blanks around it are forgiven, its case is not. When the Cluster is what is written, it is still the name of the object that shrinks                                                                                                                                                                                                                                                                           | U3, U4, D6         |
| **P9**  | After it: the notification of G7; then the counters, the activity "Scaling up" or "Scaling down" and its message, as the status model gives them today. While the entry of a topology and the object hold different numbers, the row Desired says "set by the topology of its Cluster, which asks for 5", and its tooltip that the topology has not given the number to the object yet. Why a scale up waits is in the Rollout section of the MachineDeployment, from its current MachineSet (F12; SPEC-0009, P9) | U3, D1, R1         |
| **P10** | A webhook that refuses is shown as G7 says: no word of the project is parsed or written again. The refusals known are in "The refusals"                                                                                                                                                                                                                                                                                                                                                                           | U2, D3, R3         |
| **P11** | The permissions: `patch` on the resource that is written, in its group and namespace: `clusters`, `machinedeployments`, `machinesets`, `machinepools` of `cluster.x-k8s.io`, `kubeadmcontrolplanes` of `controlplane.cluster.x-k8s.io`, the resource of another provider. The dry run of P6 needs `patch` on the control plane too                                                                                                                                                                                | D5, D7             |

## Design

### The modules

| Module                                  | What it holds                                                                                                                                      |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/common/views/write-requests.ts`    | The types below; `jsonPatchOf`, `writeLineOf` (the line of G4), the sentences of the outcomes; pure                                                |
| `src/renderer/writes/cluster-writes.ts` | The one that sends (G8), with `ALLOWED_WRITES`                                                                                                     |
| `src/renderer/writes/action-state.ts`   | The one open action of the frame: `openAction(action, opener)`, `closeAction()`                                                                    |
| `src/renderer/writes/action-dialog.tsx` | The shared confirmation, with its stylesheet; registered in `clusterFrameComponents` (H7), so that the outcome depends on no page that may be gone |
| `src/common/views/scaling.ts`           | `scalingOf(object, row, cluster)`: offered, off with why, or not there; `scalePlanOf(scaling, typed)`: an `ActionPlan`; pure                       |
| `src/renderer/details/scale-button.tsx` | The button and its form                                                                                                                            |

```typescript
export interface WriteTarget {
  readonly group: string;
  readonly version: string;
  readonly resource: string; // the plural
  readonly kind: string;
  readonly namespace: string;
  readonly name: string;
  readonly uid: string;
}

export interface FieldPatch {
  readonly verb: "patch";
  readonly target: WriteTarget;
  // What places the field, tested after the uid: the name of an item of a list.
  readonly guards: readonly { readonly path: string; readonly value: string }[];
  readonly path: string; // a JSON pointer
  readonly label: string; // spec.topology.workers.machineDeployments[md-0].replicas
  readonly from: string | number | boolean | null; // null: not set
  readonly to: string | number | boolean;
}

// A later spec adds its verb here, and its line to ALLOWED_WRITES.
export type WriteRequest = FieldPatch;

export type WriteOutcome =
  | { readonly state: "accepted"; readonly late: boolean } // late: found by the read
  | { readonly state: "refused"; readonly code: number; readonly message: string }
  | { readonly state: "changed"; readonly now: unknown }
  | { readonly state: "moved" } // the same value, at another index of its list
  | { readonly state: "gone" } // a 404, another uid, or no item of that name
  | { readonly state: "unknown"; readonly message: string; readonly read: boolean }; // read: it found `from`

export function sendWrite(request: WriteRequest): Promise<WriteOutcome>;
export function checkWrite(request: WriteRequest, signal: AbortSignal): Promise<WriteOutcome>;
export function mayWrite(request: WriteRequest, signal: AbortSignal): Promise<"allowed" | "denied" | "not-known">;
```

- `sendWrite` throws at once on a request that is not in `ALLOWED_WRITES`, a
  defect of the code that a test finds; its promise never rejects. It sends to
  the cluster of the frame alone, by the id of H10, with a limit of 30 seconds
  (H4) and `content-type: application/json-patch+json` in lower case. The
  operations: `test` of `/metadata/uid`, of each guard, of `path` with `from`;
  then `replace`, or `add` when `from` is null.
- A 2xx is `accepted`, a 404 `gone`, any other 4xx but 422 `refused`. After a
  422, a 5xx, a 2xx whose body does not parse, and no answer, it reads the object
  once, with a GET of its own and never from a store, and looks for the item of a
  list by its name:

| The read finds                           | After a 422      | After the others |
| ---------------------------------------- | ---------------- | ---------------- |
| No object, another uid, or no such item  | `gone`           | `gone`           |
| The value of `to`                        | `accepted`, late | `accepted`, late |
| Another value, neither `from` nor `to`   | `changed`        | `changed`        |
| `from`, at another index                 | `moved`          | `unknown`        |
| `from`, in its place, or the read failed | `refused`        | `unknown`        |

- `checkWrite` sends, with `dryRun=All`, the `test` of the uid and an `add` of
  the value, which also replaces one that is there. It reads nothing after, and
  its answer goes to no store.
- Beside the writes the module sends that GET and the POST of the access review
  (H9), and nothing else. `ALLOWED_WRITES` at the end of this spec, all PATCH,
  with the pull request that adds each line:

| Group                           | Resource                      | Path                                                     | In                         |
| ------------------------------- | ----------------------------- | -------------------------------------------------------- | -------------------------- |
| `cluster.x-k8s.io`              | `machinedeployments`          | `/spec/replicas`                                         | 1, for U1; its button in 2 |
| `cluster.x-k8s.io`              | `machinesets`, `machinepools` | `/spec/replicas`                                         | 2                          |
| `cluster.x-k8s.io`              | `clusters`                    | `/spec/topology/workers/machineDeployments/<n>/replicas` | 3                          |
| `cluster.x-k8s.io`              | `clusters`                    | `/spec/topology/workers/machinePools/<n>/replicas`       | 3                          |
| `cluster.x-k8s.io`              | `clusters`                    | `/spec/topology/controlPlane/replicas`                   | 4                          |
| `controlplane.cluster.x-k8s.io` | `kubeadmcontrolplanes`        | `/spec/replicas`                                         | 4                          |
| Of another control plane        | Its resource                  | `/spec/replicas`                                         | 4                          |

That the target of the last line is a control plane is held by
`controlPlaneScalingOf`, which has it from the reference of the Cluster alone (U3). The module refuses
there a group with no dot, `cluster.x-k8s.io`, `bootstrap.cluster.x-k8s.io`, and
one that ends in `.k8s.io` but not in `.cluster.x-k8s.io`.

### The confirmation

One dialog for the frame, the `Dialog` of the host with a form of our own in it:
no `ConfirmDialog` (H5), and no `Wizard`, which submits on Enter while its button
is off. The form is its own confirmation: what is written follows what is typed,
so there is no second dialog. A spec gives it:

```typescript
export interface Action<Input> {
  readonly title: string; // "Scale MachineDeployment md-md-0-x7k2p"
  readonly object: { kind: string; namespace: string; name: string; cluster: string | undefined };
  readonly initial: Input;
  readonly Form?: ComponentType<{ input: Input; change: (input: Input) => void; problem?: string; hint?: string }>;
  // Called while the dialog renders, so that the plan follows the stores that it reads.
  readonly plan: (input: Input) => ActionPlan;
}

export interface ActionPlan {
  readonly problem?: string; // why the form refuses the input: no write is listed
  readonly hint?: string; // what the form says of an input that it takes
  readonly writes: readonly WriteRequest[];
  readonly check?: WriteRequest; // the dry run of G10
  readonly then: readonly string[]; // what happens then
  readonly others: readonly string[]; // who else writes, and what holds it
  readonly notUndone: readonly string[];
  readonly typedName?: string;
  readonly confirm: string; // the label of the button: "Scale to 5"
  readonly accepted: string; // the words of the notification
}
```

```text
 Scale MachineDeployment md-md-0-x7k2p
 Namespace   default
 Cluster     md
 Written in  management                      <- the name in the catalog

 Replicas    [ 5 ]  3 now

 What is written
   PATCH Cluster default/md
   spec.topology.workers.machineDeployments[md-0].replicas: 3 -> 5
 What happens then
   2 more Machines are created, all together.
 Who else writes this number
   The topology of the Cluster sets it, so it is written there, and the
   topology gives it to the MachineDeployment.

                                            [ Cancel ]  [ Scale to 5 ]
```

It is 560 px wide, in the tokens of the theme and the rows of the details
(`DrawerItem`, `DrawerTitle`); the middle scrolls, and the line of the state, the
field of the name to type and the buttons stay in view.
A part with no line is not drawn. The confirming button is the primary one, with
no red and no icon: the words carry the weight (DESIGN.md, "Tones and their
tokens").

One line over the buttons says the state, in a live region:

| State              | When                                                               | Its words                                                                                                                                                                        | Confirming button |
| ------------------ | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Sending            | The write is in flight                                             | "Sent, waiting for the answer." The fields are off, and Cancel reads "Close"                                                                                                     | Off               |
| Gone               | An outcome `gone`, or the object left the store                    | "The MachineDeployment is not there any more.", or the Cluster, or its entry in the topology                                                                                     | Off               |
| Not allowed        | Denied                                                             | "Your account may not patch machinedeployments in the namespace default."                                                                                                        | Off               |
| Changed            | The live value differs from the one shown, or an outcome `changed` | "This number changed while you were here: it was 3 and is now 4." and the button "Use 4"                                                                                         | Off               |
| Input refused      | `problem` is there                                                 | Under the field, those of the form                                                                                                                                               | Off               |
| Asking             | The question of G6 is in flight, 5 seconds at most                 | "Asking the cluster whether you may do this."                                                                                                                                    | Off               |
| Checking           | From the change of the input to the end of the check               | "Checking the number with the control plane. Nothing is written."                                                                                                                | Off               |
| Refused by a check | The refusals of G10                                                | "The control plane would refuse this. Nothing was written." and the message                                                                                                      | Off               |
| Name to type       | `typedName`, not matched yet                                       | "Type md-md-0-x7k2p to confirm."                                                                                                                                                 | Off               |
| Refused            | An outcome `refused`                                               | "The API server refused this. Nothing was written." and the message as it came                                                                                                   | On                |
| Moved              | An outcome `moved`                                                 | "The list in the topology changed meanwhile, and nothing was written. Send it again, or open the page again if this comes back."                                                 | On                |
| Not known          | An outcome `unknown`                                               | "The cluster did not say whether it was written, and the object still has 3. The request may still arrive: look at the object before you send it again." and the message, if any | On                |
| Not checked        | G10                                                                | "Not checked with the control plane:" and why. "If it refuses the number, the topology of the Cluster stops, its workers included."                                              | On                |
| Hint               | `hint` is there, beside any other state                            | Under the field, those of the form                                                                                                                                               | On                |
| Ready              | None of the others                                                 | None                                                                                                                                                                             | On                |

When several hold, the first of the table is said, and the button is off while
one of them turns it off. "Refused", "Moved" and "Not known" go away at the next
change of the input. While "Not known" stands, a live value equal to `to` is
`accepted`, late, and not "Changed"; a second send cannot write twice, since its
`test` fails if the first arrived. When the read failed too, the words leave out
what the object has. "Use 4" takes the live value as the one shown, and keeps
what was typed.

**Keyboard and focus.** The first field has the focus, else Cancel. Tab stays in
the dialog. Enter is ignored, and not kept, while the button is off. In a field
it submits through the button of the form, of type `submit`, which a browser
does not press while it is `disabled`; the handler looks at the state again
before it sends, since `waiting` stops no key (H8). Escape and a click outside
close the dialog and leave the drawer open, in flight too: the request goes on,
and its outcome is a notification (G7). The dialog has `role="dialog"`,
`aria-modal` and its title as its name; as it closes, the button that opened it
has the focus again, or the one of the same test id when the view drew it anew.
Opening an action changes no address (H6). A Reload of the frame loses the
dialog and its notification: the object says what happened.

### Where the button is

P2 puts it where the owner of the number is said already, in the one component
that draws the row Desired in its three places, and in Parts, where who sizes a
Cluster sees its parts side by side. An entry of Parts with no object, a passing
state, has no title, no name to type and nothing to check (P4).

The button is "Scale", with "Scale MachineDeployment md-md-0-x7k2p" as its
accessible name, in a frame, which tells it from the text buttons beside it that
only open something. When off it keeps its place and its stop of Tab, with
`aria-disabled` and a dashed frame, and its tooltip is its description (H8).

### Who owns the number

`scalingOf` reads the answers that the views have already (`topologyAnswer`,
`replicasSetByOwner`, `replicasSetBy`), so that the row and the action never
disagree.

| Case                                                         | What is written                                       | Where the button is on | What the confirmation says of it                                                                                                        |
| ------------------------------------------------------------ | ----------------------------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| The topology sets it                                         | The Cluster: the entry of the part, found by its name | Yes                    | "The topology of the Cluster sets it, so it is written there, and the topology gives it to the <kind>."                                 |
| The topology leaves it unset                                 | The object                                            | Yes                    | "The topology of the Cluster leaves this number unset, and does not put it back."                                                       |
| The annotations of an autoscaler                             | As the case that holds beside it                      | Yes                    | "Autoscaler bounds: 1 to 5. An autoscaler that runs can change it again." and, past them, "7 is outside its bounds."                    |
| A MachinePool scaled from outside (`replicas-managed-by`)    | As the case that holds beside it                      | Yes                    | "It is marked as set outside Cluster API: <value>, which can write it again."                                                           |
| A MachineDeployment controls the MachineSet                  | Nothing                                               | No                     | On the button: "Its MachineDeployment sets this number back. Scale the MachineDeployment."                                              |
| Another manager wrote the field last (G3)                    | As the case that holds beside it                      | Yes                    | "<manager> wrote this number last, and can write it again."                                                                             |
| Nobody                                                       | The object                                            | Yes                    | None                                                                                                                                    |
| The Cluster of an owned object not read, or no entry for it  | Nothing                                               | No                     | On the button: "Its Cluster was not read, so who sets this number is not known.", or "The topology of its Cluster has no entry for it." |
| An entry of Parts whose object is not there, or was not read | Nothing                                               | No                     | On the button: "There is no object to scale yet.", or "Its object was not read."                                                        |

The manager of the field is read by one function of `managed-fields.ts`, which
follows the keys to `f:replicas` alone, by its time, and gives the name of the
manager: no other key of `managedFields` leaves it (SPEC-0011, P4). A write
through the scale subresource leaves an entry with no time (measured), which
counts as the last; the entry of who applied the object can stand beside a later
one. A topology
that sets the number cannot also give the MachineDeployment the annotations of
an autoscaler (F7): its button writes the entry, and a refusal is shown.

### What the form refuses

The field is the `Input` of the host, a number from 0 in steps of 1, with a
check of our own, since that of the host takes an empty field for 0 and lets
2.5 through.

| Typed                                                 | Its words                                                                     | Refused           |
| ----------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------- |
| Nothing, or no whole number from 0 to 2147483647 (K4) | "Write a whole number, 0 or more."                                            | Yes               |
| The number of now                                     | "It is the number of now."                                                    | Yes               |
| 0, a KubeadmControlPlane                              | "A kubeadm control plane has at least one Machine."                           | Yes               |
| An even number, a KubeadmControlPlane                 | "An even number is refused, unless this control plane uses an external etcd." | No, a `hint` (F2) |

`replicas` not set reads "not set now". The project has no maximum, and the first
line of "What happens then" says how many Machines are made.

### What the confirmation says

"n" is the difference of the two numbers asked, in the word of what the object
counts (SPEC-0010, P4; SPEC-0028, P10), written "Machines" here; one is said
in the singular.

| Case                                                                                                            | Words                                                                                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| KubeadmControlPlane, up                                                                                         | "n more Machines are created, one at a time, each once the others are healthy."                                                                                                                 |
| KubeadmControlPlane, down                                                                                       | "n members of the control plane are deleted, one at a time, while the others are healthy: first one marked to go first, else the oldest of the failure domain that has most."                   |
| The same, to 1                                                                                                  | "On the way it has 2 members, and with an etcd of its own the loss of either stops the control plane. Then one is left, and the control plane does not survive its loss."                       |
| MachineDeployment, MachineSet, up                                                                               | "n more Machines are created, all together."                                                                                                                                                    |
| MachineDeployment, MachineSet, down                                                                             | "n Machines are deleted, all together: first those marked to go first, then those updating in place, then the unhealthy ones, then by the order <spec.deletion.order, or its default, Random>." |
| The same, of a MachineDeployment whose Machines can be of several MachineSets                                   | After it: "With Machines of more than one MachineSet, those of the older ones can go first, whatever is marked." (F12)                                                                          |
| The same, with its rollout paused halfway and more Machines than its number                                     | After them: "With its rollout paused it has 1 Machine over its number, which can go too." (F13)                                                                                                 |
| The control plane is Provisioning or Upgrading; MachineDeployment, MachineSet, up                               | "The control plane is <upgrading>: new Machines can wait until it is done." (F12)                                                                                                               |
| In its place, while the control plane waits for an upgrade of the topology                                      | "The control plane waits for its upgrade to <version>: new Machines can wait until it is done." (F12)                                                                                           |
| With neither, while the versions of the two do not go together                                                  | "It is at <version> and the control plane at <version>: new Machines can wait until they are the same." (F12)                                                                                   |
| With its rollouts paused, while a check refuses the version of the older MachineSet that makes the new Machines | "With its rollouts paused a new Machine is at <version>, and the control plane is at <version>: new ones can wait until the resume." (F12, F13)                                                 |
| The same, while a check refuses that of the template too                                                        | The same, with ", and then until its template and the control plane are at the same version." at the end (F12, F13)                                                                             |
| KubeadmControlPlane, up, while it waits for an upgrade of the topology                                          | "It waits for its upgrade to <version>: no new Machine is made until that begins." (F11)                                                                                                        |
| A rollout is on; MachineDeployment, down                                                                        | "This can leave fewer Machines available than maxUnavailable allows."                                                                                                                           |
| Any of the above, down                                                                                          | "The Node of each is drained first, for 10 minutes at most.", or "with no limit of time.", by the limit that the section Template shows                                                         |
| MachinePool                                                                                                     | "The infrastructure provider adds n Machines.", or "removes n Machines, and chooses which."                                                                                                     |
| Another control plane                                                                                           | "Its provider brings it to 5 replicas, in its own way."; down, first: "n members of the control plane go away."                                                                                 |
| The same, to 0                                                                                                  | "No member of the control plane is left: the workload cluster cannot be managed until the number goes up again."                                                                                |
| To 0                                                                                                            | "Nothing is left of this <kind>: its workloads have no Node of it to run on.", for the kinds of workers                                                                                         |
| Down, not undone                                                                                                | "A higher number later makes new Machines: one that is being deleted does not come back."                                                                                                       |
| The object is paused, by itself or by `spec.paused` of its Cluster                                              | "The <kind> is paused, by itself or with its Cluster: the number is written, and nothing moves until the pause ends."                                                                           |
| The topology sets it, and the Cluster alone is paused, by its annotation                                        | "The topology of the Cluster is paused: the <kind> gets the number when the pause ends." (F13)                                                                                                  |
| A rollout is on                                                                                                 | "A rollout is on, and goes on with the new number."                                                                                                                                             |
| The rollout of a MachineDeployment is paused                                                                    | "Its rollout is paused. Its scaling is not."                                                                                                                                                    |
| In its place, up, when an older MachineSet makes the new Machines, also of one that is paused at rest           | "Its rollouts are paused: the new Machines are of an older MachineSet, and the resume replaces them.", or the line on the version of that one (F13)                                             |
| The same under `OnDelete`, with Machines of an older template                                                   | First of all: "Its rollouts are paused, with Machines of an older template: it may scale only once they are resumed." (F13)                                                                     |
| The topology sets it, and the Cluster is upgrading                                                              | "The Cluster is upgrading: the topology can hold the number until the turn of this <kind>."                                                                                                     |
| The same, and that Upgrading is Blocked by a deferred reason                                                    | "An upgrade of the Cluster is deferred: a <kind> that waits for it gets the number only when somebody lets it go on." (F8)                                                                      |
| The topology sets it, and `TopologyReconciled` is False with `ReconcileFailed`                                  | "The topology of the Cluster is failing, so the number may wait: see its condition TopologyReconciled."                                                                                         |
| A KubeadmControlPlane that is not Healthy                                                                       | "The control plane is <health>: a step starts only when its Machines are healthy."                                                                                                              |

Paused, the rollout, the upgrade and the health come from the status model
(SPEC-0003), never from a field read here: the pause of the object, which counts
`spec.paused` of its Cluster, is asked before that of the Cluster. The one
exception is a MachineDeployment whose rollouts are paused: no activity tells a
pause at rest, and which MachineSet a new number goes to is no state of an object
(below). A condition that the model already gives is never read by its message. What
holds a new Machine back comes from the fields that the checks of the project read,
but for Upgrading, which is that of the model. A MachinePool and another control
plane say nothing of a drain, which the core does not decide for them.

That a MachineDeployment has Machines of more than one MachineSet is told by
Rolling out, by Rollout paused, or by the note of the model that its Machines
differ from its spec, which it gives under `OnDelete`. The pause of the rollouts
under `OnDelete` is no activity of the model: the function of the row Rollouts
(SPEC-0019, F12) asks the field, the strategy and the MachineSets, or the counters
where those were not read. Counters that are not written, or older than the spec,
count as Machines of an older template, since the words say "may". While the
MachineDeployment is paused as a whole nobody writes them, and the note of the
model counts alone.

While the rollouts of a MachineDeployment are paused, what holds a new Machine
back is asked of the MachineSet that makes it, by F13, and not of its template:
the version that is compared is that of this MachineSet, and the checks that are
turned off are those that its annotation names. Of the current one the line is that
of a MachineDeployment that nothing pauses, and of an older one that of the
resume, which ends it. Where a check refuses the version of the template too the
resume alone brings no Machine, and the line is that of the template. Where the
MachineSets were not read only what holds whichever makes it is said, and neither
line on an older one. The drawer, the tree and the table Parts have the MachineSets
already, and no read is added.

The notification: "Asked for 5 Machines for MachineDeployment md-md-0-x7k2p. Its
details show how far it is."; late: "The cluster has the number: 5 Machines are
asked for MachineDeployment md-md-0-x7k2p." The first is `ok`, which hides after
5 seconds. After a close in flight a refusal is `error` and every other outcome,
an accepted one that is late included, `info`: both stay until they are closed.

### The refusals

None is parsed (P10); each is shown whole. Known at `v1.15.1`, and the same at
`v1.14.4` where the row does not say otherwise:

| Written                                   | Refused when                                                                             | Where it shows                              | Fact                                                                                        |
| ----------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------- |
| KubeadmControlPlane                       | 0; even with its own etcd; fewer than 3 with `maxSurge` 0; any other error of the object | Refused; for a topology, Refused by a check | F2, F3                                                                                      |
| Cluster                                   | A MachineDeployment with an autoscaler annotation, there or in its class                 | Refused                                     | F7                                                                                          |
| Cluster                                   | Its ClusterClass is not there, or a variable set earlier is not valid any more           | Refused                                     | `core/webhooks/admission/cluster.go:136-141,325-335`                                        |
| Cluster with a topology                   | The gate ClusterTopology is off, as by default at `v1.14.4` and not at `v1.15.1`         | Refused                                     | `cluster.go:246-253`; `pkg/features/features.go:115`; at `v1.14.4` `feature/feature.go:107` |
| Cluster with MachinePools in its topology | The gate MachinePool is off, whatever the number changed; `v1.15.1` alone                | Refused                                     | `cluster.go:273`, `machinepool.go:183-190`                                                  |
| MachinePool                               | The gate MachinePool is off                                                              | Refused                                     | `core/webhooks/admission/machinepool.go:126-131`                                            |
| Any                                       | A policy of the cluster                                                                  | Refused                                     | G7                                                                                          |
| Any                                       | A webhook that does not answer                                                           | Not known, with its message                 | Inference: a 500                                                                            |

### Permissions

P11. The README gains, in "Permissions", a table "Write": the action, the group,
the resource, the verb, and when it is sent; the line that a confirmation asks
the API server what the user may do, a request that every user may send by the
default roles and that stores nothing; and the line that a dry run needs the
right of the write. "It reads, and writes nothing" and "The extension writes
nothing" (README.md, "Overview", "Permissions") become: it changes an object only
when the user confirms an action, and lists each.

### Safety

- `read-only.test.ts` leaves `cluster-writes.ts` out of its three patterns by its
  path, as it does for its other single modules, and holds that module to rules
  of its own: `ALLOWED_WRITES` equals the list written in the test; one call
  each of `.patch(`, `.get(` and `.post(`, the last with the path of the review;
  no path with `/status` or `finalizers`, no `fetch`, no `force`, no annotation
  of A3. No other module calls `KubeJsonApi.forCluster`. Every other module
  keeps the check of today, `action-dialog.tsx` and `scale-button.tsx` included.
- AGENTS.md gains, in "Safety rules" and in "Architecture": a write is a line of
  `ALLOWED_WRITES` with its spec, sent by `sendWrite` from an `Action`; no
  `ConfirmDialog`; the rules of this spec by their letters.
- The sessions of today keep "no request but GET": none of them opens a
  confirmation. The walk of SPEC-0007 opens one, types nothing and closes it, so
  its check gains one exception, the POST of the access review, by its path.

### Standard or ad hoc, themes, processes

No new page. The dialog, the inputs, the buttons and the notifications are those
of the host; the layout of the confirmation is ours, because none of the host
stays open on a failure or lists a write. Everything runs in the renderer (A1).
The dialog is checked in a dark and in a light theme. The words above go to
DESIGN.md, in a new section "Actions", with the states of the confirmation.

## Tests

### Tried before the code

By hand on the real project, on 2026-12-28, and written above as facts: the 422
of a failed `test` and of an index past the end, a `test` with null on a field
not set (K1), the dry run on a KubeadmControlPlane of a topology with an even
number (F6). Left, in Freelens, to the pull request that first needs it, and
written here then: a request of the frame held on its way by the session, and
one answered 500 after it was applied, which D4 and D5 need and no session does
today.

Tried on 2026-12-28 in Freelens 2.2.0, with a small extension that is not merged,
for the confirmation (H6, H7, "Keyboard and focus"):

- One Escape closes the dialog alone, and the drawer under it stays, with the
  focus in the dialog, in the drawer or on the page; a click in the dialog leaves
  both open. Tab leaves the dialog and walks the drawer behind it: the trap, the
  first focus and its return are ours to make.
- A `Dialog` that stays mounted and opens by its prop missed a click outside 12
  times in 20: the host puts its listener on an element that its animation may
  not have drawn yet. The confirmation is mounted open and with no animation, so
  the element is there. Its `close` is called twice for one Escape.
- The component of `clusterFrameComponents` stays one and the same through the
  changes of page, of the extension and of the host.

### Unit

| Check | File                                                                                   | Rules                           | Cases                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ----- | -------------------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1    | `src/renderer/writes/cluster-writes.test.ts`                                           | G1, G2, G6, G7, G8, G10         | The path, the query, the header and the body of each request, whole; `add` for a value not set; the dry run; each outcome, from 200, 400, 403, 404, 409; 422, 500, 503, 504, an unparsable 200 and a timeout with each row of the table of the read; the check with its two operations; one send for each call; a request off the list throws and sends nothing; the review allowed, denied, refused, late                                                       |
| U2    | `src/common/views/write-requests.test.ts`                                              | G2, G4, G7, P10                 | The operations and their order; the line of a write; the words of each outcome                                                                                                                                                                                                                                                                                                                                                                                   |
| U3    | `src/common/views/scaling.test.ts`, `managed-fields.test.ts`, the tests of the details | G3, G11, P1 to P9               | Each row of the four tables above, with each kind it names; `scalingOf` on the objects of every set of the fixtures; the target of another control plane from the reference of the Cluster alone; a Cluster paused by its field and by its annotation; the entry found by its name when the indexes moved; the manager of `f:replicas` in an item of a list; the button in the three places and in Parts; "which asks for 5"                                     |
| U4    | `src/renderer/writes/action-dialog.test.tsx`                                           | G2, G4, G6, G7, G10, P5, P6, P8 | Each state of its table, its words and the button; the order when several hold; Enter while off, while sending, twice; the live value that changes, "Use 4"; after "Not known" the live value of `to`; a check answered 403 with the permission, without, and with no answer about it, and 409, 429, 500; closed in flight, then each outcome in one notification of its kind; an earlier check dropped; the typed name; Tab, Escape and the return of the focus |
| U5    | `src/renderer/read-only.test.ts`                                                       | G8, G9                          | The rules of "Safety", each with a planted line that fails it: a `.patch(` in another module, a line more in the list, a `/status`, a second `.post(`                                                                                                                                                                                                                                                                                                            |

### In Freelens, on the definitions

No controller and no webhook answers there, so each case proves the request and
what the views say of it. A session of its own, `actions`, in the full scope,
with `vitest.integration-actions.config.ts` and a step of its own: in the
namespace `freelens-capi-actions` it applies, from their files, the objects of
`healthy`, `without-topology`, `machine-pools`, `rollout-states` and
`kamaji-healthy` that it needs, and at its end, also after a failure, deletes
the namespace, and the policy of D3 with its binding. SPEC-0019 to SPEC-0026 add
their steps to it. At the end of each step the requests of the frame that are no
GET are exactly those that the step names, by method, path, query and body, and
`kubectl` reads the object back. The writes go to TESTING.md, "Safety".

| Check | Rules                                 | Scenario and evidence                                                                                                                                                                                                                                                                                                                                                                                               |
| ----- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1    | G1, G4, G7, G11, P1 to P3, P5, P7, P9 | Scenario 1 from the row Desired of the page, of the node of the tree and from Parts, by the keyboard alone once; scenario 2 on a MachineDeployment, a MachinePool, a MachineSet with no owner; one PATCH each, the field at its number, every other field of the spec as it was; one notification; "which asks for 5", which stays, since no controller runs                                                        |
| D2    | G3, P1, P3, P4, P7                    | The words of each owner: an autoscaler, a MachineSet of a MachineDeployment, a topology that leaves the number unset, a number written with `kubectl --field-manager=another-tool`; a KamajiControlPlane scaled to 0 with its name typed                                                                                                                                                                            |
| D3    | G2, G7, P10                           | Scenario 4: a `ValidatingAdmissionPolicy` of the session, bound to its namespace, refuses 7 with a sentence of its own; the sentence in the dialog, the number read back unchanged, no notification; then 6 is accepted from the same dialog                                                                                                                                                                        |
| D4    | G2, G7                                | Scenario 6 both ways: `kubectl` changes the number while the dialog is open, and while its PATCH is held on its way, with the watch of the view held too the second time; the entry of the topology moved to another index meanwhile, which reads "Moved" and is written by the next click; a 500 of the proxy after the PATCH was applied, told as accepted, late; the object deleted and made again with its name |
| D5    | G5, G6, P11                           | Scenario 5, in the restricted session, whose identity reads alone: the words, no PATCH sent; then the review itself held past 5 seconds, the PATCH refused with 403 and shown once                                                                                                                                                                                                                                  |
| D6    | G4, P2, P8                            | A MachineDeployment to 0 and a KubeadmControlPlane to fewer: one wrong letter keeps the button off, read back unchanged; then the name                                                                                                                                                                                                                                                                              |
| D7    | G10, P6, P11                          | A topology control plane: the policy refuses the dry run, once with the reason Invalid and once with Forbidden, the Cluster is not written; an identity with `patch` on `clusters` alone reads "Not checked", and may confirm                                                                                                                                                                                       |

`expected-refusals.ts` takes an expectation by method, path and status for one
step, since it leaves out only refused GETs today. `TEST_PLANT_WRITE` gains a
case in this session: a second PATCH from the frame turns its count red.

### With the real project

A session of the real tier, `actions-real`, last among the sessions, with the
status read back with `kubectl` until it holds, and a limit for each step. It
puts every number back.

| Check | Rules        | Scenario and evidence                                                                                                                                                                                                                                                                                                                                                                                         |
| ----- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1    | G12, P3, P9  | `freelens-capi-md`: its MachineDeployment from 2 to 3 through the topology. The Cluster, then the MachineDeployment, have 3; a third Machine is Running; the row Desired drops "which asks for 3"; Scaling up comes and goes. Back to 2: one Machine fewer. The MachinePool of `freelens-capi-mp` from 1 to 2 and back, by `status.replicas`                                                                  |
| R2    | G12, P3      | A MachineDeployment with no topology entry, made by the session in the same Cluster with 0 replicas and the templates of the other, from 0 to 1 and back to 0, and no controller puts it back. A MachineSet of the same shape likewise                                                                                                                                                                        |
| R3    | G10, P6, P10 | The control plane of `freelens-capi-md`: 2 is refused by the check with the words of the KubeadmControlPlane, and the Cluster keeps its `metadata.generation` and its number, the requests that are no GET being the dry run and the reviews alone. Then from 1 to 3 and back to 1, one Machine at a time, `Available` at its end; `spec.replicas` written on the KubeadmControlPlane itself is seen put back |

A KubeadmControlPlane with no topology has its request in D6 and its webhook in
R3: a third workload cluster for its effect alone is not worth the machines.

## Pull requests

Each can be merged alone, with its documents, its checks seen failing, and the
suites that it touches started by hand on its branch.

1. **The way to write.** `write-requests.ts`, `src/renderer/writes/`, the dialog
   registered in the frame, the check of Safety, AGENTS.md, DESIGN.md, the
   departure from the kit; U1, U2, U4, U5. No action opens it, so no user can
   reach a write; the README says so. The registration keeps knip green. The
   cases of U1 on an item of a list come with 3.
2. **The workers that no topology sizes.** `scaling.ts`, the button in the row
   Desired of the MachineDeployments, the MachineSets and the MachinePools; an
   object whose topology sets the number has no button yet. The session
   `actions` with D1 to D6 for these kinds, R2, the walk with one dialog, the
   README's table.
3. **The workers of a topology.** The PATCH of the Cluster, the table Parts, P9;
   D1, D2 and D4 for them, R1.
4. **The control planes.** The KubeadmControlPlane, the control planes of other
   providers, the dry run; D2, D6, D7, R3. The roadmap row becomes Done.

## Success criteria

- From open details of a MachineDeployment: one click, a number and Enter; the
  request leaves within a second of the Enter that the button takes.
- The last number that somebody else wrote is never overwritten unseen: D4.
- No session of today changes what it counts, but the walk by its one exception.
- It fails if a write reaches the cluster that the confirmation did not list, if
  "Nothing was written" is said of one that was, if a refusal is told twice or
  not at all, or if a number that the project refuses reaches a topology while
  the user may check it.

## Changes to the approved specs

- **SPEC-0004** ("Goal", "Scope", P15), **SPEC-0005** ("Goal", the drawer),
  **SPEC-0008** to **SPEC-0011** ("Goal"): "The view only reads" stays true of
  what they specify; a note points here for the actions that their details now
  hold, for SPEC-0008 from SPEC-0021 on. SPEC-0004 and SPEC-0005: the toolbar is
  filled by the specs of G11, not by this one.
- **SPEC-0009, SPEC-0010, SPEC-0011**: the button of P2 in the section Replicas,
  and the words of P9 beside "set by the topology of its Cluster". The scale
  subresource stays never requested.
- **SPEC-0011**, P4: one function more reads `managedFields` (G3).
- **SPEC-0012**, P11: the button in the cell Replicas of Parts.
- **SPEC-0028**, "Scope": the scaling of a KamajiControlPlane is here.
- **SPEC-0007**: the dialog in the catalog, and the exception of "Safety".
- **SPEC-0001**: R4.42 and R4.47, the two requests do not meet the same webhooks
  (F1); R4.45, `Random` takes Machines of equal priority by their name; R4.48,
  the oldest of the chosen failure domain; R7.24, a write goes through the client
  of H1. A correction in its "Notes and deviations", with no rule changed.
- **ROADMAP.md**: the row of SPEC-0018 alone.

## Assumptions and decisions

Decided while drafting:

- The `test` of the uid and of the value, over a `resourceVersion`, which fails
  at every write of a status (K2); it does not say why it failed (K1), so the
  reason comes from the read after it.
- A dialog of our own in `clusterFrameComponents`: it stays open on a failure
  (H5), and outlives the page. The form and the confirmation are one, by the rule
  of the kit for creation forms (`docs/design.md`, "Writes").
- The field manager stays `Freelens`: another name would make the extension and
  the editor of the host two owners of the same field.

Answered on 2026-12-28, each as this spec proposed, the first by the maintainer
directly and the others under the delegation for M3:

1. G5, no write mode, against the recommendation of the kit.
2. G6, the permission asked as the confirmation opens, so that a user who may
   not write sees an active "Scale" and learns it one click later: the sessions
   count every request that is no GET, and who opens details mostly reads.
3. G4 and P8, the typed name for the last instances and for a control plane that
   shrinks, and one click for a worker pool that shrinks, the everyday case,
   which names no Machine.

## Notes and deviations

Measured on 2026-12-28, for the first pull request, on the real project at
`v1.15.1`, with the API server of Kubernetes v1.37.0, by hand and not from
Freelens:

- **The 422 of a failed `test`** (K1) has the reason `Invalid`, empty `details`
  and "the server rejected our request due to an error in our request", the same
  bytes whichever operation failed: a wrong value, a wrong uid, a wrong name of
  an item, an index past the end, an absent parent. A refusal of the schema or of
  a webhook on the object is a 422 with `details.name` and `details.causes`, and
  a webhook also answered a 400 with no `reason`. So the read after a 422 decides,
  as "The modules" says.
- **A `test` with null** passes on an absent `spec.paused` and on an absent
  annotation among others, and fails when the parent of the field is absent or
  the field has a value. That it passes on an absent `replicas` was not tried:
  the webhook sets that number on a MachineDeployment (F9), and the case is that
  of a topology, for the third pull request.
- **The dry run on a KubeadmControlPlane** (F6): with an etcd of its own an even
  number is a 422 with its cause, `cannot be an even number when etcd is
  stacked`, while the same number in the topology of its Cluster is accepted.
- **The media type** is `application/json-patch+json`; `application/json` answers
  415.

Decided while implementing the first pull request, under the delegation and not
by the maintainer:

- **The check of Safety** finds more than "Safety" asks. Three spellings of a
  write escaped its patterns, an optional call, a call through `call` or `apply`
  and a name in brackets, and two more were found beside them: a call with its
  types, `api.patch<T>(...)`, and a method taken out of its object, which writes
  still when the object is a store, since the host binds the methods of its
  stores (`freelens:core/common/k8s-api/kube-object.store.ts:174`). So the check
  finds a method that writes as a member, called or not, and any call through
  `call` or `apply`, whatever the method. It fails too on what the
  host offers that writes without one: its `KubeObjectMenu`, the `sendCommand` of
  its terminal, its functions of `K8s`, which write to any cluster of the catalog
  (`freelens:core/extensions/common-api/k8s-functions.ts:141-225`), and
  `createResourceStack`. It looks for a write in the whole of `src/`, the model
  and `src/main/` included.
- **What the review of that check added.** Among the methods that write are those
  that the host has on the APIs of its own kinds: `scale`, `restart`, `evict`,
  `suspend`, `resume`, `setAsDefault`, `forceDelete` and `deleteWithFinalizers`
  (`freelens:packages/utility-features/kube-api/src/endpoints/`). No method is
  called by a computed name, `api[request.verb](...)`, and `sendBeacon`, which is
  a POST, is a request of the extension's own. No module imports a package but
  the four that the extension runs with, and `src/main/`, which has Node, is its
  three lines. `cluster-writes.ts` exports what the test lists and nothing else,
  each of its three functions asks the closed list first, and `action-dialog.tsx`
  alone imports it, so that no view sends what nobody confirmed (G4). That module
  exports the confirmation and nothing else, and names the three functions in
  their import and in their calls alone, so that it hands none of them on. A
  method that a computed name takes out of its object, to be called later, is not
  found, nor one whose name is computed through more than two pairs of brackets,
  `api[a[b[c[d]]]](...)`.
- **The module of the writes** may not name a merge patch or an apply either, nor
  `forRemoteCluster`, the client of the host for another cluster (G9). Of the
  annotations it may not name the two that turn off a check of the webhook of a
  topology and the one that turns off the preflight checks of a MachineSet: a
  later spec may have to write another.
- **An `ActionPlan` has two members more** than "The confirmation" gives it:
  `acceptedLate`, the words of the notification of a write that the read after it
  found, which differ from those of `accepted`, and `gone`, the sentence of the
  state "Gone" when it is the Cluster or its entry that is not there.
- **A check of G10** starts 500 ms after the last change of the input whatever the
  action, as P6 asks for its own, and the state is "Checking" from the change on.
  A 404 of the check is a refusal with its code, and not "gone", so that "Not
  checked" has its why; with no message, the why is "it gave no answer."
- **A plan gives its writes beside a `problem` too**, as long as the object is
  there. The confirmation lists none of them then, but asks for the permission by
  them as it opens, and follows by them the live value, which is how it sees that
  a write of the state "Not known" has arrived.
- **An input that would change nothing** (G1) turns the button off with no words,
  in the state "Input refused": the form can give its own, as a `problem`.
- **An action of several writes** (G1) stops at the first that is not accepted.
  The confirmation lists the ones before it under "Written already", a
  notification after "Written before it:", and only what is left is sent again.
- **The notification** of a late acceptance is `info` with the confirmation open
  too. That of a write that was not accepted, after a close in flight, begins
  with the title of the action.
- **Words that this spec does not give**: the title "What is not undone" of the
  last part, and "Use not set" for a live value that is not set.
- **The field of the name to type** is between the line that asks for it and the
  buttons, and its text and that of the parts has the color of the values of the
  details. Seen in Freelens on 2026-12-28, at 1280 and at 1024 px: at the end of
  the middle, as it was built first, the field was under the fold while the line
  asked for it, and the color of the dialogs of the host is 3.2 to 1 on its light
  background.
- **The focus while a write is in flight** is on the dialog itself, so that a
  second Enter does not press "Close", and goes back after it to what had it. An
  Enter that is held is ignored.
- **The read after a write** has the 30 seconds of the write. A 2xx whose body
  does not hold the object, by its uid, counts as one that does not parse. When
  the field was not set and still is not, "Not known" says "and the field is
  still not set" in the place of "and the object still has 3".
- **A frame with no cluster** sends nothing: the outcome is `unknown`, and the
  permission `not-known`. It has no words of its own, since the host mounts the
  dialog in the frame of a cluster alone. A review of access that says no is a denial, also when
  it carries an error of its evaluation.
- **The walk of SPEC-0007** knows the field `clusterFrameComponents` of the
  registrations as one with nothing to open: the dialog enters its catalog with
  the first action.
- **The rule on the group of another control plane** ("The modules") comes with
  its line of `ALLOWED_WRITES`, in the fourth pull request, and the lookup of an
  item of a list by its name with its own, in the third, with the outcome `moved`
  and the words for an entry of the topology that is gone.

Measured on 2026-12-28, for the second pull request, on the same project and by
hand too:

- **"Scaling up" is short** (P9): the condition of a MachineDeployment is True
  only until the Machine object exists, about 3 seconds, and the Machine is
  Available about 55 seconds after the write. Until then the counters and
  `Available` say that it is not done. "Scaling down" lasts until the Machine is
  gone, about 16 seconds. The session R2 waits for the counters.
- **A number written on an object whose topology sets it** (F8) is put back in 1
  to 3 seconds, and not without harm: from 1 to 0, the one worker was deleted all
  the same, and its Cluster had none for 40 seconds.
- **`managedFields`** (G3): a write through `scale` leaves an entry with the
  subresource `scale` and no `time`; the controller of a MachineDeployment writes
  its MachineSets as `capi-machinedeployment`, and the topology as
  `capi-topology`. The API server names a manager after the `User-Agent` up to
  its first `/`, and the proxy of the host sends that of the renderer as
  `Freelens` (`freelens:core/main/freelens-proxy/user-agent.ts:13-29`), so a
  write of this extension is not named as another writer.
- **Nothing looks at the bounds of an autoscaler** on a MachineDeployment with no
  topology: with 1 to 3 asked for, 7 is accepted by a dry run. The line "7 is
  outside its bounds." is the only word of it.

Decided while implementing the second pull request, under the delegation and not
by the maintainer:

- **An object whose topology sets the number has no button**, not one that is
  off: the row says who sets it, and its link opens the Cluster. One that its
  topology leaves unset has the button. This is asked before all the rest, so
  that an object with no button gains none by being deleted or gone.
- **Words that this spec does not give**, for a button that is off: "The
  <kind> is being deleted.", "Its Cluster is being deleted.", "Its Cluster is
  still loading." and, for an object that the details still show after it went,
  "The <kind> is not there any more." And, in a confirmation that was open when
  the topology began to set the number, "The topology of the Cluster sets this
  number now."
- **The control plane that holds new Machines back** ("What the confirmation
  says") is named in the tree alone, the one of the three places that reads it. No
  read is added for the page and the panel.
- **What holds the number**, a pause, a rollout or the control plane, is said in
  "What happens then"; "Who else writes this number" has the writers alone.
- **The lines of a rollout** are for the MachineDeployment alone. The strategy
  OnDelete, which has no `maxUnavailable`, gives none: the status model reports no
  rollout under it (SPEC-0003, P4). The two lines that it has came later, with the
  last of these notes. A MachinePool says nothing of a drain.
- **Paused, and a rollout on or paused**: the table of "What the confirmation
  says" has a row for each and does not say what holds when both do. The pause of
  the object or of its Cluster silences "A rollout is on, and goes on with the new
  number." and "Its rollout is paused. Its scaling is not.", since it stops both
  (F13). The line on `maxUnavailable` stays: it holds once the pause ends.
- **What is not undone** is said in the word of what the object counts too: "makes
  new replicas" for a MachinePool that counts replicas.
- **The limit of a drain** is said in whole minutes when it is one, "10 minutes",
  else in seconds. Not set and 0 are both "with no limit of time.", as the project
  reads them.
- **`replicas-managed-by` with an empty value** reads "It is marked as set outside
  Cluster API, and what sets it can write it again."
- **An entry of `managedFields` with no time**, or with one that does not parse,
  counts as older than any that has one; among several with none, or with the same
  time, the last of the list counts. When the last writer is one that G3 leaves
  out, no writer before it is named. An apply with no time counts as the last
  (SPEC-0025, "Notes and deviations").
- **A number that is not set** counts from 0 in "What happens then", and going
  from it to 0 takes nothing away: no Machine is said deleted, nothing is said not
  undone, and no name is typed.
- **The open confirmation follows the object** through its button, which hands it
  the object of each render. When the view goes away the last value stays, and the
  `test` of the uid and of the value decides.
- **The words under the field** (P5) appear after the first change: the form
  starts at the number of now, and the confirming button is off from the start.
- **The walk of SPEC-0007** presses Scale and Escape and nothing else, and allows
  the POST of the access review in its own check alone, where it counts it.
- **The button has a frame**, and is no text button as those beside it. Seen in
  Freelens on 2026-12-28: a text button with no underline, as it was built first
  for one that is off, read as one more word of the row, "set by its
  MachineDeployment Scale", and one that is on as a link to somewhere.
- **D5 is in the restricted session**, which has the identity that reads alone,
  and not in the session `actions`.
- **The reason of a button that is off** is shown on focus by the
  extension, since the `Tooltip` of the host follows the pointer alone.
- **A request held on its way** ("Tried before the code") is held by the Fetch
  domain of the DevTools protocol, on one path, and not by a route of Playwright,
  which holds a request before it leaves and no later, while a 500 after a write
  that was applied needs the answer. The first run of the session showed both
  (52340193072, on 2026-12-28).
- **The session `actions`** runs after that of the health checks, with a limit of
  600 seconds, and its first run took 97, so the job of the full scope goes from
  265 to 275 minutes. The limit of the sessions of the real tier goes from 85
  to 95 minutes, and its job from 135 to 145, for the 12 minutes that R2 takes at
  worst (TESTING.md, "The workflows").
- **R2** gives each of its two objects a selector of its own, so that neither
  counts a Machine of the other, and deletes both at its end.

Decided while implementing what SPEC-0021, SPEC-0024, SPEC-0025 and SPEC-0026
ask of the requests and of the confirmation, before any of their actions, under
the delegation for milestone 3 and not by the maintainer. Every member below is
optional, and an action that has none of them looks and behaves as this spec
says:

- **`WriteRequest` is a union of four**, by `verb`: `patch`, the `FieldPatch` of
  this spec with its shape as it was; `annotate`, the `AnnotationPatch` of
  SPEC-0021; `delete`, the `DeleteRequest` of SPEC-0021; and `create`, the
  `ObjectCreate` of SPEC-0024. An annotation can be written by two of them. A
  `FieldPatch` with the path of an annotation is for one that is taken away
  alone and tests a second field, as the pause (SPEC-0019); an `AnnotationPatch`
  is for a mark, which is set too, on an object that may have no annotations.
- **A line of `ALLOWED_WRITES`** is of a verb, and can be marked `checkOnly`: it
  is sent as a dry run and never as a write (SPEC-0025). `checkWrite` takes a
  `patch` and a `create` alone, and throws on the others before anything leaves.
  The module takes no list from a test, so that the build stays closed: the
  tests put their lines in the array and take them out, and the check of Safety
  fails on another module that names it. No verb has its line before its action.
- **`WriteOutcome`** gains, for a create and its dry run alone, `warnings` and
  `answer` when it is accepted and `causes` when it is refused.
- **The read after a write** follows a 409 of a DELETE too (SPEC-0021). A DELETE
  that is answered with a `Status` of success is accepted: the API server gives
  it in the place of the object when that had no finalizer and is gone at once
  (measured).
- **`mayDo`** asks G6 for a verb and a resource that no write names yet, over
  the same one POST as `mayWrite`; **`lookFor`** looks for the object of a
  create that nobody could tell the end of.
- **`Action`** gains `uid` in its `object`, which can be a function of the
  input, and `Aside`, `asks`, `guarded`, `quiet`, `opened`, `accepted` and
  `stored`; the form gains `causes`.
- **`asks`**: its one answer is the permission of every write of the plan and of
  its check.
- **`ActionPlan`** gains `lists`, `waiting`, `preview`, `acknowledge`,
  `checkWords`, `othersTitle`, `deleting`, `notReady`, `missing`, `notice`,
  `afterDenial`, `unchecked` and `refusalLines`.
- **Six states** join the table of "The confirmation", here with their place:
  Not ready after Not allowed; Reading after Input refused; Unchecked after
  Refused by a check; To acknowledge after Name to type; Look again and Warned
  after Not checked. "Not known" of a create is not a state: it stands beside
  the state, whatever that is. DESIGN.md, "Actions", has the whole table.
- **In G11**, an action that makes an object stands on the page of its kind and
  in the details of what it starts from. **In G7**, an action that is `quiet`
  repeats no message of the API server outside the confirmation (SPEC-0024,
  P13).
- **In G4**, the field of the name of an action with no form is not drawn while
  a `problem` says that the action cannot be done (SPEC-0026).
- **In "Safety"**, the module has one call each of `.patch(`, `.del(`, `.get(`,
  `.post(` and `getResponse`, the last a POST and the one place where a method
  is written: it sends a create or its dry run, since the other calls keep
  neither the causes nor the warnings of an answer (SPEC-0024, H1), and no other
  module names it. The DELETE has its options in its body and no query. So the
  module sends, beside the writes, their dry runs, the GET and the POST of the
  review. A write with no uid throws, as one off the list does, but a create,
  which has none. The `.get("warning")` of the headers is left out of the count:
  the type of the host gives them no other reader.

Amended by SPEC-0019, in its first pull request, for "The modules", "The
requests" and "The confirmation"; an action that uses none of it is as this spec
says:

- **`FieldPatch`**: `to` can be null, and the field is then taken away, by a
  `remove`; the value of a guard can be null, for a field that is not set, or a
  boolean; and `also` holds more changes of the same object in the same request.
  Every `test` comes before every change.
- **`ALLOWED_WRITES`** holds the values that a field may be given, beside its
  path, where a spec closes them: `spec.paused` of a Cluster to `true` or taken
  away, and its annotation `cluster.x-k8s.io/paused` taken away alone. A request
  with another value throws before anything leaves, and so does one whose `also`
  is not in the list.
- **The read after a 422 or after no answer** looks at every field of a request:
  it is done when each has its new value, as before when each has its old one,
  and `changed` otherwise, also when a guard does not hold any more, but for a
  guard `toEnter` (corrected on 2026-12-31, below). A `false` counts as taken
  away.
- **"Changed"** can rest on more than one value: a plan gives them as text, its
  `basis`, with the words and the button of "Changed". While the basis of now is
  not the one shown, the confirmation keeps the plan that it showed, and the
  button takes that of now.

Amended by SPEC-0020, in its first pull request, for "The modules", "The
confirmation" and the list of allowed writes:

- `ALLOWED_WRITES` has two lines more, both PATCH of `/spec/rollout/after`: of
  `machinedeployments` of `cluster.x-k8s.io`, and of `kubeadmcontrolplanes` of
  `controlplane.cluster.x-k8s.io` (SPEC-0020, P2).
- `FieldPatch.to` can be `SERVER_NOW`, which `sendWrite` turns into a date once,
  before it sends. The read after the answer compares with that date, and an
  outcome `unknown` carries it as `sent`.
- The confirmation keeps the date of each `unknown` while it is open: a live value,
  or that of an outcome `changed`, equal to one of them is accepted, late.
- For such a write, the words of the state "Changed" and of its button and those of
  "Not known" are those of a date (SPEC-0020, P8).
- The button beside a field is one component, `ActionButton`, which the button
  Scale draws too.
- `src/renderer/writes/server-clock.ts` hears the `Date` header of each answer
  under 500 to `cluster-writes.ts` (SPEC-0020, P3).
- By G3 a date that `clusterctl` wrote last names it among who else writes the
  field, though it is a tool of the project: a user restarts with it by hand.

Amended by SPEC-0026, in the pull request of its action, for "Safety", G8 and
G11:

- **A second module of the renderer calls `KubeJsonApi.forCluster`**,
  `src/renderer/reads/management-nodes-read.ts`, for the cluster of the frame.
  `read-only.test.ts` names the two, and holds this one to one `.get(` of
  `/api/v1/nodes` and to no other method. Every write, dry run and question
  about a permission still leaves from `cluster-writes.ts` alone.
- **`ALLOWED_WRITES`** has one line more, its first DELETE, of `clusters` of
  `cluster.x-k8s.io`.
- **What scrolls in the confirmation is a stop of Tab** when it holds no control,
  as its content is once it is longer than the window. The browser makes it one by
  itself, for the keyboard to scroll it; the dialog counted its controls alone, so
  that Tab went past it, and only a pointer reached the last words.
- **An action on the whole object** has its icon in the toolbar of the drawer,
  `ToolbarIcon`, which is off as the button of a field is: `aria-disabled`, with
  its stop of Tab and its reason.

Amended by SPEC-0021, in its first pull request, under the delegation for
milestone 3 and not by the maintainer:

- **The DELETE of a Machine** is one line more of `ALLOWED_WRITES`, with the verb
  `delete` and no field, and the same line in the check of Safety (G8). Its
  confirmation lists it as "DELETE Machine default/md-0-abc".
- **Its icon in the toolbar** (G11) has "Delete" as its tooltip, and an accessible
  name that says the kind and the name.
- **"What can hold it"** is the title that this action gives to the part on who
  else writes, since nobody else writes a deletion.

Amended by SPEC-0021, in its second pull request, for the marks, under the
delegation for milestone 3 and not by the maintainer:

- **The first `annotate`.** `ALLOWED_WRITES` gains three lines, one for each mark
  of `machines`, by its key, and the check of Safety the same three (G8). Another
  key, and the same key on another kind, throws before anything leaves.
- **After the write** (G7): the notification of a mark whose whole effect is there
  once it is accepted says so, as "Machine md-0-abc is marked to go first." Force
  remediation asks others to act, and keeps "Asked to".
- **In the toolbar** (G11) an action can be an item of a menu too. The opener of
  its confirmation is the button of the menu, which stays while the item goes, so
  the focus has a place to come back to.
- **No dry run** (G10): a mark that is refused writes nothing, and the plan of a
  mark has no `check`.

Amended by SPEC-0022, the kubeconfig of a workload cluster, with no ground rule
changed:

- **The types** ("The modules"): a write can be of the verb `kubeconfig`, which has
  the message for the main process beside its target; its outcome is `told`, with
  the words of "The outcomes" of SPEC-0022. An `ActionPlan` can give its own titles
  of the list of writes, of the row of the place and of the last part: "What is read
  and written", "Read from", "Keep in mind".
- **G6**: the question can be about `get`, with the name of the Secret. "Not
  allowed" then says "Your account may not get the Secret md-kubeconfig in the
  namespace default."
- **G8**: `ALLOWED_WRITES` has the core group, `secrets`, the verb `kubeconfig` and
  its acts, "add", "save", "remove" and "open". `sendWrite` hands that verb to the
  main process by the one `Renderer.Ipc.invoke` of the extension, and reads nothing
  after it. `tellMain` does the same where the confirmation is not, for the menu of
  the catalog and for Open, and takes no other verb: so the confirmation stays the
  one module that imports what sends to a cluster (G4).
- **"Safety"**: a second module names `forCluster`,
  `src/main/kubeconfig/secret-read.ts`, for one GET and no write.
- **G11**: the menu of an entry in the catalog has "Remove from Freelens" and
  "Settings". The entry is no object of the cluster, and the catalog has no frame of
  one, so the `ConfirmDialog` of the host asks there. Open and Remove stay on for a
  Cluster that is being deleted: they touch the entry alone, and its file outlives
  the Cluster.

Amended by SPEC-0023, as its "Changes to the approved specs" says, for G9: "a
request to any cluster but that of the frame" is never sent, but the GETs of
SPEC-0023. G8 is not touched: that feature writes to no cluster, and its one
module that reads another cluster stays under every other rule of
`read-only.test.ts`.

Amended by SPEC-0025, with the upgrade of a Cluster, under the delegation for
milestone 3 and not by the maintainer:

- **A guard** of a `FieldPatch` can be a boolean, or null for a field that is not
  set: the upgrade tests `/spec/paused` so. The guards stand after the `test` of
  the uid and before that of the value.
- **A `FieldPatch` has a `noun`** for the words of "Changed", which say "This
  version changed while you were here" for it, and "number" without it.
- **`ALLOWED_WRITES` gains three lines**: `/spec/topology/version` of `clusters`,
  and, each marked `checkOnly`, `/spec/version` of `kubeadmcontrolplanes` and of
  the control plane of another provider. The rule on the group of such a control
  plane ("The modules") so comes with this last line, before that for
  `/spec/replicas`, which stays for the fourth pull request.
- **That rule names `x-k8s.io` too.** `x-k8s.io` does not end in `.k8s.io`, so the
  words of "The modules" refuse none of its groups. The code refuses `k8s.io`,
  `x-k8s.io` and what ends in either, but for what ends in `.cluster.x-k8s.io`.
- **The module reads one ClusterClass by its name**, `readClusterClass`: one GET,
  5 seconds at most, whose answer is found, not found after a 404, or not read
  after anything else. In "Safety" the module still has one call of `.get(`,
  which this read and the read after a write share.
- **In G4**, an upgrade takes no typed name, since the Machines that it replaces
  come back. A box to tick stands in its place, since the version cannot.

Decided while implementing the third and the fourth pull request, which are one,
the workers of a topology and the control planes, under the delegation for
milestone 3 and not by the maintainer:

- **An object whose topology sets the number has the button now**, on, and what it
  writes is the topology. The note above that says that it has none held until this
  pull request. The one object with no button is a control plane whose kind has no
  number to write (P1), or whose definition was not read.
- **A change of who sets the number while the confirmation is open** is a `problem`
  and writes nothing, both ways: "The topology of the Cluster sets this number now."
  and "The topology of the Cluster does not set this number any more." What is
  written never changes from one object to another under the eyes of the user. An
  entry that only moved in its list is not such a change: the plan follows its
  index.
- **An entry that is gone after a send** has words of its own, with its name: "The
  entry md-0 is not in the topology of the Cluster any more." While the confirmation
  is open, before a send, it is the reason of the button that is off, "The topology
  of its Cluster has no entry for it.", from the details of the object and from Parts
  alike.
- **The confirmation of a part** follows its entry from the table and not from its
  row, which goes with the entry, and its button with it. Without the entry, or while
  the entry has no object, it has the words of P4 and writes nothing, until they are
  back. When the entry has another object by now, that of the confirmation "is not
  there any more".
- **A Cluster that went while the confirmation was open** in the details of its
  MachineDeployment, of its MachinePool or of its control plane is "The Cluster is not
  there any more.", when the topology owns the object. The button beside it says as
  for any Cluster that the view does not have, "Its Cluster was not read, so who sets
  this number is not known." Of a control plane, it is said when no Cluster that was
  read names it any more, and of one of another provider also when no topology sets
  its number, since the reference of a Cluster is what makes it one (SPEC-0003, P15).
- **Which of the outcomes a 422 is**, for an item of a list, is told by the read
  after it alone: a `test` that failed has the same bytes for another name and for an
  index past the end (measured). An entry that moved and has another number too is
  "Changed" and not "Moved". An entry of the same name in the other list is never
  taken for it. After an end that says nothing, with the number of before at another
  index, the outcome is "Not known", since the request can still arrive.
- **Words that this spec does not give**: for a part whose object is still loading,
  whose button is off, "Its object is still loading."; for every part of a Cluster
  that went, "The Cluster is not there any more."; and, in a confirmation of another
  control plane that lost its number meanwhile, "The <kind> has no number of replicas
  any more."
- **A MachinePool counts "replicas" in Parts**, since the details of a Cluster do not
  read its infrastructure, which says whether it has Machines (SPEC-0010, P4). In its
  own details it counts as there.
- **The control plane that holds new Machines back** is named in Parts too, beside the
  tree: the details of the Cluster have its status.
- **The drain and the rollout** are said of a kubeadm control plane as of a
  MachineDeployment, but for `maxUnavailable`: the drain by the limit of its template,
  and "A rollout is on, and goes on with the new number." (F11).
- **From 2 members to 1** the confirmation of a kubeadm control plane says "Then one
  is left, and the control plane does not survive its loss." alone, since it has 2
  already.
- **One member more or fewer** is said in the singular with no "one at a time".
- **The last writer of a number in a topology** (G3) is read on the Cluster, in the
  entry of `managedFields` of that item, by its name, `lastManagerOfEntry`. The
  entry of a write from here stands beside that of who applied the Cluster
  (measured).
- **Another control plane whose definition was not read** has no button: the plural
  of its kind is not known, so there is no request to send.
- **A control plane with the label of a topology whose Cluster has none** has the
  button off, with "The topology of its Cluster has no entry for it."
- **"which asks for 5"** (P9) is in the row Desired alone. The lists and the
  searches keep their words, and Parts shows the number of the entry itself. It
  shows also while the object holds no number.
- **The line of `ALLOWED_WRITES` for the number of another control plane** is a
  write on any group and any resource, under the limits of the rule on its group
  ("The modules"). The guard of the kind is `controlPlaneScalingOf`: one of another
  provider has a button only when a Cluster that was read names it, since the
  reference alone gives an object that role (SPEC-0003, P15). In the tree, another
  object of the same kind has the same sections and no button.
- **A control plane with a scale and no number yet** (P1) shows its counters, each
  "N/A, not written yet", and the button at Desired, as a KubeadmControlPlane does. It
  is no kind "that keeps no replicas", in the list too (SPEC-0011, P8 and P14).
- **`ALLOWED_WRITES` gains five lines**: the numbers of the two lists of the workers,
  with `<n>` in the place of the index, that of the control plane in the topology,
  and `/spec/replicas` of `kubeadmcontrolplanes` and of another control plane. A path
  through a list with no guard on the name of its item throws before anything
  leaves (G2).
- **The scale of a definition** (F16) is read with the rest of the reference: a
  version whose `specReplicasPath` is `.spec.replicas`. No read is added.
- **The place where the focus goes back** in Parts is the button of the same accessible
  name, since every row has one.
  When none has that name any more, it is the first button Scale of the view.
- **A part with no object** has a button named after its entry, "Scale md-0". The two
  states of a part are one button, which keeps the focus over a new read of its
  object.
- **The hint of an even number** is there only while the form refuses nothing, and
  is tied to the field as a refusal is.
- **The drawer of a MachineSet** is given no status of its Cluster: no topology sets
  its number, so no line of a topology is ever said of it.
- **R3 deletes no member.** The case R4 of SPEC-0021, which wants a control plane of
  three, stays a case of its own that `kubectl` takes to three and back, so that
  neither of the two fails for the other.

Of the sessions, decided while implementing the same pull request and not by the
maintainer. Every one of these steps ran on a workstation on 2026-12-30, with
Freelens `v2.2.0`, before the merge: those on the definitions, the focus of the
button in Parts among them, and R1 and R3 on the real project at `v1.15.1`.

- **D4** has beside the entry of a MachineDeployment one of the same name, with
  another number, in the list of the MachinePools, and reads that it is never
  written. An entry is taken away with its whole list, since the API server refuses
  an empty one: under a confirmation that the details of the MachineDeployment
  opened, under one of the table Parts, and while the PATCH is on its way.
- **D7** is one policy with two validations, 5 members with the reason Invalid and 7
  with Forbidden. The identity that may patch the Clusters alone sees that it may
  confirm, and cancels: nothing is written in the restricted session.
- **R1 and R3** log what the row Desired says on the way, "which asks for" included,
  and check neither it nor the activity, which are too short to be met at every run.
- **R1, the MachinePool** is done when `status.replicas`, its Machines and the row
  Current say the number. The row Available never does: `freelens-capi-mp` has no
  network add-on, so none of its replicas is ever available.
- **R3, the number that is put back**: `kubectl` holds the controller of the control
  plane by the annotation of its pause, then writes the number and takes the
  annotation off in one request, so that no member is made or deleted for the number
  of a moment. The controller first says that its pause is over, and does nothing
  else in that round
  (`controlplane/kubeadm/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:255-257`),
  and the topology puts the number back meanwhile. Written while the annotation is
  there, it stays: the first run waited 30 seconds for it, on 2026-12-30, and the
  topology put it back as the annotation went.
- **A number that a failed case left** in a topology is put back by `kubectl`, with
  the same tests of the uid, of the name and of the value as the write of the
  extension.

Amended by SPEC-0019, in its second pull request, for the list of allowed writes:
`ALLOWED_WRITES` has `spec.paused` of `machinedeployments` too, to `true` or taken
away. A `false` found in the read after a write counts as taken away there as for
a Cluster.

Amended by SPEC-0020, in its second pull request, for "The modules" and the list of
allowed writes:

- `ALLOWED_WRITES` has two lines more, both PATCH of `clusters` of
  `cluster.x-k8s.io`: `/spec/topology/workers/machineDeployments/<n>/rollout/after`,
  under the guard on the name of the entry (G2), and
  `/spec/topology/controlPlane/rollout/after`. With those of its first pull request
  the restart has four.
- The field of a part in the topology, with the target of its write, its place and its
  value, comes from `fieldOfEntry` and `fieldOfControlPlane` of
  `src/common/views/action-facts.ts`, which the scaling and the restart call. What a
  scaling writes and says does not change.
- `lastManagerOfEntry` follows the date of an entry too, when it is asked for it (G3).

Corrected on 2026-12-31, after a review of the code of every action, by a decision
of the implementation and not of the maintainer:

- **The live value** can be known from an answer of the API server alone, the read
  after a 422 or after no answer, before the view has it, and for as long as the page
  is open where the view reads the kind once (SPEC-0004, P19). "Use 5" took it for
  the write, while the rest of the confirmation went on from the number of the view:
  a control plane that would go from 5 to 3 read "2 more Machines are created", its
  form said "1 now", and no name was asked for (G4, P8). The dialog now gives the
  action that value, as the second argument of `plan` and as `now` of the form and of
  the preview, until the view has another one than before. The action says from it all
  that it says from that of the view, by `scalingFrom`, and by `restartFrom` and
  `upgradingFrom` for SPEC-0020 and SPEC-0025. A plan with a `basis` is still refuted
  as a whole.
- **A guard that only lets a write in** is marked `toEnter`, as `spec.paused` beside
  the version of an upgrade (SPEC-0025, P2). The read after a write does not count it
  among what was written: with the value that was asked, the write is accepted, late,
  whatever that field is by then. With the value of before, after a 422, the outcome is
  `moved`, with the field that kept the write out as its `beside`: "The Cluster was
  paused meanwhile, and nothing was written.", or, when that field is not a pause, the
  words of "Moved" with "The Cluster" in the place of the list. After no answer it
  is `unknown`, as without the guard. It was `changed` in each case: with the version of
  before the open confirmation then said nothing, and the notification "it was v1.36.4
  and is now v1.36.4". A guard with no mark counts as before, as the other form of a
  pause, which leaves the Cluster paused.
- **An outcome `changed` after no answer** is `unanswered`: the write can have arrived
  before the value changed again. The notification of an action whose "Changed" has its
  own words then leaves out "Nothing was written.", which it said after any end (G7).

Corrected on 2026-12-31, when the words of the confirmation were read against the
sources at both releases, and not by the maintainer:

- **F13 said that a pause of the rollouts never stops the scaling.** Under
  `OnDelete` it can, and the confirmation promised Machines, or a deletion, that
  wait for the resume. It says so first now. The lines of before follow, since they
  hold from the resume on.
- **That line goes by the counters alone** (until 2027-01-01, below), since the row
  of a scaling does not have the MachineSets, and no read is added for it. So it is
  also said of an older MachineSet that alone has Machines, where a lower number
  does not wait; and it is not said while the counters are equal and an older
  MachineSet still asks for a Machine that somebody deleted, which the row Rollouts
  sees (SPEC-0019).
- **F12 gave the order of one MachineSet as that of a MachineDeployment.** With
  Machines of more than one, a line more says that those of the older ones can go
  first, as the confirmation of "Mark to go first" says already (SPEC-0021).
- **Both were then seen on the real project**, at `v1.15.1` in Freelens 2.2.0 on the
  same day, by a script that is not in the repository. Under `OnDelete`, with the
  rollouts paused halfway, 3 to 5 left 3 Machines for the 45 seconds that were
  watched. From 5 to 4, the rollouts resumed, the one Machine of the older MachineSet
  went, and the marked one of the current MachineSet stayed. No session has these
  states: D6 opens the confirmation of a MachineDeployment under `OnDelete` whose
  Machines are of an older MachineSet, where no controller runs, and none pauses its
  rollouts.

Corrected on 2026-12-31 with SPEC-0021, under the delegation for milestone 3 and not by
the maintainer, for F11, F12 and "What the confirmation says":

- **What holds new Machines back** was said of a control plane that is Provisioning or
  Upgrading alone. A MachineSet makes none either while the topology asks for a version
  that its control plane has not got, nor while a check refuses its own version, and a
  KubeadmControlPlane none while it waits for its upgrade. `newMachineHoldOf` of
  `src/common/views/action-facts.ts` gives the first of these that holds, for the
  scaling, the restart (SPEC-0020) and the actions on a Machine (SPEC-0021).
- **The version of a MachineDeployment** is that of its template, which its current
  MachineSet has too, but while its rollouts are paused (below).
- **Provisioning** is what the check of the project reads, a control plane that reports
  no version yet, and no more the activity of the status model, which a
  KubeadmControlPlane has while any of its Machines comes up.
- **Where it is said** does not change for the workers: in the tree and in Parts, which
  read the control plane. A KubeadmControlPlane says it of itself wherever its Cluster
  was read.
- **What has no line**: the annotation of a bootstrap template, the gate and the flag of
  the controllers that turn a check off, for which the words say "can wait"; and the
  scaling down of a KubeadmControlPlane, which waits for the upgrade too
  (`scale.go:164`).

Corrected on 2026-12-31, after a second reading of the changes of that day, by a
decision of the implementation and not of the maintainer:

- **While its rollouts are paused** a MachineDeployment was judged by the version of its
  template, though the number goes to the MachineSets that it has (F13). With a template
  that went to the version of its control plane during the pause, the confirmation said
  "Its rollout is paused. Its scaling is not.", and no Machine is made before the resume;
  with one that went ahead of it, that new Machines can wait, and they are made at once.
  `versionHoldOf` of `src/common/views/action-facts.ts` was then asked for each version
  that the status reports (until 2027-01-01, below). With none reported there was no line.
- **"Machines of its older MachineSets can go before these"** was said of one that may
  have a single MachineSet: a rollout that is on, or paused, does not tell. The words
  begin with that condition now.
- **A MachineDeployment that is paused as a whole** was said to have Machines of an older
  template, by counters that nobody writes until the pause ends.
- **Who wrote a value last** is known of that of the view alone. The line on the last
  manager stayed beside a number that an answer had given, and so did that of a restart
  (SPEC-0020) and of an upgrade (SPEC-0025), which said that this manager goes on asking
  for a version that it never wrote. It goes with the value of the view.
- **"Send it again."** was all that "Moved" said, and a view that read the object once
  has the place in the list, and the value of a guard, of that read: each send was kept
  out again, for as long as the page was open. The words say now what to do then.
- **The first two were then seen on the real project**, at `v1.15.1` in Freelens 2.2.0 on
  the same day, by a script that is not in the repository:
  - with the rollouts paused, 2 Machines at v1.36.4, a template at v1.37.0 and the
    control plane at v1.37.0, Scale from the tree said "It has Machines at v1.36.4 and the
    control plane is at v1.37.0: new ones can wait until its rollouts are resumed." From 2
    to 4 there were still 2 after 45 seconds, and 4 once the rollouts were resumed;
  - with the control plane at v1.36.4, and so only the template ahead of it, there was no
    line of versions, and the 4 Machines were there after 22 seconds, the rollouts still
    paused;
  - Scale from the page of the MachineDeployments said no line of versions in either
    case, since that page reads no control plane;
  - halfway through a rollout, from 2 to 1, the confirmation said "With Machines of more
    than one MachineSet, those of the older ones can go first, whatever is marked."
- **The others** are held by the unit cases alone.

Corrected on 2027-01-01, after an independent reading of the corrections of the day
before, by a decision of the implementation and not of the maintainer, for F12, F13 and
"What the confirmation says":

- **F13 gave each MachineSet a share of a new number** while the rollouts are paused
  under `RollingUpdate`. The project computes one, and it is always nothing: the whole
  difference goes to the largest. So a higher number can make Machines of an older
  MachineSet, and the confirmation did not say that the resume replaces them; and a
  lower one takes away also what a rollout that stopped halfway has over the number,
  while the words counted the difference of the two numbers alone. Each has its line.
- **What holds a new Machine back** was asked of every version that the status reports,
  that of a MachineSet that makes none included. It is asked of the MachineSet that
  makes the new ones: `pausedScalingOf` of `src/common/views/rollout-pause.ts` picks it
  as the project does, and says how many Machines there are over the number.
- **Where a check refuses the version of the template too**, the resume alone brings no
  new Machine. A first form of that line left its place then to that of the template,
  beside the one which says that the resume replaces the new Machines: of the two one
  had none before the versions are the same, and the other had them. One line says both
  waits. `holdUnderPauseOf` of the same file picks it, and "Pause rollouts" says it too,
  where the older MachineSet gets the number back (SPEC-0019, F12).
- **The row of a scaling has the MachineSets** now, as the drawer, the tree and the
  table Parts have read them, and the line of `OnDelete` asks them first. So it is said
  also while the counters are equal and an older MachineSet still asks for a Machine
  that somebody deleted. It is still said of a lower number of an older one that alone
  has Machines, which does not wait.
- **Compared with a model of the scaling of the project**, written for this and kept out
  of the repository, over 10,656 states at rest of up to three MachineSets and 63,840
  new numbers, the lines are right but for 144, all of one state, which is left as it
  is. With a `maxSurge` of 2 or more the current MachineSet can ask, between two steps,
  for more than the number. Asked for just as many, the project makes no Machine and
  takes the older ones away, while the confirmation says that Machines are created.
- **Seen on the real project**, at `v1.15.1` in Freelens 2.2.0 on the same day, by
  scripts that are not in the repository, with a `maxSurge` of 1 and the rollouts paused:
  - of 3, with 2 older Machines and 2 new ones, Scale to 5 said "2 more Machines are
    created, all together.", and the current MachineSet had 4 within 2 seconds. Then to
    4 it said "1 Machine is deleted" and "With its rollout paused it has 1 Machine over
    its number, which can go too." Both older ones were gone after 5 seconds;
  - of 3, with 3 older Machines and a new one that was still starting, Scale to 4 said
    "Its rollouts are paused: the new Machines are of an older MachineSet, and the
    resume replaces them." The older MachineSet had 4 within 2 seconds. Once the
    rollouts were resumed, and the new one was available, it asked for 3 and the current
    one for 2;
  - with 2 older Machines at v1.36.4, a template and a control plane at v1.37.0, Scale
    to 3 from the tree said "With its rollouts paused a new Machine is at v1.36.4, and
    the control plane is at v1.37.0: new ones can wait until the resume." The older
    MachineSet asked for 3 and still had 2 after 50 seconds, with the two checks on the
    version in its `ScalingUp`;
  - with the template at v1.36.4 too, Scale to 3 from the tree said "It is at v1.36.4
    and the control plane at v1.37.0: new Machines can wait until they are the same."
    There were still 2 after 45 seconds, and a minute after the resume the current
    MachineSet had none of its own, with the same two checks. The line on the older
    MachineSet says both waits now;
  - under `OnDelete`, with 2 Machines to have, one of them replaced, the rollouts then
    paused and the older one deleted, the counters said 1 Machine and 1 up to date, and
    the older MachineSet still asked for 1. Scale to 3 said "Its rollouts are paused,
    with Machines of an older template: it may scale only once they are resumed." There
    was still 1 Machine after 45 seconds, and 3 within 4 seconds of the resume.

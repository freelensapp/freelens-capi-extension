# SPEC-0024: Creating a Cluster from a ClusterClass

- **Status:** Approved
- **Milestone:** `M3` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.15.1`, commit
  `b56eefae9e83115018d55dcd0e449a9322545f92`, and `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, for what differs
- **Freelens:** 2.2.0, tag `v2.2.0`, commit `29ebe74`
- **Dependencies:** [SPEC-0018](SPEC-0018-ground-rules-and-scaling.md) (G1 to
  G12, the module of the writes, the confirmation),
  [SPEC-0001](SPEC-0001-reconnaissance.md) (A1, A3, A7),
  [SPEC-0003](SPEC-0003-status-model.md), [SPEC-0004](SPEC-0004-clusters.md),
  [SPEC-0012](SPEC-0012-cluster-classes.md) (P1),
  [SPEC-0014](SPEC-0014-bootstrap-and-add-ons.md) (P3)
- **Approval:** Approved on 2026-12-28 under the maintainer's delegation for the
  work inside M3 (SPEC-0018), after an independent review applied in full and a
  last one over SPEC-0024 to SPEC-0026 together, with what was measured the same day

This feature writes to the cluster.

## Goal

Who has a ClusterClass and wants a cluster from it writes a name, fills what the
class requires and presses one button, in two minutes and with no YAML by hand.
Before the button they see the exact object, and each value that the check of
the project refuses, at its field.

## Upstream reference

A functional reference only: no code, style or text is copied. The book creates
a Cluster with `clusterctl generate cluster`, which fills a template of a
provider with the variables of the shell, and pipes it to `kubectl apply`
(`docs/book/src/user/quick-start.md:898-918`): a wrong variable shows only then.
Here one POST creates the Cluster, from what the class says of itself.

## Scope

Included: one Cluster with a managed topology, from a class of its namespace or
of another: name, namespace, labels, version, the replicas of the control plane,
the workers with their class and replicas, the variables of the Cluster, and the
ranges of its network.

Excluded, and where it goes:

- a Cluster with no topology, whose objects are those of each provider;
- every other field of a topology: the variables of one part (overrides), the
  `version` of a part, health checks, rollout, taints, timeouts, gates,
  metadata of a part, annotations, `paused`, `apiServerPort`. Copy gives the
  object, and the host creates it after an edit, in its tab "Create resource";
- changing a variable of a Cluster that exists: no row of the roadmap has it;
- making or changing a ClusterClass;
- its upgrade (SPEC-0025), its kubeconfig (SPEC-0022), its deletion (SPEC-0026).

## The host and the project, as read

Paths of the project are at `v1.15.1`; `W` is
`core/webhooks/admission/cluster.go`, `types/` is `api/core/v1beta2/`;
`freelens:` as in SPEC-0018. "Measured" is measured on a real project on
2026-12-28, at `v1.15.1`. SPEC-0018 has the facts of the client (H1 to H4), of
the dialog (H5, H6) and of the API server.

### The host

- **H1.** `getResponse(path, { query }, init)` of the client of
  `KubeJsonApi.forCluster` gives the answer itself, with its status, its headers
  and its whole body, and serialises nothing: the method in capitals, the
  content type and the body as text are the caller's. `post` of the same client
  keeps of a refusal the message and the code alone, not the fields
  (`freelens:utility/json-api/src/json-api.ts:227-263,332-352,359-365`).
- **H2.** `addRemoveButtons={{ onAdd, addTooltip }}` of a list draws the round
  button with which the pages of the host create; it has no disabled state
  (`freelens:core/renderer/components/item-object-list/list-layout.tsx:118`;
  `freelens:core/renderer/components/add-remove-buttons/add-remove-buttons.tsx:16-46`).
- **H3.** A `Dialog` that is `pinned` hears neither Escape nor a click outside,
  and Escape then reaches the drawer under it, which listens on the window
  (`freelens:core/renderer/components/dialog/dialog.tsx:118-157`;
  `freelens:core/renderer/components/drawer/drawer.tsx:89-94`).
- **H4.** The tab "Create resource" runs `kubectl apply`, which writes over a
  Cluster that has the name already, and an extension cannot open it
  (`freelens:core/main/resource-applier/resource-applier.ts:67-100`;
  `freelens:core/extensions/renderer-api/components.ts:212-232`).
- **H5.** The host exports no writer of YAML; its own catalog has `js-yaml`
  5.6.1 (`freelens:pnpm-workspace.yaml:117`).

### The Cluster

- **F1.** Required are the name, the namespace, `classRef.name` and `version`. A
  part that is there and empty is refused (`types/cluster_types.go:558-586,619,
  869,1443`): `workers: {}` was measured, 422.
- **F2.** The name is also the value of a label: 63 characters at most
  (`W:165-177`); a capital letter is refused, a dot is not (measured).
- **F3.** A version without its `v` gets it; after it stands any semantic
  version, with a suffix as `-rc.1` or `+k3s1` too (`W:98-100,387-412`). When
  the class lists `kubernetesVersions`, oldest first, only those pass; when it
  does not, any does, `v1.12.0` measured (`W:1485-1495`;
  `types/clusterclass_types.go:142-153`).
- **F4.** Replicas of 0 or 2 for a kubeadm control plane pass the webhook of the
  Cluster (measured), and are refused when the topology makes the
  KubeadmControlPlane: the Cluster exists and stays with no control plane
  (`controlplane/kubeadm/webhooks/admission/kubeadmcontrolplane.go:263-287`;
  SPEC-0018, F2, F4).
- **F5.** Left out, the replicas are 1, or the least of the bounds of an
  autoscaler; a control plane of another provider gets no number, since it need
  not have the field (`kubeadmcontrolplane.go:68-73`;
  `core/webhooks/admission/machinedeployment.go:361-431`;
  `exp/topology/desiredstate/desired_state.go:440-447`). A number for workers
  whose class has the bounds of an autoscaler is refused (`W:1619-1672`).
- **F6.** Two workers of one list cannot have the same name; a class of workers
  that the ClusterClass has not is refused (measured;
  `internal/topology/check/compatibility.go:337-428`).
- **F7.** The ranges of the network are checked one by one as ranges, and
  nothing checks that they do not overlap (`W:209-214`). Of the service domain
  the schema checks the length alone, 253 at most
  (`api/core/v1beta2/cluster_types.go:1460-1464`).
- **F8.** A ClusterResourceSet takes the Clusters of its own namespace whose
  labels match its selector, an empty one takes none
  (`core/reconcilers/clusterresourceset/clusterresourceset_controller.go:262-290`).
  Nothing refuses a Cluster that none takes, and with no network add-on its
  Nodes never become Ready. One that applies once does not apply again when the
  first control plane Machine is replaced: its binding still says applied, and
  the Nodes stay not Ready until somebody deletes the binding, which its
  controller makes anew (measured).

### The class and its variables

- **F9.** A class that is not there, or not reconciled, does not refuse the
  Cluster: 201 after 4 seconds, with a header `Warning`, and no variable checked
  or defaulted (measured; `W:118-122,1533-1583`). Its topology then waits for
  the class, and checks them itself
  (`core/reconcilers/topology/cluster/cluster_controller.go:345-362`).
  Reconciled is: the status has the generation of the object, and
  `VariablesReady` is there and not `False` (`W:1587-1598`).
- **F10.** The webhook reads `status.variables`, sorted by name, which alone has
  what an external patch adds; the order of the author is in `spec.variables`.
  With no conflict every definition of a name is equal, and the first counts
  (`W:1363-1368`;
  `internal/topology/variables/cluster_variable_validation.go:92-94`;
  `types/clusterclass_types.go:1749-1795`).
- **F11.** A variable that is not sent is added when its schema has a default at
  its top, and only then is a required one missed. An object whose members alone
  have defaults is not added; sent as `{}` it gets them. So "not set", "empty"
  and "the default" are three states
  (`internal/topology/variables/cluster_variable_defaulting.go:102-117`;
  measured).
- **F12.** A schema has 30 keywords (`types/clusterclass_types.go:978-1187`). A
  default is always a valid value: it is checked when the class is written.
  `pattern` is a regular expression of Go, a length counts characters, and an
  integer has 64 bits, none of which is so in JavaScript.
- **F13.** Any text of a schema can hold what somebody should not have written
  there (SPEC-0012, P1; ROADMAP.md, "Changes of scope", 2026-12-08).

### The request

- **F14.** Both webhooks have `sideEffects=None` (`W:71-72`). A dry run is
  answered in under 0.1 seconds with the whole Cluster, the `v`, the defaults
  and a `uid` that belongs to no object (measured). A `Warning` need not be that
  of F9: a policy sends them too, and an unknown field (measured). Each is
  `299 - "<text>"`, a quote in it written `\"`, and the client joins several
  with a comma.
- **F15.** A refusal is a 422 with one entry for each error in `details.causes`:
  `field`, `reason`, `message`. The name of a variable or of a worker is in
  brackets, an index of a list of the schema too; an item of an array is
  `.value.[1]`. A required variable that is missing has the field
  `spec.topology.variables`, its name in the words alone; one that the class has
  not can come twice, with false companions "required" for variables that have a
  default (measured).
- **F16.** The refusals come in waves: the variables, all together; then the
  schema; then the rest (measured).
- **F17.** The message of a refused variable repeats its whole value (measured).
- **F18.** A name that is taken is a 409, a namespace that is not there a 404
  (measured).
- **F19.** With the gate ClusterTopology off, as by default at `v1.14.4` and not
  at `v1.15.1`, `spec.topology` is refused (`W:245-254`;
  `pkg/features/features.go:115`; at `v1.14.4` `feature/feature.go:107`).

### After the request

- **F20.** Measured, one control plane Machine and one worker: the objects of
  the topology and their events within 1 second; no condition for 1.2 seconds;
  `TopologyReconciled` `True` at 1.5 seconds, long before anything works; the
  other conditions at 2.3; the control plane initialized after 6 minutes. Its
  first Machine had failed and was replaced, which is no end of the creation.
- **F21.** What the topology cannot make is said by `TopologyReconciled` `False`
  `ReconcileFailed`, with the error; a hook that holds the creation by
  `ClusterCreating` (`core/reconcilers/topology/cluster/status.go:119-131,
  180-198`).

## User scenarios

1. **The quick one.** Given a class whose variables all have a default, when the
   user opens "Create Cluster" from its details, writes `demo` and presses the
   button, then one POST creates `demo` with 3 control plane Machines and 1
   worker, the details of `demo` open, and they read Provisioning.
2. **A required variable.** Given a class that requires `region` with no
   default, when the form opens, then `region` is among the first fields with
   its description and its choices, and the button says what is missing.
3. **A value that the project refuses.** Given `network` with the member `cidr`,
   when the user writes `hello`, then the words of the project stand under
   `cidr`, the button is off, and no Cluster is written.
4. **A class that is not ready.** Given one whose variables are in conflict,
   when the user picks it, then the form says that it is not ready, with the
   message of the class, and offers no button to create.
5. **No permission.** Given a user who may not create Clusters in `default`,
   then the form says so, sends no dry run, and Copy works.
6. **A name that is taken.** Given `demo` in the namespace, when the user writes
   `demo`, then the field says that it exists, and `demo` is not touched.
7. **No answer.** Given a connection that falls while the POST travels, then the
   form says whether the Cluster is there, and never that nothing was written.
8. **A variable that no field can draw.** Given a list of zones, then its field
   takes JSON and says so, with its description, and the Cluster has the list.

## Requirements

| ID      | Contract                                                                                                                                                                                                                                                                                                                                                                                   | Check              |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------ |
| **P1**  | "Create Cluster" is in two places: a button of the toolbar of the details of a ClusterClass, which fills the class, and the round button of the page of the Clusters (H2). The first is off, with its words, when the class is being deleted or is not ready (P4)                                                                                                                          | U4, D1, D3         |
| **P2**  | The form is its own confirmation: the fields at the left, the exact object at the right, always in view, read only, in YAML, with Copy. The object is the body of the request and nothing else                                                                                                                                                                                             | U1, U4, D1         |
| **P3**  | The fields, their order and what fills them: the table "The fields". A field with no value leaves its member out, and a part with no member is left out too (F1)                                                                                                                                                                                                                           | U1, U4, D1         |
| **P4**  | A class that is not reconciled as F9 says creates nothing: the form says why, with the message of `VariablesReady`, and the button is off. Whether it is comes from the status model ("Changes to the approved specs"). When the class changes while the form is open, its fields are made again, what was written stays by its name and its value, and the check goes again               | U2, U4, D3         |
| **P5**  | A variable is drawn by the table "The variables": the closed list of what a schema may hold to be drawn as fields; any other schema gets a field that takes JSON, with the reason. No variable of a class is left unsaid                                                                                                                                                                   | U2, U4, D2, R1     |
| **P6**  | A variable that is not set is not sent, and its field says what the class then does: its default, or nothing. Set and empty are never confused (F11)                                                                                                                                                                                                                                       | U2, D2, R1         |
| **P7**  | What the form refuses by itself, at the field and with its words: the table "What the form refuses". What it cannot judge as the project does (F12) it shows, and leaves to the check                                                                                                                                                                                                      | U1, U2, U4, D1     |
| **P8**  | While the form refuses nothing and the class is ready, the same body goes as a dry run, 500 ms after the last change (G10): its answer holds what the cluster adds, which the form shows, and the refusals of the project before the click. An answer about an earlier body is dropped                                                                                                     | U3, U4, D1, D4, R1 |
| **P9**  | A refusal goes under its field, in the words of the API server as they came: "Where a refusal goes". What has no field stands in a list over the buttons. Equal ones are said once                                                                                                                                                                                                         | U1, U4, D4, R1     |
| **P10** | The check did not look at the variables when its answer lacks one that the body leaves out and whose schema has a default at its top (F9, F11): the button is off, as for a refusal. Any other `Warning` is shown, one line for each text (F14), and leaves the button on. Of the real request: "The requests"                                                                             | U2, U3, U4, R1     |
| **P11** | The request is one POST, never an apply: a Cluster that has the name is never written over (F18). Its outcomes: "The requests"                                                                                                                                                                                                                                                             | U3, U4, D1, D4, D5 |
| **P12** | Accepted, the dialog closes and the details of the new Cluster open, as "After it" says. All that follows is what they say today, from the status model                                                                                                                                                                                                                                    | D1, R2             |
| **P13** | What the class writes in a schema, and what the user writes for a variable, is shown in this form alone. It never goes to a notification, a log, an address or the storage of the host, and is gone when the form closes. What a Cluster that exists sets stays never shown                                                                                                                | U5, D4             |
| **P14** | The permission is `create` on `clusters` of `cluster.x-k8s.io` in the namespace, asked with no name (G6), and again when the namespace changes; never with no namespace, which reads as denied to who may create in one (measured). The form reads ClusterClasses, Clusters and ClusterResourceSets; one that cannot be read is said where it is missed: "What a restricted identity sees" | U4, D5             |

## Design

### Where it is

On the page of the Clusters the host shows its round button where its own pages
create, with the tooltip "Create Cluster". It is always there: the form asks the
permission (G6) and says what is missing, and with no ClusterClass at all it
says "No ClusterClass was found. A Cluster is created here from a class, which
your infrastructure provider or your team gives." In the details of a class the
button is a `TextButton` of the toolbar of G11. Off, it says "This ClusterClass
is not ready: <message>" or "This ClusterClass is being deleted."

### The form

```text
 Create Cluster
 Written in  management
                                        |  What is created            [Copy]
 Name          [ demo              ]    |  apiVersion: cluster.x-k8s.io/v1beta2
 Namespace     [ default          v]    |  kind: Cluster
 ClusterClass  [ quick-start      v]    |  metadata:
 Kubernetes    [ v1.36.1          v]    |    name: demo
 Control plane [ 3 ] Machines           |    namespace: default
 Workers                                |  spec:
   [md-0] [default-worker v] [1]  x     |    topology:
   + Add workers                        |      classRef:
 Variables that the class requires      |        name: quick-start
   region *    [ Choose           v]    |      version: v1.36.1
     Where the machines run.            |      ...
 > 4 more variables, not set            |
 Add-ons and labels                     |  The cluster adds
   [x] cni-kindnet    cni=kindnet       |    imageRepository: ""
 > Network                              |    etcdImageTag: ""

 POST Cluster default/demo
 What happens then
   Cluster API makes 3 control plane Machines and 1 worker Machine through
   its infrastructure provider, which takes minutes and can cost money.
 Still to fill in: region.
                                          [ Cancel ]  [ Create Cluster ]
```

It is the dialog of SPEC-0018, 1120 px wide and never more than the window; each
pane scrolls by itself, and under 900 px the object goes below the fields. The
words between the panes and the buttons are the parts of G4, always in view. The
object is a text in a box that takes the focus and scrolls, not an editor: that
of the host holds the key Tab, and a text that can be edited needs a rule for
what the form does not know. Copy is that of the host.

**The fields**, in their order:

| Field         | What fills it                                                                                                                             | What it says beside it                                                                                                                                                                                                      | In the object                                |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Name          | Nothing; it has the focus                                                                                                                 | None                                                                                                                                                                                                                        | `metadata.name`                              |
| Namespace     | That of the class it was opened from; else the one that the page shows, when it is one; else nothing                                      | A choice of the namespaces that the host knows, by its `NamespaceSelect`                                                                                                                                                    | `metadata.namespace`                         |
| ClusterClass  | The one it was opened from; else the only one of the namespace that is ready                                                              | Those of the namespace first, then the others, each with its namespace; one that is not ready is listed, marked "not ready", and says why when it is picked                                                                 | `classRef.name`; `.namespace` when another   |
| Kubernetes    | The last of `kubernetesVersions`; with no such list, the newest version that a Cluster of the class asks for                              | A choice when the class has the list, else a text: "The newest that a Cluster of this class has.", or "Such as v1.36.1. The images of the class must exist for it."                                                         | `version`, with its `v` always               |
| Control plane | 3 when its template is a KubeadmControlPlaneTemplate, else nothing                                                                        | At 1: "With 1, the loss of that Machine stops the workload cluster." Even: the hint of SPEC-0018. Empty: "Left empty: 1.", or for another provider "Left empty: its provider decides."                                      | `controlPlane.replicas`                      |
| Workers       | One row: the first class of MachineDeployments, else of MachinePools, named `md-0` or `mp-0`, with 1                                      | "Add workers" lists every class, as "MachineDeployment" or "MachinePool". Bounds of an autoscaler: the number is off, "An autoscaler sets it." No row: "No workers."                                                        | `workers.machineDeployments`, `machinePools` |
| Variables     | "The variables"                                                                                                                           | "The Cluster keeps these values in clear, for whoever may read it."                                                                                                                                                         | `variables`                                  |
| Labels        | Nothing. Each ClusterResourceSet of the namespace is a box that adds the pairs that it looks for; rows of a key and a value for any other | "Each ClusterResourceSet applies its objects, often the network add-on, to the Clusters with its labels." None matches: "No ClusterResourceSet takes this Cluster. Without a network add-on its Nodes do not become Ready." | `metadata.labels`                            |
| Network       | Nothing; closed                                                                                                                           | "Pods", "Services": a range, or two with a comma; "Service domain". "Left empty: the kubeadm defaults, or those of the provider."                                                                                           | `clusterNetwork`                             |

A selector with expressions, or an empty one, has no box: its text is shown, by
`selectorText`. Whether a set takes the Cluster is `selectorSelects`, as in
SPEC-0014, over every label of the form, so a box can say the contrary of what
its set does. A line under it says so, and refuses nothing: under one that is
ticked "It does not take the Cluster: it needs cni=calico, and the Cluster has
cni=cilium.", with each pair that differs, and under one that is clear "The
labels of the Cluster make this set take it too."

When the class or the namespace changes, what was typed stays where it still has
a place, and what the form filled is filled again.

### The variables

They are read from the first definition of each entry of the status (F10).
Those that are required and have no default stand open, in the order of the
class, those of the status alone last with "from patch <name>". The others are
under "n more variables, not set", closed, which reads "n more variables, m set"
once some are. Each has its name as the class writes it, its description, and
"Such as <example>".

| Its schema                                                                                                             | Its field                                                                                                       | Not set                                                           |
| ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `string`                                                                                                               | A text of one line                                                                                              | Empty                                                             |
| `integer`, `number`                                                                                                    | A number                                                                                                        | Empty                                                             |
| `boolean`                                                                                                              | A choice: Not set, true, false                                                                                  | "Not set"                                                         |
| Any of them with an `enum`                                                                                             | A choice of "Not set" and its entries                                                                           | "Not set"                                                         |
| `object` with `properties`, each one of the rows above                                                                 | A box "Set <name>", then a field for each member; `required` marks its members; checked and empty it sends `{}` | The box is clear. One that is required with no default has no box |
| Any other: a list, a map, an object in an object, a type that is missing, a combination of schemas, an unknown keyword | A text that takes JSON: "A list: write it as JSON.", with the reason for each                                   | Empty                                                             |

- **The closed list.** A schema is drawn as fields when it holds, at the level
  drawn, no other keyword than `type`, `description`, `example`, `default`,
  `enum`, `minLength`, `maxLength`, `minimum`, `maximum`, `exclusiveMinimum`,
  `exclusiveMaximum`, `pattern`, `format`, `x-kubernetes-validations`,
  `x-metadata`, which has no meaning for a form, and, for an object,
  `properties` and `required`. A keyword of a later release thus gives JSON,
  never a field that ignores it.
- Each drawn variable has a small "as JSON", which turns its field into the last
  one of the table and keeps its value. There the form checks alone that it is
  JSON, with no number that it would round: the way to an empty text, and out of
  a check of the form that is wrong.
- **A text of several lines**, pasted in a field of one line or dropped on it,
  turns the variable into JSON as "as JSON" does, with the whole text in it; one
  for a member turns its whole object. The browser would take the line ends away
  without a word. The field that takes JSON has the focus and says "It has more
  than one line, so it is written as JSON." Line ends after the last line are
  left out, as the browser does.
- **Another class** can have another field for the same name. What was typed is
  then read by its value: the entry `"eu"` of a choice is the text eu, and back;
  the text 12 is `"12"` in JSON; an object drawn as fields is its JSON, and back.
  What has no place in the new field is not sent, and the field reads as not set:
  a list or an object in a text, a number or a choice; a word in a number; an
  empty text, or one of several lines, in a field of one; anything but an object
  in the fields of an object. It is not lost: the class that it was typed for
  finds it again, until something else is typed under that name, and "as JSON"
  shows it in the new field, where any value has a place.
- **Not set** says, by the default of the variable or of the member: "Left
  empty: 1500", or "Left empty: an empty text" for `""`; with no default "Left
  empty: not set". A long one is cut, whole in its tooltip.
- Limits stand under the field as words: "From 10 to 250", "At most 20
  characters", "Matches <pattern>", "Format cidr", and the message of each rule
  of `x-kubernetes-validations`, else the rule.

### What the form refuses

A field says its words when it was left, or when it holds something wrong; until
then the line over the buttons says "Still to fill in: region, zones.", each
name a button that goes to its field.

| Typed                                                                        | Its words                                                                                  | Fact            |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------- |
| No name, or no namespace, class or version                                   | "Required."                                                                                | F1              |
| A name with other characters, or too long                                    | "Small letters, digits, - and . alone, 63 at most, with a letter or a digit at both ends." | F2              |
| A name that a Cluster of the namespace has                                   | "A Cluster with this name exists already in default."                                      | F18             |
| A version that is no semantic version after its `v`                          | "Write the whole version, such as v1.36.1."                                                | F3              |
| Replicas that are no whole number from 0                                     | "Write a whole number, 0 or more."                                                         | K4 of SPEC-0018 |
| 0 for a kubeadm control plane                                                | "A kubeadm control plane has at least one Machine."                                        | F4              |
| A name of workers that is empty, wrong as above, or twice in its list        | "Each one needs a name of its own."                                                        | F6              |
| A range that is none                                                         | "Write a range, such as 192.168.0.0/16."                                                   | F7              |
| A service domain that is no DNS subdomain, or too long                       | "Small letters, digits, - and . alone, 253 at most, a letter or a digit at both ends."     | F7              |
| A label that Kubernetes refuses                                              | "Not a valid key.", or "Not a valid value."                                                | -               |
| A second label with the key of another                                       | "Another label has this key."                                                              | -               |
| A variable that is required, with no default and no value; a member likewise | "The class requires it."                                                                   | F11             |
| No number, no whole number, or a value out of its limits or of its length    | Those of the limit, as "From 10 to 250."                                                   | F12             |
| A whole number past 9007199254740991, in a field or in JSON                  | "Too large to be written exactly here."                                                    | F12             |
| A text that is no JSON                                                       | "This is not JSON. A text goes between double quotes."                                     | -               |

An even number of a kubeadm control plane is a hint (SPEC-0018, F2), since
nothing can check it before the control plane exists: "An even number is refused
after the Cluster is created, unless this class uses an external etcd: the
Cluster would stay with no control plane."

### The requests

The body holds `apiVersion`, `kind`, `metadata` with `name`, `namespace` and
`labels`, and `spec` with `clusterNetwork` and `topology`: `classRef`,
`version`, `controlPlane`, `workers`, `variables`, in the order of the class.

| Request       | What it is                                                                                              | When                                                             |
| ------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Access review | As in G6: `create`, `clusters`, `cluster.x-k8s.io`, the namespace, no name                              | The form has a namespace, and at each change of it               |
| Dry run       | `POST /apis/cluster.x-k8s.io/v1beta2/namespaces/<ns>/clusters?dryRun=All`, `application/json`, the body | P8. Never when the review denied                                 |
| Create        | The same with no query                                                                                  | The click on "Create Cluster", once                              |
| Look          | `GET .../clusters/<name>`, of the name that was sent                                                    | After an answer that says nothing, and as "Not known" says below |

The proof of G2 is of another kind: a POST cannot write over an object. What the
user saw of the class is checked again by the webhook of the create, unless the
class is not reconciled at that moment (F9), which has an outcome of its own.

| Answer to the create                                     | Outcome                                                                                                                                              |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2xx                                                      | Accepted; when its variables were not checked, by the rule of P10, accepted and not checked                                                          |
| 409                                                      | Refused, at Name                                                                                                                                     |
| Any other 4xx                                            | Refused, "Where a refusal goes"                                                                                                                      |
| 5xx, no answer in 30 seconds, a body that does not parse | The look: a Cluster that holds every value that was sent is accepted, late; another one with the name reads as a 409; none, or no look, is not known |

"Holds every value" compares the members that were sent, and no other: the
cluster adds defaults to them (F11). The words of "Not known" here: "The cluster
did not say whether it was created, and there is no Cluster default/demo now.
The request may still arrive: look at the list before you send again, under
another name too." When the look failed, the words leave out what is there.

A second send of the same name cannot make two, one of another name can. So "Not
known" outlasts a change of the input, unlike in SPEC-0018: it stands with the
name that was sent until the form closes. The look for that name goes again
before the next send, and after a 409 of the check on it. When it, or the store,
finds the Cluster with every value that was sent, the outcome is accepted, late,
and nothing more is sent.

### Where a refusal goes

Each field of the form knows its path in the object: a variable
`spec.topology.variables[<name>]`, with `.value.<member>` for a member; the row
of a worker by its name and by its index, since the project writes both; the
others by their member. A cause goes under the field with the longest path that
is the beginning of its own and ends there at a `.`, a `[` or its end. A cause
in the closed variables opens them. One with no field, a missing variable among
them (F15), is in the list over the buttons, which says how many are at the
fields: "2 values are refused, at region and zones." No word of the project is
read to place it. The next change of the body takes the words of the last answer
away.

### The confirmation

The states are those of SPEC-0018, with these words. The first that holds is
said, in this order; "Not known" stands beside it and leaves the button as it
is:

| State              | Its words here                                                                                                                                                                                                              | Create button |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Sending            | As in SPEC-0018                                                                                                                                                                                                             | Off           |
| Not allowed        | "Your account may not create clusters in the namespace default. You can copy the object."                                                                                                                                   | Off           |
| Not ready          | "This ClusterClass is not ready: <message>. A Cluster created now would have variables that nobody checked." With no message, or an older status: "This ClusterClass changed, and Cluster API has not read the change yet." | Off           |
| Input refused      | "Still to fill in: ...", or "Some values are refused by the form."                                                                                                                                                          | Off           |
| Asking             | As in SPEC-0018                                                                                                                                                                                                             | Off           |
| Checking           | "Checking with the cluster. Nothing is written."                                                                                                                                                                            | Off           |
| Refused by a check | "The cluster would refuse this. Nothing was written." and the list                                                                                                                                                          | Off           |
| Unchecked          | "The cluster would create it without checking its variables:" and the warnings, or the sentence alone (P10)                                                                                                                 | Off           |
| Refused            | As in SPEC-0018, and the list                                                                                                                                                                                               | On            |
| Not checked        | "Not checked with the cluster: <why>. It is checked when you create it."                                                                                                                                                    | On            |
| Class changed      | "The ClusterClass changed while you were here: look at its variables again.", until the next change                                                                                                                         | On            |
| Warned             | "The cluster warns:" and the warnings (P10)                                                                                                                                                                                 | On            |

A class that is gone while the form is open leaves the field ClusterClass empty.

"What happens then":

- "Cluster API makes 3 control plane Machines and 1 worker Machine through its
  infrastructure provider, which takes minutes and can cost money." Numbers that
  are left empty read "its control plane" and "workers", with no number.
- Once the check passed: "The cluster checked the name, the version, the workers
  and the variables." Always: "Whether the control plane and the provider can
  make them shows only afterwards, in the details of the Cluster."

What is not undone: "To take it back, delete the Cluster: its Machines go with
it." No name is typed twice: nothing that exists is touched.

**Keyboard.** The rules of SPEC-0018, but for two. Enter in a field sends
nothing: in a form this long it would create a cluster by mistake. The dialog is
`pinned`, and keeps Escape for itself (H3): it closes while nothing was typed;
after that the first Escape says "Press Escape again, or Cancel, to lose what
you wrote.", and a click outside does nothing.

**The notification** (G7): "Asked for the Cluster default/demo. Its details show
how far it is." With a warning, `info`: the same, and "The cluster answered
with a warning." Accepted and not checked, `info`, which stays: "The Cluster
default/demo was created, but its ClusterClass was not ready at that moment: its
variables were not checked, and no default was added. Cluster API checks them
once the class is ready: see its details." Refused after a close in flight: "The
Cluster default/demo was refused, and nothing was written." None repeats the
words of the cluster, which can hold a value (F17, P13): an exception to G7.

### After it

When the dialog is still open at the answer, the details of the new Cluster open
on the page of the Clusters as soon as a store has it, or after 5 seconds all
the same. After a close in flight, or when the address changed or another action
was opened meanwhile, they do not, also when the user is back by then: the user
is elsewhere, and a change of the address closes any dialog (SPEC-0018, H6).
They show what they show of any Cluster:

| When                            | What the user reads                                                                                                    | From                     |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| The first 2 seconds             | No condition yet: what SPEC-0003 says of an object with no status                                                      | F20; SPEC-0003           |
| Until the control plane answers | Provisioning, with its 30 minutes; the events of each object that the topology makes; the tree with its parts          | SPEC-0003, D3; SPEC-0005 |
| The topology fails              | The issue `TopologyReconciled` with its message: a number that the control plane refuses, a template that is not there | F21; SPEC-0003, H3       |
| A hook holds it                 | Provisioning, Blocked, with the message of the hook                                                                    | F21; SPEC-0003, P18      |
| Then                            | The activity ends, and the health is that of the summary                                                               | SPEC-0003                |

### What a restricted identity sees

| It may not                                | What the form says                                                                                                                 |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `create` clusters in the namespace        | "Not allowed", and Copy                                                                                                            |
| `list` clusterclasses, in some namespaces | The classes that were read, and "The ClusterClasses of platform could not be read." With none read there is no form, but that line |
| `list` clusterresourcesets                | "The ClusterResourceSets of default could not be read: write the labels that your add-ons look for."                               |
| `list` clusters                           | A name that is taken shows at the check, and the version is not filled                                                             |

### The modules

| Module                                         | What it holds                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/common/views/variable-schemas.ts`         | The one that reads the schemas of a class (P13): `variableFieldsOf(class)`, the check of a value, the part of the body with the list `variables`, ready to spread, the paths of its fields, what an answer adds to it, whether it was checked (P10); pure. The types of the schemas are here, read from `unknown`: no model gains a field |
| `src/common/views/cluster-creation.ts`         | What fills the form, `problemsOf(input)`, `clusterBodyOf(input)`, the path of each field, `placeCauses`, the words; pure                                                                                                                                                                                                                  |
| `src/common/views/yaml-text.ts`                | `yamlOf(body)`: the one import of `js-yaml`, of its writer alone                                                                                                                                                                                                                                                                          |
| `src/renderer/reads/creation-reads.ts`         | The own stores of the form, built when it opens and ended when it closes, as those of a view of one object: ClusterClasses, Clusters, and the ClusterResourceSets of a namespace                                                                                                                                                          |
| `src/renderer/details/create-cluster-form.tsx` | The fields and the pane of the object, with a stylesheet                                                                                                                                                                                                                                                                                  |
| `src/renderer/writes/cluster-writes.ts`        | The verb `create`, by `getResponse` (H1), and a line of `ALLOWED_WRITES`: `cluster.x-k8s.io`, `clusters`, `create`                                                                                                                                                                                                                        |

What this spec adds to the types of SPEC-0018:

```typescript
export interface ObjectCreate {
  readonly verb: "create";
  readonly target: Omit<WriteTarget, "uid">;
  readonly body: ClusterBody; // what the pane shows, member by member; its type stands beside this one
}
export type WriteRequest = FieldPatch | ObjectCreate;

export interface RefusalCause {
  readonly field: string; // "" when the API server gives none
  readonly message: string;
}
// WriteOutcome, of a create and of its dry run: "accepted" gains `warnings: readonly string[]` and
// `answer: unknown`; "refused" gains `causes: readonly RefusalCause[]`, equal ones once.
// `mayWrite` takes of a request its verb and its target alone, here with no name.

// Action gains, each absent in an action of one field:
//   Aside?: ComponentType<{ input: Input; checked?: WriteOutcome }>  the pane at the right
//   object, also as (input: Input) => the same: here named from what is typed
//   asks?: (input: Input) => target | undefined  what G6 asks when it follows the input: asked again
//     as it changes, not at all while undefined, and also while the plan lists no write
//   causes, given to Form: the refusals of the check or of the send
//   guarded?: true   pinned, Escape twice, and Enter sends nothing
//   quiet?: true     a refusal after a close is told with no message
//   onAccepted?: (outcome) => void  opens the details; called only while the dialog is open
```

The module refuses a body whose `kind`, group or namespace is not that of its
target, and one with a `status`, a finalizer, an annotation or an
`ownerReference` (G9). Of an answer the form takes the variables alone, never
the `uid` of a dry run (F14).

### Permissions

The README gains in the table "Write" the line `clusters`, `cluster.x-k8s.io`,
`create`: sent once to create, and with `dryRun=All` while the form is filled.

### Safety

- `variable-schemas.ts` joins `variable-names.ts` as the second and last module
  that names the variables, with a closed list of members of its own; it reads a
  ClusterClass and what the form or an answer holds, and never an object of the
  kind Cluster from a store.
- `js-yaml` is imported by `yaml-text.ts` alone, and no reader of it is named.
- No module of this spec names `console`, the storage of the browser or a
  parameter of an address.
- DESIGN.md, "What the details never show", gains the one exception, in the form
  that creates and nowhere else; and "Actions" gains the form of two panes.

### Standard or ad hoc, themes, processes

No new page. The fields, the choices, the boxes and Copy are those of the host,
in the rows of the details; the two panes are ours, since the
wizard of the host would hide the object behind a step. All of it runs in the
renderer (A1). It is checked in a dark and in a light theme.

## Tests

### Tried before the code

By hand, in the pull request that first needs it, and written here as facts: the
whole answer through `getResponse` in the frame of a cluster, its `Warning`
header and its causes (H1); a `pinned` dialog over a drawer, with Escape and a
click in it.

### Unit

"With 2" and "With 3" name the pull request that brings a case.

| Check | File                                                                          | Rules                | Cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----- | ----------------------------------------------------------------------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1    | `src/common/views/cluster-creation.test.ts`, `yaml-text.test.ts`              | P2, P3, P7, P9       | The body whole, for the least form and for the full one; no empty part; what fills each field, with and without `kubernetesVersions`, for kubeadm and for another provider, for an autoscaler; each row of the refusals; a box that says the contrary of what its set does; the path of each field; the causes of F15 as recorded, each at its field, by name and by index, equal ones once; the text of the YAML itself, with `yes`, `on`, `010`, `1.10`, `1e3`, `~` and `""` between quotes; a version with a suffix                                                              |
| U2    | `src/common/views/variable-schemas.test.ts`                                   | P4 to P7, P10        | With 2: the three states of F11; a field of JSON with its reason; the order; a variable of the status alone; what an answer adds; an answer that was not checked. With 3: each of the 30 keywords, alone and in a member, a field or JSON; a keyword that nobody knows; the three states for each type; the limits, with characters beyond 16 bits; what was typed in each kind of field, read in each other; a text of several lines; a number with a no-break space                                                                                                               |
| U3    | `src/renderer/writes/cluster-writes.test.ts`                                  | P8, P10, P11, G1, G8 | The two POSTs, their path, query and body; each answer of the table, with each result of the look; no warning, one, two, one with a comma and a quote; a body off its target, with a finalizer or a status, throws and sends nothing                                                                                                                                                                                                                                                                                                                                                |
| U4    | `src/renderer/details/create-cluster-form.test.tsx`, `action-dialog.test.tsx` | P1 to P12, P14       | The states of "The confirmation" and their order; no review and no "Not allowed" with no namespace, one for each namespace; no dry run while the class is not ready; an earlier answer dropped; "Not known" kept over a new name, with the look before the next send; each notification; the details not opened after a close in flight, nor after a change of the address; a class that changes, with what was typed kept; the closed variables opened by a cause; "Still to fill in" and its buttons; Enter, Escape once and twice; each row of "What a restricted identity sees" |
| U5    | `src/renderer/read-only.test.ts`                                              | P13, G8, G9          | The rules of "Safety", each with a planted line that fails it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

### In Freelens, on the definitions

In the session `actions` of SPEC-0018, on a class of its own, `creation-class`,
new in `integration/fixtures/creation/`: a variable for each row of the table
"The variables", one required with no default, one with a rule, one from a
patch, and a status written as the project writes it. No webhook answers there,
so no `v` and no default is added.

| Check | Rules                      | Scenario and evidence                                                                                                                                                                                                                                                                                  |
| ----- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1    | P1 to P3, P7, P8, P11, P12 | Scenario 1 from the page and from the class, once by the keyboard alone: the requests that are no GET are one review for each namespace, any number of POSTs with `dryRun=All`, and exactly one without; the Cluster read back equals the pane; the notification; its details open; deleted at the end |
| D2    | P5, P6                     | `creation-class` filled. With 2: all in JSON, scenario 8 among them. With 3: by every kind of field, one "as JSON". Each value read back with its type, and nothing of what was not set                                                                                                                |
| D3    | P1, P4                     | Scenario 4 on `topology-conflict` and on `topology-older-generation` of the fixtures: the words, no POST but the review; then the status of the class is written ready, and the form works with what was typed                                                                                         |
| D4    | P8, P9, P11, P13           | Scenario 6, by the store and, with the list held, by the 409 of the check; a policy of the session that refuses a value of `region`: its words in the dialog, off the notifications and off the logs of both processes, also when the dialog was closed in flight                                      |
| D5    | P11, P14                   | Scenario 5 in the restricted session: no dry run is sent; the lines of the kinds that it may not list. Scenario 7: the POST answered 500 after it was applied, then held and never sent on                                                                                                             |

### With the real project

In the session `actions-real`, on a copy of the class of the environment with
the variables of `creation-class`.

| Check | Rules             | Scenario and evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1    | P5, P6, P8 to P10 | With 2: a wrong value for each variable, in JSON, is refused by the check at its variable, and no Cluster is there. What "The cluster adds" shows equals the defaults read back after R2. The class paused and edited while the POST is held: the Cluster is created, and the notification says that its variables were not checked. With 3: the same wrong values through the fields, each at its member, "as JSON" where its field would refuse it first                                                  |
| R2    | G12, P12          | One control plane Machine and one worker: the Cluster created from the form, its `spec` read back; Provisioning in its details; `ControlPlaneInitialized` `True` within 15 minutes, a first Machine that is replaced included; the label of its ClusterResourceSet, and the Nodes Ready. If that Machine was replaced after the set was applied, the session first deletes the ClusterResourceSetBinding, once (F8). Then deleted, by `kubectl` until SPEC-0026 has its own check, which takes this Cluster |

R2 makes one workload cluster more in the real tier, in the full scope alone.

## Pull requests

1. **The request.** After the first of SPEC-0018. The verb `create` and its
   outcomes, the additions to the shared confirmation, the change of the status
   model, the README's line; U3, and U4 and U5 for them. No view opens it.
2. **The form.** After the second of SPEC-0018. The fields, the pane of the
   object, the two buttons, the `toolbar` if no spec brought it, every variable
   as JSON with its description and its default; U1, U4, U5, D1, D3 to D5, R2,
   and what U2, D2 and R1 mark "With 2". `js-yaml`, of the version of the
   catalog of Freelens, in `dependencies`.
3. **The variables as fields.** The table "The variables", its limits and words;
   the rest of U2, D2 and R1. The roadmap row becomes Done.

## Success criteria

- With `creation-class`, somebody who has not seen it creates a Cluster in two
  minutes: timed once, by hand, in the third pull request.
- It fails if the object created differs from the one shown but for what "The
  cluster adds" listed; if a Cluster that existed changes; if a variable of a
  class is not said; or if a value is found in a log or in a notification.

## Changes to the approved specs

- **SPEC-0003**, P8: the model gives `acceptsClusters(clusterClass)`: yes, or no
  with its cause, by F9: the condition is `False` or missing, or the status is
  older than the object. The health and the mark stay as they are; no view puts
  them together by itself. Pull request 1.
- **SPEC-0012**, P1, "Scope", and the decision of 2026-12-08: they stay for the
  details. This form shows, of the variables of a class, the default, the
  example, the enum, the description, the limits and the messages; the patches,
  and what a Cluster sets, stay never shown. The toolbar of the details has the
  button.
- **SPEC-0004**: the round button of the page.
- **SPEC-0001**: R4.119, the gate is on by default from `v1.15` (F19). A
  correction in its "Notes and deviations".
- **SPEC-0007**: the form in the catalog, opened, not filled and closed; its
  review is the exception that SPEC-0018 makes, and no dry run leaves, since the
  name is missing.
- **SPEC-0018**: the types above; in G11, an action that
  makes an object stands on the page of its kind and in the details of what it
  starts from; in G7, a spec may say that a message is not repeated outside the
  confirmation; the answer of a write is read by `getResponse`, whose use the
  check of Safety allows once; "Not known" can outlast a change of the input.
- **ARCHITECTURE.md**: "What no model types", the rule of the variables, names
  `variable-schemas.ts` as their second module, for a ClusterClass and this form
  alone; "The files" gains the modules above.
- **ROADMAP.md**: the row of SPEC-0024 alone.

## Assumptions and decisions

Decided while drafting:

- One row of workers and not one for each class: a class can give the same
  workers as a MachineDeployment and as a MachinePool.
- A value whose `format` is `password` is not masked: the object beside it shows
  it, and the Cluster keeps it in clear, which the form says.
- The name of a missing variable is not taken out of the words of a refusal: the
  form requires it first, so such a refusal means that the class changed.

Answered on 2026-12-28, each as this spec proposed, under the delegation for M3:

1. The defaults, examples, enums and descriptions of a class are shown in this
   form, though they can hold what should not be there: without them the form is
   a list of names. It is the one exception to the decision of 2026-12-08.
2. A class that is not ready creates nothing here, though the project accepts it
   with a warning: that is for who applies a class and its Cluster together.
3. YAML, with one more library in the bundle, used to write alone: it is what
   people keep in Git, and JSON is not.
4. The variables of one part (overrides) are left to a later spec: they double
   every rule here, and one that reaches nothing is accepted without a word.
5. 3 Machines for a kubeadm control plane, where the project makes 1 when nobody
   writes a number: who does not know the difference gets a cluster that
   survives a loss, and pays for three. An even number is a hint and no refusal,
   though a Cluster so created stays with no control plane (F4): a class with an
   external etcd takes it, and the form cannot tell.

## Notes and deviations

Decided while implementing the requests and the confirmation, before the form,
under the delegation for milestone 3 and not by the maintainer:

- **The line of the README** and that of `ALLOWED_WRITES` come with the form, in
  the second pull request, and not in the first: until then nothing can create.
- **`answer`** of an accepted create is `{ spec }` and not the whole object, so
  that the `uid` of a dry run cannot be kept (F14).
- **`ClusterBody`** is `ObjectBody` in the module, whose `spec` is a record: the
  name of the list of variables may stand in no other module than its own, and
  the form narrows the type. The body has `apiVersion`, `kind`, `metadata` and
  `spec`, its `metadata` a name, a namespace and labels: the module refuses any
  other member, and so names none of those that G9 forbids.
- **`asks`** goes through a function of its own, `mayDo`, which takes the verb
  and the resource, and not through `mayWrite`: there is no write to give it
  while the plan lists none.
- **The members of the plan** that the states of "The confirmation" need and the
  types above do not name: `notReady` for Not ready, `missing` for "Still to
  fill in", each field a button that goes to it, `unchecked`, `notice` for Class
  changed, `afterDenial` for "You can copy the object.", `refusalLines` for the
  causes that no field shows; and `stored` of the action, by which a create that
  nobody could tell the end of is seen in a store.
- **The words of the check** are `checkWords` of SPEC-0025. Its `notChecked` has
  what stands before the why and what stands after it, "Not checked with the
  cluster:" and "It is checked when you create it."
- **A check answered 409 or 404** is a refusal, with the button off: the name is
  taken, or the namespace is not there (F18).
- **A 409 has no causes** from the API server (measured). The module gives it
  one at `metadata.name`, with the message, so that the form shows it at the
  name as it does any other. One that does have causes keeps them.
- **The false companions** of a variable that the class has not (F15) are not
  taken away by the module, which drops equal causes alone: only the form knows
  which variable has a default. The form does not take them away either, for the
  reason below.
- **The look** after a lost answer finds a Cluster of that name that does not
  hold every value sent: it is another one, and the outcome is a refusal at the
  name. The same look goes before the next send, and a create that it finds
  arrived is accepted, late, with nothing sent again; when it finds none or
  another one, the next create leaves. When that look cannot read, which this
  spec does not foresee, a create of another name does not leave, since it could
  make a second Cluster: "Nothing was sent: the cluster did not say whether the
  Cluster default/demo is there now. Send again to look once more." stands under
  "Not known" until the next change or the next send, and is the notification
  when the form was closed meanwhile. The same name leaves all the same: it
  cannot make two. The look is part of that send, which goes on when the form
  closes. The module makes no look after a dry run, but the
  confirmation makes one when the check of the same name is answered 409; that
  one ends with the form, or with the next change. After any later look, "Not
  known" says that there is no such Cluster only when that look read so.
- **A lost create** keeps the plan that was confirmed for it, so that its late
  notification names the right Cluster. One that a store shows while another
  send is on its way waits for the end of that.
- **`missing` and `problem` together**: `missing` has the line over the buttons,
  and the `problem` stays under its field. A `problem` alone is said over the
  buttons when the action has an `Aside`, as here, since the refused field can be
  scrolled out of sight or be in a closed section: the plan gives "Some values
  are refused by the form." and the form gives each field its words. The form of
  one pane, as that of SPEC-0018, says its `problem` at its field alone.
- **The words between the panes and the buttons** are always there, and not
  always whole in view: past 35% of the height of the window they scroll by
  themselves, so that the fields keep their room.
- **No dry run** leaves while `notReady` is there or `missing` has a field, even
  if the plan gives a check.
- **A 2xx that does not parse** is said as "the answer does not hold the
  object": the error of the parser would repeat a piece of the body (P13).
- **A version** is compared as it was sent, while the project adds a missing `v`
  (F14): the form sends it with its `v`, else its own Cluster looks like
  another.
- **Escape while the create is on its way** asks for the same two presses. An
  Escape that closes a menu of a field does not count, nor does one that is
  held. One on a field whose menu is closed counts, though the Select of the host
  prevents the default of that too. None of them reaches the drawer under the
  form.
- **`acceptsClusters`** looks at the age of the status first, as the webhook does
  (F9), so that no message is shown that can be of the class before its last
  change. Then it gives `not-ready` when `VariablesReady` is missing or `False`,
  with the message of the second when it has one. A condition that is `Unknown`
  accepts, as in the project.

Decided while implementing the form, under the delegation for milestone 3 and not
by the maintainer:

- **One pull request for the form and its variables.** Points 2 and 3 of "Pull
  requests" are one: the variables are fields from the start, and "With 2" in the
  tables of the tests has no meaning any more. The two minutes of "Success
  criteria" are for the maintainer to time by hand, and were not timed here.
- **`creation-class` is no set of fixtures.** The session makes it, in a namespace
  of its own, from `integration/__tests__/creation-objects.ts`, and deletes it:
  a folder of `integration/fixtures/` joins every run of all the sets, and would
  change what the other sessions count.
- **The input holds what was typed**, and nothing that the form filled, which is
  computed at each render. So P3 and "The fields" need no copy that could be old:
  a class or a namespace that changes fills again what was not typed. One thing is
  kept beside it: a class that the form chose, as the only one that was ready,
  stays chosen when it is not ready for a moment or is no more the only one, or
  its variables would leave the form under the hands of the user.
- **The button of a class** (P1) is in the drawer over the list of the classes
  alone, not in the node of the tree nor in the panel of the details of the host.
  The drawer learns the class from what its content shows, with no second read.
- **What the form reads** (P14) is not bound to the filter of the page: the
  ClusterClasses and the Clusters of the whole cluster and, when that list fails
  for any reason, or the host reads no whole cluster, of each namespace that the
  host knows, the accessible ones among them, so that the ones that could not be
  read are named with no word of the cluster read. When the host knows none, the
  line says "every namespace". The page under the form can hold most of the watches that the
  browser gives the frame (SPEC-0004, P19), so namespace by namespace the first
  ten of a kind are followed and the others read once; the Clusters of the
  namespace of the form always are, since the new one arrives there.
- **"as JSON"** can be taken back only when the field can draw the value that the
  text holds: it never loses what was written.
- **A number that is none** says "Write a number." or "Write a whole number."
  before the words of its limits: "From 10 to 250." alone does not say why 12.5 is
  refused.
- **Words that the tables do not have.** "Choose one of its values." is said of
  what was chosen for a class that had another choice of that name, "It stays JSON:
  its fields cannot hold this value." when "as JSON" cannot be taken back, as long
  as the fields of the class chosen cannot hold it. A field that must be filled has
  no "Left empty", since the form refuses it empty. An entry of an enum that reads
  as another value, as `"1"` or `"true"`, has its quotes in the choice.
- **An object with an `enum`** takes JSON: fields would ignore it.
- **The workers and the numbers.** Of two workers of a list with one name, the
  second is refused. A row whose class has the bounds of an autoscaler has no
  number, also when one was typed. Replicas over 2147483647 are refused as no
  whole number (K4 of SPEC-0018), and a sum of 0 reads "no worker Machines".
- **A kubeadm control plane** is told by the `templateRef` of the class or by its
  `template`, the form written in the class that `v1.15.1` has.
- **While something is still to fill in**, or is refused, the pane shows the
  object without the members that are missing, and with a refused value of a
  variable as the text that was typed. Nothing is sent then.
- **The list of the refusals** counts fields and not causes, in the order of the
  form.
- **The dry run is the request itself**, the same object, and there is none while
  the class is not ready. It does not wait for the read of the Clusters: a name
  that is taken shows at the check too.
- **While the ClusterClasses load** the fields are drawn, with a spinner beside
  the class, so that the name keeps the focus. The dialog has no line Cluster for
  a Cluster that is not there yet.
- **The hint of 1 Machine** is for a kubeadm control plane alone, as that of an
  even number is: the replicas of another provider need not be Machines (F5).
- **The YAML** has single quotes around every text that YAML would read as another
  type, and long lines are not folded.
- **An even number of control plane Machines is a hint, and 0 is refused**, as
  "What the form refuses" says. The measures of 2026-12-28 speak for refusing both:
  with either the Cluster is accepted, and its topology then fails for ever and
  makes its objects again at each try. An even number is right with an external
  etcd, which the form cannot see.
- **The false companions** (F15) are not taken out of a refusal. They come with a
  variable that the class has not, and the form sends none: when they appear, the
  class changed under the form, and its fields are made again. No word of the
  project is read to find them.
- **"Unchecked"** (P10) turns the button off also where the definitions are
  installed with no webhook: there nothing adds a default, so a variable that has
  one and is left out shows that nobody checked. The sessions on that cluster
  write every such variable.
- **Where the tests are.** Scenario 5 is in the session with the restricted
  identity, and scenario 7 with the others of the form; D3 works on copies of the
  fixtures, in the namespace of the session. D4 holds the watch of the Clusters
  and not their list: the form has read them, and does not see the one that is made
  after. The restricted session takes the text of Copy in the frame, and leaves the clipboard
  of the machine as it was.
- **The walk of SPEC-0007** measures the round button as a control of the host and
  not in its keyboard path, which judges the outline of the extension: the host
  draws that focus as a shadow. The seconds of its entry are an estimate, until a
  run measures them.
- **A label** that is typed wins over the box of a ClusterResourceSet that has
  the same key.
- **The `Input` of the host** drops the `id` that it is given, which stands for a
  tooltip on the element around it. The row of the form puts it on the control
  itself, or its label would name nothing.
- **The `Select` of the host** stops every Escape while it has the focus, with its
  menu open or closed. From there the first Escape does not reach the
  confirmation: the user leaves by Cancel, or from another field. It is not
  worked around.
- **The check goes again when the class changes** (P4), though its body is the
  same: the plan has `checkOf`, a text that the confirmation joins to the body to
  know the answer of now, and the form puts in it the uid of the class, its
  generation and the definitions of its status, which a patch can change by
  itself. Until the new answer the state is Checking and the button is off. A class
  whose labels alone change, or that is not ready for a moment and comes back the
  same, is not checked again.
- **The pane of the object** (P2) shows what there is also while no class is
  chosen. It is empty only where there is no form, with no class at all or none
  that could be read; that line then stands in the place of the form and is not
  said again over the buttons.
- **The path of the field ClusterClass** is `spec.topology.classRef`, which the
  webhook names when it cannot read the class (`W:306`), and which begins those of
  its members.
- **Two refusals that were not in the table.** A second label with the key of
  another, since the object holds one of them alone; and a service domain that is
  no DNS subdomain, of which the project checks the length alone.
- **A number typed as -0** is a 0, also inside JSON: the request writes it so, and
  the pane would show another.
- **"Tried before the code"** was not done by hand. The whole answer through
  `getResponse`, its causes and its `Warning`, is what D1, D4 and R1 stand on, in
  the frame of a cluster. A `pinned` dialog over a drawer, with Escape and a click in
  it, is held by the unit cases on the stub of the host.
- **The two panes were looked at in Freelens**, at 1280 and at 1024 pixels, in a dark
  and in a light theme. The headings stay inside their part, with less room around
  them: those of the host reach out by the padding of a drawer, so that a part that
  scrolls cut their first letter and scrolled sideways. The fields of a row of workers
  are as narrow as their column: a field of text is by itself wider, and covered the
  next one. D1 measures both.
- **Tab stops at the words between the panes and the buttons** once they scroll,
  since they hold no control (SPEC-0018), and goes on to the buttons from there.
- **SPEC-0003 and SPEC-0018** have their amendments in the first pull request,
  which needed them first.
- **A user who comes back** within the 5 seconds of "After it" stays elsewhere: the
  form looks every 100 ms, and not only as the wait ends. On the real project, on
  2026-12-30, a Cluster that was deleted a second after its create reached no store,
  another was created from the same class at once, and the details of the first
  opened in the place of those of the second.
- **What the form did without a word** (P3, P4, P6). Corrected on 2026-12-31,
  after a review of its code:
  - a text of several lines lost its line ends in the field that it was pasted in,
    so a certificate would reach the Machines as one line. The field stays of one
    line: a field of more would also send the line end that a copied value often
    ends with. A text that is dropped goes where the selection of the field is, as a
    paste does;
  - what was typed for a class was sent as its field had written it: an entry with
    its quotes, when the next class had a text of that name, and the text 12 as a
    number, when it took JSON. Now each text has the form of its field beside it,
    and is converted where it is read and not where a class is chosen, since a class
    can also be edited under the open form, or be chosen by the form. A choice is
    not converted for another choice: one that is none of its entries is refused, as
    before;
  - a ticked box did not say that its set does not take the Cluster, when another
    box or a label gave its key another value, nor a clear one that its set takes it
    all the same;
  - a number with a blank that JSON does not know, as the no-break space of a copied
    text, left the body with no value. The blanks around a number are taken off
    where it is read, and by "as JSON".

  The first three were then seen in Freelens 2.2.0, on the real project: three lines
  pasted from the clipboard reached the YAML as three, an entry chosen in one class
  was a text of the next, and of two sets that ask one label for two values the first
  said "It does not take the Cluster: it needs cni=one, and the Cluster has cni=two."
- **What "as JSON" lost or changed** (P4, P7). Corrected on 2026-12-31, after a second
  reading of the changes of that day, by a decision of the implementation:
  - what had no place in the field of the class of now was gone once that field was
    turned into JSON, for the class that it was typed for too: the JSON was that of the
    value that the field had, none or a part of it. The whole is there now, the members
    of an object that the class of now does not have among them. The class refuses these
    in the check, and they are in sight to take away;
  - a member of an object with a number too large to be written exactly became a text in
    the JSON, between quotes that nobody had typed, and nothing refused it any more. Its
    digits stay as they were typed, and are refused there as in their field. A member
    that is no number at all, as "1500 bytes", is still a text there.

  Both were then seen in Freelens 2.2.0 on the same day, on two classes that ask for the
  same names in other ways: a text that was typed for the first class was whole in the
  JSON of the second, and the 20 digits of a member were there as typed, with "Too large
  to be written exactly here."
- **What another class still changed** (P4). Corrected on 2027-01-01, after an independent
  reading of the corrections of the day before, by a decision of the implementation and
  not of the maintainer:
  - an object that the class of now requires has no box, and shows and sends the members
    that were typed for a class that had one, also where that box was cleared. Since
    2026-12-31 "as JSON" gave `{}` for it, and lost them. It has them again;
  - "It stays JSON: its fields cannot hold this value." was still there once another class
    was chosen, whose fields hold the value, or which takes nothing but JSON.

  Both were then seen in Freelens 2.2.0 on the same day, on three classes: a text typed in
  an object whose box was then cleared was whole in the JSON of a class that requires the
  object, and the line was gone with a class whose fields hold the value, which went back
  to them.

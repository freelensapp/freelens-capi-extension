# Testing

How the extension is tested, and the test environment that the tests and the
demo run on. The method is the one of the Freelens extension kit (its
`docs/testing.md` and `docs/safety.md`); the environment is specified in
[SPEC-0002](../specs/SPEC-0002-test-environment.md), and the facts of Cluster
API behind it in [SPEC-0001](../specs/SPEC-0001-reconnaissance.md).

## Layers

| Layer                   | Runs on                                                                  | Proves                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Unit                    | Vitest, with the stub of `@freelensapp/extensions` of the template       | Pure functions: the status model, the parsers, and the checks and decisions of the scripts of the test environment         |
| Integration in Freelens | The harness of the template: Freelens dev over CDP, a kind cluster       | That the extension installs and activates with no error in either process, and the views against the objects of a tier     |
| With the real project   | The second tier: Cluster API at the pinned release, with its controllers | What only a controller answers: that what the extension writes is accepted and acted on, and what real objects hold        |
| Pre-review pass         | The demo cluster and the cluster of the definitions, before a review     | Every view in every state that reading alone reaches, in a dark and in a light theme, checked, with its report (SPEC-0007) |
| Manual                  | The maintainer, in a real Freelens                                       | What cannot be automated, and judgment                                                                                     |

`pnpm test:unit` runs the unit tests: the files `src/**/*.test.{ts,tsx}` and
`test/**/*.test.ts`. `test/environment.test.ts` tests the scripts of the test
environment without a cluster and without the network: the pins and the workflow
that pins kind, the check of a local API server and of the node that publishes
it, the local Docker, the check of a digest and the cache of the downloads, the
state folder, its lock and the kubeconfig of the user, the environment of a
command, the containers that `down` deletes and what it decides, the providers
of the real project against the pins, the command line, the limits of inotify,
what the scripts take from the files of a release, the fixtures: the shift of
their times, the cleaning of a captured object, their apply, their YAML, their
states and the sets of the repository, the objects of the trial of S7 ("Tests of
the real tier"), and the captures of Kamaji: the cluster of the captures, its
pins and its providers, the commands, the nine states and how each is held and
read, each wait of each state on readings that miss it alone, the cleaning and
the README of their sets, the Kamaji sets of the repository, each file against
the SHA-256 that its README holds and no checksum but the fixed value of the
cleaning, and the definitions of Kamaji on the first tier ("The captures of
Kamaji"); and the two kinds of pool of the test environment, on the first tier
alone. SPEC-0002 lists its cases, SPEC-0003 those of the trial of S7 ("Tests",
"With the real project: S7"), and SPEC-0028 those of the captures of Kamaji
("Tests", "Unit"). `test/kamaji-describe.test.ts` compares the row of
`clusterctl describe cluster` that the README of each Kamaji set keeps with the
details that the extension gives the set (SPEC-0028, P6). The status model is
read on the fixtures by `src/common/status/fixtures.test.ts` (SPEC-0003,
"Tests"), the Kamaji sets among them (SPEC-0028, "Tests").

The read of one KubeadmControlPlaneTemplate is proven in Freelens by the session
of the control planes, which opens two templates of the fixtures and fails on
any request for the kind but the `get` of a template that it opened ("The
session of the control planes"), and by the walk of the pass, which opens the
details of the same two by their address, and those of the template of the class
of `healthy` and of the class of the demo from their button, and fails when they
do not show the template (SPEC-0007, P10; SPEC-0011, "Notes and deviations").
The unit cases prove what no session reads.
`src/renderer/reads/control-plane-template-read.test.ts` gives the read an API
whose `list` and `watch` are watched too, and expects one `get`, with the name
and the namespace of the template, none before the details start it or before the
host has the API of the kind, and the state of each answer: read, not found,
refused and failed. The cases of the drawer and of the page expect one `get`
more each time that the details open. `src/renderer/read-only.test.ts`, the
check of Safety, reads the code: it fails on a store, a list, a watch, a load, a
subscription or a second `get` of the kind in the module of the read, and on a
read of the kind in any other, and each of its rules is seen failing on a line
planted for it. The answer holds the kubeadm configuration in clear, so cases
give the details a template with marked texts in it, the content of a file, the
hash of a password and a command, and expect none of them in what the functions
of the view return, nor in what the details draw, their tooltips included. No
case takes a snapshot of a template (SPEC-0011, P15, "Safety", "Tests").

The same check of Safety holds the writes (SPEC-0018, G8, G9, "Safety"). In the
whole of `src/`, the tests left out, it fails on a method that writes, called or
taken out of its object, by its name or by its name in brackets, on any method
called by a computed name, on a call through `call` or `apply`, on a request
other than a GET, on a request of the extension's own, and on what the host
offers that writes: its menu of an object, a command for its terminal, its
functions on any cluster and its stack of files. It fails too on the import of a
package outside the list of the test, and in `src/main/`, which has Node, on a
module that the test does not list, or that imports another package than those of
its line there (SPEC-0022). One module is left out of that by its path,
`src/renderer/writes/cluster-writes.ts`, and is held to rules of its own: what
it may write is compared with a list written by hand in the test; it has one
call each of `patch`, `del`, `get`, `post` and `getResponse`, the `get` that reads
the header `Warning` of an answer left out, and one client; `post` goes to the
review of access alone, and `getResponse` only sends a POST, a create or its dry
run; the one `invoke` of the extension, to its main process, writes to no cluster
(SPEC-0022); the DELETE has its precondition in its body and no query, which would be
ignored there and would make of a dry run a deletion (SPEC-0021, K1); it exports
nothing but what the test lists, and each of its functions that send asks the
closed list first; and it names no `status`, no finalizer, no `force`, no
annotation that turns off a check and no patch but a JSON patch. No other module
calls `getResponse` or names `ALLOWED_WRITES`, so that nothing in the build can
add a line to the list. `action-dialog.tsx` alone imports what sends to a cluster;
the menu of the catalog, the section Access and the entry of the renderer import
what speaks with the main process, by the one line that the test has for each. One
other module of the frame asks the host for that client,
`src/renderer/reads/management-nodes-read.ts`, for the Nodes of the management
cluster, and has rules of its own too: one client, one `get` of the one path
`/api/v1/nodes`, no other method, no watch, no store and no Secret. No other
module names the Nodes, and only that of the bin asks for that read (SPEC-0026,
"Permissions, Safety, themes"). The creation of a Cluster is on that list
(SPEC-0024), and the test holds the form that creates one to rules of its own:
the variables of a class are named by `variable-names.ts` and by
`variable-schemas.ts` alone, the second by the members of a closed list; one
module of the views, `yaml-text.ts`, names `js-yaml` and takes from it the function that
writes; and no module of the form names the console, a storage of the browser or
a parameter of an address.
The module of the writes takes no other list,
for a test either: the cases of a verb that no action uses yet, in
`src/renderer/writes/cluster-writes-verbs.test.ts`, put their lines in the array
before each case and take them out after it, where they check that the list is
as long as before. Each pattern and each rule is seen failing on a line planted
for it. The folders of the model, `src/common/status/` and
`src/common/parsers/`, have a check of their own,
`src/common/status/purity.test.ts`: they import nothing from outside the two and
send no request.

And it holds the way from a Machine to its Node and back (SPEC-0023, "Safety"),
the one feature that reads a cluster other than that of the frame. It fails when
`Renderer.K8s` is named outside `src/renderer/reads/other-cluster-read.ts`, or
there for another member than `getResource`; when the kinds that this module
asks for are not those of a list written by hand in the test, the Node, the
Machine and the MachinePool; when a module calls `connect` or `onRun` of an
entry of the catalog; when a module that the test does not list calls `invoke`,
or main broadcasts elsewhere than in `src/main/visits.ts` or with an argument.
Each rule is seen failing on a line planted for it. The proof, the search and
every word are pure functions with a table of cases each
(`src/common/views/node-identity.test.ts`, `node-search.test.ts`); the visit is
tested with main and two frames on one stub of the channel
(`src/main/visits.test.ts`, `src/renderer/visits/arrival.test.tsx`), in
`React.StrictMode` too, where the first mount takes the visit.

The kubeconfig of a workload cluster (SPEC-0022, "Unit") has the unit files of
the main process, `src/main/kubeconfig/*.test.ts`. They run on a folder of the
test and on the stub of the host: the one GET and each of its answers; what can
be added and each reason of a refusal; the copies and the records, their modes,
a failure at each step and each form of a record ever written; the file that the
user saves; and what the main process refuses of a message.
`no-credential.test.ts` beside them gives them a kubeconfig whose key and token
are two known texts, makes every step fail in turn, and looks for both, as they
are and in base64, in the outcomes, the records, the labels, the logger and the
errors. `src/common/kubeconfig/messages.test.ts` has the guards of both sides;
`src/common/views/cluster-access.test.ts` and
`src/renderer/details/access-section.test.tsx` the rows, the words and the
buttons of the section Access; `src/renderer/writes/kubeconfig-write.test.tsx`
what the frame hands to the main process, and the confirmation;
`src/renderer/catalog-menu.test.ts` the menu of an entry. The check of Safety
above holds `src/main/` and `src/common/kubeconfig/` too, with a closed list of
the modules that may name a Secret, the file system, `electron`, the logger and
the channel. What the steps in Freelens decide with no app is tested by
`test/kubeconfig-objects.test.ts` and `test/main-process.test.ts`.

`test/readme.test.ts` holds the README and `docs/permissions.md` to the code
(SPEC-0027, T2). The kinds of "Supported APIs", with their versions, scopes and
pages, are those of the models and of `customResources`; the table "Write" has
the lines of `ALLOWED_WRITES`, and the role of the actions their verbs; the role
that reads every view has each kind with a model, and the verbs that the tables
of `docs/permissions.md` give. The README is under the 65,536 bytes that npm
keeps of it. In both documents each relative link goes to a file and to a
heading that exist, and each picture has an alternative text.

`test/try-it.test.ts` holds [TRY-IT.md](TRY-IT.md) to `ALLOWED_WRITES` too
(SPEC-0027, T4). A step names each write that it does in a comment of its own,
above its marks of the pass, as
`<!-- write: delete machines.cluster.x-k8s.io -->`. The test fails on a line of
the list that no step names, but those that are sent as a dry run alone, on a
mark that names no line or stands before no numbered step, and on a tour that
has not its six scenes, each with a link to a heading of the page.

`pnpm test:integration` runs the integration tests, described in `AGENTS.md`,
"Workflows", and in "What each session checks", below: the session of the
template, which installs the extension, the session of the fixtures, the
sessions of the Clusters of SPEC-0004, that of the fixtures of every state and
the restricted one, which opens the page as a second identity, and the session
of the tree of a Cluster of SPEC-0005, on the fixtures of every state and on a
large Cluster that it makes, with the cases of the tree in the restricted
session ("Continuous integration", "Safety"). The session of the Machines of
SPEC-0008 is left out of it, and `pnpm test:integration:machines` runs it, in a
step of its own; the cases of the restricted identity on the page of the
Machines are in the restricted session ("The session of the Machines",
"Continuous integration", "Safety"). The session of the MachineDeployments and
of the MachineSets of SPEC-0009, that of the MachinePools of SPEC-0010, that of
the control planes of SPEC-0011, that of the ClusterClasses of SPEC-0012, that
of the events of SPEC-0017, that of the providers of SPEC-0016, that of the IP
addresses and of the runtime extensions of SPEC-0015, that of the
ClusterResourceSets of SPEC-0014, that of the health checks and of the drain
rules of SPEC-0013 and that of the actions of SPEC-0018 are left out of it too:
`pnpm test:integration:machine-deployments`,
`pnpm test:integration:machine-pools`, `pnpm test:integration:control-planes`,
`pnpm test:integration:cluster-classes`, `pnpm test:integration:events`,
`pnpm test:integration:providers`, `pnpm test:integration:ip-addresses`,
`pnpm test:integration:cluster-resource-sets`,
`pnpm test:integration:health-checks` and `pnpm test:integration:actions` run
them, each in a step of its own of the long suite, with their cases of the
restricted identity in the restricted session as well ("The session of the
MachineDeployments and of the MachineSets", "The session of the MachinePools",
"The session of the control planes", "The session of the ClusterClasses", "The
session of the events", "The session of the providers", "The session of the IP
addresses and of the runtime extensions", "The session of the
ClusterResourceSets", "The session of the health checks and of the drain rules",
"The session of the actions"). What the sessions of the tree read and decide,
and the expectations that they read, are tested with no app by
`test/tree-outline.test.ts`, `test/tree-checks.test.ts` and
`test/tree-expectations.test.ts`, the large Cluster by
`test/large-cluster.test.ts`, the Clusters and the ClusterResourceSets of
`add-on-states` ("The fixtures") by `test/add-on-objects.test.ts`, the second
identity by `test/restricted-access.test.ts`, and what the sessions of the real
tier compare by `test/real-project-checks.test.ts`. What the session of the
Machines decides of what it reads is tested by `test/machines-checks.test.ts`,
and what it expects of the Machines of the fixtures by
`test/machine-expectations.test.ts`, against the model, the cells and the
sections of the details on the files of the sets.
`test/machine-deployments-checks.test.ts` and
`test/machine-deployment-expectations.test.ts` test the same of the session of
the MachineDeployments and of the MachineSets,
`test/machine-pools-checks.test.ts` and `test/machine-pool-expectations.test.ts`
of the session of the MachinePools, `test/control-planes-checks.test.ts` and
`test/control-plane-expectations.test.ts` of the session of the control planes,
`test/cluster-classes-checks.test.ts` and
`test/cluster-class-expectations.test.ts` of the session of the ClusterClasses,
and `test/upgrade.test.ts` the steps of `pnpm e2e:upgrade` ("Commands"). What
the session of the events writes, and the rows that it expects, are tested by
`test/events-objects.test.ts`, against the rows that
`src/common/views/events.ts` gives the same events, and how it reads the
sections, what it records of the requests and what it decides of both by
`test/events-checks.test.ts`. What the session of the ClusterResourceSets
expects of its objects, and what it decides of what it reads, are tested by
`test/cluster-resource-sets-checks.test.ts`. What the session of the health
checks and of the drain rules decides of what it reads is tested by
`test/health-checks-checks.test.ts`, what it expects by
`test/health-check-expectations.test.ts`, against the model, the cells and the
sections of the details on the files of the sets, and the addresses and the
columns that it reads by `test/health-checks-page.test.ts`. The objects of the
session of the providers are tested by `test/provider-objects.test.ts`, what it
expects of each provider by `test/provider-expectations.test.ts`, against the
rows and the sections that the code under test makes of the same objects, and
what it decides of what it reads by `test/providers-checks.test.ts`. Those of
the session of the IP addresses and of the runtime extensions are
`test/ip-address-expectations.test.ts` and
`test/extension-config-expectations.test.ts`, which hold what it expects against
the files of the fixtures and against the cells that the views make of them,
`test/ip-addresses-page.test.ts` for its readers and
`test/ip-addresses-checks.test.ts` for what it decides. The objects that the
sessions of the actions write, and the requests that their steps name, are
tested by `test/actions-objects.test.ts`, against the files of the fixtures and
against the patches that the code under test makes. What the steps of the form
that creates a Cluster start from is tested by `test/creation-objects.test.ts`,
which makes each body that a step expects with the functions of the form too,
the test ids, the rows and the words that they read by
`test/creation-page.test.ts`, and what they decide by
`test/creation-checks.test.ts`. The order that the configurations give the
sessions, the overview first and, in the real tier, the sessions of the health
checks, of the MachineDeployments, of the MachinePools, of the Machines and of
the actions last, in this order, is tested by `test/session-order.test.ts`. What
the sessions decide of the requests of the renderer, those that ask for
something of `kamaji.clastix.io` and those that read a Secret, is tested by
`test/request-checks.test.ts`, with those for a kind of Cluster API at
`v1beta1`, those for the KubeadmConfigs (SPEC-0008, "Safety") and those for the
`scale` subresource (SPEC-0010, "Safety"), and with the watches of the frame,
for the budget of the watches of a page (SPEC-0004, P19, "Notes and
deviations"): whether the frame is quiet, the watches that wait for their
answer, those that are open and the namespaces that they cover. What they leave
out of the errors because a step expects it, a refusal, the 404 of one object
that is not there or a watch that a change of the network aborted, is tested by
`test/expected-refusals.test.ts`, what they read on the card of an installed
extension, its version and its provenance, by `test/extension-cards.test.ts`,
and what they read of a definition, with a jsonpath and no schema, by
`test/definition-fields.test.ts` (SPEC-0028, "Safety", "Notes and deviations").
The session of the two extensions together, with the Kamaji extension, runs with
the others ("Continuous integration"), and so does, but in the long suite, where
it has a step of its own, the walk of the pass before a milestone review on the
cluster of the definitions, `integration/__tests__/pre-review.tests.ts`, whose
session of the plants, `integration/__tests__/pre-review-plants.tests.ts`, skips
every case unless the variable of a plant is set ("The walk of the pass before a
milestone review"). What the walk decides is tested with no app: its catalog by
`test/pre-review-catalog.test.ts`, its checks by
`test/pre-review-checks.test.ts`, that its modules send no write by
`test/pre-review-read-only.test.ts`, what `settle` makes of the frames and of
the scroll of a window before a screenshot by `test/pre-review-settle.test.ts`,
on a fake window, and by `test/pre-review-settle-scroll.test.ts`, on a document
of jsdom, what it reads of the error views of the host by
`test/pre-review-error-views.test.ts` and of the rows of the details, those of
the events among them, by `test/pre-review-events-rows.test.ts`, each on
another, and the tie of its catalog to the registrations of the extension by
`src/renderer/index.test.tsx` (SPEC-0007, "Tests", "Unit").
`pnpm test:real-project` runs the tests of the real tier, and
`pnpm test:integration:real-project` the sessions of the real tier in Freelens
dev ("Tests of the real tier").

The unit cases of the pause of a Cluster (SPEC-0019, U1 to U4) prove what it
asks, what it says and when. `src/common/views/pause.test.ts` has each row of
the tables of words alone and absent, and no case in which the confirmation says
that nothing waits; `pause-reads.test.ts` beside it, the objects that each place
reads, on those of the fixtures; `src/common/status/freshness.test.ts`, the
`PauseWord` of each kind; `write-requests.test.ts` and `cluster-writes.test.ts`,
the body of each request, with every `test` before every change, and the read
after an answer that does not say what was written; `action-dialog.test.tsx`, a
plan whose forms change while its confirmation is open; and
`pause-button.test.tsx` with the tests of the drawers, which action each place
offers. For the rollouts of a MachineDeployment the same is in
`src/common/views/rollout-pause.test.ts`, with the row, the action and its words
on the MachineDeployments of the fixtures, and in
`src/renderer/details/rollouts-item.test.tsx`, the row with its button and its
confirmation.

### The stub of the host

`test/freelens-extensions.ts` stands for the host in the unit tests (AGENTS.md,
"Tests and tooling"). It does what the host does where a case rests on it:

- Its `Renderer.Component.ErrorBoundary` catches what an inner part throws and
  shows the message until its `resetKey` changes, as the one of the host, and
  draws its children one commit late, as the host does, so an effect of the view
  around it that reads their elements runs before they are drawn. The boundary
  that the host puts around a registered component is the host's to test, and is
  not in the stub.
- A text with a tooltip, a badge, the badge of a namespace, the age of an object
  and a spinner are blocks, as in the host, which HTML allows in no paragraph:
  React writes such an error in the console alone, so `test/element-nesting.ts`
  fails the unit case that draws one, as the sessions in Freelens do.
- The stores of the stub and `FakeStore` of `test/host-stores.ts` have the
  `loadErrors` of the host: a test makes the read of a watch fail, fail again
  and work with `failReload`, `failReloadAgain` and `recoverReload`.
- The stub of the SDK builds its `KubeApi` as the host does, a function that
  returns an object of a class of its own, `StubKubeApi`, with a `getWatchUrl`
  that builds the address as the host builds it, so that a unit case fails on a
  selector given in a way that the host would not call.

## The test environment

Two tiers, each a kind cluster of its own name, with the version of kind that
the integration workflow pins and the version of Kubernetes of the pins, one
that Cluster API supports for a management cluster; and a third kind cluster,
of the same versions, where the fixtures of a Cluster with a KamajiControlPlane
are captured from the provider ("The cluster of the captures of Kamaji").

### The definitions alone

`pnpm e2e:cluster:up:definitions` creates the kind cluster
`freelens-capi-definitions` and applies the definitions that the projects
publish, taken as they are from their files, and two of the test environment:

- from the assets of the release of Cluster API, those of
  `core-components.yaml`, `bootstrap-components.yaml`,
  `control-plane-components.yaml` and
  `infrastructure-components-development.yaml`, the development provider,
  which stands for any infrastructure provider;
- those of `operator-components.yaml`, of the release of the Cluster API
  Operator;
- the `Provider` of the inventory of clusterctl, from the source of Cluster API
  at the commit of the tag, since no asset of the release carries it;
- those of the Kamaji control plane provider, the KamajiControlPlane and its
  template, from `control-plane-components.yaml` of its release, with the
  label `cluster.x-k8s.io/provider` that clusterctl gives the components that
  it installs, `control-plane-kamaji`, in place of the `kamaji` of the release,
  since the views find the controllers of a kind by that label (SPEC-0003,
  P24); and those of the TenantControlPlane and of the DataStore, as the chart
  of Kamaji has them at the commit of its tag (SPEC-0028, P8);
- two that the scripts write, of kinds that no project has, AddressPool and
  PrefixPool of the group `ipam.test-environment.freelens.app`, the pools of the
  set `ip-addresses`: the first with a contract label, the second with none and
  with two versions served (SPEC-0015, P4, P15).

The definitions of Cluster API keep what the build of the release gives them:
the conversion webhook, whose Service does not exist on this cluster, and the
contract labels of the kubeadm providers (SPEC-0001 R4.108 to R4.111). Nothing
runs that reconciles, converts or admits an object, so a request at `v1beta2`,
the storage version, works, and one at another version fails (R4.115). The
command waits until every definition is `Established`. Run again, it applies
the same definitions to the same cluster.

### The real project

`pnpm e2e:cluster:up` creates the kind cluster `freelens-capi-management`,
whose node mounts the socket of Docker, and installs Cluster API with the
pinned clusterctl, as the quick start of the book does but on a cluster of one
IP family, IPv4: cert-manager, the core, the kubeadm bootstrap and control
plane providers and the development infrastructure provider, with
`ClusterTopology` and `RuntimeSDK` on. clusterctl reads every manifest from a
local repository that the scripts write at each run from the files they checked,
and downloads nothing itself.

A second `clusterctl init` then installs two providers more, each at its own
release (SPEC-0015, P16), from the same repository:

- the IPAM provider `in-cluster`, in `capi-ipam-in-cluster-system`, at the
  release of the pins. Its pools are of kinds of its own, in the group of the
  claims at `v1alpha2`, and their definitions carry no label of a contract;
- `test-extension`, the runtime extension of the tests of Cluster API, in
  `test-extension-system`, at the release of Cluster API, which publishes its
  manifest. It has no definition. clusterctl does not know it by its name, so
  the configuration that the scripts write names it.

Installing them makes no pool, no claim and no ExtensionConfig, so no hook runs
for the two workload clusters below. The gate `InPlaceUpdates` stays off, and so
does `RuntimeSDK` on the cluster of the captures of Kamaji.

A real project that was brought up before this change runs its core without
`RuntimeSDK`, and `clusterctl init` never changes a core that is installed. `up`,
the captures, `pnpm e2e:upgrade` and the sessions read the gate on the
Deployment of the core, and refuse such a project: take the environment down
with `pnpm e2e:cluster:down`, and bring it up again. They refuse an inventory
with a provider that the pins do not name too.

It then creates two workload clusters in the namespace `default`, each with one
control plane, from the templates of the release, at the version of
Kubernetes that the pins give the workload clusters:

| Workload cluster   | Template (flavor) | Workers                   | Network add-on                           | Becomes                       |
| ------------------ | ----------------- | ------------------------- | ---------------------------------------- | ----------------------------- |
| `freelens-capi-md` | `development`     | 2, in a MachineDeployment | kindnet, applied by a ClusterResourceSet | `Available` `True`            |
| `freelens-capi-mp` | `development-mp`  | 1, in a MachinePool       | none                                     | Nodes that never become ready |

kindnet is the manifest of the tests of Cluster API
(`test/e2e/data/cni/kindnet/kindnet.yaml`), with the CIDRs of their
configuration for the development provider. The ClusterResourceSet applies it
once to every Cluster of the namespace labelled `cni: kindnet`, which the
scripts set on `freelens-capi-md`. The second workload cluster has no network
add-on on purpose: it holds the MachinePool case of SPEC-0001, H1.

The command waits until `freelens-capi-md` reports `Available` `True`, saying
how far it is once a minute, and gives up after twenty minutes. A request that
fails meanwhile is tried again until then; a target that the checks refuse
stops the wait at once. Run again, it resumes: it uses the kind cluster that
it created, installs only the providers missing from the inventory of
clusterctl, creates only the workload clusters that do not exist, and waits
again.

### The cluster of the captures of Kamaji

`pnpm e2e:cluster:up:kamaji` creates the kind cluster `freelens-capi-kamaji`,
whose node mounts the socket of Docker, as the cluster of the real project, on
Linux on amd64 alone: the command refuses any other system or processor, and
names the one that it found (SPEC-0028, P2). It installs, in this order, each
file checked against its pin (SPEC-0028, P3):

1. Cluster API at the release of the pins with the pinned clusterctl, from the
   local repository of checked files, as for the real project: cert-manager,
   the core, the kubeadm bootstrap and control plane providers and the
   development provider, so that a read of a namespace through the kinds of the
   fixtures finds every kind that it names;
2. MetalLB, its `metallb-native.yaml` at the tag of the pins, then a pool of
   one address of the network of kind, 56 below the end of its IPv4 subnet, as
   `172.18.255.200` of a /16, and an L2 advertisement of it, objects of the
   scripts, the pool applied again until the webhook of MetalLB answers: every
   tenant of Kamaji of type `LoadBalancer` gets that one address, known before
   the tenant exists;
3. Kamaji, with the pinned helm, from the files of its chart at the commit of
   its tag, each checked against its pin, since the chart names no release of
   its own; `helm dependency build`, which downloads the subchart `kamaji-etcd`
   at the version that its `Chart.lock` names, from the repository that the
   lock names, added to the homes of helm in the state folder, and whose
   archive is checked against its pin before the install; installed with the
   image of its tag, `image.pullPolicy` `IfNotPresent`, its telemetry disabled
   and `resources` unset, with the DataStore `default` that it brings, which
   the command waits for until it is ready;
4. the Kamaji control plane provider at its pin, with
   `clusterctl init --control-plane kamaji:<version>` from the same local
   repository, which holds the two files of its release, with its gate
   `SkipInfraClusterPatch`, after Kamaji, since it asks the discovery once, as
   it starts, whether to watch the TenantControlPlanes; the command then waits
   for its Deployment, which clusterctl does not.

Before any worker joins a tenant, it gives the host the value of
`net.netfilter.nf_conntrack_max` that kube-proxy computes, 32768 for each
processor and 131072 at least, with `sudo -n sysctl`, when the host has another:
the kube-proxy of a tenant writes it whenever it differs, which the container of
a worker may not do, and no worker then becomes ready (SPEC-0028, P3, L4). Once
it is set, the value that the host had is recorded in the state folder, the
first time alone, and `pnpm e2e:cluster:down` gives it back, with no sudo when
the host holds it already, as after a reboot, also when it stops before it
deletes anything because Docker is not the local one or does not answer, or kind
cannot list its clusters. A value that the scripts cannot set stops the command
with the command that sets it, and leaves no record; a value that `down` cannot
give back makes it fail and keep the record, with the command that gives it
back, after which `down` forgets it. Like `up`, it raises the limits of inotify.
Run again, it resumes: it uses the kind cluster that it created, and installs
only the providers missing from the inventory, which must be those of the pins
at their releases, and nothing else.

### The cluster with no Cluster API

`pnpm e2e:cluster:up:bare` creates the kind cluster `freelens-capi-bare`, at the
version of Kubernetes of the cluster of the definitions, whose image that
cluster pulls, and applies nothing to it: it serves no definition of Cluster
API, of the Cluster API Operator or of a provider (SPEC-0006, P18). It is the
state that most users who open another cluster see first, which the last step
of the session of the overview opens: the overview and the page of the Clusters
say that Cluster API is not installed, and the frame sends no request to Cluster
API, to the operator or for the Deployments of the providers. The scripts check
its target before every request, as they check that of each of their clusters,
and `pnpm e2e:cluster:down` deletes it with them, when the state folder records
it. Run again, it uses the kind cluster that it created.

### Commands

The commands with their arguments:

```bash
pnpm e2e:cluster:up               # The real project: Cluster API and two workload clusters on kind; resumes
pnpm e2e:cluster:up:definitions   # The definitions of Cluster API and of Kamaji alone, on another kind cluster
pnpm e2e:cluster:up:kamaji        # The cluster of the captures of Kamaji, on Linux on amd64 alone; resumes
pnpm e2e:cluster:up:bare          # A kind cluster with no definition of Cluster API, for the overview where it is not installed
pnpm e2e:cluster:down             # Deletes the kind clusters of the scripts and their workload clusters; gives the host its setting back
pnpm e2e:pins:check               # Downloads every pinned file and checks it, with no cluster
pnpm e2e:fixtures:capture <state> # Captures the fixtures of a state, or of every state that it captures, from the real project
pnpm e2e:fixtures:capture:kamaji <state> # Captures a Kamaji state, or all, from the cluster of the captures
pnpm e2e:fixtures:up <state>      # Applies the fixtures of a state, or of all, to the cluster of the definitions
pnpm e2e:fixtures:down            # Removes the fixtures from the cluster of the definitions
pnpm e2e:fixtures:check           # Applies each fixture set, reads it back and compares it with its files
pnpm e2e:upgrade <step>           # A step of the upgrade of a workload cluster of its own on the real project, to follow in the app: start, defer, ask, resume, end
pnpm demo:up                      # e2e:cluster:up, then how to open it in Freelens
pnpm demo:fleet [<cluster>...]    # The five workload clusters of the demo, each in a state of its own, on the real project; again from their start
pnpm demo:down                    # Alias for e2e:cluster:down
pnpm pre-review                   # The pass before a milestone review: Freelens dev in each theme, the walks, the report (SPEC-0007)
pnpm pre-review walk --attach <endpoint> --profile <folder> --theme <name>:<variant> --cluster <cluster> --output <folder> [--packaged <extension>] # One walk of an application that is up, the official Freelens with the package of the extension too
pnpm pre-review report <folder>... [--output <folder>] [--theme <name>:<variant>]... [--cluster <cluster>]... [--walk-only] # One report from the folders of several walks, against the walks that the run asked
pnpm screenshots [--freelens <program>] [--extension <name or package>] [<picture>...] # The pictures of the README, in the official Freelens, over the fleet of the demo
pnpm screenshots:take             # The same in the Freelens that is up, at FREELENS_CDP_URL
```

And what each one does:

| Command                                       | What it does                                                                                                                                                                                        |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm e2e:cluster:up`                         | The real project, as above. Run again, it resumes                                                                                                                                                   |
| `pnpm e2e:cluster:up:definitions`             | The definitions alone, as above                                                                                                                                                                     |
| `pnpm e2e:cluster:up:kamaji`                  | The cluster of the captures of Kamaji, as above, on Linux on amd64 alone. Run again, it resumes                                                                                                     |
| `pnpm e2e:cluster:up:bare`                    | The cluster with no Cluster API, as above                                                                                                                                                           |
| `pnpm e2e:cluster:down`                       | Deletes the kind clusters that the scripts created and the containers of their workload clusters, gives the host back the setting that the cluster of the captures changed, and checks what is left |
| `pnpm e2e:pins:check`                         | Downloads every pinned file from its source and checks it against its pin, with no cluster and no Docker                                                                                            |
| `pnpm demo:up`                                | `pnpm e2e:cluster:up`, then says how to open the cluster in Freelens ([TRY-IT.md](TRY-IT.md))                                                                                                       |
| `pnpm demo:fleet [<cluster>...]`              | Makes the five workload clusters of the demo, each in a state of its own, or brings those named back to their start ("The fleet of the demo")                                                       |
| `pnpm demo:down`                              | `pnpm e2e:cluster:down`                                                                                                                                                                             |
| `pnpm e2e:fixtures:capture <state>...`        | Captures the fixtures of each state named, or of every state that it captures with `all`, from the real project ("The fixtures")                                                                    |
| `pnpm e2e:fixtures:capture:kamaji <state>...` | Captures the fixtures of each Kamaji state named, or of all, from the cluster of the captures ("The captures of Kamaji")                                                                            |
| `pnpm e2e:fixtures:up <state>...`             | Applies the fixtures of each state named, or of every state with `all`, to the cluster of the definitions                                                                                           |
| `pnpm e2e:fixtures:down [<state>...]`         | Removes them from it, those of every state when it is given none                                                                                                                                    |
| `pnpm e2e:fixtures:check [<state>...]`        | Applies the fixtures of each state, reads them back and compares them with their files, then removes them                                                                                           |
| `pnpm e2e:upgrade <step>`                     | Takes a step of the upgrade of a workload cluster of its own on the real project, to follow in the app: `start`, `defer`, `ask`, `resume` or `end`, as below                                        |
| `pnpm pre-review`                             | The pass before a milestone review, in its three forms ("The walk of the pass before a milestone review", "The command of the pass")                                                                |
| `pnpm screenshots [<picture>...]`             | Takes the pictures of the README again, or those named, in the official Freelens ("The pictures of the README")                                                                                     |

The four kind clusters have different names and can be up at the same time.
The demo is the cluster of the real project.

`pnpm e2e:upgrade` is for the review of the section Topology of a Cluster
(SPEC-0012, "Manual verification"): on the real project alone, after the checks
that a capture makes, it takes one step of an upgrade and ends, so that whoever
reviews chooses when the next one comes.

- `start` makes the workload cluster `freelens-capi-upgrade`, in a namespace of
  the same name, as the capture of the state `upgrading` makes its own, at the
  version `workloadKubernetesUpgradeFrom` of the pins, and waits until it is
  healthy. It refuses when that
  namespace is there already.
- `defer` sets the annotation `topology.cluster.x-k8s.io/defer-upgrade` on the
  one entry of the MachineDeployments of the topology, which then keeps its
  version while the control plane upgrades. It refuses an entry that has it.
  Leave this step out to follow an upgrade that nothing holds.
- `ask` asks the upgrade: the version of the topology becomes
  `workloadKubernetesVersion` of the pins. It refuses a topology that is not at
  the version of `start`.
- `resume` removes that annotation, and leaves any other of the entry; it
  refuses an entry that does not have it. The MachineDeployment can then
  upgrade.
- `end` deletes the Cluster and its namespace. `pnpm e2e:cluster:down` deletes
  its containers too, when a review ended without it.

`defer`, `ask` and `resume` need the Cluster of `start`, and fail without it.
[TRY-IT.md](TRY-IT.md) says what the section shows after each step. No run has
tried the command on a real project yet.

The session of the actions on the real project makes the same workload cluster
and deletes it ("The steps of the upgrade of a Cluster"). It deletes first one
that is there, so end a review before running that session on the same machine.

### The fleet of the demo

`pnpm demo:fleet` makes five workload clusters on the real project, once
`pnpm demo:up` has made it, for the pictures of the README, the video and the
tour of [TRY-IT.md](TRY-IT.md) (SPEC-0027). They are named as a team would name
them, in namespaces of their own, and their ClusterClasses, with the templates
of these, are in the namespace `platform`:

| Cluster                  | State                                                    | Machines |
| ------------------------ | -------------------------------------------------------- | -------- |
| `payments/payments-prod` | Healthy, at the older version, so an upgrade can be made | 1 and 2  |
| `data/data-prod`         | Unhealthy: the Node of one worker is not ready           | 3 and 3  |
| `data/data-dev`          | Being created: its control plane never starts            | 1 and 2  |
| `web/web-staging`        | Paused, at the older version                             | 1 and 2  |
| `web/web-prod`           | Rolling out, one worker at a time, three minutes each    | 3 and 8  |

`payments-prod` runs in containers of Docker, since only a real cluster has a
Node to open. The development provider keeps the others in its own memory, with
the API server of each, and they take no container.

Run again, the command deletes the five, and every other Cluster of the three
namespaces, as one that the form of the extension made, and makes them again:
the rollout, which ends by itself in about half an hour, is then at its start.
With names it brings back those alone. The Node that is not ready is a condition
that the scripts write on it, as a kubelet writes it whose container runtime
does not answer, from the node of the management cluster: the kubeconfig of the
workload cluster never leaves that node.

### The pictures of the README

The pictures are taken over the fleet, forty minutes after it was made, in this
order (SPEC-0027, P7):

1. `pnpm demo:fleet`, and then half an hour of waiting: a worker that never became
   available counts as on its way for the first 30 minutes of its Cluster, so until
   then `data-prod` is Unhealthy in the color of progress, and after that in its own;
2. `pnpm demo:fleet payments-prod web-prod data-dev`, which brings back the other
   three alone, `web-prod` at the start of its rollout;
3. ten minutes later `pnpm screenshots`: from there on the duration of `data-dev` is
   in minutes alone, and its column holds it whole.

`pnpm screenshots` takes the pictures of `docs/screenshots/` again, at a release.
It starts the official Freelens with a profile of its own, whose one cluster is that
of the demo, installs `@freelensapp/capi-extension@next` from npm, brings each view
to its state and takes the window alone, in the dark theme, 1440x900 at scale 2, and
1728x1080 for the overview. It confirms no action, so it writes nothing to the
cluster. Then it ends the application and removes the profile.

- `--freelens <program>` names the program of Freelens where the installer did
  not put it at its usual place, and on Windows.
- `--extension <name or package>` installs another version, or a package on the
  disk with its `.sha256` beside it.
- `<picture>...` are the files to take, as `scale-dark.png`, and every one when
  there is none.

Before each picture it reads the text of the window, and it stops, with no file
written, at the name of the computer or of its user, a folder of a user, an
address that no object of the demo holds, or a credential (P8). The check cannot
see what is drawn and not written, so somebody looks at each picture before its
commit. On Linux with no screen it needs `xvfb-run`. `pnpm screenshots:take`
takes them in a Freelens that is up, at `FREELENS_CDP_URL`.

### The modules of the scripts

The scripts are `e2e/scripts/*.mts`, run by Node as they are. `environment.mts`
is the entry that the scripts of `package.json` run, and `commands.mts` has the
commands; the others are what the commands use, and what the unit tests check:
`pins.mts` reads the pins, `checks.mts` has the checks, `downloads.mts` the
pinned files, their cache and the new attempts of a download that the network
or the host fails, `state.mts` the state folder, its lock and the
kubeconfig of the user, `host.mts` what the scripts need of the system and give
the commands they run, `manifests.mts` what they give kind, kubectl and
clusterctl, `states.mts` the states of the fixtures and how each one is
captured, `kamaji.mts` the states of the captures of Kamaji, how each one is
held and read, the row of `clusterctl describe cluster` and the README of their
sets, `upgrade.mts` the steps of `pnpm e2e:upgrade`, `fleet.mts` the fleet of the demo,
`sets.mts` the states whose
sets are in the repository, those of both,
which the commands of the fixtures and the sessions take, `fixtures.mts` what a
capture and an apply do to an object, and `yaml.mts` the YAML of the fixtures.

Node runs `e2e/scripts/*.mts` as they are, stripping their types, so
`e2e/scripts/tsconfig.json` checks them as Node runs them: `module: NodeNext`,
which wants the extension of every relative import, `verbatimModuleSyntax`,
which wants `import type` for a type that Node would otherwise look for at run
time, and `erasableSyntaxOnly`, which refuses syntax that stripping cannot
remove, such as an enum. Each of the three fails `pnpm type:check:scripts` on a
mistake that the other programs accept and Node rejects.

`environment.mts` is the entry that the scripts of `package.json` run, and the
only module that runs anything when it is imported: the commands are in
`commands.mts`, and what they check and decide is in modules of pure functions,
or of functions that take what they act on, such as `fetch`, a folder or the
operations of `down`. Their unit tests are in `test/environment.test.ts`, which
imports them by their `.mts` names, so `src/tsconfig.json` has
`allowImportingTsExtensions`, and Vitest includes `test/**/*.test.ts` next to
the tests of the sources.

## The fixtures

The first tier has no object of its own: the fixtures give it the objects of
Cluster API in the states that the views tell apart, as the real project wrote
them. Each state is a folder of `integration/fixtures/`, with a `README.md` that
says how the state was reached and a YAML file for each kind of its objects,
which live in a namespace of their own, named as the workload cluster of the
state, so that the fixtures of every state can be on the first tier at once.
One file there is no state: `extension-configs.yaml`, the ExtensionConfigs,
which have no namespace (below).

| State                           | Namespace                                   | How the real project was brought into it                                                                                                                |
| ------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `provisioning`                  | `freelens-capi-provisioning`                | A Cluster with a managed topology, its control plane held before kubeadm by a command that the scripts give its template                                |
| `healthy`                       | `freelens-capi-healthy`                     | A Cluster with a managed topology, two workers and kindnet, once every condition is at its normal value and every Machine is checked healthy            |
| `machine-without-node`          | `freelens-capi-without-node`                | A MachineSet beside the topology, whose Node registers with a provider ID that is not the one of its Machine                                            |
| `rolling-out`                   | `freelens-capi-rolling-out`                 | `clusterctl alpha rollout restart` of the MachineDeployment, while a new Machine starts                                                                 |
| `scaling-up`                    | `freelens-capi-scaling-up`                  | The topology asks for three control plane Machines and a second worker, while they start                                                                |
| `scaling-up-held`               | `freelens-capi-scaling-up-held`             | The MachineDeployment scaled by its own replicas while the control plane upgrades, which the preflight checks of the MachineSet hold                    |
| `scaling-down`                  | `freelens-capi-scaling-down`                | The topology asks for one worker of two, while a pre-drain hook of the scripts holds the deletion of the other                                          |
| `paused`                        | `freelens-capi-paused`                      | `spec.paused` of the Cluster                                                                                                                            |
| `deleting`                      | `freelens-capi-deleting`                    | The Cluster deleted, while a pre-terminate hook of the scripts holds a worker                                                                           |
| `upgrading`                     | `freelens-capi-upgrading`                   | The version of the topology moved from `workloadKubernetesUpgradeFrom` of the pins to `workloadKubernetesVersion`, while the control plane rolls out    |
| `without-topology`              | `freelens-capi-without-topology`            | A Cluster that names its parts, written by the scripts from the schemas, once every condition is at its normal value                                    |
| `machine-pools`                 | `freelens-capi-machine-pools`               | A Cluster whose only workers are a MachinePool, with no network add-on                                                                                  |
| `machine-pool-without-machines` | `freelens-capi-pool-without-machines`       | Written by hand, from SPEC-0001 R2.66 to R2.69: a MachinePool whose provider keeps no Machines, which the development provider cannot show              |
| `machine-pool-states`           | `freelens-capi-pool-states`                 | Written by hand (SPEC-0010, P12): eight MachinePools of one Cluster, in the states of a pool that no capture holds                                      |
| `machine-states`                | `freelens-capi-machine-states`              | Written by hand, from the controllers of the release: five Machines of one Cluster in the states of SPEC-0008, P9, which no capture can hold            |
| `control-plane-remediating`     | `freelens-capi-control-plane-remediating`   | Written by hand (SPEC-0011, P16): a control plane of three Machines that defers the remediation of its replacement within its retry period, mid rollout |
| `control-plane-single`          | `freelens-capi-control-plane-single`        | Written by hand (SPEC-0011, P16): an initialized control plane of one Machine, marked by a health check, which the control plane cannot remediate       |
| `control-plane-external-etcd`   | `freelens-capi-control-plane-external-etcd` | Written by hand (SPEC-0011, P16): an initialized control plane of one Machine that names an external etcd, with no gate of etcd on its Machine          |
| `health-check-states`           | `freelens-capi-health-check-states`         | Written by hand (SPEC-0013, P14): nine MachineHealthChecks of one Cluster, each in a state of its own, and four MachineDrainRules                       |
| `remediation`                   | `freelens-capi-remediation`                 | Both workers marked for remediation with `maxInFlight` 1: one remediated, its deletion held by a hook of the scripts, the other deferred                |
| `no-status`                     | `freelens-capi-no-status`                   | One or two objects of each kind but ExtensionConfig, as a user writes them, in a server-side dry run of their creation, the claim naming its Cluster    |
| `rollout-states`                | `freelens-capi-rollout-states`              | Three MachineDeployments: `clusterctl alpha rollout restart` of one under `OnDelete`, one paused, then asked to roll out, one with percentages          |
| `topology-states`               | `freelens-capi-topology-states`             | Written by hand (SPEC-0012, P15): five ClusterClasses, each in a state of its own, and a topology of the first at one step of an upgrade of two         |
| `topology-failed`               | `freelens-capi-topology-failed`             | Written by hand (SPEC-0012, P15): a topology that is not reconciled, since its ClusterClass names a template that is not there                          |
| `topology-hook-blocked`         | `freelens-capi-topology-hook-blocked`       | Written by hand (SPEC-0012, P15): a topology whose upgrade does not start, blocked by a hook that an annotation holds                                   |
| `topology-deferred`             | `freelens-capi-topology-deferred`           | Written by hand (SPEC-0012, P15): a topology whose upgrade two of its three MachineDeployments defer, for an annotation on one                          |
| `topology-pending`              | `freelens-capi-topology-pending`            | Written by hand (SPEC-0012, P15): a topology whose five MachineDeployments wait for their control plane to upgrade                                      |
| `topology-shared-class`         | `freelens-capi-topology-shared-class`       | Written by hand (SPEC-0012, P15): a topology at rest whose ClusterClass is in the namespace of `topology-states`                                        |
| `ip-addresses`                  | `freelens-capi-ip-addresses`                | Written by hand (SPEC-0015, P15): the claims and the addresses of an IPAM provider, with pools of two kinds of the test environment                     |
| `bootstrap-content`             | `freelens-capi-bootstrap-content`           | Written by hand (SPEC-0014): the KubeadmConfigs of three Machines and of a MachinePool, each in a state of its own, with marked texts                   |

The nine states of a Cluster with a KamajiControlPlane are states of the
fixtures as these are, captured from the provider on a cluster of their own
("The captures of Kamaji").

The files are YAML as kubectl writes it, with the keys in order and the
sequences unindented under their key, quotes only where a value needs them, as
the rule `quoted-strings` of `.yamllint.yaml` asks, and in the format that
yamlfmt keeps with `integration/fixtures/.yamlfmt.yaml`: a long value, and one
that starts as a document marker, which yamlfmt would quote and yamllint would
find quoted for nothing, in a literal block, and a text that a literal block
cannot hold, such as a line that starts with a tab, in double quotes.
`trunk check` passes on them as they are written.
`e2e/scripts/yaml.mts` writes them and reads them, with no dependency, and so
can the tests of the views and of the status model.

A captured object is what the real project wrote, with these changes, which
the README of each set repeats:

- Every time is its offset from the moment of the capture, written from
  `2026-01-01T00:00:00Z`, `CAPTURE_TIME` of `e2e/scripts/fixtures.mts`: that is
  the moment of the capture, the `now` of a test that reads the files. Every
  string that is a time moves, in a status, a spec or an annotation; a capture
  refuses an object with a time inside a text, which no shift would reach, but
  after the words that a shift knows ("On the first tier").
- Every generation is its distance from the generations that the status of its
  object observed: the lowest generation that the first tier can give the
  object, 1, or 2 for a deleting one, whose deletion the API server counts as a
  change, raised by that distance, and every observed generation moved with it.
  A generation of 1 is not written, as the API server writes it on creation.
- What the API server adds is left out: the identifier of the object and those
  of its owners, its version, its managed fields, the grace period of its
  deletion.
- What SPEC-0001 A3 forbids showing is left out of KubeadmConfig,
  KubeadmControlPlane and their templates: the content of a file, a password,
  the bootstrap tokens of an initialization, the token of a discovery and the
  credentials of a discovery by a kubeconfig file. Each of them is optional in
  the schema, an entry of the bootstrap tokens apart, which goes whole. One
  value stays: the content of a file, a password or the token of a discovery
  that starts with `never-shown-`, the marked texts of `bootstrap-content`,
  below, which no capture holds. A value that holds the mark further on goes as
  any other. The Secrets and the ConfigMaps of a namespace are not read.
- What the machine that ran the capture tells of itself is not kept. Every
  Node of the development provider is a container of that machine, so the
  version of the kernel and the identifier of the boot in the `nodeInfo` of
  each Machine are those of the machine, which a fixture replaces with
  `6.12.0-test-environment` and `00000000-0000-4000-8000-000000000000`, and its
  swap is left out. The identifiers of the machine and of the system there are
  those that kind makes for each container, and are kept, and so is the
  architecture, which names only a family of processors. The development
  provider writes the processors and the memory of the machine into
  `status.capacity` of every DevMachineTemplate, which a fixture replaces with
  `cpu: "4"` and `memory: 8Gi`, `HOST_CAPACITY` of `e2e/scripts/fixtures.mts`,
  the same for every template.
- Nothing else is renamed: the names are those of the workload clusters of the
  captures, and the addresses those of the network of Docker that ran them.

The README of each set names the release of Cluster API that wrote it, or, for
a set written by hand, the one that it was written from, and keeps it when the
pins move (SPEC-0002, "Notes and deviations"). `machine-pools`,
`machine-pool-without-machines`, `machine-pool-states` and `ip-addresses` are at
`v1.15.1`, and every other set is at `v1.14.4`, as proof that the extension
still reads what that release wrote. One object of those is of `v1.15.1`, the
DevMachinePool of `topology-states`, whose status the definition of that release
refused, as its README says.
`test/environment.test.ts` takes the versions of a captured set from its README,
and the rest of that text is still the one that the scripts write; it accepts
the release of the pins or an earlier one, refuses a later one, and holds the
list of the sets by release, so that a set captured at another release changes
that list on purpose.

### Capturing them again

`pnpm e2e:fixtures:capture <state>...` brings the real project into each state
named, or into every captured state with `all`, and writes its set; the real
project must be up (`pnpm e2e:cluster:up`). Each capture makes a workload
cluster of its own in the namespace of its state, from a template of the release
or from objects of the scripts, brings it into its state by what a user or the
project itself does, takes the objects of the namespace once they hold the state
and two readings of them agree, and deletes the cluster; three captures run at a
time. Like `up`, a capture raises the limits of inotify, and refuses a real
project without the providers of the pins or with one at another release, whose
controllers would write the sets under the name of the pins. A capture checks
what it writes, every object in the namespace of its state, every owner in the
set, no time inside a text, a generation that the first tier can give each
object, and files that read back as the objects, writes them with the modes of
a checkout, and leaves the set of a capture that fails as it was. A new capture
is a new moment of the real project, with new names: review the diff of the
sets before committing it.

A capture runs with the gate `RuntimeSDK` on, as the real project does since
SPEC-0015, P16. The sets captured before it, all those of the repository on
2026-12-28, were captured with it off, and stay as they are. A new capture of a
Cluster with a managed topology can hold two annotations that they have not,
`runtime.cluster.x-k8s.io/pending-hooks` and
`runtime.cluster.x-k8s.io/ok-to-delete`, which the controller of the topologies
writes with the gate on: nothing removes them from the set.

A move of the pins to another release of Cluster API captures again only the
sets that the new definitions refuse, which `pnpm e2e:fixtures:check` reports,
and no other: every new capture gives new names to objects that the tests name.
A set written by hand that they refuse is written again from the new capture of
the set that it starts from, or, where it starts from none, in the objects that
they refuse, which its README then names.

A workload cluster is healthy, for `healthy` and for the states that start from
it, when its Cluster reports `Available` `True`, every Machine has a Node,
every condition is at its normal value, `True` for a positive one and `False`
for a negative one, and every MachineHealthCheck counts the Machines that its
selector targets, found from the selector as its controller finds them, and
reports them all healthy, each with `HealthCheckSucceeded` `True`. A
MachineHealthCheck that has not counted them yet does not pass, and `paused`
keeps their count as healthy too.

Two states last a few seconds on a machine that has the images at hand, too few
for two readings to agree, and the scripts make them last. The control plane of
`provisioning` runs `sleep 150` before kubeadm, a command that they give the
KubeadmControlPlaneTemplate of its ClusterClass. The Machine of
`machine-without-node` never gets a Node: the bootstrap template of its
MachineSet gives kubelet a provider ID of its own, and the development provider
sets the provider ID of a Node only when it has none. Their sets show both.

`rollout-states` (SPEC-0009, P14) starts from the Cluster of
`without-topology`, with three MachineDeployments in the place of its one, and
waits for it to be healthy, 20 minutes at most. Then it asks for the rollouts of
two of them at an instant that follows the creation of each of their
MachineSets: `clusterctl alpha rollout restart` of the one under `OnDelete`,
and, for the one of 1 replica, a patch of `spec.paused` to `true`, read back,
then a patch of `spec.rollout.after` to the present second, the field that the
restart writes, since the tool refuses a paused MachineDeployment. No template
changes. It takes the set once, read twice alike, the first has an old
MachineSet that holds both Machines and carries
`cluster.x-k8s.io/disable-machine-create` `true` and a new one with none, the
second has no new MachineSet, both report `RollingOut` `True` and their
Machines `UpToDate` `False` with the line
`* MachineDeployment spec.rolloutAfter expired`, and the third is at rest, 5
minutes at most, and it stops at once when that state can no longer be reached.
It logs the annotation `machinedeployment.clusters.x-k8s.io/revision` of the
paused MachineDeployment, empty or not, also when it fails, from a reading made
before the workload cluster goes; its first run logged it empty (SPEC-0009,
"Notes and deviations"). On the first tier every object of the set is created at
the apply, so a view and an expectation tell the old MachineSet from the new one
by their revisions, never by their creation.

`machine-pool-without-machines` is written by hand. It starts from the set of
`machine-pools`, in a namespace of its own and with the names of its own
Cluster, without the Machines of the pool and what they own, and gives the
MachinePool and its infrastructure pool the status that R2.66 to R2.69 say a
provider that keeps no Machines leaves them. A new capture of `machine-pools`
does not change it: it is written again from the new capture when the
definitions of a new release refuse it, as those of `v1.15.1` did.

`machine-pool-states` is written by hand too (SPEC-0010, P12). It holds one
Cluster with eight MachinePools: one that scales up, one whose replicas
something outside Cluster API sets, with the bounds of an autoscaler, one that
reports two versions, one of 30 instances, one that is deleting, one that is
paused by its own annotation, one that is provisioning with a user data Secret,
and one whose provider keeps Machines and has made none. No capture gives them:
the development provider keeps Machines for each of its pools, and a scale, a
deletion and a provisioning would have to be caught in flight. It starts from
the set of `machine-pool-without-machines`, in a namespace of its own and with
names of its own, with its class, its control plane of one Machine and that
Machine, without its pool. Three of the pools carry the labels of a topology, of
which two have an entry in that of their Cluster; the five others are those of a
user. The infrastructure pool of the last alone names the kind of the Machines
that it keeps: the eight stand for other providers than the development one,
which names that kind on every pool and counts its own machines, so it would
never report the last with none. The pool that is deleting has its
infrastructure pool deleting with it, and its KubeadmConfig in place, since the
controller of the topology would write another state of the Cluster without it.
Its README names, for each status, the lines of the sources of the release that
write it, and says what in them is made up: the provider IDs, the names of the
Nodes, and the message of the infrastructure pool that is not ready, with the
reason of its `ReplicasReady`. The Scaling up and the Provisioning of its pools
have no start, so their marks have the tone of a warning at any time, and its
deletion is of the moment of the apply. `test/fixture-coherence.ts` holds the
counters of a pool with no provider ID, which has none of the three deprecated
ones, apart from those of a pool that lists some. A new capture of
`machine-pools` does not change it: as `machine-pool-without-machines`, it is
written again when the definitions of a new release refuse it, and those of
`v1.15.1` did.

`machine-states` is written by hand too (SPEC-0008, P9). It holds, in one
Cluster of five Machines, four states of a Machine that the scripts cannot
capture, since they reach no workload cluster and the real project never holds
an expired certificate or a kubelet older than the version of its Machine: two
control plane Machines
whose certificates are 20 days ahead of the time of the set and 2 days behind
it, under a KubeadmControlPlane that rolls a Machine 30 days before its
certificates expire; a worker whose kubelet reports
`workloadKubernetesUpgradeFrom` of the pins under the version wanted; a worker
whose Node is gone; and a worker whose drain is in progress, held by two Pods.
It starts from the set of `healthy`, in a namespace of its own and with names
of its own, every time ten minutes earlier, with a second control plane Machine
and a third worker, and no MachineHealthCheck, which would remediate the worker
whose Node is gone. Each status is the one that the controllers of the release
write for the state, its Machines and their owners, the KubeadmControlPlane,
the MachineSet, the MachineDeployment and the Cluster: its README names, for
each condition and each counter, the lines of the sources of the release that
write it, and says which times of the set a real project would not hold
together. A new capture of `healthy` does not change it. Like every set, it
passes the schema and the rules of the definitions on the round trip, which
proves its form, not that a controller would write it: a change to it is
reviewed against those lines.

`control-plane-remediating`, `control-plane-single` and
`control-plane-external-etcd` are written by hand too (SPEC-0011, P16), each
one Cluster in a namespace of its own, for the states of a control plane that
the scripts cannot capture, since they reach no workload cluster. Each starts
from the set of `healthy`, with the names of its namespace in place of those of
`healthy` and of its class, every time ten minutes earlier, twenty for
`control-plane-remediating`, its Cluster, its class with the templates of the
class, its control plane with its Machines, and the MachineHealthCheck of the
control plane, and none of the workers. `control-plane-remediating` holds a
control plane of three Machines with `spec.rollout.after` ten minutes before
the time of the set, a retry period of 600 seconds and a surge of 0: two
members created before that instant, not up to date and healthy, and the
replacement of a remediated Machine, created after it, whose etcd member and
API server Pod are down, which a health check marked for its
`APIServerPodHealthy` and whose remediation the control plane defers,
`OwnerRemediated` `False` `RemediationDeferred`, its control plane `Available`
with the two lines of a part down and its last remediation in
`status.lastRemediation`. The time of that remediation is also inside the
annotation `controlplane.cluster.x-k8s.io/remediation-for` of the replacement,
after the words of `REMEDIATION_TIME_WORDS` of the scripts, which a shift moves
as it moves the field. `control-plane-single` holds an initialized
control plane whose one Machine a health check marked, for a condition of its
Node that the class adds to the checks of the control plane, and which the
control plane cannot remediate, `OwnerRemediated` `False` `CannotBeRemediated`;
`control-plane-external-etcd` holds an initialized control plane whose kubeadm
configuration names an external etcd, its Machine with the four gates of the
components alone, and its `EtcdClusterHealthy` `Unknown` from before its
initialization. The README of each names the lines of the sources of the
release that write each condition and each counter, and what the times do not
hold.

`health-check-states` is written by hand too (SPEC-0013, P14), for the states
of a MachineHealthCheck and of a MachineDrainRule that no other set holds: a
limit reached and one exceeded, a range that is not reached and one that ends
before it begins, a remediation left to an external controller, a Machine that
asks to be skipped, and a rule of each behavior. It is one Cluster with no
topology, which starts from the set of `without-topology` with names of its own
and without its MachineDeployment, the ClusterResourceSet, its binding and the
label that it selects, and has thirteen Machines: one of the control plane, one
with no controller and eleven of one MachineSet, which most of the nine checks
select by their label `health-check`. The statuses are those that the
controllers of `v1.14.4` write, and the definitions of `v1.15.1` accept every
object too: the README of the set names the lines of the sources that write
each condition and each counter, what `v1.15.1` would write otherwise, the
counts of one check and two fields of each Machine with a Node, and what is made
up. The kind of the remediation template that the check `external` names is on
no cluster, and nothing reads it. The texts that no view may show start with
`never-shown` in `not-shown`: a type and a status of a condition of a Node, and
a limit. The definitions accept the three, and the webhook of the project
refuses the limit. A selector that is not valid is in no set, and unit cases
alone hold it.

The six sets of a managed topology are written by hand as well (SPEC-0012,
P15), each one Cluster in a namespace of its own, for states of a ClusterClass
and of an upgrade that the sets above do not hold, some of which the real
project of the scripts reaches only with a runtime extension, an old version of
a template or an upgrade of two steps:

- `topology-states` holds five ClusterClasses, where no other set holds more than
  two: `topology-full`, with every part that the details of a class show;
  `topology-conflict`, two of whose variables have conflicting schemas;
  `topology-call-failed`, whose extension answered with an error;
  `topology-old-reference`, which names a template at an old version; and
  `topology-older-generation`, whose controller has not read its last change.
  Its Cluster names the first, in an upgrade from `v1.35.2` through `v1.36.4` to
  `v1.37.0`: the control plane has taken the first step and waits for the
  workers, a MachineDeployment and the MachinePool take it, and a second
  MachineDeployment defers it, by an annotation.
- `topology-failed` holds a class changed to name a template that is not there,
  so its controller does not observe the change, and the topology of its Cluster
  is not reconciled for that.
- `topology-hook-blocked` holds an upgrade that does not start while an
  annotation of its Cluster holds the hook before it.
- `topology-deferred` holds an upgrade that the control plane and the first of
  three MachineDeployments have taken: an annotation on the second holds it and
  the third.
- `topology-pending` holds the moment of `upgrading` with five
  MachineDeployments, which wait for the control plane: the message of the
  topology names three and counts two more.
- `topology-shared-class` holds a Cluster at rest and no class: its topology
  names `topology-full` in the namespace of `topology-states`, so on the first
  tier it goes with that set, and a unit test that reads it alone takes the
  class through `fixtureSetWithClass` of `test/fixture-sets.ts`.

`topology-pending` starts from the set of `upgrading`, `topology-states` has the
shape of the objects of the sets that its README names, and the others start
from `healthy`, all with names of their own and without the ClusterResourceSet,
its binding and the label that it selects. The README of each names the lines of
the sources of the release that write each condition and each counter, the
feature gates that its state depends on, and where its times come from. The
texts of a variable and of a patch that no view may show start with
`never-shown-` in `topology-states`, each with the name of its place (SPEC-0012,
"Safety"). `test/fixture-coherence.ts` checks on the six what the objects of a
set say of each other: the counters and the versions that an owner adds up, the
messages that one object repeats from another, the plans and the step of an
upgrade, and the times; its tests hold the words of their messages to those of
the captured sets, but for the lines that the unit cases write out. A new
capture of the sets that they start from does not change them, and a change to
one is reviewed against the lines of its README, as a change to `machine-states`
is.

`ip-addresses` is written by hand too (SPEC-0015, P15), for the claims of an
IPAM provider in states that the one of the real project never writes:
`in-cluster` writes no condition on a claim nor on a pool. Its Cluster
and its control plane of one Machine start from the set of `without-topology`,
with names of their own and without the workers, the ClusterResourceSet, its
binding and the label that it selects, and the Cluster is created some 40
minutes before the time of the set. Beside them it holds:

- thirteen IPAddressClaims: three with an address, two of them of the Machine
  and one with no condition; `exhausted`, whose `Ready` is `False`
  `PoolExhausted`; `deleting`; and eight that wait with no `Ready`, each in a
  case of its own: no status at all, a `Ready` only among the deprecated
  conditions, a pool that is not ready, not there, or of a kind that has no
  definition, a Cluster named by the label alone, one that is not there, and
  none;
- five IPAddresses, `orphan` of a claim that is not there and `other` of a claim
  that has another address;
- three pools, one ready, one not and one with no status, of the two kinds that
  the cluster of the definitions alone serves ("The definitions alone").
- two ClusterClasses that no Cluster names, for the doors between a class and an
  extension: the upgrade plan of `freelens-capi-plan-discovered` names a handler
  that the ExtensionConfig `discovered`, below, has, and that of
  `freelens-capi-plan-gone` one that it has not.

Its README names the lines of the sources behind each state, and
`test/fixture-coherence.ts` checks that its claims and its addresses name each
other. A claim that waits is Provisioning since its creation (SPEC-0003,
"Activity"). The mark of that activity is a warning at once on `exhausted`,
whose Provisioning is Blocked; on the others it turns to a warning past 600
seconds, or past the 30 minutes of their Cluster when they end later: on the
first tier, where every object is created at the apply, a session within the 25
minutes of the times of the fixtures reads it in the tone of progress on every
other claim of the Cluster that waits.

`integration/fixtures/extension-configs.yaml` holds the ExtensionConfigs
(SPEC-0015, P15). They have no namespace, so no set can hold them, and no capture
makes one. The real project takes an ExtensionConfig since its gate `RuntimeSDK`
is on, and its controller would soon change most of these states: they are
written by hand, for the cluster of the definitions, which runs no webhook and
no controller. Each is in a state of its own:

- `discovered`, a service with a path, and handlers for the upgrade plan, for the
  creation of a Cluster, for an external patch and for the update of a Machine in
  place, the last with no timeout;
- `not-discovered`, a URL with a user, a password, a path and a query, whose
  `Discovered` is `False` with the message that the controller gives for it,
  with the handlers of the last discovery that worked and with the annotation
  that `kubectl apply` leaves;
- `never`, with no status and the empty selector;
- `paused`, with the annotation of the CA and no bundle;
- `ca-pending`, the same but not paused, with no `Discovered`;
- `selected`, whose selector matches the namespaces of `ip-addresses` and of
  `healthy`;
- `with-settings`, with two settings and a bundle.

A text that no view may show is marked with `never-shown-` there too: the path
of the service, the parts of the URL, the values of the settings, and the bundle,
which the file holds in base64, since the field is one of bytes, so that its mark
starts with `bmV2ZXItc2hvd24t`. The README of `ip-addresses` says how each was
written.
The unit tests assert that none of them is in what the views render (SPEC-0015,
P14).

`bootstrap-content` is written by hand too (SPEC-0014, "The fixtures"), from the
shape of `without-topology`. It holds one Cluster with a control plane Machine,
a worker of a MachineDeployment, a worker that no MachineSet owns and a
MachinePool, and four KubeadmConfigs: that of the control plane, whose bootstrap
data is ready; that of the first worker, whose data could not be built, with a
message of two lines that its Machine repeats; that of the second worker, still
waiting, with the certificates of the Cluster corrupted in its deprecated
conditions; and that of the MachinePool, with the failure that the pool mirrors.
A KubeadmConfigTemplate in the format `ignition` is named by the
MachineDeployment and by a ClusterClass that no Cluster names. The free texts of
the kubeadm configurations, and of the messages that repeat one, hold marks that
start with `never-shown-`, each with the name of its place, which no view may
show (SPEC-0014, "Safety"). A file
that takes its content from a Secret, and a user that takes a password from one,
name it and nothing more, and the set holds no Secret. Its statuses are those
that `v1.15.1` writes. Its README names the lines of the sources that write each
status, and says which of its times and states a real project would not hold
together. `test/fixture-coherence.ts` checks this set as it does the six of a
managed topology, with the worker Machine that its Cluster owns itself among the
counters of the Cluster.

The objects `add-on-states` are no set, since they are three Clusters in one
namespace and a set holds one: `integration/__tests__/add-on-objects.ts` makes
them, thirteen ClusterResourceSets, each in a state of its own, and the bindings
of the three Clusters. The unit tests read them, `test/add-on-objects.test.ts`
among them, and the session of the ClusterResourceSets applies them, in
`freelens-capi-add-on-states`, and removes them ("The session of the
ClusterResourceSets").

### On the first tier

`pnpm e2e:fixtures:up <state>...`, or `all`, applies the sets to the cluster of
the definitions, each one in place of what its namespace held: the objects
first, each owner before the objects it owns, which take its identifier; then
the changes to a spec that give an object the generation of its file, one field
set and unset, `spec.paused` of a Cluster, `spec.kubernetesVersions` of a
ClusterClass, `spec.minReadySeconds` of a Machine,
`spec.backend.docker.bootstrapTimeout` of a DevMachine, `spec.dataStoreSchema` of
a KamajiControlPlane or `spec.dataStoreOverrides` of a TenantControlPlane, the
kinds that need them (SPEC-0012, P15; SPEC-0028, P8); then the status of each
object, through the status subresource; then the
deletion of each deleting object. The objects of the session of the providers,
which are no set, take the same steps, with `spec.version` of an object of the
Cluster API Operator as the field (SPEC-0016, "Changes to the approved specs").
Every time moves from `CAPTURE_TIME` to the
moment of the run. A time inside a text moves with them only after the words
that a shift knows, each matched by its own words alone: those of the probes of
core ("The captures of Kamaji"), and `Drain not completed yet (started at`,
before the time at which the drain of a Node started, in the message of the
`Deleting` of a Machine and in its deprecated conditions that repeat it,
`DRAIN_TIME_WORDS` of `e2e/scripts/fixtures.mts`, so that the message of the
draining Machine of `machine-states`, and of that of `health-check-states`,
keeps the time of its `status.deletion.nodeDrainStartTime`, and `"timestamp":"`,
before the time of a remediation in the annotation
`controlplane.cluster.x-k8s.io/remediation-for` of the Machine that replaced the
remediated one, `REMEDIATION_TIME_WORDS`, so that the replacement of
`control-plane-remediating` keeps the time of the `status.lastRemediation` of
its control plane; every other time inside a text is still refused. The
finalizers of the project hold a deleting object there, since no controller
removes them, and so does the finalizer of the scripts,
`test-environment.freelens.app/fixture`, which they add to it. Two times are the
API server's: the creation of every object, at the moment of the run, and the
deletion of a deleting one, at the moment the scripts delete it.

The ExtensionConfigs go with the state `ip-addresses`: `up`, `down` and `check`
of that state, or of all, apply them, remove them and compare them with it, and
the commands of another state leave them. They outlive a namespace, so the
scripts delete each by its name, before an apply too, and never the kind whole:
an ExtensionConfig that the scripts did not write stays. The round trip compares
the annotation of `kubectl apply` of `not-discovered` apart, since the cleaning
of an object drops it, and says of a difference only that there is one, never
the value (SPEC-0015, "Notes and deviations").

`pnpm e2e:fixtures:down`, with states or for every state, removes every
finalizer of the objects of each set, the one of the scripts and those of the
project, then deletes its namespace. `pnpm e2e:cluster:down` deletes the whole
cluster, the fixtures with it.

`pnpm e2e:fixtures:check`, with states or for every state, is the round trip:
it applies each set, reads every object back at the version of its file,
cleans it as a capture does, compares it with its file, field by field, the
two times of the API server apart, and removes the set. The API server applies
the schema of each definition to every object and to its status, its CEL rules
included, so a fixture that does not pass it fails there; no schema is changed.

The three commands read a namespace of the cluster of the definitions through
the kinds of the fixtures, the two kinds of Kamaji, the KamajiControlPlanes
at `v1alpha2` and the TenantControlPlanes at `v1alpha1`, and the two kinds of
pool of the test environment, at `v1alpha1`, in one `kubectl get`, which a kind
that the cluster does not serve makes fail whole: a cluster of the definitions
made before the definitions of Kamaji, or those of the pools, were among its own
takes them when `pnpm e2e:cluster:up:definitions` runs again (SPEC-0028, P6, P8;
SPEC-0015, P15).
They read there the seven kinds of the Cluster API Operator too, at `v1alpha2`,
which no set holds: the session of the providers writes them ("The session of
the providers"), and a namespace is removed with every object of it that the
scripts read (SPEC-0016, "Changes to the approved specs").

### The captures of Kamaji

The fixtures of a Cluster with a KamajiControlPlane are nine states, captured
from the provider on the cluster of the captures ("The cluster of the captures
of Kamaji") by `pnpm e2e:fixtures:capture:kamaji <state>...`, or `all`, one at a
time, since the pool of MetalLB has one address (SPEC-0028, P1 to P6). Their
sets are in the repository, captured in CI by run 46302626049, on 2026-11-29, of
a workflow that this repository has no longer, and committed after a review of
their diff, each file checked against the digest that the log of the run printed
and against the one that its README holds. They join the states that the
commands of the fixtures and the sessions take, `statesOf(["all"])` of
`sets.mts`, and are applied, removed and checked with the others:
`pnpm e2e:fixtures:capture all` alone leaves them out, and says so, and refuses
one named, naming the command that captures it (SPEC-0028, P7).

| State                    | Namespace                              | How the provider is brought into it, and held there                                                                                      |
| ------------------------ | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `kamaji-provisioning`    | `freelens-capi-kamaji-provisioning`    | No worker and no endpoint in its DevCluster; a helper Cluster of the scripts, in `freelens-capi-kamaji-address`, takes the address first |
| `kamaji-healthy`         | `freelens-capi-kamaji-healthy`         | One worker, the endpoint of the tenant in its DevCluster, every condition at its normal value and the counters copied into the Cluster   |
| `kamaji-scaling`         | `freelens-capi-kamaji-scaling`         | From `kamaji-healthy`, a ResourceQuota of the scripts of one Pod, then three replicas through the subresource `scale`                    |
| `kamaji-upgrading`       | `freelens-capi-kamaji-upgrading`       | From `kamaji-healthy`, the same quota, then `spec.version` at `workloadKubernetesVersion` of the pins                                    |
| `kamaji-version-refused` | `freelens-capi-kamaji-version-refused` | From `kamaji-healthy`, `spec.version` at the minor after that version, which the webhook of Kamaji refuses                               |
| `kamaji-sleeping`        | `freelens-capi-kamaji-sleeping`        | From `kamaji-healthy`, `spec.replicas` 0, read past the grace of the conditions of the Nodes of its worker                               |
| `kamaji-not-ready`       | `freelens-capi-kamaji-not-ready`       | From `kamaji-healthy`, a quota of no Pod, then the Pods of the tenant deleted, read as `kamaji-sleeping`                                 |
| `kamaji-paused`          | `freelens-capi-kamaji-paused`          | From `kamaji-healthy`, `spec.paused` of the Cluster, read before any event of its KamajiControlPlane                                     |
| `kamaji-deleting`        | `freelens-capi-kamaji-deleting`        | From `kamaji-healthy`, the finalizer of the scripts on its KamajiControlPlane, then the Cluster deleted, read once the worker is gone    |

Each Cluster names a DevCluster and a KamajiControlPlane of one replica, its
Service of type `LoadBalancer`, the DataStore `default` and the addons CoreDNS
and kube-proxy, at `workloadKubernetesUpgradeFrom` of the pins, and its worker,
when it has one, is a MachineDeployment of one replica of the development
provider at the same version, with kindnet. Before the first state the command
waits for every Deployment of the controllers of the cluster, starts the Kamaji
control plane provider again once the cluster serves TenantControlPlanes, so
that it watches them however the node of the cluster started, refusing a cluster
where it finds no Deployment of that provider, and waits until their webhooks
answer a server-side dry run of the objects of a Cluster, which stores nothing.
Each state is read once its check holds, two readings agree, and a third one
agrees with them after `clusterctl describe cluster` of its Cluster, run with
the pinned clusterctl and its default flags: when an object changed meanwhile,
or clusterctl or that reading failed, the readings start again; a state that can
no longer be reached stops its capture at once, and one that is not reached in
time fails it. The capture of each state removes its workload cluster before and
after it, the helper Cluster with that of `kamaji-provisioning`, its quota with
its namespace, and the finalizer of the scripts first.

A capture reads the kinds of the fixtures and the two kinds of Kamaji, never a
Secret, a ConfigMap, a Deployment, a Service, a Pod or the DataStore, and
cleans each object as every capture does ("The fixtures"), with three changes
(SPEC-0028, P6): the time of the last probe of core that succeeded, which it
writes after `Remote connection probe failed, probe last succeeded at` and after
`Last successful probe at`, in the messages of its conditions and in those
that repeat them, moves as the time of a field, and every other time inside a
text is still refused; the generation of a TenantControlPlane is read from its
own `status.observedGeneration` alone, every other one of its status, those of
its Deployment and of its Service, kept as captured; and every checksum in the
status of a TenantControlPlane, of a Secret or of a ConfigMap of the tenant,
is written as `00000000000000000000000000000000`, the names of those Secrets
and ConfigMaps kept. The README of each set says how the state was reached and
held, the versions of Cluster API, of the provider, of Kamaji and of Kubernetes
of the tenant and of the worker, the endpoint of its DevCluster, the run of CI
that captured it, what the capture changed and left out, the six cells of the
row of its Cluster that `clusterctl describe cluster` printed, REPLICAS,
AVAILABLE, READY, UP TO DATE, STATUS and REASON, each read by the column that
the header names, a cell that the tool leaves empty written `empty`, and the
SHA-256 of each of its YAML files as the capture wrote them. The log of the
capture prints the SHA-256 of every file of the set, its README among them.

### The large Cluster of the session of the tree

The session of the tree of a Cluster tries the tree on a Cluster of 300
Machines (SPEC-0005, P16, P22), which is no state of the fixtures: no capture
can make 300 Machines on a runner, and the set is 2.8 MB of files. The session
makes it at run time, in its last step, from the objects of `healthy`, read from
their files, with `largeCluster` of `integration/__tests__/large-cluster.ts`:
the Cluster of `healthy` with its objects in the namespace
`freelens-capi-tree-large`, the namespace of no state, its two workers replaced
by 300 copies of the first, each with its infrastructure machine and its
bootstrap config, named apart in the order of their numbers and owned by its
own objects, and the counters of its MachineDeployment, of its MachineSet, of
its topology and of its workers, and the targets of its check of the workers,
counting the copies: 922 objects. It applies them as `pnpm e2e:fixtures:up`
applies a state, with `applyObjects` of `e2e/scripts/commands.mts`, and removes
them as `pnpm e2e:fixtures:down` removes one, with `removeObjects`, both through
the session that `openDefinitions` gives, with the target checked before every
request, and both refusing, before any request, a namespace that is not one of
the scripts, that is the namespace of a state, or that is the namespace of the
second identity of the restricted session. The step that applies it has
180 s and the hook that deletes it 240 s, three times what a local kind cluster
took; the session logs both times, and the time of its step, which the first
run in CI measured at 46.5 s, 85.4 s and 6.0 s. Vitest fails such a hook once it
returns past its limit, and cannot cut one that hangs, since the hooks run
kubectl synchronously: the timeouts of the scripts bound each of their requests
instead, two minutes, and six for the deletion of the namespace. It deletes the
namespace at its end, also when a step failed, as it deletes first one that a
run that was killed left, and checks that it is gone.

In a second case the session measures what the events cost a tree of this size
(SPEC-0017, "What it costs"). It opens the tree once with no event in the
namespace, then writes there 501 Warning events about the 300 workers, one more
than a page of a list of the host holds, in one `kubectl create`
(`largeWarnings` of `integration/__tests__/events-objects.ts`), and opens the
tree again. It checks that the row of the MachineSet says 300 below, that the
list took two pages, both answered, and that the first rows of the tree were
drawn before that list ended, since the tree never waits for its events
(SPEC-0017, P8): the tree asks for the list as its first loads end, a moment
before it draws the rows, so the start of the list proves nothing. It logs, in
lines that start with `measured:`, the time from the navigation to the first
rows without and with the warnings, the time of the list from the start of its
first page to the end of its last, and the size of the answer when the browser
gives it. These times are a measure and not a check: none has a limit. On a
workstation with 16 CPUs, whose cluster runs beside Freelens dev, the first rows
came 614 ms after the navigation with no event and 566 ms with the 501 warnings,
and the list took 38 ms for its two pages, 558 kB in all (one run, on
2026-12-26); on a hosted runner 308 ms, 346 ms and 24 ms (run 52393509753, on
2026-12-28). `TEST_PLANT_LARGE_WARNINGS` writes one warning about each of 299
workers alone, and the count of the MachineSet fails. The events go with the
namespace. The short scope leaves the two cases out ("What a pull request
runs").

### The large management cluster of the session of the overview

The session of the large management cluster,
`integration/__tests__/overview-large.tests.ts`, tries the overview on 200
Clusters and 2,200 Machines (SPEC-0006, P12, P17), which no state of the
fixtures holds and no capture can make on a runner. It makes them at run time,
from the objects of `healthy`, read from their files, with
`largeManagementCluster` of `integration/__tests__/large-management-cluster.ts`:
200 copies of the Cluster of `healthy`, each with its DevCluster, its
KubeadmControlPlane with its one Machine, its MachineDeployment and its
MachineSet with ten workers, copies of the first as the large Cluster of the
tree copies it, and its two MachineHealthChecks, each object named after its own
Cluster, `freelens-capi-overview-001` to `freelens-capi-overview-200`, and owned
by its own objects, with no infrastructure machine, no bootstrap config and no
template that a topology cloned; and the ClusterClass of `healthy` with its
templates, once: 3,607 objects in the namespace `freelens-capi-overview-large`,
the namespace of no state, 3,200 of which hold a finalizer. It applies them with
`applyObjects` and removes them with `removeObjects`, as the session of the tree
does with its own, logs both times, and checks at its end that the namespace is
gone. The first run in CI applied them in 50.2 s and did not end their removal,
a run of kubectl for each object that holds a finalizer, after more than 13
minutes: the scripts remove the finalizers of a namespace in one run of kubectl,
at most 15 minutes, and the hooks of the session have 25 minutes, the limits of
the removal and of the deletion of the namespace with a minute more for each of
the rest, until a run measures the removal. It selects that namespace alone, so
it reads no fixture, and the window of their marks does not bind it. It runs
through `vitest.integration-large.config.ts`, with
`pnpm test:integration:large`, in the last step of the long suite ("The long
suite"); `pnpm test:integration` leaves it out. It records the time, the CPU of
the renderer and the long tasks of the frame, through CDP, from a navigation to
the overview to the end of the first pass of its evaluation, and the same for
the page of the Clusters on the same namespace, for the notes of SPEC-0006 (the
facts that no probe reached, 3).

Then it measures the page of the Machines on the same set (SPEC-0008, "Notes and
deviations"), on the stores that the overview loaded, which the page loads
again: the same three numbers from the navigation until the header of the list
counts the 2,200 Machines and the rows drawn show no spinner. It reads every row
that the header counts by scrolling the list, as the readers of `list-page.ts`
do, and compares their names with those of the set; and it records the three
numbers again for the filter by one Cluster, applied by its address to the page
as it stands, until the list holds the eleven Machines of that Cluster alone.
The case fails on what the case of the overview fails on, a time over the two
minutes of a view or an error of the app, and has no limit of its own.

### The session of the Machines

The session of the Machines, `integration/__tests__/machines.tests.ts`, walks
the page of the Machines, the details of a Machine and the panel in the details
of the host on the fixtures of every state (SPEC-0008, "Tests", "In Freelens,
on the definitions and the fixtures"; "What each session checks", below, says
what each of its cases checks). It expects what
`integration/__tests__/machine-expectations.ts` writes by hand: the default
order of the 103 Machines of the 37 sets that hold some, the rows of eighteen of
these sets, `healthy`, `machine-without-node`, `provisioning`, `deleting`,
`machine-states`, `control-plane-remediating`, `control-plane-single`,
`control-plane-external-etcd`, `rollout-states`, `health-check-states`, the six
of a managed topology, `ip-addresses` and `bootstrap-content`, and, of the
details, the tone of the time left of the certificates, the state of each stage
of a deletion and the lines of the Pods that hold a drain; the Cluster and the
Role of every row it compares with the Machines that it reads back from the
cluster through the scripts, every other cell of every row, 103 of 37 sets, the
Status among them, with what the model and the cells give the objects read back,
in one `kubectl get` of the kinds of the rows (`modelRows` of
`machines-checks.ts`), and the sections that the details of a Machine show with
those that the file of the Machine gives it by the rules of SPEC-0008, "The
details".

It is no part of `pnpm test:integration`. It runs through
`vitest.integration-machines.config.ts`, with `pnpm test:integration:machines`,
in a step of its own of the integration workflow, its last, and of the long
suite, the first after an apply of the fixtures of every state ("Continuous
integration"). The rows of its first case hold for 25 minutes after the apply,
as the marks of the sessions of the Clusters and of the tree do. In the workflow
it reads the one apply, whose window the limits of the steps keep it inside, and
runs after the others, since its case of P7 deletes a Machine ("What a pull
request runs"). It fails at its start, saying so, when the Clusters of the
fixtures were created more than 25 minutes before it, and when the profile holds
the Kamaji extension: a local run applies the fixtures again first.

Its step has 150 seconds in the workflow and 900 in the long suite ("What the
steps take"). The first run recorded, on a workstation, took 100 seconds: ten
cases passed, the case of P7 in 12 seconds, the apply of the set of `deleting`
with the command of the scripts among them, and one failed after 61, at a wait
of 60 seconds for the details of the host to close on Escape, which the session
has closed by their close icon since; the next run passed whole, eleven cases in
41 seconds, before the session gained the rows of every set against the model
and the second Machine of its case of P7. Its check of "Safety" read 5,277
requests of the renderer, 8 windows of the page of the Machines and the versions
of 521 objects of the fixtures.

Each of its checks of "Safety" has a planted run, a case of its own that a
variable sets, before the check: `TEST_PLANT_WRITE`, a label that the frame
patches on a Machine of `healthy`, which the check of the requests and the
check of the versions both see; `TEST_PLANT_SECRET_READ`, a list of the Secrets
of the namespace of `healthy`; `TEST_PLANT_V1BETA1_READ`, a list of the
Machines of that namespace at `v1beta1`; and `TEST_PLANT_KUBEADM_CONFIG_READ`,
a list of its KubeadmConfigs as the page of the Machines mounts, since the
windows of that check open before the frame navigates to the page
("Safety", "The writes of the sessions of the Machines"). Five more are
branches inside their cases, so a normal run registers four skipped cases:
`TEST_PLANT_MODEL_ROW` for the rows against the model,
`TEST_PLANT_FILTER_CROSSED`
for the filter of P2 with a namespace and a Cluster that cross,
`TEST_PLANT_P7_MARK` for the reads of the stores of P7,
`TEST_PLANT_DETAILS_FILE` for the details against the files of the Machines,
and `TEST_PLANT_LINK_TARGET` for the targets of the links of a Cluster.

### The session of the MachineDeployments and of the MachineSets

The session of the MachineDeployments and of the MachineSets,
`integration/__tests__/machine-deployments.tests.ts`, walks the two pages, the
details of an object of each kind and the panels in the details of the host on
the fixtures of every state (SPEC-0009, "Tests", "In Freelens, on the
definitions and the fixtures"; "What each session checks", below, says what each
of its cases checks). It expects what
`integration/__tests__/machine-deployment-expectations.ts` writes by hand: the
row of every MachineDeployment and of every MachineSet of the sets that hold
some, which the unit cases of the cells read too, and what the
details say of each object that it opens. It compares the rows also with what
the model and the cells give the objects that it reads back from the cluster
through the scripts, and the Machines under the chip of an owner with those that
the owner references of these objects give it, never with a label
(`machine-deployments-checks.ts`).

It is no part of `pnpm test:integration`. It runs through
`vitest.integration-machine-deployments.config.ts`, with
`pnpm test:integration:machine-deployments`, in a step of its own of the long
suite, right after the session of the Machines and on the apply of the fixtures
before that one ("The long suite"). Its rows hold for 25 minutes after the
apply, as those of the session of the Machines do: it fails at its start, saying
so, when the Clusters of the fixtures were created more than 25 minutes before
it, and when the profile holds the Kamaji extension. A local run applies the
fixtures again first.

The limit of its step and the seconds that it takes are in "What the steps
take".

Its check of "Safety" has five planted runs, each a branch inside that case,
which a variable sets, so that a run with none registers no planted case:
`TEST_PLANT_WRITE`, a label that the frame patches on the MachineDeployment of
`healthy`; `TEST_PLANT_SECRET_READ`, a list of the Secrets of its namespace;
`TEST_PLANT_SCALE_READ`, a GET of its `scale` subresource;
`TEST_PLANT_V1BETA1_READ`, a list of the MachineDeployments of its namespace at
`v1beta1`; and `TEST_PLANT_TEMPLATE_READ`, a list of the KubeadmConfigTemplates
of that namespace while the frame shows the page of the MachineDeployments. Each
has to fail on its own assertion ("Safety", "The writes of the sessions of the
MachineDeployments"). The session reads the versions of Kubernetes that it
expects from the files of the sets, so that a capture at another one changes
none of its expectations.

### The session of the MachinePools

The session of the MachinePools, `integration/__tests__/machine-pools.tests.ts`,
walks the page of the MachinePools, the details of a MachinePool and the panel
in the details of the host on the fixtures of every state (SPEC-0010, "Tests",
"In Freelens, on the definitions and the fixtures"; "What each session checks",
below, says what each of its cases checks). It expects what
`integration/__tests__/machine-pool-expectations.ts` writes by hand: the default
order of the thirteen MachinePools of the six sets that hold some,
`machine-pools`, `machine-pool-without-machines`, `machine-pool-states`,
`no-status`, `topology-states` and `bootstrap-content`, their rows, and what the
details say of each pool that it opens. It compares the rows also with what the
model and the cells give the objects that it reads back from the cluster through
the scripts (`modelPoolRows` of `machine-pools-checks.ts`).

It is no part of `pnpm test:integration`. It runs through
`vitest.integration-machine-pools.config.ts`, with
`pnpm test:integration:machine-pools`, in a step of its own of the long suite,
after the session of the MachineDeployments and of the MachineSets and on the
apply of the fixtures before that of the Machines ("The long suite"). Its rows
hold for 25 minutes after the apply, as those of the session of the Machines do:
it fails at its start, saying so, when the Clusters of the fixtures were created
more than 25 minutes before it, and when the profile holds the Kamaji extension.
A local run applies the fixtures again first.

The limit of its step and the seconds that it takes are in "What the steps
take".

Its check of "Safety" has five planted runs, each a branch inside that case,
which a variable sets, so that a run with none registers no planted case:
`TEST_PLANT_WRITE`, a label that the frame patches on the pool of
`machine-pools`; `TEST_PLANT_SECRET_READ`, a list of the Secrets of its
namespace; `TEST_PLANT_SCALE_READ`, a GET of its `scale` subresource;
`TEST_PLANT_V1BETA1_READ`, a list of the MachinePools of its namespace at
`v1beta1`; and `TEST_PLANT_CONFIG_READ`, a GET of its KubeadmConfig by its name
while the frame shows the page of the MachinePools. Each has to fail on its own
assertion ("Safety", "The writes of the sessions of the MachinePools").

### The session of the control planes

The session of the control planes,
`integration/__tests__/control-planes.tests.ts`, walks the page of the control
planes, the details of a KubeadmControlPlane, of a KamajiControlPlane and of a
KubeadmControlPlaneTemplate, the panel in the details of the host and the node
of a control plane in the tree on the fixtures of every state (SPEC-0011,
"Tests", "In Freelens, on the definitions and the fixtures"; "What each session
checks", below, says what each of its cases checks). It expects what
`integration/__tests__/control-plane-expectations.ts` writes by hand: the rows
of the control planes of every set that holds one, those of Kamaji among them,
and their default order, and what the details that it opens show. It compares
the rows, and the table of the Members of each KubeadmControlPlane that it
opens, also with what the model gives the objects that it reads back from the
cluster through the scripts (`modelControlPlaneRows` and `modelMembers` of
`control-planes-checks.ts`). The session and the unit test of those expectations
read the control planes in the folders of the fixtures: the unit test fails with
the name of a set whose control plane has no expectation, so a set that brings a
control plane brings its row.

It is no part of `pnpm test:integration`. It runs through
`vitest.integration-control-planes.config.ts`, with
`pnpm test:integration:control-planes`, in a step of its own of the long suite,
after the session of the MachinePools and on the apply of the fixtures before
that of the Machines ("The long suite"). Its rows hold for 25 minutes after the
apply, as those of the three sessions before it do, and it reads `provisioning`
and `deleting` inside that time: it fails at its start, saying so, when the
Clusters of the fixtures were created more than 25 minutes before it, and when
the profile holds the Kamaji extension. A local run applies the fixtures again
first.

The limit of its step and the seconds that it takes are in "What the steps
take".

It reads the table of the Members at the 725 px at which the drawer opens, at
widths between that and the floor of the table, at the floor, which it takes
from the page, and at 300 px, on four control planes. It checks that nothing
makes the drawer scroll sideways down to the floor, that the steps of SPEC-0011,
P10 come in their order, and that under the floor the table scrolls inside its
own box alone. The host keeps the width of the drawer in the storage of its
profile: the session puts the first one back, also when a check failed.

It opens the address of a template that is not there. The host then logs the 404
of the one `get`, which the session leaves out of its errors by its status, its
address, the frame and the page (`isExpectedNotFound` of
`integration/__tests__/expected-refusals.ts`), and it checks that the answer
came and that the frame sent that `get` once. Any other 404 is an error of the
session, that of a list, of a watch or of
another object among them.

Its check of "Safety" has six planted runs, each a branch inside that case,
which a variable sets, so that a run with none registers no planted case:
`TEST_PLANT_WRITE`, a label that the frame patches on the control plane of
`healthy`; `TEST_PLANT_SECRET_READ`, a list of the Secrets of its namespace;
`TEST_PLANT_KUBEADM_CONFIG_READ`, a list of the KubeadmConfigs and one of the
KubeadmConfigTemplates of that namespace; `TEST_PLANT_V1BETA1_READ`, a list of
its KubeadmControlPlanes at
`v1beta1`; `TEST_PLANT_CONTROL_PLANE_TEMPLATE_LIST`, a list of its
KubeadmControlPlaneTemplates; and `TEST_PLANT_CONTROL_PLANE_TEMPLATE_ON_CLASSES`,
a `get` of one while the frame shows the page of the ClusterClasses. Each has to
fail on its own assertion ("Safety", "What the sessions of the control planes
may not send").

### The session of the ClusterClasses

The session of the ClusterClasses,
`integration/__tests__/cluster-classes.tests.ts`, walks the page of the
ClusterClasses, the details of a ClusterClass, the panel in the details of the
host, the node of a class in the tree and the section Topology of the details of
a Cluster on the fixtures of every state (SPEC-0012, "Tests", "In Freelens, on
the definitions and the fixtures"; "What each session checks", below, says what
each of its cases checks). It expects what
`integration/__tests__/cluster-class-expectations.ts` writes by hand: the rows
of the classes of every set that holds one and their default order, what the
details of a class show, the tables of the Variables and of the Patches of
`topology-full`, and the section Topology of the Clusters whose details it
opens. It compares the rows also with what the model and the cells give the
objects that it reads back from the cluster through the scripts
(`modelClassRows` of `cluster-classes-checks.ts`). The session and the unit test
of those expectations read the classes in the folders of the fixtures: the unit
test fails with the name of a set whose class has no expectation, and the
session on the number of the classes, so a set that brings a class brings its
row. Several sets name their class `quick-start`, so the session finds a class
by its namespace and its name, never by the name alone.

It is no part of `pnpm test:integration`. It runs through
`vitest.integration-cluster-classes.config.ts`, with
`pnpm test:integration:cluster-classes`, in a step of its own of the long suite,
after the session of the control planes and on the apply of the fixtures before
that of the Machines ("The long suite"). Its ages and its marks hold for 25
minutes after the apply, as those of the four sessions before it do: it fails at
its start, saying so, when the Clusters of the fixtures were created more than
25 minutes before it, and when the profile holds the Kamaji extension. A local
run applies the fixtures again first.

Its step has 600 seconds ("What the steps take"), and not the 900 of that of the
session of the Machines: after the slowest run of the four sessions before it on
the same apply, 900 would end past the 25 minutes, which a unit test holds. It
reads the two tables of the details at the widths of SPEC-0012, P16, which it
gives the drawer by the handle of the host. It takes their floors from the page,
from the `min-width` that the browser computed, and compares them with those
measured by hand in Freelens 2.2.0, 413 px for the Variables and 574 px for the
Patches (`TABLE_FLOORS` of `cluster-class-expectations.ts`): another floor fails
the session, which says both. A line of the column Applies to wraps and is never
cut (SPEC-0012, "Notes and deviations"), and the session checks it at every
width that it reads, as it checks that nothing but the metadata of the host
makes the drawer scroll sideways.

It writes nothing on the cluster, neither from the frame nor through the
scripts; it gives the drawer other widths, which the host keeps in the storage
of its profile, and puts the first one back, also when a check failed. Its check
of "Safety" has six planted runs, each a branch inside that case, which a
variable sets, so that a run with none registers no planted case:
`TEST_PLANT_WRITE`, a label that the frame patches on the class of `healthy`;
`TEST_PLANT_SECRET_READ`, a list of the Secrets of its namespace;
`TEST_PLANT_V1BETA1_READ`, a list of the ClusterClasses of that namespace at
`v1beta1`; `TEST_PLANT_DEFINITION_READ`, a GET of the definition of the
DevClusterTemplates by its name; `TEST_PLANT_TEMPLATE_READ`, a list of the
KubeadmConfigTemplates of that namespace while the frame shows the page; and
`TEST_PLANT_MARKED_TEXT`, a text that the fixtures mark as one that no view
shows, written into the details of `topology-full`. Each has to fail on its own
assertion ("Safety", "What the sessions of the ClusterClasses may not send").

### The session of the events

The session of the events, `integration/__tests__/events.tests.ts`, reads the
events of the objects in their details and in the tree (SPEC-0017, "Tests", "In
Freelens, on the definitions"). It uses no state of the fixtures: an Event names
the `uid` of its object, which exists only once the object is applied. It makes
the objects of `healthy`, from their files, in a namespace of its own,
`freelens-capi-events`, and beside them, since that set holds neither kind, the
MachinePool of `machine-pool-without-machines` and the IPAddressClaim of
`no-status`, each alone, whose Clusters are not there. It reads them back with
their `uid`, and writes 42 Events there, each time counted back from the start
of the session and within 50 minutes, since the cluster keeps an event for one
hour by default ("The writes of the session of the events"). The Events, and the
rows that the details show of them, written by hand, are in
`integration/__tests__/events-objects.ts`; the readers of the section, of that
of the host and of the requests for Events in
`integration/__tests__/events-page.ts`; and what the session decides of what it
reads in `integration/__tests__/events-checks.ts`.

- **The details of each object**, from the list of its kind where the extension
  has one, every kind here but the KubeadmConfigs and the
  KubeadmControlPlaneTemplate, and from the tree, which holds neither the
  MachinePool nor the IPAddressClaim, of other Clusters. Those of the template,
  which is no node of the tree either, open from the details of the control
  plane made from it and from those of the ClusterClass that names it. The
  session reads the rows of the section Events, their order, the text of each
  cell and the link of a reason, the line of the newest Warning and the focus
  that a click on it moves, the button of an object with more than 20 events,
  the words of an object with none, both for a kind about which the project
  writes events and for a ClusterClass, a ClusterResourceSet, the template and a
  KubeadmConfig, and the message of `FailedScaleUp`, which the extension does
  not show and whose content is in no text of the drawer; that of
  `FailedInitialization`, the other that it does not show, is in the unit tests
  alone. The same rows are compared with those of the details of the host of the
  same object, but for the KubeadmConfigs, which only the tree shows. The page
  of the providers has no part here: a provider is a label and no object, so its
  details have no section Events (SPEC-0016).
- **The tree**: the cell Events of every row with every node expanded, the
  counts of the objects below, also on a collapsed row, and the search for
  "Warning"; the Warnings about the MachinePool and the IPAddressClaim are in no
  cell and in no count. Then, with no load of the frame and no new list of the
  events, the session raises the count of an Event, whose open section follows,
  adds a Warning and deletes one, and the cells follow.
- **The requests for events**: one list and one watch for the drawer of each
  object, by its `uid`, over the page of its list, for the
  KubeadmControlPlaneTemplate over that of the control planes, and for a
  KubeadmConfig over the tree, and one of each for the tree, with
  `type=Warning`, beside those of the drawer over it, in the namespace of the
  Cluster, and no other. A list that failed with no answer counts for none,
  since it gave its view nothing; one that failed once its answer had come
  counts, as Chromium tells some of the lists whose view has gone. The pages of
  a list count once. The words of a failure say how each list ended.
- **"Safety"**, last: the frame sent no write to any group, the core group among
  them, where the Events are, read no Secret, asked for no kind of Cluster API
  or of a provider at `v1beta1`, and sent no request for the KubeadmConfigs
  while it showed a list or the details over it. It prints the writes of the
  session.

It is no part of `pnpm test:integration`. It runs through
`vitest.integration-events.config.ts`, with `pnpm test:integration:events`, in a
step of its own of the long suite, after the restricted session. It reads no
mark of the fixtures that holds for a time only, so it needs no apply before it
and nothing binds its place among the steps.

The limit of its step and the seconds that it takes are in "What the steps
take". On a workstation with 16 CPUs, whose cluster runs beside Freelens dev, it
took from 54 to 111 seconds in five runs on 2026-12-26, before the
ClusterResourceSet was among its objects.

Its planted runs are variables, as those of the session of the Machines. Two are
cases of their own before the check that they plant, which a normal run skips:
`TEST_PLANT_WRITE`, a label that the frame patches on the worker, which "Safety"
sees; and `TEST_PLANT_EVENTS_LIST`, a list of the Events of the namespace with
no selector, sent from the frame while a drawer is open, which the check of the
requests sees. Two change what the session expects, with no case of their own:
`TEST_PLANT_EVENTS_ROW`, a row of the worker with another count, which step 1
sees, and `TEST_PLANT_EVENTS_CELL`, a Warning less in the tree, which step 2
sees. With `TEST_SCREENSHOTS_DIR` it takes four screenshots,
`events-first-line.png`, `events-details.png`, `events-many.png` and
`events-tree.png`, and with `TEST_THEME` and `TEST_THEME_VARIANT` it checks the
theme of the profile: a dark and a light theme are two runs.

### The session of the providers

The session of the providers, `integration/__tests__/providers.tests.ts`, reads
the page of the providers, the details of a provider and the part "Providers" of
the overview (SPEC-0016, "Tests", "In Freelens"). No set of the fixtures holds an
object of the Cluster API Operator, so it applies its own, in the namespace
`freelens-capi-providers`: `integration/__tests__/provider-objects.ts` makes
them, one for each state of the table of "The objects of the session" of the
spec, with an entry of the inventory of a type that the extension does not know
and a Deployment scaled to none, each alone. The versions are worked out from that of the
entry of the set `no-status`. What it expects of each provider is written by hand in
`integration/__tests__/provider-expectations.ts`, but for the versions and the
Clusters that a provider serves, counted from the files of the fixtures; the
readers of the page are in `integration/__tests__/providers-page.ts`, and what it
decides of what they read in `integration/__tests__/providers-checks.ts`. Its
cases:

- **The list**: a row for each provider, cell by cell, those of the definitions
  alone Not recorded; the first sort of Condition and that of Controller; the
  search by "Upgrading", by "Not recorded" and by the name of the Cluster of
  `healthy`; and the count of the Clusters after a change of the namespace
  filter, which leaves out no provider. The host keeps the sort of a table, so
  the case puts back the one by Name.
- **The details** of each provider of its table: the sections, in their order,
  and the words of "Install and upgrade"; opened by the keyboard, closed by
  Escape, with the focus back on the name.
- **The overview**: the label of one provider and a click on the row of another
  open their details, and Version, Namespace and Controller are the same there and on the
  page.
- **"Safety"**, last: no text that the cases read, with the tooltips of the cells
  of the list that repeat what an object says, holds a value that no view may
  show and that is a free text, each written in the objects as
  `never-shown-<letters>`; the tooltips of the details are left to
  `test/provider-expectations.test.ts`, and the values of another kind, as a
  duration, to the unit tests of the section. From the first page of the
  providers on, the frame
  sent no request but a GET, to any group, but `POST /api/metrics`, and asked for
  no Secret, no ConfigMap, no KubeadmConfig, no template of the kubeadm providers
  and nothing of Cluster API at `v1beta1`; and every
  object of the fixtures kept its version.

It is no part of `pnpm test:integration`. It runs through
`vitest.integration-providers.config.ts`, with
`pnpm test:integration:providers`, in a step of its own of the long suite, right
after the session of the events. Of the fixtures it reads only what no time
changes, so it needs no apply before it; its own objects are new at its start,
and it reads its rows within the ten minutes that the model gives a Provisioning
(SPEC-0003, P14). Other sessions count the providers of the same cluster, so it
runs after them, and its objects are there only while it runs ("The writes of
the session of the providers"). The limit of its step and the seconds that it
takes are in "What the steps take".

Its planted runs are variables, as those of the session of the Machines.
`TEST_PLANT_PROVIDERS_ROW` expects another word in a row, which the case of the
list sees. The others are for "Safety", which sees each:
`TEST_PLANT_PROVIDERS_SENTINEL`, a value that no view may show in the text that
was read; `TEST_PLANT_WRITE`, a write from the frame; `TEST_PLANT_SECRET_READ`
and `TEST_PLANT_CONFIG_MAP_READ`, a list of the Secrets and one of the
ConfigMaps; `TEST_PLANT_V1BETA1_READ`, a list at `v1beta1`; and
`TEST_PLANT_CONFIG_READ`, one of the KubeadmConfigs. With `TEST_SCREENSHOTS_DIR`
it takes the screenshots of the list and of the details of a provider whose
install is blocked, of one that is upgrading and of one that is being deleted,
and with `TEST_THEME` and `TEST_THEME_VARIANT` it checks the theme of the
profile: a dark and a light theme are two runs.

### The session of the IP addresses and of the runtime extensions

The session of the IP addresses and of the runtime extensions,
`integration/__tests__/ip-addresses.tests.ts`, reads the two pages of SPEC-0015,
with the details of a claim, of an address and of an ExtensionConfig (SPEC-0015,
"Tests", "In Freelens"), on the set `ip-addresses` and on the ExtensionConfigs
that go with it ("The fixtures"). What it expects of each object is written by
hand in `integration/__tests__/ip-address-expectations.ts` and
`integration/__tests__/extension-config-expectations.ts`; the readers of the
pages are in `integration/__tests__/ip-addresses-page.ts` and
`integration/__tests__/runtime-extensions-page.ts`, and what it decides of what
they read in `integration/__tests__/ip-addresses-checks.ts`. Its cases:

- **The list of the IP addresses**: a row for each claim, cell by cell, with the
  tooltips that give a reason, in the default order, which the session works out
  from the creation times that the cluster gave the claims; and its columns at
  three widths of the window: no text is cut without an ellipsis and nothing
  scrolls sideways, and at the width of the session the first word of the
  Activity and of the Condition, the Age and every address of IPv4 are whole.
- **The details** of the claims `fulfilled`, `waiting`, `exhausted`,
  `pool-not-ready` and `cluster-gone`, section by section, that of
  `fulfilled` also in a drawer of the least width; from those of `fulfilled` its Machine and its Cluster open
  theirs, and its address is copied; the Address cell opens the details of the
  IPAddress, with the focus back on the cell. The pool opens in the details of the host.
- **The filter by a Cluster**: the door of the details of the Cluster of the set
  opens the page with the chip and with the claims of that Cluster alone, and
  without the chip every claim is there again.
- **The notice** of the addresses with no claim (SPEC-0015, P9): its count and
  its lines, the address `other` opened from it, and an address found by the
  search.
- **The tree**: the sections Pool and Address of `fulfilled` at its node say
  what its details say, but for the line that the tree does not read the pool.
- **The panels** in the details of the host of a claim and of an address, and, in
  the case of the next list, of each ExtensionConfig.
- **The runtime extensions**: a row for each ExtensionConfig, cell by cell, in
  the default order, with its columns at the same widths; the details of each,
  among them the last discovery of `not-discovered`, whose handlers are those of
  the one that worked, and the count of the namespaces that `selected` matches.
- **The doors with the classes**: from the ClusterClass
  `freelens-capi-plan-discovered` to the details of `discovered` and back, and
  from `freelens-capi-plan-gone`, whose upgrade plan names a handler that this
  extension has not, to the same details, which say Not discovered of that class;
  and the address of an ExtensionConfig that is not there says "ExtensionConfig
  gone not found".
- **"Safety"**, last: from its first page on, the frame sent no request but a
  GET, to any group, but `POST /api/metrics`, asked for no Secret and for no
  Service, for no kind of Cluster API at `v1beta1`, and for nothing of the groups
  of the IP addresses and of the runtime extensions at another version than
  `v1beta2`.
- **What no view may show** (SPEC-0015, P14), in every case that opens a view:
  no page and no details that the session opens hold, in a text or in an
  attribute, a value `never-shown-<letters>` of the fixtures, nor the bundle
  that is the base64 of one. Of the two pages, of the details of each
  ExtensionConfig and of the panels it reads every tooltip too, also those that
  nothing expects: it tells each target that the pointer is over it, since the
  host draws a tooltip only then. The metadata of the host in its own drawer,
  which shows the object as it is written, is left out.

It is no part of `pnpm test:integration`. It runs through
`vitest.integration-ip-addresses.config.ts`, with
`pnpm test:integration:ip-addresses`, in a step of its own of the long suite,
after that of the session of the providers. Between the two the suite applies
the set again, `pnpm e2e:fixtures:up ip-addresses`, which brings the
ExtensionConfigs too, and no other set: the mark of a claim that waits and names
no Cluster, or one that is not there, turns from progress to a warning 600
seconds after its creation, which is the moment of the apply (SPEC-0003, D2;
SPEC-0015, P6). At its start the session reads the creation of those claims,
`no-cluster` and `cluster-gone`, and fails, with the command to run, when less
than three minutes of the 600 seconds of the older are left, and again right
before it reads the rows, when less than one is. It fails too with no namespace
`freelens-capi-healthy`, which the selector of `selected` matches and the state
`healthy` makes. So a local run, on a cluster that has the fixtures of every
state, is the two commands, one right after the other:

```sh
pnpm e2e:fixtures:up ip-addresses
pnpm test:integration:ip-addresses
```

The limit of its step and the seconds that it takes are in "What the steps
take".

Its planted runs are variables, as those of the session of the Machines.
`TEST_PLANT_IP_ADDRESSES_ROW`, `TEST_PLANT_IP_ADDRESSES_DETAILS`,
`TEST_PLANT_IP_ADDRESSES_NOTICE` and `TEST_PLANT_IP_ADDRESSES_TREE` expect
something else in a row, in the details, in the notice and at the node of the
tree, and `TEST_PLANT_RUNTIME_EXTENSIONS_ROW` and
`TEST_PLANT_RUNTIME_EXTENSIONS_DETAILS` in a row and in the details of an
ExtensionConfig, each seen by the case of its name.
`TEST_PLANT_NEVER_SHOWN` writes a value that no view may show into an attribute
of the page of the claims, and `TEST_PLANT_NEVER_SHOWN_TOOLTIP` into a tooltip
of the page of the runtime extensions, which the case of each list sees. The
others are for "Safety", which sees each: `TEST_PLANT_WRITE`, a label that the
frame patches on a claim, removed at the end; `TEST_PLANT_SECRET_READ` and `TEST_PLANT_SERVICE_READ`, a list of the
Secrets and one of the Services; and `TEST_PLANT_V1BETA1_READ`, a list at
`v1beta1`. With `TEST_SCREENSHOTS_DIR` it takes screenshots of the two lists, of
the notice, of the chip, of the details, of the node in the tree and of the
panels, and with `TEST_THEME` and `TEST_THEME_VARIANT` it checks the
theme of the profile: a dark and a light theme are two runs.

### The session of the ClusterResourceSets

The session of the ClusterResourceSets,
`integration/__tests__/cluster-resource-sets.tests.ts`, reads the page of the
ClusterResourceSets (SPEC-0014, "Tests", "In Freelens", 1 and 2) on the objects
of `add-on-states`, which it applies itself, since they are no set of the
fixtures ("On the first tier"), and the nodes of the bootstrap kinds in the tree
of the Cluster of `bootstrap-content` (4), a set of the fixtures. What it
expects of each set comes from `integration/__tests__/add-on-objects.ts` and is
worked out by `integration/__tests__/cluster-resource-sets-checks.ts`, not by
the code under test; the readers of the page are in
`integration/__tests__/cluster-resource-sets-page.ts`. Its cases:

- **The list**, on that namespace alone: the entry of the sidebar opens the
  page, with one row for each set in the default order, cell by cell, and the
  tooltips that say which Clusters are not complete and which are no longer
  reached; the sort by Clusters; the search by "Degraded" and by the name of a
  Cluster; and the chip of a Cluster, from the address of the page.
- **The details** of the sets **missing**, **apply-failed**, **unreadable** and
  **stale**, each opened by its name and read section by section, each section
  once and in its order, the events last: the issues counted, the last failure,
  the selector and the strategy, each row of the table of the Clusters with the
  lines of its resources and their tooltips, the Clusters not selected, and the
  count of each resource. From those of **complete**, the name of a Cluster
  opens its details, and "tree" the node of the set in the tree of that Cluster,
  which has the same sections with the row of that Cluster alone.
- **The filter from the details of a Cluster**: the section Add-ons of
  `add-on-c`, then of `add-on-a`, opens the page with the chip, its rows are the
  sets that the button counted, and the chip goes; and a value that is no
  address, and an address that no Cluster has.
- **The panel** in the details of the host has the sections of the details but
  the metadata and the events, from stores of its own, while the filter of the
  host does not select the namespace of the set.
- **The nodes of the bootstrap kinds**, in the tree of the Cluster of
  `bootstrap-content`: those of its KubeadmConfigs and of its
  KubeadmConfigTemplate, each with whether its bootstrap data were made, why
  they were not and the summary of its kubeadm configuration, against what
  `integration/__tests__/bootstrap-nodes.ts` works out from the files of the
  set, with nothing of the views; the tooltips of the name of a Secret and of
  the row Content; and those of the Machine and of the MachinePool that repeat
  the error of a file, with the words that stand in its place. With the details
  of each open, the text of the whole frame holds no text marked with
  `never-shown-` (SPEC-0014, "Safety", 4).
- **"Safety"**, last: the frame sent no request but a GET, to any group, read no
  Secret and no ConfigMap, whose names the sets hold, and asked for nothing at
  `v1beta1`, nor, while it shows the page or a set in the details of the host,
  for a KubeadmConfig or for a template of the kubeadm providers, which the tree
  reads; and no text that the cases read holds the message of a deprecated
  condition or the hash of a binding.

It is no part of `pnpm test:integration`. It runs through
`vitest.integration-cluster-resource-sets.config.ts`, with
`pnpm test:integration:cluster-resource-sets`, in a step of its own of the long
suite, after the session of the IP addresses. It reads no mark of the fixtures
that holds for a time only, so it needs no new apply before it, but
`bootstrap-content` must be there, of whichever apply, and its case fails,
saying so, when it is not. The limit of its step and the seconds that it takes
are in "What the steps take".

Its planted runs are variables, as those of the session of the Machines.
`TEST_PLANT_SETS_ROW` expects another strategy in a row, which the case of the
list sees. `TEST_PLANT_SETS_DETAILS` expects that **apply-failed** is not
applied in the other Cluster, which the case of the details sees;
`TEST_PLANT_SETS_TREE` every Cluster at the node of the tree;
`TEST_PLANT_SETS_ADD_ONS` one set more behind the button of the section Add-ons;
`TEST_PLANT_SETS_PANEL` the metadata in the panel; and
`TEST_PLANT_BOOTSTRAP_NODE` one file more in the first KubeadmConfig, each seen
by the case of its name. `TEST_PLANT_BOOTSTRAP_MARK` writes a marked text into
the details of the first node before they are read, which the same case must
find. The others are for "Safety", which sees each: `TEST_PLANT_WRITE`, a label
that the frame patches on a set; `TEST_PLANT_SECRET_READ` and
`TEST_PLANT_CONFIG_MAP_READ`, a list of the Secrets and one of the ConfigMaps of
the namespace; `TEST_PLANT_V1BETA1_READ`, a list of its sets at `v1beta1`; and
`TEST_PLANT_CONFIG_READ`, one of its KubeadmConfigs. With `TEST_SCREENSHOTS_DIR`
it takes screenshots of the list, the chip, two drawers, the section Add-ons of
a Cluster, the node of a set in the tree, the panel, the node of the
KubeadmConfig whose data could not be built and that of the template, and with
`TEST_THEME` and `TEST_THEME_VARIANT` it checks the theme of the profile: a dark
and a light theme are two runs.

### The session of the health checks and of the drain rules

The session of the health checks and of the drain rules,
`integration/__tests__/health-checks.tests.ts`, walks the two pages, the details
of an object of each kind, the panels in the details of the host and the node of
a health check in the tree on the fixtures of every state (SPEC-0013, "Tests",
"In Freelens, on the definitions and the fixtures"). What it expects is written
by hand in `integration/__tests__/health-check-expectations.ts`: the rows of the
checks of `health-check-states`, of `no-status`, of `paused`, of `provisioning`
and of `remediation`, the rows of every rule, the order of the two lists, and
what the details of those checks and rules show. The rows of the checks of the
other sets are held to what the model and the cells give the objects that the
session reads back from the cluster through the scripts (`modelHealthCheckRows`
of `health-checks-checks.ts`). A unit test counts the checks and the rules in
the files of the fixtures and fails on one that the lists leave out, so a set
that brings a check brings its row. The readers of the two pages are in
`integration/__tests__/health-checks-page.ts`, which the restricted session, the
session on the real project and the walk of the pass use too. Its cases:

- **The two lists**: every row in the default order, cell by cell, and a tooltip
  wherever the words of a cell are elsewhere; the search, where the name of a
  Machine finds the checks that watch it and no rule, a behavior finds its
  rules, and a text of no row leaves the words of the page.
- **The details** of those checks and of the rules, section by section, each
  once and in its order; the same checks and rules in the panel of the details
  of the host, and the same checks at their nodes in the tree, where the
  sections that two places share are equal. A rule is no node of the tree.
- **The doors** of SPEC-0013, P12, each there and back, by a click and by Enter,
  and the focus back on the name that opened the details as they close. One is
  left to the unit tests, "and <n> more" of a check: no check of the fixtures
  has more unhealthy targets than its section shows.
- **The filters**: the page of the Machines under `health-check` and under
  `drain-rule`, whose rows are the Machines that the model gives, and the two
  pages under the chip of a Cluster, each chip removed both ways.
- **An address** of a check and of a rule outside the namespace filter, and one
  that names nothing.
- **The widths**: what the spec says whole is not cut in a window 1280 or 1024
  px wide, and the drawer at its least width does not scroll sideways.
- **The cluster with no Cluster API**, where each page says that its kind is not
  installed. A local run with no such cluster skips the case with a line that
  says so; CI never does. That a cluster serves an older version alone is in the
  unit tests of the pages, since no cluster of the scripts does.
- **"Safety"**, last: the frame sent no request but a GET, read no Secret and
  nothing at `v1beta1`, no KubeadmConfig but for the tree, which lists them, and
  no Node, no Pod, no remediation template and no remediation request; and every object of the
  fixtures kept its version.

It writes nothing. It is no part of `pnpm test:integration`. It runs through
`vitest.integration-health-checks.config.ts`, with
`pnpm test:integration:health-checks`, in a step of its own of the long suite,
after the session of the ClusterResourceSets. It reads the fixtures of the apply
made for the session of the Machines and asks for none of its own, so it can
start after the 25 minutes of the marks of that one: what a clock changes, the
row Next of the details of three checks (`CLOCK_PARTS` of the expectations), it
compares with what the model gives at the times before and after the reading,
and all the rest with the text written by hand. Those states while they are
young are in the walk of the pass. The limit of its step and the seconds that it
takes are in "What the steps take".

Its planted runs are variables, as those of the session of the Machines, and the
head of the file names each with the case that sees it.

### The session of the actions

The session of the actions, `integration/__tests__/actions.tests.ts`, scales
objects from the views and reads what the cluster has then (SPEC-0018, "Tests",
"In Freelens, on the definitions"). It is the one session on the definitions
whose frame writes as a user does, beside one case of the restricted session. No
controller and no webhook of the project runs there, so it proves the request
and the words of the views, and nothing of what a controller does with the
number: that is with the real project ("The sessions of the real tier in
Freelens"). It uses no state of the fixtures in the namespaces of the states: it
makes in a namespace of its own, `freelens-capi-actions`, the objects of
`without-topology`, `machine-pools` and `rollout-states`, from their files, with
the Cluster and the MachineDeployment of `healthy`, and three that no file has: a
MachineSet that no MachineDeployment controls, a MachinePool of a Cluster with no
topology, and one whose topology has an entry for it with no number. These, and
the requests that a step names, are in `integration/__tests__/actions-objects.ts`;
the readers of the button and of the confirmation, and the steps on them, in
`integration/__tests__/actions-page.ts`. Its cases:

- **From each place** (D1): the MachineDeployment from its page, first by the
  keyboard alone, with the focus back on the button as the confirmation closes,
  then from 3 to 1, with the words of a deletion; the MachineSet from the panel
  in the details of the host; the MachinePool from its node in the tree. After
  each there is one notification, the row Desired has the new number, and
  `kubectl` reads it back with the rest of the spec as it was. It reads the
  manager under which the API server keeps the number too, `Freelens`, the name
  that the confirmation does not take for another writer.
- **Who else writes the number** (D2): an autoscaler with its bounds, a topology
  that leaves it unset, and another tool, which `kubectl` plays with
  `--field-manager`, each in the words of the confirmation, which one Escape
  closes with the drawer still open; the button of the MachineSet of a
  MachineDeployment, off with its reason; and the button of two objects whose
  topology sets the number, on, which writes there ("The steps of the scaling
  through a topology").
- **A refusal** (D3): a ValidatingAdmissionPolicy that the session makes refuses
  the number 7 in that namespace alone; the confirmation shows its sentence and
  keeps the 7, no notification comes, the number stays, and 6 goes from the same
  confirmation.
- **The object moves** (D4): its number changes while the confirmation is open,
  then while the request is on its way; it changes again while the watch of the
  page is held, so that the confirmation knows the new number from the answer
  alone, and says from it that Machines go, and no more that one is made; the API
  server applies the write and the frame gets a 500, which the read after it tells
  as accepted, with one request; and the object is deleted and made again under
  its name while the request is on its way. The session holds a request of the
  frame, or changes its answer, with the Fetch domain of the DevTools protocol, on
  the one path that it names (`holdRequest` of `extension-helpers.ts`).
- **To 0** (D6): with one letter of the name wrong the button stays off and
  Enter sends nothing; with the name, the number is 0.
- **"Safety"**, in each step and last: the requests of the frame that are no
  GET, but `POST /api/metrics`, are those that the steps name, whole, each with
  its path, its query and its body, in their order; none reads a Secret, none
  asks for a kind of Cluster API at `v1beta1`, and none is for a subresource
  `scale`.

An answer that is no success is an error of the console of the frame: a step
says which it expects, by its method, its path and its status
(`expectWriteAnswers`), and fails on one more, on one that did not come and on any
other error.

It is no part of `pnpm test:integration`. It runs through
`vitest.integration-actions.config.ts`, with `pnpm test:integration:actions`, in
a step of its own of the long suite, after the session of the health checks. It
needs no apply before it. The limit of its step and the seconds that it takes
are in "What the steps take".

Its planted run is `TEST_PLANT_WRITE`: a second PATCH from the frame in the first
step, a label on the MachineDeployment, which that step and "Safety" see.

### The steps of the form that creates a Cluster

The form that creates a Cluster has no session of its own (SPEC-0024, "Tests").
Its steps are in `integration/__tests__/creation-steps.ts`, one group for each of
the two sessions of the actions (SPEC-0018), which registers it in one line just
before its own check of Safety: `creationSteps` on the cluster of the
definitions, `realCreationSteps` on the real project. Neither has a planted run
of its own.

On the definitions they work in a namespace of their own,
`freelens-capi-creation`, with the ClusterClass `creation-class`, its templates
and a ClusterResourceSet, which `creation-objects.ts` makes and the steps apply
and remove. The class has a variable for each row of the table "The variables" of
the spec, one of them from a patch, and is no fixture set, since every set joins
what the other sessions count. No webhook runs there: nothing judges a variable
or adds a default, so each step writes the variables that have a default at their
top, but the one that shows that a Cluster without them is Unchecked. The steps:

- **From each place** (D1): from the round button of the page of the Clusters,
  and from the button of the class by the keyboard alone, where Enter in a field
  sends nothing. The object of the pane is the body that the step expects, the
  one that is sent and the one that `kubectl` reads back; one notification comes
  and the details of the new Cluster open.
- **The variables** (D2): each through its field, one as JSON and those that no
  field can draw in JSON, read back with their types, and none that was not set.
- **A class that is not ready** (D3): copies of `topology-conflict` and of
  `topology-older-generation`, whose button is off with its reason and whose form
  sends the question alone; once the step writes its status as ready, the form
  still has the name that was typed.
- **A refusal** (D4): a name that is taken, said by the store and, with the watch
  of the Clusters held, by the 409 of the dry run; and a
  ValidatingAdmissionPolicy that refuses one region in that namespace, whose
  words show in the dialog and are looked for in the notifications, in the logs
  of both processes, in the addresses and in the storage of the frame. The log of
  the main process is the file that `FREELENS_MAIN_LOG` names; without it the
  step says that it did not read it.
- **An answer that does not come** (D5, scenario 7): a create that was made and
  answered with a 500, which is accepted late, and one that never left, after
  which the form says that nobody knows and the next send makes one Cluster. A
  request is held with the Fetch domain of the DevTools protocol, told from the
  dry run of the same path by its query.

At the end of each step the requests of the frame that are no GET are one
question about the permission for each namespace, dry runs, and the creates that
the step names, each after a dry run of the same body
(`creationRequestProblems` of `creation-checks.ts`). Scenario 5, of who may not
create, is case 68 of the restricted session.

On the real project they work on a copy of the class of the environment with the
variables of `creation-class`, in the namespace of that class. A wrong value for
each variable is refused by the dry run at its row, and at its member where it is
drawn as fields (R1). A class that is paused and changed while the create is on
its way gives a Cluster whose notification says that its variables were not
checked; that Cluster goes before the class is ready again. Then one control
plane Machine and one worker (R2): the defaults that "The cluster adds" listed
are those read back, `ControlPlaneInitialized` is `True` within 15 minutes, one
replaced Machine included, and both Nodes are Ready within eight more. When that
Machine was replaced after the network add-on was applied, the step deletes the
ClusterResourceSetBinding once, for the project to apply it again. The end
deletes the Clusters and the copy of the class, also when a check failed.

## Tests of the real tier

What only a controller answers is tried on the real project by the tests of the
real tier: `pnpm test:real-project` runs the files
`test/real-project/**/*.tests.ts`, one at a time, with
`vitest.real-project.config.ts`. It is the first step of
`pnpm test:long real-project`, once the real project is up ("The long suite"),
and nothing else runs it: neither `pnpm test:unit` nor a workflow. A test skips
with a warning when the real project cannot be reached through the scripts; with
`CI` set, as in the long suite, it fails instead.

A test of the real tier reaches the cluster of the real project through the
scripts, with `openRealProject` of `e2e/scripts/commands.mts`, as a command of
the scripts reaches it: it sets the private umask of the scripts, checks the
local Docker, takes the lock of the state folder, runs the checks that a capture
runs before it makes workload clusters, the tools and the limits of inotify
among them, refuses a real project without the providers of the pins or with one
at another release, and checks the target before every request, so that it
refuses any other cluster. A refusal of the checks of the target throws a
`TargetRefusal`, which a test does not retry, while a request that fails may
succeed later. Closing the session that it returns releases the lock and reports
a change to the kubeconfig of the user. A test writes only to that cluster, in a
namespace of its own, which it deletes at its end with its objects, as it
deletes first one that a run that was killed left. Vitest runs each file in a
process of its own, since a worker thread cannot set the umask.

The one test of the real tier, `test/real-project/s7.tests.ts`, tries S7 of
SPEC-0001 as SPEC-0003 tries it (P32), in the namespace `freelens-capi-s7`: a
server-side dry run of a Cluster with neither reference nor topology, which the
webhook of Cluster refuses; a Cluster with an infrastructure reference only and
one control plane Machine of its own, labelled for kindnet, which the
ClusterResourceSet of kindnet in the namespace applies; and a Cluster with a
control plane reference only, to a KubeadmControlPlane of one replica. It reads
the namespace every five seconds until the Cluster with an infrastructure
reference has settled, its probe succeeded and its control plane initialized,
and four minutes have passed since the creation of both Clusters, ten minutes
after the creation at most. A reading that fails is taken again until then, as
the waits of the scripts take theirs, and a refusal of the checks of the target
ends the test at once. It checks every reading against what the trial by hand
saw, the reading of the status model included, with the expectations of
`s7-expectations.ts`, from the first full status of each object, but for what a
controller writes a moment after the rest, which an expectation derives from the
reading or asserts once written. Their unit tests check them on readings rebuilt
from that trial, from the first run in CI and from the code of the release, and
on readings that contradict each row (SPEC-0003, "With the real project: S7").

The first run of the test in CI, on the branch that added it, passed its first
and third cases and failed the second at +6.361s: its Cluster had a generation
that its status had not observed yet, which the model marks as an older
generation, as it should, while the expectation wanted no mark. The expectations
now derive that mark from each reading, and two more expectations follow the
code where the trial could not see it (SPEC-0003, "Notes and deviations"). A run
on the real project passes with a new expectation before it is merged.

The workload cluster of the second case has containers of its own, which `down`
deletes, by their label, as it deletes those of the captures, when a run that
was killed left them.

### The sessions of the real tier in Freelens

Fourteen sessions of the integration tests open the cluster of the real project in
Freelens dev, through a copy of the kubeconfig of the scripts that the profile
syncs, and reach it themselves through the scripts, with `openRealProject`, as
a test of the real tier does: `pnpm test:integration:real-project` runs them,
with `vitest.integration-real-project.config.ts`, and `pnpm test:integration`
leaves them out (SPEC-0004, "With the real project"; P29, P33; SPEC-0005, "With
the real project"; SPEC-0006, "With the real project"; SPEC-0008, "With the
real project"; SPEC-0009, "With the real project"; SPEC-0010, "With the real
project"; SPEC-0011, "With the real project"; SPEC-0012, "With the real
project"; SPEC-0013, "With the real project"; SPEC-0015, P16; SPEC-0016, "In
Freelens"; SPEC-0018, "Tests").

- `integration/__tests__/clusters-real.tests.ts` compares what the view says
  of `freelens-capi-md` and `freelens-capi-mp` with what
  `clusterctl describe cluster`, the tool of the project, prints of them, run by
  the scripts with the pinned clusterctl and no check for a newer one: the
  status and the reason of `Available` of `freelens-capi-md`, and the counters
  of its control plane and of its workers, from the value of their items, which
  add up to its row; `freelens-capi-mp` Degraded, with
  `ControlPlaneMachinesReady` among its issues, once the tool gives its
  `Available` as `True`; and, read once, the topology of both. The comparison
  and the waits read both sides again, five minutes at most, until they agree,
  since the controllers still write the objects. It writes nothing.
- `integration/__tests__/clusters-sveltos.tests.ts` is S6 of SPEC-0001: it
  installs the Sveltos extension `2.1.0` from the file of its package on the
  npm registry, with the `.sha256` beside it that Freelens checks it against,
  and applies the definitions of the chart `projectsveltos` `1.16.1`, the files
  of its folder `crds`, both downloaded by the scripts and checked against
  their pins ("The pins"), by the names that it takes from their manifests
  first; both pages, each opened at the address of its own extension, then list
  the same Clusters, a label that kubectl sets reaches both when they open, and
  a label set and removed with one page open reaches that page through its
  watch, and the other when it opens, with no failed watch of the group of
  Cluster API. The page of the Sveltos extension reloads its lists every 30
  seconds, so an update that it shows counts only when no list of the Clusters
  without a watch went between the write and the update; when one did, the step
  makes its write again, three times at most, and says so. A 429 that the API
  server answers to a GET of the Sveltos extension to the groups of its own
  kinds, `*.projectsveltos.io`, is not an error of this view, and S6 leaves it
  out; one to a group that this view reads counts.
- `integration/__tests__/cluster-tree-real.tests.ts` compares the tree of
  `freelens-capi-md` and of `freelens-capi-mp`, every node expanded, with what
  `clusterctl describe cluster` prints of them with `--show-machinesets`,
  `--show-templates`, `--show-resourcesets`, `--echo` and `--grouping=false`,
  which show every object on a row of its own: every row of an object a node of
  the tree under the node of the row that holds it, at its depth, the virtual
  rows of the tool read as the nodes Workers, Add-ons and Templates; every other
  node of a kind that the tool leaves out; for every row with a status, the
  condition that the health of its node rests on, from the summary of its
  details; and the counters of the control plane and of the MachineDeployment,
  from the tooltip of their cell Replicas. Each comparison reads both sides
  again, five minutes at most, until they agree. It writes nothing.
- `integration/__tests__/overview-real.tests.ts` compares the overview with the
  tools of the project: every row that `clusterctl upgrade plan` prints on its
  standard output, run by the scripts with the pinned clusterctl and the local
  repository of the scripts, with no network, is a row of the part of the
  providers with the same label, namespace, type and version, and the part has
  no other; the kinds and the contracts of each are those of the definitions
  that carry its label, and its controller is Available since the transition that
  the scripts read on its Deployment; each serves both workload clusters, but
  for the IPAM provider and the runtime extension, whose cell Clusters reads
  N/A, as the cell Kinds of the extension, which has no definition; the
  Machines
  of both Clusters in the numbers are those that `clusterctl describe cluster`
  prints of them, the Healthy ones those whose row shows `True`;
  `freelens-capi-mp` is among the Clusters that need a look and
  `freelens-capi-md` is not; and no view carries the mark Controller not
  available. Each comparison reads both sides again, five minutes at most, until
  they agree. It writes nothing.
- `integration/__tests__/providers-real.tests.ts` compares the page of the
  providers with `clusterctl upgrade plan`: every provider of the plan has a
  row, recorded by clusterctl, with its namespace and its version there and its
  controller Available, and no other provider has one. It compares the details
  of `infrastructure-docker` with the plan and with what `kubectl` lists through
  the scripts: its Deployments, its entry of the inventory and the Clusters of
  `default`. Each comparison reads both sides again, five minutes at most, until
  they agree. The Cluster API Operator does not run there
  (SPEC-0002), so its states are those of the session of the providers alone.
  Before its last check it opens the two pages of SPEC-0015, which are empty
  there: the IPAM provider and the runtime extension both run, and installing
  them makes no claim and no ExtensionConfig. Each page says its Empty state,
  with no notice and no error. It
  writes nothing, and checks last that the frame sent no write;
  `TEST_PLANT_WRITE` plants one, which that check sees. It runs before the five
  sessions that write, that of the IP addresses and of the runtime extensions,
  whose objects those pages would show, first among them.
- `integration/__tests__/ip-addresses-real.tests.ts` compares the page of the IP
  addresses and that of the runtime extensions with what a real IPAM provider
  and a real runtime extension write (SPEC-0015, P16). It works in a namespace
  of its own, `freelens-capi-ip-addresses-real`, which holds no Cluster, and
  makes every object through the scripts:
  - both pages are Empty before any object is made, and kubectl lists none;
  - a pool of one address, an InClusterIPPool, and a claim of it: the row and
    the details show the address that kubectl reads, and the pool opens in the
    details of the host. A second claim of that pool waits, Provisioning; once
    the first is deleted it gets the address, and its row follows with no reload
    of the frame, which a mark in the frame proves;
  - an ExtensionConfig of the test extension, with the annotation that injects
    the CA, one setting, and a selector that matches the namespace of the session
    alone, so that no hook runs for the Clusters of the demo: it is discovered,
    its handlers are those that kubectl reads, one namespace matches, and the
    key of the setting shows and its value never, in no text, title, attribute or
    tooltip;
  - a second one, whose service is not there: Unhealthy, with the message that
    the controller writes, its address cut to the scheme, the host and the port.
    Its case deletes it as soon as it is read, also when a check failed;
  - the end, which is a case too: what is left of the two ExtensionConfigs is
    deleted first, then the claims, the pool and the namespace, and both pages
    are Empty again, with that namespace selected and then with `default`.

  At worst it waits 2 minutes for the first address, 3 for that of the second
  claim, 2 for each of the two discoveries, limits of the session, and 2 left to
  the deletions of its end: 11 in all. Each comparison with the view can wait 1
  minute more, which these do not count. In CI it took 41 seconds on 2026-12-28,
  7 of them for its end. It checks last that the frame sent no request but a
  GET, and none that "The writes of the session of the IP addresses and of the
  runtime extensions on the real project" forbids. Its planted runs, each seen
  by the case of its name in the head of the file, are `TEST_PLANT_REAL_BEFORE`,
  `TEST_PLANT_REAL_CLAIM_ROW`, `TEST_PLANT_REAL_CLAIM_DETAILS`,
  `TEST_PLANT_REAL_POOL`, `TEST_PLANT_REAL_WAITS`, `TEST_PLANT_REAL_STAYS`,
  `TEST_PLANT_REAL_RELOAD`, `TEST_PLANT_REAL_EXTENSION_ROW`,
  `TEST_PLANT_REAL_EXTENSION_DETAILS`, `TEST_PLANT_NEVER_SHOWN`,
  `TEST_PLANT_REAL_MESSAGE`, `TEST_PLANT_REAL_LEFT`, `TEST_PLANT_WRITE`,
  `TEST_PLANT_SECRET_READ` and `TEST_PLANT_REAL_KINDS`. The configuration of the
  tier runs it last but five, after every session that writes nothing, since
  those of the providers and of the walk ask that both pages are empty, and
  before the five that write a state of the project.
- `integration/__tests__/pre-review-real.tests.ts` is the walk of the pass
  before a milestone review on the demo cluster (SPEC-0007, "With the real
  project"): it waits once for the health of each Cluster of the demo, opens
  every entry of the demo of the catalog, with the checks that the catalog gives
  each, follows every reference of the details, runs the keyboard path on one
  entry of each place, and checks last that the frames sent no write. It writes
  nothing.
- `integration/__tests__/control-planes-real.tests.ts` compares the page of the
  control planes and the details of those of `freelens-capi-md` and of
  `freelens-capi-mp` with what the tools of the project read through the
  scripts: the row of each with its counters, its version, its
  `status.versions`, its initialization and its `Available`, which
  `kubectl get kubeadmcontrolplanes` prints with a jsonpath of those fields
  alone, never the object, which holds the kubeadm configuration; the health and
  the counters of its details with the row of the control plane in
  `clusterctl describe cluster`; the table of its Members with the conditions of
  its Machines, type by type, their status and their reason; and the expiry of
  the certificates of each member with `status.certificatesExpiryDate` of its
  Machine. Each comparison reads both sides again, five minutes at most, until
  they agree. It writes nothing, and checks last that the frames sent no request
  but a GET; `TEST_PLANT_WRITE` plants a label from the frame, which that check
  sees and the end of the session removes through the scripts. It runs before
  the four sessions that write a state of the project, as that of the
  ClusterClasses does. Its cases took 6 seconds in CI on 2026-12-29.
- `integration/__tests__/cluster-classes-real.tests.ts` compares the page of the
  ClusterClasses, the details of `quick-start`, the one class of the project,
  and the section Topology of its two Clusters with what the tools of the
  project read through the scripts: the row of the class with what
  `kubectl get clusterclasses` prints, the column of its variables and its age;
  the number of its Clusters with the class references of every Cluster, read
  with a jsonpath of `spec.topology.classRef` alone; the names of its variables
  and of its patches with a jsonpath of `name` alone, never the object whole;
  the version asked of each Cluster with its row of
  `clusterctl describe cluster`; and each part of the section Topology, its
  versions and, while an upgrade is on, its stage, with the version that its
  object asks and with its `status.versions`. It reads the page of the
  ClusterResourceSets too (SPEC-0014, "In Freelens"): the row of `cni-kindnet`,
  the set of the network add-on, "1 of 1", and in its details the row of
  `freelens-capi-md`, its Last try compared with the `lastAppliedTime` of the
  binding, read with a jsonpath of that field alone. Each comparison reads both
  sides again, five minutes at most, until they agree. It writes nothing, and
  checks last that the frames sent no request but a GET; `TEST_PLANT_WRITE`
  plants a label from the frame, which that check sees and the end of the
  session removes through the scripts. It runs before the five sessions that
  write a state of the project, that of the health checks, that of the
  MachineDeployments, that of the
  MachinePools, that of the Machines and that of the actions. It took about 18 and 14 seconds in its
  first two runs in CI, on 2026-12-26, in which one case failed.
- `integration/__tests__/machine-health-checks-real.tests.ts` compares the page
  of the health checks with what `kubectl get machinehealthchecks` prints
  through the scripts, the checks of the two Clusters with their counts
  (SPEC-0013, "With the real project"). Then the scripts apply a
  MachineDrainRule whose behavior is `Skip` and whose selector is that of the
  workers of `freelens-capi-md`: its row counts the Machines that kubectl finds
  with that selector, its door lists them, and the scripts remove it before what
  follows. Last, the scripts put the pre-drain hook of `e2e/scripts/states.mts`
  on one of those workers, then the annotation
  `cluster.x-k8s.io/remediate-machine`: the details of its check say Unhealthy
  with `HasRemediateAnnotation`, then its remediation by its owner, which the
  hook holds; once the session removes the hook the Machine goes, its
  replacement runs, and the check says that no target is unhealthy, ten minutes
  at most from the annotation. When a check fails once the annotation is sent,
  the end of the case still removes the hook and waits, within the same ten
  minutes, until the workers run and the check counts every target healthy,
  which `TEST_PLANT_FAILED_REMEDIATION` shows. Its start removes first what a
  run that was killed left ("The writes of the sessions of the health checks").
  Its cases took 69 seconds in CI on 2026-12-29. It checks last that the frames
  sent no request but a GET, which `TEST_PLANT_WRITE` shows failing. The
  configuration of the tier runs it last but four.
- `integration/__tests__/machine-deployments-real.tests.ts` compares the two
  pages of SPEC-0009 and the details of the MachineDeployment of
  `freelens-capi-md` with what the tools of the project read through the
  scripts: the rows of the MachineDeployment and of its MachineSets, with their
  counters and their versions, with what `kubectl get machinedeployments` and
  `kubectl get machinesets` print with `--output wide`, where the table of the
  MachineDeployments has two columns AVAILABLE, the condition and then the
  count, told apart by their place; and the MachineSets of the section Rollout
  with the rows that `clusterctl describe cluster` prints under the
  MachineDeployment with `--show-machinesets`, and as many Machines under each.
  Each comparison reads both sides again, five minutes at most, until they
  agree. Last, the scripts start a rollout with `clusterctl alpha rollout
  restart`, and the session follows it to its end with the page and the details
  open and no reload: Rolling out with its duration, the new MachineSet with the
  next revision and the word Current, the one before it Old, the column Up to
  date and the counters against those that the scripts read with kubectl, the
  Machines of each MachineSet on the page of the Machines under its chip, which
  takes the place of the details once while the rollout runs, before they open
  again, and once at its end, and,
  at the end, ten minutes at most, the old MachineSet gone from the table and
  from its page and the MachineDeployment Idle with every Machine up to date.
  Each read of the page stands between two reads of kubectl and has to agree
  with one of them, within a minute; a state that lasts seconds is never waited
  for, but the case fails when no read met Rolling out with both MachineSets. A
  MachineSet that is gone before its Machines are compared is left out, and the
  log says so. At the end of the case, also when a check failed, it waits, ten
  minutes more at most, until `RollingOut` is not `True`, every Machine is up to
  date and available, one MachineSet is left and the Cluster is Healthy in its
  row, and fails saying so when that limit passes, so that no session after it
  reads a rollout that this one left running. It checks last that the frames
  sent no
  request but a GET, and `TEST_PLANT_WRITE` plants a label from the frame, which
  that check sees; `TEST_PLANT_FAILED_ROLLOUT` fails a check once the rollout is
  sent, and the case logs the wait of its end. The configuration of the tier
  runs it before the last three. It logs the seconds of its rollout: the whole
  case took 84 on 2026-12-28, of the two limits of ten minutes that it has.
- `integration/__tests__/machine-pools-real.tests.ts` compares the page of the
  MachinePools and the details of the pool of `freelens-capi-mp` with what the
  tools of the project read through the scripts: its row, with the counters in
  the tooltip of its Replicas and the names in that of its Nodes, with what
  `kubectl get machinepools` prints with a jsonpath, the replicas asked, the
  four counters of the status, the version of the template and the names of the
  node references; the section Machines of its details with
  `clusterctl describe cluster`, the Machines under the row of the pool being as many as the section
  counts and those that the page of the Machines lists under the chip of the
  pool, and the kind that it names with `status.infrastructureMachineKind` of
  the DevMachinePool, read with a jsonpath; and its health, Unhealthy with the
  issue of its Machine. Each comparison reads both sides again, five minutes at
  most, until they agree. Last, the scripts set the replicas of the pool in the
  topology of its Cluster to 2, and the session waits, with no reload of the
  page, until the view and kubectl both say 2 asked, 2 current, two node
  references and two Machines, under the same names, five minutes at most, and
  Desired is "set by the topology of its Cluster" with the new number. Scaling
  up is a state of seconds on the development provider, so the session does not
  wait for it: at each of its reads it hovers the cell Replicas and reads the
  Activity and the open tooltip in one call in the page, and Scaling up must be
  there when, and only when, Current is below Desired in that tooltip; it logs
  whether it met such a read. At the end of the case, also when a check failed,
  it sets the replicas back to 1 and waits, ten minutes at most, until both
  sides read one replica, one Machine that is not deleting and one node
  reference, and nothing of the pool is left deleting. It checks last that the
  frames sent no request but a GET, and `TEST_PLANT_WRITE` plants a label from
  the frame, which that check sees; `TEST_PLANT_FAILED_SCALE` fails a check once
  the scale is sent, and the case logs the wait of its end. The configuration of
  the tier runs it last but two. In its first run in CI the row and kubectl read
  2 replicas 13 seconds after the scale, and the case took 22.
- `integration/__tests__/machines-real.tests.ts` compares the page of the
  Machines and the details of a Machine with what kubectl, the tool of the
  project, reads through the scripts: the Machines of `freelens-capi-md` and of
  `freelens-capi-mp`, in the list and in their details, are those that
  `kubectl get machines --output wide` prints at `v1beta2`, with their
  Clusters, Nodes, addresses, provider IDs, OS images, phases and versions,
  each cell read by the column that the header names; the row Expiry of the
  certificates of the control plane Machine of each Cluster is the time of the
  annotation `machine.cluster.x-k8s.io/certificates-expiry` of its
  KubeadmConfig, read with a jsonpath of that annotation alone, never the
  object; each comparison reads both sides again, five minutes at most, until
  they agree. The page with its parameter `cluster` naming `freelens-capi-md`
  lists the Machines that kubectl prints of that Cluster and none of
  `freelens-capi-mp`, which shares its namespace: the fixtures hold one Cluster
  in each namespace, so this is the one check that tells the filter by Cluster
  from a filter by namespace. It then deletes a worker of the MachineDeployment
  of
  `freelens-capi-md` with its details open, and follows the deletion stage by
  stage: held at the pre-drain hook of the scripts, then, once the session
  removes that hook, drained, with the start of the drain, the instant that
  `status.deletion.nodeDrainStartTime` holds, and held at the
  pre-terminate hook of the scripts, then, once it removes that one, gone,
  which the details say, until the replacement is listed and Running and the
  Cluster and its MachineDeployment report what they reported before. The hooks
  make each stage last until the session has read it, so no reading depends on
  how fast a Node of kind drains: a reading has a minute, the Machine three to
  go once its last hook is removed, the replacement ten from the deletion, and
  the case fifteen. When a check fails once the deletion is sent, the end of
  the case removes the hooks and still waits, within the same ten minutes,
  until the workers are Running and the Cluster reports what it reported
  before, and says what it found. Two runs on a workstation, each on a real
  project of its own, read the first hook 2.0 seconds after the deletion, the
  second 4.1, the Machine gone 10.7 and the replacement Running with the
  Cluster as before 48.8, in a session of 64 seconds; the first two comparisons
  agreed at their first reading. A case after the deletion opens the MachineSet
  that owns the replacement at its node in the tree, and waits, a minute at
  most, for the row `SuccessfulCreate` of its section Events, of the type
  Normal, which the row does not say, from `machineset-controller`, whose
  message names the replacement (SPEC-0017, "With the real project"); it writes
  nothing, and fails, saying why, when the case of the deletion left no
  replacement. The drain of a Pod that a
  PodDisruptionBudget holds stays with the manual verification of M2
  (SPEC-0008, "Manual verification"). It checks last that the frames sent no
  request but a GET, and `TEST_PLANT_WRITE` plants a label from the frame,
  which that check sees; `TEST_PLANT_NO_CLUSTER_FILTER` opens the page with no
  parameter `cluster`, and the check of the filter fails on the Machines of the
  other Cluster; `TEST_PLANT_FAILED_STAGE` fails a check with the worker held
  at its first hook, and the case logs the wait of its end;
  `TEST_PLANT_REPLACEMENT_EVENT` looks for the name of a Machine that nothing
  created, and the case of the event fails; not for that of the deleted one,
  whose own event the cluster may still keep. The configuration
  of the tier runs this session last but one, by a sequencer of its own, after
  that of the MachineDeployments and that of the MachinePools, in this order, the
  others before them in the order that Vitest gives
  them ("Continuous integration").
- `integration/__tests__/actions-real.tests.ts` scales a MachineDeployment and a
  MachineSet from their views and waits for the project (SPEC-0018, "Tests").
  The scripts make the two in `freelens-capi-md`, whose topology says nothing of
  them, with 0 replicas and the templates of the MachineDeployment that the
  project has there, each with a selector of its own. For each the view asks for
  1 replica, and `kubectl` reads one that is available, which the row Available
  of the view says with no reload; then for 0, with the name typed, until none
  is left, two minutes and a half at most for each number. The whole spec is
  read again at each end: nothing put the number back. It checks last that the
  requests of the frame that are no GET, but `POST /api/metrics`, are those that
  its steps name. Its end, also when a check failed, deletes the two objects and
  waits until they are gone, two minutes at most for each ("The writes of the
  sessions of the actions"). The configuration of the tier runs it last, since
  the sessions before it count the MachineDeployments and the Machines of that
  Cluster. With the steps of the other actions, which join it, its 36 cases took
  2314 seconds on a workstation on 2026-12-31, two thirds of the step of these
  sessions; the walk of the demo took 466.

The development provider makes each Machine of a workload cluster a container
of the machine that runs the session. The deletion of a worker and the creation
of its replacement, as a rollout of the MachineDeployment of `freelens-capi-md`
and a scale of the MachinePool of `freelens-capi-mp` up and
back, therefore change the network interfaces of that machine, and
Chromium aborts the requests that a renderer has in flight when they change,
with `net::ERR_NETWORK_CHANGED`: for the frame of a cluster those are its
watches, which the client of the host connects again. The first run of the
session of the Machines on the real project failed on 22 such errors and on
nothing else. The session now leaves them out, and them alone: a request of the
frame of that cluster, a GET under the prefix of the API of a cluster with
`watch=1`, that Chromium logged from the deletion of the worker to the reading
of the replacement Running with the Cluster as before (`expectNetworkChange` of
the session of the app; `isExpectedNetworkChange` of
`integration/__tests__/expected-refusals.ts`, with its unit cases). It logs how
many it left out, none where the network does not change, and reads the list
and the details of the replacement after that window, when it leaves nothing
out. The same error of a list or of a get, whose failure a view shows, of
another frame or of the root window, or outside that window, fails the session,
and so does any other error of either process. The first run of the session
with this change failed before its first case, and measured nothing: as the
frame of the cluster opened, Chromium aborted the loads of its modules with the
same error, the frame did not render within its two minutes, and none of that
is a watch that the session leaves out; why the network changed then is not
known. The next run, alone, on a real project of its own, passed whole, in 64
seconds: it left 22 watches out, and logged no error. The session of the
MachinePools opens the same window around its scale, that of the
MachineDeployments around its rollout, and that of the actions around its
numbers.

They write only to the cluster of the real project, through the scripts, but for
the session of the actions, whose frame writes too, and undo what they write at
their end, also when a step failed: the session of S6 writes the label `tier` on
`freelens-capi-md` and the definitions of Sveltos, which it deletes by their
names, with `--ignore-not-found`, after it uninstalls the Sveltos extension; the
session of the MachineDeployments starts a rollout of the MachineDeployment of
`freelens-capi-md` and waits for its end, which leaves two workers and a
MachineSet of new names ("Safety", "The writes of the sessions of the
MachineDeployments"); the session of the MachinePools sets the replicas of the
pool in the topology of `freelens-capi-mp` to 2, then back to 1, and waits until
the pool is as it was, with one Machine and one Node that may have new names
("Safety", "The writes of the sessions of the MachinePools"); the session of the
Machines writes the two hooks of the scripts on the worker that it deletes,
which it removes at the end of its case if the Machine is still there, and that
deletion, which the MachineDeployment answers with a worker of a new name
("Safety", "The writes of the sessions of the Machines"); the session of the
actions makes two objects of its own in `freelens-capi-md`, scales them from the
frame and deletes them ("Safety", "The writes of the sessions of the actions").
Each skips with a warning when Freelens dev does not answer or the real project
cannot be reached through the scripts; with `CI` set, as in the long suite, it
fails instead. Run locally, S6 uninstalls any installation of the Sveltos
extension that the profile of Freelens dev has, and leaves none.

## How the sessions run

How the sessions attach to Freelens dev, how they reach the app, what they count
as an error and the variables that they read are in AGENTS.md, "Workflows", as
in the template of the extensions. Here is what this extension adds to that;
what each session checks is in "What each session checks", below.

### The entries of the profile

The workflow seeds a profile that holds the cluster of the definitions alone
(AGENTS.md, "Workflows"). The long suite needs more entries in the profile: the
folder of the restricted session, readable by your user alone, where that
session writes the kubeconfig of a second identity and deletes it at its end
(SPEC-0004, P23), the kubeconfig of the kind cluster with no definition of
Cluster API, `freelens-capi-bare`, which `pnpm e2e:cluster:up:bare` makes
(SPEC-0006, P18), and, for the real tier, that of the real project and the
folder of the kubeconfig of a workload cluster ("The long suite"). The catalog
lists those clusters, and the cluster of each identity while its file is there.

### The limits of the steps

The workflow and `pnpm test:long` run each step once, with a limit, and nothing
retries a test (AGENTS.md, "Workflows"). On a pull request the apply of the
fixtures has 180 seconds, the short scope 600 and the session of the Machines
150, so that the last one ends inside the 25 minutes that the marks of that one
apply hold.

The steps of the long suite, their limits and why each has its place are in
`e2e/scripts/long-suite-steps.mts`: a limit is at least one and a half times the
slowest run of its step ("What the steps take"). A step that reaches its limit
fails, as a case that reaches its own does, and loses the report of the sessions
after it, which a run of one file gives again.

### How a session reaches the app

The sessions reach the app through its renderer alone (AGENTS.md, "Workflows").
The steps of the kubeconfig of a workload cluster are the exception: they reach
the main process by the inspector of its Node, for the dialog of the system
alone, and count its requests in its log
(`integration/__tests__/main-process.ts`; "The steps of the kubeconfig of a
workload cluster").

The sessions wait for the sidebar before they open a page. They open a page of
the extension in the frame of a cluster once the sidebar of the frame shows the
root entry of the extension: a frame that starts draws its sidebar before it
loads the extensions, and the host takes the address of a page that it has not
enabled yet to its start page (`entryBeforeOpening` of `extension-pages.ts`;
SPEC-0005, "Notes and deviations").

A session or a walk that needs an entry in view calls `showEntry` of
`integration/__tests__/pre-review-walk.ts`, or `showEntries` for all of them,
which expand the root entry and the group first: the host draws the children of
an entry only while it is expanded, and collapses them in a new profile.

### The loads of the frame that are made again

A cluster frame that did not render is loaded again for a request that the dev
file route of Freelens failed (AGENTS.md, "Workflows"), and for the requests
that Chromium refuses. Chromium refuses a request with
`net::ERR_INSUFFICIENT_RESOURCES` when it cannot have the 2 MiB of shared memory
that it reserves for each answer, on Linux in `/dev/shm`. A load of the cluster
frame asks the dev server for each module of the renderer, thousands of them,
and can find that memory still held by the load before it ("The refused loads of
a frame", with the measures and what is not known). Chromium logs
`Failed to load resource: net::ERR_INSUFFICIENT_RESOURCES` for each module that
it refused (`isRefusedModuleLoad` of `expected-refusals.ts` tells them), and the
frame does not start. It then goes on refusing the requests of that host for
some seconds, so a load made at once dies as well, with its modules refused or
on the error page of Chromium, and the frame never starts (SPEC-0007, "Notes and
deviations").

So `reloadClusterFrame` asks the renderer to collect its garbage before the
reload, for ten seconds at most and failing no case for it, and after a refusal
it and `openKindCluster` wait until the host has answered a module through
Chromium for ten seconds in a row, asked from the root window every second, a
minute and a half at most (`untilHostAnswers` of `frame-recovery.ts`), then load
the frame again, with the same collection before, by navigating it to its
address, which also takes it off the error page, and do the same once more when
Chromium refuses modules of that load too, three loads in all
(`loadAgainAfterRefusals` of `extension-helpers.ts`); once it rendered, they
leave out of the errors the refusals of the loads before and of the waits. A
refusal of any other request, and one of a frame that rendered without another
load, counts. Each load says in the log how much shared memory the machine of
the tests had free at the least.

### The errors of one case

Each case of the restricted session and of that of the ClusterClasses reports
the errors that no check before its own had (`newErrors`), and a hook reads
those that a failed case left, so an error fails one case, or the end of the
session, and not every case after it.

### The keys that the host repeats

The list of the host for a custom resource keys its columns by the names of the
printer columns of the CRD, and the details of the host for one object key their
rows by them, and at `v1beta2` the CRDs of MachineDeployment and
KubeadmControlPlane of Cluster API name two columns `Available`, their condition
and their count of available replicas. React logs the repeated key as an error
at every render of their lists and of their details in Freelens dev
(`Encountered two children with the same key`). The session decides each such
error in the handler of its message, as it arrives, on the address of the frame
that logged it, found by the host of the script that logged it, as Playwright
last saw it: Playwright follows the navigations of a frame in order with its
console messages, so that is the address the frame had when it logged the error.

The error is left out only when that address is the list of the host for a
custom resource, `/crd/<group>/<plural>`, with no details panel open (no
`kube-details` in it), or has the details of an object of an API group open,
over any page, and the key is one that this view gives two of its columns or
rows, as the host makes them from the CRD (`keysRepeatedBy` of
`integration/__tests__/definition-fields.ts`). For the list: the name, the
namespace, the printer columns of the version it reads (the stored one when it
is served, else the served one of the highest priority) without those of a
priority above 0, and the age. For the details: the printer columns of the
version of the object, whatever their priority, without the age. `hostLists`
reads the CRD before it opens a list; for a list that the session finds open,
such as one that Freelens restores when it opens the cluster, and for the
details, it is read when the first message arrives, and that decision waits for
the read, which counts the error, with its reason, when it fails.

Any other repeated key counts, those of the extension's own views included, and
so does one of a list under the details of another kind. The message names the
key alone, so a section of the extension in the details of the host that repeats
the same key goes unseen there. `errors()` and the teardown wait until no
decision is pending, those that start meanwhile included.

### How a session finds a cell

The list layout of the host gives each cell of a row the class of the head of
its column. The lists of the host name that class after the column, so
`.TableCell.name` finds the cell of the name in a list of the host, as
`hostLists` does. The cells of the list of the extension carry instead the class
that the CSS module of its page exports for the column, whose name the build
makes, such as `_name_` and a hash: a session finds a cell of the page by what
it holds, the cell of the name by the test id of the name, never by the id of
its column, which matches nothing there.

### What the session of the fixtures opens

The workflow applies the fixtures of every state, each in a namespace of its
own, so that the sessions of the views read several states at once on the one
cluster and the one app; the session of the fixtures opens the states that
`TEST_FIXTURE_STATE` names.

The session of the fixtures changes nothing on the cluster: it checks that the
namespace of its state is there, connects the cluster, and opens the list of the
host for each kind of the set by its address, `/crd/<group>/<plural>`, in the
cluster frame. It selects the namespace of the state in the namespace filter of
the list, unless the filter already shows it: a new cluster shows only
`default`, and the app keeps the selection for every namespaced list of the
cluster. Without it the list shows nothing, and every check fails on its
timeout. It opens no other page of the host, whose requests can log errors of
their own: the Pods page asks for pod metrics, and kind has no metrics server.

### The end of a session

What a session does at its end, whatever it checks, is in AGENTS.md,
"Workflows".

**The finalizer of a Cluster before its namespace.** Where no controller runs,
as on the cluster of the definitions, a Cluster that has the finalizer
`cluster.cluster.x-k8s.io` never goes, and the deletion of its namespace hangs.
A session that deletes such a Cluster takes the finalizer away with `kubectl`
first, in its `afterAll` too, then deletes the namespace. No code of the
extension does (SPEC-0026, "In Freelens, on the definitions").

### The variables of the sessions

Five variables of the sessions are in AGENTS.md, "Workflows". Beside them,
`TEST_SCREENSHOTS_DIR` names a folder where the walk of the pass under its
command, the session of the overview, the session of the controllers, the
restricted session, the session of the events, that of the providers, that of
the ClusterResourceSets and the session of the two extensions together take the
screenshots of the check of the themes, the session of the tree taking none
since the walk takes its nine (SPEC-0007, P8), `TEST_THEME` and
`TEST_THEME_VARIANT` the theme and the variant that the profile of the run
names, which the sessions of the tree, of the overview, of the events, of the
providers and of the ClusterResourceSets check, and the variables of the planted
runs of a session plant them; a variable counts only when it holds a value.

### What each session needs

The session of the fixtures needs the cluster of the definitions with the
fixtures of its state, and the sessions of the Clusters and of the tree those of
every state, `pnpm e2e:cluster:up:definitions` and `pnpm e2e:fixtures:up all`,
and the kubeconfig of the scripts in "Kubeconfig Syncs" and in `KUBECONFIG`;
each skips with a warning when the namespace of the fixtures is not there.

The times of the fixtures move to the moment of their apply, which the API
server writes as the time of creation, and of deletion, of every object of the
fixtures, and the marks of step 1 of the sessions of the Clusters and of the
tree hold for 25 minutes after it, which the unit cases of their expectations
read as such (SPEC-0028, "Notes and deviations"): each fails at its start,
saying so, when the Clusters of the fixtures were created longer ago, and a
local run applies them again first, `pnpm e2e:fixtures:up all`.

The session of the Machines, `pnpm test:integration:machines`, needs the same,
holds for the same 25 minutes, and a local run applies the fixtures again before
it, as the long suite does; so do the sessions of the MachineDeployments and of
the MachineSets, `pnpm test:integration:machine-deployments`, of the
MachinePools, `pnpm test:integration:machine-pools`, of the control planes,
`pnpm test:integration:control-planes`, and of the ClusterClasses,
`pnpm test:integration:cluster-classes`, which the long suite runs after it on
the same apply, in this order.

- The session of the events, `pnpm test:integration:events`, needs the cluster
  of the definitions and no fixtures, and makes and deletes
  `freelens-capi-events`, through the scripts;
- that of the providers, `pnpm test:integration:providers`, needs the fixtures
  of every state, of any age, and makes and deletes `freelens-capi-providers`;
- that of the IP addresses and of the runtime extensions,
  `pnpm test:integration:ip-addresses`, needs the fixtures of every state and
  the set `ip-addresses` applied again less than seven minutes before,
  `pnpm e2e:fixtures:up ip-addresses`, and writes nothing;
- that of the ClusterResourceSets,
  `pnpm test:integration:cluster-resource-sets`, needs those of every state too,
  and makes and deletes `freelens-capi-add-on-states`.
- That of the health checks and of the drain rules,
  `pnpm test:integration:health-checks`, needs the fixtures of every state, of
  any age, and the cluster with no Cluster API for one of its cases, and writes
  nothing.
- The restricted session needs a folder outside every repository, readable by
  you alone, added once in "Kubeconfig Syncs" and named in
  `TEST_RESTRICTED_KUBECONFIG_FOLDER`, and skips with a warning without it; the
  profile keeps the namespaces of the filter of the cluster of the identity,
  which a run that was killed can leave on refused ones ("Safety").
- The sessions of the real tier need the real project, `pnpm e2e:cluster:up`,
  and its kubeconfig in "Kubeconfig Syncs", with `TEST_KIND_CLUSTER_NAME` set to
  `freelens-capi-management`; S6 uninstalls any installation of the Sveltos
  extension that the profile has, and leaves none.
- The session of the two extensions together needs what the session of the
  Clusters needs, and the network at its first run, for the package of the
  Kamaji extension, which the scripts keep in their cache; it uninstalls any
  installation of the Kamaji extension that the profile has, and leaves none.
- The steps of the way from a Machine to its Node (SPEC-0023) are in modules of
  their own, `node-visits*.ts`, which the sessions `actions` and `actions-real`
  call in one line each ("The steps of the way to a Node"). They write the
  annotations of the Node of the kind cluster and put them back; D2 needs the
  folder of `TEST_RESTRICTED_KUBECONFIG_FOLDER`, and R1 and R2 that of
  `TEST_WORKLOAD_KUBECONFIG_FOLDER`, which the profile syncs too. They count the
  GETs of a press in the main log, which has them only when Freelens dev runs
  with `LOG_LEVEL=debug`.

The sessions of the Clusters, of the tree, of the Machines, of the
MachineDeployments and of the MachineSets, of the MachinePools, of the control
planes, of the ClusterClasses, of the events, of the providers and of the
ClusterResourceSets and the restricted session fail at their start, saying so,
when the profile holds the Kamaji extension.

### What each session writes

- The session of the tree writes to `healthy` and undoes it, and makes and
  deletes the large Cluster in `freelens-capi-tree-large`, through the scripts;
- the session of the Machines deletes the worker Machine of `deleting` and
  applies that set again, through the scripts;
- the session of the control planes writes the status of the Machine of
  `control-plane-single` and puts it back, through the scripts; and
- the session of the Machines on the real project deletes a worker of
  `freelens-capi-md`, which its MachineDeployment replaces;
- that of the health checks on the real project makes and deletes a
  MachineDrainRule, and has a worker of `freelens-capi-md` remediated;
- that of the IP addresses on the real project makes and deletes a pool, two
  claims and two ExtensionConfigs, in a namespace of its own that holds no
  Cluster;
- the session of the MachineDeployments and of the MachineSets makes and deletes
  a MachineDeployment in a namespace of its own, and that of the
  MachineDeployments on the real project starts a rollout of the one of
  `freelens-capi-md` and waits for its end;
- the session of the MachinePools makes and deletes a MachinePool in a namespace
  of its own, and that of the MachinePools on the real project scales the pool
  of `freelens-capi-mp` to 2 replicas and back to 1.

### The command of each session

Each of these runs one session, or those of the real tier, alone.

```bash
pnpm test:real-project    # vitest, the tests of the real tier, on the real project (a step of the long suite)
pnpm test:integration:real-project # vitest, the sessions of the real tier, against Freelens dev on the real project (a step of the long suite)
pnpm test:integration:large # vitest, the session of the large management cluster, against Freelens dev (a step of the long suite)
pnpm test:integration:machines # vitest, the session of the Machines, against Freelens dev (on a pull request too)
pnpm test:integration:machine-deployments # vitest, the session of the MachineDeployments and of the MachineSets, against Freelens dev (a step of the long suite)
pnpm test:integration:machine-pools # vitest, the session of the MachinePools, against Freelens dev (a step of the long suite)
pnpm test:integration:control-planes # vitest, the session of the control planes, against Freelens dev (a step of the long suite)
pnpm test:integration:cluster-classes # vitest, the session of the ClusterClasses, against Freelens dev (a step of the long suite)
pnpm test:integration:events # vitest, the session of the events, against Freelens dev (a step of the long suite)
pnpm test:integration:actions # vitest, the session of the actions, which write, against Freelens dev (a step of the long suite)
pnpm test:integration:providers # vitest, the session of the providers, against Freelens dev (a step of the long suite)
pnpm test:integration:ip-addresses # vitest, the session of the IP addresses and of the runtime extensions, against Freelens dev (a step of the long suite)
pnpm test:integration:cluster-resource-sets # vitest, the session of the ClusterResourceSets, against Freelens dev (a step of the long suite)
pnpm test:integration:health-checks # vitest, the session of the health checks and of the drain rules, against Freelens dev (a step of the long suite)
```

## What each session checks

A session is a file of `integration/__tests__` whose name ends in `.tests.ts`:
it drives Freelens dev over a cluster. The sections above say what the session of
each kind rests on, the objects that it expects and the limit of its step, and
those of "Safety" what it writes; here is what each one checks.

### The sessions on the fixtures

- `extensions.tests.ts` uninstalls whatever installation of the extension the
  app has, installs this checkout in place from the Extensions page and opens
  its preferences page, without changing the preference: the extension's tab
  in the "Extensions" tab group shows the title and the checkbox label of its
  `appPreferences` entry. It needs no cluster.
- `fixtures.tests.ts` opens the kind cluster with the definitions of Cluster API
  and the fixtures of the states that `TEST_FIXTURE_STATE` names, separated by
  commas, `healthy` and `kamaji-healthy` in the workflow and in the long suite,
  `healthy` when it names none, and checks that the host imports the renderer of
  the extension in the frame of the cluster, which it shows by linking the
  stylesheet of the extension there before it activates it, with no error in
  either process, an error of the activation failing the teardown, and that the
  host lists every object of the fixtures of each state, by the cell of its
  name, in the list of the host for its kind, which it opens by its address with
  its namespace filter on the namespace of the state, each kind found through
  the kinds that the scripts read on the cluster of the definitions, the
  KamajiControlPlanes and the TenantControlPlanes among them (SPEC-0028, P6).
  The first check needs the extension to ship `dist/renderer.css`, and fails at
  once, saying so, when the build has none. It reads the fixtures with the
  modules of the scripts of the test environment, and changes nothing on the
  cluster. It keeps an in-place installation of this checkout that is enabled,
  and installs it otherwise. In the short scope alone it then opens each page
  whose own session that scope leaves out, with the namespaces of every state: a
  row of the list, the details that its name opens, titled with the kind and the
  name of that object, and no error in either process ("What a pull request
  runs").
- `clusters.tests.ts` opens the page of the Clusters of the extension on the
  same cluster, with the namespaces of every state selected, and checks the row
  of the Cluster of each state against what the status model gives its fixtures
  (SPEC-0003, "The fixtures of SPEC-0002 give these results"; SPEC-0004, "Notes
  and deviations"): the word and the tone of its health, the word, the state and
  the tone of each activity, the word stale, its counters, its version, its
  class and its status. It finds a row by a search of its name once the list
  shows only the rows that the search keeps: the search of the host filters 250
  ms after its input changes, and until then a hover or a click lands where the
  whole list has the row. It checks that a hover of a cell of each kind shows
  its tooltip with every line of it: each activity with its duration and its
  start, the health with stale and its cause, the note of the MachinePools of
  unknown health, and the whole message of the status; that a title of the head
  that its column does not hold is cut by its badge, with an ellipsis, and whole
  in its tooltip; and that the note of a cell stands at the middle of its line,
  as its marks do. On the Clusters of the Kamaji sets it checks the words of the
  note of their activity Unknown in the tooltip of its cell, their counters in
  replicas, the version that their control plane reports, with its field, and,
  in the details of three of them, the row Tenant as the text of an extension
  that is not enabled, since this session installs no Kamaji extension
  (SPEC-0028, P17), the counters headed Replicas, the row
  Versions with the label and the link to the details of the host of the
  KamajiControlPlane (SPEC-0028, P9 to P12). It checks that the list has no
  checkbox and no menu of the host, its rows an empty cell of the menu that
  lines them up with the header (SPEC-0001, A7), and that a click on a row opens
  the details of the extension, never those of the host, with the address of the
  Cluster in the parameter `details` of the page: a click on another row shows
  that Cluster, a click on the title of the page and Escape close them with the
  focus back on the name, and Tab and Enter open them from a name (SPEC-0004,
  P6, P13, P15). It checks that no remove button shows on its page while a
  Cluster is selected in the list of the host, before and after a click on its
  row (the half of S5 that concerns the page); that the details of the host of a
  Cluster show the panel of the extension after their metadata and before their
  custom resource section and their events, and that the annotation
  `cluster.x-k8s.io/paused`, which it sets with kubectl, reaches the panel and
  the metadata of the host with no reload, since both follow the Cluster (P16,
  P31);
  that the infrastructure cluster opens the details of the host of its object
  over those of the extension, which the close icon of the host shows again and
  one Escape closes with them, while the control plane, the parts of the
  workers, the class and the names of a message that name the MachineDeployment
  are each one button, never a link, of which the control plane opens the page
  of the tree of the Cluster at its node, as the address says, after which the
  session opens the details again, and the namespace is the badge of the host,
  which selects it alone in the filter (P18, P32; SPEC-0005, P3, P5); that the
  details of the states that have sections of their own show them, the row Tree
  among them; that a label which it sets with kubectl reaches the search of the
  list and the details of a Cluster whose namespace the page does not read, with
  no reload, also in a namespace that the filter adds; and that the Custom
  Resources tree of the host has no entry for the Clusters, the Machines, the
  MachineDeployments, the MachineSets, the MachinePools, the
  KubeadmControlPlanes, the ClusterClasses, the MachineHealthChecks, the
  MachineDrainRules, the ClusterResourceSets, the IPAddressClaims and the
  ExtensionConfigs, and neither of the groups `cluster.x-k8s.io` and
  `runtime.cluster.x-k8s.io`, whose kinds all have a page, while the entries of
  the KubeadmControlPlaneTemplates, of the
  ClusterResourceSetBindings and of the IPAddresses, which have no page, show
  that the group of each is there; that of the ExtensionConfigs, whose one kind
  they are, is gone with them. It records the requests of the renderer, and
  fails when one to the groups that the view reads is not a GET, or when an
  object of the fixtures has another version after the session than before, or
  than the one that the answer to the last write of the session gave it. It
  writes its labels and its annotation with a merge patch, whose answer is the
  object that the write made, since `kubectl label` and `kubectl annotate` print
  the object as it was before the write, and fails at once when the version that
  it records is the one before the write. With `TEST_PLANT_WRITE` set it patches
  a label from the frame of the cluster, and both checks fail. It fails too when
  the renderer asked for something of `kamaji.clastix.io`, a kind of its group
  or a definition of it by its name, or read a Secret, from the moment at which
  the frame first showed the page of the Clusters, before which the host may
  still show the page that it restored as the cluster opened (SPEC-0028, P16,
  "Safety"; `integration/__tests__/request-checks.ts`): with
  `TEST_PLANT_TENANT_READ` set it lists the TenantControlPlanes of the namespace
  of `kamaji-healthy` from the frame, and with `TEST_PLANT_SECRET_READ` the
  Secrets of that namespace, the runs that show those two checks failing. The
  step of the annotation removes it at its end, also when a check failed; the
  end of the session removes its labels, and the annotation when that removal
  failed, disconnects the cluster and closes the connection whatever failed
  before, and then throws one error that lists every check that failed, so that
  a planted write shows both.
- `clusters-restricted.tests.ts` opens the same page as a second identity, a
  ServiceAccount in a namespace of its own on the cluster of the definitions,
  which it makes through the scripts of the test environment, with
  `openDefinitions`, with a token from a TokenRequest in a kubeconfig file of
  the folder that `TEST_RESTRICTED_KUBECONFIG_FOLDER` names, which the profile
  syncs (SPEC-0004, P23; "Safety"). Each step of a
  case grants the identity what it allows, through ClusterRoles that read alone
  and their bindings, and waits until the cluster answers so, in one batch of
  SubjectAccessReviews: the Clusters refused in the namespace of `paused`,
  Partial, with the mark of the host for the failure of its load, over the whole
  cluster and in both namespaces Restricted, with "not counted" next to that
  mark; the Machines refused, the Clusters listed with activities that read
  Unknown, never Idle, and the read that failed in their details; every kind of
  the page over the whole cluster with no watch of every resource of the core
  group, the notice of a list that the host reads once and does not follow, and
  with one namespace none, and a label that it sets with a merge patch found by
  a search that showed no row before, then the namespaces of every state chosen
  one by one, with no watch of the frame that waits, the kinds within the budget
  of the page watched in each of them and the notice that names the others, and
  the last 20 of them, with no such notice (SPEC-0004, P19, "Notes and
  deviations"); the form that creates a Cluster, for who reads and may not create
  (SPEC-0024, "What a restricted identity sees"): a line for the ClusterClasses
  and one for the ClusterResourceSets that it could not read, the words of the
  permission, no dry run, and the object, which can still be copied; and S2 last,
  with the definitions refused:
  the infrastructure cluster a link when the identity may get its definition by
  its name, and text with its reason and the permission when it may not, and the
  control plane of the Cluster of `kamaji-healthy`, a KamajiControlPlane, a link
  at the version of the contract label of its definition, which the identity may
  get by its name, with its row Tenant as the text of an extension that is not
  enabled, the case of SPEC-0028, P17 that this identity is shown: the session
  installs no Kamaji extension, so the identity needs no grant on the
  TenantControlPlanes (SPEC-0028, "Tests"). A step that refuses a kind in a
  namespace that the frame read before, and S2, whose definitions the host lists
  as the frame starts, load the frame again, so that no API of the host keeps a
  version from which a watch would start and be refused, and then open the page,
  since a frame that starts may show the start page of the host. Each notice is
  checked against the message that the cluster gives the identity for the same
  request, read with an impersonation. A refusal that a case expects is left out
  of the errors when it arrives, a 403 of an address to which the renderer sent
  GETs alone, never a watch but that of the events by its field selector, by its
  address, the frame of that cluster that sent
  it and the page that this frame shows, any page for the list of the
  definitions that the frame sends as it starts (`expectRefusals` of the session
  of the app, `isExpectedRefusal` of `expected-refusals.ts`); any other refusal,
  and any other error, fails the session, and each case checks that the refusals
  that it expects arrived (`refusalsLeftOut`). It waits in its hooks with
  `vi.waitFor`, since Vitest refuses `expect.poll` outside a test. Its end, also
  when a case failed, disconnects that cluster, deletes the file, every object
  that it made and the namespace, and checks that they are gone. The token is
  never logged. The cases of the tree of a Cluster (SPEC-0005, "With a
  restricted identity") open the page of the tree of the Cluster of `healthy`,
  each in a frame loaded again: the Clusters refused in its namespace,
  Restricted in the place of the tree; the KubeadmConfigs, the Machines and the
  ClusterResourceSetBindings refused there, Partial, with the notice of each
  kind and the tree that `tree-expectations.ts` writes for it, every node
  expanded; in the frame of the KubeadmConfigs refused, case 56, the details of
  the node of one of them, which have why it was not read and neither Bootstrap
  data nor Kubeadm configuration, and those of the KubeadmConfigTemplate, which
  have the second, or, with `TEST_PLANT_BOOTSTRAP_GRANTED`, both read, so that
  it fails (SPEC-0014); and, after S2, in its frame, the definition of the
  DevMachines
  refused, their nodes not read and the node of their kind, then given, their
  rows. The refusals of these cases are left out on the page of the tree alone.
  The read of the providers, which every view makes over the whole cluster and,
  after a refusal there, in the namespaces of the filter (SPEC-0006, P3), is
  granted to the identity apart from the kinds of the page, and by default
  nowhere but the Deployments of `default`: the session leaves its refusals out
  for its whole length, from the frame of the identity, on any page, by the
  address of each list and, for the Deployments, by the selector of the label
  of a provider (`refusedProviderReads` of `restricted-access.ts`); the
  `Provider` objects of `clusterctl`, which the read reads while the overview or
  the page of the providers holds it, are among its kinds. Cases 12, 13
  and 15 (SPEC-0006, "With a restricted identity") make the Deployments of the
  session of the controllers and remove them at their end: the read refused,
  with every view whole, no mark, no notice over the list or the tree, and the
  line of the refusal, once, with the message that the cluster wrote for the
  Deployments and the permission, `list` and `watch` on `deployments` of `apps`
  and on the kinds of `operator.cluster.x-k8s.io`, in the details, in the panel
  and in the details of the node of the Cluster and of a Machine; the read
  granted over the whole cluster and not followed, its mark kept with the time
  of the read in the tooltip of the row, in the details, in the panel, on the
  node of the Cluster in the tree, under the notice for the controllers over the
  page and over the tree, and in the details of that node, until a view reads it
  anew; and the read granted in the namespaces of `healthy` and of the
  Deployments alone, read with the filter after the refusal over the whole
  cluster, its mark on the page, in the details, in the panel and in the tree,
  followed, with the line that says the refusal over the whole cluster as the
  cluster wrote it, the two namespaces read and the permission that covers the
  rest, and, with every namespace selected, which the host reads over the whole
  cluster, no mark and the refusal in the details, the row read once the details
  no longer say the namespace that the read reached before. Every access grants
  the events too, where it grants the kinds of the page, in `default` and in the
  namespaces of the fixtures or over the whole cluster (`EVENTS`, among the
  `READ_KINDS` of `restricted-access.ts`), since the details of an object read
  them in its namespace (SPEC-0017, P2). The details of the host that cases 12,
  13 and 15 open list the events of each namespace of the filter: the namespace
  of the Deployments, which the filter of case 15 selects, is the one whose
  events the identity may not list, and that case waits for the refusal of that
  list before the frame leaves the page (`refusalsNotSeen` of
  `expected-refusals.ts`), since one that came later would count as an error.
  Cases 12 and 13 open the overview too: its part of the providers says the
  refusal of each read, the message of the answer and the permission, with Not
  known in its column Controller and no notice over its parts; and the read
  made once and not followed, with its time, Not available in the row
  `cluster-api`, and the notice for the controllers over its parts. Cases 1 and
  2 open the overview as well: the notice of Partial over its parts, the panel
  of the Clusters Not counted, since the page holds a kind back in both
  namespaces of a load that failed in one, and the objects of `paused` counted
  nowhere, then, refused in both namespaces, the list that says in the place of
  its rows that the user may not list the Clusters and every part but the
  providers saying that they could not be read; the panel of the Machines "Not
  counted" in both steps. Case 10 grants the read of the providers over the
  whole cluster but the `Provider` objects of `clusterctl` (`but` of the grant),
  whose refusal the part of the providers alone says, the row
  `infrastructure-docker` from its definitions; case 11, in the frame of case 3,
  which may not list the definitions, grants the read whole, and the part holds
  the row of the inventory alone, its kinds and contracts N/A with the
  permission; case 14, the last, grants no list of the namespaces
  (`namespaces: false` of the access), writes a second kubeconfig file of the
  identity, whose context names the namespace of `healthy`, a cluster of its own
  in the catalog, opens it, and the part of the providers and the details say
  that the read covered that namespace alone, every controller Not known; it
  removes the file at its end. Its second part adds that namespace to the
  accessible namespaces of the first cluster, in its settings in the root
  window, opens it and checks the same, and empties the list at its end, also
  when a check failed; the session empties it at its start too, failing there
  when it cannot, and again at its end (SPEC-0006, "Notes and deviations").
  Cases 16 to 19 (SPEC-0008, "Tests", the restricted identity) open the page of
  the Machines, with the readers of `machines-page.ts`; each leaves out the
  refusals of the reads of that page on that page alone, and ends with the page
  in `default`, which holds no Machine, so that no load of a refused namespace
  runs on into the next case. Cases 16 and 17 run before case 10, each in a
  frame loaded again: the Machines refused in the namespace of `healthy`,
  Partial, once, over the Machines of `paused`, and Restricted in the place of
  the rows with `healthy` alone, "not counted" in the header, each with the
  message that the cluster gives the identity and the permission, `get`, `list`
  and `watch` on `machines` of `cluster.x-k8s.io`; then the MachineSets, the
  MachineDeployments, the MachinePools, the KubeadmControlPlanes and the
  MachineHealthChecks refused there, the notice of each kind over the list,
  every row with its Cluster a link, its Role and the Condition that
  `machine-expectations.ts` gives it, since the model of a Machine takes no
  owner (SPEC-0008, "Notes and deviations"; the unit cases of
  `test/restricted-access.test.ts` on the model with those kinds not read), the
  same rows under the filter of P2 by the Cluster of `healthy`, with its chip
  and the notice of the MachineSets still over the list, and the section Place
  of the
  details of a worker and of the control plane Machine saying the owner not
  read, and then the Clusters refused too, in a frame loaded again, the Cluster
  column text, and the details saying the Cluster not read, in the section
  Place and in the notes of their Status section. Case 18 runs between cases 9
  and 11, in the frame that may not list the definitions, loaded again, with the
  definition of the DevMachines and the KubeadmConfigs of `healthy` refused: the
  infrastructure machine of the control plane Machine as text with why and the
  permission, then a link once the identity may get that definition by its
  name, its KubeadmConfig a button to its node in the tree throughout, which
  needs no definition and no grant, and no request of the frame for the
  KubeadmConfigs in the windows in which it shows the page of the Machines
  (`kubeadmConfigRequests` and `requestsWithin` of `request-checks.ts`). Case
  19 runs after case 15, with the Deployments of the session of the controllers
  standing, which it makes and removes at its end: the read of the providers
  refused, the rows with their Condition and no mark Controller not available,
  no notice over the list, and the details of a Machine with the line of the
  refusal, once, and the note that the availability of the controller of
  `cluster-api` is not known, then the same line and the same note in the panel
  of that Machine in the details of the host, opened by their address over the
  page and closed by their close icon, with no list of the events refused, as in
  case 12. With `TEST_PLANT_MACHINES_GRANTED` each of the
  four takes its access with nothing refused (`grantedWhole` of
  `restricted-access.ts`), so that its first check fails with its words, and
  with `TEST_PLANT_KUBEADM_CONFIG_READ` case 18 lists the KubeadmConfigs of
  `healthy` from the frame while it shows the page of the Machines, which its
  check of the requests sees; with `TEST_PLANT_MACHINES_WALK` case 17 opens the
  page with no filter and case 19 the details of the host of a Cluster, so that
  the check of the chip and that of the panel fail with their words; under
  `TEST_SCREENSHOTS_DIR` the four take seven screenshots.
  Cases 20 to 24 (SPEC-0010, "Tests", the restricted identity) open the page of
  the MachinePools, with the readers of `machine-pools-page.ts` and the pools of
  `machine-pools` and of `machine-pool-without-machines`, each ending with the
  page in `default`; cases 20 to 23 leave out the refusals of the reads of that
  page on that page alone, and case 23 that of the list of the definitions on
  any page. Cases 20 to 22 run after case 17, before case 10, each in a frame
  loaded again: the MachinePools refused in the namespace of `machine-pools`,
  Partial, once, over the other pool, and Restricted in the place of the rows
  with that namespace alone; the Machines refused, each pool Unknown with the
  note that they were not read, its counters still in the word that its
  infrastructure pool gives them, and the section Machines "Not read." with the
  message and the permission; the Clusters refused, the Cluster column text, the
  row Desired "Not read." and the KubeadmConfig text with why. Case 23 runs
  after case 18, before case 11, in the frame that may not list the definitions,
  with the definition of the DevMachinePools refused: the infrastructure pool as
  text with why and the permission, the counters of both pools in replicas with
  the refusal in their tooltip, and, on the pool with no Machine, "None found.
  Whether its provider keeps Machines is not known.". Case 24 runs after case
  19, with the Deployments of the session of the controllers standing: the read
  of the providers refused, no mark in the rows and no notice over the list, and
  the details of a pool with the line of the refusal, once, and the note that
  the availability of the controller of `cluster-api` is not known. With
  `TEST_PLANT_MACHINE_POOLS_GRANTED` each of the five takes its access with
  nothing refused, so that its first check of what a refusal shows fails with
  its words.
  Cases 25 to 29 (SPEC-0012, "Tests", the restricted identity) open the page of
  the ClusterClasses, with the readers of `cluster-classes-page.ts` and the
  class of `healthy`. Cases 25 to 27, which refuse no definition, run after case
  22, before case 10: the ClusterClasses refused in the namespace of `healthy`,
  once, with the permission, Partial and then Restricted; the Clusters refused,
  the cell Clusters Not counted with the message of the answer, never 0, in the
  class of `paused` too, which the same load read, until the filter selects its
  namespace alone (SPEC-0004, P25); and the DevClusterTemplates refused, the
  reference to the template as text with why.
  Case 28 runs after case 23, before case 11, in the frame that may not list the
  definitions, with the DevClusterTemplates granted: the reference is a link,
  which opens the details of the host at the version that the class names, and
  the frame sends no request for a definition by its name while it shows the
  page (SPEC-0012, P13). Case 29 runs after case 24, with the Deployments of the
  session of the controllers standing: the read of the providers refused, no
  mark in the rows and no notice over the list, and the details of the class
  with the line of the refusal and the note that the availability of the
  controller of `cluster-api` is not known. Case 14 also
  opens the details of the class of `healthy`, whose section Clusters names the
  namespace that the page read and never says every namespace (SPEC-0012, P4).
  With `TEST_PLANT_CLUSTER_CLASSES_GRANTED` cases 25 to 27 and 29 take their
  access with nothing refused, and case 28, which checks what is given, one that
  refuses the DevClusterTemplates, so that the first check of each fails with
  its words. Case 30 (SPEC-0017, "Tests", "In Freelens, on the definitions", 4)
  runs after case 27, before case 10, with `healthy` alone in the filter: in a
  frame loaded again, with `list` and `watch` on the events refused there
  (`EVENTS_ACCESSES` of `restricted-access.ts`), the section Events of the
  details of a worker and the notice of the tree with the message of the cluster
  and the permission, the other sections of the worker, its health and its
  activity as with the full identity, every object of the tree "Not read", its
  outline, health and activity as with the full identity, and no watch of the
  events sent; then with `list` alone given, by a role of its own for that
  namespace, both views saying that the events were read once and are not
  followed, one watch sent by each and refused, and no second within the time in
  which the host would ask again. It is the one case that expects the refusal of
  a watch, by its field selector. With `TEST_PLANT_EVENTS_GRANTED` it takes its
  accesses with nothing refused, so that its first check fails with its words,
  and under `TEST_SCREENSHOTS_DIR` it takes two screenshots. Cases 31 to 33
  (SPEC-0014, "In Freelens", 3, for the list) run after case 30, before case 10,
  and open the page of the ClusterResourceSets, with the readers of
  `cluster-resource-sets-page.ts` and the sets of `healthy` and of `paused`,
  each case without the chip and under that of the Cluster of `healthy`: the
  ClusterResourceSetBindings refused in the namespace of `healthy`, then the
  Clusters, both rows staying with their Clusters N/A and the permission, that
  of `paused` too, which the same load read, until the filter selects its
  namespace alone (SPEC-0004, P25), and the chip keeping the set of `healthy`
  under the sentence of SPEC-0014, P3; and the ClusterResourceSets refused,
  Partial, then Restricted, said once with the permission. With
  `TEST_PLANT_CLUSTER_RESOURCE_SETS_GRANTED` the three take their access with
  nothing refused, so that the first notice of each never comes. Cases 48 to 50
  run after case 42, before case 10, and read the details of the set of
  `healthy` on the same page: with the bindings refused in its namespace, each
  Cluster "not read" with the permission and the button of the section Add-ons
  of its Cluster with no number; with the Clusters refused there, each "Not
  known"; and with the filter on the namespace of `paused` alone, whole, read in
  the namespace of the set and never over the whole cluster (SPEC-0014, P4). The
  variable of the three before makes the first two fail, and
  `TEST_PLANT_CLUSTER_RESOURCE_SETS_IN_FILTER`, which leaves the namespace in
  the filter, the last.
  Cases 34 to 38 (SPEC-0009, "Tests", the restricted identity) open the pages of
  the MachineDeployments and of the MachineSets, with the readers of
  `machine-deployments-page.ts` and the objects of `healthy` and of `paused`.
  Cases 34 to 36 run after case 33, before case 10, each in a frame loaded
  again: the MachineDeployments refused in the namespace of `healthy`, Partial,
  once, with the permission, then Restricted and not counted, and, on the page
  of the MachineSets, their owner as text with why and their revision with no
  word; the MachineSets and the Machines refused, the counters kept, the
  activity Unknown, never Idle, that of `paused` too, beside its Paused, and the
  sections Rollout and Machines "Not read." with the message and the permission;
  and the Clusters refused, the Cluster column text on both pages, the row
  Desired "Not read.", the button Restart rollout off, since who sets the date is
  not known (SPEC-0020, P4), and the KubeadmConfigTemplate text with why. Case 65,
  between cases 35 and 36, has nothing refused, and presses Restart rollout, then
  Pause rollouts, on the MachineDeployment of `without-topology`, which that
  identity may not patch (SPEC-0020 and SPEC-0019, D5 of each). Case 37
  runs after case 43, before case 11, in the frame that may not list the definitions,
  with that of the DevMachineTemplates refused: the infrastructure machine
  template is text with why, the KubeadmConfigTemplate stays a button to its
  node in the tree (SPEC-0009, P12), and the frame sends no request for the
  KubeadmConfigTemplates. Case 38 runs after case 29, before case 14, with every
  kind of the two pages granted over the whole cluster, no watch of every
  resource of the core group, and the read of the providers refused, with the
  Deployments of the session of the controllers, which it makes and removes:
  with `healthy` alone no mark in the rows and the line of the refusal in the
  details and in the panel of the host, and, with every namespace selected, the
  notice over each page that its list was read once, at its time, and is not
  followed (SPEC-0004, P34). With `TEST_PLANT_MACHINE_DEPLOYMENTS_GRANTED` each
  of the five takes its access with nothing refused, so that its first check of
  what a refusal shows fails with its words. Under their refusals cases 35 and
  36 open a page of each kind with the filter by a Cluster too, and case 17 that
  of the Machines with the filter by owner; with
  `TEST_PLANT_MACHINE_DEPLOYMENTS_WALK` those pages open with no filter and case
  38 the details of the host of a Cluster, so that the check of each chip and
  that of the panel fail with their words.
  Cases 51 to 55 (SPEC-0013, "Tests", the restricted identity) run after case
  50, before case 10, and open the pages of the health checks and of the drain
  rules, with the readers of `health-checks-page.ts`: the MachineHealthChecks,
  the Machines and the Clusters refused in the namespace of `healthy`, then the
  MachineDrainRules, and the Machines and after them the Clusters, refused in
  that of `health-check-states`, each with what the list and the details say
  and the permission, the cell Machines of a rule still a button with no number.
  With `TEST_PLANT_HEALTH_CHECKS_GRANTED` each takes its accesses with nothing
  refused, so that its first check fails.
  Cases 39 to 43
  (SPEC-0011, "Tests", the restricted identity) open the page of the control
  planes, with the readers of `control-planes-page.ts`. Cases 39 to 42, which
  refuse no definition, run after case 36, before case 10, with the control
  planes of `healthy` and of `paused`: in the namespace of `healthy`, the
  Clusters refused, said once with the permission, the KubeadmControlPlane
  staying with its Cluster as text and why (P2), that of `paused` too until the
  filter selects its namespace alone (SPEC-0004, P25); the KubeadmControlPlanes
  refused, said once over the row of `paused`, and in the place of the rows with
  `healthy` alone; the Machines refused, the activities of the row Unknown,
  never Idle, and the Members, the rows Not up to date and Pending and the
  Certificates of the details "Not read." with the message and the permission;
  and the `get` of the KubeadmControlPlaneTemplate refused, whose button in the
  row Made from still opens details that say the refusal, the permission `get`
  and nothing else. Case 43 runs after case 28, before case 37, in the frame
  that may not list the definitions, with the control plane of `kamaji-healthy`:
  the definition of the KamajiControlPlanes refused, no row, said with the
  permission to `get` it in the place of the rows and in the details, then given,
  with the row; it leaves the access that case 11 finds.
  With `TEST_PLANT_CONTROL_PLANES_GRANTED` each of the five takes its access
  with nothing refused, so that its first check of what a refusal shows fails
  with its words.
  Cases 44 to 46
  (SPEC-0016, "In Freelens") read the page of the providers, with the readers of
  `providers-page.ts`, and load no frame of their own: 44, right after case 1,
  with the Clusters refused in both namespaces and then in one, their cells N/A
  and the notice over the table; 45, right after case 2, with the Machines
  refused, which leaves N/A the Clusters of the bootstrap providers alone; and
  46, right after case 10, with the whole read of the providers refused, Not
  known in each cell that rests on it. The page is a step of the cases 10, 11
  and 14 too, and no row reads Not recorded where a source was not read whole
  (P11). Each leaves the page and the filter as it found them, and leaves out
  the refusals of the Clusters and of the Machines alone (`PROVIDERS_PAGE_KINDS`
  of `restricted-access.ts`). With `TEST_PLANT_PROVIDERS_GRANTED` the three take
  their access with nothing refused, so that their first check fails.
  Cases 58 to 62 (SPEC-0015, "Tests") run after case 55, before case 10, and
  open the pages of the IP addresses and of the runtime extensions, with the
  readers of `ip-addresses-page.ts` and of `runtime-extensions-page.ts`: 58 the
  IPAddressClaims refused in the namespace of `ip-addresses`, Partial with the
  claim of `no-status`, then Restricted; 59 the IPAddresses, the Address N/A
  "Not read." and no notice of the addresses with no claim; 60 the pools and the
  Machines, text with why; 61 the ExtensionConfigs, whose refusal stands in the
  place of the rows and in the details that a ClusterClass opens; and 62 the
  ExtensionConfigs granted and the ClusterClasses refused in one namespace,
  which "Used by" says. The ExtensionConfigs have no namespace, so an access of
  some namespaces reads them only when it says so (`extensionConfigs` of
  `restricted-access.ts`), by a role over the whole cluster. With
  `TEST_PLANT_IP_ADDRESSES_GRANTED` the first three, and with
  `TEST_PLANT_RUNTIME_EXTENSIONS_GRANTED` the last two, take their access with
  nothing refused, so that their first check fails.
- `controllers.tests.ts` is the session of the controllers (SPEC-0006, P21), on
  the cluster of the definitions with the namespaces of `healthy` and of
  `no-status` selected. It makes through the scripts, with `applyObjects`, in
  `freelens-capi-controllers`, the three Deployments of
  `controllers-deployments.ts`, one of `cluster-api` whose Pod no node takes,
  one of `bootstrap-kubeadm` scaled to none and one with no label of a provider,
  and fails before it reads a view when the status that the cluster wrote on
  them is not the one of SPEC-0006, H20. It checks the part of the providers of
  the overview, the rows of the five providers of the cluster of the
  definitions, `cluster-api` Not available with the time and the reason that the
  cluster wrote, `bootstrap-kubeadm` Not available with no time and the reason
  that no replica runs, each naming its Deployment in its tooltip, and the
  others Not known, with why; the mark Controller not available of the Cluster
  of `healthy`, `cluster-api` and the reason that the cluster wrote, in its row
  of the page of the Clusters and of the list of the overview, in its details
  over each page, in the panel in the details of the host, on its node and those
  of its Machines in the tree, and in the details of the node of the Cluster,
  the words, the provider and the time alike in each, which it compares, and
  that of a KubeadmConfig, with the reason that no replica runs; one list and
  one watch of the Deployments, each with the selector, from the overview
  through the page and its details to the tree, so that the Deployment with no
  label never reaches the frame: it is in no row of the part of the providers,
  and the label of a provider that nothing else names, which the session gives
  it through the scripts, brings a row of that provider, which leaves with the
  label; and the tree opening with every stale node shown, expanded where it
  holds rows; the mark that stays in the row, the details and the node, its
  reason now that no replica runs, and the row `cluster-api` of the part of the
  providers with that reason, as the Deployment of `cluster-api` is scaled to
  none, and that leaves them as it is deleted, the row then Not known, with no
  list of the Deployments after the first mark of the step; and that every
  request of the frame to the groups that the views read, those of the overview
  among them, is a GET, and every request for Deployments carries the selector,
  beside the writes of the session, made through the scripts, which it records
  with their times and prints. Its end, also when a step failed, deletes the
  namespace and checks that it is gone.
- `cluster-tree.tests.ts` is the session of the tree of a Cluster (SPEC-0005,
  "Tests", "In Freelens, on the definitions and the fixtures"), at 1280 by 900
  CSS pixels: the tree of the Cluster of every state, opened by its address,
  every node expanded, against the expected trees of `tree-expectations.ts` and
  the marks of SPEC-0003, the replicas and the version of the node of the
  KamajiControlPlane of `kamaji-healthy` among them, and the row Tenant of its
  details as the text of an extension that is not enabled (SPEC-0028, P10, P11,
  P17), with the parts of each cell of marks, its marks, its notes and its
  spinners, at least 2 px apart, read from the boxes of their elements, and,
  1024 px wide,
  the rows of `rolling-out` on one line, read from the lines that the browser
  gives each text of their cells and not from the scroll height of a cell, which
  a mark of state exceeds on one line, with their names whole or cut with an
  ellipsis and whole in their tooltip, a version alone in its cell whole, and no
  column Events, whose head and cells are not drawn there (SPEC-0017, "Notes and
  deviations"); the expansion at first and the counts of
  `healthy`, `rolling-out` and `deleting`, with the first rows drawn, which an
  observer of the DOM records in the frame, once the answers to the lists of the
  page have arrived, read from the resource timing of the frame; the ways in
  from the details of a Cluster and from the panel in the details of the host,
  and one Back, with the address of the frame before the click, after it and
  after the Back logged; the details of a node over the page, those of the
  KubeadmControlPlane with the sections of its page in the place of the facts,
  and the buttons of its infrastructure template and of a member in its
  Certificates, each selecting its node (SPEC-0011, P5, P12); Escape and their
  icon with the focus on the tree, and the details of the host of a DevMachine
  over them; the states that are not the happy one; Tab and the keys of P18 on
  `healthy`, each move whole in view at the first frame that names its row, the
  roles in the DOM and in the tree of accessibility of Chromium, read through
  CDP (`Accessibility.getFullAXTree`, never the snapshot of Playwright); the
  tree live, an annotation, a Machine created above the rows in view, collapsed
  as a node that a watch adds, then expanded, and deleted with its rows above
  the view and the list short of its end, the rows in view keeping their place,
  a status that changes the counts, and a refresh that keeps every row drawn;
  the search; the check of "Safety"; and a large Cluster of 300 Machines that it
  makes and deletes ("The large Cluster of the
  session of the tree"), where the element of the tree keeps the focus while the
  wheel unmounts rows, and whose tree it opens without events and with 501
  Warning events about its workers, for the count below the MachineSet, the two
  pages of their list and the first rows drawn before it ends, with the times,
  which it logs and does not judge (SPEC-0017, P8). It writes through the
  scripts alone, with `openDefinitions`, records the version that the answer to
  each write gives, and undoes each write at the end of its part, also when a
  check failed. Its planted runs are TEST_PLANT_WRITE, a write of the frame,
  which fails the check of "Safety"; TEST_PLANT_COMPENSATION, an own `scrollTop`
  of the list that drops what the page sets; TEST_PLANT_FOCUS, a press of the
  mouse that focuses a name and a click that gives the element no focus; and
  TEST_PLANT_KEYS, keys whose default is not prevented, which it records.
  TEST_PLANT_LARGE_WARNINGS writes a warning about each of 299 workers alone,
  and the count of the MachineSet fails. Two more plant the page
  itself on the branch of the screenshots. Its check of "Safety" fails too when
  the renderer asked for something of `kamaji.clastix.io` or read a Secret, from
  the moment at which the frame first showed a tree, as that of the session of
  the Clusters does, with the same two planted runs, `TEST_PLANT_TENANT_READ`
  and `TEST_PLANT_SECRET_READ` (SPEC-0028, P16, "Safety").
- `overview.tests.ts` is the session of the overview (SPEC-0006, "Tests", "In
  Freelens, on the definitions and the fixtures"), at 1280 by 900 CSS pixels,
  on the cluster of the definitions with the namespaces of every state
  selected, against `overview-expectations.ts`, whose expectations of each
  state it adds up: the entries under the root entry and under each of its
  groups, the overview active, the tabs of the host over the page, its title and
  the namespace filter of the host, whose choice the requests of the frame show,
  with no watch that waits with no answer and one watch over the whole cluster
  for each kind of the list, which it checks again before the write below
  (SPEC-0004, P19, "Notes and deviations"), and no row of its list drawn while
  the counts of its filter wait, which an observer of the DOM records; the
  numbers as charts, each badge
  of a legend in the value of the token of its group, and as cards, picked in
  the preferences of the root frame by the tile `overview-style-cards` with no
  load of the frame, Charts again at its end, and 1024 px wide in fewer
  columns, no part scrolling inside; the Clusters that need a look with their
  cell Where and its tooltip, every cell one line, the parts of the cells of
  marks apart, sorted by Condition, the list drawing twenty rows in a height of
  its own, whether the list of the host follows the height of its column,
  which it records; the buttons of the filter with their counts, each press an
  entry of the history; the doors of the parts, each moving the focus to the
  button of the filter, by the mouse and by the keyboard, and whether the header
  of the list could come into view, which it records; the button "Open the list"
  under each panel, with what each says that it opens, and that of the Machines
  pressed; what is changing, the details at 480 px with Escape and the focus
  back, and the tree at the node of a part; the providers, the inventory of
  `no-status` read whatever the filter selects; a status of a worker of
  `healthy` that it writes through the status subresource and undoes, which the
  numbers, the list and "Why" follow with no load of the frame; the details over
  it, opening the tree and never the
  details of the host for an object of Cluster API; its check of "Safety", every
  request of the frame to the groups that it reads a GET and every object of the
  fixtures at its version or at that of a write of the session; and last the
  cluster with no Cluster API, `kind-freelens-capi-bare` in the catalog, where
  the overview and the page of the Clusters say that Cluster API is not
  installed and the frame asks nothing of Cluster API, of the operator or of the
  Deployments of the providers. TEST_PLANT_WRITE patches a label from the frame,
  which the check of "Safety" sees; with TEST_SCREENSHOTS_DIR it takes the
  screenshots of the check of the themes, and with TEST_THEME and
  TEST_THEME_VARIANT it checks the theme of the profile. Its expectations hold
  until the deletions of `deleting` and `kamaji-deleting` pass their 15
  minutes, so it fails at its start when the fixtures were applied more than 10
  minutes before it, and `vitest.integration.config.ts` runs it first, by a
  sequencer of its own.
- `overview-large.tests.ts` is the session of the large management cluster
  (SPEC-0006, P17), which `pnpm test:integration` leaves out and
  `pnpm test:integration:large` runs, through
  `vitest.integration-large.config.ts`, in the last step of the long suite: it
  makes through the scripts, in `freelens-capi-overview-large`, 200 Clusters and
  2,200 Machines of `large-management-cluster.ts`, records the time, the CPU and
  the long tasks of the overview, of the page of the Clusters and of that of the
  Machines on them through CDP, the last also with the filter by one Cluster,
  checks the numbers, a list of 200 that draws far fewer rows, every row of the
  list of the Machines, and a status written on one worker that the numbers, the
  list and "Why" follow, and deletes the namespace at its end, also when a step
  failed, and checks that it is gone.
- `machines.tests.ts` is the session of the Machines (SPEC-0008, "Tests", "In
  Freelens, on the definitions and the fixtures"), at 1280 by 900 CSS pixels,
  which `pnpm test:integration` leaves out and `pnpm test:integration:machines`
  runs, through `vitest.integration-machines.config.ts`, in a step of its own of
  the workflow and of the long suite. Its rows hold for 25 minutes after the
  apply, as those of the sessions of the Clusters and of the tree: it fails at
  its start, saying so, when the fixtures are older, and when the profile holds
  the Kamaji extension. On the page of the Machines, with the namespaces of
  every state selected, it checks the titles of the ten columns, the rows in the
  default order of the list, `DEFAULT_ORDER` of `machine-expectations.ts`, the
  rows of the sets that `EXPECTED_MACHINES` writes by hand against it, the Role,
  the Node with its mark Gone, the Version with its mark, the word of the
  Condition and the activities, each Progressing in a tone that its word allows,
  or Blocked in the tone of a warning where the expectation names it so, with
  the Status that `EXPECTED_STATUSES` writes for it, a table of its own, by
  state and name, each with its Cluster a link; every row of every set that
  holds Machines, 103 of 37, its Node, its Version, the word of its Condition,
  its activities and its Status, against what the model and the cells give its
  Machine on the objects that the session reads back through the scripts, in one
  `kubectl get` of the kinds of the rows, at either of the two moments around
  the read of the rows (`modelRows`, `modelRowProblems` and `ROW_KINDS` of
  `machines-checks.ts`); and the Cluster and the Role of every row against the
  fields read back, with no code of the views (`rowProblems` and `orderProblems`
  of `machines-checks.ts`); and the tooltips of a Machine with no Node, of the
  Node gone, of the two versions with Updating, and of the Condition of a
  deleting Machine with its stage. It opens by their address the details of a
  Machine of `healthy`, of `machine-without-node`, of `provisioning` and of
  `deleting`, each section there or left out as the file of the Machine says by
  the rules of "The details", never as the code under test says, with the stages
  of the worker of `deleting`, and those of the five Machines of
  `machine-states` (P9): the mark of the versions, the version wanted and the
  one reported, the mark Gone in the Node section, the certificates in the tone,
  with the words and the threshold of the expectations, the stages of the
  draining Machine and the two lines of its Pods. It follows the filter of P2
  from the link of the Machines of the workers in the details of the Cluster of
  `machine-states`, which says `machines:<namespace>/<name>`, to the chip with
  its label, one Back by the address of the frame, and the chip removed by the
  mouse, by Enter and by Space, each removal an entry of the history that one
  Back takes back, the focus on the search of the layout after a removal by a
  key; the Infrastructure link to the details of the host of the DevMachine over
  those of the Machine, and the Bootstrap button, which says `node:` and opens
  the page of the tree of the Cluster at the node of the KubeadmConfig, never
  the details of the host, then one Back by the address of the frame, whether
  the drawer shows again logged, not asserted; the panel in the details of the
  host, opened by their address over the list of the host with `default` alone
  selected, after their metadata and before their custom resource section, its
  sections those of the details of the page, the section Place among them; the
  same Machine as a node of the tree, the shared sections equal but Place, the
  targets of the controls and the durations left aside
  (`sharedSectionDifferences`), its bootstrap object and its infrastructure
  machine each one button to a node; and the keys: the name a button, Enter,
  Escape with the focus back on the name, More with its state by Enter and by
  Space, and the copy of the provider ID, which says "copied" or, where the
  frame refuses the clipboard, selects the text. It closes the details of the
  host by their close icon, found by what it is: opened by their address over
  the list of the host, whose search takes the focus and stops Escape, they do
  not close on that key. Its one write is in the case of P7: with the namespaces
  of `machine-states` and of `deleting` out of the filter it opens the details
  of the draining worker of `machine-states`, whose stage of the Node needs the
  KubeadmControlPlane of its Cluster, then those of the worker of `deleting`,
  each from the button `machine:<namespace>/<name>` of the details of its
  Cluster, and fails when they give none; before its mark it waits for the list
  and the watch of the Machines and of the KubeadmControlPlanes that the view of
  the Cluster sends, and after the click for a list and a watch more of each
  among the requests of the frame, the stores of P7; it reads the stages, then
  removes the finalizers of the Machine of `deleting` through the scripts, with
  `openDefinitions`, so that the API server lets it go, and checks that the
  details say that the Machine is not there any more and keep their title and
  their stages; at the end of the case, also when a check failed, it closes its
  session of the scripts, which holds their lock, applies the set of `deleting`
  again with the command of the scripts, `fixtures-up deleting`, opens the
  session again and records the versions of that namespace as its own writes,
  and its end does the same when the case could not. Its check of "Safety",
  last: every request of the frame to the groups that the views read a GET, a
  list or a watch, and every object of the fixtures at the version that it had
  or that a write of the session gave it; from the moment at which the frame
  first showed the page of the Machines, no request for a Secret and none for a
  kind of Cluster API or of a provider at `v1beta1` (`v1beta1Requests` of
  `request-checks.ts`); and, in the windows in which the frame shows the page of
  the Machines, the details of a Machine or the panel of a Machine in the
  details of the host, each of which the session opens before the frame
  navigates there, so that the reads of the mount are in it, going first to the
  page of the Clusters from the tree or from the page that the host restored,
  and closes before it takes the frame to another page, the tree, which reads
  them, among those, no request for the KubeadmConfigs or for their definition
  (`kubeadmConfigRequests` and `requestsWithin`; SPEC-0008, "Safety"). The case
  of the filter also reads the target of the link of the Machines of the control
  plane, their owner, and the accessible names of both links, and opens two
  addresses that cross the namespace of `healthy` or of `machine-states` with
  the Cluster of the other, each with no row and "No Machines of <cluster> in
  <namespace>"; the case of the links asserts that the parameter `kube-details`
  stays empty as the tree opens; and the cases of the details compare the Node
  and the version of each Machine with its file, and the Pods of the drain by
  their names. Five planted runs are branches inside their cases:
  `TEST_PLANT_MODEL_ROW`, `TEST_PLANT_FILTER_CROSSED`, `TEST_PLANT_P7_MARK`,
  `TEST_PLANT_DETAILS_FILE` and `TEST_PLANT_LINK_TARGET`. Its other planted
  runs, each a case of its own before that check: `TEST_PLANT_WRITE` patches a
  label of a Machine of `healthy` from the frame, which both checks of the
  writes see and the end of the session removes through the scripts;
  `TEST_PLANT_SECRET_READ` lists the Secrets of the namespace of `healthy` from
  the frame; `TEST_PLANT_V1BETA1_READ` lists the Machines of that namespace at
  `v1beta1`; and `TEST_PLANT_KUBEADM_CONFIG_READ` lists its KubeadmConfigs as
  the page of the Machines mounts, before the head of its list shows.
- `machine-deployments.tests.ts` is the session of the MachineDeployments and of
  the MachineSets (SPEC-0009, "Tests", "In Freelens, on the definitions and the
  fixtures"), which `pnpm test:integration` leaves out and
  `pnpm test:integration:machine-deployments` runs, through
  `vitest.integration-machine-deployments.config.ts`, in a step of its own of
  the long suite, right after the session of the Machines and on the apply of
  the fixtures before that one: it fails at its start, saying so, when the
  fixtures are older than 25 minutes, and when the profile holds the Kamaji
  extension. With the namespaces of every state selected, it checks the rows of
  every MachineDeployment and of every MachineSet, in the default order of each
  list, against what `machine-deployment-expectations.ts` writes by hand and
  against what the model and the cells give the objects read back through the
  scripts (`machine-deployments-checks.ts`), whose order it computes by code of
  its own; the filter by Cluster from the two doors of the workers in the
  details of a Cluster and back, its chip removed by the mouse, by Enter and by
  Space (P5); the details of the MachineDeployments of `healthy`, `rolling-out`,
  `scaling-up-held`, `scaling-down`, `remediation`, `paused`, `deleting` and
  `without-topology` and of the three of `rollout-states` (P14), with the row
  Rollout after of these three, "not set" or its date with the Machines created
  since (SPEC-0020, "The row"), which are all of them, as the apply creates
  every object after the dates of the set, and why some Machines of three are
  not up to date, in the tooltip of the cell Up to date and in the Status (P2);
  those of the MachineSets of `machine-without-node` and of `no-status`, which
  no MachineDeployment controls; the page of the Machines from the count of a
  MachineDeployment, of a row of its MachineSets and of a MachineSet, under each
  chip against the owner references of the objects, never a label (P10); the
  templates of `healthy`, the DevMachineTemplate, which opens the details of the
  host, and the KubeadmConfigTemplate, which opens its node in the tree (P11,
  P12); the MachineDeployment of a MachineSet, their Cluster and the owner of a
  Machine, each opened (P11); the panel in the details of the host of each kind,
  and the same objects from the tree, with the shared sections equal, the
  revision in the Place and the counts words with no button (P7); the details of
  a MachineDeployment of a namespace that the filter does not select, opened by
  their address (P13), the door of its Machines with the words of P15, and the
  rows once the namespace is selected; and a label that the scripts set, which
  reaches a row and its details with no reload. That MachineDeployment and that
  label are in a namespace of its own, `freelens-capi-own-deployment`, made and
  deleted through the scripts in each of the two cases, also when a check
  failed: it writes nothing on the fixtures. Its check of "Safety", last: every
  request of the frame to the groups that the views read a GET, and every object
  of the fixtures at the version that it had; no request for a Secret, none at
  `v1beta1` and none for the `scale` subresource (`scaleRequests` of
  `request-checks.ts`); and none for the KubeadmConfigTemplates in the windows
  in which the frame shows any page but the tree (`kubeadmTemplateRequests` of
  `cluster-classes-checks.ts`). Its five planted runs are branches of that case:
  `TEST_PLANT_WRITE`, whose label the end of the session removes,
  `TEST_PLANT_SECRET_READ`, `TEST_PLANT_SCALE_READ`, `TEST_PLANT_V1BETA1_READ`
  and `TEST_PLANT_TEMPLATE_READ`.
- `machine-pools.tests.ts` is the session of the MachinePools (SPEC-0010,
  "Tests", "In Freelens, on the definitions and the fixtures"), at 1280 by 900
  CSS pixels, which `pnpm test:integration` leaves out and
  `pnpm test:integration:machine-pools` runs, through
  `vitest.integration-machine-pools.config.ts`, in a step of its own of the full
  scope alone, after the session of the MachineDeployments and of the
  MachineSets and on the apply of the fixtures before that of the Machines: it
  fails at its start, saying so, when the fixtures
  are older than 25 minutes, and when the profile holds the Kamaji extension.
  With the namespaces of every state selected, it checks the rows of every set
  that holds a MachinePool, in the default order, against what
  `machine-pool-expectations.ts` writes by hand and against what the model and
  the cells give the objects read back through the scripts (`modelPoolRows` of
  `machine-pools-checks.ts`); the search by the name of a Node, by a provider ID
  and by "Unknown"; the filter by Cluster from the details of a Cluster and
  back, its chip removed by the mouse, by Enter and by Space; the details of the
  pool of `machine-pools`, with its counters in Machines, and the page of the
  Machines that their count opens, under the chip of the pool, and back; those
  of the pools of `machine-pool-without-machines` and of `no-status`; those of
  the eight pools of `machine-pool-states`, the names of its 30 Nodes and
  provider IDs drawn 20 at first and then the 10 more; the infrastructure pool,
  which opens the details of the host over those of the extension, and the
  KubeadmConfig, which opens its node in the tree and never the details of the
  host (P11); the panel in the details of the host, and the same pool from the
  tree, with the shared sections equal (P1); and the details of a pool of a
  namespace that the filter does not select, opened by their address, which keep
  what they showed once it is gone. That pool is its own, a copy made and
  deleted through the scripts, with its Cluster and the two objects that it
  names, with no finalizer, in the namespace `freelens-capi-own-pool`, which goes at the end of the case, also when a check
  failed: it writes nothing on the fixtures. Its check of "Safety", last: every
  request of the frame to the groups that the views read a GET, a list or a
  watch, and every object of the fixtures at the version that it had; from the
  moment at which the frame first showed the page of the MachinePools, no
  request for a Secret, none at `v1beta1` and none for the `scale` subresource
  (`scaleRequests` of `request-checks.ts`); and, in the windows in which the
  frame shows that page, the details of the host of a pool or the page of the
  Machines under the chip of a pool, no request for a KubeadmConfig. Its five
  planted runs are branches of that case: `TEST_PLANT_WRITE`, whose label the
  end of the session removes, `TEST_PLANT_SECRET_READ`, `TEST_PLANT_SCALE_READ`,
  `TEST_PLANT_V1BETA1_READ` and `TEST_PLANT_CONFIG_READ`.
- `control-planes.tests.ts` is the session of the control planes (SPEC-0011,
  "Tests", "In Freelens, on the definitions and the fixtures"), which
  `pnpm test:integration` leaves out and `pnpm test:integration:control-planes`
  runs, through `vitest.integration-control-planes.config.ts`, in a step of its
  own of the long suite, after the session of the MachinePools and on the apply
  of the fixtures before that of the Machines: it fails at its start, saying so,
  when the fixtures are older than 25 minutes, and when the profile holds the
  Kamaji extension. With the namespaces of every state selected, it checks the
  rows of the control planes of every set that holds one, those of Kamaji among
  them, cell by cell and in the default order, against what
  `control-plane-expectations.ts` writes by hand and against what the model and
  the cells give the objects read back through the scripts
  (`modelControlPlaneRows` of `control-planes-checks.ts`), the Status of
  `control-plane-remediating` the first line of its `Available`, with both lines
  in its tooltip (P9, P16); the details of the control planes of `healthy`,
  `provisioning`, `upgrading`, `machine-states`, `deleting`, `kamaji-healthy`,
  `without-topology` and of the three sets of P16, each with its sections in the
  order in which the view draws them, the row etcd of
  `control-plane-external-etcd` "not managed by this control plane" with no
  column of etcd; the table of the Members cell by cell, against the model
  (`modelMembers`), in the order of the creation that the cluster gave each
  Machine; its boxes, from the 725 px at which the drawer opens down to its
  floor and to 300 px, the steps of P10 in their order and no scroll but that of
  its own box under the floor, the first width put back at the end; the page of
  the Machines that the count of a control plane opens, under its chip, and
  back; a member opened from the table; the KubeadmControlPlaneTemplate that
  Made from opens, with every row of `healthy` "not set" and the threshold of
  `machine-states`, the class among its owners, and the template again from the
  details of that class; the address of a template that is not there, whose one
  404 it expects (`expectNotFound` of the session of the app,
  `isExpectedNotFound` of `expected-refusals.ts`) and checks that it arrived
  (`notFoundLeftOut`), of a `get` that the frame sent once; the panel in the
  details of the host, and the same control plane from the tree, with the shared
  sections equal and Made from as text (P5); the details of a control plane of a
  namespace that the filter does not select, opened by their address (P15); and
  a status that it writes on the Machine of `control-plane-single` through the
  status subresource and puts back, which the table follows with no load of the
  frame. Its check of "Safety", last: every request of the frame to the groups
  that the views read a GET, and every object of the fixtures at the version
  that it had, that Machine at the one of the last write of the session; from
  the moment at which the frame first showed the page, no request for a Secret
  and none at `v1beta1`; outside the tree, none for a KubeadmConfig or for a
  KubeadmConfigTemplate (`kubeadmConfigurationRequests`); and none for the
  KubeadmControlPlaneTemplates but the `get` of one that it opened
  (`templateRequestsNotAllowed`), and none for these or for the
  KubeadmConfigTemplates while the frame shows the page of the ClusterClasses
  (`kubeadmTemplateRequests`). Its six planted runs are branches of that case:
  `TEST_PLANT_WRITE`, whose label the end of the session removes,
  `TEST_PLANT_SECRET_READ`, `TEST_PLANT_KUBEADM_CONFIG_READ`,
  `TEST_PLANT_V1BETA1_READ`, `TEST_PLANT_CONTROL_PLANE_TEMPLATE_LIST` and
  `TEST_PLANT_CONTROL_PLANE_TEMPLATE_ON_CLASSES`.
- `cluster-classes.tests.ts` is the session of the ClusterClasses and of the
  managed topologies (SPEC-0012, "Tests", "In Freelens, on the definitions and
  the fixtures"), which `pnpm test:integration` leaves out and
  `pnpm test:integration:cluster-classes` runs, through
  `vitest.integration-cluster-classes.config.ts`, in a step of its own of the
  long suite, after the session of the control planes and on the apply of the
  fixtures before that of the Machines: it fails at its start, saying so, when
  the fixtures are older than 25 minutes, and when the profile holds the Kamaji
  extension. With the namespaces of every state selected, it checks the rows of
  the classes of every set that holds one, cell by cell and in the default
  order, against what `cluster-class-expectations.ts` writes by hand and against
  what the model and the cells give the objects read back through the scripts
  (`modelClassRows` of `cluster-classes-checks.ts`), the list scrolled to its
  end; the search by the name of a Cluster, by "Degraded", and by the kind and
  the name of a template; the details of the classes of `healthy`, `no-status`
  and `paused` and of each class of SPEC-0012, P15; the page of the Clusters
  that the count of a class opens, under its chip, removed by the mouse and by
  the keyboard, and back; the templates of the class of `healthy`, the
  DevClusterTemplate, which opens the details of the host, and the
  KubeadmConfigTemplate, which is text (P8); the tables of the Variables and of
  the Patches of `topology-full` cell by cell, and their boxes from the width at
  which the drawer opens, 725 px, down to their floors, which must be those
  measured in Freelens (`TABLE_FLOORS`), and to 300 px, no line of Applies to
  cut at any of them and nothing but the metadata of the host making the drawer
  scroll sideways, the first width put back at the end (P16); the panel in the
  details of the host of `topology-full`, and the same class from the tree of a
  Cluster of it, with the sections equal but for what counts the Clusters (P7);
  the ClusterClass column of the page of the Clusters, and the search of that
  page by `ClusterUpgrading` under the chip of the class of `upgrading`; the
  details of a class of a namespace that the filter does not select, opened by
  their address (P14); the section Topology of the Clusters of `healthy`, of
  `upgrading`, of `paused` and of the sets of P15, and that `without-topology`
  has none; the Cluster of the class of `topology-failed`, a button that opens
  its details; and the Cluster of `topology-shared-class`, counted while its
  namespace is selected and not once the filter leaves it out (P4). It finds a
  class by its namespace and its name, since several sets name theirs
  `quick-start`. It writes nothing on the cluster. Its check of "Safety", last:
  every request of the frame to the groups that the views read a GET, and every
  object of the fixtures at the version that it had; from the moment at which
  the frame first showed the page, no request for a Secret, none at `v1beta1`
  and none for the definition of a template by its name; and none for the
  templates of kubeadm in the windows in which the frame shows that page or the
  details of the host of a class (`templateDefinitionRequests` and
  `kubeadmTemplateRequests` of `cluster-classes-checks.ts`), and no text that
  the sets mark as one that no view shows (`markedTextsOf`) in what its cases
  read. Its six planted runs are branches of that case: `TEST_PLANT_WRITE`,
  whose label the end of the session removes, `TEST_PLANT_SECRET_READ`,
  `TEST_PLANT_V1BETA1_READ`, `TEST_PLANT_DEFINITION_READ`,
  `TEST_PLANT_TEMPLATE_READ` and `TEST_PLANT_MARKED_TEXT`.
- `events.tests.ts` is the session of the events (SPEC-0017, "Tests", "In
  Freelens, on the definitions"), which `pnpm test:integration` leaves out and
  `pnpm test:integration:events` runs, through
  `vitest.integration-events.config.ts`, in a step of its own of the long suite,
  after the restricted session. It uses no state of the fixtures and none of
  their marks: it makes through the scripts, with `applyObjects`, in
  `freelens-capi-events`, the objects of `healthy` from their files, the
  MachinePool of `machine-pool-without-machines` and the IPAddressClaim of
  `no-status`, whose Clusters are not there, reads back their `uid`, and writes
  42 Events there. It checks the section Events and the line of the newest
  Warning in the details of each object, from the list of its kind where there
  is one, from the tree, which holds neither of those two, and, for the
  KubeadmControlPlaneTemplate, from the details of the control plane and of the
  ClusterClass that name it, against rows written by hand and, but for the
  KubeadmConfigs, which only the tree shows, against the section of the host,
  with the button of an object of more than 20 events, both words of an object
  with none, and the message of `FailedScaleUp`, which is never shown; the
  column Events of the tree, with nothing of the Warnings about those two, the
  counts below on expanded and collapsed rows and the search for "Warning"; the
  open section and the cells that follow an Event patched, one added and one
  deleted, with no load of the frame and no new list; one list and one watch for
  the drawer of each object, over its list, over the page of the control planes
  for the template and over the tree for a KubeadmConfig, and one of each for
  the tree, each with its selector, a list that React's second run of an effect
  aborted counting for none; and last "Safety": no write of the frame to any
  group, no read of a Secret, no kind of Cluster API or of a provider at
  `v1beta1`, and no request for the KubeadmConfigs from the lists and their
  details. Its end, also when a step failed, deletes the namespace and checks
  that it is gone. Its planted runs: `TEST_PLANT_WRITE` patches a label from the
  frame and `TEST_PLANT_EVENTS_LIST` lists the Events of the namespace with no
  selector while a drawer is open, each a case of its own;
  `TEST_PLANT_EVENTS_ROW` expects a row with another count and
  `TEST_PLANT_EVENTS_CELL` a Warning less in the tree, with no case of their
  own. With `TEST_SCREENSHOTS_DIR` it takes four screenshots.
- `providers.tests.ts` is the session of the providers (SPEC-0016, "Tests", "In
  Freelens"), which `pnpm test:integration` leaves out and
  `pnpm test:integration:providers` runs, through
  `vitest.integration-providers.config.ts`, in a step of its own of the long
  suite, right after that of the events. It applies through the scripts, with
  `applyObjects`, in `freelens-capi-providers`, the objects of
  `provider-objects.ts`: those of the Cluster API Operator, whose controller
  does not run there, an entry of the inventory of an unknown type and a
  Deployment scaled to none. Against `provider-expectations.ts`, written by hand
  but for the versions and the Clusters counted, it checks the rows of the page,
  two sorts, the searches and the count of the Clusters after a change of the
  filter; the details of each provider, by the keyboard; the same Version,
  Namespace and Controller in the overview, whose label and row open the
  details; and last "Safety": no value `never-shown-<letters>` of the objects in
  what it read, no request but a GET to any group, none for a Secret, a
  ConfigMap, a KubeadmConfig or a template of the kubeadm providers, nothing of
  Cluster API at `v1beta1`, and every object of the fixtures at its version.
  Other sessions count the providers of that cluster, so its start and its end,
  also when a step failed, remove every object that it makes. Its planted runs:
  `TEST_PLANT_PROVIDERS_ROW` expects another word in a row,
  `TEST_PLANT_PROVIDERS_SENTINEL` puts a value that no view may show in the text
  read, and `TEST_PLANT_WRITE`, `TEST_PLANT_SECRET_READ`,
  `TEST_PLANT_CONFIG_MAP_READ`, `TEST_PLANT_V1BETA1_READ` and
  `TEST_PLANT_CONFIG_READ` are branches of the case of "Safety". With
  `TEST_SCREENSHOTS_DIR` it takes the screenshots of the list and of the details
  of three providers.
- `ip-addresses.tests.ts` is the session of the IP addresses and of the runtime
  extensions (SPEC-0015, "Tests", "In Freelens"), which `pnpm test:integration`
  leaves out and `pnpm test:integration:ip-addresses` runs, through
  `vitest.integration-ip-addresses.config.ts`, in a step of its own of the long
  suite, after that of the providers. The suite applies right before it the set
  `ip-addresses` alone, which brings the ExtensionConfigs: a claim that waits
  and names no Cluster turns to a warning 600 seconds after its creation, and
  the session fails at its start, with the command to run, when less than three
  minutes of them are left, or one right before it reads the rows, or when the
  namespace `freelens-capi-healthy` is missing. The API server gives an object
  of the fixtures the time of the apply as its creation, so what a session
  expects of a mark that rests on the creation is that of a new object, never
  that of the times of its file. Against `ip-address-expectations.ts` and
  `extension-config-expectations.ts`, written by hand, it checks the rows of the
  two pages, cell by cell and in their order, and their columns at three widths;
  the details of five claims, of an address and of each ExtensionConfig; the
  pool opened in the host; the door of a Cluster and its chip; the notice of the
  addresses with no claim; the sections shared with the node of a claim in the
  tree; the panels in the details of the host; the doors with the
  ClusterClasses; and last "Safety": no request but a GET to any group, none for
  a Secret or a Service, nothing of Cluster API at `v1beta1`. No page and no
  details that it opens hold, in a text or in an attribute, a value
  `never-shown-<letters>` of the fixtures or the base64 of one, and neither does
  any tooltip of the two pages, of the details of an ExtensionConfig or of a
  panel: the host draws a tooltip only while the pointer is over its target, so
  `tooltipsIn` tells every target that it is. It writes nothing but the label of
  its planted write. Its planted runs: `TEST_PLANT_IP_ADDRESSES_ROW`,
  `_DETAILS`, `_NOTICE` and `_TREE`, `TEST_PLANT_RUNTIME_EXTENSIONS_ROW` and
  `_DETAILS` expect something else in the case of each, `TEST_PLANT_NEVER_SHOWN`
  writes such a value into an attribute of the page of the claims and
  `TEST_PLANT_NEVER_SHOWN_TOOLTIP` into a tooltip of that of the runtime
  extensions, and `TEST_PLANT_WRITE`, `TEST_PLANT_SECRET_READ`,
  `TEST_PLANT_SERVICE_READ` and `TEST_PLANT_V1BETA1_READ` are branches of the
  case of "Safety". With `TEST_SCREENSHOTS_DIR` it takes screenshots.
- `cluster-resource-sets.tests.ts` is the session of the ClusterResourceSets
  (SPEC-0014, "Tests", "In Freelens", 1, 2, 4), which `pnpm test:integration`
  leaves out and `pnpm test:integration:cluster-resource-sets` runs, through
  `vitest.integration-cluster-resource-sets.config.ts`, in a step of its own of
  the long suite, after that of the IP addresses. Of the fixtures it reads
  `bootstrap-content` alone, as any apply left it: it applies through the
  scripts, with `applyObjects`, in `freelens-capi-add-on-states`, the objects of
  `add-on-objects.ts`. It checks the entry of the sidebar and every row in the
  default order, cell by cell, against what `cluster-resource-sets-checks.ts`
  works out from those objects with nothing of the views; the sort by Clusters,
  the search and the chip of a Cluster; the drawer of four sets, section by
  section, each once and in its order, with the rows of its Clusters, the lines
  of their resources and their tooltips; from a fifth, the details of a Cluster
  and the node of the set in its tree, with the row of that Cluster alone; the
  button of the section Add-ons of a Cluster, whose number is that of the rows
  of the page that it opens; the panel in the details of the host, from stores
  of its own; the nodes of the KubeadmConfigs and of the KubeadmConfigTemplate
  of `bootstrap-content` in the tree, against what `bootstrap-nodes.ts` works
  out from its files, and those of the Machine and of the MachinePool that
  repeat the error of a file, with no text marked with `never-shown-` in the
  whole frame; and last "Safety": no write of the frame to any group, no read of
  a Secret, of a ConfigMap or of a KubeadmConfig, nothing at `v1beta1`, and
  neither the message of a deprecated condition nor the hash of a binding in
  what its cases read. Its end, also when a step failed, takes the finalizers
  off its objects, deletes the namespace and checks that it is gone. Its planted
  runs: `TEST_PLANT_SETS_ROW` expects another strategy in a row,
  `TEST_PLANT_SETS_DETAILS`, `TEST_PLANT_SETS_TREE`, `TEST_PLANT_SETS_ADD_ONS`
  `TEST_PLANT_SETS_PANEL` and `TEST_PLANT_BOOTSTRAP_NODE` something else in the
  case of each, `TEST_PLANT_BOOTSTRAP_MARK` writes a marked text into the
  details of a node, and `TEST_PLANT_WRITE`, `TEST_PLANT_SECRET_READ`,
  `TEST_PLANT_CONFIG_MAP_READ`, `TEST_PLANT_V1BETA1_READ` and
  `TEST_PLANT_CONFIG_READ` are branches of the case of "Safety". With
  `TEST_SCREENSHOTS_DIR` it takes nine screenshots.
- `health-checks.tests.ts` is the session of the health checks and of the drain
  rules (SPEC-0013, "Tests", "In Freelens, on the definitions and the
  fixtures"), which `pnpm test:integration` leaves out and
  `pnpm test:integration:health-checks` runs, through
  `vitest.integration-health-checks.config.ts`, in a step of its own of the long
  suite, after that of the ClusterResourceSets. It selects the namespaces of the
  fixtures of every state, writes nothing, and asks for no apply of its own, so
  its step can start after the 25 minutes of the marks: what a clock changes,
  the row Next of three checks, it compares with the model at the times before
  and after the reading, and the rest with `health-check-expectations.ts`,
  written by hand. It checks every row of the two lists, their order and their
  search, where the name of a Machine finds the checks that watch it and no
  rule; the details of the checks of `health-check-states`, `no-status`,
  `paused`, `provisioning` and `remediation` and of every rule in the drawer, in
  the panel of the host and, for a check, in the node of the tree, with the
  shared sections equal; each door of P12 but the one of more unhealthy targets
  than a section shows, which no fixture has, there and back, by a click and by
  Enter; the page of the Machines under `health-check` and `drain-rule`, and the
  chip of a Cluster on the two pages; an object by its address outside the
  namespace filter and one that is not there; the widths; the two pages on the
  cluster with no Cluster API; and last "Safety": no write, no Secret, no
  KubeadmConfig but for the tree, nothing at `v1beta1`, no Node, Pod,
  remediation template or remediation request, and every fixture at its version.
  Its head names its planted runs.
- `actions.tests.ts` is the session of the actions (SPEC-0018, "Tests", "In
  Freelens, on the definitions"), which `pnpm test:integration` leaves out and
  `pnpm test:integration:actions` runs, through
  `vitest.integration-actions.config.ts`, in a step of its own of the long
  suite, after that of the health checks. Its frame writes, on the objects that
  it makes in `freelens-capi-actions`. It checks one PATCH, one notification,
  the number and the rest of the spec read back for a MachineDeployment on its
  page, by the keyboard alone too, for a MachineSet in the panel of the host and
  for a MachinePool in the tree; the words about an autoscaler, about a topology
  that leaves the number unset and about another tool; the button that is off
  with its reason, and that of the objects whose topology sets the number; a
  policy that refuses a number, whose sentence shows; a number that changes before the request and
  during it, a 500 after the write was applied and an object made again under
  its name; the name typed for 0; and last "Safety", which reads each request
  that is no GET whole. Its end, also when a step failed, deletes the policy
  with its binding and the namespace, and checks that they are gone.
  `TEST_PLANT_WRITE` is a branch of its first step.
- `clusters-kamaji.tests.ts` is the session of the two extensions together
  (SPEC-0028, P18), on the cluster of the definitions with the fixtures of
  `kamaji-healthy`, its namespace alone in the filter: it installs the Kamaji
  extension, `@freelensapp/kamaji-extension`, from the file of its package,
  which the scripts download and check against its pin, with the `.sha256`
  beside it, and checks that its card on the Extensions page has the version of
  its pin, the mark of a verified package and the status Enabled; that the row
  Tenant of the details of the Cluster is a link, which opens the details of the
  host for the TenantControlPlane at
  `kamaji.clastix.io/v1alpha1` over those of the extension, with the custom
  resource section of the host, found by a printer column of the kind, and after
  it the panel of the Kamaji extension, found by an item of its own, that the
  close icon of the host shows the details of the extension again, and that one
  Escape closes both, clears both parameters and leaves the focus on the name
  of the Cluster in the list; the same from the details of the node of the
  KamajiControlPlane in the tree, as far as SPEC-0005 settles its links to the
  details of the host, the tree holding no row of a TenantControlPlane, every
  node expanded (SPEC-0028, P13); that the page of the tenants of the Kamaji
  extension, at the address of that extension, lists the tenant, by the cell
  of its name; that a label which it sets on the TenantControlPlane with a
  merge patch, and its removal, reach the details of the host with no reload,
  the row Tenant
  still a link, with no watch of `kamaji.clastix.io` or of `cluster.x-k8s.io`
  failed (`recordWatchFailures`); and that the row turns to its text when the
  Kamaji extension is disabled on the Extensions page and back to the link when
  it is enabled, in a frame that is not loaded again, which a mark that the
  session leaves in the frame tells, with no request of `kamaji.clastix.io`
  from the disable to the enable, which it holds for five seconds. Its check
  of "Safety" reads every request of the frame to the groups that the views
  read, `kamaji.clastix.io` among them, a GET, a list or a watch, none for a
  Secret, and every object of the namespace at the version that it had or that
  a write of the session gave it. It never presses an icon of the toolbar of
  the details of the host by its position, where the icon of the Kamaji
  extension that saves the kubeconfig of a tenant, which reads a Secret, sits
  beside the edit and the delete of the host: it finds the close icon of those
  details by what it is, and presses nothing on the page of the tenants. Its
  end, also when a step failed, removes the label and uninstalls the Kamaji
  extension, which leaves the list of the enabled extensions of Freelens
  without it. With `TEST_PLANT_TENANT_READ` set it lists the
  TenantControlPlanes from the frame while the Kamaji extension is disabled,
  and with `TEST_PLANT_SECRET_READ` the Secrets of the namespace, each a
  branch inside the case that it plants for, so that a run with neither
  registers no planted case (SPEC-0007, P8).
- `pre-review.tests.ts` is the walk of the pass before a milestone review on the
  cluster of the definitions (SPEC-0007, P5 to P11), which the long suite runs
  in a step of its own after an apply of the fixtures of its own, with the
  namespaces of the fixtures of every state: it reads the theme of both frames,
  which it checks when `TEST_THEME` and `TEST_THEME_VARIANT` name one, then, in
  a case for each place of its catalog, `e2e/scripts/pre-review-catalog.mts`,
  each with a limit, the places, thirty-one with the page and the details of the
  Machines of SPEC-0008, of the MachineDeployments and of the MachineSets of
  SPEC-0009, of the MachinePools of SPEC-0010, of the control planes of
  SPEC-0011, of the ClusterClasses of SPEC-0012, of the health checks and of the
  drain rules of SPEC-0013, of the ClusterResourceSets of SPEC-0014, of the IP
  addresses and of the runtime extensions of SPEC-0015, of the providers of
  SPEC-0016 and the confirmation of an action of SPEC-0018, in two laps, those
  before the place `SECOND_LAP_FROM` of the catalog sharing 900 seconds and the
  others 950, each lap on an apply of the fixtures of its own: between the two a
  case of the session checks that the first lap wrote nothing, disconnects the
  cluster, closes its session of the scripts, applies the fixtures of every
  state (`e2e/scripts/pre-review-apply.mts`) and opens both again. One place at
  a time, after a check of the window of the fixtures, opens each entry, waits
  for its parts and runs on it the readers of `pre-review-walk.ts` and the
  functions of `e2e/scripts/pre-review-checks.mts` that judge them, each rule on
  the entries that the catalog gives it: no error and no failed request, no
  error view of the host in the place of a part, the parts, no link in a link
  where a view draws one, no empty cell or row, no raw run of digits, a cell on
  one line with its parts apart, a cell that is cut with its tooltip, read with
  the window 1024 px wide for the entry and given back after, the empty state of
  a filter that matches nothing, nothing that overlaps or overflows, the colors
  and the contrast of the marks, and, on `healthy` and `deleting`, every
  reference of the details followed to what it names; a reader that read nothing
  fails its check. The entries of the Machines (`MACHINES_ENTRIES` of the
  catalog; SPEC-0008, "Changes to the approved specs") are the page with no
  Machine, with a search that matches nothing, with the filter of P2 on the
  Cluster of `machine-states` and with every Machine of every state, the details
  of a Machine that is not found and of an address that names none, those of the
  Machines of `machine-without-node`, of `provisioning` and of `machine-states`,
  its five, then of `healthy` and `deleting`, whose references it follows, the
  panel in the details of the host of a Machine of `healthy` and of the draining
  one of `machine-states`, opened from the list of the host for the Machines,
  and that Machine as a node of the tree, by the address of the tree; the names
  of those Machines are repeated in the catalog (`WALKED_MACHINES`), since no
  module of the scripts reads the expectations of the sessions, and a unit case
  finds each in the files of its set. The entries of the MachinePools
  (SPEC-0010, "The pass of SPEC-0007") are the same of their page, the filter
  being on the Cluster of `machine-pool-states`, the details of the pools of
  `machine-pools`, `machine-pool-without-machines` and `no-status` and of the
  eight of `machine-pool-states` (`WALKED_MACHINE_POOLS`), the panel in the
  details of the host of the pool of `machine-pools`, the pool that scales up as
  a node of the tree, and the page of the Machines under the chip of the pool of
  `machine-pools`. The entries of the MachineDeployments and of the MachineSets
  (`MACHINE_DEPLOYMENTS_ENTRIES` and `MACHINE_SETS_ENTRIES`; SPEC-0009, "Changes
  to the approved specs", SPEC-0007) are, for each of the two pages, the same as
  those of the MachinePools, the filter being on the Cluster of `rollout-states`
  and on that of `rolling-out`; the details of the MachineDeployments of
  `healthy`, `rolling-out`, `scaling-up-held`, `scaling-down`, `remediation`,
  `paused`, `deleting`, `without-topology` and `no-status` and of the three of
  `rollout-states`; those of the old MachineSet of `rolling-out` and of those of
  `machine-without-node`, `health-check-states` and `no-status`; a panel in the
  details of the host and a node of the tree for each kind; and the page of the
  Machines under the chip of the MachineDeployment of `rolling-out`. The entries
  of the ClusterClasses (`CLUSTER_CLASSES_ENTRIES`; SPEC-0012, "The pass of
  SPEC-0007") are their page with every class, with a search that matches
  nothing and with none; the details of the class of `healthy`, of the classes
  of the sets of SPEC-0012, P15, of one that is not found and of an address that
  names none; the panel in the details of the host of a class; a class as a node
  of the tree; and the page of the Clusters under the chip of a class, also with
  the namespace of the class not selected. Those of the health checks and of the
  drain rules (SPEC-0013, "Tests") are the two pages with every state and under
  the chip of a Cluster; the details of checks of `health-check-states`,
  `paused`, `provisioning` and `remediation` and of each rule; the panel of an
  object of each kind; a check as a node of the tree; and the page of the
  Machines under each of the two filters of P8. The entries of the IP addresses
  and of the runtime extensions (`IP_ADDRESSES_ENTRIES` and
  `RUNTIME_EXTENSIONS_ENTRIES`; SPEC-0015) are the two pages with their objects
  and with a search that matches nothing, the first also with none and under the
  chip of a Cluster; the details of the claims `exhausted` and `fulfilled`, of
  the address `other`, of `not-discovered` and of `discovered`, of what is not
  found and of an address that names none; and a panel in the details of the
  host for each of the three kinds. The entries of the confirmation
  (`ACTION_ENTRIES`; SPEC-0018) open that of the button Scale of the
  MachineDeployment of `without-topology`, that of the bin of its Cluster
  (SPEC-0026), that of the button Upgrade of the Cluster of `healthy`
  (SPEC-0025) and, from the round button of the page of the Clusters, the form
  that creates a Cluster (SPEC-0024); each types nothing and leaves with Escape.
  It records every problem and fails the case at its end, and checks last that
  the frames sent no request but a GET, to any group, but `POST /api/metrics`
  and, for each confirmation that it opened, one question about a permission, a
  SelfSubjectAccessReview, which stores nothing (`writesOfTheWalk` of
  `tree-checks.ts`), and that every object of the fixtures kept its version, in
  each lap. It writes nothing but the apply between them. Under the command of
  the pass, `pnpm pre-review`, which names the file of its records in
  `TEST_PRE_REVIEW_RECORDS`, it also takes the screenshots of each entry at the
  sizes of `TEST_PRE_REVIEW_SIZES`, makes the check of the resize of a column on
  the page of the Clusters, and appends a record of each check, measure and
  screenshot, cleaned of the paths of the machine, with a closing line that says
  how it ended; a failure of the environment there, `EnvironmentFailure`, ends
  it, and it records each entry that it did not open. The reporter of the
  command, `e2e/scripts/pre-review-reporter.mts`, writes a line for each case of
  the other sessions that the command runs to the file of
  `TEST_PRE_REVIEW_SESSIONS`. `pre-review-plants.tests.ts` holds its planted
  runs, each a case on a variable `TEST_PLANT_<NAME>` that the session of the
  plants alone reads, all skipped in a normal run: each opens one entry, runs
  the check on it, which must hold, plants a defect in the page by the test ids
  of the views, on the element that the reader of the check reads, and expects
  the check to fail with its words; `WRITE` and `WRITE_CORE` label the Cluster
  and the Namespace of `healthy` through the API of the host, and its end
  removes the labels through the scripts. A run with `TEST_KIND_CLUSTER_NAME`
  naming the demo cluster holds none of these cases: it runs the two parts of
  the demo that the bullet of `pre-review-real.tests.ts` below names.

### The sessions on the real project

The sessions of the real tier, `clusters-real.tests.ts`,
`clusters-sveltos.tests.ts`, `cluster-tree-real.tests.ts`,
`overview-real.tests.ts`, `pre-review-real.tests.ts`, `providers-real.tests.ts`,
`control-planes-real.tests.ts`, `cluster-classes-real.tests.ts`,
`ip-addresses-real.tests.ts`, `machine-health-checks-real.tests.ts`,
`machine-deployments-real.tests.ts`, `machine-pools-real.tests.ts`,
`machines-real.tests.ts` and `actions-real.tests.ts`, open the cluster of the
real project instead, and run with `pnpm test:integration:real-project`, a step
of the long suite; `pnpm test:integration` leaves them out.
`vitest.integration-real-project.config.ts` runs `ip-addresses-real.tests.ts`,
`machine-health-checks-real.tests.ts`, `machine-deployments-real.tests.ts`,
`machine-pools-real.tests.ts`, `machines-real.tests.ts` and
`actions-real.tests.ts` last, in this order, by a sequencer of its own, after
the others in the order that Vitest gives them (`realProjectOrder` of
`vitest.integration.config.ts`, by `withSessionAt`, which the sequencer of the
overview calls too): the first makes claims and ExtensionConfigs in a namespace
of its own, which the sessions that write nothing ask to be absent, the second
has a worker of the real project remediated, the third starts a rollout of its
MachineDeployment, the fourth scales its MachinePool and back, the fifth deletes
a worker of it, the sixth makes and scales a MachineDeployment and a MachineSet
of its own beside those that the others count, scales the workers and the control
plane of the topologies and back, and with no result of an earlier
run Vitest would run the largest file first. Each reaches the real project
through the scripts, with `openRealProject`, as the tests of the real tier do,
and finds the cluster in the catalog by `TEST_KIND_CLUSTER_NAME`,
`freelens-capi-management` in that job, whose profile syncs a copy of the
kubeconfig of the scripts for that cluster alone:

- `clusters-real.tests.ts` compares the details with what
  `clusterctl describe cluster` prints, run by the scripts with the pinned
  clusterctl, which its hook sets up once: the status and the reason of
  `Available` of `freelens-capi-md`, and the counters of its control plane and
  of its workers, read from the value of their items, which add up to its row;
  the health Degraded of `freelens-capi-mp`, with `ControlPlaneMachinesReady`
  among its issues, once the tool gives its `Available` as `True`; each side
  read again until they agree, five minutes at most; and, read once, the
  topology of both. It writes nothing.
- `clusters-sveltos.tests.ts` is S6 (SPEC-0004, P29): it installs the Sveltos
  extension from the file of its package, which the scripts download and check
  against its pin, with the `.sha256` beside it, applies the definitions of the
  chart of Sveltos of the pins, by the names that it takes from their manifests
  first, then checks that both pages, each at the address of its own extension
  (`openExtensionPage` with the name of the extension), list the same Clusters,
  that a label that kubectl sets reaches each when it opens, that a label set
  and removed with one page open reaches it through its watch and the other
  when it opens, and that no watch of `cluster.x-k8s.io` fails, which the
  client of the host logs as a warning the first time and at the level of debug
  while it repeats (`recordWatchFailures`). The page of the
  Sveltos extension also reloads its lists every 30 seconds, so the session
  records the requests, and an update counts only when no list of the Clusters
  without a watch went between the write and the update; when one did, the step
  makes its write again, three times at most. It leaves out of the errors a 429
  that the API server answers to a GET of the Sveltos extension to the groups of
  its own kinds, `*.projectsveltos.io`, from the frame of that cluster, never one
  to a group that this view reads (`expectThrottling` of the session of the
  app). Its end removes the label, uninstalls the Sveltos extension and deletes
  the definitions by their names, also when a step failed. It gives them six
  minutes to go: when the first try of the API server to empty a definition fails,
  the next one can come five minutes later.
- `cluster-tree-real.tests.ts` compares the tree of `freelens-capi-md` and of
  `freelens-capi-mp`, every node expanded, with what `clusterctl describe
  cluster` prints with every object on a row of its own (`TREE_FLAGS` of
  `real-project-checks.ts`): every row of an object a node under the node of its
  row, at its depth, every other node of a kind that the tool leaves out, the
  condition that the health of each node rests on, from the summary of its
  details, which it closes on Escape after each, since their drawer covers the
  cells of the rows, and the counters of the control plane and of the
  MachineDeployment, from the tooltip of their cell Replicas, each row brought
  into the window of the list first; each side read again until they agree,
  five minutes at most. It writes nothing.
- `overview-real.tests.ts` compares the overview of the real project with the
  tools of the project (SPEC-0006, "With the real project"): the rows of
  `clusterctl upgrade plan`, which the scripts run with the pinned clusterctl
  and their local repository, with no network, read from its standard output
  after the header of its table (`upgradePlanRows` of `real-project-checks.ts`),
  are the rows of the part of the providers, with their labels, namespaces,
  types and versions, and no other row, each with the kinds and the contracts of
  the definitions of its label, Available since the transition that the scripts
  read on its Deployment, and serving both Clusters, but for the IPAM provider
  and the runtime extension, which serve none, N/A, the second with no kind,
  N/A too (SPEC-0015, P16); the Machines in the
  numbers are those that `clusterctl describe cluster` prints of both Clusters;
  `freelens-capi-mp` needs a look and `freelens-capi-md` does not; and no view
  carries the mark Controller not available; each side read again until they
  agree, five minutes at most. It writes nothing.
- `ip-addresses-real.tests.ts` compares the pages of the IP addresses and of the
  runtime extensions with what kubectl reads through the scripts (SPEC-0015,
  P16): both are Empty before any object is made; a claim of a pool of one
  address gets it, a second one waits, and gets it with no reload once the first
  is deleted; an ExtensionConfig of the test extension is discovered, and one
  whose service is not there is not; and both pages are Empty again at the end.
  It makes these objects through the scripts, in a namespace of its own that
  holds no Cluster, and deletes them at its end, also when a case failed, the
  ExtensionConfigs first: while the discovery of one fails, the core manager ends
  at its next start and reconciles nothing. Its start removes by name what a run
  that was killed left.
- `providers-real.tests.ts` compares the page of the providers with
  `clusterctl upgrade plan` (SPEC-0016, "In Freelens"): a row for each provider
  of the plan and no other, recorded by clusterctl, with its version and its
  namespace and its controller Available; and the details of
  `infrastructure-docker` with the plan and with the Deployments, the entry of
  the inventory and the Clusters that kubectl lists; each side read again until
  they agree. It also opens the pages of the IP addresses and of the runtime
  extensions, each in its Empty state there (SPEC-0015). It writes nothing, and
  checks last that the frame sent no write, which `TEST_PLANT_WRITE` shows
  failing.
- `pre-review-real.tests.ts` is the walk of the pass before a milestone review
  on the demo cluster (SPEC-0007, P5 to P11): it waits once for the health of
  each Cluster of the demo in its row, `freelens-capi-md` Healthy and
  `freelens-capi-mp` Degraded, four minutes at most, and says what it found;
  opens every entry of the demo of the catalog, the sidebar with its three
  groups (SPEC-0008, P10), the page of the Clusters in `default`, the details
  and the panel of both Clusters, the overview in `default`, the trees of both
  Clusters as they open and with every node expanded, and the details of one
  node of each kind of each tree, the object of that kind that belongs to the
  control plane, by its role in the tree, or the first of a kind of which the
  control plane has none, the same object in every run; and, of the Machines
  (SPEC-0008), their entry of the
  sidebar, the page in `default`, the filter of P2 on `freelens-capi-md`, the
  details of a worker of each Cluster and of the control plane Machine of
  `freelens-capi-md`, and the panel of that Machine in the details of the host,
  each Machine found by its Cluster and its role among the rows of the page
  (the step `machineOf`), since its name is new in every demo;
  of the MachineDeployments and of the MachineSets (SPEC-0009), for each their
  entry of the sidebar, the page in `default` and the details of an object of
  `freelens-capi-md`, found by its Cluster (the step `replicasOf`);
  of the MachinePools (SPEC-0010), their entry of the sidebar, the page in
  `default` and the details of the pool of `freelens-capi-mp`, found by its
  Cluster (the step `machinePoolOf`);
  of the ClusterClasses (SPEC-0012), their entry of the sidebar, the page in
  `default` and the details of `quick-start`;
  of the health checks and of the drain rules (SPEC-0013), their entries of the
  sidebar, the page of each in `default`, that of the rules with none, and the
  details of the check of the workers of `freelens-capi-md`;
  runs on each the checks of the walk that the catalog gives it, follows every
  reference of the details, and runs the keyboard path on one entry of each
  place but the sidebar and the overview, where P11 names no control of the
  extension (`checkKeyboard`); leaves out of the errors, and of the objects not
  found, the 404 of the metrics of the pods, which the details of the Deployment
  of a provider ask for in the host and which this project does not serve
  (`expectNoMetrics` of the session of the app); and checks last that the frames
  sent no request but a GET. In a case of its own, with a deadline of its own
  as a place has, it opens and checks the details of every node of both trees;
  under the command it also photographs and records as the walk on the cluster
  of the definitions does. It writes nothing. The
  plants of its keyboard path, `NO_OUTLINE`, `NO_ENTER` and the keyboard half of
  `MISSING_PART`, and the plants that write to no cluster, on one entry of the
  demo each, are the two parts of `pre-review-plants.tests.ts` that a run on the
  demo cluster runs, with none of its other cases. Four plants have no case on
  the demo: `NO_RESET`, whose check, the resize, runs under the command on the
  cluster of the definitions alone; `NO_EMPTY_STATE`, since no entry of the demo
  has the rule of the empty state; `LOW_CONTRAST`, which needs the profile in
  `high-contrast` and a mark of Unknown that TRY-IT.md does not list among those
  of the demo; and the parts half of `MISSING_PART`, whose variable runs its
  keyboard half there.
- `control-planes-real.tests.ts` compares the page of the control planes and the
  details of those of its two Clusters with what the tools of the project read
  through the scripts (SPEC-0011, "With the real project"): the rows with
  `kubectl get kubeadmcontrolplanes`, read with a jsonpath of the fields
  compared alone, never the object, which holds the kubeadm configuration; the
  health and the counters with the row of the control plane in
  `clusterctl describe cluster`; the Members with the conditions of the Machines
  of each, type by type; and the expiry of their certificates with
  `status.certificatesExpiryDate`; each side read again until they agree, five
  minutes at most. What it compares are functions of `real-project-checks.ts`.
  It writes nothing, and checks last that the frames sent no request but a GET,
  which `TEST_PLANT_WRITE` shows failing.
- `cluster-classes-real.tests.ts` compares the page of the ClusterClasses, the
  details of `quick-start` and the section Topology of its two Clusters with
  what the tools of the project read through the scripts (SPEC-0012, "With the
  real project"): the row of the class with `kubectl get clusterclasses`; the
  number of its Clusters with their class references, read with a jsonpath of
  `spec.topology.classRef` alone; the names of its variables and of its patches
  with a jsonpath of `name` alone, never the object whole; the version asked of
  each Cluster with its row of `clusterctl describe cluster`; and each part of
  the section, its versions and, while an upgrade is on, its stage, with the
  version that its object asks and with its `status.versions`; and the page of
  the ClusterResourceSets (SPEC-0014, "In Freelens"), the row of the set of the
  network add-on and the row of its Cluster in its details, its Last try with
  the time that the binding holds, read with a jsonpath of that field alone;
  each side read again until they agree, five minutes at most. What it compares
  are functions of `real-project-checks.ts`. It writes nothing, and checks last
  that the frames sent no request but a GET, which `TEST_PLANT_WRITE` shows
  failing.
- `machine-health-checks-real.tests.ts` compares the page of the health checks
  with what `kubectl get machinehealthchecks` prints through the scripts, then a
  MachineDrainRule that the scripts apply, and remove, with the Machines that
  kubectl finds with its selector; then the scripts put `PRE_DRAIN_HOOK` and
  `cluster.x-k8s.io/remediate-machine` on a worker of `freelens-capi-md`, and
  the details of its check say `HasRemediateAnnotation`, then the remediation by
  its owner, which the hook holds until the session removes it, and every target
  healthy once the replacement runs (SPEC-0013, "With the real project"). Its
  end, also when a check failed, removes the rule and the hook and waits for the
  project to be at rest, and its start removes what a run that was killed left of
  the three. What it compares are functions of
  `real-project-checks.ts`. It checks last that the frames sent no request but a
  GET.
- `machine-deployments-real.tests.ts` compares the pages of the
  MachineDeployments and of the MachineSets and the details of the
  MachineDeployment of `freelens-capi-md` with what the tools of the project
  read through the scripts (SPEC-0009, "With the real project"): their rows with
  what `kubectl get ... --output wide` prints, whose table of the
  MachineDeployments has two columns AVAILABLE, the condition and the count,
  told apart by their place; and the section Rollout with the MachineSets that
  `clusterctl describe cluster --show-machinesets` prints; each side read again
  until they agree, five minutes at most. What it compares are functions of
  `real-project-checks.ts`. Then, its one write, a rollout: it starts it with
  `clusterctl alpha rollout restart` through the scripts and follows it, with
  the page and the details open and no reload, to its end, ten minutes at most,
  against what kubectl reads: Rolling out with its duration, the new MachineSet
  Current with the next revision, the old one Old and then gone, the counters,
  the Machines of each under its chip, for which it leaves the details once and
  opens them again, and Idle. Each read of the page stands between two reads of
  kubectl and has to agree with one of them, within a minute; a state that lasts
  seconds is never waited for, but the case fails when no read met Rolling out
  with both MachineSets. At the end of the case, also when a check failed, it
  waits, ten minutes more at most, for no `RollingOut` `True`, every Machine up
  to date and available, one MachineSet, and the Cluster Healthy in its row. The
  rollout is not undone: it leaves two other workers and another MachineSet than
  those that it found. Around it, it opens the window of the watches that a
  change of the network aborts (`expectNetworkChange`). Last, it checks that the
  frames sent no request but a GET, to any group, but `POST /api/metrics`; with
  `TEST_PLANT_WRITE` it patches a label of the MachineDeployment from the frame,
  which that check sees and its end removes, and with
  `TEST_PLANT_FAILED_ROLLOUT` a check fails once the rollout is sent, and the
  case logs the wait of its end.
- `machine-pools-real.tests.ts` compares the page of the MachinePools and the
  details of the pool of `freelens-capi-mp` with what the tools of the project
  read through the scripts (SPEC-0010, "With the real project"): its row with
  what `kubectl get machinepools` prints with a jsonpath
  (`machinePoolDifferences` of `real-project-checks.ts`); the count of the
  section Machines, and the page of the Machines under the chip of the pool,
  with the Machines under the row of the pool in `clusterctl describe cluster`,
  and the kind that it names with `status.infrastructureMachineKind` of its
  DevMachinePool (`poolMachinesDifferences`); and its health, Unhealthy with an
  issue of its Machine (`poolHealthProblems`); each side read again until they
  agree, five minutes at most. Then, its one write, a scale: it sets the
  replicas of the pool in the topology of the Cluster to 2 through the scripts,
  waits, five minutes at most, until the row, with no reload, and kubectl both
  say 2 asked, 2 current, two node references and two Machines under the same
  names, and never waits for Scaling up, which passes in seconds: at each read
  it hovers the cell Replicas, then reads the Activity and the open tooltip in
  one call in the page, and Scaling up must be there when, and only when,
  Current is below Desired (`scaleOfRow`). At the end of the case, also when a
  check failed, it sets the replicas back to 1 and waits, ten minutes at most,
  for one replica, one Machine that is not deleting, one node reference and
  nothing of the pool left deleting; it may leave another Machine and another
  Node than those that it found. Around the scale it opens the window of the
  watches that a change of the network aborts (`expectNetworkChange`), as the
  session of the Machines below does. Last, it checks that the frames sent no
  request but a GET, to any group, but `POST /api/metrics`; with
  `TEST_PLANT_WRITE` it patches a label of the pool from the frame, which that
  check sees and its end removes, and with `TEST_PLANT_FAILED_SCALE` a check
  fails once the scale is sent, and the case logs the wait of its end.
- `machines-real.tests.ts` compares the page of the Machines and the details
  of a Machine with what kubectl reads through the scripts (SPEC-0008, "With
  the real project"): the Machines of `freelens-capi-md` and of
  `freelens-capi-mp` in the list and in their details are those that
  `kubectl get machines --output wide` prints, at `v1beta2`, each cell read by
  the column that the header names, with their Clusters, Nodes, addresses,
  provider IDs, OS images, phases and versions (`wideMachines` and
  `machineDifferences` of `real-project-checks.ts`); the row Expiry of the
  Certificates section of the control plane Machine of each Cluster is the time
  of the annotation `machine.cluster.x-k8s.io/certificates-expiry` of its
  KubeadmConfig, which the scripts read with a jsonpath of that annotation
  alone, never the object, N/A while a KubeadmConfig holds none, which that of
  `freelens-capi-md` must hold (`certificatesDifference`); each side read again
  until they agree, five minutes at most. The page with its parameter
  `cluster` naming `freelens-capi-md` lists the Machines that kubectl prints of
  that Cluster and none of `freelens-capi-mp`, which shares its namespace, the
  one check that tells the filter of P2 by Cluster from a filter by namespace,
  since each fixture set holds one Cluster in its namespace. Then, its one
  write, the deletion of
  a worker of the MachineDeployment of `freelens-capi-md`, the first by name of
  its two Running workers, with its details open: it gives the Machine the two
  hooks of the scripts, `PRE_DRAIN_HOOK` and `PRE_TERMINATE_HOOK` of
  `e2e/scripts/states.mts`, deletes it with `--wait=false`, reads the stage of
  the pre-drain hooks in progress and every later stage not yet, removes the
  first hook, reads the drain done with its start, the same instant that the
  scripts read in `status.deletion.nodeDrainStartTime`, the volumes done and
  the stage of
  the pre-terminate hooks in progress, removes the second, and reads that the
  Machine is gone, which the details say, and that its replacement is listed
  and Running, with `Available` of the Cluster and the available replicas of
  its MachineDeployment as before the deletion, then the list and the details
  of the replacement. The hooks make each stage last until the session has read
  it: a minute for each reading, three for the Machine to go once its last hook
  is removed, ten from the deletion for the replacement, fifteen for the case,
  and it logs the seconds from the deletion to each reading. It removes both
  hooks at the end of the case, also when a check failed, if the Machine is
  still there, and its end tries again when that failed; when a check failed
  once the deletion was sent, the end of the case then waits, with its window
  of the network open, within the same ten minutes, until the workers are
  Running and the Cluster reports what it reported before, and logs what it
  found, the failure of the check staying that of the case; it leaves a worker
  of
  a new name, with
  its infrastructure machine, its bootstrap object and its Node, and nothing
  else. The development provider makes each Machine a container of the machine
  that runs the session, so the deletion and the replacement change the network
  interfaces of that machine, and Chromium aborts the watches that the frame
  has in flight with `net::ERR_NETWORK_CHANGED`, which the client of the host
  connects again: the session leaves out of the errors those alone, a request
  of the frame of that cluster that was a GET, under the prefix of the API of a
  cluster, with `watch=1`, logged by Chromium from the deletion to the reading
  of the replacement (`expectNetworkChange` of the session of the app,
  `isExpectedNetworkChange` of `expected-refusals.ts`), logs how many it left
  out, none where the network does not change, and reads the list and the
  details of the replacement after that window; a list or a get that fails so,
  a watch of another frame or of the root window, and one outside the window
  count. Last, it checks that the frames sent no request but a GET, to any
  group, but `POST /api/metrics` (`writesOfAnyGroup`); with `TEST_PLANT_WRITE`
  it patches a label of the control plane Machine of `freelens-capi-md` from
  the frame, which that check sees, and its end removes the label through the
  scripts; with `TEST_PLANT_NO_CLUSTER_FILTER` it opens the page with no
  parameter `cluster`, and the check of the filter fails on the Machines of the
  other Cluster; with `TEST_PLANT_FAILED_STAGE` a check fails with the worker
  held at its first hook, and the case logs the wait of its end. A case after
  that of the deletion, which writes nothing, opens the MachineSet that owns the
  replacement at its node in the tree and waits, a minute at most, for its event
  `SuccessfulCreate` that names the replacement, from `machineset-controller`
  (SPEC-0017, "With the real project"); with `TEST_PLANT_REPLACEMENT_EVENT` it
  looks for the name of a Machine that nothing created, and fails.
- `actions-real.tests.ts` makes through the scripts, in `freelens-capi-md`, a
  MachineDeployment and a MachineSet of 0 replicas of which the topology says
  nothing, scales each from its view to 1 and back to 0, and reads with `kubectl`
  that the project followed and that the rest of the spec, the number included
  once it was asked for, stayed as written (SPEC-0018, "Tests"). It checks last
  that the requests of the frame that are no GET are those that its steps name,
  and its end deletes the two objects, also when a check failed.

### The steps of the pause of a Cluster

Pause and Resume are steps of the two sessions of the actions, and one of the
restricted session. They are in modules of their own, which those sessions call:
`pause-steps.ts` for the cluster of the definitions, `pause-real-steps.ts` for
the real project, and `pause-checks.ts`, the checks on plain data that both use
and that `test/pause-checks.test.ts` proves without a cluster (SPEC-0019,
"Tests"). Each step names every request of the frame that is no GET, the PATCH
by its path and its body, and `kubectl` reads the object back.

On the definitions, where no controller and no webhook of the project runs:

- a Pause from the list by the mouse and from the root of the tree by the
  keyboard alone: `spec.paused` is `true` and the rest of the spec is as it was,
  the toolbar turns to Resume, and every object is under "Not yet", until
  `kubectl` writes the condition `Paused` in the status of one, which the row
  then counts (D1);
- a Resume of both forms from the panel in the details of the host, with one
  PATCH after which neither is there; and a pause that somebody else changes,
  while the confirmation is open and while its PATCH is on its way (D2);
- the name to type, for a field that `kubectl patch --field-manager=clusterctl`
  wrote and for a Cluster that is being deleted: one wrong letter keeps the
  button off, and nothing changes (D3);
- a policy that refuses the pause, whose sentence stays in the confirmation with
  nothing written; and, in the restricted session, the words for a user who may
  not patch the Clusters (D5).

On the real project, where each wait has its limit:

- a Pause stops every kind that the field reaches: a MachineDeployment that is
  scaled makes no Machine for a minute, and a Machine that is deleted stays;
  the Resume names both, and then they go on (R1);
- the annotation alone leaves the machines running, a deletion included; one
  Resume takes away both forms; and a deletion that has begun, held by a hook of
  the step, waits through a pause and ends after the resume (R2).

What no session tries: a resume in the middle of a `clusterctl move`, which
takes two management clusters, and a Cluster whose ClusterClass is gone, whose
refusal was measured by hand (SPEC-0019, "Notes and deviations").

### The steps of the pause of the rollouts

Pause rollouts and Resume rollouts, of a MachineDeployment, are steps of the same
sessions, in modules of the same form: `rollout-pause-steps.ts` for the cluster of
the definitions, `rollout-pause-real-steps.ts` for the real project, and
`rollout-pause-checks.ts`, which `test/rollout-pause-checks.test.ts` proves
without a cluster (SPEC-0019, P7).

On the definitions, each with the field put back at its end (D4):

- a Pause of the MachineDeployment of `healthy`, which a topology owns, from its
  page: one PATCH, the row "paused by spec.paused" with the focus on "Resume
  rollouts", the rest of the object as it was, and its Cluster at the same
  version;
- a Resume of the paused one of `rollout-states`, from its node in the tree: the
  field is gone, with no `false` in its place;
- a Resume that names another tool that wrote the field last, which `kubectl`
  plays, and whose field goes while the confirmation is open: nothing is left to
  do, and nothing is sent.

In the restricted session case 65, on the same object as Restart rollout and
under the same access, reads that the confirmation of Pause rollouts names the
permission and keeps its button off, with no PATCH (D5).

On the real project (R3), on a MachineDeployment of its own under a
MachineHealthCheck of its own: with the rollouts paused a change of its template
makes no MachineSet for a minute, while `RollingOut` is `True`; a scale from 1 to
2 makes a Machine; and a Machine marked for remediation is still there a minute
later, with `OwnerRemediated` `False`, whose reason the step logs. The Resume then
replaces them all.

### The steps of the restart of a rollout

The steps of SPEC-0020, "Tests", are in one module,
`integration/__tests__/actions-restart.ts`, and what they decide is in
`actions-restart-checks.ts`, as pure functions with unit cases
(`test/actions-restart-checks.test.ts`). A session gives them its application,
its frame, the requests that it records, `kubectl` and a way to hold a request.
At the end of each step the requests of the frame that are no GET are exactly
those that it names, whole, and `kubectl` reads the object back.

- **`restartSteps`**, on the cluster of the definitions, where no controller
  runs, on the objects of `without-topology`, `rollout-states` and `paused`:
  - the date (D1): a MachineDeployment with no date restarted from its page,
    then again from its node in the tree by the keyboard alone, with the `Date`
    of the frame moved 10 minutes ahead by the step: the date is within 5
    seconds of the `time` that `managedFields` gives its write, the rest of the
    spec is as it was, one notification comes, and the row stays at "0 of 2
    Machines created since";
  - the names (D2): that of a control plane of one, which is then restarted, and
    that of a MachineDeployment of 1 replica with `maxSurge` 0, each with one
    letter wrong first;
  - the button that is off (D3): a paused Cluster, rollouts paused by
    `spec.paused`, a date ahead, 0 replicas, each with its words; and a Cluster
    paused while the confirmation is open;
  - the date that moves (D4): written by another client while the confirmation
    is open, then "Go on", and while the PATCH is on its way, which then writes
    nothing; and a policy that refuses the date, with its sentence.
- **`restartWithoutPermission`** (D5), which case 65 of the restricted session
  calls, whose identity reads everything and may patch nothing: the confirmation
  names the permission, its button stays off, and no PATCH is sent.
- **`realRestartSteps`**, on the real project, followed with the view open and
  no reload, against what `kubectl` reads every second:
  - the MachineDeployment of `freelens-capi-md` (R1), 5 minutes at most: one new
    MachineSet, every Machine with another uid, the count of the row up to all and
    never back, never fewer Machines available than its strategy allows, Rolling
    out gone, and the date and the strategy still there after the topology wrote
    the object twice more;
  - its control plane of one member (R3), 10 minutes at most: the name typed,
    two Machines, then one with another uid, and the Cluster `Available` at the
    end. The Cluster can read as not available meanwhile, with its API server
    answering, so the step does not compare it before.

The restart of a part whose date the topology of its Cluster sets has modules of its
own: `restart-topology-steps.ts` for the cluster of the definitions,
`restart-topology-real-steps.ts` for the real project, and
`restart-topology-checks.ts`, which `test/restart-topology-checks.test.ts` proves
without a cluster.

- **`restartTopologySteps`** makes the objects of `healthy` in a namespace of its own,
  `freelens-capi-actions-restart`. `kubectl` gives the topology its date, and no
  controller runs, so the object never gets it and the line of the row on the date
  that the topology asks stays. Each case starts from the spec of the file:
  - the date in the topology (D2), of the MachineDeployment, then of the control
    plane of one, whose name is typed with one letter wrong first: one PATCH of the
    Cluster, with the name of the entry tested for the first, and the object at the
    same version;
  - the date that changes while the confirmation is open, then "Go on", and the entry
    that moves in its list, which the PATCH follows to its new index, with a pause of
    the topology that begins and ends meanwhile (D4);
  - the button that is off (D3): a Cluster paused by its annotation, and a date ahead
    in the topology alone;
  - the date taken out of the topology while the confirmation is open, which then
    writes nothing, and put back; and last the Cluster deleted under it.
- **`realRestartTopologySteps`** (R2), on `freelens-capi-md`: `kubectl` gives the class
  of its MachineDeployment a strategy that is not the default, `maxSurge` `30%`, since a
  default that is lost comes back by itself. Then it gives the entry of that
  MachineDeployment a date, which starts a rollout, and once the first new Machine is
  there the view restarts it. The confirmation counts what that rollout has made, the
  PATCH is of the Cluster, the date reaches the MachineDeployment, every
  Machine that was there at the click is replaced within 5 minutes, those new ones
  included, and the strategy of the class stays as it was. Then the date is taken out of
  the topology, the MachineDeployment loses it too, and the Machines stay the same. Last
  the class loses the strategy again.

On a workstation, on 2026-12-30, that restart was over 118 seconds after the click,
and the strategy of the class was as before (SPEC-0020, "Notes and deviations").

### The steps of the deletion of a Cluster

The deletion of a Cluster has steps in the two sessions of the actions and one
in the restricted session (SPEC-0026, "Tests"). They are in modules of their
own, which those sessions call: `deletion-steps.ts` for the cluster of the
definitions, `deletion-real-steps.ts` for the real project, and
`deletion-objects.ts`, the objects that they make, the requests that they name
and the reading of a stage, which `test/deletion-objects.test.ts` proves without
a cluster. Each step names every request of the frame that is no GET, the DELETE
by its path, its empty query and its body, with the policy and the uid, and
`kubectl` reads the object back; on the definitions it names the lists of the
Nodes too, one for each confirmation.

On the definitions, where no controller and no webhook of the project runs, a
Cluster with its finalizer stays, being deleted, until the step takes the
finalizer away. The garbage collector of Kubernetes does run, so each step that
deletes one has a Cluster of its own:

- from the page by the mouse, with every line of the confirmation and one wrong
  letter that keeps the button off, and from the root of the tree by the
  keyboard alone, after which the focus is on the bin: one DELETE each, "none
  written yet" as the stage while the finalizer is there, and no row once it is
  gone (D1);
- the bin off, with why, for each form of the pause and for a Cluster that is
  being deleted, whose stage the details show; a press opens nothing (D2);
- the management cluster: the Node of the run marked as a machine of the Cluster
  warns, a Machine with the provider ID of that Node beside the mark refuses,
  with no field for the name, and the Machine alone warns (D3);
- another tool that also wrote the Cluster; what can hold it, a class that is
  not there, a part that is paused and a hook of a Machine; and a Cluster with
  no finalizer, which the DELETE removes at once (D4);
- a Cluster made again under its name, while the confirmation is open and while
  the DELETE is on its way, which stays; one that somebody pauses while the
  confirmation is open; the sentence of a policy that refuses the DELETE; and a
  DELETE that was applied and whose answer was a 500, which is told as accepted
  and sent once (D5).

Case 66 of the restricted session, after its case 7, opens the confirmation as
an identity that lists the Clusters and may not delete them, nor list the Nodes
or the Machines: it says each of the two reads that failed, and why the button
is off (D6).

On the real project each step makes a Cluster of its own, of the class of
`freelens-capi-md`, with one control plane Machine and one worker, and waits
until both run:

- the stages that the details show, read twice a second beside those of
  `kubectl`, come in the order of the project; at the end no object with the
  label of the Cluster, no Secret and no container of it is left, and the class
  and the Clusters of the environment are as they were (R1);
- the confirmation names a hook that the step put on the worker, the deletion
  waits for it and the details name the Machine; without the hook it goes on
  (R2).

The order is checked for every stage that was seen, and the first two must be
seen: the last ones can be shorter than the time between two reads. Each of the
two steps ends within 19.5 minutes: 8 to make its Cluster, 4 for its deletion
and 4 for that of its end after a failure, 1.5 for the garbage collector and 2
for the views.

The walk of the pass opens the confirmation too, from the details of the Cluster
of `without-topology`, types nothing there and leaves it with Escape; its
keyboard path judges the focus of the bin in the details over the page and at
the root of the tree.

What no session tries: the deletion of the management cluster itself, after a
`clusterctl move`, which D3 stands for with the marks that such a move leaves.

### The steps of the deletion of a Machine

The deletion of a Machine (SPEC-0021, "Tests") is tried by steps in modules of
their own, which three sessions call: `machine-deletion-steps.ts` holds those of
the session of the actions on the definitions and that of the restricted
session, `machine-deletion-real-steps.ts` those of the session of the actions on
the real project. What they read and decide with no cluster, their objects, the
policy, the two requests of a deletion and the conditions that a step writes, is
in `machine-deletion-checks.ts`, which `test/machine-deletion-checks.test.ts`
tests against the files of the fixtures.

On the definitions the steps make, in the namespace `freelens-capi-machines`,
the objects of `healthy`, `without-topology`, `machine-pools`,
`control-plane-single`, `control-plane-remediating`, `health-check-states` and
`kamaji-healthy`, from their files; an object that two of them name comes from
the first. No controller of the project runs there, so a deleted Machine keeps
its finalizer, and its `deletionTimestamp` is the proof:

- **A worker goes** (D1): from its page by the keyboard alone, and from its node
  in the tree by the mouse. With one letter of the name wrong the button stays
  off; then the question about the permission and one DELETE leave, whole; one
  notification comes, the details stay open and say Deleting, and the icon is
  off. The words for the instance of a MachinePool, for a Machine that nothing
  owns and for a worker under a control plane of Kamaji are read in confirmations
  that are cancelled.
- **A control plane keeps what it needs** (D2): the icon is off on the only
  member of a Cluster, and Enter on it opens nothing; with three members, one of
  them with its etcd `False`, it is off on a healthy one, whose reason names that
  member, and on on that member. While the confirmation of that one is open,
  `kubectl` writes the etcd of another `False`, then `Unknown`: the button goes
  off, then on with a warning. Once that member is deleted, `kubectl` writes its
  `Deleting` as at the last hook, and the page, the tree and the details of the
  host say that its control plane holds it.
- **Refused, or another one** (D5): a ValidatingAdmissionPolicy that refuses the
  deletion of one Machine of that namespace, whose sentence the confirmation
  shows with the name still typed; and the Machine made again under its name,
  once while the confirmation is open, when no DELETE leaves, and once while the
  DELETE is on its way, when the API server answers 409 and the new one stays.

Case 67 of the restricted session, after its case 17, opens the confirmation as an identity that
reads the Machines and may not delete them: it names the permission, its button
stays off, and the frame sends the question about it and no other request that is
no GET.

On the real project (R1, R4) a worker of `freelens-capi-md` is deleted from the
tree, where one view shows it and its MachineSet: the steps wait until its uid is
gone and the new Machine is Running, never see two new ones at a time, and read
Replacing on the MachineSet and "It is already being deleted." on the icon in the
seconds between. The Machine of the pool of `freelens-capi-mp` is deleted from
the page, and what its provider then does goes to the log as a fact, with
nothing asserted of it. The icon is off on the only control plane Machine of
`freelens-capi-md`; then `kubectl` takes the topology to three, one member is
deleted, held by a pre-drain hook of the step while the icon of the two others is
read, off with its name, and the hook comes off. The case ends when three members
run and `EtcdClusterHealthy` is `True`, and takes the control plane back to one,
also after a failure.

The keyboard path of the walk of the pass expects the icon Delete as a stop of
Tab in the details of a Machine, on its page and at its node in the tree, on or
off.

### The steps of the marks of a Machine

The three marks of a Machine (SPEC-0021, "Tests") are tried in the same way, by
steps that the same three sessions call: `machine-marks-steps.ts` holds those of
the session of the actions on the definitions and that of the restricted
session, `machine-marks-real-steps.ts` those of the session of the actions on
the real project. Their objects, the requests of a mark and what is read back of
the annotations are in `machine-marks-checks.ts`, which
`test/machine-marks-checks.test.ts` tests against the files of the fixtures.

On the definitions the steps make, in the namespace `freelens-capi-marks`, the
objects of `healthy`, `without-topology`, `machine-pools`,
`control-plane-remediating` and `health-check-states`, from their files, and a
health check of their own of the two workers of `without-topology`, which no
check of that state watches. No controller of the project runs there, so nothing
acts on a mark, and the annotations that `kubectl` reads back are the proof:

- **Each mark, set and taken off** (D3), from the menu in the details over the
  page: on a worker with no annotations at all, where the PATCH that sets one
  adds the whole map, and on a member of a control plane that has two, which
  stay as they were. Each time the question about the permission and one PATCH
  leave, whole, one notification comes, and the focus is back on the button of
  the menu. Force remediation asks for the name, and so does Mark to go first on
  that member, whose control plane is removing Machines; with one letter wrong
  the button stays off. A mark that `kubectl` set as `another-tool` has the name
  of that manager in the confirmation that takes it off.
- **Somebody else meanwhile** (D3): `kubectl` sets the mark, then takes it off,
  while the confirmation is open: it says so, its button goes off, and no PATCH
  leaves.
- **Escape** (D3) in the open menu closes it and leaves the details open, and
  the next one closes them.
- **The row Marks** (D3), with a line for each of the three, on the page, in the
  tree and in the details of the host, which have no menu. The line of a forced
  remediation says that no health check acted on it yet, until `kubectl` writes
  the verdict of one, with its reason.
- **An item that is off** (D4), its reason read by the keyboard, and Enter on it
  sends nothing and leaves the menu open: Force remediation on the instance of a
  MachinePool, first with no health check that watches it, then with one that
  the step makes; and on the Machine that skips its remediation.
- **One too many** (D4): Force remediation on a healthy target of
  `at-the-bound`, whose confirmation says that the check then starts no
  remediation at all; one PATCH.

Case 69 of the restricted session, after its case 67, opens the confirmation of
Mark to go first as an identity that may not write a Machine: it names the
permission, its button stays off, and the frame sends the question about it and
no other request that is no GET.

On the real project (R2 to R4), on the Machines of `freelens-capi-md`. With two
healthy workers and no mark the first by name goes at a scale down: the step
marks the last to go first, `kubectl` takes the MachineDeployment to one in the
topology of the Cluster, and the marked one is gone and the other is there; then
back to two. A worker that a pre-drain hook of the step holds has its
remediation forced: `kubectl` reads `HealthCheckSucceeded` `False` with
`HasRemediateAnnotation`, `Ready` and `Available` `False`, and `OwnerRemediated`
with `MachineDeleting`, which the details show too, and the row Marks no longer
says that no check acted. The hook off, another Machine takes its place. The
health check declares the Machine unhealthy some 0.2 seconds before its owner
deletes it, and the activities of a Machine that is being deleted name the
deletion alone, so no step waits to see Remediating. Another worker is skipped:
its name leaves the targets of its health check, Force remediation is off on it
meanwhile, and once it is no longer skipped its name is there again. With one
control plane Machine, Force remediation is off on it, with its words. Each step
takes its marks and its hook off, and gives the number back, also after a
failure.

The walk of the pass opens the menu once, over the details of the Machine of
`health-check-states` that skips its remediation, presses no item, and leaves it
with Escape, which must leave the details open. Its keyboard path expects the
button of the menu as a stop of Tab beside the icon Delete.

### The steps of the kubeconfig of a workload cluster

They are steps of the sessions of the actions and of the restricted session, in
modules of their own that each session calls in one line (SPEC-0022, "Tests").

- **On the definitions**, `integration/__tests__/kubeconfig-steps.ts`. The steps
  make a Cluster of their own, a copy of that of `without-topology`, and the
  Secret of its kubeconfig, which leads back to the same kind cluster with the
  token of a ServiceAccount: so the entry connects with no controller. In order:
  what Add refuses, a Secret that is not there, a command, which does not run, a
  file and a missing `value`, with nothing kept (D3); Download, over a file that
  others could read, with the dialog closed, into a folder with no right to
  write and, on Linux, into `/dev/full` (D4); Add from the page by the keyboard
  alone, and Open; Remove and Add from the node of the tree (D1); Update to a
  certificate of 20 days, which `openssl` signs, then back to the token, with a
  preference that is kept, and the extension turned off and on (D2, D5); the
  search of the token (D6); and Settings and Remove in the menu of the catalog,
  once the Cluster is gone (D5).
- **As an identity that reads no Secret**,
  `integration/__tests__/kubeconfig-restricted-steps.ts`: the confirmations of
  Add and of Download name the missing permission and stay off, and nobody asks
  for the Secret (D6).
- **On the real project**, `integration/__tests__/kubeconfig-real-steps.ts`, on
  Linux with Docker Engine alone, where the address of the workload cluster
  answers, and skipped elsewhere: `freelens-capi-md` is added and opened, and
  shows the Nodes that its Machines name (R1); its Secret is deleted, the
  control plane writes it again, and Update brings the new certificate (R2); the
  downloaded file has the bytes of the Secret, and `kubectl` lists the Nodes
  with it (R3).

**The main process.** No frame sends the GET of the Secret, so the steps count
it in the log that `FREELENS_MAIN_LOG` names, where the client of the host
writes each request at the level `debug`: Freelens dev must run with
`LOG_LEVEL=debug`, started in the folder `freelens` of its checkout, since the
script at the root of the checkout does not pass that variable on. With `CI` set
a log without that level fails the steps; otherwise they count nothing. The
dialog of the system is stood in for in the main process, through the inspector
that Freelens dev opens and whose address its log holds, and the real one is put
back after each use (`main-process.ts`). The profile must be on the machine of
the tests, which read the files that Freelens keeps.

**The search of a credential** reads every file of the profile, the log of the
main process and the console of the frames. The copy is its control: it must be
the one file found. The ends of a PEM and of a token are the same for many, so
the search takes a piece of the middle, as it is and in base64
(`kubeconfig-objects.ts`). It does not see a text that Chromium compressed in a
file of its own. A comparison gives the names of the fields that differ and the
paths of the files, never a value. `TEST_PLANT_KUBECONFIG` writes the token in
the log of the main process, and that step fails.

### The steps of the way to a Node

The way from a Machine or a MachinePool to its Node, and back (SPEC-0023,
"Tests"), has no session of its own: its steps run in the session of the
actions, on the definitions, and in that of the actions on the real project.
They are in modules of their own, which each session calls in one line:
`integration/__tests__/node-visits.ts` and `node-visits-real.ts`, with the
objects that they make in `node-visits-objects.ts`, the readers of the button,
of its line and of the section on a Node in `node-visits-page.ts`, and what they
decide in `node-visits-checks.ts`, tested with no app by
`test/node-visits.test.ts`.

On the definitions, where no controller runs, the kind cluster plays the
management cluster and the workload cluster at once:

- **D1**: a Machine of the steps names the Node of the kind cluster, with its
  provider ID, its machine ID and its system UUID. By the keyboard alone, the
  name opens the Node in the same frame, and the section "Cluster API" of the
  Node opens the Machine again, with one GET for each press.
- **D3**: a Node with no annotation, or with one of the two of its Cluster, has
  no section; an annotation that is no name is text and no button; a Node of a
  MachinePool has its row, there and back.
- **D2**: a second entry of the same cluster, `freelens-capi-no-nodes`, of an
  identity that may read no Node, plays the management cluster. From its frame
  the name opens the Node in the entry of the kind cluster, with the frame of
  that one loaded and not. A Machine with another provider ID opens nothing, and
  its line says which field differs. With the entry of the kind cluster
  disconnected nothing opens, the line has the words of the API server and the
  advice, and that entry stays disconnected. Outside CI these cases are skipped,
  with a warning, without the folder of `TEST_RESTRICTED_KUBECONFIG_FOLDER`.

D1, D2 and D3 count the GETs of the search, with the cluster of each, in the log
of the main process: in D1 none before the press, and in each those of the
search after it. Freelens writes them at level debug alone, so Freelens dev
needs `LOG_LEVEL=debug` for them. Without them the count fails with `CI` set,
and is left out with a warning otherwise. `TEST_PLANT_NODE_GET` plants a GET
before the press of D1, which the count must see.

With the real project:

- **R1**: `freelens-capi-md`, added to Freelens from its Cluster: the question
  before it is connected, "Connect and open", the way back, then the Node with
  no question, whose `uid` is the one that `kubectl` reads by its provider ID;
  and a Node of each of the two workload clusters while both are connected. The
  button of SPEC-0022 adds the cluster, whose question about the Secret is the
  one request of these steps that is no GET, and the end removes it.
- **R2**: `freelens-capi-mp`, added by hand, so with no label: from its
  MachinePool to its Node, and back, to the Machine of that Node when the
  project gave it one, else to the pool.

Both need `TEST_WORKLOAD_KUBECONFIG_FOLDER`, a folder outside the repository
that the profile of Freelens dev syncs; without it they are skipped with a
warning, and fail with `CI` set.

### The code that the sessions share

The code the sessions share is in `integration/__tests__/extension-helpers.ts`:
connecting to the app with the error collector, installing the extension,
connecting and disconnecting the kind cluster, opening the lists of the host,
kubectl, and the selectors; the name of the extension, the address of its
pages and the entry of the sidebar that a navigation to one of them waits for
are in `extension-pages.ts`, as pure functions. The Extensions page lists the
installed extensions as cards, in the tab that `/extensions/installed` opens,
since `/extensions` alone opens the tab that was open last. The helpers take the
card of an extension by its test id and by its heading, which shows the package
name, or, for an extension with a name of its own in the marketplace, that name,
with the package name in the `title` attribute of the heading; the helpers match
either. An install ends on the status of the card: Enabled, or a failure with
the text of the card when it reads Incompatible or Failed to load. The installed
version, which the pill of the card shows with the one of an update after it,
and the mark of the provenance are read by the pure functions of
`extension-cards.ts`. The sessions of the tree share
`tree-page.ts`, which opens the page and reads and records what it draws,
`tree-outline.ts`, which reads the rows from the DOM, with a function that the
page test runs in jsdom too, and gives their outline, `tree-checks.ts`, what
they decide as pure functions, and `tree-expectations.ts`, what they expect,
written by hand; the session of the tree makes its large Cluster with
`large-cluster.ts`. `add-on-objects.ts` makes the ClusterResourceSets of
`add-on-states`, each in a state of its own, with their three Clusters and their
bindings, which the session of the ClusterResourceSets applies and removes and
the unit tests read too (SPEC-0014, "The fixtures"); that session works out what
it expects of them, and decides of what it reads, with
`cluster-resource-sets-checks.ts`, and shares with the restricted session
`cluster-resource-sets-page.ts`, the readers of the page and of its drawer.
`bootstrap-nodes.ts` reads the nodes of the bootstrap kinds and works out what
they must show from the files of `bootstrap-content`.
`health-checks-page.ts`, the readers of the pages and of the details of the
health checks and of the drain rules, one module for the two kinds, is shared by
their session, which decides with `health-checks-checks.ts` and expects what
`health-check-expectations.ts` writes by hand (SPEC-0013, P14), by the
restricted session, by that of the real project and by the walk.
`ip-address-expectations.ts` and `extension-config-expectations.ts` hold what the
session of the IP addresses and of the runtime extensions expects, and
`ip-addresses-checks.ts` decides of what it reads. The readers of its pages,
`ip-addresses-page.ts` and `runtime-extensions-page.ts`, over `list-page.ts`, are
shared with the restricted session, the session of the providers on the real
project and the walk, and the first with the session of the events.
`actions-page.ts`, the button Scale and the confirmation of an action by their
test ids, with the steps on them, is shared by the two sessions of the actions,
by the restricted session and by the walk, and `actions-objects.ts`, the objects
that those two sessions write and the requests that a step names, by the two and
by the restricted session. `creation-page.ts`, the form that creates a Cluster by its test ids, with the
steps on it, is shared by `creation-steps.ts`, by the restricted session and by
the walk, and `creation-checks.ts`, what those steps decide, by them and by the
restricted session. `provider-objects.ts` makes the objects of the session
of the providers,
`provider-expectations.ts` what it expects of them, with the list of the
providers of the definitions that the sessions of the overview and of the
controllers read too, and `providers-checks.ts` decides of what it reads.
`providers-page.ts`, the readers of the page of the providers and of its drawer,
is shared with the restricted session, the session of the real project and the
walk: that page draws the plain table of the host, every row at once, so
`list-page.ts` does not serve it and its rows are read under
`capi-providers-list` (SPEC-0016, "Notes and deviations"). The
session of the tree and the walk
of the pass share the case of the theme and the screenshot of the window,
`theme-shots.ts`, and the sessions of the walk share `pre-review-walk.ts`, its
readers and its loop over the entries of the catalog. The sessions of the
overview read `overview-expectations.ts`, which the unit tests of the functions
of the overview read too, and the session of the large management cluster makes
its set with `large-management-cluster.ts`. The session of the events, the
restricted session and that of the Machines on the real project share
`events-page.ts`, which reads the section Events of the extension and of the
host and records the requests for Events, those that failed with no answer told
apart; the session of the events writes and expects what `events-objects.ts`
gives, which makes the 501 warnings of the large Cluster too, and
`events-checks.ts` decides, as pure functions, of the rows, of the cells of the
tree and of the requests. The session of the Machines, the
cases of the restricted session on the page of the Machines, the session of the
Machines on the real project and the walk share `machines-page.ts`, the readers
of the page of the Machines and of the details of a Machine: they open the page
by its address, find a row by a search of its name once the search of the host
applies, read every row by scrolling the virtual list of the host, and read
each section of the details by its test id, each control that opens something
told by what it opens. What those readers do on the list of any kind, opening
the page, the search of a row, the scroll of the virtual list and the wait for
the details, is in `list-page.ts`, which takes the kind of the list, and which
`cluster-resource-sets-page.ts` calls too, with the readers of five pages more:
`machine-deployments-page.ts`, of the pages of the MachineDeployments and of the
MachineSets and of the details of each, one module for the two, which takes the
list, `machine-pools-page.ts`, of the page of the MachinePools and of the
details of a MachinePool, `control-planes-page.ts`, of the page of the control
planes and of the details of a control plane and of a
KubeadmControlPlaneTemplate, and `cluster-classes-page.ts`, of the page of the
ClusterClasses and of the details of a ClusterClass, which the session of each
of them, the cases of the restricted session on it, its session on the real
project and the walk share. `drawer-width.ts` gives a drawer a width by its
handle, for the sessions of the control planes and of the ClusterClasses, which
read the boxes of the tables of the details at several, and for those of the
health checks and of the IP addresses, which see that nothing scrolls the drawer
sideways at the least one. `cluster-topology-page.ts` reads the section Topology
of the details of a Cluster. The session of the MachineDeployments and of the
MachineSets decides with `machine-deployments-checks.ts` and expects what
`machine-deployment-expectations.ts` writes by hand, the rows that the unit
cases of the cells expect too, and that of the MachinePools decides with
`machine-pools-checks.ts` and expects what `machine-pool-expectations.ts` writes
by hand (SPEC-0010, P12), that of the control planes with
`control-planes-checks.ts` and what `control-plane-expectations.ts` writes by
hand (SPEC-0011), and that of the ClusterClasses with
`cluster-classes-checks.ts` and what `cluster-class-expectations.ts` writes by
hand (SPEC-0012, P15). The session of the Machines decides with
`machines-checks.ts`, which also gives it the rows that the model and the cells
of `src/common/views/` give the objects read back from the cluster
(`modelRows`), and expects what `machine-expectations.ts` writes by hand: the
names of the set of P9, the rows of the sets of `EXPECTED_MACHINES`, their
Statuses, in a table of their own, the default order of the list, and, of the
details, the tone of the time left of the certificates, the state of each stage
of a deletion and the lines of the Pods that hold a drain, which
`test/machine-expectations.test.ts` proves against the model, the cells and the
sections on the files of the sets. What a session decides of the requests of the
renderer, those that ask for something of `kamaji.clastix.io`, those that read a
Secret, those for a kind of Cluster API or of a provider at `v1beta1`, those for
the KubeadmConfigs, in one window or in several, and those for the `scale`
subresource, and of its watches, those that wait, those that are open, the
namespaces that they cover and whether the frame is quiet, for which
`untilQuiet` of `extension-helpers.ts` waits, is in `request-checks.ts`, the
fields that a session reads of a definition, with the jsonpath that asks kubectl
for them alone and not for the whole definition, with its schema, in
`definition-fields.ts`, the wait of a second load of a cluster frame for its
host, the limit of a step that a load does without and the watch of the shared
memory in `frame-recovery.ts`, the write of the search of a list of the host and
the wait for its row in `list-search.ts`, and the errors that a check of a
session gives, all of them or those that no check had, in `reported-errors.ts`,
each apart from the app, with unit cases. A session
writes such a search with `writeSearch` and never with a `fill` alone: a page of
the extension mounts its list again a moment after it opens, the new input of
the search takes back the search that the host keeps and takes the focus, and a
text that `fill` inserts just then lands after that search, so the list shows no
row (SPEC-0004, "Notes and deviations"). It finds the row of an object with
`waitForRow` and never by waiting for rows of that name alone: the search keeps
every row that holds the name in any of its words, as the class of a Cluster,
which may be in the namespace of another one. It takes the order and the start
of what is changing from the cluster and never from the offsets of the fixtures:
an activity starts at the creation of its object when its condition is older, and
the apply creates the sets seconds apart (SPEC-0012, "Notes and deviations"). No
name of these matches `*.tests.ts`, so Vitest does not collect them.
`integration/tsconfig.json` compiles the directory with Node and the DOM,
because the callbacks of `page.evaluate` run in the page, and with the types
of `@freelensapp/extensions`, which declare `globalThis.FreelensExtensionApi`
for them.

### The steps of the scaling through a topology

The scaling of the workers of a topology and of the control planes (SPEC-0018,
"Tests") is tested by steps in modules of their own, which three sessions run on
the app that they opened: `integration/__tests__/topology-scaling-steps.ts` in the
session of the actions and in the restricted one, and
`integration/__tests__/topology-scaling-real-steps.ts` in the session of the
actions on the real project. Their objects and their requests are in
`topology-scaling-objects.ts`, tested by `test/topology-scaling-objects.test.ts`,
and the readers of the button and of the confirmation are those of
`actions-page.ts`. Each step names its requests that are no GET, whole and in
their order, and one more fails it.

On the cluster of the definitions the steps make, in a namespace of their own,
`freelens-capi-actions-scaling`, the objects of `healthy`, `machine-pools` and
`control-plane-remediating` from their files, the Cluster and the
KamajiControlPlane of `kamaji-healthy`, and a Cluster and a KubeadmControlPlane of
3 with no topology. The Cluster of `healthy` gets an entry of the MachinePools with
the name of that of its MachineDeployment. No controller and no webhook of the
project runs there, so a number written in a topology never reaches its object, and
"which asks for" stays. Each case starts from the specs of the files, which it puts
back:

- **The number in the topology** (D1): that of a MachineDeployment from the row
  Desired of its page, from its node in the tree and, by the keyboard alone, from
  the table Parts, with the focus back on the button of that entry; that of a
  MachinePool; and that of a KubeadmControlPlane, after its dry run. Each is one
  PATCH of the Cluster, read back with every other field of the spec as it was, with
  one notification. An entry with no object has its button off, with its reason.
- **Another control plane** (D2): the KamajiControlPlane to 0, with its name typed.
- **The entry moves** (D4), while the confirmation is open, which follows it, and
  while the PATCH is on its way, which reads "Moved", and the next click writes the
  entry of that name. Its number changes, and "Use" takes the new one. It is taken
  away, before the request, from the details of the MachineDeployment and from the
  table Parts, and during it, and the entry of its name in the other list is never
  written.
- **A kubeadm control plane with no topology** (D6), from 3 to 1: one wrong letter
  keeps the button off, then the name, one PATCH of the object and no dry run.
- **The check of a control plane** (D7): a ValidatingAdmissionPolicy refuses 5
  members with the reason Invalid and 7 with Forbidden. The confirmation shows its
  sentence with the button off, and the Cluster and its control plane keep their
  version. An even number has its hint and leaves the button on.

The restricted session has one case, with no number of its own, after those of the
upgrade (D7): an identity that may patch the Clusters and not their control plane
reads "Not checked" with the permission, no dry run leaves, and its button is on.
It does not confirm.

On the real project the steps scale what the topologies made, and put every number
back, with `kubectl` when a case fails on its way:

- **The workers** (R1): the MachineDeployment of `freelens-capi-md`, then the
  MachinePool of `freelens-capi-mp`, one more and back, from the row Desired of
  their pages. `kubectl` reads the number in the Cluster, then in the object, then
  the counters and the Machines, and the view says the same with no reload. The pool
  is done when it counts the replicas, with the row Current: `freelens-capi-mp` has no
  network add-on, so none of them is ever available.
- **The control plane** (R3) of `freelens-capi-md`: 2 is refused by the check with
  the words of the project, and neither the Cluster nor the control plane has a new
  generation; then 3, and 1 again with the name typed, one member at a time, with
  the Cluster Available at each end; last, a number that `kubectl` writes on the
  control plane itself is seen put back. An annotation holds its controller, which
  would make a member and delete one, and the request with the number takes it off:
  the topology hears nothing of a control plane that is paused.

The steps wait for the counters and never for the activity "Scaling up", which
lasts about 3 seconds. Their limits are twice or more what was measured by hand on
2026-12-28: a new worker available in 38 to 56 seconds, the control plane from 1
to 3 in 101 seconds and back in about two minutes and a half. Those of the
MachinePool are the ones of `machine-pools-real.tests.ts`. The steps themselves, on
a workstation on 2026-12-30, saw one worker more after 41 seconds and gone
after 8, one Machine more of the pool after 13 and gone after 7, and
the control plane at 3 after 112 and back at 1 after 14.

### The steps of the upgrade of a Cluster

The button Upgrade of the details of a Cluster and its confirmation (SPEC-0025,
"Tests") are tested by steps in modules of their own, which three sessions run on
the app that they opened: `integration/__tests__/upgrade-steps.ts` in the session
of the actions and in the restricted one, and
`integration/__tests__/upgrade-real-steps.ts` in the session of the actions on
the real project. The readers of the button, of the form and of the plan are in
`upgrade-page.ts`, and the objects and the requests of the steps in
`upgrade-objects.ts`, tested by `test/upgrade-objects.test.ts`. Each step names
its requests that are no GET, whole and in their order, and one more fails it.

On the cluster of the definitions the steps make, in a namespace of their own,
`freelens-capi-actions-upgrade`, the objects of `healthy`, `machine-pools`,
`paused`, `upgrading`, `topology-deferred` and `topology-shared-class`, from
their files. No controller and no webhook of the project runs there: a version
that was written stays asked, so the steps prove the request, the words and the
plan of the view, and nothing of what the project does with them. Each case
starts from the specs of the files, which it puts back first:

- **One minor version** (D1), by the keyboard alone: one question as the
  confirmation opens, then the question about the control plane, its dry run and
  one PATCH. The version is read back with the rest of the spec, and the control
  plane, as they were; there is one notification, the section Topology says that
  the upgrade is on with both parts "not yet", and Upgrade is off with its
  reason.
- **The plan** (D2), read and left: two minor versions by the list of the class,
  with the names of the Machines behind their fold; a class that asks an
  extension, with no step and no dry run; workers that are a MachinePool, which
  their infrastructure provider replaces; the class of another namespace, read
  by one GET of it alone; and what can hold the upgrade or loses a choice of
  somebody else, a MachineDeployment under `OnDelete`, an entry that defers and a
  version that another tool wrote.
- **Off, with the reason** (D3): a paused Cluster, an upgrade that is on, entries
  that hold it, an entry with a version of its own, and a class that lists no
  later version. A press opens nothing and sends nothing.
- **What comes meanwhile** (D4): a pause and another version while the
  confirmation is open, and a pause while the PATCH is held on its way, which
  the API server then refuses.
- **Refused** (D5, D6): a ValidatingAdmissionPolicy refuses the version on the
  Cluster, then on its control plane, where the dry run says so and no PATCH of
  the Cluster is sent.

The restricted session has three cases (D7), with no number of their own: an
identity that may patch nothing reads the plan and which permission is missing;
one that may patch the Clusters alone reads that the control plane was not asked,
and its button can be turned on; and one that may not read the ClusterClass reads
that the steps are not known. None of them confirms.

On the real project the steps make the workload cluster of `pnpm e2e:upgrade
start`, `freelens-capi-upgrade`, at `workloadKubernetesUpgradeFrom` of the pins,
and wait until it is healthy:

- **Before** (R3): the confirmation checks the version with the
  KubeadmControlPlane, which accepts it and keeps its generation and its spec.
- **The upgrade** (R1): the confirmation asks `workloadKubernetesVersion`, and
  `kubectl` and the view, with no reload, are read until the project is done. The
  control plane is asked for the version before the MachineDeployment, each goes
  through "in progress", no Machine of before is left, `TopologyReconciled` is
  True and Upgrade is on again. The end of the last part can fall between two
  looks, so its "done" is not required. While it runs, a dry run of `kubectl`
  asks a lower version, then a third one, and both are refused with the words of
  the project (R3).
- **The plan of the project** (R2): the class gets a list of four minor versions
  more, and the Cluster the annotation of a hook that holds the start. The last
  version is asked in the confirmation, and the two `upgradePlan` of the status
  are the steps that it showed, with the stop of the workers at the third. The
  versions need not exist, since no Machine is made while the hook holds: the
  Machines and the versions of the parts are read again after half a minute.

The limits are about twice what a trial measured on 2026-12-28, 8 minutes for one
upgrade with one Machine of the control plane and one worker, 5.3 of them for one
slow join: 16 minutes for the upgrade, and 20 for the workload cluster to be
healthy, as in a capture. The containers come and go from the first step to the
last, so the watches of the frame that a change of the network of the machine
aborts are left out of the errors for that time. On a workstation, on 2026-12-30, the
workload cluster was healthy after 73 seconds and the upgrade took 135.

## The walk of the pass before a milestone review

The pass before a milestone review (SPEC-0007) opens every view of the milestone
in every state that reading alone reaches, checks what a script can check, and,
under its command, photographs what it opened and writes a report. It is the
walk on the cluster of the definitions, the walk on the demo cluster, and the
command `pnpm pre-review` that runs them on a workstation, with its report
(SPEC-0007, "The plan of the pull requests", "Notes and deviations"). Under the
command the walk takes the screenshots of each entry at the sizes of its run, in
CSS pixels, makes the check of the resize of a column on the page of the
Clusters, and appends a record of each check, measure and screenshot to the
folder of its theme. A screenshot is a page at rest (SPEC-0007, P12): the
pointer away, no tooltip open, the focus taken off the page and no element that
shows a focus outline, nothing that still moves, and the page and every element
that scrolls inside it at its top, each read back by `settle` of
`integration/__tests__/theme-shots.ts` in every frame that shows; but the
element that a screenshot keeps in view, below the fold of its page, which the
walk or a session scrolls into view, or the page itself, as the page of the tree
brings the selected node of its details, whose scrollers keep their scroll and
which is read back from its top to its bottom by what the page draws there, so
that a part of it that another element covers counts as outside the window. P12
lists those screenshots.

- **The catalog**, `e2e/scripts/pre-review-catalog.mts`, is data: one entry for
  each thing that the walk opens, by the registration that it belongs to, its
  place, its state, its cluster, how it is opened, the parts that must be
  there, the rules that apply to it, whether it depends on the window of the
  fixtures, and the screenshots that the command takes of it (P5). It opens the
  page of the Clusters with the namespaces of every state, the details of the
  Cluster and the tree of every state, the panel in the details of the host on
  `healthy`, `deleting` and `kamaji-healthy`, the trees that SPEC-0005
  photographed with every node expanded, the details of the nodes that the demo
  does not hold, the states that are not the happy one (P7), and the overview of
  SPEC-0006 with every Cluster of every state, the search of its list that
  matches nothing, and a namespace that holds no Cluster, which the pull request
  of its sessions added (P17). The pull request of the sessions of SPEC-0008
  added two places, the page of the Machines and the details of a Machine, and
  eighteen entries on the cluster of the definitions (`MACHINES_ENTRIES`): the
  page with no Machine, with a search that matches nothing, with the filter by
  the Cluster of `machine-states` and with every Machine of every state, the
  last at the three widths of a page; the details of a Machine that is not found and of an
  address that names none; the details of a Machine of `machine-without-node`,
  of `provisioning`, of `healthy` and of `deleting`, the references of the last
  two followed, and of the five Machines of `machine-states`, each with the
  section that it is opened for; the panel in the details of the host of a
  Machine of `healthy` and of the draining Machine of `machine-states`, from
  the list of the host for the Machines; and that draining Machine as a node of
  the tree, by the address of the tree; with seven on the demo cluster, the
  entry of the sidebar, the page in `default` and with the filter by
  `freelens-capi-md`, the details of a worker of each Cluster and of a control
  plane Machine, and the panel of that Machine, each Machine found by its
  Cluster and its role, since its name is new in every demo. The page is among
  the places opened on every state, through its one entry with the namespaces
  of every state. It lists the states that no walk reaches, each
  with the test that proves it, which its unit test reads. The cases of
  `src/renderer/index.test.tsx` read the twenty fields of the registrations
  from the extension that they build and fail on a field that the catalog does
  not know, on a registration with no entry and on an entry with no
  registration: a pull request that registers a view adds its entries. A
  registration that draws nothing on every cluster of the walk, as the panel of
  a Node with no annotation of a Cluster, is in `SILENT_VIEWS` of the catalog
  instead, with its reason and the session that shows it (SPEC-0023). The
  entries of the sidebar, which the walk opens on the demo cluster alone, and
  those of the overview there came with the second part, which leaves no view
  listed as pending. The page of the Machines, its entry of the sidebar and its
  panel in the details of the host were listed so by the first two pull
  requests of SPEC-0008, and left the list with the entries above.
  The pull request of the sessions of SPEC-0010 added two places more, the page
  of the MachinePools and the details of a MachinePool, and twenty entries on
  the cluster of the definitions: the page with no MachinePool, with a search
  that matches nothing, with the filter by the Cluster of `machine-pool-states`
  and with every MachinePool of every state, the last at the three widths of a
  page; the details of a MachinePool that is not found and of an address that
  names none; those of the pools of `machine-pools`,
  `machine-pool-without-machines` and `no-status` and of the eight of
  `machine-pool-states`, the Nodes of the pool of 30 opened to the last by the
  button of their section; the panel in the details of the host of the pool of
  `machine-pools`; the pool that scales up as a node of the tree; and the page
  of the Machines under the chip of the pool of `machine-pools`. On the demo
  cluster it added three: the entry of the sidebar, the page in `default`, and
  the details of the pool of `freelens-capi-mp`, found by its Cluster since its
  name is new in every demo, whose references the walk follows there alone. The
  page of the MachinePools is among the places opened on every state, and it,
  its entry of the sidebar and its panel are no longer listed as pending.
  The pull request of the sessions of SPEC-0012 added two places more, the page
  of the ClusterClasses and the details of a ClusterClass. On the cluster of the
  definitions (`CLUSTER_CLASSES_ENTRIES`): the page with every class of every
  state, with a search that matches nothing and with no ClusterClass; the
  details of the class of `healthy`, of the five of `topology-states` and of
  those of `topology-failed`, `topology-hook-blocked`, `topology-deferred` and
  `topology-pending`, of one that is not found and of an address that names
  none; the panel in the details of the host of the class of `healthy`;
  `topology-full` as a node of the tree; and the page of the Clusters under the
  chip of the class of `healthy`, with its namespace selected and with another
  alone. The entries that open the details of the Clusters of `upgrading` and of
  the sets of SPEC-0012, P15, already there, wait for the section Topology too
  (`TOPOLOGY_STATES`). On the demo cluster: the entry of the sidebar, the page
  in `default` and the details of `quick-start`. The page, its entry of the
  sidebar and its panel are no longer listed as pending.
  The pull request of the sessions of SPEC-0009 added four places more, the page
  of the MachineDeployments, that of the MachineSets and the details of each. On
  the cluster of the definitions (`MACHINE_DEPLOYMENTS_ENTRIES` and
  `MACHINE_SETS_ENTRIES`), for each page: with no object, with a search
  that matches nothing, with the filter by a Cluster, that of `rollout-states`
  for the MachineDeployments and that of `rolling-out` for the MachineSets, and
  with every object of every state; the details of one that is not found and of
  an address that names none. The details of the MachineDeployments of
  `healthy`, `rolling-out`, `scaling-up-held`, `scaling-down`, `remediation`,
  `paused`, `deleting`, `without-topology` and `no-status` and of the three of
  `rollout-states`; those of the old MachineSet of `rolling-out`, of the
  stand-alone ones of `machine-without-node` and of `health-check-states`, and
  of that of `no-status`; a panel in the details of the host and a node of the
  tree for each kind; and the page of the Machines under the chip of the
  MachineDeployment of `rolling-out`. On the demo cluster, for each kind: the
  entry of the sidebar, the page in `default`, and the details of an object of
  `freelens-capi-md`, found by its Cluster since its name is new in every demo.
  The two pages, their entries of the sidebar and their panels are no longer
  listed as pending.
  The pull request of the sessions of SPEC-0011 added two places more, the page
  of the control planes and the details that open over it, those of a control
  plane and those of a KubeadmControlPlaneTemplate, which share a drawer. On the
  cluster of the definitions (`CONTROL_PLANES_ENTRIES`): the page with the
  control planes of every state, with a search that matches nothing, with none
  and with the filter by the Cluster of `healthy`; the details of the control
  planes of `healthy`, `upgrading`, `deleting`, `machine-states`,
  `kamaji-healthy`, `control-plane-remediating`, `control-plane-single` and
  `control-plane-external-etcd`, of one that is not found and of an address that
  names none; the templates of `healthy` and of `machine-states`; the panel in
  the details of the host and the node in the tree of the control plane of
  `healthy`; and the page of the Machines under its chip. No entry opens a
  template that is not there, whose 404 the walk would count as an error: the
  session of the control planes does. On the demo cluster: the entry of the
  sidebar, the page in `default` and the details of the control plane of
  `freelens-capi-md`, found by its Cluster since its name is new in every demo.
  The page, its entry of the sidebar and the panel of the KubeadmControlPlanes
  are no longer listed as pending.
  The third pull request of SPEC-0014 added two places more, the page of the
  ClusterResourceSets and the details of a ClusterResourceSet. On the cluster of
  the definitions: the page with every set of every state, with a search that
  matches nothing, with no ClusterResourceSet and under the chip of a Cluster;
  the details of the sets of `healthy`, of `paused` and of `provisioning`, of
  one that is not found and of an address that names none; the panel in the
  details of the host; and a set as a node of the tree. The entries that open
  the details of a Cluster wait for the section Add-ons too. The fourth added,
  to the details of the nodes, those of the three KubeadmConfigs of the Machines
  of `bootstrap-content` and of its KubeadmConfigTemplate, and every entry of a
  KubeadmConfig, on the demo cluster too, waits for the sections Bootstrap data
  and Kubeadm configuration. On the demo cluster: the entry of the sidebar, the
  page in `default` and the details of
  `cni-kindnet`. The page and its entry of the sidebar are no longer listed as
  pending.
  The pull request of the sessions of SPEC-0013 added four places more, the page
  and the details of the health checks and of the drain rules. On the cluster of
  the definitions: each page with every state, under the chip of a Cluster and
  in its states that are not the happy one, a search that matches nothing among
  them;
  the details of checks of `health-check-states`, `paused`, `provisioning` and
  `remediation`, and of each rule; the panel of one object of each kind in the
  details of the host; the node of a check in the tree; and, at the place of the
  Machines, their page under each of the two filters of P8 and the details of a
  Machine with its rows Health checks and Drain rules. On the demo cluster: the
  two entries of the sidebar, the page of the checks in `default`, the details
  of the check of the workers of `freelens-capi-md`, and the page of the rules,
  which has none there. The two pages, their entries of the sidebar and their
  panels are no longer listed as pending.
  The pull request of the sessions of SPEC-0016 added two places more, the page
  of the providers and the details of a provider. On the cluster of the
  definitions (`PROVIDERS_ENTRIES`): the page with the namespaces of every state,
  whose rows are providers and not states, so it is not among the places opened
  on every state; the page with a search that matches nothing; and the details
  of `infrastructure-docker` and of a provider that is not found. On the demo
  cluster (`PROVIDERS_DEMO_ENTRIES`): the entry of the sidebar, the page in
  `default` and the details of `infrastructure-docker`, whose references the walk
  follows there. The page and its entry of the sidebar are no longer listed as
  pending. The page draws the plain table of the host and not a list of objects,
  so the walk reads its rows under `capi-providers-list` and its count under
  `capi-providers-count`. The states of the operator are not in the walk, which
  runs with none of its objects: the session of the providers photographs them.
  The pull request of the sessions of SPEC-0015 added four places more, the page
  of the IP addresses with the details of a claim or of an address, and that of
  the runtime extensions with the details of an ExtensionConfig. On the cluster
  of the definitions, for the first (`IP_ADDRESSES_ENTRIES`): the page with
  every claim of every state, with a search that matches nothing, with none and
  under the chip of the Cluster of `ip-addresses`; the details of the claims
  `exhausted` and `fulfilled` and of the address `other`, the references of the
  last two followed, of a claim that is not found and of an address that names
  none. For the second (`RUNTIME_EXTENSIONS_ENTRIES`): the page with its seven
  rows, and with a search that matches nothing; the details of `not-discovered`
  and of `discovered`, the references of the last followed, of one that is not
  found and of an address that names none. The kind has no namespace, so that
  page is not among the places opened on every state. The panels in the details
  of the host are those of a claim, of an address and of an ExtensionConfig. No
  rule reads the tone of a claim that names no Cluster, or one that is not
  there, since it changes 600 seconds after the apply. On the demo cluster: the
  two entries of the sidebar, and the two pages, whose Empty states the walk
  reads there. The two pages, their entries of the sidebar and the three panels
  are no longer listed as pending.
- **The checks**, `e2e/scripts/pre-review-checks.mts`, are functions with no
  effect that judge what a reader read (P9 to P11): failed requests, parts, a
  link in a link, empty cells and rows, raw runs of digits, a value cut with no
  tooltip, boxes that overlap and a page that overflows, the rows read against
  the count of a list, the widths and the storage after a resize, what a
  reference opened, the colors and the contrast of a mark, and the keyboard. A
  reference says what it opens in `data-capi-opens`, `<word>:<value>`, and the
  check fails on a word that it does not know. `control-plane` has the value
  `<group>/<Kind>/<namespace>/<name>`, with the kind, since the page of the
  control planes lists several: what opened must be that page, with `details` at
  the whole value, no filter by Cluster and the title `<Kind>: <name>`
  (SPEC-0011, P7, P11). `owner`, for the page of the Machines, takes that form
  for a MachineDeployment, a MachineSet, a MachinePool and a control plane
  alike. `provider` has the manifest label of a provider: what opened must be
  the page `providers` with `details` at that label, the label as the title and
  no other parameter. `page` has the id of the page of a kind, which must have
  opened with no parameter; with no value it is the page of the Clusters
  (SPEC-0016, P14). `ip-address` has the value of `details` of the page of the
  IP addresses, whose number of parts says the kind: what opened must be that
  page, with `details` at the whole value, no filter by Cluster, and the title
  `IPAddressClaim: <name>` for two parts or `IPAddress: <name>` for three
  (SPEC-0015, P13).
  `runtime-extension` has the name of an ExtensionConfig: what opened must be
  the page `runtime-extensions`, with `details` at that name, no other parameter
  and the title `ExtensionConfig: <name>`. A class can name an extension that is
  not there, and its link shows with no read, so what this word opened may also
  say "ExtensionConfig <name> not found", of that name alone: every other state
  of a view that opened is still a problem (SPEC-0015, P13, "Notes and
  deviations").
  The check of the requests that are not a GET, to any group, is
  `writesOfTheWalk` of `integration/__tests__/tree-checks.ts` ("Safety"), which
  takes one question about a permission for each confirmation that the walk
  opened.
- **The readers**, in `integration/__tests__/pre-review-walk.ts` with the loop
  over the entries, take cells, rows, links, marks and widths from the frame,
  and change nothing that the page shows. A reader that read nothing, on an
  entry that the catalog gives its rule, fails the check, "nothing read". On
  every entry they also read the error views of the host that the frame shows in
  the place of a part, each a problem of the check of the errors, with the first
  line of its error: an error is logged once, as it is caught, while its view
  stays, so an entry can show one whose error came before it opened. Of the
  links of the section Events of the details, which are as many as its rows, one
  is followed for each entry, that of the newest event, read again just before
  the click, since an event can arrive or go between two openings of an entry
  (SPEC-0007, "Notes and deviations"). A tree is read once the spinners of its
  column Events are gone, since a cell that shows one holds no text.
- **The session**, `integration/__tests__/pre-review.tests.ts`, reads the theme
  of both frames, checks it when the run names one
  (`integration/__tests__/theme-shots.ts`, which the session of the tree
  shares), opens the entries of each place in a case of its own, after a check
  of the window of the fixtures, records every problem and fails the case at its
  end, and checks last that the frames sent no request but a GET, to any group,
  but `POST /api/metrics` and the question of each confirmation, and that every
  object of the fixtures kept its version. The places, thirty-one with that of
  the confirmation of an action, the two of the Machines, the four of the
  MachineDeployments and of the MachineSets, the two of the MachinePools, the
  two of the control planes, the two of the ClusterClasses, the four of the
  health checks and of the drain rules, the two of the providers, the two of the
  ClusterResourceSets and the four of the IP addresses and of the runtime
  extensions, are walked in two laps, in a step of their own of the long suite,
  after an apply of the fixtures of its own; until the pull request of the
  sessions of SPEC-0012 they shared 15 minutes of the step of the other
  sessions, too few for the entries of the MachinePools and of the
  ClusterClasses together. The marks hold for 1500 seconds from the start of an
  apply, which took 364 at most in CI, and a lap opens its first entry about 15
  seconds after it. All the entries no longer fit in one such window, so the
  first lap opens those of the places before `SECOND_LAP_FROM` of the catalog,
  the session then checks that the lap wrote nothing, disconnects the cluster
  from the frame, applies the fixtures of every state again
  (`e2e/scripts/pre-review-apply.mts`), reads the versions again and opens the
  cluster again (`openCluster`, which leaves the address of the cluster first: a
  disconnect leaves the window there, and going to where it is opens nothing),
  and the second lap opens the others (SPEC-0013, "Notes and deviations"). When
  that apply fails, the entries of the second lap are not run, with why; a run
  whose second lap has no entry applies nothing. The places of the first lap
  share 900 seconds and those of the second 950, the last 30 of each for its
  last entry, so that each lap ends inside its window. Each place ends at a
  second of its lap (`placeEnds` of the catalog): its share, by the seconds that
  its entries take, comes after those of the places before it in the lap, so
  that it has also what they left. The seconds of an entry of each place are
  measures of slow full runs in CI of 26 December 2026, which
  `DEFINITIONS_ENTRY_SECONDS` of the catalog names, but for those of the places
  that came after them. Those of the ten places of SPEC-0009, SPEC-0011,
  SPEC-0014 and SPEC-0016 are what the full run of the evening of 2026-12-27
  took for each, divided by 0.68 and rounded up, since that run was a quick one:
  the places measured before took in it 0.68 of the seconds written for them.
  Those of the four places of SPEC-0013, at those of the ClusterClasses, and of
  the four of SPEC-0015 are estimates, until a full run measures them (SPEC-0013
  and SPEC-0015, "Notes and deviations"). The four nodes of the bootstrap kinds
  count at the 2.2 seconds of the details of a node (SPEC-0014, "Notes and
  deviations"). The end of a place, rounded to the nearest second, is at least
  one and a half times what the entries of its lap up to it take at that rate,
  which a unit test holds, as at first: while the places were one lap it was 1.3
  times, then 1.25, since the window left no more (SPEC-0009 and SPEC-0014,
  "Notes and deviations"). The first three runs with the entries of the
  ClusterClasses, 156 in all, took 597, 362 and 359 seconds for the places
  (SPEC-0012, "Notes and deviations"). In the full run of 2026-12-27 the step of
  the walk took 413 seconds, with 162 entries; the 67 of SPEC-0009, SPEC-0011,
  SPEC-0014 and SPEC-0016 added 199: in the full run of that evening the step
  took 612 seconds, 604 of them the places. While each place had a limit of its
  own, the first run with the entries of the MachinePools, 137 in all, did not
  open the last entry of two places, and used 489 seconds of the 900 that they
  shared (SPEC-0010, "Notes and deviations"). A place opens no entry after its
  end, names those that it did not open, and fails, and one place at a time
  drives the frame. In the long suite it runs in the theme of the profile, at
  1280 by 900, the window 1024 px wide for the rule of the tooltips of an entry
  and given back after, and takes no screenshot and no resize of a column, which
  run under the command alone.
- **The plants**, in `integration/__tests__/pre-review-plants.tests.ts`, each a
  case set by a variable `TEST_PLANT_<NAME>`: `BORDER`, `EMPTY_CELL`,
  `RAW_DIGITS`, `TWO_LINES`, `PARTS_TOGETHER`, `NO_TOOLTIP`, `OVERFLOW`,
  `NO_EMPTY_STATE`, `MISSING_PART`, `EMPTY_ROW`, `NESTED_LINK`, `OVERLAP`,
  `LOW_CONTRAST` (in `high-contrast`), `PAGE_ERROR`, `ERROR_VIEW`,
  `FAILED_REQUEST`, `NO_RESET`, `WRITE` and `WRITE_CORE`, and, on the demo
  cluster, `NO_OUTLINE`
  and `NO_ENTER`. Each opens one entry and runs the readers and the functions of
  the checks on it twice: on the page as it is, where the words of the plant
  must not be found, and after the plant, a defect in the page on the element
  that the reader of its check reads, found by the test ids of the sessions of
  the views, where they must; a plant on the rows of a list follows its row,
  planted again each time the list draws it anew. The two writes label an object
  of `healthy` through the API of the host in the frame, and the end of the
  session removes the label through the scripts. The command never runs this
  session (P1). The planted builds `COLOR`, `DEAD_LINK`, `MISSING_ROW` and
  `NO_FOCUS_BACK` are no case of it: each is a patch of the views on a branch
  made to see the plants fail, and the walk itself fails on the build made from
  it, on the demo cluster for `NO_FOCUS_BACK` (SPEC-0007, "Notes and
  deviations"). `NO_RESET` skips the resets of the check of the resize,
  which runs under the command alone, expects a failure of the environment, and
  gives every column back itself. On the demo cluster, which
  `TEST_KIND_CLUSTER_NAME` names, a run holds two parts of their own, and none
  of the cases above: the plants of the keyboard path, `NO_OUTLINE`, `NO_ENTER`
  and the keyboard half of `MISSING_PART`, which run on the demo cluster alone,
  where the keyboard path runs; and the plants that write to no cluster, on one
  entry of the demo each, which prove the checks on the pages of the demo, with
  the setup of the walk of the demo that their cases repeat, and not the wiring
  of the walk itself, which no case runs: `BORDER`, `EMPTY_CELL`,
  `RAW_DIGITS`, `TWO_LINES`, `PARTS_TOGETHER`, `NO_TOOLTIP`, `OVERFLOW`,
  `PAGE_ERROR`, `ERROR_VIEW` and `FAILED_REQUEST` on the page of the Clusters in
  `default`,
  and `EMPTY_ROW`, `NESTED_LINK` and `OVERLAP` on the details of
  `freelens-capi-md`. Four have no case on the demo cluster: `NO_RESET`, whose
  check, the resize, runs under the command on the cluster of the definitions
  alone; `NO_EMPTY_STATE`, since no entry of the demo has the rule of the empty
  state; `LOW_CONTRAST`, which needs the profile in `high-contrast` and a mark
  of Unknown beside a mark of a mixed tone, and TRY-IT.md lists no mark of
  Unknown among those of the demo; and the parts half of `MISSING_PART`, whose
  variable runs the keyboard half there, which removes the row Tree as well, so
  that a run holds one case of the plant. The case of `PARTS_TOGETHER` waits,
  five minutes at most, for a row of the page to draw a cell of two marks, which
  the demo draws about four minutes after it is up (TRY-IT.md, part 1), and
  fails saying that it waited and for what.
- **Only reads.** `test/pre-review-read-only.test.ts` reads the modules of the
  walk, by the paths of P1, and fails on a call of kubectl with a verb other
  than `get` or with a verb that the call does not write, on kubectl run
  through a process of its own, on a name of what applies or removes objects,
  and on a call of the API of the host or a request that is no read, each
  pattern tried on a line written for it; it does not read the session of the
  plants. The one write of the walk is the apply of the fixtures between its two
  laps, through `e2e/scripts/pre-review-apply.mts`, which the session on the
  cluster of the definitions alone imports, never that on the demo cluster.

The button Scale is one of the controls that the keyboard path judges in the
details of a control plane and of a Cluster too, where the table Parts has one for
each part (SPEC-0018, P2). No entry presses it there: the confirmation of a scaling
stays that of the MachineDeployment of `without-topology`.

The confirmation of an upgrade is an entry of the walk too (`ACTION_ENTRIES`;
SPEC-0025, "Changes to the approved specs"): the button Upgrade in the details
of the Cluster of `healthy`, with nothing typed, so that the control plane is
not asked. It is left with Escape, with the details under it open. The walk
counts it among the confirmations that it opened, each of which asks one
question about a permission, a SelfSubjectAccessReview, which stores nothing
(`writesOfTheWalk`). The button is one of the controls that the keyboard path
judges in the details of a Cluster, in the panel of the host and at a node of
the tree.

### The command of the pass

The pass before a milestone review, `pnpm pre-review`, runs on a workstation
too: a walk for each theme and each cluster, with the sessions of the views, and
one report of them all (SPEC-0007, P4). Run on the branch of a pull request that
touches a view, with the themes that it needs, it is the check of the themes of
that pull request, and on the branch of one that changes the command, the trial
of that change.

`pnpm pre-review` runs `e2e/scripts/pre-review.mts`, its entry; what it decides
is in `e2e/scripts/pre-review-command.mts`, the report in
`e2e/scripts/pre-review-report.mts`, the reporter that it gives Vitest in
`e2e/scripts/pre-review-reporter.mts`, and what it runs that a case can call,
the signals, its children each in a process group of its own, the sessions of a
walk and the report of the folders of a run, in `e2e/scripts/pre-review-run.mts`,
each with its unit test (SPEC-0007, P2, P13, P14, P16).

- **The first form**, `pnpm pre-review`, is the pass on a workstation: it
  checks what it needs, builds the extension, and for each theme, a dark
  variant before a light one, `freelens` and `high-contrast` by default, makes
  a profile in a folder of its own under the temporary directory, with a copy
  of the kubeconfig of the scripts for each cluster that is up, the folder of
  the restricted session and the preferences `theme` and `themeVariant`;
  starts Freelens dev from the checkout of `--freelens` (`freelens/` by
  default) with that profile and `TURBO_LOG_ORDER=stream`, in a session and a
  process group of its own, on Linux under `xvfb-run -a`; checks that the
  application took that profile; applies the fixtures of every state; runs the
  sessions of each cluster, one file in each invocation of Vitest, the walk
  first, with every variable that they read and `CI` removed; ends the
  application by its process group and removes the profile. It writes the
  report, prints its path and its first lines, and exits with 0, 1, 2 or 3
  (P16). `--theme <name>:<variant>`, `--cluster <cluster>`, `--walk-only` and
  `--sizes base` narrow it, and it then ends with 3 at best. The full pass took
  58 minutes on a workstation with 16 CPUs. It awaits each child, an invocation
  of Vitest, the build or the apply of the fixtures, in a process group of its
  own, so that SIGINT, SIGTERM and SIGHUP are handled as they come, whatever it
  runs: the group of the child that runs is ended, no session, walk or theme
  starts after it, the application is ended as its end does, and the report is
  written from what ran, Incomplete, each row that was not run saying that the
  run was interrupted by that signal, with 3, or 1 or 2 when a failed check or a
  failed environment came before. The group of the child that runs gets TERM,
  and KILL, the whole group, ten seconds after it, whether its leader has ended
  or not; the command then waits five seconds at most for it, so that the whole
  end, that child, the application within a minute and the report, takes a
  minute and a half at most. The signal is left in the folder, for the walks
  that it interrupted and those that it left before they started alone, with
  what the end of the application could not do, so that the third form, given
  the same `--theme`, `--cluster` and `--walk-only`, writes the same report; a
  walk of another folder cut by the limit of its step, or a session that failed
  before the signal, stays a failure of the environment. A second signal while
  that end runs is said and does not cut it. With `pnpm` in front of the
  command, Ctrl-C ends `pnpm` at once and the prompt comes back, while the
  command ends a moment later, about a second in the tries, and exits with 3.
- **The second form**, `pnpm pre-review walk`, is one walk against an
  application that whoever started it names with `--attach` and `--profile`, as
  one that is open already or on another machine; it writes records and no
  report. With `--packaged <extension>`, the name of the extension on npm or the
  file of its package, that application is the official Freelens: the sessions
  install the package in the place of this checkout, whose version it must have,
  and the report has the version of Freelens from the application (SPEC-0027,
  P10). The first form takes the three widths of the window in its first theme
  alone, and this one only with `--sizes all`: without it in `freelens:dark` the
  report of the walks is Incomplete. Whoever starts it gives it
  `FREELENS_INTEGRATION_TESTING_DIR=<profile>`, `LOG_LEVEL=debug` and
  `--remote-debugging-port=9223`, on Linux under `xvfb-run -a`. In
  `<profile>/Freelens/lens-user-store.json` the preferences have `theme`,
  `themeVariant` and, in `syncKubeconfigEntries`, the kubeconfigs of the two
  clusters and the folder of the restricted session. The walk then takes that
  folder in `TEST_RESTRICTED_KUBECONFIG_FOLDER`, and in `FREELENS_MAIN_LOG` the
  file where the output of the application goes.
- **The third form**, `pnpm pre-review report <folder>...`, writes one report
  from the folders of several walks, judged against the walks that the run
  asked: those of the full pass, or those that `--theme`, `--cluster` and
  `--walk-only` name. A walk asked that no folder holds is a failure of the
  environment, unless the line of a run that a signal interrupted names it among
  the walks that the signal left before they started, and a run that its
  arguments narrowed, with nothing else left out, is "Incomplete by request"
  (P4, P16). Its "Screenshots" lists every file of the folder of each theme,
  those of the sessions included, each with its size read from the file and,
  when it is the same picture as a file before it, which; two files of one theme
  that are the same picture fail the run, in the row of "Checks" of the
  screenshots, unless the catalog says that their entries show one view by
  design (`ONE_VIEW_BY_DESIGN`); a screenshot of a walk whose size is not the
  one that its name gives is a failure of the environment (P12), and those of
  the sessions, which take the window as it is, are none. Its head names, for
  each walk of the cluster of the definitions, the states of the fixtures that
  it ran on: those that the command applied before it, and those whose
  namespaces it found on the cluster, which whoever starts the second form
  applies first; and it counts the applications that the walks attached to by
  the folder of each walk, or by walk when one folder holds several walks that
  attached to one endpoint. The second form judges its one walk on its theme and
  its cluster alone, so it ends with 0 when that walk is whole and every check
  held.
- **The folder of a run** is outside the repository: by default a new folder,
  named by its time in UTC and its commit, in
  `freelens-capi-extension-pre-review` beside the state folder of the scripts,
  and never inside the checkout or the state folder. It holds a folder for each
  theme with its screenshots, `<cluster>.records.jsonl`, which the walk appends
  as it goes, and `<cluster>.sessions.jsonl`, the lines of the reporter, each
  closed by a last line; and `report.md`. Every line is cleaned of the paths of
  the checkout, of the home and of the temporary directory. The command deletes
  no run.

## Continuous integration

The repositories of the organization share the hosted runners, twenty jobs at a
time. So the workflows run what gives an answer within minutes, on pull requests
and on pushes to `main`: no job of a test has more than 20 minutes, none runs on
a schedule, and none brings the controllers of a project up. Everything else,
the other sessions in Freelens, the real project and the pass before a milestone
review, runs on a workstation, with the scripts of this repository (SPEC-0002,
"Notes and deviations"). `test/workflows.test.ts` reads the workflows and holds
these rules, with the list of the scripts that they may run.

### What a pull request runs

Every pull request, and every push to `main`, runs the checks, the types, the
unit tests and the short scope of the integration tests, and the two workflows
of the test environment when it changes one of their paths ("The workflows").

The short scope takes seven to ten minutes of a hosted runner, the setup
included, on one apply of the fixtures of every state:

- **`pnpm test:integration` with `TEST_SCOPE=short`**
  (`integration/__tests__/scope.ts`): the sessions of the extension itself, of
  the overview, of the Clusters, of the tree of a Cluster and of the fixtures.
  The overview leaves out the cluster with no Cluster API, and the tree the
  large Cluster and all but twelve states, one for each family of rows. It
  leaves out whole the walk of the pass with its plants, the restricted session,
  the session of the two extensions together and that of the controllers
  (`LONG_SCOPE_SESSIONS` of `vitest.integration.config.ts`).
- **Every page once.** In this scope alone the session of the fixtures opens,
  with the namespaces of every state selected, each page whose own session runs
  in the long suite: its list draws a row, and the name in it opens the details
  of that object; and the page of the providers. Neither process logs an error.
- **`pnpm test:integration:machines`**, in a step of its own, last, since one of
  its cases deletes a Machine of the fixtures.

A new session, or new cases of one, that would take the short scope past ten
minutes go to the long suite, and the pull request that brings them says so.

The marks and the rows of the fixtures hold for 25 minutes after their apply,
1500 seconds, and the workflow applies them once: 180 seconds for the apply, 600
for the sessions and 150 for that of the Machines add up to 930, so the last one
ends inside that window, whatever the others took, and the job inside its 20
minutes. The overview, which runs first, starts within its 10 minutes. A step
that reaches its limit fails, as a case that reaches its own does, and loses the
report of the sessions after it.

### The long suite

`pnpm test:long definitions` runs every session on the fixtures, those of a pull
request whole, and `pnpm test:long real-project` the tests and the sessions of
the real tier, against the Freelens dev that is up. Each step has a limit ("What
the steps take") and one that fails does not stop the others. The command ends
with a table, the seconds of each step and how it ended, and with 1 when one did
not pass. Steps named after the suite run alone, after the applies that they
need, as `pnpm test:long definitions walk restricted`. The steps are in
`e2e/scripts/long-suite-steps.mts`, tested by `test/long-suite.test.ts`: every
session is in one of them, and the comment there says why each has its place.

It is due on the branch in question, before it is merged or released:

- before a release;
- on the branch of an update of Cluster API or of a component of the test
  environment: its operator, cert-manager, kind, the Kubernetes of the clusters
  and what else the pins hold, those of Renovate included;
- before the merge of a change to what only it proves, with the steps that prove
  it: a view through its session, a permission through `restricted`, a write
  through `actions` and, when a controller answers it, `real-project`.

The pull request says which steps ran, on which commit and how they ended.

First the clusters, the build, and the two folders outside every repository
where the sessions write the kubeconfig of a second identity and of a workload
cluster, each deleted at the end of its session:

```sh
pnpm e2e:cluster:up:definitions
pnpm e2e:cluster:up:bare
pnpm e2e:cluster:up
pnpm build
mkdir -p -m 700 ~/freelens-capi-restricted ~/freelens-capi-workloads
```

Then the profile of Freelens dev lists the two folders and the kubeconfig of
each of the three clusters in Kubeconfig Syncs (`AGENTS.md`, "Checking the
Extension in Freelens Dev"). The scripts keep each kubeconfig in their state
folder, as `freelens-capi-definitions/kubeconfig`, and the same under
`freelens-capi-bare` and `freelens-capi-management` ("Safety"). Start Freelens
dev once the folders are there, at the release that the integration workflow
names, with its output in a file and at the level `debug`, where the sessions
count the requests of the main process ("The steps of the kubeconfig of a
workload cluster"); on Linux with no display, under `xvfb-run -a`:

```sh
# In the checkout of Freelens.
LOG_LEVEL=debug TURBO_ENV_MODE=loose pnpm dev > ~/freelens-dev.log 2>&1

# Here, in another shell.
export FREELENS_MAIN_LOG=~/freelens-dev.log
pnpm test:long definitions
pnpm test:long real-project
pnpm e2e:cluster:down
```

The command says at once what is not there, and sets the variables of the
sessions itself, `CI` among them, so that a session that does not find what it
needs fails instead of skipping. `TEST_RESTRICTED_KUBECONFIG_FOLDER` and
`TEST_WORKLOAD_KUBECONFIG_FOLDER` name other folders, and `FREELENS_CDP_URL`
another endpoint. When `restricted` fails, the command removes the namespace
`freelens-capi-controllers`, which a session cut in one of its cases leaves
("Safety").

While it runs, make, stop or delete no other kind cluster on that machine, and
install no packages in another checkout. The first changes the network, and
Chromium aborts the requests that the app has open, with
`net::ERR_NETWORK_CHANGED`, which the sessions count as errors; the second can
touch files that the checkouts share, and Freelens dev starts again in the
middle of a session.

One session runs alone with its own command, on the variables that the sections
of this document name, and without `CI` it skips with a warning when it does not
find what it needs. The pass before a milestone review starts Freelens dev
itself: quit Freelens dev first ("The command of the pass").

### What the steps take

The seconds of each step in the whole runs of 2026-12-28 and 2026-12-29 on the
hosted runners, and in those of 2026-12-30 and 2026-12-31 on a workstation, which
the suite left after them: the fastest and the slowest, the runs of a step where a
case failed left out, beside its limit. The slowest of `sessions` is a run of that
step alone. The same steps take up to twice as long from one machine to the next.

| Step                    | Fastest | Slowest | Limit |
| ----------------------- | ------: | ------: | ----: |
| `views`                 |     328 |     560 |  1500 |
| `walk`                  |     921 |    1577 |  2520 |
| `machines`              |      47 |      86 |   900 |
| `machine-deployments`   |      74 |     132 |   600 |
| `machine-pools`         |      32 |      61 |   600 |
| `control-planes`        |      37 |      76 |   600 |
| `cluster-classes`       |      36 |      79 |   600 |
| `restricted`            |     913 |    1777 |  2700 |
| `events`                |      58 |     104 |   600 |
| `providers`             |      26 |      46 |   420 |
| `ip-addresses`          |      29 |      59 |   480 |
| `cluster-resource-sets` |      28 |      51 |   300 |
| `health-checks`         |      91 |     189 |   600 |
| `actions`               |     674 |     919 |  1800 |
| `large`                 |     140 |     300 |  2100 |
| `tests`                 |     263 |     279 |   900 |
| `sessions`              |    2846 |    3315 |  9000 |

The apply of the fixtures of every state, four states at a time, took 61 seconds
the first time, when nothing is there yet, and 151 the second, on a workstation
that ran other suites meanwhile; that of `ip-addresses` alone 9 to 15, and the
first `up` of the real project 169 to 220. One state after another they took 74
to 118 and 294 to 364.

Who adds cases to a session writes here what the next whole run gives when it is
slower, and raises a limit that is less than one and a half times the slowest,
which a unit test holds (`test/long-suite.test.ts`). The limit of `large` holds
the 25 minutes of the hooks of its session, and that of `sessions` the waits of
a slow machine, up to twenty minutes each for a scale, a rollout and a
remediation that never end.

### The workflows

- `integration-tests.yaml` makes the kind cluster of its sessions with the
  scripts, builds the extension, starts Freelens dev at each release of its
  matrix with a profile that syncs the kubeconfig of that cluster alone, and
  applies the fixtures last, once Freelens dev answers. Its last job,
  "integration tests", is the check that the branch rules require: it passes
  when every job of the matrix did, and fails when one failed or was cancelled.
  It writes the summary of the run too, before that check, which runs last
  whatever the summary did. Docker takes the image of the nodes from a mirror of
  Docker Hub, which refuses anonymous pulls at times, and from Docker Hub when
  the mirror fails, as in `test-environment.yaml`.
  The version of kind of every workflow and of the scripts is the `kind_version`
  of its env ("The pins").
- `test-environment.yaml` runs `pnpm e2e:fixtures:check` on the cluster of the
  definitions when the fixtures, the pins or the scripts that apply them change:
  each set applied, read back at the version of its file and compared with it.
- `e2e-pins-check.yaml` runs `pnpm e2e:pins:check` when the pins or the scripts
  change.
- `unit-tests.yaml` runs `pnpm test:unit`.
- `test-report.yaml` runs when one of these two ended on a pull request, and
  writes their report there ("The report of the tests").
- `check.yaml` runs `pnpm package:check` once it built the extension: the package
  has the files that Freelens and npm need and no other, it names neither a folder
  of a user nor the checkout that it was built from, the code of others in each
  bundle is of the packages and under the licenses that the check lists, and each
  file that Freelens loads is under its ceiling. A change that passes a ceiling
  moves it, with the new size beside it.

A push to a pull request ends the run of `integration-tests.yaml` and of
`test-environment.yaml` that the push before it started. No workflow uploads the
state folder of the scripts, a kubeconfig, a Secret, a screenshot or any other
file of a cluster: what they upload is the report of the tests, with the names of
the cases, why one failed and what they wrote to the log of the job.

### The entries of knip

The two passes of knip and its settings are in AGENTS.md, "Knip". The page of
the Clusters imports the entry points of the status model, which reach every
module of `src/common/status/` and four of the parsers, and the details of a
Cluster import the fifth, the parser of the list annotation, for the pending
hooks of the topology.

The entries of the three modules of the tree in `src/common/views/` went with
the page of the tree of a Cluster, which imports them (SPEC-0005, "Notes and
deviations"). The entry of `src/common/status/index.ts` went with the list of
the Clusters of SPEC-0004, whose page imports the model, and that of
`src/common/parsers/list-annotation.ts`, the one parser that the model does not
import, with their details, which import it (SPEC-0003, "Notes and deviations").
The entries of the modules of the functions of the overview in
`src/common/views/` went with its page, which imports them (SPEC-0006, "Notes
and deviations").

The scripts of the test environment need no entry: knip finds
`e2e/scripts/environment.mts` in the scripts of `package.json`, which run it
with `node`, and the other scripts through its imports. `project` lists
`e2e/scripts/**/*.mts`, so that a script that nothing reaches is reported, and
`typescript.config` lists their program.

A script of `package.json` that runs others by a pattern, as `knip:check`, `dev`
and `clean:all` do, has no `|` in it: knip splits a script at each one, also
inside quotes, and reports what follows as an unlisted binary.

### The report of the tests

The job of `unit-tests.yaml` and each job of the matrix of
`integration-tests.yaml` write the JUnit XML of Vitest next to its GitHub Actions
reporter, which annotates the failed tests, one file for each run of Vitest, and
upload the folder as an artifact named `junit-` and the job, kept for seven days.
The folder also holds `job.txt` with the name of the job as GitHub shows it,
written by the first step of the job, so that a job that fails before its tests
still has a row in the report, "no report", and the table never reads better than
the run. The name links the row to the job.

`.github/scripts/test-report.mjs`, the script of the template of the Freelens
extensions but for its marks, which are words here (AGENTS.md, "Text rules"),
turns the artifacts of a run into one table for all its jobs, with the tests that
failed below it. It has no dependencies, so the jobs that run it install none. It
runs in the job of the unit tests and in "integration tests", for the summary of
the run, and in `test-report.yaml`, for the comment on the pull request: one for
each workflow, which each run edits. A run that uploaded nothing, as that of a
branch made before its jobs did, has the words "No reports of the jobs." in the
place of the table, and `test-report.yaml` does not fail on it.

`test-report.yaml` is a workflow of its own, started by the end of the other two
(`workflow_run`), because the run of a pull request of a fork has a token that
cannot comment, and one that starts so has a token that can, since it is the
workflow of `main`. That makes its XML an input that nobody reviewed, read with a
token that writes. So it checks out `main`, runs nothing of the pull request and
reads the XML as text alone, and the script puts every value that it takes from
it into a code span, where GitHub renders neither Markdown, HTML nor a mention.
It looks the pull request up by the head of the run, never from an artifact, also
among the closed ones, since a merge can come before it, and says nothing when a
newer commit is the head by then. A change of it takes effect once it is merged:
the run of a pull request shows the summaries alone.
`test/workflows.test.ts` holds the names, the files and the words of the report,
and that the workflows which start it have the names that it asks for.

### The usage of the workflow agent

After the agent of the `claude` job, in both of its modes, a step writes what the
run used to the log of the job, and as a footer to the comment that the action
keeps during the run: its result, its turns and its duration, the tokens of each
model with their cost at the prices of the API, which the subscription does not
charge, and the use of each window of the plan at the first answer of the session,
and again when the run reports a later state. The step takes everything from the
messages of the session that the action writes to a file (`execution_file`), with
`.github/scripts/claude-usage.mjs`, and runs no other agent.

The log and the footer are as public as the repository, so the script prints the
fields that it names, never a message as a whole, which also carries the
configuration of the session. The one exception is the state of the limits of an
event, in the log alone, as it came: it holds the limits only, and shows which
windows the session reported. The step runs after the agent, which can write to
the checkout, so it uses the copy of the script that `main` had before the agent
started, as the hook of the tool log does; its values are escaped before they go
into the footer; and it never fails the job.

### The refused loads of a frame

Chromium answers a request of the renderer with
`net::ERR_INSUFFICIENT_RESOURCES` when it cannot have the buffer of its answer:
as an answer starts, the network service makes a pipe for its body, a buffer of
shared memory of 2 MiB that Chromium reserves whole, on Linux as a file of
`/dev/shm` (`services/network/url_loader.cc`,
`base/memory/platform_shared_memory_region_posix.cc`, in Chromium 152, the one
of Electron 44.11.5). It gives the same error to a process that holds 2,700
loaders in the network service, two for each request of a page
(`kMaxOutstandingRequestsPerProcess` of `services/network/network_context.h`). A
load of the frame does not meet that limit: at its peak it holds 565 to 688
requests there, as the net log of Chromium counts them (`--log-net-log`), about
half of it.

Measured in December 2026, on a workstation with Linux and 26 GB, with the
application and the session held to four threads, in the restricted session,
whose 24 loads of a frame ask 3,489 modules each. The renderer gives the buffers
back in batches: a load takes the shared memory from about half a GB to 0.9 to
1.4 GB and back. Some loads give none back: such a load takes 7.3 GB, a file of
2 MiB for each answer, and renders. When they are still held as the next load
starts, that one fills a tmpfs of 13 GB in four to five seconds and is refused,
and the buffers of both come back ten to twelve seconds after it started. Five
such loads of the samples were each followed by a load that filled the tmpfs;
another, which held its buffers for 15 seconds, by one that rendered, with half
a GB held as it started. The counts, by configuration:

- As a session runs, with the files in `/dev/shm`: three whole runs and a part
  of one, about 85 loads, one refused. The folder, read in two of the whole
  runs, not in the one with the refusal, held 1.2 GB at the most.
- The same with `/dev/shm` filled on purpose but for 900 MB: three loads out of
  three refused, 156 modules and then 18 at the second. The net log held the
  refused requests: they were not refused as they were made.
- With the files in `/tmp`, another tmpfs of 13 GB (the switch
  `--disable-dev-shm-usage` of Chromium): loads 4, 8, 12, 16 and 21 of a whole
  run refused, each load made again counted as one, the first two while
  `/dev/shm` was filled in the same way, and loads 4, 8, 12 and 16 of the part
  of another. In the samples of that part loads 3, 7, 11, 15 and 19 rendered and
  held 7.3 GB, loads 4, 8, 12, 16 and 20 filled the 13 GB, and the other ten
  held 1.2 to 1.4 GB at their peak.
- That configuration with the garbage of the renderer collected before each
  reload: four whole runs, 96 loads, none refused, and 0.9 to 1.4 GB at the peak
  of each of the 14 loads sampled.

On the runners of CI the refusals were read in the logs of 46 runs of the
restricted session of December 2026, none with the collection. The runners have
two speeds. On the faster, four to five seconds for a load, each of twelve runs
had four to six loads refused, most of them four loads apart; on the slower,
eight to eleven seconds, two runs of 34 had one. Most of the refused loads met
the first refusal about a second after they started and had 226 to 448 of their
modules refused, which is what a load meets that starts with the 7.3 GB of the
one before still held, in the 8 GB that a machine of 16 GB gives `/dev/shm` by
default. That is a reading: neither the memory of a runner nor its shared memory
was read. The first run with the collection was on a runner of the faster kind,
by the times of its other sessions: none of its 24 loads was refused, and a load
took 5.2 seconds at the median. Not known: why the renderer keeps the buffers of
a load, and why the collection before it stops that.

So the helpers ask the renderer to collect its garbage before they reload the
frame, and before they navigate it to its address to load it again
(`collectGarbage` of `integration/__tests__/extension-helpers.ts`:
`HeapProfiler.collectGarbage` of the protocol of the developer tools, what their
button does); the second was not measured, since no load was refused in the runs
with the first. The load does without it: a collection that fails, or that does
not end in ten seconds, is said in the log and fails no case. A refused load is
still made again ("The loads of the frame that are made again"), for the loads
that the collection does not reach and for a machine that has little shared
memory for another reason. Each load, refused or not, says in the log of its
session how much `/dev/shm` of the machine of the tests had free at the least
(`SharedMemoryWatch` of `integration/__tests__/frame-recovery.ts`, read every
250 ms): so the log of a run holds the measure of its runner, and shows a load
that kept its buffers, whose pages, or the load after it, can meet refusals
next.

What the sessions forgive: the refusals of the modules of a load that a helper
made again and that then rendered, and of the waits between the loads. A module
is a request under `/@fs/`, `/@id/`, `/@vite/` or `/node_modules/`,
`/@react-refresh`, or a TypeScript source at the root of the dev server, of
which every load asks three, `/index.ts`, `/register-injectables.ts` and
`/node-env.injectable.ts` (`isRefusedModuleLoad` of `expected-refusals.ts`). The
bundle of the extension is JavaScript on another host and its reads are under
`/api-kube/`, so none of its requests is forgiven. A refusal of any other
request, one of a module in a frame that was not loaded again, and a third load
that is refused too fail the session.

Each case of the restricted session and of that of the ClusterClasses reports
the errors that no check before its own had (`newErrors` of the session,
`ReportedOnce` of `reported-errors.ts`), and the end of the session those that
are left, so an error fails one check and not every case after it. After a case
that failed a hook reads the errors that it left, and says them with its
failure; that of the restricted session selects the namespace `default` first,
as each of its cases ends, so that the next one does not start on the namespaces
that this one left. The other sessions read the whole list at each of their
checks.

## The pins

`e2e/environment/pins.json` holds the version of every project that the
scripts download from, and the SHA-256 of every file:

- Cluster API: the release, the commit of its tag, the version of Kubernetes
  of the workload clusters and an earlier one, which the captures of
  `upgrading` and `scaling-up-held` start their workload clusters at, the
  components of the four providers and of the test extension, the templates and
  the ClusterClass of the development provider, `metadata.yaml`, clusterctl for Linux and macOS on
  amd64 and arm64, and the two files of the source at the commit, the
  `Provider` definition and the kindnet manifest;
- the Kubernetes of the kind clusters, `managementKubernetes`: the tag of
  `kindest/node`, and the minor versions that the release of Cluster API
  supports for a management cluster, which it declares in `supported`;
- the Cluster API Operator: the release and `operator-components.yaml`;
- cert-manager: the version that the pinned clusterctl installs by default,
  and `cert-manager.yaml`;
- the IPAM provider of the real project (SPEC-0015, P16), `ipamProvider`,
  `in-cluster`: its release, `ipam-components.yaml` and its `metadata.yaml`. The
  runtime extension has no pin of its own, since it is an asset of the release
  of Cluster API;
- S6 of SPEC-0001 (SPEC-0004, P29): the package of the Sveltos extension,
  `@freelensapp/sveltos-extension` at the release that SPEC-0001 read, as the
  npm registry publishes it, and the chart of Sveltos, `projectsveltos` at the
  release whose definitions the CI of that extension applies, as its release
  on GitHub publishes it, each with its version as its project numbers it and
  the SHA-256 of its file;
- the session of the two extensions together (SPEC-0028, P18): the package of
  the Kamaji extension, `kamajiExtension`, `@freelensapp/kamaji-extension` at
  the release that SPEC-0028 read, as the npm registry publishes it, with its
  version as it numbers it and the SHA-256 of its file;
- the cluster of the captures of Kamaji (SPEC-0028, P3): the Kamaji control
  plane provider, `kamajiProvider`, its release and the two files of it that
  clusterctl reads; Kamaji, `kamaji`, the edge release that the provider
  requires, which names no release of its chart, the commit of that tag and the
  SHA-256 of each file of its folder `charts/kamaji` there, by its path, the
  definitions of the first tier among them; `kamajiEtcd`, the subchart that
  `helm dependency build` downloads, at the version that the `Chart.lock` of
  that chart names, from the repository that the lock names; MetalLB,
  `metallb`, its `metallb-native.yaml` at its tag; and `helm`, for Linux on
  amd64 alone, the one system of that cluster.

The version of kind is the `kind_version` of the env of
`.github/workflows/integration-tests.yaml`, which the scripts read from there:
it is pinned once, for the integration tests and for the environment. The
versions of Kubernetes are pinned in the pins alone, each one within what the
release of Cluster API supports in the table of versions of its book
(`docs/book/src/reference/versions.md` at the tag): the three kind clusters,
which stand for management clusters, take the version of
`managementKubernetes`, from `v1.34` to `v1.38` for `v1.15.1`, and the workload
clusters the versions of the pins for them, which the release supports for
workload clusters. The kind cluster of the integration tests is the cluster of
the definitions, so it takes its version from the pins too. The scripts refuse
a version of `managementKubernetes` outside the range that it declares, and a
unit test checks that the rule of Renovate allows the same range.

The scripts refuse a pins file with a missing, unknown or malformed entry, and
check every file against its digest before they use it: when they download it,
and every time they read it from their cache. clusterctl reports the release
and the commit it was built from, and the scripts check both against the pins;
the pinned helm reports its version, which they check against its pin too.

Renovate follows the versions of Cluster API, of the operator and of the IPAM
provider, and the tag of `kindest/node` of the kind clusters within its range (a
custom manager in `.renovaterc.json` reads the `datasource`, `depName` and
`version` of each object, which follow each other in this order, and a rule
allows only the minor versions of the range), and the version of kind through
the comment of the workflow. A pull request of Renovate that changes the version
of a release leaves the digests of the old release, and the workflow
`e2e-pins-check.yaml`, which runs `pnpm e2e:pins:check` on every change to the
pins or to the scripts, fails until the new ones are recorded in the same pull
request. The long suite runs on its branch before the merge ("The long suite").
The digests come from the records of GitHub, the commit from the tag:

```sh
# The digest of every asset of a release, as the pins write it.
gh release view <tag> --repo kubernetes-sigs/cluster-api --json assets \
  --jq '.assets[] | [.name, (.digest | ltrimstr("sha256:"))] | @tsv'
gh release view <tag> --repo kubernetes-sigs/cluster-api-operator --json assets \
  --jq '.assets[] | select(.name == "operator-components.yaml") | .digest | ltrimstr("sha256:")'
gh release view <tag> --repo cert-manager/cert-manager --json assets \
  --jq '.assets[] | select(.name == "cert-manager.yaml") | .digest | ltrimstr("sha256:")'
gh release view <tag> --repo kubernetes-sigs/cluster-api-ipam-provider-in-cluster --json assets \
  --jq '.assets[] | [.name, (.digest | ltrimstr("sha256:"))] | @tsv'
# The commit of a tag, also of an annotated one.
gh api repos/kubernetes-sigs/cluster-api/commits/<tag> --jq .sha
# The digest of a file of the source at that commit.
curl -fsSL https://raw.githubusercontent.com/kubernetes-sigs/cluster-api/<commit>/<path> | shasum -a 256
```

`pnpm e2e:pins:check` then reports every file that does not match, with the
digest it found. cert-manager and the Kubernetes of the workload clusters have
no Renovate entry: they change with Cluster API, to the version of cert-manager
that the new clusterctl installs by default, which clusterctl looks for in the
folder of that version and does not find while the pins name another, and to a
version of Kubernetes that the new release supports for workload clusters. The
range of `managementKubernetes`, in the pins and in the rule of Renovate,
changes with Cluster API too. The pins of S6 have no Renovate entry either:
they are the releases that the specs read, and change with them, and neither
have the pin of the Kamaji extension and the pins of the cluster of the
captures of Kamaji, which change with the spec that reads them again
(SPEC-0028, P3, P18). The digest of each is that of its
file, as the scripts download it, from the records of its project where it has
them: GitHub for the assets of the release of the provider, the index of the
repository of charts for `kamaji-etcd`, whose `digest` is the SHA-256 of its
archive, and the `.sha256sum` beside the archive of helm:

```sh
curl -fsSL https://registry.npmjs.org/@freelensapp/sveltos-extension/-/sveltos-extension-<version>.tgz | shasum -a 256
curl -fsSL https://registry.npmjs.org/@freelensapp/kamaji-extension/-/kamaji-extension-<version>.tgz | shasum -a 256
curl -fsSL https://github.com/projectsveltos/helm-charts/releases/download/projectsveltos-<version>/projectsveltos-<version>.tgz | shasum -a 256
gh release view <tag> --repo clastix/cluster-api-control-plane-provider-kamaji --json assets \
  --jq '.assets[] | [.name, (.digest | ltrimstr("sha256:"))] | @tsv'
# The commit of the tag of Kamaji, and the SHA-256 of each file of its chart there.
gh api repos/clastix/kamaji/commits/<tag> --jq .sha
git -C <a clone of clastix/kamaji at that commit> ls-tree -r --name-only HEAD charts/kamaji |
  while read -r file; do echo "$file $(git -C <the clone> cat-file blob "HEAD:$file" | shasum -a 256 | cut -d' ' -f1)"; done
curl -fsSL https://clastix.github.io/charts/index.yaml # the digest of kamaji-etcd at its version
curl -fsSL https://raw.githubusercontent.com/metallb/metallb/<tag>/config/manifests/metallb-native.yaml | shasum -a 256
curl -fsSL https://get.helm.sh/helm-<version>-linux-amd64.tar.gz.sha256sum
```

`pnpm e2e:pins:check` checks each file of the pin of Kamaji against its digest,
and two ties of that pin are checked by hand, with the two commands of the
commit and of the files of the chart above, whenever it changes: that its commit
is the one of the tag of its version, since the version names the image that
helm installs and the commit the files of the chart; and that its files are
every file of `charts/kamaji` at that commit, since a file left out of the pins
is left out of the chart that helm installs.

## Safety

The scripts follow the rules of the kit for development and tests, and those
of SPEC-0002:

- **What a run that was cut leaves on a cluster.** A restricted session that a
  signal cut, whose own end then does not run, leaves its identity on the
  cluster of the definitions, as a run on a workstation found: the namespace
  and the ServiceAccount `freelens-capi-restricted`, and five ClusterRoles and
  two ClusterRoleBindings named after it, such as
  `freelens-capi-restricted-definitions`. They stay until
  `pnpm e2e:cluster:down` or the next start of that session, which removes
  them first, the roles and the bindings by the label of the identity and the
  namespace with the ServiceAccount, with its kubeconfig files, before it makes
  them again (`removeLeftovers` of
  `integration/__tests__/clusters-restricted.tests.ts`). Under the command of
  the pass the file with the token of the identity is in the profile, which
  the end of the theme removes; the token lasts an hour.

  Cut in one of the cases that make the controllers of SPEC-0006, P21, it leaves
  their namespace too, `freelens-capi-controllers`, and every session after it
  on the same cluster reads two controllers that do not run. `pnpm test:long`
  deletes that namespace when the restricted session failed; after a run of that
  session alone `kubectl delete namespace freelens-capi-controllers` does, with
  the kubeconfig of that cluster, and so does the start of the session of the
  controllers.

- **A private state folder.** `$XDG_STATE_HOME/freelens-capi-extension`, or
  `~/.local/state/freelens-capi-extension`, readable by the user alone, refused
  when it is a symbolic link or inside the repository. It holds, for each kind
  cluster, a kubeconfig and the record of its node, and the cache of the
  downloads, the local repository and configuration of clusterctl and the cache
  of kubectl. One run at a time uses it, under a lock; a lock left by a run
  that was killed is taken over.
- **Names global to the Docker daemon.** The names of the kind clusters,
  `freelens-capi-definitions`, `freelens-capi-management` and
  `freelens-capi-kamaji`, and of the workload clusters, `freelens-capi-md` and
  `freelens-capi-mp`, those of the captures and `freelens-capi-upgrade`, are
  those of
  containers and labels of the Docker daemon, which every user and every state
  folder on it shares. When the scripts create a kind cluster, they record the
  ID of its node container in the state folder; they use a kind cluster again
  only when the state folder has its kubeconfig and that record, and refuse one
  of the same name that they did not create from it.
- **A kubeconfig of their own, one context.** kind writes it there, and no
  command of the scripts reads another: every command they run gets that
  kubeconfig, or one that does not exist, no kuberc, and nothing else of the
  environment of the user but what finds the tools and the local Docker.
  clusterctl gets a home and a configuration folder of the scripts, and their
  configuration file. Before every request the scripts check the kubeconfig:
  one context, which is current; one cluster, over HTTPS, on a loopback address
  with a port, verified with the authority that kind generated and through no
  proxy; one user, the client certificate of kind. Then the node: the container
  that they recorded, named and labelled as kind does, running, and publishing
  the API server on that address and port. They refuse anything else.
- **The kubeconfig of the user is never written.** The scripts never point a
  command at it. They fingerprint it before and after each run, failed or not,
  and report a change, which only another program can have made.
- **The local Docker.** Every command that uses Docker, `down` and `demo`
  included, first refuses a Docker reached other than through a Unix socket,
  by `DOCKER_HOST` or by the current context, and one that does not run Linux
  containers. `down` checks it under the lock of the run, and gives back the
  setting of the host that the cluster of the captures changed before it stops
  there (SPEC-0028, P2).
- **Official files, pinned.** Cluster API comes from the assets of its release
  and the source at the commit of its tag, checked by digest. Nothing of it is
  copied into the repository, patched or rebuilt.
- **`down` deletes what `up` created, and nothing else.** It deletes a kind
  cluster of the scripts only when its node is the container that the state
  folder recorded, the cluster of the real project first, so that no
  controller creates a node of a workload cluster again; a cluster of the same
  name made by anyone else is left in place. Then the containers of the
  workload clusters, with their volumes, only when the state folder records
  the cluster of the real project that created them. The development provider
  gives each of them the labels of kind, `io.x-k8s.kind.cluster` with the name
  of the workload cluster, which is why kind lists the workload clusters too,
  and `io.x-k8s.kind.role`, `control-plane`, `worker` or
  `external-load-balancer`; and it names each one after the workload cluster,
  `<cluster>-lb` for the load balancer and `<cluster>-<machine>` for a node,
  never as kind names the nodes of a kind cluster. `down` finds them by the
  first label; when one of them is not so named or has another role, it leaves
  every container of that workload cluster in place, and fails. When the kind
  clusters cannot be listed, it deletes nothing. It tries every step, checks
  what is left, and fails, saying which step failed, when one did; it then
  keeps the state, for the next run to try again.
- **The clusters of the captures.** A capture of the fixtures makes its
  workload cluster on the cluster of the real project, named as the namespace
  of its state, such as `freelens-capi-healthy`, and deletes it at its end,
  whether it succeeded or not; the hooks of the scripts that it gives the
  annotations of Machines, named `test-environment`, it removes first, and a
  paused Cluster it resumes. `down` deletes the containers of these clusters as
  it deletes those of the demo, by their label, when the state folder records
  the cluster of the real project, so a capture that was killed leaves nothing
  behind it once the environment is taken down. The same holds for the workload
  clusters of the test of S7, named `freelens-capi-s7-infra-only` and
  `freelens-capi-s7-cp-only`, which it deletes at its end with their namespace.
- **The cluster of the upgrade.** `pnpm e2e:upgrade` writes to the cluster of
  the real project alone, with the checks of a capture before it and that of the
  target before every request, and to one workload cluster alone,
  `freelens-capi-upgrade`. `start` refuses one that is there; `defer` and
  `resume` read the entry of the MachineDeployment before they write, change
  that annotation alone, and refuse a topology of another shape than the one
  that `start` made. Unlike a capture, the command leaves its workload cluster
  in place between its steps, so a review that stops halfway leaves it on the
  real project until `pnpm e2e:upgrade end`; `down` deletes its containers as it
  deletes those of the captures (SPEC-0012, "Manual verification").
- **The cluster of the captures of Kamaji.** `pnpm e2e:cluster:up:kamaji` and
  `pnpm e2e:fixtures:capture:kamaji` run on Linux on amd64 alone, and refuse any
  other system or processor before any request; the capture changes the host
  only once it has checked the cluster of the captures and its providers. They
  write to the cluster of the captures and to the containers of its workload
  clusters, as the real project, and to one setting of the kernel of the host
  besides the limits of inotify, `net.netfilter.nf_conntrack_max`, whose value
  before they changed it they record in the state folder once they have set it,
  and which `pnpm e2e:cluster:down` gives back, also when Docker or kind keep it
  from deleting anything, and with no sudo when the host holds it already,
  failing and keeping the state when it cannot (SPEC-0028, P2, P3). `down`
  deletes that cluster, before the cluster of the definitions, and the
  containers of its workload clusters, those of the helper of
  `kamaji-provisioning` among them, when the state folder records that cluster.
  The objects that hold a state are of the scripts, in the namespace of the
  state: a ResourceQuota on Pods, deleted with the namespace, and the finalizer
  of the scripts on a KamajiControlPlane, which the capture removes before it
  deletes the workload cluster. The chart of Kamaji is installed with its
  telemetry disabled, so that a capture sends nothing out.
- **The limits of inotify, on Linux.** The nodes of the workload clusters need
  more instances of inotify than some systems give: with too few, their
  containers exit with code 255 as they start, and the health check of the
  ClusterClass replaces them again and again. `up` and a capture of the
  fixtures raise them to the values of the troubleshooting page of the book of
  Cluster API, `fs.inotify.max_user_instances` to 8192 and
  `fs.inotify.max_user_watches` to 1048576, when they are lower, with
  `sudo -n sysctl`, or say that they could not and that the workload clusters
  may fail.

What the scripts cannot see:

- **The workload clusters are published on the network.** kind publishes the
  API server of its node on the loopback address alone, and the development
  provider does the same for the control plane Machines of the workload
  clusters, but it publishes the load balancer of each workload cluster on
  every address of the machine, with ports that Docker picks: the API server,
  and the statistics of HAProxy. The API servers ask for the client
  certificates of their clusters, which only the management cluster holds;
  keep the demo down on a network you do not trust.
- **The socket that the provider uses.** The scripts check that the node of
  the management cluster mounts `/var/run/docker.sock`, by the place where it
  is mounted, not by the daemon behind it. Where two daemons run on one
  machine, such as a rootless one beside the rootful one, the development
  provider creates the workload clusters on the daemon of that path on the
  host of the node, which may not be the one the scripts inspect; then `down`
  finds none of its containers and reports nothing left. On Docker Desktop for
  Linux, the limits of inotify that matter are those of its virtual machine,
  not of the host the scripts raise them on.
- **The images.** The node image of the kind clusters is `kindest/node` at the
  version of `managementKubernetes`, and the development provider takes the
  image of the nodes of the workload clusters by their version of Kubernetes,
  both by tag. The images that the manifests of the releases name, of the
  controllers, of cert-manager, of kindnet and of the load balancer, are
  pulled by the tags the manifests give them. The digests pin the manifests,
  which name the images.

`down` leaves in the state folder the cache of the downloads, which the next
run checks before using it, the local repository and configuration of
clusterctl, which every run writes again, and the cache of kubectl; in the
cache of Docker, the images it pulled for the nodes and the load balancers;
and the `kind` network of Docker, which kind shares between all its clusters.
Removing the state folder removes what it holds.

### What the command of the pass writes and downloads

`pnpm pre-review` writes to no cluster: it applies the fixtures through the
scripts, which check their target, and its walks only read, but for the same
apply that the walk on the cluster of the definitions makes between its two laps
(SPEC-0007, "Safety"). On the machine it writes the folder of its run, outside
the repository and the state folder, which it refuses as an output; for each
theme a profile of Freelens dev under the temporary directory, readable by the
user alone, with copies of the kubeconfigs of the scripts for the clusters of
the run, which it removes when the application ends; and `dist/`, which it
builds. It never runs `sudo`: on Linux the sandbox helper of Electron must be
setuid root already, as `integration-tests.yaml` makes it. It refuses to start
with a variable of a planted run set, and drives no application that it did not
start, but the one that the second form names. The command itself downloads
nothing; the sessions that it runs download what they download alone, the
package of the Kamaji extension at its first run, through the scripts and their
cache. The records, the lines of the reporter and the report hold no path of the
checkout, of the home or of the temporary directory, which one function replaces
with a word in every line written.

### The writes of the session of the tree

The session of the tree of a Cluster writes to the cluster of the definitions
alone, through the scripts, with `openDefinitions`, under the lock of the state
folder, with the target checked before every request (SPEC-0005, "Tests", "In
Freelens", 6, 9): on the objects of `healthy`, the annotation
`cluster.x-k8s.io/paused` of a worker Machine, a Machine of its own,
`freelens-capi-healthy-d2lgq-a0000`, and the condition `Ready` of another
worker through the status subresource; and the large Cluster in its namespace
("The large Cluster of the session of the tree"), with the 501 Warning events
about its workers, which go with that namespace. It records the version that
the answer to each write on the objects of `healthy` gives, and fails at once
when it is the one before the write, so that its check of "Safety" tells its
writes from those of the frame. It undoes each write at the end of its part,
also when a check failed, and its end undoes what a part could not; it checks
that its Machine and the namespace of the large Cluster are gone. A run that was
killed in step 6 can leave a write on `healthy`, which the next apply of the
fixtures replaces.

### The writes of the sessions of the overview

The session of the overview writes to the cluster of the definitions alone,
through the scripts, with `openDefinitions`: the condition `Ready` of a worker
Machine of `healthy` through the status subresource, which it undoes at the end
of its step, also when a check failed, recording the version that the answer to
each write gives, so that its check of "Safety" tells its writes from those of
the frame (SPEC-0006, "In Freelens", 8). It reads the cluster with no Cluster
API alone, and writes nothing there. The session of the large management cluster
makes and deletes its set in `freelens-capi-overview-large`, and writes and
undoes the condition `Ready` of one of its workers ("The large management
cluster of the session of the overview"). The session of the overview on the
real project writes nothing.

### The writes of the sessions of the Machines

The two sessions of the Machines write to a cluster through the scripts alone,
never from the frame, with the target checked before every request, never on
the current context, and each undoes its write at the end of its part, also
when a check failed (SPEC-0008, "Tests", "Safety").

- **On the cluster of the definitions**, with `openDefinitions`, the session
  of the Machines writes once, in its case of P7: it removes the finalizers of
  the worker Machine of `deleting`, with a merge patch, so that the API server
  lets go of a Machine that the scripts had already deleted, and reads what the
  details say once it is gone. At the end of that case, also when a check
  failed, it closes its session of the scripts, which holds the lock of the
  state folder, applies the set of `deleting` again with the command of the
  scripts, `fixtures-up deleting`, as `pnpm e2e:fixtures:up deleting` does,
  opens its session again, and records the versions that the apply gave the
  objects of that namespace as writes of its own, so that its check of the
  versions tells them from a write of the frame; the end of the session applies
  the set when the case could not. A run that was killed in that case leaves
  the namespace of `deleting` without that worker, which the next apply of the
  fixtures gives back. No other case writes: what the session reads back of
  the cluster, it reads with `kubectl get` through the same session of the
  scripts.
- **On the cluster of the real project**, with `openRealProject`, the session
  of the Machines on the real project writes the two hooks of the scripts,
  the annotations `PRE_DRAIN_HOOK` and `PRE_TERMINATE_HOOK` of
  `e2e/scripts/states.mts`, on one worker of the MachineDeployment of
  `freelens-capi-md`, deletes that Machine, and removes each hook once it has
  read the stage that the hook holds. At the end of the case, also when a check
  failed, it removes both hooks if the Machine is still there, so that the
  controllers end its deletion, and the end of the session tries again when
  that failed. The deletion is not undone: the MachineDeployment replaces the
  worker, and the case ends only once the replacement is Running and the
  Cluster and its MachineDeployment report what they reported before, ten
  minutes from the deletion at most. The configuration of the tier runs this
  session last, so no other session of the tier runs after its deletion, and a
  case that fails once the deletion is sent still waits at its end, within
  those ten minutes, until the workers are Running and the Cluster reports
  what it reported before: what runs next, the end of the job or another run
  on the same project, finds the demo as it was, with a worker of a new name,
  its infrastructure machine, its bootstrap object and its Node, or the words
  of what was not yet so in the log of the case.
- **What the frame may not send.** Each session records the requests of the
  renderer. The one on the definitions fails on a request to the groups that
  the views read that is not a GET, on an object of the fixtures whose version
  is neither the one that it had nor the one that a write of the session gave
  it, on a request that reads a Secret or asks for a kind of Cluster API or of a
  provider at `v1beta1`, from the moment at which the frame first showed the
  page of the Machines, and on a request for the KubeadmConfigs, or for their
  definition by its name, sent while the frame shows the page of the Machines,
  the details of a Machine or the panel of a Machine in the details of the
  host: the page and the details open a KubeadmConfig at its node in the tree
  and never read one, whose list returns the join tokens and the files of its
  spec in clear (SPEC-0008, "Safety"). The tree reads the KubeadmConfigs, so
  the session closes the window of that check before it takes the frame to
  another page (`requestsWithin`, `v1beta1Requests` and `kubeadmConfigRequests`
  of `integration/__tests__/request-checks.ts`). The one on the real project
  fails on a request of the frames that is not a GET, to any group, but
  `POST /api/metrics`.
- **Each check seen failing once**, on a run planted for it: on the
  definitions `TEST_PLANT_WRITE`, `TEST_PLANT_SECRET_READ`,
  `TEST_PLANT_V1BETA1_READ` and `TEST_PLANT_KUBEADM_CONFIG_READ` ("The session
  of the Machines"), the label of the first removed through the scripts at the
  end of the session; on the real project `TEST_PLANT_WRITE`, a label that the
  frame patches on the control plane Machine of `freelens-capi-md`, which the
  end of the session removes through the scripts.

### The writes of the sessions of the MachineDeployments

The two sessions of the MachineDeployments and of the MachineSets write to a
cluster through the scripts alone, never from the frame but in a planted run,
with the target checked before every request (SPEC-0009, "Safety", "Tests").

- **On the cluster of the definitions**, with `openDefinitions`, the session of
  the MachineDeployments and of the MachineSets makes a namespace of its own,
  which the namespace filter does not select, `freelens-capi-own-deployment`,
  with a MachineDeployment, its Cluster, its MachineSets and their Machines,
  copies of those of a set of the fixtures with no finalizer. It makes it twice:
  in one case it opens the details of the MachineDeployment by their address,
  deletes it and checks that the details say so; in the next it sets a label on
  the MachineDeployment with a merge patch, which its row and its details have
  to show with no reload, and removes it. Each case deletes the namespace at its
  end, also when a check failed. It writes on none of the fixtures: the label
  and the deletion of SPEC-0009, "Tests", are on objects of its own.
- **On the cluster of the real project**, with `openRealProject`, the session of
  the MachineDeployments on the real project starts one rollout of the
  MachineDeployment of `freelens-capi-md`, with `clusterctl alpha rollout
  restart`, which writes `spec.rollout.after` ("The sessions of the real tier in
  Freelens"). The rollout is not undone: the MachineDeployment keeps that
  instant, and its two workers, their Nodes and its MachineSet are new ones, of
  the same health. The session waits it out, also when a check failed. A run
  that is killed inside the rollout leaves it running, and the controllers bring
  it to its end.
- **What the frame may not send.** The session on the definitions fails on a
  request to the groups that the views read that is not a GET, on an object of
  the fixtures with another version after it than before, on a request that
  reads a Secret, on one for a kind of Cluster API or of a provider at
  `v1beta1`, on one, of any verb, for the `scale` subresource of a resource of
  Cluster API (`scaleRequests` of `integration/__tests__/request-checks.ts`),
  and on one, of any verb, for the KubeadmConfigTemplates sent while the frame
  shows any page but the tree, which reads them: the two pages, that of the
  Machines under the chip of an owner, that of the Clusters and the details of
  the host (`kubeadmTemplateRequests` of
  `integration/__tests__/cluster-classes-checks.ts`). The one on the real project
  fails on a request of the frames that is not a GET, to any group, but
  `POST /api/metrics`.
- **A planted run for each check**, which has to be seen failing once: on the
  definitions `TEST_PLANT_WRITE`, `TEST_PLANT_SECRET_READ`,
  `TEST_PLANT_SCALE_READ`, `TEST_PLANT_V1BETA1_READ` and
  `TEST_PLANT_TEMPLATE_READ` ("The session of the MachineDeployments and of the
  MachineSets"), the label of the first removed through the scripts at the end
  of the session, also after a failure; on the real project `TEST_PLANT_WRITE`,
  a label that the frame patches on the MachineDeployment of `freelens-capi-md`,
  which the end of the session removes through the scripts, and
  `TEST_PLANT_FAILED_ROLLOUT`.

### The writes of the sessions of the MachinePools

The two sessions of the MachinePools write to a cluster through the scripts
alone, never from the frame but in a planted run, with the target checked before
every request, and each undoes its write, also when a check failed (SPEC-0010,
"Safety", "Tests").

- **On the cluster of the definitions**, with `openDefinitions`, the session of
  the MachinePools makes a namespace of its own, which the namespace filter does
  not select, with one MachinePool, its Cluster, its KubeadmConfig and its
  infrastructure pool, copies of those of `machine-pool-states` with no
  finalizer and none owned by the MachinePool, opens the details of the MachinePool by their address, deletes it,
  checks that it is gone and that the details say so, and deletes the namespace
  at its end, also when a check failed. It is none of the
  fixtures, whose pools carry the finalizer of the controller, which nothing
  removes on a cluster that runs no controller.
- **On the cluster of the real project**, with `openRealProject`, the session of
  the MachinePools on the real project sets the replicas of the MachinePool in
  the topology of `freelens-capi-mp`, 2 and then 1 again ("The sessions of the
  real tier in Freelens"). The way back may leave another Machine and another
  Node than those that it found, with the same health, since no Node of that
  Cluster becomes ready. A run that is killed inside the scale leaves the pool
  at 2 replicas, a state that the other sessions of the tier read and compare as
  any other.
- **What the frame may not send.** The session on the definitions fails on a
  request to the groups that the views read that is not a GET, on an object of
  the fixtures with another version after it than before, on a request that
  reads a Secret, on one for a kind of Cluster API or of a provider at
  `v1beta1`, on one, of any verb, for the `scale` subresource of a resource of
  Cluster API (`scaleRequests` of `integration/__tests__/request-checks.ts`),
  and on one, of any verb, for the KubeadmConfigs sent while the frame shows the
  page of the MachinePools, the details of the host of a MachinePool or the page
  of the Machines under the chip of a pool. The tree, which reads the
  KubeadmConfigs, is out of that window. The one on the real project fails on a
  request of the frames that is not a GET, to any group, but
  `POST /api/metrics`.
- **A planted run for each check**, which has to be seen failing once: on the
  definitions `TEST_PLANT_WRITE`, `TEST_PLANT_SECRET_READ`,
  `TEST_PLANT_SCALE_READ`, `TEST_PLANT_V1BETA1_READ` and
  `TEST_PLANT_CONFIG_READ` ("The session of the MachinePools"), the label of the
  first removed through the scripts at the end of the session, also after a
  failure; on the real project `TEST_PLANT_WRITE`, a label that the frame
  patches on the MachinePool of `freelens-capi-mp`, which the end of the session
  removes through the scripts, and `TEST_PLANT_FAILED_SCALE`.

### What the sessions of the control planes may not send

The two sessions of the control planes send no write from the frame but in a
planted run, and one of them writes one status through the scripts (SPEC-0011,
"Safety", "Tests").

- **On the cluster of the definitions**, with `openDefinitions`, the session of
  the control planes writes the reason of `APIServerPodHealthy` of the one
  Machine of `control-plane-single`, through the status subresource, waits until
  the table of the Members shows it with no load of the frame, and puts back the
  conditions that it read before, also when a check failed. No controller runs
  on that cluster, so nothing else writes them.
- **What the frame may not send.** That session fails on a request to the groups
  that the views read that is not a GET, on an object of the fixtures with
  another version after it than before, but that Machine, which must have the
  version of the last write of the session, on a request that reads a Secret, on
  one for the KubeadmConfigs or for the KubeadmConfigTemplates outside the tree,
  which lists them (`kubeadmConfigurationRequests` of
  `integration/__tests__/control-planes-checks.ts`), on one for a
  kind of Cluster API or of a provider at `v1beta1`, and on one for the
  KubeadmControlPlaneTemplates but the `get` of one that it opened
  (`templateRequestsNotAllowed` of the same module), or for these or the
  KubeadmConfigTemplates while the frame shows the page of the ClusterClasses
  (`kubeadmTemplateRequests` of `integration/__tests__/cluster-classes-checks.ts`).
- **On the cluster of the real project**, the session of the control planes
  fails on a request of the frames that is not a GET, to any group, but
  `POST /api/metrics`. It reads each control plane and each Machine with a
  jsonpath of the fields that it compares, never a whole KubeadmControlPlane,
  which holds the kubeadm configuration.
- **A planted run for each check**, which has to be seen failing once: on the
  definitions the six of "The session of the control planes", on the real
  project `TEST_PLANT_WRITE`. The label that a planted write leaves goes at the
  end of the session, through the scripts, also after a failure.

### What the sessions of the ClusterClasses may not send

The two sessions of the ClusterClasses write to no cluster but in a planted run,
neither from the frame nor through the scripts (SPEC-0012, "Safety", "Tests").

- **On the cluster of the definitions**, the session of the ClusterClasses fails
  on a request to the groups that the views read that is not a GET, on an object
  of the fixtures with another version after it than before, on a request that
  reads a Secret, on one for a kind of Cluster API or of a provider at
  `v1beta1`, on one that asks by its name for the definition of a template
  (`templateDefinitionRequests` of
  `integration/__tests__/cluster-classes-checks.ts`), and on one for the
  KubeadmControlPlaneTemplates or for the KubeadmConfigTemplates sent while the
  frame shows the page of the ClusterClasses or the details of the host of a
  class (`kubeadmTemplateRequests` of the same module). That leaves out the
  tree, which lists the KubeadmConfigTemplates, and the details of a
  KubeadmControlPlaneTemplate on the page of the control planes, which get the
  one that they show (SPEC-0011, P15). The list of the definitions, which the
  frame of a cluster keeps, is none of these (SPEC-0004, S2).
- **What a view may not show.** The set `topology-states` holds texts marked
  `never-shown-` in places that a view leaves out, the values of the variables
  and what the patches write among them (SPEC-0012, P15). The session takes them
  from the files, with those that another set marks (`markedTextsOf` of the same
  module), and fails when one is in a text of the extension that its cases read.
- **On the cluster of the real project**, the session of the ClusterClasses
  fails on a request of the frames that is not a GET, to any group, but
  `POST /api/metrics`. It reads the variables and the patches of the class with
  a jsonpath of their names alone.
- **A planted run for each check**, which has to be seen failing once: on the
  definitions the six of "The session of the ClusterClasses", on the real
  project `TEST_PLANT_WRITE`. The label that a planted write leaves goes at the
  end of the session, through the scripts, also after a failure.

### The writes of the session of the events

The session of the events writes to the cluster of the definitions alone,
through the scripts, with `openDefinitions`, under the lock of the state folder,
with the target checked before every request, never on the current context and
never from the frame (SPEC-0017, "Tests"):

- the objects of `healthy`, from their files, the MachinePool of
  `machine-pool-without-machines` and the IPAddressClaim of `no-status`, the two
  with no owner, with `applyObjects`, in `freelens-capi-events`, a namespace of
  the scripts that no state holds;
- 42 Events of the core group in that namespace, each with the label
  `test-environment.freelens.app/session: events`: 39 about eight of these
  objects, one about a Pod that does not exist, and two about former objects,
  each with another `uid`: a Machine of the name of a worker and a KubeadmConfig
  of the name of the one with no event. The texts are made up, the content of a
  file in the message of `FailedScaleUp` among them, which is no credential;
- while the tree is open, a merge patch of the count and of the time of one
  Event, one Event more, about the MachineDeployment, and the deletion of the
  Event about a KubeadmConfig.

It records its writes with their times and prints them. Its end, also when a
step failed, deletes the namespace, with the objects and the Events in it, and
checks that it is gone; its start deletes first one that a run that was killed
left. No session writes an Event in the namespace of a state of the fixtures.
The label of `TEST_PLANT_WRITE` is on an object of that namespace and goes with
it. The case of the events of the session of the Machines on the real project
writes nothing.

### The writes of the session of the providers

The session of the providers writes to the cluster of the definitions alone,
through the scripts, with `openDefinitions`, under the lock of the state folder,
with the target checked before every request, never on the current context and
never from the frame (SPEC-0016, "The objects of the session"). It applies, in
`freelens-capi-providers`, a namespace of the scripts that no state holds,
objects of the kinds of the Cluster API Operator, an entry of the inventory of
`clusterctl` and one Deployment, and no Secret and no ConfigMap, whose names
alone its objects hold. The definitions of the operator are on that cluster and
the operator is not, so nothing answers those objects, and the scripts write
their status. The Deployment is scaled to none, so it has no Pod and pulls no
image; the module that makes those of the session of the controllers makes it
too. One provider is being deleted, held by the finalizer of the scripts. Every
address, user, password and value that the objects hold is made up. While they
stand, every view of the cluster reads more providers than the definitions name,
so no other session runs meanwhile, and the session removes at its start what a
run that was killed left. Its end, also when a case failed, takes the finalizer
off, deletes the namespace with its objects and checks that it is gone.

### The writes of the session of the ClusterResourceSets

The session of the ClusterResourceSets writes to the cluster of the definitions
alone, through the scripts, with `openDefinitions`, under the lock of the state
folder, with the target checked before every request, never on the current
context and never from the frame (SPEC-0014, "Tests"). It applies the objects of
`add-on-states` in `freelens-capi-add-on-states`, three Clusters, the
ClusterResourceSets and their bindings, and no Secret and no ConfigMap, whose
names alone the sets hold. One set is being deleted, held by its finalizer. It
reads `bootstrap-content` of the fixtures too, and writes nothing to it. Its
end, also when a case failed, takes the finalizers off its objects, deletes the
namespace with them and checks that it is gone. The label of `TEST_PLANT_WRITE`
is on an object of that namespace and goes with it.

### The writes of the sessions of the actions

The session of the actions on the cluster of the definitions writes there alone
(SPEC-0018, "Tests", "Safety"). Through the scripts, with `openDefinitions`,
under the lock of the state folder, with the target checked before every
request, never on the current context, it writes:

- the objects of `integration/__tests__/actions-objects.ts` in
  `freelens-capi-actions`, a namespace of the scripts that no state holds, with
  no Secret and no ConfigMap;
- a ValidatingAdmissionPolicy and its binding, both named
  `freelens-capi-actions-replicas`, the two objects of the whole cluster that it
  makes. The binding selects that namespace alone, by its name, and the policy
  refuses 7 replicas on a MachineDeployment and nothing else, until the session
  ends: a later step that asks for 7 passes alone and fails in the whole session;
- on the MachineDeployments of that namespace, the numbers that another client
  sets while a confirmation is open, and one of them deleted, its MachineSet
  left, and made again under its name.

Its frame writes too, which a user does: a PATCH of the number of replicas of an
object of that namespace, for each confirmation that a step confirms, and one
question about a permission, a SelfSubjectAccessReview, which stores nothing, for
each that it opens. A step names every one, whole, and one more fails it. With
`TEST_PLANT_WRITE` the frame also patches a label of the MachineDeployment, which
goes with the namespace. Its end, also when a step failed, deletes the policy,
the binding and the namespace, and checks that they are gone; its start deletes
first what a run that was killed left. The policy that such a run leaves refuses
nothing outside that namespace.

The restricted session writes nothing from its frame that the cluster takes: its
case of the button Scale sends one PATCH, which the cluster refuses with a 403,
since no role of its identity may patch, and the object keeps its version.

The session on the real project, `integration/__tests__/actions-real.tests.ts`,
writes to that cluster alone. Through the scripts, with the target checked before
every request, it makes in `default` a MachineDeployment,
`freelens-capi-md-actions`, and a MachineSet, `freelens-capi-md-actions-set`, of
0 replicas, in the Cluster `freelens-capi-md`, whose topology says nothing of
them. Its frame writes the number of replicas of these two, 1 and then 0. Its
end, also when a check failed, deletes both and waits until they are gone with
their Machines, and its start deletes first those that a run that was killed
left. Such a run can leave a Machine more in that Cluster until then; to remove
the two by hand, with the kubeconfig of that cluster:

```sh
kubectl delete machinedeployments.cluster.x-k8s.io freelens-capi-md-actions \
  --ignore-not-found
kubectl delete machinesets.cluster.x-k8s.io freelens-capi-md-actions-set \
  --ignore-not-found
```

### The writes of the sessions of the health checks

The session of the health checks and of the drain rules on the cluster of the
definitions writes nothing, from the frame or through the scripts; only its run
with `TEST_PLANT_WRITE` does, and its end removes what that wrote (SPEC-0013,
"Tests"). The session on the real project,
`integration/__tests__/machine-health-checks-real.tests.ts`, writes to that
cluster alone, through the scripts, with the target checked before every
request, never on the current context and never from the frame:

- a MachineDrainRule of a name of its own in `default`, whose behavior is `Skip`
  and which selects the workers of `freelens-capi-md`. It removes the rule at
  the end of that case, also when a check failed, and before it marks a Machine,
  so that no drain of the session follows the rule;
- on one worker of the MachineDeployment of `freelens-capi-md`, the annotation
  `PRE_DRAIN_HOOK` of `e2e/scripts/states.mts`, then
  `cluster.x-k8s.io/remediate-machine`, which asks its health check for its
  remediation. Its owner deletes the Machine and makes another, and the hook
  holds the deletion until the session has read it. The session then removes the
  hook, also when a check failed, and ends once the replacement runs and the
  project is at rest. The remediation is not undone: the demo has a worker of a
  new name, with its Node, as after the session of the Machines. When a check
  failed and the owner did not delete the worker within ten minutes, the session
  takes the annotation back, so that no owner replaces that worker during the
  sessions after it.

A run that is killed can leave the rule, with which the walk of the pass on the
demo finds a page of the drain rules that is not empty, and the hook, which
holds the worker that its owner deletes. The next run of the session removes the
rule of that name, the hook and the annotation from the workers of
`freelens-capi-md` before its first case, and waits for the workers to run, ten
minutes at most.

### What the session of the IP addresses and of the runtime extensions may not send

The session of the IP addresses and of the runtime extensions writes nothing to
the cluster of the definitions (SPEC-0015, "Safety"). Its objects are those of
the fixtures, which a command of the scripts applies before it,
`pnpm e2e:fixtures:up ip-addresses`, on that cluster alone; the creation times
that it compares are read through the scripts, with `openDefinitions`, never on
the current context. The frame may send no request but a GET, to any group, but
`POST /api/metrics`; it may ask for no Secret, the one that the annotation of an
ExtensionConfig names included, for no Service, the one of its endpoint
included, for no kind of Cluster API at `v1beta1`, and for nothing of
`ipam.cluster.x-k8s.io` and of `runtime.cluster.x-k8s.io` at another version than
`v1beta2`, while the pools of the test environment are read at the version of
their definition. Nothing calls the address of an extension, and no server
answers there. The path of a service, the user, the password, the path and the
query of a URL, the bundles and the values of the settings of the fixtures are
made up, each a text that starts with `never-shown-` or the base64 of one, and no
text that the session reads may hold them. The one write is that of the planted
run `TEST_PLANT_WRITE`, a label that the frame patches on a claim of the
fixtures, which the end of the session removes through the scripts.

### The writes of the session of the IP addresses and of the runtime extensions on the real project

The session `integration/__tests__/ip-addresses-real.tests.ts` writes to the
cluster of the real project alone, through the scripts, with `openRealProject`,
with the target checked before every request, never on the current context and
never from the frame (SPEC-0015, P16):

- the namespace `freelens-capi-ip-addresses-real`, and in it the InClusterIPPool
  `freelens-capi-one-address`, whose one address is of a range kept for
  documentation, and the IPAddressClaims `freelens-capi-first` and
  `freelens-capi-second`, which name no Cluster;
- two ExtensionConfigs, which have no namespace: `freelens-capi-real`, of the
  test extension, and `freelens-capi-real-gone`, whose service is not there. The
  selector of both matches the namespace of the session alone, where no Cluster
  is, so no hook of theirs runs. The annotation of the first names a Secret, which
  the controller reads and the session does not.

Its end deletes the two ExtensionConfigs first, then the claims, the pool, which
its controller keeps while an address of it is in use, and the namespace, also
when a case failed, and each step is tried whatever became of the one before.
Its start removes the same objects first, by their names, which a run that was
killed leaves. An ExtensionConfig whose discovery fails must not stay: the core
manager, when it starts again, tries the discovery of each for 60 seconds, then
ends, and no Cluster of the project is reconciled any more. The job of the real
project lists the ExtensionConfigs when a step of it fails. With no other run of
the session at hand, delete them with:

```sh
KUBECONFIG="${XDG_STATE_HOME:-$HOME/.local/state}/freelens-capi-extension/freelens-capi-management/kubeconfig" \
  kubectl delete extensionconfigs.runtime.cluster.x-k8s.io \
  freelens-capi-real freelens-capi-real-gone --ignore-not-found
```

The frame may send no request but a GET, but for `POST /api/metrics`; it may ask
for no Secret, for no Service, for the claims, the addresses and the
ExtensionConfigs at no version but `v1beta2`, and for no kind of Cluster API at
`v1beta1`. The pools of `in-cluster` are of the group of the claims, at the
version of their definition, `v1alpha2`, and the frame reads them there. The path
of the service that is not there and the value of the setting are made up, and
start with `never-shown-`: no text, attribute or tooltip that the session reads
may hold them.

### The writes of the steps of the pause

The steps of the pause of a Cluster are among the few whose frame writes: one
PATCH of a Cluster for each Pause and each Resume, and the question about the
permission, a POST that stores nothing, as each confirmation opens. They write
only to objects that the run made or that its scripts brought up (SPEC-0019,
"Tests"):

- on the definitions, to Clusters of their own in a namespace of theirs, which
  goes at the end, also after a failure. The Cluster that is being deleted is
  held by the finalizer of the fixtures, which the end of the steps takes away;
  the policy that refuses the pause goes with the rest;
- on the real project, to the Cluster `freelens-capi-md`, which they pause and
  resume, and to MachineDeployments outside its topology that the session makes.
  They end with nothing paused, also after a failure.

The steps of the pause of the rollouts send one PATCH of `spec.paused` of a
MachineDeployment for each Pause rollouts and each Resume rollouts that they
confirm, and the same question for each confirmation:

- on the definitions, to two MachineDeployments of the namespace of the session of
  the actions, whose field `kubectl` puts back, also after a failure;
- on the real project, to a MachineDeployment that they make beside that of the
  session, `freelens-capi-md-actions-rollouts`, in `freelens-capi-md` and outside
  its topology. Through `kubectl` they make a MachineHealthCheck that selects its
  Machines alone and a copy of its infrastructure template, change the reference
  of the MachineDeployment to that copy, scale it, and mark one of its Machines
  with `cluster.x-k8s.io/remediate-machine`. Their end deletes the MachineHealthCheck,
  the MachineDeployment and the copy, which have that one name, also after a
  failure, and their start deletes first what a run that was killed left.

`kubectl` makes the changes that stand for somebody else, on the cluster of the
run and never on the current context.

### The writes of the steps of the restart of a rollout

On the cluster of the definitions the steps of
`integration/__tests__/actions-restart.ts` write in the namespace of their
session alone, but for one policy (SPEC-0020, "Tests"). The frame sends what a
user does: a PATCH of `spec.rollout.after` of a MachineDeployment or of a
KubeadmControlPlane for each confirmation that a step confirms, and one question
about a permission, a SelfSubjectAccessReview, which stores nothing, for each
that it opens. Through `kubectl` they write the replicas, the date and the
strategy of one MachineDeployment and `spec.paused` of its Cluster. A step puts
back, also when it failed, the replicas, the strategy and the pause that it
wrote; the dates of D4 stay, in a namespace that goes with its session. The
policy, a ValidatingAdmissionPolicy with its binding, both named
`freelens-capi-actions-date`, refuses a change of the date of a
MachineDeployment in that namespace and nothing else. The step deletes both at
its end, also when it failed, and first those that a run that was killed left.

On the real project the frame writes the date of the MachineDeployment of
`freelens-capi-md`, then that of its control plane, and neither is undone: the
Machines, their Nodes and the MachineSet are new ones. Through `kubectl` a step
writes an annotation, `freelens-capi-actions-restart`, on the entry of that
MachineDeployment in the topology of the Cluster, and takes it away, also when a
check failed. A run that is killed inside a rollout leaves it running, and the
controllers bring it to its end.

The steps of a date that the topology sets write on the cluster of the definitions in
one namespace more, `freelens-capi-actions-restart`, which goes at their end, also
when one failed. Through `kubectl` they write there the objects of `healthy`, the date
of the topology, an entry before that of the MachineDeployment and the annotation
`cluster.x-k8s.io/paused` of the Cluster, and last they take the finalizers of that
Cluster away and delete it, what it owns left. The frame
sends a PATCH of a date in the topology of that Cluster for each confirmation that a
step confirms, and the questions about a permission.

On the real project `kubectl` writes a date in the entry of the MachineDeployment in
the topology of `freelens-capi-md`, the frame writes it once more, and `kubectl` takes
the `rollout` out of that entry, also when a check failed. The Machines of that
MachineDeployment are new ones twice. `kubectl` also gives the class of that entry, in
its ClusterClass, a `rollout` with a strategy, and takes it away in the same way: every
Cluster of that class has the strategy meanwhile, which replaces no Machine. A run that
is killed can leave the strategy in the class, and the date in the topology: the next
restart from the views is then written there too.

### The writes of the steps of the deletion of a Cluster

These steps are among the few whose frame writes: the DELETE of one Cluster, and
the question about the permission, a POST that stores nothing, as each
confirmation opens. They delete only Clusters that the run made (SPEC-0026,
"Tests"):

- on the definitions, Clusters in the namespace `freelens-capi-deletion`, which
  goes at the end with what is left in it, its finalizers first, also after a
  failure. Two writes are over the whole cluster, and each step takes its own
  back, also after a failure: the policy `freelens-capi-actions-deletion` with
  its binding, which refuses the deletion of one Cluster of that namespace
  alone, and which the next run removes before its first step; and two
  annotations on the Node of the run, `cluster.x-k8s.io/cluster-name` and
  `cluster.x-k8s.io/cluster-namespace`, which the step expects not to find
  before it writes them: a run that was killed between the two leaves them, and
  the next one on that cluster fails at this step until somebody removes them;
- on the real project, the Clusters `freelens-capi-gone` and
  `freelens-capi-hooked`, in `default`. The end of each step removes the hook
  and deletes what is left, also after a failure, and its start deletes first
  what a run that was killed left. The Clusters of the environment are never
  written.

The restricted session deletes nothing: the identity may not, and the step reads
that the Cluster kept its version.

`kubectl` makes the changes that stand for somebody else, on the cluster of the
run and never on the current context.

### The writes of the steps of the deletion of a Machine

The frame of these steps deletes Machines, and nothing else (SPEC-0021,
"Safety"):

- **One DELETE for each deletion.** Each step compares every request of the frame
  that is no GET with those that it names, whole. A DELETE has an empty query, and
  its policy and the uid of its Machine in its body: with a body the API server
  ignores the query, a `dryRun` there too, and deletes.
- **No dry run from the frame.** The step that waits for its policy asks with
  `kubectl delete --dry-run=server`, which sends the dry run in the body.
- **On the cluster of the definitions**, the steps write in
  `freelens-capi-machines` alone, but for the policy
  `freelens-capi-machines-deletion` and its binding, which are of the whole
  cluster and act on that namespace. The end deletes the policy, then every
  finalizer, then the namespace, also when a case failed, and fails when
  something is left; the start deletes first what a run that was killed left.
- **On the cluster of the real project**, the frame deletes one worker, one
  instance of a MachinePool and one of three control plane Machines, and the
  steps wait for what takes their place. With `kubectl` they write the number of
  the control plane in the topology of `freelens-capi-md`, 3 and then 1 again,
  and a hook on the member that goes.

### The writes of the steps of the marks of a Machine

The frame of these steps writes one annotation of a Machine at a time, and
nothing else (SPEC-0021, "Safety"):

- **One PATCH for each mark**, set or taken off, a JSON patch with an empty
  query. It tests the uid of the Machine, then the annotation as the
  confirmation showed it, and adds or removes that key alone; on a Machine with
  no annotations at all it tests that there are none, and adds the map with that
  key. No dry run goes before it.
- **On the cluster of the definitions**, the steps write in
  `freelens-capi-marks` alone, which their end deletes, also when a case failed;
  the start deletes first what a run that was killed left. With `kubectl` they
  write the annotations and the conditions that stand for another client, and
  one health check.
- **On the cluster of the real project**, the frame marks workers of
  `freelens-capi-md`, one of which its owner then deletes at a scale down, and
  another for its remediation. With `kubectl` the steps write the number of the
  MachineDeployment in the topology of that Cluster, 1 and then 2 again, a
  pre-drain hook on the worker whose remediation is forced, and, at the end of
  each case, the three marks off.

### What the steps of the kubeconfig write, and where

On the cluster of the definitions, through the scripts, with the target checked
before every request, the steps make in the namespace of the session of the
actions, `freelens-capi-actions`, a Cluster, a ServiceAccount and a Secret, all
named after `freelens-capi-actions-access`; and, for the whole cluster, one
ClusterRoleBinding of that name, which makes the ServiceAccount an administrator
of that disposable cluster, as the user of a real kubeconfig is of its own. Its
token lasts an hour, goes from `kubectl` into the Secret, and is in no message
of the steps. The frame writes nothing to the cluster: it asks one question
about a permission for each confirmation that reads the Secret, a
SelfSubjectAccessReview, which stores nothing, and each step names its own.

On the machine they write what the feature writes: the copy and the record of
the entry, in `kubeconfigs/` in the folder of the extension in the profile of
Freelens dev, and the files that they choose, in a folder of their own under the
temporary directory, readable by the user alone. On Linux they open `/dev/full`
too, which keeps nothing.

Their end, also when a step failed, removes the entry with its files, the chosen
files, the Cluster, the Secret, the ServiceAccount and the binding, and their
start removes first what a run that was killed left. Until then such a run
leaves in the profile a kubeconfig whose token ends within the hour, and on the
cluster the binding, which `pnpm e2e:cluster:down` removes with the cluster. The
host keeps the preferences of an entry for good, so the steps empty the one that
they set.

On the real project their one write to the management cluster is the deletion of
the Secret `freelens-capi-md-kubeconfig`, by `kubectl`, which the control plane
writes again. The entry, its files and the chosen file go at the end. While they
are there they hold the administrator credential of that workload cluster: a run
that was killed leaves the copy in the profile until the cluster is removed in
the catalog. In the restricted session nothing is written.

### The writes of the steps of the scaling through a topology

On the cluster of the definitions the steps write in one namespace,
`freelens-capi-actions-scaling`, through the scripts, with the target checked
before every request, never on the current context: their objects, then the specs of
the Clusters that their cases change and put back. The two objects of the whole
cluster that they make are a ValidatingAdmissionPolicy and its binding, both named
`freelens-capi-actions-control-plane`, which refuse 5 and 7 members of a
KubeadmControlPlane in that namespace alone. Their end, also when a case failed,
deletes the policy, the binding and the namespace. To remove by hand those that a
run that was killed left, with the kubeconfig of that cluster:

```sh
kubectl delete validatingadmissionpolicybindings,validatingadmissionpolicies \
  freelens-capi-actions-control-plane --ignore-not-found
```

The frame writes what a user does: a PATCH of a number in the topology of a Cluster
of that namespace, or of a control plane there, for each confirmation that a step
confirms, a PATCH of a control plane with `dryRun=All`, which stores nothing, and
the questions about a permission. The restricted session writes nothing from the
frame there: its identity has, for that case, the ClusterRole of the steps of the
upgrade that patches the Clusters.

On the real project the frame writes three numbers in the topologies of
`freelens-capi-md` and of `freelens-capi-mp`, each twice, with the dry runs on the
control plane of the first. On that control plane `kubectl` writes the annotation
`cluster.x-k8s.io/paused` and a number, which the topology puts back, and takes the
annotation away, also when the case failed. A run that was killed can leave a number
of a topology higher than the demo has it, or that annotation, with which the
control plane does nothing until it is taken away.

### The writes of the steps of the upgrade

On the cluster of the definitions the steps of SPEC-0025 write in one namespace,
`freelens-capi-actions-upgrade`, through the scripts, with the target checked
before every request, never on the current context: the objects of the six sets
that they take, then the specs that their cases change. The two objects of the
whole cluster that they make are a ValidatingAdmissionPolicy and its binding,
both named `freelens-capi-actions-version`, which refuse one version in that
namespace alone. Their end, also when a case failed, deletes the policy, the
binding and the namespace, and their start deletes first a policy that a run that
was killed left. To remove them by hand, with the kubeconfig of that cluster:

```sh
kubectl delete validatingadmissionpolicybindings,validatingadmissionpolicies \
  freelens-capi-actions-version --ignore-not-found
```

The frame writes what a user does: a PATCH of the version of a Cluster of that
namespace for each confirmation that a step confirms, a PATCH of its control
plane with `dryRun=All`, which stores nothing, and the questions about a
permission. The restricted session writes nothing from the frame there: the
scripts give its identity, for two cases, a ClusterRole that patches the Clusters,
bound in the namespace of `healthy` alone, which goes with the other roles of that
identity.

On the real project the frame writes the version of the Cluster
`freelens-capi-upgrade`, twice, with the dry runs on its control plane. The
scripts annotate that Cluster and write the list of its class, in the namespace of
the same name, and ask two versions with a dry run. The end of the steps, also
when one failed, deletes the Cluster and its namespace, and waits until both are
gone. A run that was killed leaves them until the next run of the session,
`pnpm e2e:upgrade end` or `pnpm e2e:cluster:down`.

### The second identity of the restricted session

The restricted session of SPEC-0004 (P23) opens the page of the Clusters, the
page of the tree of a Cluster (SPEC-0005, "With a restricted identity"), the
page of the Machines (SPEC-0008, "Tests"), the pages of the MachineDeployments
and of the MachineSets (SPEC-0009, "Tests"), the page of the MachinePools
(SPEC-0010, "Tests"), the page of the control planes (SPEC-0011, "Tests"), the
page of the ClusterClasses (SPEC-0012, "Tests"), the
page of the ClusterResourceSets (SPEC-0014, "Tests"), the page of the providers
(SPEC-0016, "Tests"), the pages of the health checks and of the drain rules
(SPEC-0013, "Tests"), the pages of the IP addresses and of the runtime
extensions (SPEC-0015, "Tests"), the confirmation of the button Scale
(SPEC-0018, "Tests"),
and the events in the details of a Machine and in the tree (SPEC-0017, "Tests"),
as a user who may read part of the cluster of the definitions. It is the one
session with a kubeconfig other than those of the scripts, which never read
it, and it follows these rules:

- **Written to the cluster of the definitions alone, through the scripts.** It
  reaches that cluster with `openDefinitions` of `e2e/scripts/commands.mts`,
  under the lock of the state folder, with the target checked before every
  request, as a command of the scripts. It makes a namespace of its own,
  `freelens-capi-restricted`, with a ServiceAccount, and ClusterRoles with
  their bindings, every object with the label
  `test-environment.freelens.app/session=restricted`. It asks the cluster what
  the identity may do with SubjectAccessReviews, which store nothing.
- **Roles that read alone.** Every role grants `get`, `list` and `watch` at
  most, the role of the definitions read by their names `get` alone, never on
  a Secret and never on every resource. Each step of a case grants what it
  allows, and the session reads again only once the cluster answers so. Every
  step lets the identity list and watch the namespaces over the whole cluster,
  as the frame of a cluster does, and read in `default` what the start page of
  Freelens reads there for a user who may not list the Nodes, the overview of
  the workloads, and every kind that the page and the tree of a Cluster read,
  with those of the providers of the fixtures, and the events of the core group,
  which the details of an object and the tree of a Cluster read (SPEC-0017, P2,
  P8); read by their names, the
  definitions are those of the control plane and of the infrastructure cluster
  that the Clusters name, and those of the infrastructure machines and of their
  templates that the tree of `healthy` reads. The kinds of the read of the
  providers, the Deployments and the seven kinds of the Cluster API Operator,
  which every view reads over the whole cluster, and the `Provider` objects of
  `clusterctl`, which the overview adds to it (SPEC-0006, P3, P20), are no
  kinds of the page: a step grants them apart, over the whole cluster or in
  some namespaces, and by default nowhere but the Deployments of `default`,
  which the start page reads, so that the read is refused over the whole
  cluster in every case and in the namespaces of the filter that its second
  load reads; the session leaves those refusals out from the frame of the
  identity for its whole length, on any page, by the address of each list and,
  for the Deployments, by the selector of the label of a provider, since that
  read follows the filter and reads again at each mount of a view. Case 4, whose
  identity reads every kind of the page over the whole cluster and may not watch
  every resource of the core group, also chooses the namespaces of every state
  one by one, 39 for twelve kinds, more watches than the budget of a page: it
  checks that no watch of the frame waits with no answer, that five kinds are
  watched in each of those namespaces, 195 watches, and that a notice names the
  other seven, read once, the ClusterResourceSets and their bindings the last of
  them; then it chooses the last 16, 192 watches, with no such
  notice (SPEC-0004, P19, P34, "Notes and deviations"). These numbers are
  counted from the fixtures, the kinds of the page and the budget: they are
  those of a run only where that entry of SPEC-0004 gives one. Cases 12, 13
  and 15 make the Deployments of the session of the controllers, as cases 19,
  24, 29 and 38 do, and grant the
  read nowhere, over the whole cluster, and in the namespaces of `healthy` and
  of those Deployments, and check in the row, the details, the panel and the
  tree what each view says of it: the line of the refusal with the message that
  the cluster wrote and the permission, the mark with the time of a read that is
  not followed, and the mark of the read of the namespaces of the filter, with
  the line of what it covered; cases 12 and 13 check the part of the providers
  of the overview too, with the refusal of each read and Not known, and with the
  read made once and not followed and the notice over its parts. The details of
  the host, which hold the panel, list the events of each namespace of the
  filter: that of the Deployments, in case 15, is the one whose events are
  refused, and the case waits for that refusal. Cases 1 and 2
  open the overview too, Partial and Restricted for the Clusters, the panel of
  the Clusters and that of the Machines Not counted, since the page holds a kind
  back in both namespaces of a load that failed in one; case 10 grants the read
  over the whole cluster but the `Provider` objects of `clusterctl`, whose
  refusal the part of the providers alone says; case 11, in the frame that may
  not list the definitions, grants the read whole, and the part shows the row of
  the inventory alone; and case 14, last, takes away the list of the namespaces,
  writes a second kubeconfig file of the identity, whose context names the
  namespace of `healthy`, a cluster of its own in the catalog, with the read
  granted there alone, and the part and the details say what the read covered;
  the file is removed at its end. Its second part adds that namespace to the
  accessible namespaces of the first cluster, in its settings in the root
  window, and checks the same words, the list emptied at its end, also when a
  check failed; the session empties that list in its settings at its start,
  failing there when it cannot, and again at its end, the cluster found by the
  file of the identity (SPEC-0006, "With a restricted identity"). Cases 16 to
  19 open the page of the Machines (SPEC-0008, "Tests"), whose kinds are those
  of the page of the Clusters but the ClusterClasses, with the
  MachineDrainRules, which that page does not read, the
  KamajiControlPlanes that the Kamaji Clusters name and the DevMachines that
  the Machines of the fixtures name, and never the KubeadmConfigs or their
  definition (`MACHINES_PAGE_KINDS` and `MACHINES_PAGE_DEFINITIONS` of
  `integration/__tests__/restricted-access.ts`). The first three refuse in the
  namespace of `healthy` what each names, and the fourth the read of the
  providers, as every access that grants it nothing does: case 16 the Machines,
  said once over the list,
  Partial with the Machines of `paused` and Restricted with `healthy` alone;
  case 17 the owners of a Machine and the MachineHealthChecks, then the
  Clusters too, the rows keeping their Role and their Condition, since the
  model of a Machine takes no owner (SPEC-0008, "Notes and deviations"; the
  unit cases of `test/restricted-access.test.ts` on the model with those kinds
  not read), also under the filter of P2 by the Cluster of `healthy`, with its
  chip, the Cluster
  column text once the Clusters are refused, and the sections Place and Status
  of the details saying what they could not read; case 18, in the frame that
  may not list the definitions, the definition of the DevMachines, the
  infrastructure machine text with why and the permission and then a link once
  the definition is given by its name, with the KubeadmConfigs of `healthy`
  refused throughout, which no case expects to see refused, since the page
  never asks for them: the KubeadmConfig of the Machine is a button to its node
  in the tree, and the case checks that the frame sent no request for the
  KubeadmConfigs while it showed the page of the Machines; and case 19 the read
  of the providers, with the Deployments of the session of the controllers,
  which it makes and removes: no mark in the rows, and the line of the refusal,
  once, in the details and in the panel of the Machine in the details of the
  host, which it opens by their address over the page and closes by their close
  icon, with no list of the events refused.
  The filter of case 17 by the Cluster and the panel of case 19 are the two
  places of the Machines that the session walks beside the page and its details
  (SPEC-0008, "Changes to the approved specs", SPEC-0007). Each of the four
  leaves out the refusals of the reads of that page on that page alone, and
  checks that those that it expects arrived. They are seen failing with
  `TEST_PLANT_MACHINES_GRANTED`, under which each takes its access with nothing
  refused, so that its first check, which waits for what a refusal shows, fails
  with its words, and case 18 with `TEST_PLANT_KUBEADM_CONFIG_READ` too, a list
  of the KubeadmConfigs of `healthy` from the frame while it shows the page of
  the Machines; with `TEST_PLANT_MACHINES_WALK` case 17 opens the page with no
  filter and case 19 the details of the host of a Cluster, so that the check of
  the chip and that of the panel fail with their words. Case 17 opens the page
  also with the filter by owner (SPEC-0009, P10): under the MachineSet of
  `healthy` its Machines, and under its MachineDeployment no row and the words
  that the MachineSets, which tell them, could not be read.
  Cases 20 to 24 open the page of the MachinePools (SPEC-0010, "Tests"), with
  the pools of `machine-pools` and of `machine-pool-without-machines`, whose
  kinds are those that this page reads, and never the KubeadmConfigs
  (`MACHINE_POOLS_PAGE_KINDS` and `MACHINE_POOLS_PAGE_DEFINITIONS` of
  `restricted-access.ts`): case 20 refuses the MachinePools in the namespace of
  `machine-pools`, said once over the list, Partial with the other pool and
  Restricted alone; case 21 the Machines, each pool Unknown with the note that
  they were not read, its counters in the word that its infrastructure pool
  gives them, and the section Machines "Not read."; case 22 the Clusters, the
  Cluster column as text, the row Desired "Not read." and the KubeadmConfig as
  text with why; case 23, in the frame that may not list the definitions, the
  definition of the DevMachinePools, the infrastructure pool as text with why
  and the permission, the counters in replicas with "Not read.", and, on the
  pool with no Machine, that whether its provider keeps Machines is not known;
  and case 24 the read of the providers, with the Deployments of the session of
  the controllers, no mark in the rows and the line of the refusal, once, in the
  details. Cases 20 to 23 leave out the refusals of the reads of that page on
  that page alone, and case 23 that of the list of the definitions on any page;
  the session leaves out those of the read of the providers in every case. Each
  checks that those that it expects arrived. Under
  `TEST_PLANT_MACHINE_POOLS_GRANTED` each takes its access with nothing refused,
  so that its first check of what a refusal shows fails with its words.
  Cases 25 to 29 open the page of the ClusterClasses (SPEC-0012, "Tests"), with
  the class of `healthy`. Their identity may read the kinds of that page, the
  ClusterClasses, the Clusters and the templates of the development provider
  that the classes name, beside those of the other pages, and never the
  templates of kubeadm (`CLUSTER_CLASSES_PAGE_KINDS` of `restricted-access.ts`):
  case 25 refuses the ClusterClasses in the namespace of `healthy`, said once
  with the permission, Partial with the class of `paused` and Restricted with
  `healthy` alone; case 26 the Clusters, the cell Clusters Not counted with the
  message of the answer, never 0, in the class of `paused` too, which the same
  load read, until the filter selects its namespace alone (SPEC-0004, P25); case
  27 the DevClusterTemplates, the reference
  to the template as text with why; case 28, in the frame that may not list the
  definitions, grants the DevClusterTemplates, and the reference is a link that
  opens the details of the host at the version that the class names, with no
  request for a definition by its name while the page shows (SPEC-0012, P13);
  and case 29 refuses the read of the providers, with the Deployments of the
  session of the controllers, no mark in the rows, and in the details the line
  of the refusal and that the availability of the controller is not known. In
  case 14, with no right to list the namespaces and every namespace selected,
  the line of the section Clusters of a class names the namespace that the page
  read, and never says every namespace (SPEC-0012, P4). Under
  `TEST_PLANT_CLUSTER_CLASSES_GRANTED` the four that refuse something take their
  access with nothing refused, and case 28, which checks what is given, one that
  refuses the DevClusterTemplates, so that the first check of each fails with
  its words. Case 30 reads the events with `healthy` alone in the filter
  (SPEC-0017, "Tests"), before case 10, in two parts. First `list` and `watch`
  on the events are refused in that namespace: the details of a worker, over the
  page of the Machines, and the tree say so with the message of the cluster and
  the permission, each object of the tree reads "Not read", the details have the
  sections, the health and the activity that they have for the full identity and
  say the refusal in the section Events alone, the tree keeps its outline,
  health and activity, and no watch of the events is sent. Then `list` alone is
  given, with a role of its own for that namespace: the section and the tree say
  when the events were read and that they are not followed, and each view sent
  one watch, which the cluster refused, and not a second, read once the host
  would have asked again, six seconds after the first. No session writes an
  event in the namespace of `healthy`, so the section says there that it has
  none. With `TEST_PLANT_EVENTS_GRANTED` the case takes its accesses with
  nothing refused, and its first check fails with its words. Cases 31 to 33 open
  the page of the ClusterResourceSets (SPEC-0014, "Tests"), with the sets of
  `healthy` and of `paused`, each without the chip and under that of the Cluster
  of `healthy`. Their identity may read the three kinds of that page beside
  those of the other pages (`CLUSTER_RESOURCE_SETS_PAGE_KINDS` of
  `restricted-access.ts`), and what a case refuses is refused in the namespace
  of `healthy`: case 31 the ClusterResourceSetBindings and case 32 the Clusters,
  both rows staying with the cell Clusters N/A and the permission, in the set of
  `paused` too, which the same load read, until the filter selects its namespace
  alone (SPEC-0004, P25), and under the chip the set of `healthy` with the
  sentence of SPEC-0014, P3 and the permission; and case 33 the
  ClusterResourceSets, said once with the permission, Partial with the set of
  `paused` and Restricted with `healthy` alone, then Restricted with the kind
  refused in both namespaces. Under `TEST_PLANT_CLUSTER_RESOURCE_SETS_GRANTED`
  each takes its accesses with nothing refused, so that its first notice never
  comes and it fails. Cases 48 to 50 read the details of a set (SPEC-0014, "In
  Freelens", 3), on the same accesses: case 48 with the bindings refused in the
  namespace of `healthy`, each Cluster of its set "not read" with the
  permission, and the section Add-ons of its Cluster with a button that has no
  number; case 49 with the Clusters refused there, each "Not known" with the
  permission, and no line of the Clusters not selected; and case 50 with the
  filter on the namespace of `paused`, the details of the set of `healthy` from
  its address, whole, over the row of `paused`, the three kinds read in the
  namespace of `healthy` and none over the whole cluster (SPEC-0014, P4). The
  first two fail under the same variable, and case 50 under
  `TEST_PLANT_CLUSTER_RESOURCE_SETS_IN_FILTER`, which leaves the namespace of
  `healthy` in the filter. Case 56 stands right after case 6, in its frame and
  with its access, the KubeadmConfigs refused in the namespace of `healthy`, and
  opens the details of two nodes of the tree: that of the KubeadmConfig of the
  worker, which was not read, says why with the message of the cluster and has
  neither Bootstrap data nor Kubeadm configuration, and that of the
  KubeadmConfigTemplate, which the identity may read, has its Kubeadm
  configuration with "Content", "not shown" (SPEC-0014, "The states that are not
  the happy one"). Under `TEST_PLANT_BOOTSTRAP_GRANTED` nothing is refused, so
  that the first node is read and the case fails. Cases 51 to 55 open the pages of the health checks
  and of the drain rules (SPEC-0013, "Tests"). In the first three what a case
  refuses is refused in the namespace of `healthy`: case 51 the
  MachineHealthChecks, said once over the row of `paused`, then, with `healthy`
  alone in the filter, in the place of the rows; case 52 the Machines, the cell
  Unhealthy N/A and the sections of the details that rest on them "Not read."
  with the permission; and case 53 the Clusters, the Cluster of a check as text
  and, in its details, that what holds a remediation back is not all known. In the other
  two it is refused in the namespace of `health-check-states`: case 54 the
  MachineDrainRules, said once over the rule of `no-status`, and "Not read." in
  the row Drain rules of a Machine of that namespace; and case 55 the Machines,
  then the Clusters, the cell Machines with no number and still a button, and
  the row Applies to "Not read." with the permission. Under
  `TEST_PLANT_HEALTH_CHECKS_GRANTED` each takes its accesses with nothing
  refused, and fails at its first check. Case 63 opens the details of the
  MachineDeployment of `without-topology` with nothing refused to the reads of
  the page: the confirmation of Scale says that the account may not patch, and
  its button stays off; then, with the question about the permission held past
  its five seconds, the frame sends the one PATCH, the cluster answers 403, and
  the message shows once (SPEC-0018, "Tests"). Cases 34 to 38 open the pages
  of the MachineDeployments and of the MachineSets (SPEC-0009, "Tests"), with
  the objects of `healthy` and of `paused`. Their identity may read the kinds of
  the two pages, the Clusters, the MachineDeployments, the MachineSets, the
  Machines, the MachineHealthChecks and the DevMachineTemplates, beside those of
  the other pages, and never the KubeadmConfigTemplates
  (`MACHINE_DEPLOYMENTS_ACCESSES` of `restricted-access.ts`). What each of the
  first three refuses, it refuses in the namespace of `healthy`: case 34 the
  MachineDeployments, said once over their list with the permission, Partial
  with that of `paused` and Restricted, not counted, with `healthy` alone, and,
  on the page of the MachineSets, the owner as text with why and the revision
  with no word after it; case 35 the MachineSets and the Machines, each row with
  its counters and with its activity Unknown, never Idle, that of `paused` too,
  which the same load read, beside its Paused, and the sections Rollout and
  Machines of the details "Not read." with the message and the permission, and
  the row of `healthy` alone under the filter by its Cluster, with the notices
  of the two kinds still over it; case 36 the Clusters, the Cluster column as
  text on both pages, the row Desired "Not read." and the KubeadmConfigTemplate
  as text with why, and the page of the MachineSets under the same filter. Case
  37, in the frame that may not list the definitions, refuses the definition of
  the DevMachineTemplates: the infrastructure machine template is text with why,
  while the KubeadmConfigTemplate stays a button to its node in the tree, which
  needs no definition, and the frame sends no request for the
  KubeadmConfigTemplates. Case 38 grants every kind of the two pages over the
  whole cluster, with no watch of every resource of the core group, and refuses
  the read of the providers, with the Deployments of the session of the
  controllers, which it makes and removes: with `healthy` alone no mark in the
  rows, the line of the refusal, once, in the details and in the panel of each
  kind in the details of the host, and the availability of the controller not
  known, and, with every namespace selected, each page says over its rows that
  its list was read once, at its time, and is not followed (SPEC-0004, P34).
  Under `TEST_PLANT_MACHINE_DEPLOYMENTS_GRANTED` each takes its access with
  nothing refused, so that its first check of what a refusal shows fails with
  its words. Under `TEST_PLANT_MACHINE_DEPLOYMENTS_WALK` cases 17, 35 and 36
  open the page with no filter in the place of those of SPEC-0009, and case 38
  the details of the host of a Cluster, so that the check of each chip and that
  of the panel fail with their words. Cases 39 to 43 open the page of the
  control planes (SPEC-0011, "Tests"). Their identity may read the kinds of that
  page (`CONTROL_PLANES_PAGE_KINDS` of `restricted-access.ts`), and `get` a
  KubeadmControlPlaneTemplate. Cases 39 to 42 have the control planes of
  `healthy` and of `paused`, and refuse in the namespace of `healthy`: case 39
  the Clusters, said once with the permission, the KubeadmControlPlane staying
  with its Cluster as text and why, that of `paused` too, which the same load
  read, until the filter selects its namespace alone (SPEC-0004, P25); case 40
  the KubeadmControlPlanes, said once,
  over the row of `paused`, and in the place of the rows with `healthy` alone;
  case 41 the Machines, the activities of the row Unknown and never Idle, and
  "Not read." with the message and the permission in the rows of the details
  that rest on them; and case 42 the `get` of the template, whose button in
  "Made from" still opens details that say the refusal. Case 43 has the control
  plane of `kamaji-healthy`, in the frame that may not list the definitions, as
  case 28: the definition of the KamajiControlPlanes refused, no row, with why
  and the permission to `get` it in the place of the rows and in the details,
  then given, with the row. The identity has no grant on
  the TenantControlPlanes, since the session installs no Kamaji extension
  (SPEC-0028, "Tests"). With `TEST_PLANT_CONTROL_PLANES_GRANTED` each of the
  five takes its accesses with nothing refused, so that its first check of a
  refusal fails. Cases 44 to 46 open the page of the providers
  (SPEC-0016, "Tests") and load no frame of their own: each stands right after a
  case whose frame holds the refusal that it reads, and leaves the page and the
  filter as it found them. What the page reads beside the read of the providers
  is the Clusters and the Machines (`PROVIDERS_PAGE_KINDS` of
  `restricted-access.ts`), and a case leaves out the refusals of these alone:
  case 44, after case 1, has the Clusters refused in both namespaces, then in one
  alone: the cells Clusters N/A, never 0, and the notice over the table with the
  message of the cluster and the permission; case 45, after case 2, the
  Machines, which leave N/A the Clusters of the bootstrap providers alone; and
  case 46, after case 10, the whole read of the providers: Not known in each
  cell that rests on it. The page is also a step of case 10, with the inventory
  refused, of case 11, with the definitions refused, and of case 14, with one
  namespace alone. In none of them does a row read Not recorded where a source
  was not read whole (SPEC-0016, P11). Under `TEST_PLANT_PROVIDERS_GRANTED`
  each of the three takes its access with nothing refused, so that its first
  check fails with its words. Cases 58 to 62 open the pages of the IP addresses
  and of the runtime extensions (SPEC-0015, "Tests"). Beside the kinds of the
  other pages their identity may read the two kinds of pool of the test
  environment (`POOL_KINDS` of `restricted-access.ts`), and the ExtensionConfigs
  only where a case says so: the kind has no namespace, so its grant is one role
  over the whole cluster (`EXTENSION_CONFIGS`), which every other access of some
  namespaces leaves out. Cases 58 to 60 have the claims of `ip-addresses` and
  that of `no-status`, and refuse in the namespace of `ip-addresses`: case 58
  the IPAddressClaims, said once with the permission, Partial with the claim of
  `no-status`, then Restricted with the kind refused in both namespaces; case 59
  the IPAddresses, the cell Address N/A with "Not read." and the permission, and
  no notice of the addresses with no claim; and case 60 the pools and the
  Machines, the pool as text with why, the owner as text, and the section Pool
  "Not read.". Case 61 refuses the ExtensionConfigs: "You may not list the
  ExtensionConfigs of this cluster", with the permission, in the place of the
  rows, and the door from a ClusterClass opens details that say that they were
  not read. Case 62, in the frame of case 61, grants them, and refuses the
  ClusterClasses in the namespace of `no-status`: "Used by" says what was not
  read, with the permission. Under
  `TEST_PLANT_IP_ADDRESSES_GRANTED` the first three, and under
  `TEST_PLANT_RUNTIME_EXTENSIONS_GRANTED` the last two, take their access with
  nothing refused, so that the first check of each fails with its words. A step
  that refuses
  a kind in a namespace that the frame read
  before loads the frame again, which then keeps no version from which a watch
  of that namespace would start, so that the only reads refused are the lists
  and the gets that its cases expect, which the session checks arrived, but in
  cases 10, 12, 13 and 14, and never a watch (SPEC-0004, "Notes and deviations")
  but the one of case 30, the watch of the events, by its field selector: the
  `uid` of the worker in the details and `type=Warning` in the tree.
- **A token that stays on the machine.** The token comes from a TokenRequest and
  lasts an hour. It goes from kubectl into a kubeconfig file alone,
  `freelens-capi-restricted.kubeconfig`, readable by its user alone, with the
  API server and the authority of the kubeconfig of the scripts and one context
  of its own name, in the folder that `TEST_RESTRICTED_KUBECONFIG_FOLDER` names,
  which the profile of Freelens dev syncs; the session refuses a folder inside
  the repository. It is never logged, and no workflow runs this session or
  uploads the folder. Locally, make a folder outside every
  repository, readable by you alone, add it once in Kubeconfig Syncs of the
  profile of Freelens dev, and name it in the variable; without it the session
  skips with a warning, and with `CI` set it fails.
- **Its end.** At its end, also when a case failed, the session disconnects the
  cluster of the identity, deletes the file, every object with its label, and
  the namespace with its ServiceAccount, and checks that they are gone. A run
  that was killed leaves them to the next, which deletes them first.
- **Local runs.** The profile of Freelens dev keeps the namespaces that the
  filter selects for the cluster of the identity, so a run that was killed in a
  case can leave it on namespaces that the next run refuses at its start, where
  it grants the first access: select `default` for that cluster, or start
  Freelens dev on a fresh profile. With the results of a run before, Vitest runs
  first the files that failed in it, so after a failed run of the restricted
  session the session of the Clusters can start more than 25 minutes after the
  fixtures were applied, and fails at its start, saying so: apply them again
  first, `pnpm e2e:fixtures:up all`. The long suite runs the restricted session
  in a step of its own, after that of the session of the Clusters, so there it
  cannot delay it.

### The Deployments of the session of the controllers

The session of the controllers (SPEC-0006, P21), and cases 12, 13, 15, 19, 24,
29 and 38 of the restricted session, make on the cluster of the definitions,
through the scripts, with `applyObjects` and `removeObjects`, in
`freelens-capi-controllers`, a namespace of the scripts that no state holds,
three Deployments with the label `test-environment.freelens.app/session`:
`capi-controller-manager`, with the label of `cluster-api` and one replica whose
Pod a node selector that no node carries keeps unscheduled;
`capi-kubeadm-bootstrap-controller-manager`, with the label of
`bootstrap-kubeadm`, scaled to none; and `freelens-capi-unlabelled`, with no
label of a provider (`integration/__tests__/controllers-deployments.ts`). No Pod
of them is ever scheduled, so they pull no image and need no network. The
cluster writes their status itself, which the session reads back before it
reads a view: `Available` `False` with `MinimumReplicasUnavailable` for the
first, `Available` `True` with no available replica for the second (SPEC-0006,
H20); another status fails the session there. While they stand, the Deployment
of `cluster-api` marks every object of the core in every namespace, so no other
session reads the expectations of the fixtures meanwhile: the sessions of the
tier run one at a time. Each removes the namespace at its end, also when a step
failed, and the session of the controllers checks that it is gone.

### The writes of the steps of the way to a Node

The frame writes nothing in these steps: a press sends one GET to each cluster
that is asked, through the main process of Freelens, and the last check of the
session, which reads every request of the frame that is no GET, finds none of
theirs (SPEC-0023, "Safety"). What the steps on the definitions write goes through
`kubectl`, to the context of the kind cluster by its name:

- two Machines in the namespace of the session of the actions, with a `status`
  that names the Node of the kind cluster, and the `status.nodeRefs` of a
  MachinePool of that session; the end deletes the first and gives the second
  back;
- the annotations of Cluster API on that Node, which is put back as it was at
  the end of each case, also after a failure, and read back;
- the identity `freelens-capi-no-nodes`, a ServiceAccount, a ClusterRole that
  may read what the views read and no Node, and its binding, with its kubeconfig
  in the folder of `TEST_RESTRICTED_KUBECONFIG_FOLDER`, readable by the user
  alone. Its token goes from `kubectl` into that file and into no message, and
  the end deletes all of it.

With the real project the steps write to no cluster. The kubeconfig of
`freelens-capi-mp`, an administrator credential, is copied from the Secret of
its Cluster into a file of the folder of `TEST_WORKLOAD_KUBECONFIG_FOLDER`,
which the user alone may read and the end deletes, and into no message. On its
way it is for a moment in a private temporary folder, which the end deletes too.

### The Kamaji extension and the requests of the frame

The views read the TenantControlPlanes of `kamaji.clastix.io` only while the
Kamaji extension is enabled, and never a Secret (SPEC-0028, P16, "Safety"). The
sessions check both on the requests that the renderer sent, which they record,
and what they decide of them is in `integration/__tests__/request-checks.ts`,
pure functions with unit cases:

- **No request of Kamaji without the Kamaji extension.** The sessions of the
  Clusters and of the tree install no Kamaji extension, and fail when a request
  asks for something of `kamaji.clastix.io`, a kind of its group or a
  definition of it by its name. The session of the two extensions together
  checks the same from the moment at which it disabled the Kamaji extension to
  the moment before it enabled it again, a window that it holds for five
  seconds.
- **No request that reads a Secret.** The three sessions fail on a request for
  the Secrets of a namespace or of the whole cluster, or for one of them.
- **The window of a check.** As a cluster opens, Freelens restores the last
  page that its frame showed, which another session may have left on a list of
  the host for a kind of Kamaji: those requests are the host's own. So each
  session reads the requests from the moment at which the frame first showed a
  page of this extension, and opens no page of the host that asks for them.
- **Every request a read.** The check that every request of the frame to the
  groups that the views read is a GET, a list or a watch, counts
  `kamaji.clastix.io` among those groups.
- **Nothing pressed that reads a Secret.** In the details of the host of a
  TenantControlPlane, the toolbar holds the icon of the Kamaji extension that
  saves the kubeconfig of the tenant, beside the edit and the delete of the
  host. The session of the two extensions together presses no icon of a toolbar
  by its position: it finds the close icon of those details by what it is, in
  their title, and presses nothing on the page of the tenants.
- **What it writes.** One label on the TenantControlPlane of `kamaji-healthy`,
  through the scripts, with `openDefinitions`, with a merge patch whose answer
  gives the version that it records, as the session of the Clusters records its
  own writes; it removes it in the same step, and at its end when that failed.
- **Each check seen failing once.** On a run planted for it, on a branch made
  for the purpose: `TEST_PLANT_TENANT_READ` makes a session list the
  TenantControlPlanes of the namespace of `kamaji-healthy` from the frame,
  through the API of the host, in the window that its check reads, and
  `TEST_PLANT_SECRET_READ` the Secrets of that namespace. The focus that one
  Escape gives back to the name of the Cluster, once it has closed the details
  of the host over those of the extension, is seen failing on a build whose
  details give no focus back.

Run locally, the session of the two extensions together needs what the session
of the Clusters needs, and the network, for the package of the Kamaji extension,
which the scripts keep in their cache of the downloads. It uninstalls any
installation of the Kamaji extension that the profile has, and leaves none. The
sessions of the Clusters, of the tree and of the Machines and the restricted
session, which install no Kamaji extension, fail at their start, saying so, when the profile
holds one, installed by hand or left by a run of that session that was stopped
before its end.

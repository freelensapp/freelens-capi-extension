# SPEC-0016: The providers installed

- **Status:** Approved
- **Milestone:** `M2` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`; the Cluster API Operator
  `v0.30.1`, commit `2b43298`; and, for what the next minor changes, Cluster
  API `v1.15.1`
- **Freelens:** 2.2.0, tag `v2.2.0`
- **Dependencies:** [SPEC-0001](SPEC-0001-reconnaissance.md);
  [SPEC-0003](SPEC-0003-status-model.md), P14 and P24, the rules of the kinds
  of the operator and of a controller; [SPEC-0004](SPEC-0004-clusters.md), the
  grammar of a list and of its details; [SPEC-0006](SPEC-0006-overview.md), P3,
  P10, P15 and P20, the read and the rows of the providers;
  [SPEC-0008](SPEC-0008-machines.md), P1 and P10;
  [SPEC-0012](SPEC-0012-cluster-classes.md), P5; its code comes after the move
  of the test environment and of the extension to the latest `v1.15.x` of
  Cluster API, at which this spec is read again against that release
  ([ROADMAP.md](../development/ROADMAP.md), "Changes of scope", 2026-12-25)
- **Approval:** Approved on 2026-12-25 by the maintainer directly, and not
  under the delegation for M2, together with SPEC-0013 to SPEC-0015 and
  SPEC-0017, after two independent reviews applied in full and a last review of
  the five side by side; the spec as drafted at that date, P1 to P14 included,
  with the questions that it asked answered as it proposed ("Notes and
  deviations")

## Goal

An operator opens "Providers" and sees which providers the management cluster
holds, the version of each, its namespace, what records it (the inventory of
`clusterctl`, the Cluster API Operator, the two, or neither), the contract that
it serves, whether its controller runs, and, where the operator installs it, how
far its install or its upgrade went and why it stopped.

### User stories and acceptance criteria

| #   | As an operator I want to                                         | Accepted when                                                                                                                           |
| --- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| U1  | list every provider with its version and its namespace           | each manifest label of P1 is one row, in the order of the types, on the objects of "The objects of the session" and on the real project |
| U2  | know what records a provider                                     | the column Recorded by reads one of the five words of P3, from the objects read alone                                                   |
| U3  | know whether the controller of a provider runs                   | the column Controller agrees with the mark Controller not available of every other view (P4)                                            |
| U4  | see why an install or an upgrade by the operator stopped         | the details show the four conditions in the order of its work, with reason, message and age, and say why one is absent (P7)             |
| U5  | see an upgrade under way, from which version to which            | the row reads "v1.14.3, wanted v1.14.4" and Upgrading while the two versions of the operator differ (P2, P5)                            |
| U6  | find the providers that a Cluster depends on                     | typing the name of a Cluster leaves the providers that serve it (P6)                                                                    |
| U7  | see which kinds a provider brings, at which versions             | the details list its definitions with group, served versions, storage version and contract (P8)                                         |
| U8  | trust that no credential of a provider reaches the screen        | no test finds a sentinel in the document, and no request names a Secret or a ConfigMap (P9, P10)                                        |
| U9  | be told what could not be read, never an empty list in its place | each refusal of "The states that are not the happy one" shows its notice with the permission (P11)                                      |

## Upstream reference

Cluster API: `cmd/clusterctl/api/v1alpha3` and `cmd/clusterctl/client`. The
operator: `api/v1alpha2` and `internal/controller`. Already reviewed: SPEC-0001,
R1.14, R1.17, R2.87, R2.88, R3.19, R3.20, R4.98 to R4.104; SPEC-0006, C1, C2,
C5.

At Cluster API `v1.15.1` nothing changes for this view: the `Provider`, its
types and the manifest label are the same text as at `v1.14.4`.

## Scope

In: a page "Providers", a list with the details of each provider; its doors from
and to the other views (P14); the same Version and Namespace in the part
"Providers" of the overview (P2).

Out, with where it lives:

- The next versions of a provider and an upgrade plan; installing, upgrading and
  deleting one: ROADMAP.md, "Out of scope". The view shows the version installed
  and the one that `spec.version` asks for.
- The certificate manager that `clusterctl init` installs (R4.98) and the
  Deployment of the operator itself: neither carries the label of a provider.
- The logs, the metrics and the Pods of a controller: ROADMAP.md, "Out of
  scope"; SPEC-0001, A3.
- The events of a provider: the details of the host (SPEC-0017, "Scope").
- Every member of an object of the operator that a user writes freely (P9).

## The project, as read

`cluster-api:` is Cluster API `v1.14.4`, `operator:` the operator `v0.30.1`; a
line with no path is of the file named before it.

1. **The inventory.** A `Provider` has no status: `providerName`, `type`,
   `version` and the deprecated `watchedNamespace`
   (`cluster-api:cmd/clusterctl/api/v1alpha3/provider_type.go:92-141`). `type`
   is one of seven words, any other reading as unknown (`33-59`). Its name is
   the manifest label of the provider, in the namespace of the provider
   (`cluster-api:cmd/clusterctl/api/v1alpha3/labels.go:45-62`).
2. **`clusterctl` alone writes the inventory**, once it created the components
   of an install or of an upgrade
   (`cluster-api:cmd/clusterctl/client/cluster/installer.go:111-124`;
   `cluster-api:cmd/clusterctl/client/cluster/upgrader.go:461`). The operator
   writes and updates no entry, at an install as at an upgrade: its client
   answers the reads and the patches of a `Provider` itself, with no request
   (`operator:internal/controller/client_proxy.go:51-76`). So the entry of a
   provider that `clusterctl` installed and the operator took over keeps the
   version that it had then.
3. **A deletion leaves the definitions**, by `clusterctl` unless it is asked for
   them (`cluster-api:cmd/clusterctl/client/cluster/components.go:155-160`) and
   by the operator
   (`operator:internal/controller/phase_lifecycle.go:152-161`).
4. **The status of an object of the operator** holds `contract`,
   `installedVersion`, `conditions` and `observedGeneration`, and no phase
   (`operator:api/v1alpha2/provider_types.go:300-318`). The first two are
   written together, by the report that follows the upgrade and the install
   (`operator:internal/controller/phase_fetch.go:194-206`).
5. **The work of the operator.** One pass runs these steps and stops at the
   first that fails: apply from the cache, which ends the pass where nothing
   changed, preflight checks, initialize, download, load, fetch, store, upgrade,
   install, report, finalize
   (`operator:internal/controller/genericprovider_controller.go:104-116`,
   `437-498`). An error of a phase sets one condition to `False`, with a reason
   and the text of the error (`240-249`), and a check that refuses sets its own;
   any other error sets none, as that of a missing Secret of `configSecret`
   (`operator:internal/controller/preflight_checks.go:182-184`). The first pass
   writes `observedGeneration` and no condition; a later one writes
   `observedGeneration` only when it ends with no error (`157-176`).
6. **The four conditions.** Their reasons are constants
   (`operator:api/v1alpha2/conditions_consts.go:19-85`) and sentences written in
   place (`operator:internal/controller/manifests_downloader.go:69`): an open
   set.

   | Condition              | Written by                                                                                                                                                                                             | When it is `False`                                                                                                                                                                                                                                                                                                    |
   | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `PreflightCheckPassed` | the preflight checks, which write no other when one fails (`operator:internal/controller/preflight_checks.go:58-68`)                                                                                   | a check refused; with `WaitingForCoreProviderReady`, the wait for the core, which is no error (`147-160`)                                                                                                                                                                                                             |
   | `ProviderInstalled`    | the steps from initialize to store (`operator:internal/controller/phase_initialize.go:110-117`; `operator:internal/controller/phase_fetch.go:47-161`), the install, finalize, the deletion             | nothing is installed; or, with a version installed, which goes on running, an upgrade could not fetch its manifests, finalize failed (`operator:internal/controller/manifests_downloader.go:150-162`), or a deletion failed, `OldComponentsDeletionError` (`operator:internal/controller/phase_lifecycle.go:152-161`) |
   | `ProviderUpgraded`     | an upgrade alone, which sets `ProviderInstalled` back to `True` when it succeeds (`operator:internal/controller/phase_lifecycle.go:43-86`)                                                             | the upgrade failed                                                                                                                                                                                                                                                                                                    |
   | `Ready`                | the health check, from the `Available` of the Deployment, with `NoDeploymentAvailableConditionReason` where it has none (`operator:internal/controller/healthcheck/healthcheck_controller.go:193-208`) | the controller is not available; it is not updated while `ProviderInstalled` is not `True` (`162-167`), and its reason and message are rewritten only when its status changes (`171-177`)                                                                                                                             |

7. **`spec.version`.** The operator fills an empty one with the version that it
   chose (`operator:internal/controller/manifests_downloader.go:91-99`). Its
   preflight checks refuse a lower major or minor,
   `UnsupportedProviderDowngradeReason`, and not a lower patch
   (`operator:internal/controller/preflight_checks.go:223-236`).
8. **What the spec of an object of the operator can hold**
   (`operator:api/v1alpha2/provider_types.go:41-298`): the names of a Secret of
   variables and credentials, `configSecret`, and of a ConfigMap of manifests,
   `additionalManifests`; where to fetch the components, `fetchConfig`, one of a
   URL, an OCI address and a selector of ConfigMaps; patches as free text, in
   `patches` or in `manifestPatches`, never the two; and, for the manager, the
   Deployment and its containers, arguments, environment variables with their
   values, image addresses, pull Secrets and feature gates.
9. **The message of a failure** is the text of an error, which can repeat the
   URL of `fetchConfig` (`operator:util/util.go:141-145`), its selector
   (`operator:internal/controller/phase_load.go:135-137`) or the selector of the
   target of a patch (`operator:internal/patch/patch.go:92-96`). Inference, not
   seen: an answer of the API server that quotes a refused value could repeat
   one that a variable of `configSecret` filled
   (`operator:internal/controller/phase_lifecycle.go:106-112`).

## Design

### A row, and what records it

**P1.** Proposed: a row is a provider, by its manifest label, and not an object:
the rows are those of `providerRows` (SPEC-0006, P10), one for each label that a
definition, an entry of the inventory, an object of the operator or a Deployment
names. The functions that build a row and its words move from
`src/common/views/overview-providers.ts` to `src/common/views/provider-rows.ts`,
which the overview and this page import (`providers.ts` of that folder holds the
read as data). A row keeps every object that names its label, not the first:

| Member of `ProviderRow` | Holds                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `recordedBy`            | The word of P3, with what its tooltip names                                                                               |
| `inventory`             | Each entry: name, namespace, `providerName`, `type`, `version`, `watchedNamespace`, creation time                         |
| `operators`             | Each object of the operator: kind, name, namespace, creation time, the outcome of the model, and the members of P7 and P9 |
| `deployments`           | Each Deployment: name, namespace, `Available` with its reason and its time, the available replicas (SPEC-0006, P3)        |

**P2.** Proposed: the cells Version and Namespace of this page and of the
overview come from one function. The operator updates no entry (fact 2), so its
object, where there is one, comes first:

| The row holds             | Version                                                                                                                                                                                                                                                                | Namespace                                                                     |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| An object of the operator | `status.installedVersion`; ", wanted v1.14.4" after it while `spec.version` differs, in either direction; "Provisioning v1.14.4" while none is installed, "Provisioning" alone while none is set either; then ", inventory v1.13.2" where an entry has another version | that of the object; then ", inventory <namespace>" where an entry has another |
| Entries alone             | each distinct version, in the order of the namespaces                                                                                                                                                                                                                  | each distinct namespace                                                       |
| Neither                   | N/A, with why, as SPEC-0006, P10                                                                                                                                                                                                                                       | those of its Deployments, else N/A with why                                   |

The tooltip of a cell with "inventory" says that `clusterctl` wrote the entry
and that the operator does not update it. Two values carry no tone: no rule of
the model reads them. With more than one object of the operator, each distinct
value in the order of the namespaces.

**P3.** Proposed: Recorded by is one of five words, from the objects read alone;
a source that the cluster does not serve counts as read, and empty:

| Word                    | When                                                                                                | Its tooltip, beside each object as `<Kind> <namespace>/<name>`                                                                       |
| ----------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| clusterctl              | An entry of the inventory names the label, and no object of the operator read does                  | The objects alone                                                                                                                    |
| Operator                | An object of the operator names it, and no entry read does                                          | The objects alone                                                                                                                    |
| clusterctl and Operator | An entry and an object name it                                                                      | The operator does not update the entry                                                                                               |
| Not recorded            | Neither names it, and the two sources were read over the whole cluster                              | What names it, its definitions or its Deployments; for the definitions alone, "Deleting a provider leaves its definitions." (fact 3) |
| Not known               | Neither names it, and a source was refused, held back, read in some namespaces alone or not started | The notice of that source (P11)                                                                                                      |

Under one of the first two words, a source that was not read whole is named in
the tooltip: whether it records the provider too is not known. The word says
what records a provider, never who installed it, which no object says.

**P4.** Proposed: the column Controller, its words and its tooltip are those of
the overview (SPEC-0006, P10), from `controllers` (SPEC-0003, P24).

**P5.** Proposed: the columns Activity, Condition and Status show the outcome of
the model for the object of the operator (SPEC-0003, P14), as the lists of the
other kinds show theirs (SPEC-0004, P7, P11, P12). Status is the headline of the
message of the first issue, else of the condition that the health rests on, else
the reason of a controller that is not available (P4), else N/A. With no object
of the operator, Activity and Condition read N/A, with "The inventory of
clusterctl records no status." where an entry names the provider and "No object
of the Cluster API Operator names this provider." where none does. With more
than one object, the worst health (SPEC-0004, P28) with its Status, and every
activity once, the tooltip naming each object with its own.

### The page and its list

**P12.** Proposed: the page `providers` is a child of the root entry "Cluster
API", titled "Providers", text only, at the order 140, after the pages of
SPEC-0015 (SPEC-0008, P10), the last of the fourteen children of the root. Its
one parameter is `details`, the manifest label of the provider whose details are
open. The page lists providers, not the objects of a kind: so the `Provider` of
`clusterctl` and the seven kinds of the operator stay out of `customResources`,
and in the tree of the host (ARCHITECTURE.md, "The kinds of the Custom Resources
tree"), and none gets a panel in the details of the host.

The list is the `Table` of the host with sorting, under a header with the title,
the count of the rows, the `NamespaceSelectFilter` of the host, as on the
overview, and its `SearchInput` for P6: the list layout of the host shows the
objects of a store, and a row here is none. The filter selects the namespaces of
the Clusters that are counted, which the title of that column says in its
tooltip, and never a provider. The name is a button, which takes the stop of
Tab, and a click on the row does the same for the pointer alone (SPEC-0004,
P13).

| Column      | Shows                                                                                                                                                                                       | Sorts by                                                            |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Name        | The manifest label, cut with an ellipsis; its tooltip the label and the type, or "Not known" with why                                                                                       | The order of the types of `clusterctl`, then the label; the default |
| Version     | P2                                                                                                                                                                                          | SPEC-0004, P28, by the one installed                                |
| Namespace   | P2, as text                                                                                                                                                                                 | The first namespace                                                 |
| Recorded by | P3                                                                                                                                                                                          | The order of the table of P3                                        |
| Clusters    | The number of the Clusters that it serves in the namespaces selected (SPEC-0006, P10), its tooltip the first three by name (SPEC-0012, P5); N/A for a type that no field of a Cluster names | The number                                                          |
| Controller  | P4                                                                                                                                                                                          | Not available, Not known, Available                                 |
| Activity    | P5                                                                                                                                                                                          | SPEC-0004, P28                                                      |
| Condition   | P5, with the word stale and its mark                                                                                                                                                        | SPEC-0004, P28                                                      |
| Status      | P5                                                                                                                                                                                          | The text                                                            |
| Age         | The age of the host, from the oldest creation time among the entries and the objects of the operator; N/A, "No object records this provider."                                               | That time                                                           |

No cell is empty, and each N/A and each Not known says why in its tooltip; in
the ascending sort a row with no value comes after the others. The Type and the
Contract are no columns, to stay at ten: the label says the type, `cluster-api`
being the core, and the details say both. The widths follow the list of the
Machines, the three columns of state shrinking last.

**P6.** Proposed: the search (SPEC-0004, P14) matches the label, the type, the
versions, the namespaces, the contracts, the word of P3, the words of
Controller, Activity, Condition and Status, the kinds of the definitions, and
the `<namespace>/<name>` of each Cluster served. It is the filter by state and
by Cluster that the exit of M2 asks of every list, as SPEC-0012, P5: no
parameter `cluster` and no chip, since the core serves every Cluster and a fleet
has a handful of providers. With no match, "No providers match <text>", and,
while the Clusters were not read whole, that their names were not all searched.

### The details

The `Drawer` of the host over the list, titled with the manifest label, with the
copy, the width, the closing and the focus of the details of a Machine
(SPEC-0008, "The details"). A section with nothing to show says why in one line;
the third exists for an object of the operator alone.

1. **Summary.** Type; Version and Namespace (P2); Recorded by (P3); Contract,
   the contracts that the definitions declare, newest first, then "reported
   v1beta1" where the `status.contract` of the operator is not among them, or
   alone where they declare none, as those of the core (R1.17), and N/A with
   neither; Controller (P4); Activity and Condition with the issues and the
   notes of the model (SPEC-0008, P1).
2. **Controller.** A row for each Deployment: name, a link (P10), namespace,
   `Available` with its reason and since when, and the available replicas: the
   read keeps nothing else of a Deployment (SPEC-0006, P3). Where the
   Deployments and `Ready` disagree, the line of the overview (SPEC-0006, P10).
3. **Install and upgrade**, once for each object of the operator (P7, P9).
4. **Inventory.** A row for each entry: name, namespace, type, provider name,
   version, age, and Watched namespace, "Deprecated by the project" in its
   tooltip, where it is set.
5. **Kinds** (P8).
6. **Clusters.** The Clusters that it serves in the namespaces selected, each a
   link to its details (SPEC-0004, P6), in a table that scrolls in its own box
   past 20 rows; for the core, "Every Cluster", a link to their page.

**P7.** Proposed: "Install and upgrade" shows, for an object of the operator:

- its kind, name and namespace, as text (P10);
- Version installed, "None yet" where absent, and Version wanted, "Not set: the
  operator chooses it" where absent, with the tooltip that a version set can be
  the choice of the operator (fact 7);
- "generation <n>, observed <m>" with the mark of freshness, where they differ;
- the four conditions in the order of the work, as Preflight checks, Installed,
  Upgraded and Controller ready: the status in the weight of the model
  (SPEC-0003, P14), the reason, the message with its headline first (SPEC-0004,
  P11), and the time of the last transition. The first that weighs as an issue
  says where the work stopped; the view names no phase and keeps no catalog of
  reasons;
- every other condition, in the table of the conditions of SPEC-0008, P1;
- the settings of P9.

What a row says beside the condition, or in its place:

| Row                      | When                                                     | Words                                                                                            |
| ------------------------ | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| In the place of the four | None is written, nor `observedGeneration`                | "Not written: the operator did not read this object yet."                                        |
| In the place of the four | None is written, and `observedGeneration` is             | "Not written: the operator read this object. If this lasts, its log says why."                   |
| Installed                | Absent, Preflight checks not `True`                      | "Not written: the preflight checks have not passed."                                             |
| Installed                | Absent, Preflight checks `True`                          | "Not written: a later step has not ended. If this lasts, the log of the operator says why."      |
| Installed                | Not `True`, a version installed, the object not deleting | "<version> stays installed: a later step failed."                                                |
| Upgraded                 | Absent, another is written                               | "Not written: only an upgrade writes it."                                                        |
| Controller ready         | Absent, another is written                               | "Not written: it follows the install."                                                           |
| Controller ready         | Present                                                  | In its tooltip: "The operator rewrites the reason and the message only when the status changes." |
| Controller ready         | Present, Installed not `True`                            | "Not updated while Installed is not True."                                                       |

By the decision of the maintainer of 2026-12-25 for four specs, a message of an
object of the operator is shown, in the list as here, cut in one place of the
code, the function `shownMessage` of `src/common/status/shown-message.ts`
(SPEC-0014, P12), which the model calls where it reads a condition: each address
shows its scheme, its host and its port alone, the rest as written (fact 9).
Where an address ends, and when its scheme alone shows, was amended, as the
maintainer decided on 2026-12-26; a part of a user or of a password can still
show, in the cases that SPEC-0014 lists (P12, "Notes and deviations").

**P8.** Proposed: "Kinds" is a table of the definitions that carry the label:
Kind, Group, Served versions, Storage version, Contract. A kind that has a page
of this extension is a link to that page, another is text. N/A as SPEC-0006, P10
says it.

### Safety

**P9.** Proposed: of the spec of an object of the operator the view shows these
members and no other, from a closed list in the code, so that one that a later
release adds is not shown until a spec lists it; an absent one has no row:

| Member                                                                        | Shown as                                                                                                                         |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `version`                                                                     | P2, P7                                                                                                                           |
| `configSecret`                                                                | "Secret `<namespace>/<name>`", text, never read; the namespace of the object where it names none                                 |
| `additionalManifests`                                                         | "ConfigMap `<namespace>/<name>`", text, never read                                                                               |
| `fetchConfig`                                                                 | One word: "URL", "OCI" or "ConfigMaps by selector"; never the address nor the selector                                           |
| `manifestPatches`, `patches`                                                  | Their number; never a patch nor its target                                                                                       |
| `manager.featureGates`                                                        | Each name with Enabled or Disabled                                                                                               |
| `manager.cacheNamespace`                                                      | "Namespace watched", text                                                                                                        |
| `manager.maxConcurrentReconciles`, `manager.verbosity`, `deployment.replicas` | The number                                                                                                                       |
| `manager.additionalArgs`                                                      | The names of the arguments, never a value                                                                                        |
| `deployment.containers`                                                       | For each, its name and the names of its arguments and of its environment variables; never a value, an image address or a command |
| `deployment.imagePullSecrets`, `additionalDeployments`                        | The names, text, never read                                                                                                      |

That the names of the feature gates, of the arguments and of the environment
variables show, and never what an argument or a variable is set to, was decided
by the maintainer on 2026-12-25.

`OperatorProviderObject` of `src/common/status/types.ts` gains the members of
the table that it lacks, and `InventoryFields` gains `watchedNamespace`; no type
names another member, and the check of Safety, `src/renderer/read-only.test.ts`,
fails when the module of the section reads one of those left out.

**P10.** Proposed: an object of the operator, an entry of the inventory, a Secret
and a ConfigMap are text with a copy control: no object of Cluster API opens in
the details of the host (SPEC-0001, A7), and the extension reads neither of the
last two. The Deployment of a controller is a link to the details of the host,
as an object of a provider is: its Pods and its logs are there. The maintainer
decided it on 2026-12-25, with what comes with it: those details also show the
values of its environment variables, which this view never does.

The read holds the objects of the operator whole in memory, as since SPEC-0006,
P3, values of environment variables included, and `docs/permissions.md` declares
it beside what it declares for the KubeadmConfigs of the tree, as the maintainer
decided the same day; the extension logs none of it. It never reads a Secret, a
ConfigMap, a Pod or a ReplicaSet, and it writes nothing.

### The reads

| Read, each `list` and `watch`                                                                                                                                          | From                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Deployments with the label `cluster.x-k8s.io/provider`; the seven kinds of `operator.cluster.x-k8s.io/v1alpha2`; `providers` of `clusterctl.cluster.x-k8s.io/v1alpha3` | The read of the providers (SPEC-0006, P3, P20)           |
| Clusters and Machines at `v1beta2`, in the namespaces of the filter, for the Clusters served                                                                           | Two stores of the page (P13)                             |
| The definitions                                                                                                                                                        | The store of definitions of the host, no read of its own |

**P13.** Proposed: the page holds the read of the providers with its inventory,
`holdProvidersRead({ inventory: true })`, from its mount to its unmount, and
waits for `providersPartEnded` before its first rows. Nothing else on this page
loads the Clusters and the Machines, which the list layout of the host loads for
the overview: the page builds one `ProviderObjectStore` for each, with the API
that the host registered, never registered itself, in
`src/renderer/reads/served-clusters-read.ts`. They load, follow and stop as the
stores of a view of one Cluster (SPEC-0004, P31), but on the namespaces of the
filter, and load again at each change of it, as the read of the providers does;
the state of each reaches the words of P11.

### The states that are not the happy one

| State                                                                              | What the page shows                                                                                                                                                                                     |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Checking, not installed, an older Cluster API                                      | The words of SPEC-0006, P15; under the last two, its rows from the definitions: the reads do not start, a cell that needs one is N/A or Not known with that reason, and Recorded by is Not known        |
| Loading                                                                            | The spinner of the host in the place of the rows and no count; while the Clusters or the Machines load, the spinner in the cells of Clusters alone                                                      |
| Empty                                                                              | The words of `providersNoneWords` (SPEC-0006, P15)                                                                                                                                                      |
| A source of the providers refused, failed, read in some namespaces or not followed | The notice of `providersNotices` over the table, as the overview; the rows keep what the others give (P11)                                                                                              |
| The definitions refused                                                            | The notice with `list` on `customresourcedefinitions`; Contract, Kinds and the Clusters of every provider but the core N/A with it                                                                      |
| The Clusters refused or failed in a namespace selected                             | Their notice over the table, with the message and the permission; Clusters N/A with it in every row and in the section                                                                                  |
| The Machines refused or failed in a namespace selected                             | The same, for the bootstrap providers alone, whose Clusters come from them                                                                                                                              |
| Clusters or Machines not followed                                                  | The notice of a list that is read once (SPEC-0004, P34)                                                                                                                                                 |
| A kind not served                                                                  | No notice (SPEC-0006, P15)                                                                                                                                                                              |
| Stale                                                                              | The marks of freshness of the model (SPEC-0004, P12)                                                                                                                                                    |
| Details of a label that no row holds                                               | "No provider <label> was found.", with the notice of each source that was not read whole; where the row left while its details were open, "This provider is not there any more.", over what they showed |

**P11.** Proposed: a refusal is never an empty list and never a "no": while a
source was not read whole, a cell that no other source fills reads Not known or
N/A, with the noun of the source, the namespaces read and the permission, by the
functions of the overview.

### The theme, keyboard and focus, words

As SPEC-0008, "The theme", "Keyboard and focus" and "Words". New words, for
DESIGN.md, "Words": Recorded by, Not recorded, inventory, Preflight checks,
Installed, Upgraded, Controller ready, Not written, Version installed, Version
wanted, reported, Namespace watched.

### The doors

**P14.** Proposed; the word is what the button says in `data-capi-opens`
(SPEC-0009, P10), and the buttons of the overview say none, as today:

| From                                                                                                     | To                                                                                                                                                                                                              | Word                                 |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| The part "Providers" of the overview: its title                                                          | The page                                                                                                                                                                                                        | None                                 |
| A row of that part: its label, now a button, and a click on the row                                      | The details of the provider; the count of its Clusters keeps the filter of SPEC-0006, P7                                                                                                                        | None                                 |
| The cause Controller not available in the details of every kind that shows it, and of a node of the tree | A link beside it, "Open the provider", to `providers` with `details=<label>`, since a tooltip takes no click: in `cluster-details-v1beta2.tsx` and in `node-status.tsx`, which a node and the other kinds share | `provider:<label>`                   |
| The section Clusters                                                                                     | The details of a Cluster; for the core, their page                                                                                                                                                              | `cluster:<namespace>/<name>`; `page` |
| A kind of the section Kinds                                                                              | The page of that kind, with no parameter                                                                                                                                                                        | `page:<id of the page>`              |

`page` alone stays the page of the Clusters. SPEC-0009, P10 lets no link of the
details of a node say the word of another page: "Open the provider" is its
exception, since a provider is no node of a tree.

## Tests

### Unit

Each rule has a test seen failing once (AGENTS.md), on plain data of
`test/provider-sources.ts`, next to the module of each function:

- P1, P2: the rows of the overview unchanged by the move, but for the cells of
  P2; every line of the table of P2 in the two views, two entries in two
  namespaces and two objects of the operator among them.
- P3: the five words; Not known in the place of Not recorded for each source
  refused or read in part; a source not served.
- P5: no object, one for each health of SPEC-0003, P14, two that differ, each
  source of Status.
- P6: each field of the search, the Clusters served included.
- P7: every line of its table; the contract declared, reported and none; an
  address with a user, a password, a path and a query in a message.
- P14: each word judged right on what it opens and wrong on another page.
- P8, P11: each cell, and the section Clusters, under each refusal.
- P9: given an object with a sentinel in every member that is not shown, those
  that the table does not name included, no text holds a sentinel.
- `providers-page.test.tsx`: the states of the table, the sort of each column,
  the name by the keyboard and the row by the pointer, of the objects of P10 a
  link to the Deployment alone. `served-clusters-read.test.ts`: a change of the
  filter, a refusal, the stop at the unmount. `providers-read.test.ts`: two
  holders of the inventory.

### The objects of the session

The sets of SPEC-0002 hold no object of the operator, and other sessions count
the providers of that cluster. So the session makes its own objects, as that of
the controllers does (SPEC-0006, P21), through `applyObjects` in the namespace
`freelens-capi-providers`, from `integration/__tests__/provider-objects.ts`, and
removes them at its end. Unless a row says otherwise, each is one object of the
operator, its status written as the facts say the operator writes it:

| Provider                  | State                                                                                                                                                                            | What it shows                                                                   |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `infrastructure-docker`   | healthy, installed and wanted `v1.14.5`, beside the entry `v1.14.4` of the set `no-status`                                                                                       | clusterctl and Operator; two versions, two namespaces; the Clusters of the sets |
| `bootstrap-alpha`         | the preflight checks, `ProviderInstalled` and `Ready` `True`                                                                                                                     | Healthy, Idle; Upgraded "only an upgrade writes it"                             |
| `control-plane-alpha`     | `PreflightCheckPassed` `False` `WaitingForCoreProviderReady`, none installed                                                                                                     | Provisioning, not Blocked                                                       |
| `infrastructure-alpha`    | `PreflightCheckPassed` `False` `FetchConfigValidationError`                                                                                                                      | Provisioning, Blocked; Installed "the preflight checks have not passed"         |
| `infrastructure-beta`     | `ProviderInstalled` `False` `ComponentsFetchError`, none installed; its message repeats the URL of its `fetchConfig`, whose user, password, path and query are sentinels         | Provisioning, Blocked; the address cut                                          |
| `infrastructure-gamma`    | `v1.14.3` installed, `v1.14.4` wanted, `ProviderUpgraded` `False` `ComponentsUpgradeError`, an older generation observed                                                         | Upgrading, Blocked, stale                                                       |
| `ipam-alpha`              | `v1.14.4` installed, `v1.13.0` wanted, `PreflightCheckPassed` `False` `UnsupportedProviderDowngradeReason`, an older generation observed                                         | "v1.14.4, wanted v1.13.0"                                                       |
| `addon-alpha`             | `v1.14.3` installed, `v1.14.4` wanted, `ProviderInstalled` `False` `ComponentsFetchError`, `Ready` `True`, an older generation observed; a selector in `fetchConfig`, a sentinel | "v1.14.3 stays installed"; Controller ready "Not updated"; P9                   |
| `bootstrap-beta`          | the two versions equal, `ProviderUpgraded` `False` left over; an OCI address in `fetchConfig` and `manifestPatches`, sentinels                                                   | The note of a stale condition; P9                                               |
| `control-plane-beta`      | healthy, with every member of fact 8 that the schema takes together, a URL and `patches` among them, each value that P9 leaves out a sentinel                                    | P9                                                                              |
| `infrastructure-epsilon`  | deleted, held by the finalizer of the scripts, `ProviderInstalled` `False` `OldComponentsDeletionError`                                                                          | Deleting                                                                        |
| `infrastructure-zeta`     | `observedGeneration` and no condition                                                                                                                                            | "the operator read this object"                                                 |
| `odd`                     | an entry of the inventory alone, of an unknown type, with `watchedNamespace`                                                                                                     | Type Not known; Watched namespace                                               |
| `runtime-extension-alpha` | a Deployment alone, scaled to none                                                                                                                                               | Not recorded, Not available                                                     |

Unit cases alone hold what this cluster cannot: a provider with entries, or with
objects of the operator, in two namespaces, a cluster that serves no kind of the
operator or no inventory, and a `Ready` `False` whose Deployment writes no
`Available`.

### In Freelens

`integration/__tests__/providers.tests.ts`, run by
`pnpm test:integration:providers` in the full scope alone, in a step of its own
after the step of the tests (TESTING.md, "What each session needs"), as that of
the Machines; it reads its rows within the ten minutes that the model gives a
Provisioning (SPEC-0003, P14):

1. The list: each row against its expectation, written by hand, and the
   providers of the definitions alone, Not recorded; the sort by Condition and
   by Controller; the search by "Upgrading", by "Not recorded" and by the name
   of the Cluster of `healthy`; the count of Clusters after a change of the
   filter.
2. The details of each object of the table: the sections, the lines of P7; the
   name by the keyboard, Escape and the focus back.
3. The overview: the label and the row open the details; the two views show the
   same Version, Namespace and Controller for every row.
4. Safety: no sentinel in the text of the frame; from the first page of the
   providers on, every request to the groups that the views read a GET, and none
   for a Secret, a ConfigMap or a KubeadmConfig (`request-checks.ts`); every
   object of the sets unchanged.

`controllers.tests.ts` follows the link beside the cause to the details of
`cluster-api`. `clusters-restricted.tests.ts` opens the page in the frames that
its cases load already: the Clusters refused in one namespace and in all (1, 2),
the inventory refused (10), the definitions (11), the whole read (12), one
namespace alone (14); no row reads Not recorded where a source was not read
whole. The pass of SPEC-0007 gains the page and the details of
`infrastructure-docker`; the session takes the screenshots of the states of the
operator, in a dark and in a light theme, under `TEST_SCREENSHOTS_DIR`.

On the real project, beside `overview-real.tests.ts`: every provider that
`clusterctl` installed, recorded by clusterctl, with the version of its
`Provider` and its controller Available. The operator does not run there
(SPEC-0002): its states are proven on statuses that the session writes.

By hand, at 1280 and 1024 px, in a dark and in a light theme: nothing scrolls
sideways in the list, and the section "Install and upgrade" of
`infrastructure-gamma` reads at a glance where the work stopped.

## Pull requests

Four, each merged alone, each with the documents that it changes (AGENTS.md,
ARCHITECTURE.md, DESIGN.md, README.md, TESTING.md). They come after the move to
`v1.15.x` ("Dependencies") and wait for no other spec:

1. **The rows.** The move of P1, the cells of P2 in the overview, P3, and their
   unit tests.
2. **The page.** The list, its reads and its states (P5, P6, P11 to P13), the
   row of SPEC-0014, P12, the drawer with its Summary, the sidebar entry, with
   the count of the children of the root entry in `overview.tests.ts` and the
   page among the `PENDING_VIEWS` of the pass
   (`e2e/scripts/pre-review-catalog.mts`) with its unit test.
3. **The details and the doors.** The other sections (P7 to P10), pure functions
   in `src/common/views/provider-details.ts`, and P14, with the step of
   `controllers.tests.ts`, and what the README declares of the read (P10).
4. **The sessions.** The session with its objects, the change of SPEC-0002, the
   restricted cases, the real project, the entries of the pass in the place of
   the pending one, the step of the workflow, and the roadmap row Done.

## Changes to the approved specs

| Spec                                         | Change                                                                                                                                                                                         |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SPEC-0003, P27                               | The addresses in the messages of the kinds of the operator, by SPEC-0014, P12; no other rule changes                                                                                           |
| SPEC-0002                                    | The scripts read and remove the seven kinds of the operator on the cluster of the definitions, and `GENERATION_TOGGLES` gains their `spec.version`; the kinds still have no fixture set        |
| SPEC-0004, SPEC-0005, SPEC-0008, the details | The link beside the cause Controller not available (P14)                                                                                                                                       |
| SPEC-0006, P10                               | The cells Version and Namespace follow P2: "v1.14.3, wanted v1.14.4" in the place of "v1.14.3 Upgrading", and the object of the operator before the entry; its rows live in `provider-rows.ts` |
| SPEC-0006, P7, P10 and "Keyboard and focus"  | A provider is a door: its label and a click on its row open its details, and the count of its Clusters alone keeps the filter (P14)                                                            |
| SPEC-0006, P3, P20                           | Where the inventory is read while the overview holds the read, the page of the providers holds it too (P13)                                                                                    |
| SPEC-0007                                    | The catalog gains the page and the details of a provider                                                                                                                                       |
| SPEC-0007, P10; SPEC-0009, P10               | The words `provider` and `page:<id>`, and the link of a node that opens a page (P14)                                                                                                           |
| SPEC-0008, P10                               | The entry at 140 (P12)                                                                                                                                                                         |

In DESIGN.md, "Departures from the kit", the row on a provider of the overview
that opens no view goes with the third.

## Notes and deviations

Decided by the maintainer on 2026-12-25, on the four questions of safety that
the draft of this spec asked:

- **The Deployment of a controller** is a link to the details of the host (P10):
  its Pods and its logs are the next thing that one looks at, and the host lists
  the Deployments to whoever may read them. Not taken: text, as for the objects
  of the operator, since those details show the values of its environment
  variables.
- **The objects of the operator** stay whole in memory, as since SPEC-0006, and
  `docs/permissions.md` declares it (P10). Not taken: their spec dropped as the
  store receives it, but for the members of P9.
- **The message of a condition of the operator** is shown, cut in one place of
  the code by the answer that serves four specs (P7; SPEC-0014, P12). What can
  still show is a text with no scheme, as a selector, and, by inference, a value
  that the API server refused (fact 9). Not taken: the reason alone for
  Preflight checks, Installed and Upgraded.
- **The names of feature gates, of arguments and of environment variables** are
  shown (P9), under the decision of 2026-12-08. Not taken: their number.

Decided while drafting, under the delegation for M2:

- The column is Recorded by, not Installed by: no object says who installed a
  provider (P3).
- "The phases of an install or of an upgrade" are the four conditions, in the
  order of the work: the status holds no phase (P7, fact 4).
- Activity stays a column and Type is none: Activity alone says Blocked and
  Deleting, and the label says the type ("The page and its list").

Not checked while drafting: the behaviour of the operator on a cluster, read in
its code alone; the widths of the ten columns at 1024 px.

Decided while implementing the first pull request, under the delegation for M2:

- **The whole module moves** (P1): `overview-providers.ts` is gone, its notices
  and the words of a part with no row included, since the page needs them too
  (P11, P13).
- **The members of `operators`** (P1): the first pull request gives each object
  its outcome by the model, the status of its `Ready`, its two versions and its
  contract. The settings of P9 come with the third, together with their closed
  list and the check of "Safety", so that no setting is there before the view
  that reads it. The overview shows neither `recordedBy` nor the contract, the
  creation time and the `watchedNamespace` of these objects, nor the reason and
  the time of a Deployment: the page and the details will.
- **What sets two values apart** (P2): with more than one distinct value of the
  objects of the operator, a semicolon stands between them and before the
  inventory, as "v1.14.3, wanted v1.14.4; v1.13.2", since a value holds a comma.
- **Another version of an entry** (P2) is one that differs from the version
  installed, or from the one being installed while none is. So an entry that has
  the version wanted, and not the one installed, is shown.
- **An entry with no version** (P2), which the schema allows: with no other
  version to show, the cell is N/A, and its tooltip says that the entry has none,
  or names the source that was not read whole and could give one. Beside entries
  alone that have two versions or more, its line in the tooltip says "no
  version".
- **The whole text of a cell** (P2) is the first line of its tooltip for a
  Version that says more than one version alone, or than the word Provisioning
  alone, and always for Namespace, since the overview can cut both cells. With
  more than one object of the operator, a line for each object follows, with its
  value, and none for an entry; "No version is installed yet." is said for one
  object alone, since the line of each of two says Provisioning. With entries
  alone that have more than one version, a line for each entry.
- **Version and Activity can differ** (P2, P5) for an object of the operator with
  no status yet: Version reads its two fields and says Provisioning, while the
  model leaves its activities unknown. Each is right about what it reads, and no
  cell derives the word of the other.
- **An object of the operator with no namespace** (P2), which no cluster gives,
  since the kinds are namespaced, leaves the cell Namespace to the entries and
  then to the Deployments, and never empty.
- **The tooltip of Controller** (P4) names each object of the operator with its
  namespace, since a row can now hold two of one name. The Deployments and the
  operator disagree when one of those objects does.
- **The tooltip of Not known** (P3) says the sentence that the N/A of Version
  says for the same sources: their nouns, the namespaces that were read and the
  permission that covers the rest, once for each state; or that the objects were
  not read yet, alone, while one source is pending, whatever the others say. P3
  asks for the notice of the source: up to eight sources would give eight
  notices, which stand over the table already.
- **A cluster that does not serve the Clusters at `v1beta2`** makes the word Not
  known before any object is looked at (P3), as Version and Namespace are N/A
  there, with the same sentence: the read does not start.
- **The tooltip of Not recorded** (P3) names each Deployment, and gives the
  definitions by their number, whose kinds the column Kinds names. "Deleting a
  provider leaves its definitions." shows only where the Deployments were read
  over the whole cluster and none names it. While they were refused, read in some
  namespaces alone or not read yet, nobody knows that the definitions are alone
  (P11), so the sentence is left out; the word stays, since a Deployment records
  nothing, and the notice over the table says the refusal.
- **A source that is pending**, or a read that has not started, makes the N/A of
  Version and of Namespace say that the objects were not read yet, whatever the
  others say, as Recorded by does; before, it could say that the cluster does not
  serve the inventory. Namespace waits for the Deployments too, which can name
  it. The overview draws the rows once `providersPartEnded` says that every read
  has ended (SPEC-0006, P15), so it never shows these sentences. Under clusterctl
  or Operator, the tooltip of Recorded by names a pending source among those that
  were not read over the whole cluster.
- **A refusal of one kind of the operator** makes the word Not known for a row
  that nothing records (P3), whatever the type that its label says: the sources
  are judged together, as P3 writes them.

Not checked in the first pull request: the rows with an object of the operator in
the running extension, since no cluster of the tests holds one before the fourth;
the unit cases alone prove them.

Decided while implementing the second pull request, under the delegation for M2:

- **No Events in the details.** Every drawer of the extension that shows one
  object has the section Events (SPEC-0017, P1). A provider is a label and no
  object, so its drawer has none, as "Scope" here and SPEC-0017, "Scope" say;
  nor has it the metadata of the host.
- **A provider that serves no Cluster** ("The page and its list") reads 0 in the
  column Clusters, and its tooltip says that no Cluster read in the namespaces
  selected names a kind of it. The reads ended, so 0 is the answer; N/A stays
  for what was not counted. The overview keeps the N/A of SPEC-0006, P10.
- **One namespace held back** (P11) among those selected makes the count N/A in
  every row, and not smaller: a number that leaves out a namespace would read as
  the whole.
- **The Clusters and the Machines** (P13) are read through `PageReads`, so
  within the budget of the watches of a page (SPEC-0004, P19), the Clusters
  first: past it, their notice says what was read once, as over any list.
- **More than one object of the operator** (P5): of two objects whose healths
  rank the same, the first by namespace, then by name, gives Condition and
  Status. An activity that two of them have shows once, in the order of the
  model, and Idle only where every object is idle, since the line of each says
  its own.
- **The Status that is N/A** (P5) says why. An object of the operator that is
  being deleted has no health (SPEC-0003, P14), and the tooltip says that it is
  being deleted. Where no condition says more and the controller is not known
  since a source was not read whole, the tooltip gives that reason, and never
  that no controller is not available (P11). A controller that is not available
  and writes no reason is said to be so.
- **No object of the operator** (P5, P11): the two sentences of P5, and that of
  the Age, hold where the sources were read whole. While a kind of the operator
  was refused, held back or read in some namespaces alone, and on a cluster where
  the read does not start, Activity, Condition and Status say the sentence that
  Recorded by says for it, after "The inventory of clusterctl records no status."
  where an entry names the provider; the Age, and the type of a label with no
  prefix of one, say that of the inventory too.
- **The rows with no value** come last in the ascending sort alone, as "The page
  and its list" asks: the host reverses the whole order for the other one, where
  they come first.
- **The count of the rows** has the words of the lists of the host, "<n> items"
  or "1 item", and "Filtered: <x> / <y>" under a search; none shows while the
  rows load, and none over a list with no row, whose sentence says what is
  known.
- **The definitions that could not be listed** give one notice over the table,
  with the message of the answer and `list` on `customresourcedefinitions` of
  `apiextensions.k8s.io`, whether the answer is a refusal or another failure.
- **The first rows** (P13) wait, beside `providersPartEnded`, for the effect by
  which the page takes the read. Another view can hold that read without the
  inventory, and its state would give, for one render, rows that no entry
  records.
- **The APIs of the Clusters and of the Machines** (P13) come from the registry
  of the host, as those of the read of the providers do, and not from its stores:
  an API that the host registers before its store would be missed.
- **Clusters for a type that is not known** ("The page and its list") says the
  sentence of the overview, and not that no field of a Cluster names a provider
  of this type, which nobody knows there.
- **The Status and an empty message** (P5): a condition with a reason and an
  empty message gives its reason, as the lists of the other kinds do (SPEC-0004,
  P11), which P5 follows; P5 names the message alone, and an N/A would say that
  no condition says more.
- **The namespaces of a refusal** (P11) of the Clusters or of the Machines are
  not named in the cells: a load of several namespaces is held back whole, and
  its answers do not say in a field which one refused. The cell gives the noun
  and the permission, and the notice over the table the message of each answer.
- **The permission of the Clusters and of the Machines** is `list` and `watch`,
  as "The reads" says, in the cells and in their notice, where the other pages
  say `get` too: this page gets none of them by its name.
- **The search** (P6) matches the versions and the contracts themselves, and not
  the words "wanted", "inventory" and "reported" beside them, nor an N/A. It
  matches a contract that an object of the operator alone reports too. It does
  not take the focus as the page opens, as that of the tree, so that Escape
  closes details that an address opened.
- **A cluster that does not serve the Clusters at `v1beta2`** has no namespace
  filter in the header, since nothing is counted there.
- **The Age** is the component of the host for the age of an object, given the
  oldest creation time alone.
- **No KubeadmConfig** is named for a list by the page, its details, its cells or
  its read of the Clusters: `src/renderer/read-only.test.ts` holds them to the
  decision of 2026-12-08, that only the tree lists that kind.
- **The status in the details** (1) is the Status section of a node of the tree,
  one for each object of the operator, headed by its kind, its namespace and its
  name when there is more than one. No second section is written.
- **`provider-details.ts`** starts with this pull request and not with the
  third: it holds the Contract of the Summary and what the drawer shows for a
  label.
- **The parameter `details`** (P12) has no form to refuse, as
  `<namespace>/<name>` has: any text is a label, and one that no row holds is
  not found.
- **A row that left while its details were open** ("The states that are not the
  happy one") is said to be gone only while every source was read whole.
  Otherwise the source that was not could still name the provider (P11), so the
  details say that it was not found, with the notices, over what they showed.
- **The cut of an address** (SPEC-0014, P12) follows the rules that this pull
  request wrote there, as the maintainer decided on 2026-12-26, with what can
  still show. With no quote before the address it takes a full stop, a comma or
  a closing parenthesis that a sentence puts after it too: what is lost is a
  sign. The default port of a scheme is not shown, since the address without it
  says the same.
- **The widths of the list** were worked out from those of the list of the
  control planes by the same method, then measured in Freelens 2.2.0, in windows
  1024 px, 1280 px and 1600 px wide: nothing scrolled sideways, but at 1280 px
  "Not recorded" and the names of two providers of Cluster API,
  "infrastructure-docker" and "control-plane-kubeadm", were cut. The Name and
  Recorded by took the room of those words from the Controller, which keeps that
  of "Not available", from the Condition and from the Status, and the sum is the
  same; what each column has now is worked out from that measure, and was not
  measured again. "Provisioning", the activity of a provider that the operator
  is installing, was still cut there, whole in its tooltip. Amended on
  2026-12-28: it is whole, the Activity with 119 px in the place of 97, as
  measured in Freelens 2.2.0, its room from the Namespace first, then from the
  Version, whose values are still whole, from the Condition and from the Status
  (SPEC-0004, "Notes and deviations"). The numbers stand in one place,
  `src/renderer/pages/providers-page.module.scss`, and change there alone.

Looked at by hand in the second pull request, in Freelens 2.2.0, in windows of
those three widths, in a dark theme and in a light one: the list and the Summary
of `infrastructure-docker`, on a cluster with five providers and no object of
the operator. Not checked: the two by a session, which comes with the fourth;
the cells Activity, Condition and Status and the cut of an address on a cluster,
since no cluster of the tests holds an object of the operator before then; and
the order of the rows in the host, which the unit cases prove through the values
that each column sorts by.
No case holds that the rows of a cluster that does not serve the Clusters at
`v1beta2` ignore a read of the providers that another view holds: that read has
no source there, so there is nothing to ignore.

Decided while implementing the third pull request, under the delegation for M2:

- **The names of the image pull Secrets** (P9, P10) take a copy control, as
  every Secret, and those of the additional Deployments none: P10 names the
  Secrets and not them.
- **The patches** (P9) are one row, "Patches", the sum of `manifestPatches` and
  `patches`: the two are one thing to who reads a number.
- **The name of an argument** (P9) ends at an "=" that a user wrote in it: the
  operator writes an argument as its name, "=" and its value, so what follows is
  a value too. A container whose entry names no argument and no environment
  variable keeps its row, with its name alone. A name that starts with an "="
  names nothing and is left out.
- **Preflight checks absent while another of the four is written** (P7) has no
  line in the table: it reads "Not written.", with no reason, since none is
  known.
- **Where the work stopped** (P7) is said by the order of the four and by their
  marks. No sentence says it, since P7 has no words for it.
- **The core while the Clusters are not counted** ("The details", 6; P11) reads
  N/A with why, as its column does, and not "Every Cluster". It does not wait
  for a read that has not ended, since its answer needs no Cluster.
- **The core lists no Cluster**, also where they are few: "Every Cluster" opens
  their page.
- **The page of a kind** (P8) is found by the group and the kind, in one table,
  `src/common/views/kind-pages.ts`. A kind of another group with the name of one
  that has a page is text. So is the kind of a control plane of a provider other
  than those of `customResources`: the page of the control planes lists only the
  objects of it that a Cluster names, not the kind (SPEC-0011, P1).
- **"Open the provider"** (P14) is a line of the details alone. The tooltip of a
  cell and a row of the tree keep their words, since neither takes a click on a
  link.
- **The title of the part "Providers"** (P14) is one button, its count included,
  as the titles of the panels of the overview are.
- **A click on a row of that part** (P14) opens the details of the provider also
  where its Clusters are not counted, where before it did nothing. The label
  looks as the names of the Clusters do there, and keeps its ellipsis where it
  is cut.
- **The details of a Cluster** can show "Open the provider" twice (P14), for the
  Cluster and for the class of its topology, each beside its own cause.
- **`provider` and `page:<id>`** (P14) are judged wrong when any other parameter
  of the address has a value, whatever its name, so that a filter that a later
  page takes is covered too.
- **What stands more than once in an object of the operator** (P7, P9): two
  entries of one container are one row, with the names of both, since the
  operator applies both; the names of arguments, of environment variables and of
  image pull Secrets show each once; and of two conditions of one type among the
  four, the first has the row, and the other is among the other conditions.
- **`fetchConfig`** (P9) says a word for each of the three ways that is written,
  also with an empty value: that the member is there is all that is read of it.
- **The settings of P9** stand under a title of their own, "Settings", after the
  other conditions, so that they do not read as a part of those.
- **The time of `Available`** ("The details", 2) stands in its cell, with its
  status and its reason.
- **Watched namespace** ("The details", 4) is a second line in the cell of the
  namespace of its entry, where it is set, and no column. A field that an entry
  or a definition leaves out reads "-".
- **No Deployment beside an object of the operator** (P11): where the
  Deployments were not read whole, Controller says so first, with the namespaces
  and the permission, also when the object gives the controller; and then the
  words of the column, where the object does not give it.
- **Why a section has no row** is text and not a tooltip ("The details"); in
  Clusters it follows the word of the column, "0" or "N/A".
- **A copy control** (P10) copies the text that it stands beside, as
  "Secret <namespace>/<name>".
- **An error in a section** takes that section alone, and each object of the
  operator has its own; the section is drawn again as soon as the row of the
  provider or the reads of the Clusters change.
- **`contractsOf` and `contractsReported`** are in `provider-rows.ts` and not in
  `provider-details.ts`, which would otherwise import the cells of the list and
  be imported by them. The column Clusters and the section Clusters read one
  function, `servedClustersOf` of `provider-cells.ts`.

The step of `controllers.tests.ts` presses "Open the provider" in the details of
a Cluster. No session of the third pull request opens the sections Install and
upgrade and Inventory with an object in them, since the objects of the operator
and the entries of the session come with the fourth: the unit cases hold them
until then. The widths of the tables of the details were not measured in
Freelens when this was written.

Decided while implementing the fourth pull request, under the delegation for M2,
and not by the maintainer:

- **The root of the rows** is a test id of its own, `capi-providers-list`, on the
  element that holds the table alone. The page draws the plain table of the
  host, with no list of objects around it, and its drawer holds tables too, so
  the readers of the other lists do not serve it.
- **The versions** in the table of "The objects of the session" are examples. All
  of them are worked out from the version that the entry of the set `no-status`
  has, the next patch, the patch before it and the minor before it, so that they
  still differ as the table asks after a new capture.
- **The unknown type of `odd`** is `FreelensProvider`: the schema of the
  `Provider` takes any text for a type.
- **`fetchConfig`** (P9) takes one of its three ways in the schema, and an object
  either `manifestPatches` or `patches`. So the members of fact 8 are spread over
  `infrastructure-beta`, `addon-alpha`, `bootstrap-beta` and
  `control-plane-beta`, and no one object holds them all.
- **The restricted cases** are three, 44 to 46, and steps in the cases 10, 11 and
  14. "In Freelens" names the cases 1, 2 and 12 for the first three: 44 and 45
  stand right after 1 and 2, in the frames that these loaded, and 46, on the
  whole read refused, right after 10, whose frame ends with that refusal, and
  not in 12. None loads a frame of its own, so the step keeps its limit.
- **The real project** has a file of its own,
  `integration/__tests__/providers-real.tests.ts`, beside
  `overview-real.tests.ts` and not inside it.
- **The pass** opens the page once with the namespaces of every state, and not
  once for each: its rows are the providers, whatever the filter selects. Its
  entries on the cluster of the definitions show no state of the operator, since
  the walk runs with none of its objects; the screenshots of the session have
  them.
- **The step of the workflow** comes right after that of the events, with a limit
  of 420 seconds, and the job of the full scope has 202 minutes for 195. The
  step took 24 to 40 seconds in the full runs of 2026-12-28.
- **The providers of the definitions**, which the sessions of the overview and of
  the controllers read too, are one list, in `provider-expectations.ts`.
- **The notices over the list** take half of the page at most, and scroll, as
  those of the page of the IP addresses do (SPEC-0015): with the whole read
  refused there are nine, which would leave the table no height in a window
  900 px high, by the stylesheet and not by a measure in Freelens.
- **The search by "Upgrading"** also keeps the providers that serve a Cluster of
  the sets of an upgrade, since the search matches the names of the Clusters
  served too (P6): the session counts them from the files of the fixtures.
- **`infrastructure-epsilon`** is one generation ahead of its status, as the
  operator leaves an object whose deletion fails (fact 5), and
  `infrastructure-zeta` sets no `spec.version`.
- **The selector of `addon-alpha`** is not repeated by its messages, where a view
  would show it: a view cuts the addresses of a message alone.
- **The sentinels of `control-plane-beta`** stand in each value that P9 leaves
  out and that is a free text. The durations, the numbers, the booleans, the
  quantities and the operator and the effect of a toleration are none, and have a
  value of their own kind: the closed list of P9 and the unit tests alone keep
  them out of the view. The
  session reads the tooltips of the cells of the list that repeat what an object
  says, and the unit tests those of the details.
- **The sort of the list** is by a click on the title of a column: the head cells
  of the plain table of the host carry no id, which its list layout alone gives.
- **The planted run of the restricted cases**, `TEST_PLANT_PROVIDERS_GRANTED`,
  grants the read of the providers over the whole cluster too: granted in some
  namespaces alone, it would leave case 46 its words Not known.
- **The references of the details** are followed by the walk on the demo cluster
  alone, where `infrastructure-docker` serves two Clusters: on that of the
  definitions it serves those of nearly every state.
- **"Safety"** is wider than step 4 of "In Freelens": no request but a GET to any
  group, and none for a template of the kubeadm providers, by the checks that
  the session of the ClusterResourceSets has.
- **The seconds of the walk** for the two places on the cluster of the
  definitions, 6.9 an entry of the page and 3.4 one of the details, were
  estimates, until the full run of the evening of 2026-12-27 measured them.
- **The metrics of the host on the demo cluster.** The first run of the walk
  there with an entry for the details of a provider (run 52288125458, on
  2026-12-28) failed at its reference to the Deployment
  `capd-controller-manager`. The details of a Deployment in the host ask for the
  metrics of its pods
  (freelens:packages/core/src/renderer/components/workloads-pods/pod-details-list.tsx:60),
  the project has no metrics server, and the walk took the 404 of the API server
  for an object that is not there and for an error of the app. It now leaves out
  that 404, of a GET of the group `metrics.k8s.io` from the frame of that
  cluster, and no other. Corrected with the last pull request of SPEC-0015, under
  the delegation for M2.

With this pull request a session opens the list, the cells Activity, Condition
and Status, the cut of an address and the sections Install and upgrade and
Inventory on objects of the operator in a cluster, which the notes of the second
and of the third left to it. The operator itself runs on no cluster of the
tests: the statuses are those that the session writes, from the sources of the
operator. Not checked when this was written: any of it in Freelens, since the
sessions had not run yet; the widths of the tables of the details; and what the
section "By hand" of "In Freelens" asks.

Amended by SPEC-0015, P16, with its sixth pull request, on 2026-12-28, for "In
Freelens", on the real project: `clusterctl` installs two providers more there,
`ipam-in-cluster` and `runtime-extension-test-extension`, of the types
IPAMProvider and RuntimeExtensionProvider, so the page lists six, each compared
with `clusterctl upgrade plan` as before. The two pages of SPEC-0015, which the
session opens before its last check, are Empty still: installing the two makes no
claim and no ExtensionConfig, and the session that makes some runs after this one
and removes them.

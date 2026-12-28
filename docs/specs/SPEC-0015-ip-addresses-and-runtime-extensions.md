# SPEC-0015: IP addresses and runtime extensions

- **Status:** Approved
- **Milestone:** `M2` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.14.4`, commit `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, and, for what the
  next minor changes, `v1.15.1`
- **Freelens:** 2.2.0, tag `v2.2.0`
- **Dependencies:** [SPEC-0001](SPEC-0001-reconnaissance.md), [SPEC-0003](SPEC-0003-status-model.md),
  [SPEC-0004](SPEC-0004-clusters.md), [SPEC-0005](SPEC-0005-cluster-tree.md), [SPEC-0006](SPEC-0006-overview.md),
  [SPEC-0008](SPEC-0008-machines.md), [SPEC-0009](SPEC-0009-machine-deployments-and-machine-sets.md),
  [SPEC-0012](SPEC-0012-cluster-classes.md). It takes from SPEC-0008 the shape of a page of M2 (the list, the details,
  the parameters `details` and `cluster`, the reads, the states) and repeats none of it: where this spec is silent,
  SPEC-0008 holds with the kind of this spec in the place of the Machine. Its code comes after the move of the test
  environment and of the extension to the latest `v1.15.x` of Cluster API, at which this spec is read again against that
  release ([ROADMAP.md](../development/ROADMAP.md), "Changes of scope", 2026-12-25).
- **Approval:** Approved on 2026-12-25 by the maintainer directly, and not under the delegation for M2, together with
  SPEC-0013, SPEC-0014, SPEC-0016 and SPEC-0017, after two independent reviews applied in full and a last review of the
  five side by side; the spec as drafted at that date, P1 to P15 included, with the questions that it asked answered as
  it proposed, and the fifth with P16, written that day ("Notes and deviations")

## Goal

An operator sees every IPAddressClaim of the namespaces they chose, live: which wait for an address, since when and
why, from which pool, for which Machine of which Cluster, and which address each one got. They see every runtime
extension of the management cluster: whether it is discovered, the hooks that it answers, the namespaces that it
serves, and why its discovery fails. The views only read.

## Upstream reference

The sources were read at the tag of each. They are a reference for behavior and for the domain: no code, text or
style is copied from them. A path with no prefix is in `kubernetes-sigs/cluster-api` at `v1.14.4`, `go:` is `src/` of
`golang/go`; the other conventions of citation are those of SPEC-0008, "Upstream reference". Rules of this spec are
numbered from P1; a rule of another spec is cited with its spec.

| Source                                                 | At         | Read for                                                                                                                                                                                                        |
| ------------------------------------------------------ | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kubernetes-sigs/cluster-api`                          | `v1.14.4`  | `api/ipam`, `api/runtime/v1beta2`, the contract of the IPAM providers, the controller, the warm-up and the webhook of ExtensionConfig, the webhooks of the two IPAM kinds, the client of the runtime            |
| `kubernetes-sigs/cluster-api`                          | `v1.15.1`  | What the next minor changes: nothing in the types, the contract, the controller or the webhooks of the three kinds; the client of the runtime moves to `pkg/runtimesdk/client` and bounds the body of an answer |
| `kubernetes-sigs/cluster-api-ipam-provider-in-cluster` | `v1.1.1`   | The candidate of P16: its kinds of pool, what it writes on a claim and on a pool, when a claim that waits is tried again                                                                                        |
| `golang/go`                                            | `go1.26.0` | How the HTTP client writes a URL in its errors, at the version of `go.mod` of Cluster API                                                                                                                       |
| `freelensapp/freelens`                                 | `v2.2.0`   | The list layout, the drawer, the metadata of an object, the stores, the definitions and the navigation                                                                                                          |

## Scope

Included:

- The models of IPAddressClaim, IPAddress and ExtensionConfig at `v1beta2`, typed from the schemas of the release
  (SPEC-0001, A4) but for what P14 leaves out, in place of the context models of today. The two kinds that have a
  page enter `customResources`; IPAddress has none, and stays in the Custom Resources tree of the host (SPEC-0001,
  A7).
- Two pages with their sidebar entries: "IP Addresses", the claims with the address of each (P1), and "Runtime
  Extensions", the ExtensionConfigs (P10).
- The details of the three kinds: the extension's own, the same content in the details of the host (SPEC-0004, S5),
  and the sections that a claim and an address share with their nodes in the tree (P7).
- The pool of a claim, read through its definition (P4).
- The doors (P13): from the details of a Cluster to its claims; from a claim to its Cluster, its Machine, its pool and
  its address; from the handler that plans the upgrades of a ClusterClass to its ExtensionConfig, and back.
- Three changes of SPEC-0003 that the questions of the user need and that no view may compute (P5, P6, P12).
- A fixture set of the IPAM kinds, and ExtensionConfigs as static objects, which no set holds (P15); an IPAM provider
  and a runtime extension on the real project of SPEC-0002 (P16).
- The documents that the views change, in the pull request that changes them: DESIGN.md ("Navigation", "Words",
  "What the details never show", "Links to the objects of providers", "Departures from the kit"), AGENTS.md,
  ARCHITECTURE.md, TESTING.md, TRY-IT.md, the README ("Supported APIs", "Permissions"), and the catalog of the pass
  of SPEC-0007.

Excluded, and where it goes:

- A page of the IPAM pools: a pool is a kind of a provider, with a schema that this extension does not know. It is
  a link to the details of the host (P4). A count of free addresses is in no contract.
- The IPAMProviders and RuntimeExtensionProviders of the operator, and the row of the inventory of `clusterctl`:
  SPEC-0016. The events of the three kinds: SPEC-0017.
- The calls to the hooks, their answers and their latency: they are in no object, and the metrics of the controllers
  are out of scope (ROADMAP.md, "Out of scope").
- The lifecycle hooks that hold a Cluster, which its details show already (SPEC-0004, "The details"; SPEC-0012,
  fact 13).
- The handlers and the settings of an external patch of a ClusterClass: never read (SPEC-0012, P1; ROADMAP.md,
  "Changes of scope", 2026-12-08), the names of the handlers included, as the maintainer decided on 2026-12-25.
- What "Safety" lists. Every action: M3 has none for these kinds.

## User stories and acceptance criteria

| #   | As an operator I want to                                                            | Accepted when                                                                                                                     | Rules      |
| --- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| U1  | see the claims that wait for an address, the oldest first, and why each waits       | A waiting claim shows Provisioning with its duration, and Status says why from its Cluster, its `Ready` or its pool               | P2, P3, P6 |
| U2  | know from which pool a claim takes its address, and whether that pool is in trouble | The Pool cell and the Pool section name the kind and the name; the pool opens in the host; its `Ready` shows when it was read     | P2, P4, P7 |
| U3  | know for which Machine and Cluster a claim is                                       | The Cluster and Machine cells are links; a claim with no owner or no Cluster says so                                              | P2, P5     |
| U4  | find who holds an address that I read in an alert or on a console                   | Typing the address in the search leaves its claim, or its entry in the notice of P9                                               | P3, P8, P9 |
| U5  | see the addresses that are the address of no claim                                  | A notice above the list counts them, lists them all, says why of each and opens it                                                | P9         |
| U6  | see the claims of one Cluster                                                       | The parameter `cluster` filters the list; the details of a Cluster open it                                                        | P1, P13    |
| U7  | see which runtime extensions exist and which are not discovered, and why            | The list shows the health from `Discovered` and the headline of its message; the details show the message and since when          | P10, P11   |
| U8  | see the hooks that an extension answers, with timeout and failure policy            | The Handlers section lists each handler of `status.handlers`, and says when the list is that of an earlier discovery              | P11        |
| U9  | know for which namespaces an extension is called                                    | "All namespaces", or the selector and the namespaces that match it among those that the host knows                                | P11        |
| U10 | know who calls an extension, and go from a class to its extension                   | "Used by" lists the classes whose upgrade plan names a handler, and says for whom every other hook is called; both ends are links | P11, P13   |
| U11 | trust that no credential of an extension reaches the screen                         | Of its settings the keys alone, of a URL the host and the port, of the bundle and of the manifest of `kubectl` only the presence  | P11, P14   |

## The project, as read

Only the facts that a rule rests on, each checked at `v1.14.4`. `ipam` is
`docs/book/src/developer/providers/contracts/ipam.md`, `claim-types` is `api/ipam/v1beta2/ipaddressclaim_types.go`,
`address-types` is `api/ipam/v1beta2/ipaddress_types.go`, `ext-types` is `api/runtime/v1beta2/extensionconfig_types.go`,
`ext-controller` is `core/reconcilers/extensionconfig/extensionconfig_controller.go`, `warmup` is `warmup.go` beside it,
`ext-webhook` is `core/webhooks/admission/extensionconfig.go`, `runtime-client` is `internal/runtime/client/client.go`,
`class-types` is `api/core/v1beta2/clusterclass_types.go`.

1. **A claim.** `spec.poolRef` is required: `name`, `kind` and `apiGroup`, no version and no namespace, so the pool is
   in the namespace of the claim (address-types:63-88; claim-types:51-53). `spec.clusterName` is optional
   (claim-types:45-49); the contract also takes the deprecated label `cluster.x-k8s.io/cluster-name` (ipam:38, 76).
   The spec is immutable (core/webhooks/admission/ipaddressclaim.go:55-61).
2. **Who writes the status of a claim.** The IPAM provider, no controller of Cluster API: it sets `status.addressRef`,
   the name of the IPAddress, and the contract asks nothing else of the claim (ipam:43-49; claim-types:67-69). The
   types define one condition, `Ready`, with the reasons `AllocationFailed`, `PoolNotReady` and `PoolExhausted` for
   `False` (claim-types:25-41); the contract asks a `Ready` of the pool, not of the claim (ipam:23-24). So a claim may
   have no condition, with or without its address: its provider writes none, or no provider reconciled it yet
   (fact 5), or its provider writes at `v1beta1`, whose conditions the API server keeps in
   `status.deprecated.v1beta1.conditions` alone (api/ipam/v1beta1/conversion.go:53-81), which this view does not read
   (SPEC-0001, A2). Nothing writes when the wait started: the creation is the one time that every claim has.
3. **Whom a claim is for.** The infrastructure provider creates it, should make the infrastructure machine, or an
   object between the two, its controller owner, and waits for `status.addressRef` (ipam:73-78). The contract is
   single-stack: a Machine with an IPv4 and an IPv6 address has two claims of two pools (ipam:11).
4. **An address.** `spec.claimRef.name`, `spec.poolRef`, `spec.address` (up to 39 characters) and `spec.prefix` (0
   to 128) are required, `spec.gateway` is optional (address-types:24-50). It has no status (address-types:99-109).
   The provider should name it as its claim, must make the claim its controller owner and the pool an owner, and
   should hold it with a finalizer (ipam:44-48). Its spec is immutable, and the webhook refuses an address whose
   pool differs from the pool of its claim, only when that claim exists
   (core/webhooks/admission/ipaddress.go:63-69, 131-153): an address may outlive or precede its claim.
5. **A claim that its provider skips.** The provider leaves a claim as it is while the Cluster that it names is not
   found, or is paused by its field or its annotation, for as long as that lasts (ipam:37-41, 53). The claim has no
   pause of its own (SPEC-0003, P19).
6. **The kind of a pool.** The contract asks no contract label of its definition (ipam:17-24), so one may carry none.
   A claim written at `v1beta1` with no `apiGroup` has an empty one at `v1beta2`, which names no kind
   (api/ipam/v1beta1/conversion.go:83-88).
7. **An ExtensionConfig** has no namespace (ext-types:219). With the gate `RuntimeSDK` off, its webhook refuses a
   create and an update, and the ones made before stay (ext-webhook:80-88). `spec.clientConfig` holds exactly one of
   `url` and `service` (ext-webhook:117-128). The webhook checks of a URL only that it parses and that its scheme is
   `https` (ext-webhook:131-145): it does not refuse the user and password that the type forbids in words
   (ext-types:62-64), nor a path of any text. A service has a namespace, a name, an optional `path` of any text that
   starts with a slash, and a port that defaults to 443 (ext-types:87-112; ext-webhook:61-65, 180-195).
   `spec.settings` is a map of free text to free text, sent to the extension in every call, the discovery included
   (ext-types:39-43; runtime-client:170-171). The webhook sets an absent `spec.namespaceSelector` to the empty one,
   which matches every namespace, and refuses one that does not parse (ext-webhook:57-60, 207-220); one that is still
   absent matches none (internal/runtime/registry/registry.go:237).
8. **The CA bundle.** `spec.clientConfig.caBundle` is a PEM bundle of certificates of an authority, public by its
   nature, up to 51200 characters of base64 (ext-types:79-83;
   core/config/crd/bases/runtime.cluster.x-k8s.io_extensionconfigs.yaml:409-414). With the annotation
   `runtime.cluster.x-k8s.io/inject-ca-from-secret`, `<namespace>/<name>`, a reconcile writes `Paused`, stops there
   when it is `True`, and otherwise copies the bundle from the key `ca.crt` of that Secret; when it cannot, it runs no
   discovery and leaves `Discovered` as it was (ext-types:309-312; ext-controller:191-198, 297-325, 357-361;
   util/paused/paused.go:45-91). After a first copy the bundle is set, so a later copy that fails leaves no trace in
   the object.
9. **The discovery.** At each reconcile the controller calls the discovery hook of the extension, with a timeout of
   10 seconds (runtime-client:66, 156-184). When it works, `status.handlers` is replaced by the answer and
   `Discovered` is `True` with the reason `Discovered`; when it fails, the handlers are left as they were and
   `Discovered` is `False` with the reason `NotDiscovered` and the message "Error in discovery: " and the error
   (ext-controller:268-292, 383-386; ext-types:290-300). The error comes from one of four places: the HTTP client,
   which writes the URL that it called, its user name, its path and its query included, a password alone replaced by
   `***` (go:net/http/client.go:622-638, 1047-1053); an answer that is not 200, with up to 512 characters of its body
   (runtime-client:670-708); a failure that the extension answers, with its text (runtime-client:871-877); the checks
   of the answer (runtime-client:187-194, 766-800).
10. **The start of the controllers.** With `RuntimeSDK` on, before it reconciles any ExtensionConfig, the core manager
    copies the CA of each, calls its discovery and writes its status, a paused one included; it tries again every 2
    seconds for 60 seconds, and when one still fails the manager ends, and with it the controllers of the Clusters and
    of the Machines (warmup:60-89, 91-128; ext-controller:146-150). With the gate `InPlaceUpdates` on, the manager of
    the kubeadm control plane ends the same way when one is not `Discovered` for its generation
    (controlplane/kubeadm/main.go:393-421; ext-controller:337-355).
11. **A handler** of `status.handlers` has a `name` that already is `<handler>.<name of the ExtensionConfig>`, a
    `requestHook` with `apiVersion` and `hook`, `timeoutSeconds` and `failurePolicy`, `Fail` or `Ignore`
    (ext-types:164-216; runtime-client:217-229). Both parts of the name are DNS labels, so it holds one dot
    (ext-webhook:93-98; runtime-client:783-785, 853-867). The discovery fills an absent timeout with 10 and an absent
    policy with `Fail`; a timeout that the extension answers as 0 stays unset, and means 10 (runtime-client:440-444,
    812-829).
12. **Whom the hooks are called for.** Four hooks run on the handler that a ClusterClass names, and a handler named for
    a namespace that its selector does not match is an error (runtime-client:431-438). The others run on every handler
    whose selector matches the namespace of the object (runtime-client:275-310). The names in a class are free text of
    up to 512 characters, with no pattern and no check (class-types:1340-1346, 1497-1514;
    core/webhooks/admission/patch_validation.go:122-139).

    | Hooks                                                                                                                                                                                                             | Called for                                                                                                                                                                                                                                                                                                                                        |
    | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
    | GenerateUpgradePlan                                                                                                                                                                                               | The class whose `spec.upgrade.external.generateUpgradePlanExtension` names the handler (exp/topology/desiredstate/upgrade_plan.go:476)                                                                                                                                                                                                            |
    | GeneratePatches, ValidateTopology, DiscoverVariables                                                                                                                                                              | The class whose external patch names it (core/reconcilers/topology/cluster/patches/external/external_patch_generator.go:62, external_validator.go:62; core/reconcilers/clusterclass/clusterclass_controller.go:304)                                                                                                                               |
    | BeforeClusterCreate, AfterControlPlaneInitialized, BeforeClusterUpgrade, BeforeControlPlaneUpgrade, AfterControlPlaneUpgrade, BeforeWorkersUpgrade, AfterWorkersUpgrade, AfterClusterUpgrade, BeforeClusterDelete | Every Cluster with a managed topology (exp/topology/desiredstate/lifecycle_hooks.go:76-348; core/reconcilers/topology/cluster/cluster_controller.go:452, 563, reconcile_state.go:203, 250)                                                                                                                                                        |
    | CanUpdateMachineSet; CanUpdateMachine; UpdateMachine                                                                                                                                                              | To update in place: a MachineSet of a MachineDeployment; a Machine of a kubeadm control plane; a Machine (core/reconcilers/machinedeployment/machinedeployment_canupdatemachineset.go:76; controlplane/kubeadm/reconcilers/kubeadmcontrolplane/inplace_canupdatemachine.go:66; core/reconcilers/machine/machine_controller_inplace_update.go:148) |

13. **The served versions.** The three kinds are served at `v1beta2`, the storage version; the extension asks for no
    other (SPEC-0001, R1.7, A3).

## Design

### Two pages

Both tasks are "find the ones in trouble, then read one": a list with its details serves them, in the grammar of
SPEC-0004 and SPEC-0008. A claim and its address are a request and its answer (facts 3 and 4), so one list holds
both. The runtime extensions belong to the management cluster and to no Cluster.

|                                       | "IP Addresses"                                                                 | "Runtime Extensions"                                    |
| ------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------- |
| Id of the page and of its list        | `ip-addresses`, `clusterApiIPAddressClaimsTable`                               | `runtime-extensions`, `clusterApiExtensionConfigsTable` |
| Order in the sidebar (SPEC-0008, P10) | 120, after 110 of SPEC-0014                                                    | 130                                                     |
| `details`                             | `<namespace>/<name>` of a claim, or `address/<namespace>/<name>` of an address | `<name>`                                                |
| `cluster`                             | As SPEC-0008, P2, by the Cluster of P5                                         | None: the kind has no Cluster                           |
| Namespace filter of the host          | Selects the rows                                                               | Does not narrow the list: the kind has no namespace     |

`details` with three parts is an address and with two a claim, so that a namespace named `address` crosses nothing.
The four cases of SPEC-0004, P20 are told from the API of the kind at `v1beta2`, in the words of `kind-list.tsx` with
the group of the kind (SPEC-0014, P1).

### What the views read

| Kind                                             | Version                     | Where                                                                             | For                                                                               |
| ------------------------------------------------ | --------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| IPAddressClaim, IPAddress                        | `v1beta2`                   | The namespaces of the filter (SPEC-0004, P19); one outside them, as SPEC-0008, P7 | The rows, the details, the notice of P9                                           |
| Cluster, Machine                                 | `v1beta2`                   | The same                                                                          | The Cluster of a claim, its pause (fact 5), and the Machine of P5                 |
| The pools that the claims name                   | That of the definition (P4) | The same                                                                          | The link of the pool, and its `Ready` (SPEC-0003, the role IPAM pool)             |
| CustomResourceDefinition                         | `apiextensions.k8s.io/v1`   | As SPEC-0004, P3, for the kinds of the pools too, on the page and in the tree     | The version of a pool and the provider of a claim (SPEC-0004, P3; SPEC-0003, P24) |
| ExtensionConfig                                  | `v1beta2`                   | The whole cluster                                                                 | The rows and the details of "Runtime Extensions"                                  |
| ClusterClass                                     | `v1beta2`                   | The namespaces of the filter                                                      | "Used by" (P11): the field of GenerateUpgradePlan of fact 12 and nothing else     |
| Namespace                                        | `v1`                        | The store of the host, which the host loads; no read added                        | The namespaces that a selector matches (P11)                                      |
| The Deployments of the providers, the operator's | As SPEC-0006, P20           | As SPEC-0006, P20                                                                 | `controllers` of the status model, held by both pages                             |

Every kind is read through the stores of the host, watched (SPEC-0004, P19). The panel of an ExtensionConfig in the
details of the host reads the two kinds of its page through stores of its own (SPEC-0004, P31). The tree reads no
pool, and the page of the Clusters no claim, as today (P7, P13).

The reads of the extension go by namespace today, and a kind that has none is never loaded for them
(`src/renderer/reads/page-reads.ts`, `src/common/views/read-state.ts`). They change so: such a kind is loaded over the
whole cluster and followed whatever the filter selects, is loaded once that load ended, and is Refused, never Partial,
when that load was refused; as the host does for its own lists
(freelens:packages/core/src/common/k8s-api/kube-object.store.ts:180-188, 299-302, 638-659).

### The page "IP Addresses"

**P1.** The page lists the IPAddressClaims, one row each, with the IPAddress of each joined in its row. The
IPAddresses have no page: their details open from the Address cell, from the details of a claim, from the tree and
from the notice of P9.

**P2.** The columns, in the grammar of SPEC-0004, P7, with the props of the list of SPEC-0008, "The list". A row with
nothing to sort by comes last. The default sort is the Activity column, whose key is one tuple: the claims that wait
(P6) before the others; among them the creation, the oldest first; among the others SPEC-0004, P28; then the Cluster;
then the name.

| Column    | Shows                                                                                                                             | Sorts by                            | When missing                                                                     |
| --------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------- |
| Name      | The name, a button that opens the details (SPEC-0004, P13)                                                                        | The name                            | Never missing                                                                    |
| Namespace | The namespace badge of the host                                                                                                   | The namespace                       | Never missing                                                                    |
| Cluster   | The Cluster of P5, a link to its details, or text with why when it was not read or is not there (SPEC-0004, P18)                  | The Cluster, then the name          | N/A, tooltip "This claim names no Cluster"                                       |
| Machine   | The Machine of P5, a link to its details on the page of the Machines; else the kind and the name of the controller owner, as text | The text shown                      | N/A, tooltip "No controller owner"                                               |
| Pool      | `<Kind> <name>` of `spec.poolRef`, the group in the tooltip; a link by P4                                                         | The kind, then the name             | Never missing (fact 1)                                                           |
| Address   | `<address>/<prefix>` of the IPAddress of P8, a button that opens its details                                                      | The address as a number, IPv4 first | N/A, tooltip "No address yet", or "IPAddress <name> not found" when one is named |
| Activity  | As SPEC-0008: Provisioning with its duration and its state (P6), Paused, Deleting                                                 | The tuple above                     | Idle                                                                             |
| Condition | The health of SPEC-0003, P13 in its tone, with stale and Controller not available as SPEC-0008                                    | SPEC-0004, P28                      | Never missing: Unknown is a health                                               |
| Status    | The first line that holds, below; the whole message in the tooltip                                                                | Its text                            | N/A, tooltip "No Ready condition on this claim" (fact 2)                         |
| Age       | The age component of the host                                                                                                     | The creation time                   | Never missing                                                                    |

The Status of a claim is the first of these that holds; 1, 3 and 4 only while it waits (P6):

1. The Clusters were read and the one that it names is not there: "Cluster <name> not found: the provider does not serve
   this claim" (fact 5).
2. It has a `Ready`: the headline of its message, or its reason when it has none.
3. The pools were read and its pool is not there: "Pool <name> not found".
4. Its pool has a `Ready` that is not `True`: "Pool <name> not ready: " and the headline of that message, or its reason.

A paused Cluster and a controller that is not available show in Activity and in Condition.

**P3.** The search matches the name, the namespace, the Cluster, the Machine or the owner shown, the kind and the name
of the pool, the address, the gateway, the name of the IPAddress, and the words of the three columns of state, beside
`getSearchFields()` of the host (SPEC-0004, P14). The words of state are the filter by state (SPEC-0008, P3).

**P4.** The pool of a claim is resolved as the other references to a kind of a provider, by its definition
(`resolveReference` of `src/common/views/references.ts`; SPEC-0004, P3, P18), with one rule for a pool alone: when
the definition carries no contract label (fact 6), the version is the storage version when it is served, else the
served version of the highest priority, the one that the host reads
(freelens:packages/kube-object/src/specifics/custom-resource-definition.ts:197-224, 263-267). The read of a definition
(`DefinitionData`) gains its versions for it. The pools are read as the infrastructure machines of the page of the
Machines are (SPEC-0008, P8): of each its name, its deletion timestamp and its conditions, and no field of its spec.
A pool that is there is a link to the details of the host (DESIGN.md, "Links to the objects of providers"); one that
is not there, whose definition could not be read, or whose group is empty is text with why. One whose kind has no
namespace is a link by its definition alone, and is not read ("Notes and deviations").

**P5.** Proposed as a change of SPEC-0003: the Cluster of a claim is `spec.clusterName`, else the label
`cluster.x-k8s.io/cluster-name`, in the namespace of the claim, for the views, as the tree reads it (SPEC-0005, P21),
and for the model, which reads the field alone today (`namesNoCluster` of `freshness.ts`), so that a claim by label of
a paused Cluster reads Paused. The Machine of a claim is the Machine of its namespace whose `spec.infrastructureRef`
names the kind, the group and the name of the controller owner of the claim; with no such Machine, the owner is shown
as it is, and nothing is guessed from a name (fact 3).

**P6.** Proposed as a change of SPEC-0003: a claim waits when it has no `status.addressRef.name` and no deletion
timestamp. It is then Provisioning, from its creation (SPEC-0003, P34), and that activity is Blocked while its `Ready`
is `False` with one of the three reasons of fact 2 (SPEC-0003, D4). Its threshold is 600 seconds, with the floor of
the 30 minutes of its Cluster when it names one (SPEC-0003, D2). The health keeps the rule of SPEC-0003, P13. Why:
"waits, since when" is an activity with a start, and the model has none for a claim today.

**P7.** The details of a claim and of an address, in the drawer of the host, as SPEC-0008, "The details": the sections
in this order, each left out when it has nothing to show, each in an error boundary of its own. The sections Pool and
Address are shared with the nodes of the two kinds in the tree, whose Status and Place stay those of a node
(SPEC-0008, P1); the tree, which reads no pool, shows the link of the pool by its definition alone, as SPEC-0009, P12
links a KubeadmConfigTemplate that it does not read, and no health.

| Section        | An IPAddressClaim                                                                                                                                                                                                    | An IPAddress                                                                                                                                                                                   |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The metadata   | That of the host, the controller owner as P5 shows it                                                                                                                                                                | That of the host, the claim a link to its details, the pool by P4                                                                                                                              |
| **Status**     | As SPEC-0008: the health with what it rests on; the activities, "Waiting for an address" with the duration for P6; the marks; `Ready` with its message nested; the line of P2 while it waits; the notes of the model | Left out but while it is deleting: an address has no health (SPEC-0003, P16)                                                                                                                   |
| **Place**      | The Cluster, a link; the Machine of P5, a link, or "No Machine names the owner of this claim"; the owner, a link to the details of the host when it is of a provider and its definition was read, else text          | The claim of `spec.claimRef.name`, a link, or "Claim <name> not found" (fact 4); through it, its Cluster and its Machine; the pool by P4, and, when that of the claim differs, both as written |
| **Pool**       | The kind, the name and the group; the link of P4; the health of the pool by the rule of its role (SPEC-0003, P15), the message of its `Ready` nested, or "Not read." with why (DESIGN.md, "Words")                   | None: in Place                                                                                                                                                                                 |
| **Address**    | The IPAddress of P8, a button to its details; the address with its prefix, with a copy control; the gateway. With none, "No address yet"                                                                             | The address with its prefix, with a copy control; the gateway, or N/A with "not set"; the family, IPv6 when the address holds a colon, else IPv4                                               |
| **Conditions** | With their weight, as every view shows them                                                                                                                                                                          | None: it has no status                                                                                                                                                                         |

**P8.** The IPAddress of a claim is the one that `status.addressRef.name` names, in its namespace; with no
`addressRef`, the one whose `spec.claimRef.name` is the claim and that the claim controls by an owner reference. One
function of `src/common/views/` says it for the rows, the details, the notice of P9 and the section Address in the
tree. The tree keeps its nodes where SPEC-0005, P7 puts them, each address under the claim that it names.

**P9.** A notice above the list holds every IPAddress read that is the address of no claim by P8, since no row shows
it: "<n> addresses with no claim", then for each the address, a button that opens its details, and why: "claim <name>
not found", "claim <name> has another address", "claim <name> names IPAddress <other>, not found" ("Notes and
deviations") or "claim <name> does not own it". It shows five, then "Show all <n>".
It follows the search, which the page reads from the parameter `search` of the host with `createPageParam`
(freelens:packages/core/src/renderer/components/input/search-input-url.tsx:41;
freelens:packages/core/src/extensions/renderer-api/navigation.ts:55), and, with `cluster`, holds those whose claim
names that Cluster. An address of a namespace whose claims are loading or were refused is in no notice.

### The page "Runtime Extensions"

**P10.** The columns; the default sort is the Condition column, the worst health first (SPEC-0004, P28), then the
name. The search matches the name, the endpoint as shown, the names and the hooks of the handlers, and the words of
the columns of state.

| Column     | Shows                                                                                                                                   | Sorts by                                 | When missing                                                                                                              |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Name       | The name, a button that opens the details                                                                                               | The name                                 | Never missing                                                                                                             |
| Endpoint   | "Service <namespace>/<name>:<port>" or "URL <host>:<port>" (P14), the port 443 when none is set                                         | The text shown, one with none last       | N/A, tooltip "Neither a service nor a URL is set"; "URL not readable" when it does not parse                              |
| Handlers   | The count of `status.handlers`; the hooks, one per line, in the tooltip                                                                 | The count                                | 0, tooltip "No handler discovered yet", or "It answers no hook" when `Discovered` is `True`                               |
| Namespaces | "All" for an empty selector; "<n> selected", the selector in the tooltip, or "Selected" when the host knows no labels of the namespaces | All first, then the count, then the rest | "Not set", tooltip "Matches no namespace" (fact 7); "Selector not valid" for one that Kubernetes refuses (SPEC-0013, P11) |
| Activity   | Paused and Deleting, as SPEC-0008                                                                                                       | SPEC-0004, P28                           | Idle                                                                                                                      |
| Condition  | The health from `Discovered` (SPEC-0003), with stale, Controller not available, and the mark of P12                                     | SPEC-0004, P28                           | Never missing                                                                                                             |
| Status     | The headline of the message of `Discovered` (P14), the whole message in the tooltip; when `True`, "Discovered"                          | Its text                                 | N/A, tooltip "Not written yet"                                                                                            |
| Age        | The age component of the host                                                                                                           | The creation time                        | Never missing                                                                                                             |

**P11.** The details of an ExtensionConfig, by the rules of P7 for a section:

1. **The metadata of the host**, with the annotations in a row of their own, as SPEC-0012, "The details of a
   ClusterClass", 1 (`annotationsOf` of `src/common/views/annotations.ts`; SPEC-0005, P20): the manifest that `kubectl
   apply` keeps in an annotation copies the settings, the URL and the bundle, and its presence alone shows.
2. **Status**: the health and what it rests on; the activities; the marks, that of P12 with its sentence; `Discovered`
   with its message nested (P14) and its last transition as "since"; the notes of the model. While `Discovered` is
   `False`: "When the controllers start again, they try the discovery for 60 seconds and then stop: no Cluster is
   reconciled until it works" (fact 10).
3. **Endpoint**: the service, its namespace and name as text and its port, or the URL, its host and its port; "Path:
   set" or "Path: none"; "CA bundle: set" or "not set", and, with the annotation of fact 8, "Injected from the Secret
   <namespace>/<name>", as text and no link.
4. **Handlers**: a table, one row for each of `status.handlers`, sorted by hook then name: Name, as written, with a
   copy control, since it is the text that a class takes (fact 11); Hook, with its `apiVersion` in the tooltip;
   Timeout, in seconds, "10 s (default)" when unset; Failure policy. With none, the words of P10. While `Discovered`
   is not `True` and there are rows, a line above says "From the last discovery that worked" (fact 9).
5. **Namespaces**: "All namespaces" for the empty selector; "Not set" and "Selector not valid" as P10; else the
   selector, in the form of SPEC-0013, P7, and the namespaces of the store of the host that match it, by the function
   of SPEC-0013, P11 with an empty selector as all, each the namespace badge, with their count, or "The host holds no
   labels of the namespaces: the view cannot tell which match".
6. **Settings**: the count and the keys, sorted, one per line; never a value.
7. **Used by**, by fact 12, one line for each hook of the handlers:
   - GenerateUpgradePlan: the ClusterClasses read whose field is the name of a handler, equal as text, each a link to
     its details (SPEC-0012). A class whose field ends in a dot and the name of this config, with no such handler, is
     there too, whatever the hooks, with the mark Not discovered, a word of fact and no health. With none: "No
     ClusterClass of the selected namespaces names a handler of this extension for its upgrade plan".
   - The three hooks of an external patch: "Called for the ClusterClasses whose patches name it, which this view does
     not read".
   - Every other: "Called for every Cluster with a managed topology of the namespaces above", or "Called for the
     MachineSets of the namespaces above, to update them in place", and the same words for the Machines.
   - A hook that this release does not have: no line.
8. **Conditions**, with their weight.

**P12.** Proposed as a change of SPEC-0003: an ExtensionConfig that is not paused, that carries the annotation of
fact 8 and whose `spec.clientConfig.caBundle` is unset or empty takes a mark of freshness, "CA not injected", with the
sentence "The controller runs no discovery until it can copy the CA from the Secret <namespace>/<name>". Its health is
unchanged. Why: SPEC-0003 says today that nothing marks a status that is not written, and this cause can be read from
the object. Two others cannot, and stay unmarked: a later copy that fails (fact 8), and the gate (SPEC-0001, A10).

### The doors

**P13.** From and to the views that exist; no link passes a parameter with an empty value (SPEC-0006, P2). Each button
says its word in `data-capi-opens`, as SPEC-0009, P10 forms it from the id of the page.

| From                                                                                                       | To                                                                                                                     | Word                                             |
| ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| The details of a Cluster, "IPAddressClaims" in the row "List" (SPEC-0009, P5), always there, with no count | "IP Addresses" with `cluster`. The view of a Cluster reads no claim, so it counts none                                 | `ip-addresses:<namespace>/<name>` of the Cluster |
| A claim or an address, on its page and in the panel of the host                                            | The details of its address or of its claim; its Cluster and its Machine as SPEC-0008                                   | `ip-address:<value of details>`, for the two     |
| "Upgrade plan from" of the details of a ClusterClass (SPEC-0012, "The details of a ClusterClass")          | The details of the ExtensionConfig, the part after the dot, when the text is two DNS labels joined by a dot; else text | `runtime-extension:<name>`                       |
| "Used by" of an ExtensionConfig                                                                            | The details of the class (SPEC-0012)                                                                                   | `cluster-class:<namespace>/<name>` (SPEC-0012)   |

The link from a class shows with no read of its target: the details that it opens say "ExtensionConfig <name> not
found" when there is none. The tree keeps its own details of a claim and of an address, whose links select their
nodes. The page of the Machines gains nothing: the addresses of a Machine are in its Node section, and the tree shows
its claims.

### The states that are not the happy one

As SPEC-0008, "The states that are not the happy one", with these words and cases of this spec:

| State              | "IP Addresses"                                                                                                                                                                              | "Runtime Extensions"                                                                 |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Loading            | The spinner of the layout; the Address, Machine and Pool cells show the spinner of the host until their kind answers                                                                        | The spinner of the layout                                                            |
| Empty              | "No IPAddressClaims in the selected namespaces"; with `cluster`, "No IPAddressClaims of <cluster> in <namespace>"                                                                           | "No ExtensionConfigs in this cluster", and no word about the gate                    |
| Definition missing | The four cases of SPEC-0004, P20, for `ipaddressclaims.ipam.cluster.x-k8s.io`                                                                                                               | The four cases, for `extensionconfigs.runtime.cluster.x-k8s.io`                      |
| Refused            | Said once with the permission, `get`, `list`, `watch` on `ipaddressclaims` of `ipam.cluster.x-k8s.io`                                                                                       | The same on `extensionconfigs` of `runtime.cluster.x-k8s.io`, over the whole cluster |
| Partial            | IPAddresses refused: Address shows N/A with "Not read." and the permission, and no notice of P9. Pools refused or their definition not read: text (P4). Machines refused: the owner as text | ClusterClasses refused: "Used by" says "Not read." with the permission               |

### Theme, keyboard, words

The marks and their tokens are those of DESIGN.md; no color of this spec. Keyboard and focus as SPEC-0008: the
names, the Address cell, the entries of the notice of P9 and its "Show all" are buttons, the copy controls have labels.
DESIGN.md, "Words" gains the words in quotes of P2, P7, P9, P10, P11 and P12, and "Not discovered".

### Safety

The views write nothing: no action, no menu item, no patch. They never read a Secret, the one of the CA included; a
Service; a KubeadmConfig; anything in a workload cluster; `v1beta1` or `v1alpha1`; and they never call the server of
an extension.

**P14.** One module, `src/common/parsers/extension-config.ts`, alone names `clientConfig` and `settings` of an
ExtensionConfig. No model types the two (as SPEC-0012, P1), and the module answers only these:

- the form of the endpoint, the namespace and the name of the service, the host of the URL or that it does not parse,
  the port, whether a path is set and whether a bundle is set;
- the keys of the settings.

Of the settings the keys and never a value, and of a URL no part but its host and its port: decided by the maintainer on
2026-12-25. By the decision of the same day for four specs, the message of `Discovered` is shown, cut in one place of
the code, the function `shownMessage` of `src/common/status/shown-message.ts` (SPEC-0014, P12), which the model calls
where it reads a condition: each address shows its scheme, its host and its port alone, the rest as written (fact 9).
The same cut is that of every condition that says that a call to an extension failed, of a ClusterClass, of a Cluster, of
a Machine or of any other object (SPEC-0014, P12, the sixth row).
Where an address ends, and when its scheme alone shows, was amended, as the maintainer decided on 2026-12-26; a part of
a user or of a password can still show, in the cases that SPEC-0014 lists (P12, "Notes and deviations").

So no view, tooltip, search field, test id, log or error of the extension holds a value of the settings, the path of a
service, the user name, the password, the path, the query or the fragment of a URL, or the bytes of a bundle, but for
those cases in the messages. The drawer of the host that holds the panel still shows the manifest of `kubectl` and the
message as written, which the extension cannot change (SPEC-0005, P20). The proof: `src/renderer/read-only.test.ts`
fails when another module reads or declares a member `clientConfig` or `settings`, by the patterns that it has for the
variables of a class; the fixtures plant a text of their own, a marker, in each place that these rules hide (P15), and
the unit tests and the sessions assert that no marker is in what the extension renders; the sessions record the requests
of the frame and assert no write, no Secret, no Service and no other version (SPEC-0004, "Tests", "Safety").

## Tests

### Unit

Every new test is seen failing once, for the rule that it holds (AGENTS.md).

| File                                                                                                     | Proves                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/common/status/providers.test.ts`                                                                    | P6: a claim with no address is Provisioning from its creation, Blocked for each of the three reasons, not Provisioning with an address nor while deleting; its tone before and after 600 seconds, with a Cluster of less than 30 minutes and with none; P13 of SPEC-0003 unchanged                                                                                                                                            |
| `src/common/status/freshness.test.ts`, `cluster-class.test.ts`                                           | P5: a claim by label of a paused Cluster reads Paused. P12: the mark with the annotation and no bundle; none with the bundle, without the annotation, or paused; the health unchanged in each                                                                                                                                                                                                                                 |
| `src/common/parsers/extension-config.test.ts`                                                            | P14: a service with and without port and path; a URL with and without port, with user name, password, path, query and fragment, one that does not parse; neither; the bundle; the keys; no marker in any answer. In `src/common/status/shown-message.test.ts` (SPEC-0014, P12), a message with no address, with one, with two, with one that does not parse                                                                   |
| `src/common/views/references.test.ts`, `src/renderer/reads/definitions.test.ts`                          | P4: the version from the contract label, the storage version, a served one when the storage version is not served; an empty group; a definition not read. The rule reaches no kind but a pool                                                                                                                                                                                                                                 |
| `src/common/views/label-selector.test.ts`, `read-state.test.ts`, `src/renderer/reads/page-reads.test.ts` | P11, 5: empty, labels, expressions, not valid. A kind with no namespace: loading, loaded, followed under any filter, refused                                                                                                                                                                                                                                                                                                  |
| `src/common/views/ip-address-cells.test.ts`                                                              | Every cell of P2 with its missing case; each line of Status, and their order; the sort, with two claims of the same second and with 10.0.0.9 before 10.0.0.10; P3; P5 from the field, the label, neither, an owner that no Machine names, a Machine of the same name and another kind, no owner; P8 named, controlled, only of the same name; P9 with 0, 5 and 6 addresses, each why, the search, `cluster`, loading, refused |
| `src/common/views/ip-address-details.test.ts`                                                            | P7 for each state of the fixtures; the pools that differ                                                                                                                                                                                                                                                                                                                                                                      |
| `src/common/views/extension-config-cells.test.ts`, `extension-config-details.test.ts`                    | P10, every cell; P11: the line of the start, the line of the last discovery with `Discovered` `True`, `False` and absent, the handlers and their order, the namespaces in their five cases; "Used by" for each row of fact 12, a handler not in the status, a field with no dot and with two; the markers absent                                                                                                              |
| `*-page-v1beta2.test.tsx`, `*-details.test.tsx`                                                          | The columns, the states, the two forms of `details`, the doors of P13, the row of the annotations, the stores asked and those never asked                                                                                                                                                                                                                                                                                     |
| `src/renderer/read-only.test.ts`                                                                         | P14                                                                                                                                                                                                                                                                                                                                                                                                                           |

The unit tests alone prove the order by creation: on a cluster every object of a set is created by the run (TESTING.md).

### The fixtures

**P15.** A fixture set `ip-addresses`, written by hand as `no-status` is (SPEC-0002), of one Cluster, in a namespace
of its own. The cluster of the definitions installs two kinds of pool of the group of the test environment, one
definition with a contract label and one without (P4).

| Object                      | State                                                                                                           |
| --------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Claim `fulfilled`           | `Ready` `True`, `addressRef`, an IPv4 address with a gateway; its owner the infrastructure machine of a Machine |
| Claim `fulfilled-v6`        | The same Machine, an IPv6 address with no gateway, the second pool                                              |
| Claim `no-condition`        | `addressRef` and no condition                                                                                   |
| Claim `waiting`             | No status                                                                                                       |
| Claim `exhausted`           | `Ready` `False` `PoolExhausted` with a message                                                                  |
| Claim `pool-not-ready`      | No condition; its pool with `Ready` `False` and a message                                                       |
| Claim `deprecated-ready`    | No `addressRef`; a `Ready` in `status.deprecated.v1beta1.conditions` alone                                      |
| Claim `cluster-gone`        | `spec.clusterName` of a Cluster that is not there                                                               |
| Claim `by-label`            | No `spec.clusterName`, the label of the Cluster                                                                 |
| Claim `no-cluster`          | Neither, and no owner                                                                                           |
| Claim `deleting`            | A deletion timestamp, held by the finalizer of the fixtures                                                     |
| Claims `no-pool`, `no-kind` | A pool that is not there; a pool of a kind that has no definition                                               |
| Address `orphan`            | `claimRef` to a claim that is not there                                                                         |
| Address `other`             | `claimRef` to `fulfilled`, which has another address                                                            |
| Pools                       | One `Ready` `True`, one `Ready` `False`, one with no condition                                                  |

The cluster of the definitions runs no webhook and no gate (SPEC-0002), so it takes ExtensionConfigs as static objects,
from a file of its own, `extension-configs`, applied and removed with the fixtures:

| ExtensionConfig  | State                                                                                                                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `discovered`     | A service with a marker as its path; the handlers `plan.discovered`, `create.discovered` and `patch.discovered`, of the hooks of the first three rows of fact 12, with 10 and `Fail`, and `update.discovered`, of UpdateMachine, with no timeout |
| `not-discovered` | A URL with a marker as its user name, its password, its path and its query; `Discovered` `False` with the message that fact 9 gives for that URL; two handlers kept; the annotation of `kubectl apply` with the manifest, its markers included   |
| `never`          | No status, the empty selector                                                                                                                                                                                                                    |
| `paused`         | Paused, with the annotation of the CA and no bundle: no mark                                                                                                                                                                                     |
| `ca-pending`     | The annotation of the CA, no bundle, `Paused` `False`, no `Discovered`                                                                                                                                                                           |
| `selected`       | A selector that matches two namespaces of the fixtures, `Discovered` `True`                                                                                                                                                                      |
| `with-settings`  | Two settings with markers as their values, a bundle with a marker                                                                                                                                                                                |

The same file holds two ClusterClasses of its own, in the namespace of `ip-addresses`: the upgrade plan of one names
`plan.discovered`, that of the other `gone.discovered`.

### In Freelens, and with the real project

- On the definitions and the fixtures, one session for the two pages, in the full scope alone, in a step of its own
  after an apply of the fixtures, since a claim that waits changes its tone with time (TESTING.md, "The scopes of the
  integration tests"): the rows of P15 with their cells; the details of `fulfilled`, `waiting`, `exhausted`,
  `pool-not-ready`, `cluster-gone` and `other`; the pool opened in the host; the filter `cluster` from the details of
  the Cluster and back; the notice of P9 and an address found by the search in it; the shared sections of a claim
  equal in the tree; the rows and the details of the seven ExtensionConfigs, on the page and in the panel of the host;
  the door from the class and back; the proof of P14 in every place walked, the metadata of the host in its own drawer
  left out.
- With a restricted identity (SPEC-0004, P23): the Refused and Partial states of both pages.
- With the real project (SPEC-0002): until the sixth pull request the demo runs no IPAM provider and its gate is off,
  so the session asserts the Empty state of both pages there, and nothing else; the sixth adds what P16 says.
- The pass of SPEC-0007 gains both pages and the details of `exhausted` and of `not-discovered`, in a dark and in a
  light theme.

### With a real IPAM provider and a real runtime extension

**P16.** Decided by the maintainer on 2026-12-25: the real project of SPEC-0002 gains an IPAM provider and a runtime
extension in M2, with one more pull request at the end of this spec, since only their controllers write the states as a
user will see them. The rest of this rule was written that day to apply the decision, after the reviews of this spec:
the sixth pull request reads it again against the sources before its code.

- **The runtime extension** is the test extension of Cluster API, `test/extension`. Its 16 handlers answer every hook of
  fact 12 (test/extension/main.go:288-460), and each release publishes its manifest,
  `runtime-extension-components-development.yaml`, beside that of the development provider (Makefile:1126-1130), so it
  moves with the pin of Cluster API: at `v1.15.1` its hooks and its manifests are the same. It brings no
  ExtensionConfig.
- **The IPAM provider** is chosen by that pull request, with its release. The candidate is `in-cluster`, one of the
  three that clusterctl knows (cmd/clusterctl/client/config/providers_client.go:109-111, 459-475) and the example of its
  option `--ipam` (cmd/clusterctl/cmd/init.go:106-107); the end-to-end tests of Cluster API run none
  (test/e2e/config/docker.yaml). Its latest release on 2026-12-25, `v1.1.1`, serves the contract `v1beta2`. It writes no
  condition on a claim nor on a pool, whose status holds counts alone: with it, the three reasons of fact 2, the `Ready`
  of a pool and the lines 2 and 4 of the Status of P2 stay proved on the fixtures alone.

The session with the real project, in a namespace of its own that holds no Cluster, every write by the scripts and none
by the frame:

1. Both pages are Empty before any object is made: installing the two makes no claim and no ExtensionConfig.
2. A pool of one address and a claim of it: the row and the details show the address that kubectl reads, and the pool
   opens in the host. A second claim of the same pool waits, Provisioning; once the first is deleted, it gets the
   address and its row follows, with no reload.
3. An ExtensionConfig of the test extension, with the annotation of fact 8, one setting, and a selector that matches the
   namespace of the session alone, so that no hook runs for the Clusters of the demo (fact 12): it is discovered; its
   handlers, their hooks, timeouts and failure policies are those that kubectl reads; the namespace is the one that
   matches; of the setting the key shows and the value never.
4. A second ExtensionConfig, whose service is not there: its discovery fails, and the message that the controller writes
   shows with its address cut by SPEC-0014, P12.
5. At the end, also when a step failed, the two ExtensionConfigs are deleted first, since one that still fails would end
   the core manager at its next start (fact 10), then the claims, the pool and the namespace, and both pages are Empty
   again.

To decide in that pull request, and to write in the notes of this spec: the IPAM provider and its release; and whether
the captures of the fixtures keep the gate `RuntimeSDK` off. With it on, the controller of the topologies writes on a
Cluster with a managed topology the annotations `runtime.cluster.x-k8s.io/pending-hooks`, while a hook is still to be
called, and `runtime.cluster.x-k8s.io/ok-to-delete`, at its deletion
(core/reconcilers/topology/cluster/reconcile_state.go:75, 178-192; cluster_controller.go:560-603), which no fixture set
holds today.

### Manual verification

At the review of M2, in the app, on the cluster of the definitions: the questions of the Goal, each from the sidebar.
Later, the recorded result: date, role, outcome.

## Pull requests

Six, each merged alone, in this order, after the move to `v1.15.x` ("Dependencies"). Then 1 to 3 wait for nothing else,
and 4 for the first of SPEC-0013, which brings the form of a selector:

1. The changes of SPEC-0003, P5, P6 and P12, with the word of P12 in the cells of the views, whose causes are an
   exhaustive list (`causeOf` of `cluster-cells.ts`); the module of P14 and its check; the set `ip-addresses` with the
   definitions of its pools and what the sessions that select every state expect of it; TESTING.md. The tree shows
   the new activity of a waiting claim, and its session follows.
2. The models of IPAddressClaim and IPAddress, P4, the page "IP Addresses" with its list and its notice (P1 to P5, P8,
   P9), its reads, its states, its sidebar entry; the Address cell and the entries of the notice are text until 3.
3. The details of a claim and of an address (P7), on the page, in the host and in the tree, and their doors.
4. The reads of a kind with no namespace; the model of ExtensionConfig, the page "Runtime Extensions" with its list and
   its details, the panel in the host, the row of SPEC-0014, P12, the file `extension-configs`, with what those
   sessions expect of its two ClusterClasses, and the doors with the classes, whose details are on `main` by then: the
   move comes after the last pull request of SPEC-0012.
5. The sessions in Freelens, the pass of SPEC-0007, TRY-IT.md.
6. The IPAM provider and the runtime extension on the real project (P16): the pins, the scripts, the session,
   TESTING.md with the time that they add, the notes of this spec, and the roadmap row Done.

Each updates the documents of "Scope" that it changes.

## Changes to the approved specs

- **SPEC-0001**: R2.37, the warm-up writes the status of every ExtensionConfig, paused ones included, and ends the
  manager after 60 seconds of failures (fact 10); A2, with SPEC-0004, P3: the version of a pool with no contract label
  (P4).
- **SPEC-0002**: the definitions of the test pools and the file `extension-configs` (P15). With the sixth pull request
  (P16): `pnpm e2e:cluster:up` installs the two providers after the others, with clusterctl from the local repository of
  checked files, as SPEC-0028, P3 installs that of Kamaji, and turns on the gate `RuntimeSDK` of the core manager, with
  `EXP_RUNTIME_SDK` among the variables that the scripts give clusterctl (core/config/manager/manager.yaml:26), while
  `InPlaceUpdates` stays off; the pins gain the release of the IPAM provider with its files, and the manifest of the
  test extension among the files of Cluster API, each with its SHA-256; the check of the inventory asks each provider at
  its own release; the note that the real project runs without the gate gives way. The time that this adds is not
  measured: that pull request measures `up` and the session in CI, and writes both in TESTING.md, "The workflows",
  beside those of today, raising the limits of the job when they ask it.
- **SPEC-0003**: P5, the label of a claim, in P19 and in the note on a claim that names no Cluster; P6, in "The rule of
  each kind", P34 and D2; P12, in "Freshness". The sentence "Nothing marks that" under the table of ClusterClass and
  ExtensionConfig gives way to P12 and to the two causes that stay unmarked, and loses the warm-up (fact 10).
  "Captures still missing": the ExtensionConfigs are given as static objects. P27, by SPEC-0014, P12.
- **SPEC-0004**, "The details": the door of P13, with no read. P18: three links more show with no read of their
  target, the pool whose kind has no namespace on the page "IP Addresses" (P4), the pool in the tree (P7) and the
  ExtensionConfig of a class (P13); the details that they open say when it is not there.
- **SPEC-0005**: P20 and DESIGN.md, "What the details never show", gain the ExtensionConfig; P6, P8, P9, P17 and
  DESIGN.md, "Departures from the kit": the definition of a pool is read, the pool is a link by P4 and no longer text,
  still no node; the shared sections of P7.
- **SPEC-0006** and **SPEC-0016**, on the real project, with the sixth pull request: two providers more, of the types
  IPAMProvider and RuntimeExtensionProvider, which serve no Cluster of the demo.
- **SPEC-0007**, P10 and **SPEC-0009**, P10: the three words of P13, `ip-addresses`, `ip-address` and
  `runtime-extension`.
- **SPEC-0008**, P10: two more children of the root entry.
- **SPEC-0012**, "The details of a ClusterClass": the handler of the upgrade plan is a link (P13). Its P1 does not
  change.
- **ROADMAP.md**: the row of SPEC-0015 to Approved, then as the pull requests land. No change of scope.

## Notes and deviations

Decided by the maintainer on 2026-12-25, on the five questions that the draft of this spec asked:

- **The handlers of an external patch** are not read (P11, 7; SPEC-0012, P1), so "Used by" cannot say which classes name
  a handler that patches, validates or discovers variables. Not taken: their three names read too, each shown only when
  it is two DNS labels joined by a dot.
- **The settings** show their keys, as SPEC-0012, P1 shows the names of the variables, and never a value (P14). Not
  taken: the count alone.
- **A URL** shows its host and its port, and of its path only whether one is set (P11, P14): the host is what an
  operator checks first when a discovery fails. Not taken: "URL: set".
- **The message of `Discovered`** is shown, cut in one place of the code by the answer that serves four specs
  (SPEC-0014, P12): its addresses keep the scheme, the host and the port, and the rest shows, since it says why the
  discovery fails. Not taken: the reason and the time alone, with the message left to the host.
- **A real IPAM provider and a real runtime extension** join the real project in M2, with one more pull request at the
  end of this spec (P16). Not taken: with SPEC-0027, before the release.

Found on 2026-12-25, while writing P16, and not decided: a pool can have no namespace. The contract says nothing of its
scope (ipam:17-24), fact 1 infers the namespace of the claim, and the candidate of P16 has two kinds of pool with none,
which a claim of any namespace can name. As P2, line 3 and P7 are written, such a pool would read as not found. It is to
be settled in P4 when this spec is read again at the move to `v1.15.x`, before the second pull request, which reads the
pools. Settled with that pull request, below.

Decided while drafting, under the delegation for M2:

- One page for the claims and the addresses (P1): the exit of M2, "every kind has a view", is met for IPAddress by its
  details and by the notice of P9.
- The list of the ExtensionConfigs has no filter by Cluster, which the exit of M2 asks of every list: the kind belongs
  to no Cluster.
- The default sort of "IP Addresses" is the Activity column, not the Cluster column of SPEC-0008: the first question of
  this page is who waits.
- The door in the details of a Cluster has no count, as that of the MachineDrainRules (SPEC-0013, P12): a count would
  make each view of a Cluster read one kind more for one number.
- The mark Not discovered (P11, 7) is a mark of fact of the view: it follows what the maintainer decides at point 1 of
  the review of M2. The groups of the sidebar stay point 7.
  Answered on 2026-12-28, after the approval of the milestone, under the delegation: the mark stays, of a fact, and
  weighs on no health, as those of SPEC-0008 ("Notes and deviations", the tone of the mark Gone). The root holds groups
  since that day (SPEC-0008, P10).
- The service of an extension is text, not a link to the details of the host: a link would need a read of Services.
- Not verified while drafting: the labels of the namespaces in the store of the host under an identity that may not
  list namespaces (P11, 5 names the case).

Decided while implementing the first pull request, the model and the fixtures of the IP addresses, under the delegation
for M2:

- **A claim with no status** is Provisioning and nothing more: it has not the activity Unknown too, which SPEC-0003, P1
  gives a kind that writes conditions and has none yet. The one source of the activity of a claim is its
  `status.addressRef`, whose absence is the answer. A status, an address or a condition that cannot be read still makes
  it Unknown.
- **A field and a label that differ**: `spec.clusterName` wins for the model (P5), while the tree reads both (SPEC-0005,
  P7), so a claim whose label names another Cluster stays in the trees of the two. The tree gives the model its own
  Cluster, so the model takes the one that it is given only when the claim names it: in the tree of the Cluster of the
  label, the claim takes neither the pause, nor the floor, nor the first provisioning of that Cluster, and its details
  say that its Cluster was not read. A field that is not text cannot be compared, and takes the Cluster that is given.
- **The definitions of the two pools** carry no label `cluster.x-k8s.io/provider`, so the provider of a claim is not
  known on the fixtures, as before with `no-status`. The second pull request, which reads the definitions of the pools,
  decides whether it wants one: it wants none (below). PrefixPool, the one with no contract label, serves `v1beta1`
  beside `v1alpha1`, its storage version, so that the storage version is not that of the highest priority, which is
  what P4 decides between.
- **A `Ready` `False` with the reason `InternalError`** does not make the wait of a claim Unknown: P6 names three
  reasons that block it, and every other reason leaves it Progressing. SPEC-0003, P1, says so.
- **What the cluster of the definitions gets** is one list, `definitionsToApply` of `e2e/scripts/manifests.mts`, which a
  unit case reads, the two pools included. The sessions of this pull request are the first that apply the two
  definitions, and the set, to a cluster.
- **The marks that the session of the tree expects** name every object of this set, and the claim of every set, held by
  a unit case. Those of the other sets name the objects that the table of SPEC-0003 has, as before.
- **The sentence of the mark CA not injected** is the detail of its cause, as P12 writes it. The views that exist join a
  cause and its detail with a comma, and none of them shows an ExtensionConfig: the fourth pull request, which brings
  the first, decides how the two are joined.
- **An annotation of the CA that is empty or has another form** than `<namespace>/<name>` takes the mark too, with its
  text as written: the controller goes by the presence of the annotation, and stops at the same step
  (core/reconcilers/extensionconfig/extensionconfig_controller.go:302-312 at `v1.15.1`, 300-310 at `v1.14.4`).
- **The host of a URL** (P14) is answered only for a text that writes one, a scheme, `//` and an authority with no space
  and no backslash, before the parser of the runtime reads it: that parser takes more than the one of the release, and
  would answer as the host a segment of the path of `https:///a/b`, or a part of the user name before a backslash. Any
  other text is a URL that does not parse. When both a service and a URL are set, which the webhook refuses, the service
  is the endpoint, as the client of the release reads them.
- **The set `ip-addresses`** has one Cluster with a control plane of one Machine and no worker. Only the two claims with
  an address of that Machine have an owner, its DevMachine: a cluster deletes an object whose owner is not there, so no
  object of the set names a missing one. The tone that its claims take past the 600 seconds is proved by the unit tests
  on the times of the files, since on a cluster every object is created by the run, and within the 30 minutes of its
  Cluster no claim that names it has outlasted its threshold (SPEC-0003, D2). Its Machine has the two fields that
  `v1.15.1` adds to a Machine with a Node (SPEC-0008, "Notes and deviations"), which `without-topology`, captured at
  `v1.14.4`, has not: `test/fixture-coherence.ts` asks the first of them, `status.version`, of the Machines of every set
  of `v1.15`, and of no other.
- **The times of `fulfilled` and `fulfilled-v6`** are those of the DevMachine that owns them, not of the claims that
  wait: an infrastructure provider makes the claims for its machine and waits for their addresses before it goes on
  (fact 3). `test/fixture-coherence.ts` gains one rule for the claims: the address in the status of a claim is in the
  set and names that claim, and an address whose claim is in the set has the pool of that claim.
- **Two tones on a claim that waits**: progress, and the warning past the threshold, are the tone of the mark of its
  Provisioning. The mark of its health keeps the tone of its health, Unknown, or error on `exhausted` (SPEC-0003, D2).
- **An address that cannot be read** is noted by the activity of the claim, which reads it with a `Ready` too, and no
  longer by its health, which reads it only with none (SPEC-0003, P13). The health is the same.
- **Where SPEC-0003 changes**: the row of the IPAddressClaim in its table "The rule of each kind" is as it was, since
  the health is, and P13, under it, says that the wait is an activity. The three reasons that block it are in P18, which
  lists what D4 counts.
- **R2.37 of SPEC-0001** is amended with this pull request, which corrects the same words in SPEC-0003.
- **The walk of the pass** opens 158 entries on the cluster of the definitions with the details and the tree of this
  set, in twelve places that share 1100 seconds (SPEC-0012, "Notes and deviations"): each place still ends at one and a
  half times or more what the entries up to it take, as the unit case asks. The Machine of the set is one of the 87, in
  35 sets, that the session of the Machines expects.
- No view shows an ExtensionConfig yet, so P12 and P14 are proved by the unit tests alone until the fourth pull request.

Decided while implementing the second pull request, the page of the IP addresses, under the delegation for M2:

- **A pool of a kind with no namespace** (P4), the point found on 2026-12-25: its definition says so, in `spec.scope`.
  Such a pool is a link by its definition alone, to the object with no namespace, and its tooltip says that the view
  does not read it. It is never "not found", and Status says nothing of its `Ready`. The page reads the pools of the
  kinds with a namespace alone; to read the others takes the reads of a kind with no namespace, which the fourth pull
  request brings.
- **The version of a pool** (P4): a contract label decides when it is there, and one that names no version that the
  extension knows leaves the pool as text, as for every other reference. The storage version, then the served one of
  the highest priority, are for a definition with no contract label: neither of the two that the extension reads, those
  of `v1beta2` and of `v1beta1`, or an empty one. The label of an older contract alone counts as none. With no version
  served, the pool is text and is not read.
- **A pool of a kind of Cluster API**, which `spec.poolRef` can name, since its schema checks the form of a kind and
  not which one it is, is text with why, and the page opens no store for it: without this, a claim that names a
  KubeadmConfig would make the page list them ("Safety").
- **The words of a pool that is text** are its own where those of the other references speak of a contract label, which
  a pool may lack, or of the namespace of the Cluster, which a claim may not name. The other reasons keep the words that
  every reference has.
- **The provider of a claim**, for Controller not available, is the label `cluster.x-k8s.io/provider` of the definition
  of its pool; while the definition loads the marks of the row wait. With no such label no mark shows, and the Status
  section of the details says why, "The definition of its pool names no provider, so whether the controller of that
  provider is available is not known.": the note of the model alone would say that the definition was not read. This
  closes the point that the first pull request left: the definitions of the fixtures keep no such label, and a unit
  case proves the rule on a definition of its own.
- **A claim that names no Cluster** has its marks at once, with no failure noted: the model is told that no Cluster was
  read. The page reads no MachineHealthCheck, since no rule of the model of a claim reads one.
- **Whether a claim waits** is the activity Provisioning of the status model (P6), which the cells read and never work
  out again.
- **The IPAddresses that could not be read**: Address says "Not read." with the permission also for a claim with no
  `addressRef`. "No address yet" would say what the page did not check, since a claim can control an address that it
  does not name (P8). For a namespace that the filter does not select, and for a cluster that does not serve the kind,
  the Address and the Machine say that instead of the permission.
- **Several addresses that one claim controls**, with no `addressRef`: the first by name is that of the claim, and the
  others are in the notice, with "claim <name> has another address".
- **A claim whose `addressRef` names an IPAddress that is not there**, while another IPAddress names that claim: P9 had
  no reason for it. The notice says "claim <name> names IPAddress <other>, not found", as the row of the claim says of
  the same address, and never that the claim has another one: this is where an operator looks for a lost address.
- **The notice of P9** takes the addresses of the namespaces whose claims and whose addresses are both read. Under
  `cluster` it keeps those whose claim is there and is of that Cluster, so an address whose claim is not there leaves
  it: nothing says whose it was. Its search is the rule of the host over the address, with and without its prefix, the
  gateway, the name, the kind and the name of the pool, the name of the claim and the namespace. One address reads "1
  address with no claim".
- **How that notice shows**: in the tone of information, since an address with no claim is a fact and no read that
  failed. Its title alone is announced. "Show all <n>" keeps its words, says whether it is open, and closes the entries
  again; another filter or another search starts from the first five. The notices over the list take half of the page at
  most, and scroll.
- **The tooltip of the Machine, the Pool and the Address** begins with the text of the cell, which the column may cut,
  when the cell has more to say; the group of a pool comes after it. N/A is not repeated there.
- **While an input of the model loads**, the Activity, the Condition and the Status show the spinner of the host, and
  the search does not match the words of the first two.
- **`details` with three parts** is a value that names no object until the third pull request, which gives an address
  its details. Until then the details of a claim are those of the kinds whose sections are not there yet: the metadata
  of the host, the owners as text, the Status section and the events (SPEC-0017).
- **The filter by Cluster** comes with this pull request, with its chip (P1, U6); the way to it from the details of a
  Cluster is of the third (P13).
- **What sorts last**: in ascending order, a claim with no Cluster, no Machine and no owner, no address or no Status
  comes last in that column, and, in the default sort, a row whose marks still wait for a read. An address that cannot
  be read as one sorts by its text, after those that can and before the missing ones.
- **The two models** left the module of the models of the context for modules of their own, as those of every kind with
  a page, though IPAddress has none: both have the whole types of the release (SPEC-0001, A4), and the tree takes them
  from there.
- **The widths of the list**: ten columns, by the method of the list of the Machines (SPEC-0008, "Notes and deviations",
  the widths of the list) from the widths of the list of the control planes (SPEC-0011, "Notes and deviations"), then
  measured in Freelens 2.2.0, in windows 1024 and 1280 px wide: nothing scrolled sideways, but at 1280 px
  "Provisioning", the state of a claim that waits, was cut. The Activity took the room of that word from the Cluster and
  from the Machine, and the sum is the same. The numbers are in one place,
  `src/renderer/pages/ip-addresses-page.module.scss`.
- **No session opened the page until the fifth pull request**, below: until then the page and its entry of the sidebar
  were among the views that the pass lists as pending. The sessions that count the children of the root entry, and that read the
  Custom Resources tree of the host, which loses `ipaddressclaims` and keeps `ipaddresses`, expect them, and were not
  run on a cluster as this entry was written.
- **What SPEC-0005 says of a pool** does not change with this pull request: in the tree it is text, and no node, until
  the third, which shares the sections of P7.

Decided while implementing the third pull request, the details of a claim and of an address, under the delegation for
M2:

- **One drawer for the two kinds.** The kind is in its title and in the value of `details`, whose number of parts
  decides: `address/<name>` is the claim `<name>` of a namespace named `address`, and only three parts, the first of
  them `address`, are an address. A value of any other form names neither, and the details say so with the value as
  written, under the title "IPAddressClaim", the kind of the rows.
- **The pool in the tree, for an address too** (P7). The section Pool is on the node of an IPAddress as well as on that
  of a claim, since the Place of a node has no row for a pool; on the page the pool of an address stays in its Place, as
  the table of P7 has it. In the tree the pool is a link by its definition alone, whatever the scope of its kind, and
  the tooltip says what the link rests on. One that the definition gives no link for is text, with why.
- **The owner of a claim** (P7) is a link by the definition of its kind, as the pool in the tree is, and its object is
  not read. The definition of the kind of each controller owner is asked for that, with no store, and the tooltip says
  that the view does not read the owner. An owner of a kind of Cluster API is text, with why, since the link of P7 is
  for a kind of a provider. The Machine that names the owner is shown beside it, and never in its place; when none does,
  the row of the Machine says why and that of the owner names it.
- **The group of a pool** (P7) stands on a line under its name in the details and in the tree, and its tooltip does not
  repeat it; the cell of the list keeps it in the tooltip (P4).
- **What was refused** reads "Not read." in the row of its value, with the answer of the cluster and the permission on
  lines of their own, where a cell of the list has them in its tooltip.
- **An address that is there while its claim holds another one** says in its Place that it is the address of no claim,
  in the words of the notice of P9. When the claim itself is not there, the row of the claim says it alone, "Claim
  <name> not found", and nothing repeats it.
- **"Claim <name> not found"** is said only when the claims of the namespace were read, as every "not found" of the
  page. Otherwise the row says "Not read." with the permission, or that the namespace is not selected.
- **The pools that the addresses name** are read by the page beside those that the claims name, with their definitions,
  whichever details are open: the stores of the page do not depend on the drawer.
- **The door of a Cluster** (P13) is there on every Cluster and has no count, also on a cluster that does not serve the
  claims, where the page says why it is empty: the view of a Cluster reads no claim, and P13 asks the door to be always
  there. So the section Workers, which holds the door, is there for a Cluster with no worker too, on the page and in the
  panel; the root of the tree, whose details have no door, leaves it out when it has nothing else.
- **The reads that the page publishes**, for the panels of the two kinds, are never those of the panel of a Cluster,
  as those of the pages of the other kinds are not: they hold no infrastructure cluster.
- **The provider of a claim in the tree.** The tree now reads the definition of the pool ("What the views read"), so it
  gives the status model the provider that this definition names, as the page does, and Controller not available shows
  on the node of a claim too. The note of the model that the provider was not given would be false there; a definition
  that names no provider has the words that the page has. The marks of a claim wait for that definition, as on the page;
  its row, and the first rows of the tree, do not.
- **The words of the Status section** (P7): "Waiting for an address" stands on the activity Provisioning, whose own word
  stays beside it, with the duration, and the line of P2 is nested under it: that of the Cluster or of the pool, and
  never that of the `Ready` of the claim, which the section shows below with its whole message. Both are on the page and
  in the panel; the Status of the node in the tree stays that of a node, as P7 says. A claim that controls an address
  that its status does not name yet keeps those words beside the address of the section Address: what it waits for is
  that name, which its provider writes last.
- **What SPEC-0005 says of a pool** changes with this pull request in more rules than "Changes to the approved specs"
  names: P5, whose owner that the tree does not hold stays text, and P12, whose nodes that cannot be read never include
  a pool, are in its notes too.
- **A refresh of the IPAddresses that failed** is said in the row Freshness of the Status section for every other kind.
  An address has that section only while it is deleting, so its details say it in a line before the sections otherwise.
- **The pool of an address** has its health and its `Ready` in Place, in the rows "Pool health" and "Pool Ready", since
  P7 gives an address no section Pool of its own on the page. The rows of its Cluster and of its Machine are there only
  when its claim was found. The row "Pool of the claim" names the other pool with its link and its group, or why it is
  text, and shows no health and no `Ready` of it.
- **The names in a message** of a claim or of a pool are text: the project words no subject in them that a view could
  link.
- **The shell of the minimal details**, `KindDetailsDrawer` of `src/renderer/details/kind-details-drawer.tsx`, has no
  user in this spec any more. It stays for the ClusterResourceSets, until the third pull request of SPEC-0014, which can
  remove the shell and not its module whole: `NO_LINKS` and `RowStatusView`, which the module exports too, are used by the
  details of other kinds, these among them.
- **What the health of a claim with no `Ready` rests on** is `status.addressRef` (SPEC-0003, P13), and not the address of
  P8. So "No address yet" is there only when the claim has no address by P8; one that controls an address that it does
  not name, or whose IPAddresses were not read, says "The claim names no IPAddress", and the section Address says the
  rest.
- **A Cluster that is not there** is not one that was not read: the note of the model that the Cluster was not given is
  left out of the details of such a claim, whose Place says that its Cluster is not in the namespace, which was read. The
  note stays when the Clusters were refused, are loading or are of a namespace that is not selected.
- **An owner of the core group** has no definition, so none is asked for: the owner is text, with "It is of a core kind of
  Kubernetes, to which this view gives no link."
- **The words of a pool that is text** say "this namespace" and "this view", since the details of an address, the panels
  and the tree show them too.
- **No session opened these details until the fifth pull request**, below: until then the two panels were among the
  views that the pass lists as pending, beside the page. The walk already followed the door of the details of a Cluster and the button of an
  address in the tree, and judged both; it was not run on a cluster as this entry was written. Its check of what opened
  asks that the page has no filter by Cluster, which holds from every other page. Inside the page the claim and the
  address open each other through `details` alone, and keep the filter: the fifth pull request follows them from the
  page without the filter, below.

Decided while implementing the fourth pull request, the page of the runtime extensions with their details, under the
delegation for M2, and not by the maintainer:

1. **The two ClusterClasses** of P15 are in the folder of the set `ip-addresses`, `clusterclass.yaml`, and not in the file
   `extension-configs`: every reader of a set, the unit tests and the sessions among them, takes them there with no code of
   its own. What the cluster holds is the same.
2. **Their health** is Healthy, and no Cluster names them. The sessions that select every state expect the two rows.
3. **The ExtensionConfig `selected`** takes the namespaces of `ip-addresses` and of `healthy` by the label
   `kubernetes.io/metadata.name`, which Kubernetes gives every namespace, since the namespaces of the fixtures have no
   label of the domain.
4. **"CA not injected" and its sentence** are joined with a comma, as every cause and its detail. That settles the point
   that the first pull request left.
5. **The sentence of the 60 seconds** (P11, 2) stands among the notes of the Status section.
6. **The panel** takes the reads of the page while it is mounted and follows the two kinds (SPEC-0004, P19, P34), and else
   reads them itself (SPEC-0004, P31). The namespaces that the page reads do not count here, as they do for the panels of
   the other kinds, since the object has none.
7. **A kind with no namespace** is held by the state of the reads under the namespace "", which the host gives such a
   kind. So it is never outside the filter, a change of the filter does not make it wait, and one failure is the whole
   answer: Refused or Failed, never Partial. The host always watches it, so no notice says that it is not followed because
   the list was read over the whole cluster. In the budget of the watches it counts one, and the notice of a page past
   that budget counts the kinds with a namespace alone, whose number is what the filter changes.
8. **A failure policy that is not set** reads "Fail (default)", as the timeout reads "10 s (default)" (fact 11).
9. **The door of a class** to its extension is there in the tree too: an ExtensionConfig is no node, so the button leaves
   the tree, as "Open the provider" does.
10. **A value of `details` that is no name** is said as written: "The address names no ExtensionConfig: the value of
    details is "<value>", which is not the name of one."
11. **The walk of the pass** takes one state behind the word `runtime-extension` as no problem, "ExtensionConfig <name> not
    found" of the very name of the word: P13 lets the link show with no read, and the class `topology-full` names an
    extension that no fixture has. Any other state, or two, is a problem.
12. **The hooks of one row of the table of fact 12** share one line of "Used by", which names those that the handlers
    have, where P11, 7 asks a line for each hook: the sentence would be the same. The two hooks of an update of a Machine
    are such a row, and that of a MachineSet has a line of its own.

Beside these:

- **The line of the CA bundle** (P11, 3) reads "To be injected from the Secret <namespace>/<name>" while the annotation is
  there and no bundle is set, since nothing was injected yet: the mark of P12 stands beside it, but for a paused one.
- **The line of the upgrade plan** in "Used by" is there while a handler answers its hook, as P11, 7 says, and also while
  a class names a handler of this extension that it has not, and while the ClusterClasses were refused, failed or were
  read in part, since one that was not read may name it.
- **A class in "Used by"** counts by the text of its handler alone, whatever the hook that the handler answers. One whose
  text ends in a dot and the name of the extension is there as Not discovered also when it has two dots, where the button
  of the class is text (P13, P11, 7).
- **An annotation of the CA with no value** gives no line under the bundle, since it names no Secret. The mark of P12 still
  shows, by the presence of the annotation.
- **A bundle that is not text**, or an endpoint that cannot be read, reads "not readable" in the row of the bundle, with
  no line of the Secret under it, since neither of the two is known to hold.
- **A URL whose host can be a part of a user or of a password** (P14) is one that does not parse, for the cell, the
  search and the section Endpoint: an `@` follows the first `/`, `?` or `#` after its scheme, as in
  `https://admin:12/34@host`, whose user would show as the host and the start of its password as the port. It is the rule
  of the message of `Discovered` (SPEC-0014, P12), one function for both; the `@` of the digest of an image, which the
  message leaves, counts here, since an endpoint holds no image and a host can be named as a digest is. The host of a URL
  whose path or query holds such an `@` does not show either: the safe side.
- **A list that is refused** says "You may not list the ExtensionConfigs of this cluster", where the lists of the other
  kinds name the namespaces of the filter.
- **The details of `topology-full`** expect its handler as a button in the session of the ClusterClasses, which reads the
  controls of a section with what they open.
- **The bundle of `with-settings`** (P15) is the base64 of its mark, since the field is one of bytes, so the check of what
  the views render looks for the mark in both forms.
- **The two classes add no count to the overview**, whose panel of the ClusterClasses counts those that a Cluster names.
- **A URL with no port** whose scheme gives none, which the webhook refuses, shows its host alone.
- **The file `extension-configs.yaml` is no state** of the fixtures: the commands apply it, compare it and remove it with
  the state `ip-addresses`, after its namespace is there, and remove each object by its name, since an object with no
  namespace outlives the set, and another ExtensionConfig of the cluster is not of the fixtures. The annotation of
  `kubectl apply` of `not-discovered`, which the cleaning of an object drops, is compared apart, and a difference is said
  with no value, since the annotation holds the marks.
- **The namespaces that a selector matches** are those that the host holds. The view tells that the host knows no labels
  from the labels themselves: Kubernetes gives every namespace one, so a list in which none has any was not read from the
  cluster, as that of a user whose namespaces are written in the settings of the cluster. That was read in the sources of
  the host, and not seen under such a user.
- **The pool of a kind with no namespace** stays a link by its definition alone (P4). The reads of such a kind are there
  now, and the page of the IP addresses does not take them: its pools are read as before.
- **The widths of the list of the runtime extensions**: eight columns, worked out by the method of the list of the IP
  addresses, above, and not measured in Freelens yet. The numbers are in one place,
  `src/renderer/pages/runtime-extensions-page.module.scss`.
- **No session opened the page until the fifth pull request**, below: until then the page, its entry of the sidebar and
  its panel were among the views that the pass lists as pending. The sessions that count the children of the root entry, and that read the
  Custom Resources tree of the host, which loses `extensionconfigs` and with it the group, expect them, and were not run on
  a cluster as this entry was written.

Decided while implementing the fifth pull request, the sessions in Freelens and the pass, from 2026-12-28, under the
delegation for M2, and not by the maintainer:

- **One session for the two pages**, `integration/__tests__/ip-addresses.tests.ts`, in the full scope alone, in a step of
  its own after that of the providers.
- **The apply before it is that of one set.** "In Freelens, and with the real project" asks for an apply of the fixtures
  before the session, and does not say of which. The mark of a claim that waits and names no Cluster, or one that is not
  there, turns to a warning 600 seconds after its creation (P6), and an apply of every state took up to 319 seconds in
  CI. So a step right before the session applies the set `ip-addresses` alone, with the ExtensionConfigs that go with
  it. The session reads the creation of `no-cluster` and of `cluster-gone` at its start, and fails, naming the command,
  when less than three minutes of the 600 seconds of the older are left, and again right before it reads the rows, when
  less than one is, since the start of the app takes some of them. It expects of both the tone of a claim created
  a moment ago, and not the one that `no-cluster` has at the times of its file: on the cluster the creation is the
  apply.
- **The state `healthy` is there too.** The selector of `selected` matches its namespace, so the session fails at its
  start without it: on a cluster that has the set `ip-addresses` alone it does not run.
- **What the session expects is written by hand**: the cells and the sections of every object of P15. A unit test holds
  it against the files of the fixtures and against the functions of the views. A duration is of the cluster and not of
  the files, so the words are compared and not the ages; the default order is worked out from the creation times that the
  cluster gave.
- **The panel of the host is opened for each of the seven ExtensionConfigs**, as their details over the page are: it
  reads the objects by reads of its own, so what P14 forbids is checked there too. No list of the host is read.
- **P14 is checked in the markup and not in the texts alone**, so that a value in a title, in a link or in a test id is
  seen, in every page and details that the session opens. The host draws a tooltip only while the pointer is over its
  target, so of the two pages, of the details of the ExtensionConfigs and of the panels the session reads every tooltip,
  those that nothing expects included, by telling each target that the pointer came. The details of the claims, of the
  Machine, of the Cluster and of the ClusterClasses are read without theirs: no object of those kinds in the fixtures of
  this spec holds a value that no view may show.
- **The door of a plan whose handler is not there** opens the details of `discovered`, whose Used by says "Not
  discovered" of the class `freelens-capi-plan-gone`: its plan names `gone.discovered`, a handler of an ExtensionConfig
  that is there. An ExtensionConfig that is not there, `gone`, is read by the address of the page.
- **On the real project no session is added**: a step of `providers-real.tests.ts` opens the two pages and reads their
  Empty state. The sixth pull request brings its own (P16).
- **The cases 58 to 62** of the restricted session hold the Refused and Partial states: the claims, the addresses, the
  pools with the Machines, the ExtensionConfigs, and the ClusterClasses under "Used by". The read of the ExtensionConfigs
  is one permission over the whole cluster, since the kind has no namespace, and an identity of some namespaces has it
  only where its case says so. The identity may also read the two kinds of pool of the test environment, at the version of
  their definitions. Cases 58, twice, 59, 60 and 61 load the frame again, since each refuses a kind that the frame had
  read before; case 62 does not, since it refuses the ClusterClasses in a namespace where the frame of case 61 reads
  none.
- **The pass opens more than the two details that "In Freelens" names**, `exhausted` and `not-discovered`, since SPEC-0007
  asks an entry for each registration and for each state: also the details of `fulfilled`, of the address `other` and of
  `discovered`, with their references followed, the page with none and with a search that matches nothing, the details of
  what is not found and of an address that names none, and the three panels in the details of the host. No rule of the
  walk reads the tone of `no-cluster` or of `cluster-gone`, which changes with time, since the walk reaches the page
  before or after that. The Empty state of the runtime extensions is read on the demo cluster alone: on that of the
  definitions the filter cannot leave the page empty.
- **The references are followed from entries with no filter by Cluster**, so the check of what they open keeps asking that
  the page has none.
- **The room of the walk.** After the entries of SPEC-0014 the window of the marks had room for 3 seconds more of
  entries, and those of this spec should take about 84, 28 of them for the three panels, estimates until a full run
  measures them. The cut of the walk that this asks is made once, for every spec after SPEC-0014, by the fifth pull
  request of SPEC-0013, which this one follows: the walk has two laps, 900 and 950 seconds, each on an apply of its own.
  The three panels are in the first lap and the four places of this spec end the second. With them the end of every place
  is again at least one and a half times what the entries of its lap up to it take, and neither lap changes its seconds.
- **The walk on the demo cluster** has two places more, the two pages, and its places share 1600 seconds, no longer 1500,
  by the rule of one and a half times.
- **The seconds of the places that were estimates** are written again from the full run of the evening of 2026-12-27, run
  52169758781: what each took, divided by 0.68, since the places measured before took in that run 0.68 of what is
  written for them, and rounded up. By that measure the details of a MachineDeployment take more than twice the seconds
  that were written, and the page of the providers, their details and the page of the ClusterResourceSets less than half.
- **The widths of the two lists**, measured on 2026-12-28 in Freelens 2.2.0 on the fixtures, in windows 1024 and 1280 px
  wide: nothing scrolls sideways. The host cuts a mark with an ellipsis, which takes about 9 px of its room, and at 1280
  px it hid the last letter of "Provisioning" in the list of the IP addresses, where a claim that waits always has a
  duration after the word, and those of "Unknown" and of "Paused" in the list of the runtime extensions. The Activity
  took their room, there from the Condition and from the Pool, here from the Condition, and the sums are the same. The
  session asks that the word of the first mark of each activity and of each health is whole at 1280 px, the ellipsis
  counted, by the reader of the session of the health checks; what follows it, and what is cut at 1024 px, the tooltip of
  the cell carries.
- **What scrolls in the header over the list** is of the host, and the session leaves it out: at 1024 px its namespace
  filter scrolls the name of a namespace that it does not hold.
- **The limits.** The step of the session has `timeout 480`, and took 47 to 50 seconds in the full runs of 2026-12-28,
  and the job of the full scope 252 minutes, no longer 243: 219 of limits, of fourteen steps, and 33 beside them, one
  more than before for the apply of the set `ip-addresses` alone. The step of the restricted session keeps its 1380
  seconds: its 50 cases took 638 in that run, and 739 to 1341 in the full runs of 2026-12-28, with the five of
  SPEC-0013, the one of SPEC-0014 and these five.

Decided while implementing the sixth pull request, the IPAM provider and the runtime extension on the real project, on
2026-12-28, under the delegation for M2, and not by the maintainer. P16 was read again against the sources before its
code; what it says holds, with these additions:

- **The IPAM provider is `in-cluster` `v1.1.1`**, the candidate of P16, still its latest release on that day, of the
  contract `v1beta2`. Renovate follows it as it follows the operator, and its digests are recorded in the same pull
  request, which `pnpm e2e:pins:check` holds. Its pools are of the group of the claims, stored at `v1alpha2`, and none
  of its definitions has a label of a contract: P4 resolves its pool by the storage version, and the column Contract
  of its row reads N/A. It answers a claim that names no Cluster, and it writes nothing on a claim that waits for an
  empty pool but its finalizer, so that one reads as waiting and never as Blocked.
- **Both are installed by a second `clusterctl init`**, after the four providers of before, only those that the
  inventory misses, as SPEC-0028, P3 installs that of Kamaji. clusterctl does not know the test extension by its name,
  so the configuration of the scripts names it; its label is `runtime-extension-test-extension`.
- **`RuntimeSDK` is on for the real project alone.** The cluster of the captures of Kamaji keeps it off, and
  `InPlaceUpdates` stays off on both.
- **A real project that was brought up before is refused.** `clusterctl init` never changes a core that is installed, so
  such a project would refuse every ExtensionConfig. `up`, the captures, the upgrade and the sessions read the arguments
  of the Deployment of the core, and say to take the environment down and to bring it up again.
- **The captures run with the gate on**, since they run on the cluster of `up`: this is the answer to the second question
  of P16. The sets of the repository were captured with it off and stay as they are. A set with a managed topology that
  is captured from now on can hold `runtime.cluster.x-k8s.io/pending-hooks` or `runtime.cluster.x-k8s.io/ok-to-delete`,
  as the controller writes them, and nothing cleans them. Not taken: a second mode of `up` with the gate off, which
  would keep for the captures a project that no one opens.
- **`no-status` still holds no ExtensionConfig.** Its reason was the gate; it is now that the kind has no namespace, so no
  set can hold it, and that its objects are in `extension-configs.yaml`, by hand: the real extension gives neither a
  paused one, nor one with no status that lasts, nor a URL with a user and a password.
- **An inventory with a provider more than the pins is refused** on the real project, as on the cluster of the captures of
  Kamaji, by the same function.
- **The session runs last but four**, after every session that writes nothing and before the four that write a state of
  the project: those of the providers and of the walk ask that both pages are empty, and an end that failed must not
  reach them.
- **The empty pages are read twice at the end**: with the namespace of the session still selected, once its objects are
  gone, then with `default` selected, once the namespace is gone.
- **The gate is checked before the providers that are missing**, by the captures, the upgrade and the sessions: a real
  project of before lacks the two providers as well, and would otherwise be told to run `up`, which refuses it. `up`
  checks the gate only when the core is installed already.
- **The second claim counts as waiting once the provider wrote its finalizer on it**: a row read before the provider took
  the claim would prove nothing. A discovery that worked must give at least one handler, for the same reason.
- **The ExtensionConfig whose service is not there is deleted at the end of its own case**, and not only at the end of the
  session: while it is there, a restart of the core manager stops the project (fact 10).
- **The two planted requests are sent in the case of the claims**, while the second one is there, and the case of the
  requests, the last, sees them.
- **The report of the pass of SPEC-0007 names the six providers** of the demo cluster, from the list that `up` installs.
- **The ExtensionConfig of TRY-IT.md selects `test-extension-system`**, which holds no Cluster, so no hook runs for the two
  of the demo.
- **The check of the requests names the three kinds of this spec** where that of the fifth pull request named every kind
  of the two groups: the pools of `in-cluster` are of the group of the claims, at `v1alpha2`, and their read would have
  counted as one of a forbidden version. A claim, an address or an ExtensionConfig at another version than `v1beta2` is
  refused as before.
- **The session of the overview** asked that every provider serves both Clusters, and a number of kinds of each. Neither
  holds for the two new types (SPEC-0006, "Notes and deviations").
- **The job of the real project lists the ExtensionConfigs when a step of it fails**, with the status of their discovery:
  a run that is cut can leave the one whose service is not there, before the four sessions that write a state of the
  project, and their failures would not name it (fact 10).
- **What `up` installs, what it refuses and the files of the local repository of clusterctl are functions of their own**,
  which the unit tests see fail: the variable of the gate, the refusal of a core without it, and the folder of the test
  extension at the release of Cluster API lived inside `up`, where the tier alone would have seen them.
- **The limits.** The session takes 11 minutes at worst: 9, the limits of its waits for the controllers, 2 for the first
  address, 3 for that of the second claim and 2 for each of the two discoveries, and 2 left to the deletions of its end.
  In CI it took 41 seconds, 7 of them for its end. Its comparisons with the view wait 1 minute at most each, 11 in
  all, and are not counted, as those of the other sessions are not: they read what the controllers wrote already, and a
  run where all of them waited to their end would fail whatever the limit (TESTING.md, "The workflows"). With the
  65.9 minutes counted before, the step of the sessions comes to 76.9, past the 70 that it had, so it has 85
  (`timeout 5100`), and the job 135, no longer 120: 15 for the tests of the real tier, 85 for that step and 35 for the
  rest. The step took 1204 seconds, and the first `up` 175, for two images and two Deployments more than the 154 of a
  run without them on the same day; the second `up` took 5.
- **What stays on the fixtures alone**: the three reasons of fact 2, the `Ready` of a pool and the lines 2 and 4 of the
  Status of P2, as P16 says, since `in-cluster` writes no condition.

The installation of the two providers and the session ran in CI on 2026-12-28, run 52293077864, which gave the seconds
above, and its fifteen planted runs on the same day, run 52294296701: each failed in the case that the head of the file
gives it.

- **The names of the handlers** (P11). The host breaks the words of a cell anywhere, and the table cut
  "validate.with-settings" before its last letter. A name breaks now after its period or its hyphen first, and inside a
  word only when the column does not hold the word. Decided while implementing the small corrections at the end of M2,
  under the delegation for M2.
- **The address in the conditions of other kinds** (P14). Corrected on 2026-12-28: the message of `Discovered` alone was
  cut, while the project repeats the same address, with its user, its path and its query, in the condition of the
  ClusterClass, of the Cluster or of the Machine for which a call failed. SPEC-0014, P12 has a row for them now, and its
  "Notes and deviations" the reason.

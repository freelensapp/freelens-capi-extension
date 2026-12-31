# SPEC-0006: The overview of a management cluster

- **Status:** Verified
- **Milestone:** `M1` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, and the Cluster API Operator
  `v0.30.1`, commit `2b43298`
- **Freelens:** 2.1.0, tag `v2.1.0`, the release that `engines.freelens`,
  `^2.1.0`, admits and that the jobs of CI run (SPEC-0001, A8, as amended on
  2026-11-26)
- **Dependencies:** [SPEC-0001](SPEC-0001-reconnaissance.md), approved;
  [SPEC-0002](SPEC-0002-test-environment.md),
  [SPEC-0003](SPEC-0003-status-model.md), [SPEC-0004](SPEC-0004-clusters.md) and
  [SPEC-0005](SPEC-0005-cluster-tree.md), verified on `main`: the overview reads
  as the page of the Clusters reads, marks every object with the model of
  SPEC-0003, and opens the details of SPEC-0004 and the tree of SPEC-0005; and
  [SPEC-0028](SPEC-0028-other-control-plane.md), approved, its first two pull
  requests on `main`, the second with the nine Kamaji sets and the corrections
  of P9 to P13, which the cases and the sessions of this spec read ("Notes and
  deviations")
- **Approval:** Approved on 2026-12-01 under the maintainer's delegation for
  the work inside M1, after four independent reviews and a probe in Freelens
  2.1.0 ("The host and the project, as read", H15 to H22); the read of the
  Deployments of the providers by the overview and by every view, as the
  maintainer decided on 2026-11-29 and 2026-11-30 (P3, P10, P20); the rules
  decided under that delegation on 2026-11-30 and 2026-12-01, as "Notes and
  deviations" lists them; it is reviewed with the rest of M1 at its review
- **Review of M1:** the maintainer approved M1 on 2026-12-08, by their word and
  with no session in the application, and with it this spec as it was approved
  under the delegation ([ROADMAP.md](../development/ROADMAP.md), M1)

## Goal

An operator who opens a management cluster sees, live, on one page, what is
wrong and where, Cluster by Cluster and kind by kind, with the reason that the
project writes; what is changing, since when, and whether it has lasted too
long; and which providers run the management cluster, at which versions and
contracts, and whether their controllers run. Every number opens the Clusters
that it counts, every name its details or its place in the tree of its Cluster,
and on a cluster without Cluster API the page says so and what it found. What
tells whether the controller of a provider runs is read once for every view of
the extension, so that an object reads stale for that cause on the overview, on
the page of the Clusters, in its details and in its tree, or on none of them.
The view only reads.

## Upstream reference

The sources were read at the tag and commit of each. They are a reference for
behavior and for the domain: no code, text or style is copied from them. The
facts come from SPEC-0001, the rules of status from SPEC-0003, the reads, the
list and the details from SPEC-0004, the tree from SPEC-0005 and the control
plane of another provider from SPEC-0028, which every rule below cites; where a
rule needs a fact that none of them holds, it cites the source, or the facts of
"The host and the project, as read".

| Source                                 | At                        | Read for                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kubernetes-sigs/cluster-api`          | `v1.14.4`, `4356c154f4a7` | The inventory of `clusterctl`, its `Provider`, the label of the components of a provider and the labels that `clusterctl` gives the objects of its inventory; `clusterctl upgrade plan`, a command that lists the providers installed; `clusterctl describe cluster`, through R4; the labels of the manifests of the release; the glossary of the book                                                                                             |
| `kubernetes-sigs/cluster-api-operator` | `v0.30.1`, `2b43298`      | The kinds that stand for the providers that it installs, their versions and their `Ready`, through R2.88 and SPEC-0003, P14 and P24                                                                                                                                                                                                                                                                                                                |
| `freelensapp/freelens`                 | `v2.1.0`, `c4700f9`       | Its overviews, of the cluster and of the workloads; the cards and the charts that an extension renders, and the choice of the user between them; the active theme; the list layout, its header and its subscription of stores; the stores and the APIs that an extension builds, their queries and their watches; the `Table`; the sidebar and the entries of an extension; the search of a list; the components that `Renderer.Component` exports |

As in SPEC-0001, SPEC-0003, SPEC-0004, SPEC-0005 and SPEC-0028, a path with no
prefix is in `kubernetes-sigs/cluster-api` at `v1.14.4`, and any other path is
prefixed with the name of its source and a colon: `freelens:` for Freelens at
`v2.1.0` and `cluster-api-operator:` for the Cluster API Operator at `v0.30.1`.
`kit` is the Freelens extension kit at `v0.1.7`, the version at which this spec
read it, though AGENTS.md follows `v0.1.10` since. The files of this repository,
under `src/`, `integration/`, `e2e/`, `test/` and `.github/workflows/`, are
named by their path in it, and its documents by their name and a section:
AGENTS.md, and ROADMAP.md, TESTING.md, TRY-IT.md, ARCHITECTURE.md and DESIGN.md
of `docs/development/`. The files whose paths do not fit in a line are cited by
their name: those of Freelens always with the prefix of their source, as
`freelens:status-card.tsx:30-46`, and those of Cluster API with none, as
`upgrade_plan.go:104-123`:

| Name                                                             | Path                                                                                                                 |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `api.md`                                                         | `docs/extensions/api.md`                                                                                             |
| `app.ts`                                                         | `packages/core/src/extensions/common-api/app.ts`                                                                     |
| `chart.tsx`, `pie-chart.tsx`                                     | `packages/core/src/renderer/components/chart/chart.tsx`, `pie-chart.tsx` beside it                                   |
| `cluster-connection.injectable.ts`                               | `packages/core/src/main/cluster/cluster-connection.injectable.ts`                                                    |
| `cluster-issues.tsx`, `cluster-issues.module.scss`               | `packages/core/src/renderer/components/cluster/cluster-issues.tsx`, its stylesheet beside it                         |
| `cluster-overview.module.scss`                                   | `packages/core/src/renderer/components/cluster/cluster-overview.module.scss`                                         |
| `cluster-page-menu.ts`                                           | `packages/core/src/renderer/components/layout/cluster-page-menu.ts`                                                  |
| `components.ts`                                                  | `packages/core/src/extensions/renderer-api/components.ts`                                                            |
| `events.tsx`                                                     | `packages/core/src/renderer/components/events/events.tsx`                                                            |
| `extension-sidebar-item-registrator.injectable.tsx`              | `packages/core/src/renderer/components/layout/extension-sidebar-item-registrator.injectable.tsx`                     |
| `for-namespaced-resources.injectable.ts`                         | `packages/core/src/renderer/cluster-frame-context/for-namespaced-resources.injectable.ts`                            |
| `freelens.theme.yaml`                                            | `packages/core/src/features/theme/files/common/freelens.theme.yaml`                                                  |
| `header.tsx`, `search-matcher.ts`                                | `packages/core/src/renderer/components/item-object-list/header.tsx`, `search-matcher.ts` beside it                   |
| `k8s-api.ts`                                                     | `packages/core/src/extensions/renderer-api/k8s-api.ts`                                                               |
| `common-api/k8s-api.ts`                                          | `packages/core/src/extensions/common-api/k8s-api.ts`                                                                 |
| `kube-api.ts`                                                    | `packages/utility-features/kube-api/src/kube-api.ts`                                                                 |
| `kube-object.ts`                                                 | `packages/kube-object/src/kube-object.ts`                                                                            |
| `kube-object.store.ts`                                           | `packages/core/src/common/k8s-api/kube-object.store.ts`                                                              |
| `kube-object-list-layout.tsx`                                    | `packages/core/src/renderer/components/kube-object-list-layout/kube-object-list-layout.tsx`                          |
| `list-layout.tsx`                                                | `packages/core/src/renderer/components/item-object-list/list-layout.tsx`                                             |
| `namespace-select-filter-model.tsx`                              | `packages/core/src/renderer/components/namespaces/namespace-select-filter-model/namespace-select-filter-model.tsx`   |
| `overview.tsx`, `overview-statuses.tsx`                          | `packages/core/src/renderer/components/workloads-overview/overview.tsx`, `overview-statuses.tsx` beside it           |
| `overview-workload-status.tsx`                                   | `packages/core/src/renderer/components/workloads-overview/overview-workload-status.tsx`                              |
| `overview-style.tsx`                                             | `packages/core/src/features/preferences/renderer/preference-items/personalization/overview-style/overview-style.tsx` |
| `sidebar-item.tsx`                                               | `packages/core/src/renderer/components/layout/sidebar-item.tsx`                                                      |
| `sidebar-items.injectable.ts`                                    | `packages/cluster-sidebar/src/sidebar-items.injectable.ts`                                                           |
| `status-card.tsx`, `status-card.scss`                            | `packages/core/src/renderer/components/overview-cards/status-card.tsx`, its stylesheet beside it                     |
| `storage.injectable.ts`                                          | `packages/core/src/features/user-preferences/common/storage.injectable.ts`                                           |
| `table.tsx`                                                      | `packages/core/src/renderer/components/table/table.tsx`                                                              |
| `theming.ts`                                                     | `packages/core/src/extensions/renderer-api/theming.ts`                                                               |
| `workload-events.tsx`                                            | `packages/core/src/renderer/initializers/workload-events.tsx`                                                        |
| `workload-status-cards.tsx`, `workload-status-cards.module.scss` | `packages/core/src/renderer/components/workloads-overview/workload-status-cards.tsx`, its stylesheet beside it       |
| `workloads-overview-sidebar-item.injectable.tsx`                 | `packages/core/src/renderer/components/workloads-overview/workloads-overview-sidebar-item.injectable.tsx`            |
| `healthcheck_controller.go`                                      | `internal/controller/healthcheck/healthcheck_controller.go`, of the Cluster API Operator, cited with its prefix      |
| `components.go`                                                  | `cmd/clusterctl/client/repository/components.go`                                                                     |
| `labels.go`, `provider_type.go`                                  | `cmd/clusterctl/api/v1alpha3/labels.go`, `provider_type.go` beside it                                                |
| `providers.yaml`                                                 | `cmd/clusterctl/config/crd/bases/clusterctl.cluster.x-k8s.io_providers.yaml`                                         |
| `upgrade_plan.go`                                                | `cmd/clusterctl/cmd/upgrade_plan.go`                                                                                 |
| `upgrader.go`                                                    | `cmd/clusterctl/client/cluster/upgrader.go`                                                                          |

A rule that SPEC-0001, SPEC-0003, SPEC-0004, SPEC-0005, SPEC-0028 and the kit do
not settle is marked "Proposed:" with its reason and the facts it rests on, and
numbered from P1 in the order in which it was first proposed. A rule of another
spec is always cited with its spec, as "SPEC-0004, P19", and so are the facts of
SPEC-0005, as "SPEC-0005, H19", so that the series never mix. The facts that
this draft reads in the sources of the host and of the project are numbered H1
to H14 and C1 to C5 in "The host and the project, as read", and those that a
probe in Freelens 2.1.0 settled on 2026-11-30 follow them as H15 to H22, each
with what was run and seen; all are cited by their number, as "(H3)". A fact of
the host that no spec settles, no line of a source shows and the probe did not
reach is never assumed: the rule that needs it is the one that holds without it,
and the pull request that can settle it is named under "Notes and deviations",
with what it records there. Every rule proposed here is listed again under
"Notes and deviations", with what it adds to the kit or to the specs before it,
or how it departs from them. A rule that the maintainer decided says so, with
its date, as P10 does for the Deployments of the providers, decided on
2026-11-29, and P3 for the read of the providers in every view of the extension,
decided on 2026-11-30. What was decided under the delegation for M1 while this
draft was revised says so too, and "Notes and deviations" lists it for the
maintainer to see at the review of the milestone. A question for the maintainer
would be marked "NEEDS CLARIFICATION": this draft holds none.

## Scope

Included:

- The page of the overview, its address and its entry in the sidebar, which
  becomes the first child of the root entry "Cluster API" (P1, P2).
- What it reads: the reads of the page of the Clusters of SPEC-0004, P19,
  through the subscription of one list layout of the host, but the kinds of the
  operator; and, apart from the list, the read of the providers, over the whole
  cluster, or, after a refusal there, in the namespaces that the user may read
  (P3), through stores of the extension's own: the `Provider` of
  `clusterctl`, which no view reads yet, the kinds of the operator, and the
  Deployments that carry the label of a provider, of which it reads the label
  and the availability alone, as the maintainer decided on 2026-11-29, and
  keeps and shows what P3 lists (P3, P10).
- The same read of the providers for every other view of the extension, as the
  maintainer decided on 2026-11-30: the page of the Clusters and its details
  (SPEC-0004), the panel in the details of the host and the tree of a Cluster
  (SPEC-0005) take the `controllers` of the model from it, so that the mark
  Controller not available of SPEC-0003 reads the same on every view; and, as
  P20 proposes, one read for the frame of a cluster, what a view shows while
  it loads, the tree waiting for it as decided under the delegation for M1 on
  2026-11-30, and what it says when the read is refused (P3, P20).
- Its parts: the numbers of each kind, by health, as cards or as charts by the
  choice of the user (P4); what needs a look (P5); the Clusters that need a
  look, Cluster by Cluster and kind by kind (P6), with the filter of that list
  and its counts (P7); what is wrong, by reason (P8); what is changing, with the
  start of each activity (P9); the providers (P10); and the details of a Cluster
  over the page (P11).
- What it shows on a cluster without Cluster API, with an older one, where the
  user may not read it, where a read fails or is partial, and on a large
  management cluster (P12, P15).
- Live updates, the keyboard and the focus, the theme (P13, P14, P16), and what
  it never reads or shows ("Safety").
- The documents that the overview changes, in the pull requests that change what
  they say (kit, `docs/process.md`, "The loop"): DESIGN.md, whose new rules this
  draft holds in a copy; ARCHITECTURE.md, "What it reads" and "Shared
  decisions", for the `Provider` of `clusterctl`, the reads of the overview and
  the read of the providers, which replaces what its entries "The kinds of the
  operator" and "Namespaces" say of the controllers; the README, "Permissions",
  for that read in every view (P20); TRY-IT.md, the walk through the overview on
  the demo; TESTING.md, the sessions of the overview, its large management
  cluster and the Deployments of P21; ARCHITECTURE.md, "The files" and "What
  each page reads", and TESTING.md, "How the sessions run"; the workflows of CI
  (P19); the "Notes and
  deviations" of SPEC-0001, for the read of the Deployments of the providers
  (A2, A3, A12), of SPEC-0002, for the cluster without Cluster API of the test
  environment (P18), of SPEC-0003, for `controllers` (P24), of SPEC-0004, for
  `controllers` in its views (P2, P25, P31) and for the second child of the root
  entry (P4), and of SPEC-0005, for the `controllers` of the tree; and the row
  of the roadmap.
- The tests: unit, in Freelens on the fixtures of every state of SPEC-0002 and
  SPEC-0028, with a restricted identity, on a large management cluster that the
  session makes, on a cluster without Cluster API, and on the real project
  against `clusterctl` (P17 to P19); and, on every view, the mark Controller not
  available from a Deployment that the session makes, and the read of the
  providers refused (P20, P21).

Excluded:

- The views of each kind, in M2: the Machines (SPEC-0008), the
  MachineDeployments and the MachineSets (SPEC-0009), the MachinePools
  (SPEC-0010), the control planes (SPEC-0011), the ClusterClasses (SPEC-0012),
  and their lists, which the numbers of this page will open once they exist;
  until then the numbers open the Clusters that hold the objects that they count
  (P4, P7).
- The view of the providers installed, with their health as objects of their own
  and the next versions, SPEC-0016 (ROADMAP.md:64): the overview shows the
  providers as a part of the picture, with what the cluster serves and what the
  inventory records (P10), and no view of an object of the inventory, whose
  kinds are of Cluster API and get no details of the host (SPEC-0001, A7;
  SPEC-0005, P5).
- The next versions of the providers, which `clusterctl upgrade plan` fetches
  from the network, and installing, upgrading and deleting providers
  (ROADMAP.md, "Out of scope").
- Several management clusters in one view (ROADMAP.md, "Out of scope").
- The metrics and the logs of the controllers (ROADMAP.md, "Out of scope"); of
  their Deployments, the template of their Pods, which no view of the
  extension keeps or shows, as the maintainer decided on 2026-11-29, and
  every field but those that P3 lists as kept; and their Pods, which no view
  reads (P3, P10, P20).
- A catalog of known failures with advice: the overview groups what is wrong by
  the condition and the reason that the project writes, and shows its message
  (ROADMAP.md, "Out of scope"; P8).
- The events of the objects: SPEC-0017 (ROADMAP.md:65).
- Every action: M3.
- The pass before the review of M1, which then checks this view in both themes:
  SPEC-0007.

## The host and the project, as read

What this draft takes from the sources of Freelens at `v2.1.0` and of Cluster
API at `v1.14.4`, which no spec before it holds, each with its lines (H1 to
H14, C1 to C5); and what a probe found in the running application (H15 to H22):
Freelens dev at `v2.1.0`, with the extension of `main` and a page and a read
made for the probe, which the repository does not keep, on the cluster of the
real project of the test environment, at Kubernetes `v1.37.0` with Cluster API
`v1.14.4` installed by `clusterctl`, on 2026-11-30, in two runs that read the
same values. Where the sources and the probe meet on a fact, the rule cites
both. What the probe did not reach is listed under "Notes and deviations",
with the rule that holds without it and the pull request that settles it.

- **H1. The subscription that follows the filter.** The extension API gives the
  renderer the APIs and the stores of the kinds of the host, and the members of
  a store (freelens:k8s-api.ts:71-140), `loadAll` and `subscribe` among them,
  which any code may call (freelens:kube-object.store.ts:321, 545), and a store
  of the extension's own class exposes the context of the frame
  (freelens:common-api/k8s-api.ts:178-180); SPEC-0004, P31 reads one Cluster
  through such calls. What the API gives only through the list layout,
  `KubeObjectListLayout`, with its `store`, its `dependentStores` and
  `subscribeStores`, on by default, is the subscription of the host that follows
  the namespace filter, a load and then a watch, again when the filter changes
  (SPEC-0004, P19;
  freelens:packages/core/src/renderer/kube-watch-api/kube-watch-api.ts:115-207).
- **H2. Cards or charts.** The cluster overview and the workloads overview of
  the host show their numbers as charts or as cards, by the choice of the user
  in Preferences, Personalization, Overview style, and an extension shows its
  own numbers the same way with the components that those overviews render, the
  `CapacityCard` and the `StatusCard`, and with
  `Common.App.Preferences.getOverviewStyle()`, which returns `"charts"`, the
  default, or `"cards"`, and is observable, so that an `observer` renders again
  when the user switches (freelens:api.md:532-558; freelens:app.ts:29, 32-39).
  The profile keeps the choice as the preference `overviewStyle`
  (freelens:storage.injectable.ts:48, 86).
- **H3. The `StatusCard`.** Its props are a `title`, a `total` that defaults to
  the sum of the counts, the `statuses` in the order of the bar and of the
  legend, from healthy to failing, an `emptyText` for no item, a `noStatusText`,
  an `onClick`, a `className` and a `data-testid`
  (freelens:status-card.tsx:30-46); a status is a `label`, a `count`, a CSS
  `color` and a `tone`, `healthy`, `neutral` or `failing` (:11-28), and one with
  no item is left out (:71). The card shows the total, the share of the counted
  items whose status is healthy, "N% healthy", as soon as one item is counted,
  and "N failing" for the failing ones (:84-92), then a bar and a legend whose
  rows are text and no control (:94-125). With an `onClick` the whole card is
  one `<button>`, otherwise a `<section>` named by its title (:129-141); the
  button shows its hover with a tint of `--primary` and its focus with an
  outline of it (freelens:status-card.scss:40-58). Every color of the card comes
  from the theme but the color of a status, which the extension gives, a
  variable of the theme such as `var(--colorOk)` keeping it in step with the
  theme, and the host lays the cards in a grid of columns at least 200 px wide,
  16 px apart (freelens:api.md:560-567;
  freelens:workload-status-cards.module.scss:12-16).
- **H4. The workloads overview of the host.** Its page holds in its header its
  title, "Overview", and the namespace filter of the host, and scrolls as a
  whole (freelens:overview.tsx:125-131). With cards, it shows one `StatusCard`
  for each kind, the whole card opening the list of that kind, and a kind with
  no item says "None in any namespace", "None in this namespace" or "None in
  these namespaces" by the namespaces that the filter selects
  (freelens:workload-status-cards.tsx:76-80, 89-98, 106-120). With charts, it
  shows one ring for each kind, the `PieChart` of the host, under a title that
  opens the list of the kind, an `<a>` with a click and no address
  (freelens:overview-statuses.tsx:45-63), the arcs in the colors that the active
  theme gives the token of each status
  (freelens:overview-workload-status.tsx:46-59, 61-89). Under them it shows the
  events of the namespaces in the compact form of the list of the host: no
  virtual rows, ten rows at most, and in its header the rows shown "of" all of
  them, the number of all a link to the whole list (freelens:events.tsx:58,
  114-147, 175; freelens:workload-events.tsx:25).
- **H5. The `PieChart`.** The extension API exports the charts of the host, the
  `PieChart` among them (freelens:components.ts:75;
  freelens:packages/core/src/renderer/components/chart/index.ts:7-9;
  freelens:pie-chart.tsx:51-118). A chart draws its arcs in a canvas
  (freelens:chart.tsx:93, 249-260), which holds no element that the keyboard
  reaches, and its legend is a row of badges of the host, which are no control
  (freelens:chart.tsx:212-247). New datasets of the same ids, their colors
  included, update the chart in place (freelens:chart.tsx:145-209).
- **H6. The active theme.** `Renderer.Theme.activeTheme` is a computed of mobx
  of the active theme in its variant, whose `colors` are complete, the tokens of
  the file and those of the built-in theme, read in a reaction to follow every
  change of the theme, of its variant and of the accent color
  (freelens:theming.ts:18-31); `colors` holds a value for each token by its
  name, `colorOk`, `colorInfo`, `colorError`, `colorWarning`, `colorVague`,
  `colorTerminated` and `pieChartDefaultColor` among them, as the built-in theme
  gives each variant its own (freelens:freelens.theme.yaml:67-73, 110, 242-248,
  285).
- **H7. The cluster overview of the host.** It lays its parts in a grid at least
  650 px high whose last area holds the issues of the cluster: a panel at least
  350 px high, under a sub header that counts them, "Warnings: N", whose virtual
  `Table` fills the panel and scrolls inside it, the comment of the stylesheet
  saying that the table would otherwise push the page
  (freelens:cluster-overview.module.scss:7-26;
  freelens:cluster-issues.module.scss:7-33;
  freelens:cluster-issues.tsx:172-205).
- **H8. The sidebar.** A click on an item that has children shown expands or
  collapses it and navigates nowhere; an item with none runs its `onClick`
  (freelens:sidebar-item.tsx:36-37, 84-93). An entry of an extension with no
  child navigates to the route of its target on that click, and is active while
  that route is shown
  (freelens:extension-sidebar-item-registrator.injectable.tsx:55-56, 68-83); an
  item with children is active while one of its children is, whatever its own
  target (freelens:sidebar-items.injectable.ts:72-82), and has no pin for the
  favorites, which only a child with no children of its own has
  (freelens:sidebar-item.tsx:105-113); its `orderNumber` orders a child among
  the children of its parent, 9999 when it has none, and entries of one number
  keep the order of their registration (freelens:cluster-page-menu.ts:22-32;
  freelens:extension-sidebar-item-registrator.injectable.tsx:44). The host gives
  the root Workloads a first child, "Overview", with the order 10
  (freelens:workloads-overview-sidebar-item.injectable.tsx:20-26).
- **H9. The header of the list layout.** The list layout of the host puts the
  namespace filter of the host in the header of the list of a namespaced kind,
  and the marks of the failures of its loads and of a cluster that it cannot
  reach in the info of that header, before the customizers of the page, which
  may replace any placeholder of it
  (freelens:kube-object-list-layout.tsx:268-291; freelens:header.tsx:56-90).
  That filter, which the extension API exports (H11), selects the namespaces
  that the frame keeps for every list, the `contextNamespaces` of the frame
  (freelens:namespace-select-filter-model.tsx:119-131;
  freelens:for-namespaced-resources.injectable.ts:40-44), which the list layout
  follows (freelens:kube-object-list-layout.tsx:137-141; SPEC-0004, P19), so a
  filter in the header of a page chooses what a list of that page loads.
- **H10. The search of the host.** A search matches a value that holds its words
  anywhere, whatever their case (freelens:search-matcher.ts:25-32): a search for
  "Healthy" keeps a row whose health is Unhealthy.
- **H11. The components.** The extension API exports the `Spinner`, the
  tooltips, the `Badge`, the charts, the `NamespaceSelectFilter`, the
  `StatusCard`, the `Table` with `TableRow`, `TableHead` and `TableCell`, and
  `WithTooltip` (freelens:components.ts:63-64, 74-75, 145, 153-161, 171, 182).
- **H12. The choice of the user.** The preferences of the root frame show the
  overview style under Personalization, as two tiles, each a label around a
  radio, with the test ids `overview-style-charts` and `overview-style-cards`,
  whose change sets the preference (freelens:overview-style.tsx:59-76).
- **H13. A store that reads by a label.** Each request on its own.
  - The list. A store lists its kind with its `query`
    (freelens:kube-object.store.ts:255, 287), a public getter that gives the
    `limit` of the store alone (:176-184), and the API sends that query with
    the request of the list (freelens:kube-api.ts:115-123, 636-645). The
    `KubeObjectStore` of the extension API is a real class
    (freelens:common-api/k8s-api.ts:173-196), so the getter `query` of a store
    of the extension's own class is reached, and a `labelSelector` that it
    gives goes with the list (H15).
  - The watch. The store watches through `watch` of its API, with no query
    (freelens:kube-object.store.ts:620-625), and `watch` builds its address
    with `this.getWatchUrl(namespace)` (freelens:kube-api.ts:812-818, 834),
    whose query passes through `normalizeQuery` (:524-535, 561-569), which the
    list does not call (:642-643). The `KubeApi` of the extension API is no
    class to extend: it is a function that builds and returns an object of the
    class of the host (freelens:common-api/k8s-api.ts:82-97, 104-109), so the
    object that `new` gives a class that extends it has the prototype of the
    class of the host, and a `getWatchUrl` declared as a method of that
    subclass is never reached. Only an own property of the object, set after
    it is built, takes the place of the method that `watch` calls (H15). The
    extension API builds such an API without registering it, with
    `autoRegister` false (:92-94); it is no instance of a class of the
    extension, so nothing may rest on `instanceof`, or on a method or a field
    of such a class.
  - What the store holds. Every event of the watch goes into the items of the
    store with no filter (freelens:kube-object.store.ts:660, 672-714), the
    filter of a load applying to the loads alone (:316, 385): the store holds
    what its list and its watch ask the cluster for, and nothing in it keeps
    out an object that a watch with no selector would bring.
  - What a load covers. A store of the extension's own class loads the
    namespaces that the frame knows: the accessible namespaces that the user
    set for the cluster in Freelens, else those of the namespace store of the
    host, else those that the host resolved
    (freelens:for-namespaced-resources.injectable.ts:26-39), which are, where
    the list of the namespaces is refused, the namespace of the context of the
    kubeconfig, or none (freelens:cluster-connection.injectable.ts:648-674).
    The load is one request over the whole cluster when the frame knows more
    than one namespace and the user set no accessible namespaces
    (freelens:for-namespaced-resources.injectable.ts:56-59;
    freelens:kube-object.store.ts:250-255); else it is one request for each
    namespace that the frame knows, one where it knows one, and no request
    where it knows none (:284-288), a load that ends with no failure and with
    nothing read.
  - What is followed. A store loaded over the whole cluster is watched only
    while the global watch of the host is enabled, the answer to its review of
    access of `watch` on `*` (freelens:kube-object.store.ts:563-574;
    freelens:cluster-connection.injectable.ts:466-469; SPEC-0004, P34); one
    loaded namespace by namespace is watched in each namespace that it loaded
    (freelens:kube-object.store.ts:563-574).
- **H14. The objects that a store keeps.** A store keeps, for each object of a
  list or of a watch event, an instance of the class of its API, built from the
  object that the cluster sent (freelens:kube-api.ts:595, 610, 621;
  freelens:kube-object.store.ts:714), whose constructor copies every field that
  it is given (freelens:kube-object.ts:99-123). So a class of the extension's
  own whose constructor hands its parent the `apiVersion`, the `kind`, the
  `metadata` and the `status` alone keeps no other field of the object, its
  `spec` included, and one that hands it some fields of the `metadata` keeps
  those alone, so long as the name and the `selfLink`, which the constructor
  asks for, are among them (freelens:kube-object.ts:104-121). The class of the
  host declares the field `spec`, so its key stays on such an object, with no
  value (H15).
- **H15. The selector in the requests, as probed.** A store of the extension's
  own class whose getter `query` gives the `labelSelector`
  `cluster.x-k8s.io/provider`, on an API built with `autoRegister` false whose
  own property `getWatchUrl`, set after the API is built, wraps the method of
  the host and adds the same selector to its query: the frame sent one list,
  `/apis/apps/v1/deployments?labelSelector=cluster.x-k8s.io%2Fprovider`, over
  the whole cluster, and one watch, with `watch=1`, the resource version of
  the list, the same `labelSelector` and `timeoutSeconds=600`, and the log of
  the requests of the API server held both, the list answered 200 and the one
  watch open across every navigation. The store held the four Deployments of
  the nine of the cluster that carry the label, those that `kubectl` listed
  with the same selector. A Deployment made with no label of a provider never
  reached the store; given the label, it joined it, and one whose label was
  taken left it, each about a second after the command returned, the delay of
  the buffer of the store (freelens:kube-object.store.ts:527-532). Of the
  other ways tried, a `getWatchUrl` declared as a method of a class that
  extends the `KubeApi` of the extension API was called no time, the object
  being of the class of the host, and its address carried no selector; and
  the getter `query` of the store gave the selector to the list alone. The API
  of the probe did not replace the API or the store that the host keeps for
  the Deployments, and an object of its store held its `apiVersion`, its
  `kind`, its `status` and, in its `metadata`, its name, its namespace, its
  `uid`, its `resourceVersion`, its `selfLink` and its labels alone: no `spec`,
  no annotation and no managed field (H13, H14).
- **H16. A load that the cluster refuses, as probed.** With an identity that may
  list the Deployments in one namespace and not over the whole cluster, the API
  server answered the list of the store 403. Loaded with a handler of the
  failure, `onLoadFailure`, as the read of one Cluster loads its stores
  (`src/renderer/reads/cluster-namespace-read.ts:653-700`), the promise of
  `loadAll` resolved with an empty array, and the store read loaded and not
  failed, with no item (freelens:kube-object.store.ts:257-279, 333-336): the
  refusal went to the handler alone, an `Error` whose `cause` is the answer of
  the cluster as plain data, a `Status` with its `message`, its `reason`
  `Forbidden` and its `code` 403. Loaded with no handler, the promise resolved
  with nothing, the store read not loaded and failed, and the host logged a
  warning. The host showed no notification, in the frame of the cluster or in
  the root frame, and marked nothing in the header of a list of the host on the
  same page, which showed its rows as for an identity that may read. The console
  held one line for each refused request, which the browser writes, "Failed to
  load resource: the server responded with a status of 403", and nothing of the
  host. No watch followed, the global watch of the host being not enabled for
  that identity (H13).
- **H17. Two pages at a navigation, as probed.** At a navigation from one page
  of the extension to another, by a click on the page or by the navigation of
  the extension API, the effect of the leaving page closed and the effect of the
  arriving page opened in one synchronous run, 0.0 to 0.3 ms apart, in each of
  the 24 navigations of each run. A microtask queued as the first effect closed
  ran after the effect of the second page had opened, 0.5 to 36.9 ms later in
  one run and 0.5 to 37.6 ms in the other, and a zero timeout 2.2 to 42 ms
  later. A read let go by either was found held again in every check and was
  built once, and the API server saw one list and one watch across every
  navigation. The second run of an effect under `React.StrictMode`, in Freelens
  dev, fell in the same run, before the microtask, and the one load was not
  aborted.
- **H18. The overview style across the frames, as probed.** With a page of the
  extension open in the frame of a cluster, a click on the tile of the other
  style in the preferences of the root frame (H12) reached an `observer` of
  that page that calls `getOverviewStyle()` 7 to 11 ms later, in each of the
  four changes of each run, with no load of the frame of the cluster, whose
  module and whose time origin stayed the same (H2).
- **H19. The namespace filter on a page of the extension, and what a store
  keeps, as probed.** The filter in the header of a page of the extension
  chose what the list layout of that page loaded: with one namespace chosen,
  the frame sent the list and the watch of that namespace, the watch over the
  whole cluster ended, and the store read that namespace as loaded (H9). The
  store did not drop the objects of the namespaces that the filter left:
  `items` still held them, as they were when the filter left them and no
  longer followed, a later change of one of them in the cluster never reaching
  its copy, while `contextItems` held the objects of the namespaces chosen
  alone. So what reads the `items` of a store of a list, and neither its
  `contextItems` nor the namespaces that it has loaded, counts objects that
  the filter left (SPEC-0004, P19).
- **H20. The `Available` of a Deployment, as probed.** On Kubernetes `v1.37.0`,
  the Kubernetes of the pins, a Deployment of no replica is written `Available`
  `True`, with the reason `MinimumReplicasAvailable`, in its first status, and
  that status holds no `replicas`, no `readyReplicas`, no `updatedReplicas` and
  no `availableReplicas`, its one count being `terminatingReplicas` 0. One of
  one replica whose Pod no node takes, by a node selector that matches no node,
  is written `Available` `False`, with the reason `MinimumReplicasUnavailable`,
  in its first status, with `unavailableReplicas` 1, and stayed so through the
  45 s that the probe watched, its Pod pending; the probe did not wait for
  `progressDeadlineSeconds`, 600 by default. So an absent
  `status.availableReplicas` is none, and `Available` `True` alone does not tell
  that a Pod of the controller exists.
- **H21. `clusterctl upgrade plan` with no network, as probed.** Run as the
  scripts of the test environment run `clusterctl`, with the local repository
  of the scripts, and again with its proxies set to a closed local port, the
  command ended with no error in less than half a second and printed the four
  providers of the real project, each at `v1.14.4`, under the `v1beta2`
  contract. It wrote nothing: the resource versions of the four objects of the
  inventory and of its definition were the same before and after (C3).
- **H22. A read that the host does not follow, as probed.** With an identity
  that may list and watch the Deployments over the whole cluster, and for
  which the global watch of the host is not enabled, since it may not watch
  every resource, the list with the selector was sent once and answered 200,
  the store held the four Deployments, loaded over the whole cluster with no
  failure, and `subscribe` sent no watch: a Deployment made with the label
  after the load was not in the store 10 s later, while `kubectl` listed it.
  A view tells such a read as SPEC-0004, P34 tells it of a list: a load over
  the whole cluster, `isLoadingAll` of the context of the store, with
  `isGlobalWatchEnabled()` false (H13).
- **C1. The label of a provider.** Every component of the release of a provider,
  its definitions included, carries the label `cluster.x-k8s.io/provider`,
  `cluster-api`, `bootstrap-kubeadm` or `control-plane-kubeadm` (R1.2), and
  `infrastructure-docker` for the development provider
  (test/infrastructure/docker/config/default/kustomization.yaml:5-8);
  `clusterctl` and the operator give it to every component that they install
  (R3.20). The definition of the `Provider` of `clusterctl` carries none
  (providers.yaml:1-15), and the Deployment of the operator none either
  (SPEC-0003, P24). `clusterctl` gives each object of its inventory the label of
  its provider and `clusterctl.cluster.x-k8s.io/core: inventory`
  (components.go:120-138, 559-564); the `Provider` of the fixture of `no-status`
  carries no label (`integration/fixtures/no-status/provider.yaml:1-9`).
- **C2. The inventory of `clusterctl`.** A `Provider` holds `providerName`,
  `type`, `version` and the deprecated `watchedNamespace`, and no status
  (provider_type.go:42, 47, 51, 58; R2.87); its type is the closed set of R2.87,
  which `clusterctl` orders core, bootstrap, control plane, infrastructure,
  IPAM, runtime extension, add-on (provider_type.go:145-164). The value of the
  label of the components of a provider is its manifest label: its name after a
  prefix of its type, `bootstrap-`, `control-plane-`, `infrastructure-`,
  `ipam-`, `runtime-extension-` or `addon-`, and its name alone for the core
  (labels.go:45-62); a `Provider` is named after it, in the namespace of its
  provider (R3.19), and `clusterctl` names an instance by that namespace and
  that label (provider_type.go:72-74).
- **C3. `clusterctl upgrade plan`.** The command of `clusterctl` that this spec
  compares with lists the providers installed: for each contract that the core
  can reach, a table NAME, NAMESPACE, TYPE, CURRENT VERSION, NEXT VERSION
  (upgrade_plan.go:104-123), or that the cluster has none (:99-101). Before it
  lists them it creates the definition of the inventory when it is missing, a
  write, and it reads the release metadata of each provider from its repository
  (R4.99), and it refuses a management cluster without exactly one core provider
  (upgrader.go:113-118). No command of `clusterctl` lists the Clusters:
  `describe cluster` takes one (R4.1).
- **C4. The words of the project.** The book calls the cluster where the
  providers run and the objects of Cluster API are stored the management cluster
  (docs/book/src/reference/glossary.md:355-357), any project that brings it a
  function a provider (:400-407), and the clusters that it provisions workload
  clusters (SPEC-0004, P4).
- **C5. The controllers of the providers.** The controller of each provider runs
  as a Deployment in the namespace of its provider, as `capi-system`,
  `capi-kubeadm-bootstrap-system` and `capi-kubeadm-control-plane-system` (R1.2)
  and `capd-system` for the development provider
  (test/infrastructure/docker/config/default/kustomization.yaml:1), and carries
  the label of its provider (C1), as the probe found the four of the real
  project (H15); the Cluster API Operator writes the `Ready` of its object of a
  provider from the `Available` of that Deployment, with a check of its own,
  and keeps it while the operator is stopped (SPEC-0003, P24; R2.88), so that
  `Ready` copies the condition alone and not the replicas (H20; "What the views
  cannot see", under "Notes and deviations"). The operator's own components
  run in `capi-operator-system`
  (cluster-api-operator:config/default/kustomization.yaml:2) and carry no label
  of a provider (SPEC-0003, P24).

## Design

### Why an overview

The task comes first (kit, `docs/design.md`, "Start from the tasks"). SPEC-0004
gives an operator three things to do with the Clusters: notice the ones that are
not healthy, understand one of them, and find the part that carries it
(SPEC-0004, "A list with its details, and why"). The list of the Clusters
carries the first for the Clusters themselves, one row at a time, which a sort
by a column of state puts worst first (SPEC-0004, P28), and shows of the objects
below a Cluster its counters alone (SPEC-0004, P8); the details carry the
second; the tree carries the third, for one Cluster at a time (SPEC-0005, "Why a
tree"). What none of them carries is the picture of the whole management
cluster: how many objects of each kind are not healthy, and in which Clusters;
which of them fail for the same reason; what is changing across them, and for
how long; and what runs the management cluster, the providers, at which
versions, and whether their controllers run. On a management cluster of hundreds
of Clusters, the list takes a scroll and a reading of every row to count them,
and the tree a Cluster at a time to find a Machine that does not start.

That is the task of an ad hoc view: the picture of a whole domain, and the way
from a summary to the objects behind it, which a list cannot carry (kit,
`docs/design.md`, "Ad hoc views", "When"). The overview is built from the
components of the host (H11): its cards or its charts, as the user chose them
for the overviews of the host (H2 to H5); its list layout, for the Clusters,
which is also how the page reads (H1; P3); its `Table`, which the kit names
among them, for the parts whose rows are no objects of one kind, the groups, the
activities and the providers (kit, `docs/design.md`, "Ad hoc views", "With
what"; SPEC-0005, P9); its badges and its tooltips. It is held to the rules of a
list: every cell one line, no cell empty, every mark from the model of
SPEC-0003, every number a door to the Clusters that it counts, every name a door
to its details. It adds no rule of status: it counts and selects the results of
`statusOf` and `conditionsOf`, and changes no word of them (SPEC-0003, "How a
view uses it").

### The overview beside `clusterctl` and the host

What the overview shows, point by point, beside what `clusterctl` prints and
what the host shows of the same management cluster, so that they can be read
side by side. It was also read against the inventory of the other interfaces for
Cluster API, which SPEC-0001 keeps outside this repository, where they can be
named (SPEC-0001, "Scope").

1. **Every Cluster of the namespaces chosen, at once.** No command of
   `clusterctl` lists the Clusters, and `describe cluster` takes one (C3; R4.1).
   The host lists the Clusters with the printer columns of their definition, the
   status of `Available` among them (R1.10, R7.3).
2. **The health in the words of the project, counted kind by kind,** with the
   exceptions of SPEC-0003: a Cluster whose `Available` is `True` reads Degraded
   while its `ControlPlaneMachinesReady` or its `WorkerMachinesReady` is
   `False`, its control plane is not initialized, its topology fails to
   reconcile, or one of its MachinePools is Unhealthy or Degraded, and an
   unknown value is never Healthy (SPEC-0003, the rule of Cluster, D1). The host
   paints a negative condition at rest as an error (R7.6);
   `clusterctl describe cluster` shows the condition of each of its rows,
   `Available` or `Ready` (R4.22), and counts nothing across the Clusters.
3. **Progress apart from a stall.** A health that an activity in flight holds
   within its threshold is counted apart from one past it, and from one with
   nothing in flight (SPEC-0003, D2, P2); a stale health is counted beside its
   word, never added to the fresh ones without saying so (SPEC-0003,
   "Freshness").
4. **Where, kind by kind, for each Cluster:** how many of its control planes,
   MachineDeployments, MachinePools, MachineSets, Machines and
   MachineHealthChecks need a look, by the words of the model (P5, P6).
   `describe cluster` merges the Machines of one state into one row by default
   (R4.15) and shows one Cluster.
5. **Why, by reason, across the Clusters:** the objects that need a look,
   grouped by their kind, their health and the condition, the status and the
   reason that their health rests on, as the project writes them, with how many
   Clusters each group touches (P8). `clusterctl describe cluster` shows the
   condition of each row of one Cluster (R4.22), and the host lists the objects
   of one kind at a time with the printer columns of their definition (R7.3).
6. **What is changing, since when, and for how long:** each activity in flight
   of each Cluster, with the start that the project wrote, its duration, its
   state, Blocked first, and whether it has lasted past its threshold (P9;
   SPEC-0003, "Activity", P34). `describe cluster` shows how long ago the
   condition of each row changed (R4.27).
7. **The providers:** the kinds that the definitions of each provider serve,
   their versions and their contract labels, the version, the namespace and the
   type that the inventory of `clusterctl` or the objects of the operator
   record, and whether its controller runs, from the availability of its
   Deployment, all of them whatever namespaces the filter selects, but for a
   user refused over the whole cluster, for whom they come from the namespaces
   of the filter (P3, P10); and how many of the Clusters of the namespaces
   loaded it serves (P7, P10). `clusterctl upgrade plan` lists the providers of
   the inventory with their namespace, their type and their version, and reads
   the repositories of the providers for the next ones (C3); the host lists the
   definitions by group (R7.1, R7.2), not by provider.
8. **Every number a door,** to the Clusters that it counts, in the same page,
   and every name to its details, or to its node in the tree of its Cluster (P4,
   P6 to P11); the host opens the list of a kind from its card or its chart
   (H4).
9. **Live,** through the watches of the host, never polled (P13);
   `describe cluster` prints what it read once, and none of its flags follows
   the objects (R4.2).
10. **Every refusal said as one,** with the permission it takes, and never as
    zero (P15; SPEC-0004, P25); `describe cluster` stops on a refused Cluster or
    list, and leaves out a provider object that it may not read (R6.6).
11. **Hundreds of Clusters and thousands of Machines** in numbers that count
    them, groups that name them, and a list of the host that draws only the rows
    in view (P12).

### Where it lives

**P1.** Proposed: the overview is a page of its own, `overview`, registered in
`clusterPages` with the parameters of P2, its component made once and given the
extension from the registration (AGENTS.md, "Renderer Components"). It is titled
"Management Cluster", and its entry is the first child of the root entry
"Cluster API", before "Workload Clusters", text only, with the order 10 and the
entry of the Clusters 20; the root entry keeps the page of the Clusters as its
target (SPEC-0004, P4). The reasons:

- **Room.** The numbers, the parts and the list of the Clusters need the width
  and the height of the page, as the overviews of the host take theirs (H4, H7);
  the details of a Cluster are a drawer of one Cluster (SPEC-0004, P15).
- **An entry of its own.** A click on an entry with children expands or
  collapses it and navigates nowhere (H8), so the root entry, which has
  children, never opens a page by itself: the overview takes a child entry,
  first, as the host gives its Workloads overview the first child of its root
  (H8). The target of the root entry changes nothing that a user sees in 2.1.0:
  an item with children is active while one of its children is, and has no pin
  for the favorites (H8), so it keeps the target of SPEC-0004, P4. It shows on
  every cluster (SPEC-0004, P4), so that the overview says why a cluster has
  nothing to show (P15).
- **The title.** The host already uses "Overview" in the same sidebar, as the
  child of Workloads (H8), and the kit qualifies a title that collides with one
  of the host with the word of its domain (kit, `docs/design.md`, "Navigation").
  The project calls the cluster that the page shows the management cluster (C4),
  as it calls the Clusters workload clusters, which titled the page of the
  Clusters (SPEC-0004, P4; DESIGN.md, "Words").
- **The order.** Two entries of one number keep the order of their registration
  (H8); the numbers say the order whatever the order of the registrations.

It changes one sentence of SPEC-0004, P4, whose root entry has the page of the
Clusters as its one child: it now has two; "Changes to the approved specs" gives
the words that SPEC-0004 gains, and DESIGN.md ("Navigation") says it.

A sketch of the page, with the numbers as cards, 1280 by 900 CSS pixels, on the
fixtures of every state with every namespace selected; the numbers are left as
`n`, since the tables of the tests give them, and the names are cut:

```text
Management Cluster                                        [Namespaces: All]
+ Clusters ----+ + Control planes + + MachineDeploy. + + MachinePools --+
| n   n% hlthy | | n   n% healthy | | n  n% healthy  | | n  n% healthy  |
| [bar]        | | [bar]          | | [bar]          | | [bar]          |
| Healthy    n | | Healthy      n | | Healthy      n | | Healthy      n |
| Unhealthy, i | | ...            | | ...            | | Unknown      n |
+--------------+ +----------------+ +----------------+ +----------------+
+ Machines ----+ + ClusterClasses +
+--------------+ +----------------+
Why (n groups)                       What is changing (n)
Kind      Health     Rests on   Cl.   Cluster   Activity          Since
Machine   Unhealthy  Ready ...   n    ...-mp    Provisioning 4m   10:04
...                                    ...
Providers (5)
Provider               Type            Version  Contract  Controller  Cl.
cluster-api            CoreProvider    N/A      N/A       Not known   n
infrastructure-docker  Infrastructure  v1.14.4  v1beta2   Not known   n
...
Clusters that need a look (n)   [Need a look n] [Unhealthy n] [Degraded n]
  [Unknown n] [Healthy n] [Stale n] [Changing n] [Every Cluster n]   [Search]
Name          Namespace   Where                   Activity  Condition  Status
...-rolling   ...         Machines: 1 Unhealthy   [Rolling] [Degraded] ...
```

### The address of the page

**P2.** Proposed: the page has two parameters, declared in its registration as
the page of the Clusters declares `details` (SPEC-0004, P6):

- `details`: `<namespace>/<name>` of the Cluster whose details are open over the
  overview (P11), read and written as the parameter `details` of the page of the
  Clusters (SPEC-0004, P6, "Notes and deviations"), a value that names no
  Cluster opening the state of an address with no object (DESIGN.md, "The states
  that are not the happy one").
- `show`: what the list of the Clusters shows (P7), one value of a closed form,
  empty for the Clusters that need a look: `all`; `health:` and a word of the
  health of SPEC-0003, `Healthy`, `Degraded`, `Unhealthy` or `Unknown`; `stale`;
  `changing`; `holds:` and a kind of the numbers of P4, `Cluster`,
  `ControlPlane`, `MachineDeployment`, `MachinePool`, `Machine` or
  `ClusterClass`; `reason:` and a group of P8; or `provider:` and the manifest
  label of a provider of P10 (C2). A value of another form shows the Clusters
  that need a look, under the words that the address names no such list, the
  value as written (P15).

A filter that the user chooses writes `show`, and adds an entry to the history
of the frame, so that Back gives the list of before, as a click on a row adds
one with `details` (SPEC-0005, "Notes and deviations", the entries that a
navigation adds). A view that opens the overview passes no parameter with an
empty value, which the history of the host would add a second time (SPEC-0005,
"Notes and deviations", `treeParams`). The host restores neither parameter when
the frame loads again or the cluster connects again (SPEC-0005, H12).

### What the overview reads

| Kind                                                                                                       | Version                                   | Where                                                                                                                             | For                                                                                                                                                                            | Facts                                                                                    |
| ---------------------------------------------------------------------------------------------------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| Cluster                                                                                                    | `v1beta2`                                 | The namespaces of the filter                                                                                                      | Every part: the numbers, what needs a look, the reasons, what is changing, the list                                                                                            | A2, A13; SPEC-0004, P19                                                                  |
| Machine, MachineSet, MachineDeployment, MachinePool, KubeadmControlPlane, MachineHealthCheck, ClusterClass | `v1beta2`                                 | The same                                                                                                                          | The context of the model, as for the page of the Clusters; and their own results, for the numbers, what needs a look and the reasons                                           | SPEC-0004, P1, P19                                                                       |
| A control plane, an infrastructure cluster of a provider                                                   | The version that its contract label gives | The same                                                                                                                          | The parts of a Cluster, the numbers of the control planes, the details                                                                                                         | SPEC-0004, P3                                                                            |
| TenantControlPlane                                                                                         | `kamaji.clastix.io/v1alpha1`              | The same, while the Kamaji extension is enabled                                                                                   | The row Tenant of the details, which the details over the overview show                                                                                                        | SPEC-0028, P16                                                                           |
| The seven kinds of the operator                                                                            | `v1alpha2`                                | In the read of the providers, which every view of the extension shares, over the whole cluster or what that read covers (P3, P20) | `controllers` of the model, in every view, after the Deployments; and the providers of the overview: their versions and the health of their objects                            | SPEC-0003, P14, P24; R1.14, R2.88; C5                                                    |
| Deployment, by the selector of the label `cluster.x-k8s.io/provider`                                       | `apps/v1`                                 | The same read                                                                                                                     | `controllers` of the model, in every view; and the providers of the overview: whether their controllers run. Read of each: the label of its provider and its availability (P3) | Decided by the maintainer on 2026-11-29 (P10) and on 2026-11-30 (P3); C1, C5; H13 to H15 |
| Provider of `clusterctl`                                                                                   | `v1alpha3`                                | The same read, while the overview holds it (P20)                                                                                  | The providers of the overview: their versions, their types and their namespaces                                                                                                | A2; R2.87, R3.19, R6.4; C1, C2                                                           |
| CustomResourceDefinition                                                                                   | `apiextensions.k8s.io/v1`                 | The store of definitions of the host, read alone; one by its name for a reference                                                 | The kinds, the versions and the contract labels of each provider; the version of a reference                                                                                   | R1.16, R7.18; SPEC-0004, P3, P20                                                         |

**P3.** Proposed: the overview reads in two reads, and through nothing else: the
list of the Clusters (P6), through the subscription of one list layout of the
host, as the page of the Clusters reads, which starts as the page mounts and
ends as it unmounts; and the read of the providers, apart from the list, over
the whole cluster, through stores of the extension's own, which the page holds
while it is mounted and shares with every other view of the frame (P20).

- **The list is the read of the Clusters.** Its store is the store of the
  Clusters at `v1beta2`, and its dependent stores are those that the page of the
  Clusters reads, each through one adapter of `PageReads` (SPEC-0004, P19),
  without the seven kinds of the operator, which leave the list of both pages
  for the read of the providers (P20). The list layout is the one part of the
  API that subscribes stores to the namespace filter of the host (H1), the kit
  keeps a list live through the subscription of the list layout of the host
  (kit, `docs/design.md`, "Lists"), and a second subscription of the stores of
  the host would load the same namespaces twice (SPEC-0004, P19). So the
  numbers, what needs a look, the reasons, what is changing and the details read
  the items of the stores that the list subscribes, in the namespaces that each
  has loaded (SPEC-0004, P19). While the page shows a state before the list
  (P15), it reads nothing of the list but the store of definitions, which the
  host keeps itself (SPEC-0004, P19, P20).
- **Never the items that the filter left.** A store of a list keeps in `items`
  the objects of the namespaces that the filter left, as they were when it
  left them, no longer followed, while its `contextItems` hold those of the
  namespaces chosen (H19). The reads of SPEC-0004 already settle it, and the
  overview reads through them and through nothing else: the rows of a list are
  the Clusters of the store in the namespaces that the state of the reads
  counts as loaded (`src/renderer/pages/clusters-page-v1beta2.tsx:267-272`;
  `isLoaded` of `src/common/views/read-state.ts:339`), and the context of the
  model takes from each store its items in those namespaces alone (`readItems`
  of `src/common/views/context.ts:184`; SPEC-0004, P19, and its unit case of
  an object that a store still holds). So, of the overview: the numbers (P4),
  what needs a look (P5), the cell Where and the rows of the list (P6), the
  counts of the filter (P7), the groups of "Why" (P8), the rows of "What is
  changing" (P9) and the Clusters that a provider serves (P10) take their
  objects from that context and from those rows, never from `items` or
  `contextItems` of a store; the details over a page take the source of their
  page, which gives the same objects (P11); a view of one Cluster reads the
  `items` of stores of its own, which hold its namespace alone and follow no
  filter (`src/renderer/reads/cluster-namespace-read.ts:37`; SPEC-0004, P31);
  and the read of the providers reads the `items` of its own stores, which no
  filter narrows, so that nothing of them is ever left behind by one. The
  function that counts for the overview has the unit case of a copy left in
  `items` (Tests).
- **The kinds of the page of the Clusters.** The function that names the stores
  of the page of the Clusters, `pageKinds` of
  `src/renderer/pages/clusters-page-v1beta2.tsx:189-217`, moves to
  `src/renderer/reads/page-stores.ts` and names the stores of both lists, so
  that the two never read different kinds of Cluster API. The seven kinds of the
  operator leave it, and `CONTEXT_KINDS` of
  `src/renderer/reads/page-stores.ts:47-56` with it, in both pages (P20). The
  TenantControlPlanes join it with the third pull request of SPEC-0028, the
  tenant (SPEC-0028, P16; "Notes and deviations"). The definitions of the kinds
  of a provider that the references name are read as SPEC-0004, P3 reads them.
- **The read of the providers.** The objects that tell the providers live in the
  namespaces of the providers (C5; R1.2, R3.19), which a user who selects the
  namespaces of some Clusters in the filter leaves out; read in the namespaces
  of the filter, the part of the providers would show no version and no
  controller on the common case. So `ProvidersRead`, in
  `src/renderer/reads/providers-read.ts`, reads them over the whole cluster,
  whatever the filter selects, and, where the cluster refuses that, in the
  namespaces that the user may read ("Its state", below), through stores of the
  extension's own, built and read as the read of one Cluster builds and reads
  its stores (SPEC-0004, P31;
  `src/renderer/reads/cluster-namespace-read.ts:622-630, 653-700`): one store
  for each kind, built in the effect of the first view that holds the read and
  never registered, so that the store that the host returns for that API stays
  its own; for each, one `loadAll`, given the handler of its failure, then,
  after the second load that a refusal over the whole cluster calls for ("Its
  state", below), its `subscribe`, under one `AbortController` of the read,
  which the read aborts as the last view lets it go (P20). The stores are:
  - the `Provider` of `clusterctl`, a model of its own in
    `src/renderer/api/context/context-models.ts`, at
    `clusterctl.cluster.x-k8s.io/v1alpha3`, its one version (R1, the table),
    with `providerName`, `type` and `version` typed from its schema and no
    status (C2; R2.87), and not in `customResources`, since it has no page
    (SPEC-0004, P1), its store built with the API that the host registered for
    it, with no label selector: every object of the kind is an entry of the
    inventory (C2), and the one of the fixtures carries no label (C1), which a
    selector would leave out; it is read only while the overview, or the page of
    the providers of SPEC-0016, holds the read, since no other view shows the
    inventory (P20);
  - the seven kinds of the operator, with their models and the APIs that the
    host registered for them, with no label selector, every object of them
    standing for a provider (R2.88; SPEC-0003, P14);
  - the Deployments, which the maintainer decided on 2026-11-29 that the
    overview reads (P10), through a model, an API and a store of the
    extension's own, as proposed here:
    - the model, `ProviderDeployment`, at `apps/v1`, whose constructor hands
      its parent the `apiVersion`, the `kind`, of the `metadata` the name, the
      namespace, the `uid`, the `resourceVersion`, the `selfLink` that the
      class of the host asks for (freelens:kube-object.ts:99-123) and the
      labels, and of the `status` the condition `Available` of
      `status.conditions`, with its status, its reason and its
      `lastTransitionTime`, and the counts of its replicas, and nothing else
      (H14). So no object of its store keeps its `spec`, the template of its
      Pods included, nor its annotations, since the one that `kubectl apply`
      writes holds the whole object that was applied, that template included
      (SPEC-0005, P20), nor its managed fields, nor a condition other than
      `Available`, as the probe read of an object built so (H15);
    - the API, built with the `KubeApi` of the extension API and
      `autoRegister` false, and given, once it is built, an own property
      `getWatchUrl` that calls the method of the host with the label selector
      `cluster.x-k8s.io/provider` added to its query, which keeps the
      Deployments that carry the label whatever its value. A method declared
      on a class that extends that `KubeApi` would never be called, the object
      being of the class of the host (H13, H15), so the module declares none;
    - the store, of a class that extends the `KubeObjectStore` of the
      extension API, whose getter `query` gives the same selector to its list
      (H13, H15).

    So the list and the watch both carry the selector, as the probe read them
    in the requests of the frame and in the log of the API server, and no
    Deployment without the label reaches the store (H15): the rule has no
    fallback. No rule of this spec lists or watches every Deployment, as
    decided under the delegation for M1 on 2026-11-30, which reads so the
    decision of 2026-11-29 ("Notes and deviations"); a watch of every
    Deployment would take a decision of the maintainer of its own. The stub of
    the SDK that the unit tests use builds its `KubeApi` as a class of its own
    today (`test/freelens-extensions.ts:985-989`), under which a selector given
    by a method of a subclass would pass a unit case and never reach the host:
    the first pull request makes the stub build its `KubeApi` as the host does,
    a function that returns an object of another class, so that the unit case of
    the API of the read fails when the selector is given in a way that the host
    would not call (Tests).

    Of a Deployment, one list holds in every part of this spec. Kept: its
    name, its namespace, its `uid`, its `resourceVersion`, its `selfLink` and
    its labels, and of its status the condition `Available` and the counts of
    its replicas. Read: the label of its provider and its availability (P10).
    Shown: its name and its namespace, the provider and the availability. The
    name and the namespace are the identity of the object read, which the
    decision of 2026-11-29 covers, as decided under the delegation for M1 on
    2026-11-30 and as SPEC-0028 records the same for the TenantControlPlanes
    ("Notes and deviations").
- **What the read covers.** Each store loads every namespace that the frame
  knows, the `allNamespaces` of the context of a store of the extension's own
  class (H1), and the read records, for each store, how the host made that
  load, from that context as the load starts and from the namespaces that the
  store says it loaded as it ends, as the reads of a page do
  (`src/renderer/reads/page-reads.ts:13-15`; H13):
  - over the whole cluster, in one request: where the frame knows more than
    one namespace and the user set no accessible namespaces, the case of a
    user who may list the namespaces;
  - namespace by namespace, and in which: where the user set accessible
    namespaces for the cluster in Freelens, those; and where the frame knows
    one namespace alone, as for a user who may not list the namespaces and
    whose kubeconfig names one in its context, that one;
  - over none: where the frame knows no namespace, as for a user who may not
    list them and whose context names none; no request is sent, and the load
    ends with no failure and with nothing read;
  - in the namespaces of the filter, after a refusal over the whole cluster:
    the second load of "Its state" (below), namespace by namespace, in those
    namespaces, and which.

  When the namespaces that the frame knows change while the read runs, as a user
  sets the accessible namespaces of the cluster, each source that was not read
  over the whole cluster, nor refused there, is read again in those known now,
  what was read standing until that load ends. A source read over the whole
  cluster needs no other load, and one refused there follows the filter ("Its
  state", below).

  A read that did not cover the whole cluster is never taken for one that
  did: what it holds counts (P20), and what it did not cover is not known,
  never available. Whenever a source of the read did not cover the whole
  cluster, the part of the providers of the overview says so, names the
  namespaces that were read, or that none was, and gives the permission that
  would cover the rest: `list` and `watch` on its resources over the whole
  cluster and, since the host reads over the whole cluster only where it
  knows the namespaces, `list` on `namespaces`; the line of the details says
  the same (P10, P15, P20). So "Not known" never stands with no reason: the
  maintainer decided on 2026-11-29 that it comes with the permission that it
  needs. A store loaded over the whole cluster is watched only while the
  global watch of the host is enabled, and one loaded namespace by namespace
  in each namespace that it loaded (H13); what the views say of a read that
  is not followed is in P20. The read starts only once the store of
  definitions says that the cluster serves the Clusters at `v1beta2`, the one
  state in which a view evaluates the model (SPEC-0004, P20), and with the
  stores of the kinds that the cluster serves alone: a kind that it does not
  serve, as the `Provider` of `clusterctl` where the operator alone installed
  the providers, or the kinds of the operator where `clusterctl` did (R1.14),
  has no store, is no refusal and gives no notice (P15).
- **Its state.** `ProvidersRead` keeps a state of its own, folded by the reducer
  of the reads, as the read of one Cluster keeps one
  (`src/renderer/reads/cluster-namespace-read.ts:287`;
  `src/common/views/read-state.ts`), so that a refusal or a failure of its loads
  holds back the part of the providers and the availability of the controllers,
  and never the list, its header or another part: its stores are no dependent
  stores of the list, whose failures the host marks in the header of the list
  (freelens:kube-object-list-layout.tsx:146-153, 163-184, 285; SPEC-0004, P26),
  and for them the host shows no notice of its own and marks nothing, as the
  probe saw (H16). The read knows a refusal from the handler of the failure of
  its load alone, which every load of it is given: with a handler, the promise
  of a refused load resolves with an empty array and the store reads loaded and
  not failed, so that neither tells a refusal from a kind with no object, while
  the handler receives an `Error` whose `cause` is the answer of the cluster:
  its `message`, its `reason` and its `code`, 403 for a refusal, from which
  alone the read tells one, never from `isLoaded`, from `failedLoading`, from
  the promise or from the text of a message (H16; SPEC-0004, P25). A load with
  no handler, which leaves the store failed and a warning of the host in the
  console, is never made. `KindFeeds` gains `inventory`, for the `Provider`, and
  `deployments`, for the Deployments, beside `controllers`, for the kinds of the
  operator. A refusal is said in the part of the providers as a refusal, never
  as Restricted and never as none, with the message of the answer and the
  permission: `list` and `watch` on `providers` of
  `clusterctl.cluster.x-k8s.io`, on the kinds of `operator.cluster.x-k8s.io`, or
  on `deployments` of `apps`, over the whole cluster, with `list` on
  `namespaces`, without which the host reads over the whole cluster nowhere
  (above); and the part says what a user may be granted to see it: those
  permissions over the whole cluster, or, where the user set accessible
  namespaces for the cluster in Freelens, in every one of them, the namespaces
  of the providers among them, since the host then reads namespace by namespace
  and names no namespace in a failure (H13; SPEC-0004, P25). A load over the
  whole cluster that the cluster refuses is followed by a second load of the
  same store, with the same selector, the same API and the same fields kept, in
  the namespaces that the user may read, as decided under the delegation for M1
  on 2026-11-30 and 2026-12-01 ("Notes and deviations"): the accessible
  namespaces of the cluster where the user set them, which the first load
  already reads namespace by namespace (above), so that no refusal over the
  whole cluster comes with them; else the namespaces of the filter, the
  `contextNamespaces` of the context of the store (H1), given to `loadAll` with
  the handler. The host reads them namespace by namespace, calls the handler for
  each namespace that it refuses, and keeps what the others gave
  (freelens:kube-object.store.ts:284-313); the read subscribes the store after
  that load, so that it follows each namespace that it loaded (H13). Where the
  filter selects every namespace that the frame knows, the host would read them
  over the whole cluster in one request again
  (freelens:for-namespaced-resources.injectable.ts:56-59): no second load is
  made, and the source stays refused, as the page of the Clusters gives no mark
  today with that filter, its kinds of the operator then read over the whole
  cluster (SPEC-0004, P2, P34). At each change of the filter the read lets go
  the watches of the second load, loads the namespaces now selected and
  subscribes again, what it held standing until that load ends; and it gives the
  views the objects of the namespaces that its last load reached alone, never
  the whole `items` of the store, which keeps those of the namespaces that the
  filter left, as they were (H19). `controllers` come from what that load holds,
  and the cover of the read names the namespaces that it reached (above). A
  store of the read whose load was refused or failed, over the whole cluster
  with no second load, or in a namespace of the second load, is held back whole
  and alone, as SPEC-0004, P25 holds back a kind that could not be read, and as
  the page of the Clusters holds back today a kind of the operator refused in a
  namespace of the filter, the other kinds still giving their controllers
  (`src/common/views/context.ts:265-271`): a kind of the operator that is
  refused is held back alone, and the other kinds and the Deployments still
  give theirs (P20).
  So no user loses a mark Controller not available that the page of the Clusters
  gives today: a user who may read the kinds of the operator, or the
  Deployments, in the namespace of a provider alone gets the mark with that
  namespace selected, as before, followed, and every other user gets it from the
  whole cluster. What the decision accepts for that user: the mark depends again
  on the namespaces selected, and the cover of the read, which follows the
  filter, says so. P20 says what the other views say of the same refusal.
- **The model.** The context of the overview gives the model `controllers` from
  the read of the providers, as the context of every other view does, by the
  decision of 2026-11-30 below, and from the Deployments first, as P10
  proposes (SPEC-0003, P24, as amended by this spec). P20 says how each view
  takes it, what it shows until the first loads of that read have ended, and
  what `controllers` is when a source of it is refused, fails or is not
  followed.
- **The definitions.** From the store of definitions of the host, read and never
  subscribed (SPEC-0004, P19): every definition, its group, its kind, its served
  and its storage versions, and its labels (R7.18), the label of its provider
  and its contract labels among them (C1; R1.16, R1.17). For a user who may not
  list them, the APIs that the host registers from the discovery of the cluster,
  looked up with no request, which carry no label (SPEC-0004, P20; SPEC-0028,
  P16; R6.5).
- **The source of the mounted page.** The overview publishes its reads as the
  source of the mounted page while it is mounted, as the page of the Clusters
  does (`src/renderer/reads/cluster-source.ts:23-57`; SPEC-0004, P16, P31): they
  hold every kind that the details of a Cluster read, so the details over the
  overview (P11), and the panel in the details of the host, take them when they
  cover the namespace of the Cluster. The `controllers` of every source come
  from the one read of the providers of the frame (P20).

Decided by the maintainer on 2026-11-30, in answer to the question that the
revision of this draft left here, whether the other views also read the
Deployments of the providers through the same read: yes, on every view. The page
of the Clusters and its details (SPEC-0004), the panel in the details of the
host, and the tree of a Cluster (SPEC-0005) take `controllers` from the same
read of the providers, as the overview does, so that the mark Controller not
available of SPEC-0003 reads the same on every view. That the Deployments come
first, before the `Ready` of an object of the operator, is not part of the
decision: P10 proposes it. It amends SPEC-0004, P2, whose views took
`controllers` from the objects of the operator alone, in the namespaces of the
filter, and what SPEC-0004, P31 and SPEC-0005 say of a view of one Cluster,
which did not read them ("Changes to the approved specs"). What the decision
asks of each view is proposed in P20, for the approval to confirm or reopen.

The reasons: the views of M1 are live (ROADMAP.md, M1); the reads of SPEC-0004
say every refusal and every failure of a load (SPEC-0004, P25), a list that the
host reads once and does not follow (SPEC-0004, P34) and the marks of the host
in the header of the list (SPEC-0004, P26), which the overview keeps whole for
its list; and the extension reads through the connection of the host (kit,
`docs/safety.md`, "Reading"). The permissions are those of the page of the
Clusters, and those of the read of the providers, which every view makes (P20):
`list` and `watch`, over the whole cluster, on the kinds of
`operator.cluster.x-k8s.io` and on `deployments` of `apps`, and, for the
overview and the page of the providers (SPEC-0016, P13), on `providers` of
`clusterctl.cluster.x-k8s.io` (R6.4), which no other view asks for (P20);
`docs/permissions.md` says so.
When the user goes from the overview to the page of the Clusters, the
host loads the namespaces of the filter again for the stores of that page, as it
does between any two of its lists, since the layout subscribes as it mounts and
lets go as it unmounts (SPEC-0004, P19); the read of the providers stays, since
the page of the Clusters holds it too (P20).

### The read of the providers, in every view

**P20.** Proposed, as what the decision of 2026-11-30 asks of the views, from
the code of the extension on `main`:

- **One read for the frame of a cluster.** `ProvidersRead` is one object for the
  frame of a cluster, shared by every view of the extension that is mounted in
  it, built with the first view that needs it and released with the last, and
  never one for each view. `src/renderer/reads/providers-read.ts` keeps it in a
  variable of its module, as `src/renderer/reads/frame-context.ts:23-29` keeps
  the one store of the context of the frame and
  `src/renderer/reads/cluster-source.ts:32-46` the source of the mounted page,
  and exports one function for an effect of a view: it takes the read, building
  its stores and starting their loads when no view holds it, and returns the
  function that lets it go, as `publishPageSource` and `start` of the read of
  one Cluster return theirs (`src/renderer/reads/cluster-source.ts:35-41`;
  `src/renderer/reads/cluster-namespace-read.ts:653`). The reasons: what it
  reads depends on no view, on no Cluster and on no filter, so one read answers
  them all; several views are mounted at once in a frame, a page with the
  details over it, or the panel in the details of the host over any page, and a
  read for each would list and watch the same objects two or three times over
  the whole cluster; and two reads can differ for an instant, a mark showing in
  the details and not in the row under them, where the decision asks for one
  mark on every view.
- **Who holds it.** Three effects, and no other code: that of the page of the
  Clusters, beside those that follow its filter and publish its source
  (`src/renderer/pages/clusters-page-v1beta2.tsx:528-534`); that of the overview
  (P3); and `start` of `ClusterNamespaceRead`
  (`src/renderer/reads/cluster-namespace-read.ts:653-665`), which the tree of a
  Cluster runs (`src/renderer/pages/cluster-tree-page.tsx:561, 586`), and so
  does a view of one Cluster that reads through stores of its own
  (`OwnClusterView` of
  `src/renderer/details/cluster-details-v1beta2.tsx:1255-1261`): the details
  opened by their address on a namespace that the filter leaves out, and the
  panel in the details of the host while no page of the extension covers its
  namespace (SPEC-0004, P16, P31). The details opened over a page hold nothing
  themselves: they are a child of their page and take its source
  (`SourcedClusterView`, :1266-1272;
  `src/renderer/details/cluster-details-drawer.tsx:41`), whose page holds the
  read; the details of a node of the tree take the source of the tree
  (`src/renderer/details/tree-details-drawer.tsx:70`); and the panel in the
  details of the host takes the source of the mounted page while that covers its
  namespace, and otherwise a read of its own Cluster, whose `start` holds the
  read of the providers (:1266-1272, 1286). The last holder lets the read go at
  the end of the task in which it unmounts, and not within it: the function that
  an effect returns queues a microtask, which lets the read go only if no view
  holds it then. The probe found the effects of two pages of the extension at a
  navigation, and the two runs of an effect under `React.StrictMode` in Freelens
  dev (`src/renderer/reads/cluster-namespace-read.ts:33-35`), within one
  synchronous run, the microtask queued at the first close running after the
  second effect had opened, in every navigation that it tried, with the read
  built once and one list and one watch across them all (H17). So the rule has
  no fallback. Of the two ways that the probe tried, a microtask and a zero
  timeout, which both kept the read, the read takes the microtask: it runs as
  that synchronous run ends and before any other task, so that no event of a
  watch is handled meanwhile for a read that no view holds, and the read
  outlives its last holder by no more than that run; it depends on no timer,
  whose delay the probe saw reach 42 ms where the microtask took at most 37.6 ms
  (H17); and a unit case reaches it by awaiting a promise, with no fake timer. A
  holder says what it needs: every view the Deployments and the kinds of the
  operator, and the overview and the page of the providers (SPEC-0016, P13) the
  `Provider` of `clusterctl` too, whose store starts as the first of them takes
  the read and stops alone as the last lets go, as a
  store of the read of one Cluster starts and stops alone
  (`src/renderer/reads/cluster-namespace-read.ts:17-22, 694-711`). So no view
  but these two asks for the permission on the inventory, or shows a refusal of
  it.
- **How a context takes it.** `ContextObjects` of `src/common/views/context.ts`
  loses `operator`, the objects of the operator in the namespaces of the filter,
  and gains what the read of the providers holds, as plain data: its
  Deployments, its objects of the operator and the state of its loads.
  `controllersOf` (`src/common/views/context.ts:253-290`) computes `controllers`
  from them by the rules of P10, the Deployments of a provider first, else the
  `Ready` of its object of the operator, a pure function of the folder of the
  views as today. Every source gives them in the same way: `objects()` of the
  source of a page
  (`src/renderer/pages/clusters-page-v1beta2.tsx:228-241, 325-327`) and
  `objects()` of the read of one Cluster, which gives no kind of the operator
  today (`src/renderer/reads/cluster-namespace-read.ts:461-475`). So the
  `controllers` of a list, of the details over it, of the panel in the details
  of the host and of the tree are one value with one version, the version that
  keys the results of the model (`contextKeyOf` of
  `src/common/views/context.ts:445-457`).
- **While it loads.** Until the first load of every store of the read that tells
  the controllers, those of the Deployments and of the kinds of the operator
  that the cluster serves, has ended, with or without a failure, `controllers`
  is not given yet, and no view marks an object without it. What waits
  depends on what the view computes from its first results:
  - **The lists do not wait for the read.** The rows of the page of the
    Clusters show at once, and those of the list of the overview once the
    first pass of the evaluation of the Machines has ended, the list showing
    the spinner of the host and no row until then (P12), with their names and
    the columns of the domain, and the marks that take `controllers` show the
    spinner of the host in their place, never a mark computed without it, as
    they do today while a kind of the operator loads
    (`src/common/views/context.ts:249-251, 679-682, 941-944`; DESIGN.md, "The
    status model in lists and details"). Those are the marks of every object
    of the views, since a provider serves every kind that they show
    (SPEC-0003, P24, the table). Nothing of a list is computed once from its
    first results: its rows, its sort, its counts and its filter follow each
    result as it comes, on the overview at the end of the pass that took it
    (P12).
  - **The tree waits.** Decided under the delegation for M1 on 2026-11-30
    ("Notes and deviations"): the page of the tree shows no row before the first
    loads of the stores of the read of the providers that tell the
    controllers have ended, the second load that follows a refusal over the
    whole cluster among them (P3), beside its own first loads, the spinner of
    the host standing in the place of the tree until then (SPEC-0005, P13, P19).
    The tree computes its expansion at first once, from the results of its
    nodes, and after it a change of state expands nothing (SPEC-0005, P13;
    `firstExpansion` and `rowsStateOf` of
    `src/common/views/tree-rows.ts:206-230, 248-256`); a result that still waits
    for an input needs no look (:182), and every node waits while `controllers`
    is not given (`src/common/views/cluster-tree.ts:1921, 2002-2028`). Shown on
    its own first loads alone, as today
    (`src/renderer/pages/cluster-tree-page.tsx:588`;
    `src/renderer/reads/cluster-namespace-read.ts:560-569`), a tree whose read
    of the providers ended last would compute that expansion while every result
    waits, and open with the Cluster alone expanded, for good, an Unhealthy
    Machine under collapsed nodes. So `firstLoadsEnded` of the read of one
    Cluster counts those loads of the read of the providers too, and the
    expansion is computed then, once, as P13 says. It amends SPEC-0005, P13
    ("Changes to the approved specs").
  - **A refusal ends at once.** A load that the cluster refuses, or that
    fails, has ended as its handler is called (H16), and a refusal over the
    whole cluster as the second load that follows it ends, refused, failed or
    not (P3): no user waits for a read that was refused, and the tree of a user
    who may not read the Deployments shows as soon as its own loads and that
    refusal, with its second load, have come. At a change of the filter, the
    second load that follows changes the marks as it ends, and the tree, whose
    expansion is computed, waits for nothing. A view that
    mounts while another holds the read finds its loads ended, and waits for
    nothing more.
  - **What else is computed once.** Every view was read for what it computes
    once from its first results. The tree computes one thing more once, in the
    first render of its rows: it shows the node that its address names, the
    nodes above it expanded, and scrolls to it
    (`src/renderer/pages/cluster-tree-page.tsx:377-394`); it finds that node by
    its identity and reads no result, and it runs in the render that the rule
    above delays, so it holds. Nothing else is: the counts of a node (SPEC-0005,
    P11), the numbers of a panel (P4) and the counts of the filter (P7) show the
    spinner while a result that they count waits, and count it when it comes;
    the sort at first of the list of the overview is a prop of the table, which
    the host applies at every render (P6); the groups of "Why" and the rows of
    "What is changing" are computed for each change of the results (P8, P9,
    P12); a value of `show` is told by its form, never by whether a result holds
    its group yet (P2), and a value of `details` that names no Cluster says so
    only once its namespace was read (SPEC-0004, P25); a door moves the focus at
    its click (P14); and no view selects a row, opens a node or freezes a count
    at its mount.
- **What a mark comes from.** A mark Controller not available comes from what
  the read holds: an object of a provider that was read and is not available
  (P10), whether the host follows that read or not, and whether the read
  covered the whole cluster or some namespaces, as SPEC-0004, P2 gives the
  mark today from any namespace that was read
  (`src/common/views/context.ts:253-290`). So no mark is held back because
  the read is not followed, or because it covered some namespaces alone.
  What the read did not cover is never taken as available: a provider that
  no object read answers for is noted as not known, and marks nothing
  (SPEC-0003, P24; `src/common/status/freshness.ts:172-193`).
- **A source that could not be read.** Only a load that failed or was refused
  holds back what it would have given, as SPEC-0004, P25 says of every kind: the
  Deployments, or a kind of the operator, failed over the whole cluster, or
  refused there where no second load follows (P3), or refused or failed in some
  namespaces where the host reads them namespace by namespace, the second load
  that follows a refusal among them, which the view cannot tell from the others,
  since the store names no namespace in a failure (H13; SPEC-0004, P25). That
  store is held back whole and alone, as decided under the delegation for M1 on
  2026-12-01 ("Notes and deviations"): a kind of the operator that is refused or
  that failed is held back alone, and the other kinds and the Deployments still
  give their controllers, as `controllersOf` holds back each kind alone today
  (`src/common/views/context.ts:265-271`), so that a user granted some kinds of
  the operator in a namespace keeps the marks that they give. `controllers` is
  given with what the other stores hold, empty when they hold nothing, in the
  state that `controllersOf` calls held; the model notes each controller that
  it does not know, and marks nothing. It is what SPEC-0004 says
  today of the kinds of the operator when they are refused: the page gives a
  kind of the context that could not be read to no Cluster of its load, and
  names what is noted because of it (SPEC-0004, P25, "Partial"). The `Ready` of
  an object of the operator still gives the controller of its provider while the
  Deployments are held back, since the read that it comes from did end (P10). A
  source held back is read again when a view takes the read anew, a page that
  mounts or a view of one Cluster that opens, and at the refresh of the tree,
  which asks again in the same way for the definitions whose read failed
  (SPEC-0005, P23; `src/renderer/reads/cluster-namespace-read.ts:42-43,
  719-720`); it stays held back until a read of it ends with no failure
  (SPEC-0004, P25).
- **A read that is not followed.** Where the host loads a source of the read
  over the whole cluster and its global watch is not enabled, nothing follows
  what the read holds (H13, H22; SPEC-0004, P34): the case of a user who may
  list over the whole cluster and may not watch every resource of the core
  group. The marks stay: `controllers` is given from what was read, and an
  object of a provider that was read not available carries the mark, which
  is never held back for that reason alone. The views say that the read was
  made once, at its time, and is not followed, in the words and in the
  places of SPEC-0004, P34: over the list of the page of the Clusters and of
  the overview, and over the tree, among their notices, that the controllers
  of the providers were read once over the whole cluster, at that time, and
  are not followed, in one notice with that of the list where the list is
  not followed either; in the part of the providers of the overview (P15);
  in the tooltip of the mark and beside the cause in the details, the time
  of the read; and in the line of the details (below). A mark from such a
  read can outlive its cause, and an object can lack a mark whose cause came
  after the read: the words and the time say so, as SPEC-0004, P34 says it
  of the rows of a list. A source that is not followed is read again as a
  source held back is, when a view takes the read anew and at the refresh of
  the tree; what was read stays, with its marks, until the new read ends,
  and the time is then the time of that read.
- **What each view shows, and where it is said.** A refusal is never shown as an
  absence (kit, `docs/design.md`, "States that are not the happy one"), and the
  page states the message of each answer and the permission that it takes
  (SPEC-0004, P25). The views say a refusal where the mark would stand, and
  put no notice over a list or over a tree for it; they say a read that is
  not followed where SPEC-0004, P34 says it of a list; and they say what a
  read did not cover with the permission that would cover it (P3):

  | View                                                                                              | A source refused or failed                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | A source not followed                                                                                                                                                                                               | A source that did not cover the whole cluster                                                                                                                                                                                                                                                                                                             |
  | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | The overview                                                                                      | The part of the providers with what the read holds, and "Not known" in its column Controller for a provider that no source answers for, with the reason (P10); over its table, the notice of each source: the message of the answer, the permission, and what a user may be granted (P3, P15); every other part as with the grant                                                                                                                                                              | The part of the providers with what was read, and over its table that it was read once, at its time, and is not followed (P15); its list with its marks, under the notice of the row below                          | The part of the providers with what was read, and over its table which namespaces were read, or that none was, and the permission that covers the rest, and, where the read of the namespaces of the filter followed a refusal over the whole cluster, that refusal with the message of the answer (P3, P15); "Not known" with that reason for the others |
  | The page of the Clusters, and the list of the overview                                            | Every row, with every cell and every mark but Controller not available; no notice over the list and no mark of the host in its header for it, since the stores of the read are no dependent stores of a list (P3; H16). Said in the details of each Cluster                                                                                                                                                                                                                                    | Every row with its marks, Controller not available among them, from what was read; over the list, the notice of SPEC-0004, P34 for the controllers, with the time of the read; that time in the tooltip of the mark | Every row with its marks, from what was read; no notice over the list. Said in the details of each Cluster                                                                                                                                                                                                                                                |
  | The details of a Cluster: over a page, by their address, and the panel in the details of the host | The whole details; among the notes of the model, for each provider of the Cluster and of its parts that `controllers` does not hold, that the availability of its controller is not known (`noteWords` of `src/common/views/cluster-details.ts:306-307`); after those notes, one line, once: which read could not be made, the message of the answer as the cluster wrote it, and the permission, `list` and `watch` on `deployments` of `apps` or on the kinds of `operator.cluster.x-k8s.io` | The whole details, the cause next to the health with the time of the read; after the notes, the line: that the controllers of the providers were read once, at that time, and are not followed                      | The whole details, with those notes; after them, the line: which namespaces the read covered, or that it covered none, and the permission that covers the rest, with the refusal over the whole cluster that a read of the namespaces of the filter followed                                                                                              |
  | The tree of a Cluster                                                                             | Every node, with every cell and every mark but Controller not available; no notice over the tree for it. In the details of a node, the same notes and the same line                                                                                                                                                                                                                                                                                                                            | Every node with its marks; among the notices of the tree, the same notice as over a list; in the details of a node, the same line                                                                                   | Every node with its marks, from what was read; in the details of a node, the same notes and the same line                                                                                                                                                                                                                                                 |

  The reasons for no notice over a list for a refusal: the refusal takes no row
  and changes no cell, while the notices of SPEC-0004, P25 stand over a list
  for a read that leaves rows out or makes them read Unknown; it is the
  standing state of a user whose rights stop at the namespaces of their
  Clusters, for whom the page of the Clusters is built, and a notice on every
  page at every mount would teach that user to pass over the notices that do
  concern the rows; and SPEC-0004, P2 already leaves the commonest lack of
  that knowledge, a provider whose object of the operator the filter leaves
  out, or that `clusterctl` installed, to the note of the model alone. So the
  kinds of the operator, which today give the notice of Partial over the list
  of the Clusters when they are refused in a namespace of the filter
  (SPEC-0004, P25; `FEEDS_WORDS` of `src/common/views/read-state.ts:450`),
  give it no longer: they are no kinds of the list ("Changes to the approved
  specs"). A read that is not followed has its notice over the list and the
  tree, since there the marks that the rows carry may be out of date, and the
  user must read it where the marks are, as for the rows of a list (SPEC-0004,
  P34). A read that did not cover the whole cluster has none: what it read
  is followed, and what it did not read gives no mark.

  What changes for a user, and what it gives up, said plainly:
  - A user who opens no details reads nowhere on the page of the Clusters or
    in the tree that the controllers could not be read. The absence of the
    mark says nothing there either way, as today on a management cluster that
    `clusterctl` installed, and the overview and the details say it. It
    departs from the kit, whose every page names what the user cannot read
    and the permission that it takes (kit, `docs/design.md`, "States that are
    not the happy one"), on the page of the Clusters and on the tree;
    DESIGN.md records it.
  - A user who may not list the kinds of the operator over the whole cluster,
    and may list them in the namespace of a provider. Before: with that
    namespace selected in the filter, the page of the Clusters read the objects
    of the operator there, followed, and gave the mark from them (SPEC-0004,
    P2). Now the same mark, with the same namespace selected: the read over the
    whole cluster is refused, and its second load reads the namespaces of the
    filter, that of the provider among them, with the same selector and the same
    fields, and follows them (P3). The overview and the details say the refusal
    over the whole cluster, the namespaces that the read reached and the
    permission that covers the rest; the accessible namespaces of the cluster,
    set in Freelens with the namespace of the provider among them and the read
    granted in every one of them, give the mark whatever the filter selects.
    With every namespace selected, the host reads over the whole cluster again
    and no mark comes, as on the page of the Clusters today.
  - A user who may list them over the whole cluster and may not watch every
    resource of the core group. Before: the mark from the namespaces of the
    filter, followed where the filter left a namespace out, and read once
    where it selected every namespace (SPEC-0004, P34). Now: the mark from
    the whole cluster whatever the filter selects, read once, with the
    notice and the time above.
  - Every other user gains: the mark covers every provider whatever the
    filter selects, and the providers that `clusterctl` installed, which the
    objects of the operator never told.
- **Never a missing view.** The read of the providers gives no state to a page:
  Restricted and Failed are states of the read of the Clusters alone (SPEC-0004,
  P25), and a view whose read of the providers was refused draws whole, with its
  marks, as soon as that read has ended.
- **The tooltip of the mark.** The mark Controller not available keeps, in every
  view, the words that the page of the Clusters gives it: in a list the word
  "stale" after the health, its tooltip naming the cause, its provider and when
  it began, and in the details the cause next to the health (SPEC-0004, P12;
  `causeOf` of `src/common/views/cluster-cells.ts:410-425`), and adds after the
  provider the reason that the mark carries (P10): the reason that the cluster
  wrote, or that no replica runs, as "Controller not available, cluster-api: no
  replica runs". It names no view: no view lacks the read that it comes from.
  From a read that is not followed, the tooltip and the cause in the details add
  when it was read, as "read once at 10:04, not followed", the time in the date
  component of the host.
- **The permissions.** `docs/permissions.md` says, once for every view, the
  overview, the page of the Clusters, the details of a Cluster and its
  tree: that each also reads, over the whole cluster and whatever namespaces the
  filter selects, what tells whether the controller of each provider runs, the
  Deployments that carry the label `cluster.x-k8s.io/provider`, of which it
  reads the label and the availability alone, and the objects of the Cluster API
  Operator, and the overview the `Provider` objects of `clusterctl` too; in a
  table, `list` and `watch` over the whole cluster on `deployments` of `apps`,
  on the seven resources of `operator.cluster.x-k8s.io` and, for the overview,
  on `providers` of `clusterctl.cluster.x-k8s.io`; that without them every view
  works and marks no object for a controller that does not run, the overview and
  the details saying that the availability of the controllers is not known, with
  the message of the cluster and the permission; that a user whose rights stop
  at some namespaces may be granted them in the accessible namespaces of the
  cluster in Freelens, in every one of them, with the namespaces of the
  providers among them, which Freelens then reads and follows namespace by
  namespace, or in the namespaces that the user selects in the filter, which the
  views read and follow after the read over the whole cluster is refused, as the
  page of the Clusters read the objects of the operator before; that for a user
  who may not list the namespaces the read covers the namespace of the
  kubeconfig alone, or none, and the views say which; and that for a user who
  may not watch every resource of the core group over the whole cluster the read
  is made once and not followed, as the list is, the views keeping its marks and
  saying its time ("How the lists are followed"). The row of the kinds of the
  operator leaves the table of the page of the Clusters, which no longer reads
  them in the namespaces of the filter, and "What the extension never reads"
  gains the fields of a Deployment other than those that it keeps (P3).
- **The stores.** The stores of the read are the extension's own, whichever view
  holds it, and are never registered with the host (P3; SPEC-0004, P31).

### The numbers

**P4.** Proposed: under the header of the page, the numbers of six kinds, one
panel for each, in this order: the Clusters; the control planes, each the object
that the control plane reference of a Cluster names, a KubeadmControlPlane or
the object of a provider, as the parts of a Cluster hold it (SPEC-0003, "What it
takes and returns", `parts`; SPEC-0004, P3), a Cluster with no reference
counting none, since its control plane Machines count with the Machines; the
MachineDeployments; the MachinePools; the Machines, those of a control plane
included; and the ClusterClasses. Each kind counts the objects of the Clusters
that the overview read, and the objects of a Cluster that could not be read
count nowhere: the control planes by the reference of their Cluster, one that
two Clusters name once, as that of the first of them by name (SPEC-0011, P2);
the MachineDeployments, the MachinePools and the Machines by the label
`cluster.x-k8s.io/cluster-name` that the project sets on them (R3.1); and the
ClusterClasses by the class reference of a Cluster read, each class once however
many Clusters name it (R3.12), so that a class that no Cluster read names counts
nowhere, and one in a namespace that the list does not read, which the model
notes for its Cluster (SPEC-0004, P31, "Its limits"), counts as not read. So
every object counted belongs to a Cluster of the list, and the door of its panel
opens those Clusters (P7). Each object is counted once, in the group of the
health that the model gives it and of the tone of its mark (SPEC-0003, D2, P31;
DESIGN.md, "Tones and their tokens"), in this order, from healthy to failing, as
the cards of the host order their statuses (H3):

| Group                              | The objects                                                                                                                                                  | Color of the group  | Tone of the card |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------- | ---------------- |
| Healthy                            | Healthy, with no mark of freshness                                                                                                                           | `--colorOk`         | `healthy`        |
| Healthy, stale                     | Healthy, with a mark of freshness (SPEC-0003, "Freshness")                                                                                                   | `--colorVague`      | `neutral`        |
| With no health                     | Deleting within its threshold, which has no health (SPEC-0003, "The rule every kind follows")                                                                | none: `transparent` | `neutral`        |
| Not found                          | An object that a reference names in a namespace that was read, and that is not there (SPEC-0004, P18)                                                        | `--colorVague`      | `neutral`        |
| Not read                           | An object that a reference names and that the overview cannot read: its kind or its definition refused or failed, or its namespace not read (SPEC-0004, P18) | `--colorVague`      | `neutral`        |
| Unknown                            | Unknown, which keeps its own tone (SPEC-0003, D2)                                                                                                            | `--colorVague`      | `neutral`        |
| Degraded, in progress              | Degraded, in the tone of progress                                                                                                                            | `--colorInfo`       | `neutral`        |
| Unhealthy, in progress             | Unhealthy, in the tone of progress                                                                                                                           | `--colorInfo`       | `neutral`        |
| Degraded                           | Degraded, in the tone of its health                                                                                                                          | `--colorWarning`    | `neutral`        |
| With no health, past its threshold | Deleting past its 15 minutes, or Blocked, whose activity takes the tone of a warning (SPEC-0003, D2, P31)                                                    | `--colorWarning`    | `neutral`        |
| Degraded, past its threshold       | Degraded, in the tone of a warning                                                                                                                           | `--colorWarning`    | `neutral`        |
| Unhealthy, past its threshold      | Unhealthy, in the tone of a warning                                                                                                                          | `--colorWarning`    | `failing`        |
| Unhealthy                          | Unhealthy, in the tone of its health                                                                                                                         | `--colorError`      | `failing`        |

The words of a group start with the word of the counts of the tree for the same
objects, as the cell Where says them (P6): `Healthy`, `with no health`,
`not found`, `not read`, `Unknown`, `Degraded` and `Unhealthy`, its first letter
in capitals at the start of a label (SPEC-0005, P11; `COUNT_ORDER` of
`src/common/views/tree-rows.ts:46-54`), and then, after a comma, the tone of its
mark where the tone sets it apart; so the page says one state in one word,
whether in a panel or in a cell. The order is that of `COUNT_ORDER` from its
last word to its first, which sorts the columns of state worst first, but
Healthy, which comes first, as the host puts the healthy status first in its
cards (H3), and with the groups that a tone sets apart placed by their tone. No
group takes a color of its own: each takes the token of the mark of its objects,
as SPEC-0003, P31 gives it, and the group with no health takes none, since P31
gives no health a token but the text N/A: its words alone say it, its part of
the bar of a card and its arc of a ring drawn in `transparent`, which is no
color. The check of the stylesheets does not hold it: it reads the `.css` and
`.scss` files alone (`src/renderer/styles.test.ts:16-23, 41-54`), while the
color of a status is a prop of a card and a value of a dataset, written in a
module (H3, H5), which that check neither admits nor refuses. A unit case
holds it: every color that the function of the groups gives is the variable of
a token of SPEC-0003, P31, or `transparent` for the group with no health and
for no other, seen failing once against a color written by hand (Tests,
`overview-counts.test.ts`). A deletion past its threshold, which P31
marks in the tone of a warning on its activity, is kept apart in the group with
no health past its threshold, so that a deletion that is stuck is never counted
with those that proceed.

Each group has an id for the address, its words in lower case, the commas
dropped and the spaces made hyphens, as `unhealthy-in-progress` (P8). A group
with no object is left out (H3). The stale objects of a group other than Healthy
are said after its words, as `Unhealthy (1 stale)`, in the form of the counts of
the tree (SPEC-0005, P11); those of Healthy are a group of their own, so that
the share that the card calls healthy holds no stale health, which SPEC-0003
never adds to the fresh ones without saying so (SPEC-0003, "Freshness"; H3). An
object whose result still waits for an input is in no group until it comes, and
the panel shows the spinner of the host in the place of its numbers meanwhile
(SPEC-0005, P11; DESIGN.md, "The status model in lists and details"). The
numbers count the results of the model, objects alone, and the view adds no mark
of its own over several objects (SPEC-0003, "How a view uses it").

- **Cards.** While the user chose cards (H2), each panel is the `StatusCard` of
  the host (H3): its title the noun of the kind, as "Machines"; its total the
  number of objects counted; its statuses the groups, each with its words as its
  label, its count, the variable of its token as its color, `var(--colorOk)`, or
  `transparent` for the group with no health, and its tone; its empty text the
  words of the host for the namespaces that the filter selects, "None in any
  namespace", "None in this namespace" or "None in these namespaces" (H4); and
  its click, which makes the card one button, shows in the list the Clusters
  that hold an object of that kind that needs a look (`holds:` of P2, P7).
- **Charts.** While the user chose charts, each panel is the `PieChart` of the
  host (H5), one dataset of the counts of the groups, each arc in the value that
  the active theme gives the token of its group (H6), or `transparent` for the
  group with no health, as the workloads overview of the host colors its rings
  (H4), its labels the words of each group and its count, as `Unhealthy: 2`; a
  kind with no object draws the ring of the host in `pieChartDefaultColor`, as
  the host draws an empty one (H4, H6), and the empty text under it. Over the
  ring, its title is a button with the noun and the total, as `Machines (14)`,
  which shows the same Clusters as the card: the host makes its own title a link
  that the keyboard does not reach (H4), and the button looks as the button of a
  Cluster named in a message does (SPEC-0004, "Notes and deviations").
- **The grid.** The panels lie in a grid of columns at least 200 px wide, 16 px
  apart, as the host lays out its cards (H3), which takes fewer columns in a
  narrow window and never scrolls inside a panel (kit, `docs/design.md`, "Ad hoc
  views", "Desktop density").
- **A panel that cannot count.** Its kind still loading, in this mount, or an
  object that it counts waiting for an input: the spinner of the host in the
  place of its numbers, under its title. Its kind not served: the words that
  this cluster serves no such kind, its group and its version. Its kind refused
  or failed in every namespace of its load: "Not counted", the reason and the
  permission, in the words of the notice of the kind (SPEC-0004, P25), never a
  zero. Its kind read in some namespaces and not in others: the numbers of what
  was read, under the title of the kind followed by ", read in part", the notice
  over the page saying where (P15). A control plane counts with the kind of its
  object, so a control plane that the overview cannot read is in the group Not
  read, or Not found, as SPEC-0004, P18 tells them, and the notice of its kind
  says why.

The counts of a card are words of the card, and the card is the door: the host
makes the whole card one button, its legend no control, and its rings a canvas
that the keyboard does not reach, with a legend of badges (H3, H5). The Clusters
of each health have doors of their own, in the filter of the list (P7), and the
objects of the other kinds are counted Cluster by Cluster in the list itself
(P6), until the views of M2 give each kind a list of its own, which the card of
that kind then opens (SPEC-0008 to SPEC-0012). It departs from the kit, whose
every count opens the filtered list (kit, `docs/design.md`, "Ad hoc views"), as
the counts of a node of the tree do (SPEC-0005, P11); DESIGN.md records it.

Amended on 2026-12-28, after the approval of M2, under the delegation: the card
keeps its door, and under each panel a second one opens the list of the kind
("Notes and deviations", "The doors of the cards").

### What needs a look

**P5.** Proposed: an object needs a look when its health is Unhealthy, Degraded
or Unknown; when its health has a mark of freshness other than Paused; when it
is paused by its own annotation `cluster.x-k8s.io/paused`; when it has no health
and its Deleting is past its threshold, or Blocked, in the tone of a warning
(P4; SPEC-0003, D2, P31); or when the overview cannot read it, a reference that
it cannot read or whose object it does not find (SPEC-0004, P18). A Cluster
needs a look when it does, or when an object of it that the overview reads does:
its control plane, its MachineDeployments, MachinePools, MachineSets and
Machines, its MachineHealthChecks, its infrastructure cluster and its
ClusterClass. It is the rule by which the tree of a Cluster expands a node at
first (SPEC-0005, P13; `needsLook` of `src/common/views/tree-rows.ts:176-191`),
without the other activities, which the overview shows apart, as what is
changing (P9): as in the tree, a pause of the object by its own annotation is a
reason to look, and the pause of its Cluster is none (SPEC-0005, P13). So which
Clusters need a look rests on the results of their Machines: until the first
pass of their evaluation has ended, the list, whose first filter keeps those
Clusters (P7), shows the spinner of the host and no row (P12).

The reasons: the overview tells what is wrong from what is changing, two parts
of the task that the roadmap names apart (ROADMAP.md:45); the tree joins them
because there a look only opens a node. A deletion that is stuck is the one
activity that stays a reason: an object that is deleting has no health, so
nothing else of the overview would carry the warning that SPEC-0003, P31 gives
its activity. And an activity that SPEC-0003 reads Unknown for good would keep a
Cluster among those that need a look for good, with nothing to look at: a
control plane that writes none of `RollingOut`, `ScalingUp` and `ScalingDown`,
and its Cluster, as every Cluster of Kamaji (SPEC-0028, P9), and every
MachinePool, whose activity is never Idle (SPEC-0003, P1, "Tests"). Their
activity still reads Unknown, with its note, wherever the overview shows it (P6,
P9; SPEC-0028, P9). It is no rule of status: it reads the results of the model
and changes no word of them, as the expansion of the tree does (SPEC-0005, P13).

### The Clusters, Cluster by Cluster

**P6.** Proposed: the last part of the page is the list of the Clusters, the
list layout of the host (kit, `docs/design.md`, "Lists"), which is also the read
of the page (P3), with the props of the list of the page of the Clusters
(SPEC-0004, "The list"): no selection, an empty cell of the menu in each row and
no remove button of the host (SPEC-0001, A7; SPEC-0004, P19, "Notes and
deviations"), the adapters of P3 as its store and its dependent stores, as its
items the Clusters of the namespaces loaded that the filter of P7 keeps, its
readiness as SPEC-0004, P19 gives it, "not counted" in the place of its count
when a read failed and no row is listed (SPEC-0004, P25), and its search, the
fields of `getSearchFields()` and the words of its columns (SPEC-0004, P14). Its
id is `clusterApiOverviewTable`, a qualified literal (SPEC-0004, P5), and it
sorts at first by its column Condition, worst first, until the user sorts by
another column, which the host then keeps by that id: `sortByDefault` of the
props of its table, which the sort that the host keeps for the id overrides
(freelens:table.tsx:161-165), as the events of the workloads overview give
theirs (freelens:events.tsx:175-179), in the order of SPEC-0004, P28. The page
of the Clusters gives no sort at first (SPEC-0004, P28). Its header holds its
title, the words of the filter of P7, as "Clusters that need a look", the count
and the marks of the host (H9; SPEC-0004, P26), and the search; it leaves out
the namespace filter, which the header of the page holds once for every part
(P14; H4, H9).

| Column    | Shows                                                                                                                                       | When it does not apply                                                                      |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Name      | The name, a button that opens the details over the overview (P11; SPEC-0004, P13)                                                           | Never                                                                                       |
| Namespace | The namespace badge of the host, which selects it in the filter of the page, so that every part shows that namespace alone (SPEC-0004, P32) | Never                                                                                       |
| Where     | Kind by kind, the objects of the Cluster that need a look (P5), below                                                                       | "None", with the tooltip that no object of the Cluster that the overview reads needs a look |
| Activity  | As the list of the page of the Clusters (SPEC-0004, P7), the note of SPEC-0028, P9 in its tooltip                                           | Never: Idle or Unknown                                                                      |
| Condition | As the list of the page of the Clusters (SPEC-0004, P12)                                                                                    | N/A for a Cluster that is deleting (SPEC-0003, P16)                                         |
| Status    | As the list of the page of the Clusters (SPEC-0004, P11)                                                                                    | N/A when the Cluster has no `Available` (R2.1)                                              |
| Age       | The age component of the host                                                                                                               | Never                                                                                       |

The cell Where holds, for each kind in this order, the control plane, the
MachineDeployments, the MachinePools, the MachineSets, the Machines, the
MachineHealthChecks, the infrastructure cluster and the ClusterClass, the
objects of that kind of the Cluster that need a look: for the kinds of which a
Cluster has one, the control plane, the infrastructure cluster and the class,
its word of the counts of the tree, as `Control plane: Degraded` or
`Control plane: not read`; for the others, their counts, in the words and the
order of the counts of the tree (SPEC-0005, P11; `COUNT_ORDER` and `countWords`
of `src/common/views/tree-rows.ts:46-54, 166-172`), as
`Machines: 2 Unhealthy (1 stale), 1 Unknown`; the kinds joined by a semicolon.
Those are the first words of the groups of P4, so a state reads the same in a
panel and in a cell, the cell leaving out the tone, which the mark of its
objects carries in the details and the tree. Its tooltip names each of those
objects, with the whole words of its group of P4, a deletion that is stuck as
with no health, past its threshold, and what its health rests on: the condition,
its status and its reason, or, for a kind whose summary is no condition, the
words of SPEC-0005, P10; it shows twenty of them at most, then how many more,
which the details and the tree show whole (P11). The column sorts by how many
objects need a look, the worst health first. The cells of Activity, Condition
and Status are those of the page of the Clusters, `rowCells` of
`src/common/views/cluster-cells.ts`, so that one Cluster reads the same words in
both lists (DESIGN.md, "The status model in lists and details"), the mark
Controller not available of SPEC-0003 among them, which both lists take from the
one read of the providers, with one tooltip (P3, P20).

The Clusters are a list of one kind, so they are the list of the host, which the
kit asks of a list inside an ad hoc view (kit, `docs/design.md`, "Ad hoc views",
"Where"). The cell Where counts the objects below a Cluster as the counts of a
node of the tree count them, words of their cell and no control (SPEC-0005,
P11): the row is the door, which opens the details, from which the tree opens at
the node of any of them (SPEC-0005, P3, P5).

The page lies in a column. The parts above the list keep their height, and the
list has a height of its own, in which it draws twenty rows and scrolls them
itself, the page scrolling as a whole, as the cluster overview of the host gives
its issues the last area of its grid and a height of their own (H7). Whether the
list layout of the host draws its virtual rows in a column whose height the page
gives, as the `Table` of the host does in the chain of flexible boxes that
SPEC-0005, H5 found, so that the list could take the rest of the height of the
page, no source settles and no probe has shown. The fourth pull request, whose
session of the overview draws the page in Freelens (step 3), records under
"Notes and deviations" what it found; where the list draws so, the rule may
then change to the rest of the height of the page, at least that of ten rows.

### The filter of the list

**P7.** Proposed: the parameter `show` (P2) chooses the Clusters that the list
shows, and each of its values has a button over the list, with the number of the
Clusters that it keeps: a count that opens the list that it counts (kit,
`docs/design.md`, "Ad hoc views").

| Value              | The Clusters that it keeps                                                                                 | Its button                                                                     |
| ------------------ | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Empty              | Those that need a look (P5); until the first pass of P12 ends, the spinner of the host and no row          | "Need a look", first, pressed at first                                         |
| `health:<word>`    | Those whose health is that word, Unhealthy, Degraded, Unknown or Healthy                                   | The word, in that order                                                        |
| `stale`            | Those whose health has a mark of freshness (SPEC-0003, "Freshness")                                        | "Stale"                                                                        |
| `changing`         | Those with an activity other than Idle and Unknown (SPEC-0003, "The closed sets")                          | "Changing"                                                                     |
| `all`              | Every Cluster of the namespaces read                                                                       | "Every Cluster", last                                                          |
| `holds:<kind>`     | Those that hold an object of that kind that needs a look; for `Cluster`, those that need a look themselves | The card or the chart of the kind (P4), and a button of its own while it holds |
| `reason:<group>`   | Those that hold an object of that group of P8                                                              | The row of the group (P8), and a button of its own while it holds              |
| `provider:<label>` | Those that the provider serves (P10)                                                                       | The row of the provider (P10), and a button of its own while it holds          |

The buttons are toggles, the one of the value shown pressed, `aria-pressed`
true; the button of a value set by a card, a group or a provider says what it
keeps, as "With Machines that need a look 5", and a press of it, or of "Need a
look", gives the list back its first value. The counts count the Clusters of the
namespaces loaded, each by the results of the model, and show the spinner of the
host in their place while one of those Clusters waits for an input (SPEC-0005,
P11). Until the first pass of the evaluation of the Machines has ended, the list
shows the spinner of the host in the place of its rows, and no row, whatever the
value of `show`, since its first value keeps the Clusters that need a look,
which rest on the results of the Machines (P5); then it applies its filter. A
button pressed meanwhile writes `show`, as at any time, and the list applies it
then (P12). The search of the host keeps, among the Clusters of the filter,
those that match its words (SPEC-0004, P14).

The filter lives in the overview, and not as a parameter of the page of the
Clusters, for three reasons: the search of the host cannot keep the Clusters of
one health, since a search for "Healthy" keeps the Unhealthy ones (H10); the
lists filter by state from M2 on (ROADMAP.md, exit of M2), and the page of the
Clusters has no such filter; and the list of the overview is already on the
page, live, with its reads, which a count that opened another page would load
again (P3). A change of the page of the Clusters is left to M2, whose exit asks
every list to filter by Cluster and by state.

### Why: what is wrong, by reason

**P8.** Proposed: under the numbers, a part titled "Why", the `Table` of the
host (H11) with no virtual rows, which groups the objects that need a look (P5),
the Clusters among them, of the kinds that the overview reads. Each row is a
group of objects that share their kind, their group of P4, and what their health
rests on:

- the condition that the model names as the one that sums the object up, its
  type, its status and its reason as the project writes them (SPEC-0003, "The
  rule of each kind", "What it takes and returns"), as `Ready False
  NodeNotReady`;
- for a kind whose summary is no condition, what its health rests on in the
  words of SPEC-0005, P10, without their numbers, as the available Machines of
  the replicas of a MachineSet, or the healthy targets of a MachineHealthCheck
  (SPEC-0003, P9 to P11);
- for an object that the overview cannot read, the reason in the words of
  SPEC-0004, P18, as the definition of its kind that could not be read;
- for a health with a mark of freshness and nothing else to look at, the cause
  of the mark, as Older generation (SPEC-0003, "Freshness");
- for a deletion that is stuck, its activity and its state, as
  `Deleting Blocked` or `Deleting` past its threshold, with the condition that
  it comes from when the model names one (SPEC-0003, "Activity").

| Column   | Shows                                                                                                                                                               |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kind     | The kind of the objects, as the project writes it                                                                                                                   |
| Health   | The words of the group of P4 in a mark of its token, as `Unhealthy, past its threshold`                                                                             |
| Rests on | What the health rests on, as above; its tooltip, the objects of the group, each with the headline of its message (SPEC-0004, P11), twenty at most and how many more |
| Objects  | The number of the objects of the group, each once however many Clusters name it                                                                                     |
| Clusters | The number of the Clusters that hold them, a button that shows them in the list (`reason:` of P2, P7)                                                               |

The groups come worst first, in the order of the groups of P4 from the last, the
groups of one tone by the number of their objects, then by their kind and their
words, so that a reason that many objects share comes first in its tone. The
part shows eight groups, then a button that shows every group in its place, the
page growing, since no part scrolls inside (kit, `docs/design.md`, "Ad hoc
views"); with no object that needs a look, it says that nothing in the Clusters
of the namespaces selected needs a look. A group is named in the address by its
kind, the id of its group of P4 and what it rests on, each part encoded as a
component of an address and the parts joined by a semicolon, which the encoding
of a part never holds, as
`reason:Machine;unhealthy-in-progress;Ready;False;NodeNotReady`; the schema of a
condition of Cluster API, as that of a Machine, lets no semicolon into its type,
its status or its reason anyway
(core/config/crd/bases/cluster.x-k8s.io_machines.yaml:695, 697-704, 708), but
that of a kind of a provider is its own.

The reasons: the roadmap asks what is wrong and where (ROADMAP.md:45); the
grouping by reason is this spec's answer to the "what", and on a management
cluster of many Clusters a failure of one cause recurs on every object that
meets that cause, as a version that the webhook of a provider refuses does on
every Cluster that asks for it (SPEC-0028, P1, the state
`kamaji-version-refused`); the project writes a reason for every condition and
merges them into the summaries (R2.89 to R2.93), so the groups are the project's
words, and no catalog of failures of the extension's own (ROADMAP.md, "Out of
scope"). The groups count the results of the model, as P4 does.

### What is changing

**P9.** Proposed: beside "Why", the two in a grid of columns at least 440 px
wide, 16 px apart, so that they stand side by side in a wide window and one
under the other in a narrow one, a part titled "What is changing", the `Table`
of the host with no virtual rows, one row for each activity of each Cluster
other than Idle and Unknown (SPEC-0003, "The closed sets"). The activities of a
Cluster are those that the model gives it: its Provisioning, its own from its
creation until its control plane is initialized, then through the oldest of its
parts that provisions (`src/common/status/activity.ts:1203-1236`); its Rolling
out, Scaling up, Scaling down and Remediating, from its own conditions, which
the project writes from those of its parts, its Rolling out checked against its
parts (:771-808); its Upgrading from its topology (:1243-1275); its Deleting and
its Paused (SPEC-0003, "Activity", D3, P1).

| Column   | Shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cluster  | Its name, a button that opens its details over the overview (P11), and its namespace after it, as text                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Activity | The activity in a mark of its tone, with its state when it is not Progressing and its duration, as "Rolling out Blocked 4m12s" (DESIGN.md, "Words"); its tooltip the threshold, as "a warning after 10m" (DESIGN.md, "Time and duration"), and, for an activity that has no threshold, Blocked, Unknown or Paused (`src/common/status/activity.ts:93-95`), its state and that it has no threshold, Blocked and Unknown being in the tone of a warning and vague already                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Since    | The instant of its start, which the project wrote (SPEC-0003, P34), in the date component of the host; "No start written" where none was                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Through  | The part that makes the activity hold, the `source` of the activity (`src/common/status/activity.ts:99-101`), which the model gives for the Provisioning of a Cluster through a part alone (:1229-1236): its kind and its name, a button that opens the tree of the Cluster at its node, with its details (SPEC-0005, P2); N/A for every other activity, which the model reads from the Cluster itself, with a tooltip that says where it comes from: the condition that the model names, its `condition` (:97-98), as `RollingOut`; and where the model names none, for a Deleting (:634), the deletion timestamp of the Cluster; for a pause read with no `Paused` condition (:651), the annotation `cluster.x-k8s.io/paused` or `spec.paused`, whichever pauses it; and for its own Provisioning, `ControlPlaneInitialized` where the Cluster writes it, else that the Cluster has written no `ControlPlaneInitialized` yet (:1213) |

The rows come in the order of the tones of their activities (SPEC-0003, P31;
`ActivityTone` of `src/common/status/activity.ts:74-76`): those of a warning
first, Blocked before those past their threshold, Deleting past its own among
them; then those of progress; then those whose state is Unknown; then those of
the tone terminated, Deleting within its threshold before Paused. Within one,
the oldest start comes first, and those whose start the project did not write
last. The part shows eight rows, then a button that shows in the list every
Cluster that is changing (`changing` of P2, P7); with none, it says that nothing
is changing in the Clusters of the namespaces selected. The activities of a part
apart from those that its Cluster holds, as the Updating of a Machine or the
Replacing of a MachineDeployment, are in the details of the part and in the tree
(SPEC-0005, P17), where the list of P6 leads.

The reasons: the roadmap asks what is changing (ROADMAP.md:45), and the start of
each activity, which the project writes, says since when (SPEC-0003, P34); an
activity is no issue of health (SPEC-0003, D1), so it is a part of its own, the
one where a change that lasts too long shows first (SPEC-0003, D2, D4).

### The providers

**P10.** Proposed: under "Why" and "What is changing", a part titled
"Providers", the `Table` of the host with no virtual rows, one row for each
provider that one of these names:

- **The definitions.** A definition in the store of definitions of the host that
  carries the label `cluster.x-k8s.io/provider` names its provider by its value
  (C1), with its kind, its group, its served and its storage versions, and its
  contract labels, read by the parser of SPEC-0003 (R1.16, R1.17, R7.18;
  SPEC-0003, "Contract label").
- **The inventory of `clusterctl`.** A `Provider` names its provider by its own
  name, which is the manifest label of the provider (C2; R3.19), with its
  version, its type and its namespace; the Cluster API Operator writes none, and
  answers for its providers through its own kinds (R1.14).
- **The objects of the operator.** An object of a kind of the operator names its
  provider by the label that its kind and its name make, as the model finds it
  (SPEC-0003, P24), with its `spec.version` and its `status.installedVersion`
  (R2.88), and its own status by the model (SPEC-0003, P14).
- **The Deployments of the controllers.** A Deployment that carries the label
  `cluster.x-k8s.io/provider` names its provider by its value (C1, C5), with
  its availability, which the maintainer decided on 2026-11-29 that the
  overview reads (below), from its `Available`, its status and its
  transition, and the count of its available replicas, and with its name and
  its namespace, the identity of the object read (P3).

The read of the providers holds all of them over the whole cluster, whatever
namespaces the filter selects (P3).

| Column     | Shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | When it does not apply                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Provider   | The label, as `infrastructure-docker` (C2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Never                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Type       | The type that the inventory records, else the kind of its object of the operator, else the one that the prefix of the label says, `cluster-api` being the core (C2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Never                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Version    | By SPEC-0016, P2, the `status.installedVersion` of its object of the operator, followed by its `spec.version` while the two differ, as `v1.14.3, wanted v1.14.4`; while no version is installed, Provisioning and the version that it installs, its `spec.version`, as `Provisioning v1.14.4`, with the tooltip that no version is installed yet, and `Provisioning` alone, with the tooltip that no version is installed and none is set yet, while its `spec.version` is not set either, which the operator fills itself when the user set none (cluster-api-operator:internal/controller/manifests_downloader.go:91-97; SPEC-0003, "Notes and deviations"); then another version that its `Provider` has, as `inventory v1.13.2`; with no object of the operator, the version of its `Provider` | N/A, with the tooltip that no object of the inventory or of the operator names it; that its `Provider` has no version; that the cluster serves no `Provider` of `clusterctl`, as a management cluster that the operator alone installed (R1.14); or that the kinds of the inventory could not be read over the whole cluster, with the permission; or, on a cluster that does not serve the Clusters at `v1beta2`, that the providers are read only where it does (P15)                                                                                                                                                                                  |
| Namespace  | By SPEC-0016, P2, the namespace of its object of the operator, followed by another that its `Provider` is in, as `inventory capd-system`; else that of its `Provider`; else that of its Deployments; as text, whole in the tooltip                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | N/A, with the tooltip that no object that the read of the providers holds names it; that the read could not hold them, with the permission; or, on a cluster that does not serve the Clusters at `v1beta2`, that the providers are read only where it does (P15)                                                                                                                                                                                                                                                                                                                                                                                         |
| Kinds      | The number of its definitions; its tooltip each kind, its group, its served versions and its storage version                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | N/A, with the tooltip that the definitions could not be listed, and the permission, `list` on `customresourcedefinitions`; or that no definition that the cluster serves carries its label, for a provider that the inventory or the operator alone names                                                                                                                                                                                                                                                                                                                                                                                                |
| Contract   | The contract versions that the labels of its definitions declare, `v1beta2` and `v1beta1`, as the parser reads them (SPEC-0003, "Contract label")                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | N/A for the core, whose definitions carry no contract label (R1.17), with the tooltip that says so; N/A as for the kinds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Controller | Available, or Not available, with the instant since when where the status gives one, by the rule of the availability below, from its Deployments, else from the `Ready` of its object of the operator, as the read of the providers holds them, which is the availability that `controllers` gives the model in every view (P20; SPEC-0003, P24, as amended by this spec); its tooltip the source: each Deployment with its name, its namespace, its `Available` and its available replicas, "no replica runs" for one that writes `Available` `True` with none, and each object of the operator with its kind, its namespace, its name, its `Ready` and its health; from a read that is not followed, the time of the read after it                                                               | "Not known", always with why: no Deployment carries its label and no object of the operator names it in what the read covered, with the namespaces that it covered and the permission that covers the rest where it did not cover the whole cluster (P3), the inventory of `clusterctl` recording no status (R2.87); or the Deployments and the kinds of the operator could not be read, with the message of the answer, the permission and what a user may be granted to see it (P3); or a Deployment that carries its label writes no `Available` yet; or the cluster does not serve the Clusters at `v1beta2`, where the providers are not read (P15) |
| Clusters   | The number of the Clusters that it serves, a button that shows them in the list (`provider:` of P2, P7)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | N/A, with the tooltip that no field of a Cluster that was read names a kind of this provider                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

A provider serves: for the core, every Cluster; for a provider of control
planes, the Clusters whose `spec.controlPlaneRef` names a kind of its
definitions, by group and kind; for a provider of infrastructure, those whose
`spec.infrastructureRef` does (R1.15); for a provider of bootstrap, those with a
Machine whose `spec.bootstrap.configRef` does, a field that the model of a
Machine types (SPEC-0005, P6). The rows come in the order of the types of
`clusterctl` (C2), then by their labels. The marks of the column Controller take
the tokens of SPEC-0003, P31: Available that of Healthy, Not available that of
Unhealthy, Not known that of Unknown, the words carrying the meaning. The
Cluster API Operator has no row: it is no provider of Cluster API, and its
components carry no label of a provider (SPEC-0003, P24;
cluster-api-operator:config/default/kustomization.yaml:12-15); its objects name
the providers that it installs.

A provider is no door, the count of its Clusters is: the objects of the
inventory are of Cluster API, which no details of the host open from the
extension (SPEC-0001, A7; SPEC-0005, P5), and the extension has no view of a
provider before SPEC-0016, whose view the row then opens. It departs from the
kit, whose every mark is a door (kit, `docs/design.md`, "Ad hoc views");
DESIGN.md records it.

Decided by the maintainer on 2026-11-29, in answer to the question of the first
draft of this spec: the overview reads the Deployments that carry the label of a
provider, and of them the label and their availability alone, to say whether the
controller of a provider installed by `clusterctl` runs; nothing of the template
of their Pods is shown or kept; a user who may not read them sees "Not known"
with the permission that it needs. SPEC-0001 records the exception to A2 and A3
in its "Notes and deviations", and SPEC-0003 the change of P24, in the pull
request of this spec ("Changes to the approved specs").

Decided by the maintainer on 2026-11-30, in answer to the question that the
revision of this draft left in P3, whether every view also reads the
Deployments of the providers through the same read: "yes, on every view", so
that the mark Controller not available reads the same on every view. P3
records the decision with the views that it names, P20 proposes what it asks
of each, and this part proposes that the Deployments come first (below).

Proposed, as what the decision asks of the overview, but where a line says that
it was decided under the delegation for M1:

- **The read.** The Deployments are read over the whole cluster by the selector
  of the label, through a model, an API and a store of the extension's own
  that keep of each what P3 lists and nothing else, of which the read takes
  the label of its provider and its availability (P3; H13 to H15).
- **The availability of a controller.** Decided under the delegation for M1 on
  2026-11-30, inside the decision of 2026-11-29, which takes the availability
  from the status alone ("Notes and deviations"): a Deployment is available
  while it writes `Available` `True` and at least one available replica,
  `status.availableReplicas`, in its status; it is not available while it
  writes `Available` `False`, and also while it writes `Available` `True`
  with no available replica, as one scaled to none does, whose status holds
  no `availableReplicas`, an absent count being none (H20); and it is
  not known while it writes no `Available`, or another status of it. The
  reason: scaling a controller to none is how one is stopped, and Kubernetes
  then writes `Available` `True` with no Pod of the controller (H20), under
  which no object of the provider would carry the mark while nothing
  reconciles it.
- **One provider, several Deployments.** A provider is Available while every
  Deployment that carries its label is available, since the instant of the
  latest of the transitions of their `Available`; Not available while one of
  them is not, since the earliest transition of those whose `Available` is
  `False`, and with no instant where none is `False`, since the status of a
  Deployment with no replica holds none for it, which the model takes
  (`ControllerAvailability` of `src/common/status/types.ts:459-464`); and Not
  known while none is not available and one is not known. A provider that
  ships one controller has one Deployment (C5); the rule holds for one that
  ships more.
- **The reason, from the read to the mark.** Decided under the delegation for
  M1 on 2026-12-01 ("Notes and deviations"): the reason of a controller that
  is not available goes with its availability: `ControllerAvailability`
  (`src/common/status/types.ts:459-464`), which holds `available` and `since`
  today, gains `reason`, given while `available` is `false`: for each
  Deployment of the provider that is not available, the reason that the
  cluster wrote with its `Available` `False`, as `MinimumReplicasUnavailable`,
  or "no replica runs" for one that writes `Available` `True` with no
  available replica, joined in the order of their names; and, from the
  `Ready` `False` of an object of the operator, the reason that the operator
  wrote. The mark Controller not available, `{ cause, provider, since }`
  today (`src/common/status/freshness.ts:50, 192`), carries that reason, and
  `causeOf` gives the provider and the reason as its detail, "cluster-api: no
  replica runs", where it gives the provider alone today
  (`src/common/views/cluster-cells.ts:419-420`). So the tooltip of the column
  Controller, the tooltip of the mark and the cause in the details say the
  reason of each Deployment that is not available (P20). It amends the input
  `controllers` and the mark of SPEC-0003, P24 ("Changes to the approved
  specs"), and adds no rule of status: the reason is evidence of the mark, as
  its provider is.
- **The Deployment wins over the operator.** Where the operator installed a
  provider, both its object and its Deployment exist, and `controllers` takes
  the Deployment: the operator writes its `Ready` from that `Available` with a
  check of its own, and keeps it while the operator is stopped, which no mark
  can tell (C5; SPEC-0003, P24); the Deployment says it at the source. The
  `Ready` of the object of the operator gives `controllers` only for a provider
  whose Deployments the read does not hold, as when the user may read the
  objects of the operator and not the Deployments; the tooltip of the column
  Controller names the source, and says when the two disagree. Its own health,
  its versions and its activities stay those of SPEC-0003, P14.
- **A refusal.** A user who may not list the Deployments over the whole cluster
  sees "Not known" in the column Controller of every provider that the operator
  does not answer for, with the message of the answer and the permission, `list`
  and `watch` on `deployments` of `apps` over the whole cluster, and the notice
  of the part of the providers says what a user may be granted to see it (P3,
  P15); never Restricted, and nothing else of the page changes. The model notes
  the controllers that it does not know, and marks nothing, as SPEC-0003, P24
  does without evidence, in the overview as in every other view (P20).
- **A read that did not cover the whole cluster.** Where the host read a
  source namespace by namespace, or over none (P3), a provider that nothing
  read answers for says "Not known" with the namespaces that the read
  covered, or that it covered none, and the permission that covers the rest;
  never "Not known" alone, and never Available for what was not read (P20).

A Deployment that carries no label of a provider is never read, the operator's
own included (C5). So a provider that `clusterctl` installed, the common case of
the test environment and of the quick start of the book (TESTING.md, "The real
project"), shows whether its controller runs, and the mark Controller not
available of SPEC-0003 holds for its objects in every view (P3, P20).

The reasons: the roadmap asks for the providers (ROADMAP.md:45); this spec shows
of them their kinds, versions and contracts, and whether their controllers run,
the facts that an operator checks before an upgrade, as
`clusterctl upgrade plan` lists the versions (C3). The kinds and the contracts
are in the definitions, which every view already reads from the store of the
host (SPEC-0004, P3, P20), the versions in the inventory of `clusterctl` (C2),
or in the objects of the operator (R2.88), and the controllers in their
Deployments, as decided, or in the objects of the operator (SPEC-0003, P24). The
view of the providers, with their health as objects of their own and the next
versions, stays SPEC-0016 (ROADMAP.md:64).

### The details over the overview

**P11.** Proposed: the name of a Cluster in the list (P6) or in "What is
changing" (P9), a click on a row of the list, and a value of `details` (P2) open
the details of the extension over the overview: the `Drawer` of the host with
the details of a Cluster of SPEC-0004, `ClusterDetailsDrawer` of
`src/renderer/details/cluster-details-drawer.tsx`, keyed by the address, with
the reads of the overview as their source (P3; SPEC-0004, P31). They close on
Escape, on their icon and on a click outside every drawer, the focus back on the
name that opened them (SPEC-0004, P15); their row Tree and their references to
the objects of Cluster API of the Cluster open its tree at their node
(SPEC-0005, P3, P5); their infrastructure cluster, a control plane of a provider
and the tenant of a KamajiControlPlane open the details of the host over them
(SPEC-0004, P18; SPEC-0028, P17). An object of a Cluster other than the Cluster,
as the part of "Through" (P9), opens the tree of its Cluster at its node, with
its details (SPEC-0005, P2). Nothing of the overview opens the details of the
host for an object of Cluster API or for a Namespace (SPEC-0001, A7).

The details stay over the overview, as they stay over the list of the page of
the Clusters (SPEC-0004, P15), so that the user goes back to the picture with
one Escape. The drawer covers the page from 480 px of the frame in a window 1280
px wide, over the right of the parts and of the list, the names of the list in
view (SPEC-0005, H19).

### A large management cluster

**P12.** Proposed: on a management cluster of hundreds of Clusters and thousands
of Machines, the overview stays one page:

- **Numbers, not rows.** The panels of P4 count every object in a few groups,
  whatever their number; "Why" and "What is changing" show eight rows, then a
  button (P8, P9); the tooltips of the cell Where and of a group name twenty
  objects at most, then how many more (P6, P8).
- **Rows that the window shows.** The list of the Clusters is the list layout of
  the host, whose rows are virtual by default (freelens:list-layout.tsx:120,
  162), so that it draws only the rows in view, as the page of the Clusters does
  (SPEC-0004, "The list").
- **No work in a render.** The indexes of the context are built once for each
  change of what they read, and never row by row (DESIGN.md, "The status model
  in lists and details"); the results of the model are kept under the keys of
  SPEC-0003, `contextKeyOf` of `src/common/views/context.ts:445`, so that a
  watch event on one Machine evaluates that Machine and the objects whose
  context holds it, its owners and its Cluster, again (SPEC-0005, P16); the
  groups of P4 and P8, what needs a look, the filter of P7 and the rows of P9
  are computed from those results in passes over the objects that grow with
  their number, never with its square, as the tree of a Cluster places its
  objects (SPEC-0005, "Notes and deviations"), once for each change of the
  results, and never at a render or a tick that changes none of them (kit,
  `docs/design.md`, "Interaction and performance").
- **The details and the tree.** The objects of one Cluster are in its details
  and in its tree, which already hold a Cluster of 300 Machines (SPEC-0005, P16,
  P22).

Decided under the delegation for M1 on 2026-12-01 ("Notes and deviations"), but
the size of a slice, which this draft proposes: the numbers of the Machines wait
for an evaluation of every Machine made in slices, always, a pass. A slice
evaluates the model on the Machines of whole Clusters, taken in the order of the
list, in one task; the next slice runs in a task of its own, queued once the
browser has drawn a frame, so that no task of the evaluation holds the renderer
for more than one slice, whatever the number of Machines. Proposed, as the size
of a slice: whole Clusters until it holds at least 200 Machines or the Machines
run out. Until the first pass has ended, the parts that need every result of the
Machines show the spinner of the host in their place: the numbers of the
Machines, what needs a look, the cell Where, the counts of the filter and "Why";
and so does the list, with no row, whatever the value of `show`, since its first
filter, "Those that need a look", reads the results of the Machines (P5, P7);
then it applies its filter. The numbers of the other kinds, what is changing,
which reads the Clusters alone, and the providers draw first. A change never
restarts a pass: a change of the results that comes during a pass is folded in,
by one more pass after it ends, with at most one pass waiting, however many
changes come, that pass taking every change that came before it began. The end
of the first loads of the read of the providers is such a change: a pass made
before it ends evaluates with no `controllers`, and the pass that follows takes
them (P20). The parts show the values of the last complete pass, and a change
shows at the end of the pass that took it. So a pass ends within as many slices
as the Machines make,
while changes keep coming, as in a rollout, where a pass that each change
started again would end none while they came, the parts keeping old values with
no notice (P13). The reason for the slices: the time that the renderer takes to
evaluate the model on every object of such a management cluster no source
settles and no probe has measured, while the page of the Clusters drew a Cluster
of 300 workers 376 ms after the navigation began (SPEC-0005, H24). The session
of the large management cluster of the fourth pull request measures the time of
a slice and of a whole pass (Tests, step 2) and records it under "Notes and
deviations"; where one pass of every Machine ends before the first draw of the
page of the Clusters on the same objects, the rule may then change to one pass
in one task. The read of the providers holds a few objects for each provider,
the Deployments that carry its label among them (C5; P3), whatever the number of
Clusters.

### Live

**P13.** Proposed: the overview follows the stores that its list subscribes and
those of the read of the providers (P3), and polls nothing: an object that a
watch brings, changes or removes changes the numbers, the groups, the rows of
what is changing, the providers and the list, in place, with no reload. The
model is evaluated with the time of its evaluation, once for each change of what
it reads, and again at the earliest time that a result names, as DESIGN.md ("The
status model in lists and details") gives it and the page of the Clusters does
(SPEC-0004, "Notes and deviations"), never in a render that changes none of its
inputs, so that an object moves from "Unhealthy, in progress" to "Unhealthy,
past its threshold" at the instant that its threshold passes, and the durations
go on through the component of the host (DESIGN.md, "Time and duration"). The
page has no refresh of its own: the host reloads a watch that expired, a refresh
that fails is said as one (SPEC-0004, P25), a change of the filter of the
namespaces loads the stores of the list again (SPEC-0004, P19), and a new mount
of the page loads every store. The tree has a refresh because it reads through
stores of its own (SPEC-0005, P23); the read of the providers does too, and has
no refresh of its own on the overview. Where the host follows it, its watch
brings every change, an object that gains the label joining its store, and one
that loses it leaving it, about a second after the change (H15). A source of
it that could not be read, and one that the host does not follow, where no
watch brings anything and the time that the views show only grows, are read
again when a view takes the read anew, a page that mounts or a view of one
Cluster that opens, and at the refresh of the tree (P20): a user reads them
again by opening the page again, as for a list that is not followed
(SPEC-0004, P34), and each says so in its part (P15).

It departs from the kit, whose live data are polled at an interval with a manual
refresh (kit, `docs/design.md`, "Interaction and performance"): the overview is
no list, whose live data the kit gives to the subscription of the list layout
(kit, `docs/design.md`, "Lists"), as the page of the Clusters has them by that
rule and by no departure; it is live through the same subscription and through
the watches of the read of the providers. DESIGN.md records it.

### Keyboard and focus

**P14.** Proposed: every door of the page is a button, which Tab reaches in the
order of the page and Enter and Space press: the namespace filter of the header;
each card, which the host makes one button (H3), or the title of each chart
(P4); the counts of the Clusters of "Why" and the button that shows every group
(P8); the names of the Clusters, the parts of the column Through and the button
of the Clusters that are changing (P9); the counts of the Clusters of the
providers (P10); the buttons of the filter of the list (P7); and the list of the
host, its search and its names, which are buttons (SPEC-0004, P13). A click on a
row of "Why" or of the providers does what the count of its Clusters does, a
click on a row of "What is changing" opens the details of its Cluster, as its
name does, and a click on a button in a row stops at it (kit, `docs/design.md`,
"Lists"). The rows of the tables take no Tab of their own: their buttons do.

A door of a part above the list writes `show` (P2) and moves the focus alone,
to the button of the filter that it pressed (P7), which the browser brings into
view above the list; it scrolls the page no further. Whether a door could also
bring the header of the list into view in the column of P6 no probe has shown:
the fourth pull request, whose session presses the doors (step 5), records
under "Notes and deviations" what it found, and where the page can scroll
there, the rule may then change. The focus is visible on every button of the
extension with the outline of DESIGN.md ("Navigation"), 2 px of `--primary`
inside its box, since the host resets the outline of every element (SPEC-0004,
"Notes and deviations"), and on a card with the outline of the host (H3). The
details over the overview close on Escape, the focus back on the name that
opened them (SPEC-0004, P15). The search of the list, which the host focuses as a
list mounts, takes no focus here, and keeps the one that it has as the list mounts
again. The page adds no key binding of its own, so it shadows none of the host
(kit, `docs/design.md`, "Interaction and performance").

### The states that are not the happy one

**P15.** Proposed: the page states what its reads say, as the page of the
Clusters states them (SPEC-0004, P25, P34), and every part says what it could
not count, never a zero (kit, `docs/design.md`, "States that are not the happy
one"):

| State                                                | What the page does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Decided from                                           |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Checking                                             | That the view is checking whether the cluster serves Cluster API, under the title, in the place of every part                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | SPEC-0004, P20                                         |
| Not installed                                        | That Cluster API is not installed in this cluster, as the page of the Clusters says it; that `clusterctl init`, or the Cluster API Operator, installs it (R4.98; SPEC-0003, P24; ROADMAP.md, "Out of scope"); whether the cluster serves the kinds of the Cluster API Operator, from the store of definitions; and the part of the providers with what the definitions name alone (P10), their kinds and their contracts, its columns Version and Namespace N/A and its column Controller "Not known", each with the tooltip that the providers are read only where the cluster serves the Clusters at `v1beta2` (P3, P10). The read of the providers does not start: no request goes to a group of Cluster API or of the operator, or to the Deployments                   | SPEC-0004, P20; C1; P3                                 |
| An older Cluster API                                 | As the page of the Clusters says it, and the part of the providers as for Not installed, with the versions that their definitions serve; the read of the providers does not start, since no view evaluates the model there (P3)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | SPEC-0004, P20; R7.18; P3                              |
| Loading                                              | The spinner of the host in the place of each part until the first load in this mount of every kind that it reads has ended, in the place of the part of the providers until the first loads of its read have ended, and in the place of the numbers of a panel while an object that it counts waits for an input, `controllers` among them (P20); the list as the page of the Clusters shows it, but with the spinner of the host in the place of its rows, and no row, until the first pass of the evaluation of the Machines has ended (P12)                                                                                                                                                                                                                              | SPEC-0004, P19; DESIGN.md; P20                         |
| Empty                                                | The cluster serves Clusters and the namespaces read hold none: the cards with their empty words (H4), "Why" and "What is changing" with theirs, the providers as read, the empty list of the host; the filter of the namespaces says what was looked for                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | SPEC-0004, "The states that are not the happy one"     |
| Restricted, Failed                                   | Every namespace of the load of the Clusters refused, or failed: the list says it in the place of its rows, with the message of each answer and the permission, and "not counted"; every other part but the providers says, in its place, that the Clusters could not be read, since it counts their objects                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | SPEC-0004, P25                                         |
| Partial                                              | Over the parts, a notice for each kind that could not all be read, as the page of the Clusters gives it (`listNotices` of `src/common/views/read-state.ts`); its panel "read in part" or "Not counted" (P4); the objects of the namespaces held back read Unknown where that kind counts, with the note of the model                                                                                                                                                                                                                                                                                                                                                                                                                                                        | SPEC-0004, P25; SPEC-0003, "What it takes and returns" |
| A refresh that failed                                | The notice of its kind, an event of the past with its time, until a later read of it ends with no failure                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | SPEC-0004, P25                                         |
| Not followed                                         | Over the parts, the notice that the list was read once over the whole cluster and is not followed, which concerns every part but the providers, whose read says its own, below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | SPEC-0004, P34                                         |
| The read of the providers refused, or failed         | In the part of the providers alone, over its table: a notice for each source that could not be read, the `Provider` objects, the kinds of the operator or the Deployments, over the whole cluster with no second load or in a namespace of the second load, with the message of each answer and, for a refusal, the permission, `list` and `watch` on its resources over the whole cluster, and what a user may be granted to see it (P3); the rows from what the read does hold and from the definitions, the columns of that source N/A or "Not known", with the reason (P10). Never Restricted, never a notice over the page, never a notice or a mark of the host (H16); every other part as with the grant, the model noting the controllers that it cannot know (P20) | P3, P10, P20; SPEC-0004, P25                           |
| The read of the providers not followed               | In the part of the providers, over its table: that the providers were read once, at the time of the read, over the whole cluster, and are not followed, in the words of the notice of the list (SPEC-0004, P34); the column Controller with what was read, and that time; the marks of every view stay, from what was read, under the notice of SPEC-0004, P34 for the controllers over the list, and the read is made again when a view takes it anew (P20; H22)                                                                                                                                                                                                                                                                                                           | P3, P20; SPEC-0004, P34; H13                           |
| The read of the providers not over the whole cluster | In the part of the providers, over its table: for each source that the host read namespace by namespace, or over none, or in the namespaces of the filter after a refusal over the whole cluster, with that refusal and the message of its answer, the namespaces that were read, or that none was, and the permission that covers the rest, `list` and `watch` on its resources over the whole cluster and `list` on `namespaces` (P3); "Not known" with that reason for a provider that nothing read answers for, never Available; what was read is followed, and its marks stand in every view (P20)                                                                                                                                                                     | P3, P10, P20; H13                                      |
| A kind of the read of the providers not served       | No notice, since a kind that the cluster does not serve is no refusal: where the cluster serves no `Provider` of `clusterctl`, as one that the operator alone installed (R1.14), the versions and the namespaces come from the objects of the operator, and an N/A of those columns says in its tooltip that the cluster serves no `Provider` of `clusterctl` (P10); where it serves no kind of the operator, as one that `clusterctl` installed, the Deployments alone tell the controllers                                                                                                                                                                                                                                                                                | P3, P10; SPEC-0004, P20; R1.14                         |
| Stale                                                | The marks of the host in the header of the list, a cluster that it cannot reach among them, which concern every part                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | SPEC-0004, P26; H9                                     |
| The definitions not listed                           | The providers from the inventory and the objects of the operator, their kinds and their contracts N/A with the reason and the permission (P10); the kinds served from the discovery, as SPEC-0004, P20 reads them                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | SPEC-0004, P20; R6.5                                   |
| An address with no Cluster, or with no filter        | In the details, the value of `details` as written; over the list, the value of `show` as written, and the Clusters that need a look                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | P2; SPEC-0004, P6                                      |
| Details of a Cluster that is not found               | As the details over the page of the Clusters say it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | SPEC-0004, P25                                         |
| A render error                                       | The error page of the template in the place of the part that threw, each part inside an error boundary of its own, keyed by the address of the page, so that the others stay; in the drawer alone for the details                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | AGENTS.md, "Renderer Components"; SPEC-0004, P15       |

On a cluster without Cluster API the page says what it found, and not only what
it missed: the root entry shows on every cluster (SPEC-0004, P4), so the
overview is often the first page of the extension that a user opens there. A
refusal is never an empty part, and a kind that the cluster does not serve is
never a refusal (DESIGN.md, "The states that are not the happy one").

### The theme

**P16.** Proposed: the view authors no color. The marks take the tokens that
SPEC-0003 gives them (SPEC-0003, P31), applied as SPEC-0004, P21 says; a status
of a card takes the variable of the token of its group as its color, which the
host asks of an extension (H3); an arc of a chart takes the value that the
active theme gives that token (H6), read in the render of an observer, so that a
change of the theme, of its variant or of the accent color draws the chart again
(H5, H6); the cards and the panels are drawn by the host in `--contentColor`
(H3); the buttons of the extension show their focus with the outline of
DESIGN.md; nothing tells a dark theme from a light one. The pull request checks
the page in both styles of the overview, cards and charts, in the dark and the
light variant of the theme `freelens` of 2.1.0, and in its High Contrast theme,
dark and light, with the screenshots of that check (kit, `docs/design.md`,
"Theme", "How it is enforced"; Manual verification).

### Safety

- **What it reads.** The kinds of "What the overview reads": those of the list
  through the stores that the list subscribes, and those of the read of the
  providers through stores of the extension's own (P3), at the versions that
  SPEC-0001, A2 names, the `Provider` of `clusterctl` at `v1alpha3` and the
  TenantControlPlanes within the terms that the maintainer decided (SPEC-0028,
  P16); the store of definitions of the host, which it only reads; one
  definition at a time by its name, for a reference (SPEC-0004, P3); and, by the
  decisions of the maintainer of 2026-11-29 and of 2026-11-30, in the overview
  and in every other view of the extension, the Deployments that carry the label
  of a provider, listed and watched by the selector of that label as P3
  proposes, of which the one list of P3 holds: kept, the name, the namespace,
  the `uid`, the `resourceVersion`, the `selfLink` and the labels, and of the
  status the condition `Available` and the counts of the replicas; read, the
  label of its provider and its availability; shown, its name and its namespace,
  the provider and the availability (P3, P10, P20). Never a Secret, never a
  ConfigMap, never a Pod, never a Deployment without the label of a provider,
  never the `spec` of a Deployment, the template of its Pods with their images,
  their arguments and their environment included, nor its annotations, one of
  which can hold that template (P3), never a workload cluster, never `v1beta1`,
  no field of the spec of a KubeadmControlPlane but those that the page of the
  Clusters reads (SPEC-0004, "What the view reads"; SPEC-0028, P10), and, of a
  `Provider`, its metadata, `providerName`, `type` and `version` (C2). The store
  of Deployments that the host keeps for its own pages is not the extension's,
  and no view reads it, subscribes it or loads it (P3).
- **What it shows.** No field of R3.36, no value of a variable or of a patch,
  and no annotation `kubectl.kubernetes.io/last-applied-configuration` of the
  kinds of SPEC-0005, P20, in the details over it as in those of the page of the
  Clusters.
- **What it writes.** Nothing: no create, no patch, no delete, and no request
  that creates an object, such as a review of access (kit, `docs/safety.md`,
  "Writing"). Its list offers none of the paths of the host that write: no
  selection, no menu and no remove button, whatever the store of the host holds
  selected (SPEC-0001, A7; SPEC-0004, P19); nothing of it opens the details of
  the host for an object of Cluster API, an object of the inventory included, or
  for a Namespace (SPEC-0001, A7; SPEC-0005, P5).
- **How the tests prove it.** The check of "Safety" of SPEC-0004 and SPEC-0005
  reads every module of `src/renderer/` and `src/common/views/`, the test files
  left out (`src/renderer/read-only.test.ts:1-2, 16, 28`), so it reads the
  modules of the overview, and fails on a call of a method that writes, on a
  request other than a GET, on the paths of R3.36, on a read of the variables
  and the patches and on the annotation of P20 of SPEC-0005 (SPEC-0004,
  "Safety"; SPEC-0005, "Safety"). It gains one case, in the place of the one of
  the first draft, which failed on any module that named the Deployments and
  would now fail the read that the maintainer decided: no module but
  `src/renderer/reads/providers-read.ts` and the module of the model
  `ProviderDeployment` holds the literal of the kind, `"Deployment"`, the
  literal of the group, `"apps"` or `"apps/v1"`, or the names under which the
  extension API exports the API and the store of the Deployments of the host.
  The patterns match those literals and those names, and no word: the words
  that name the kind and its permission to the user, as "Deployment" in a
  tooltip and "`deployments` of `apps`" in the line of a refusal, are built
  from the descriptor of the model, as `permissionOf` builds the words of a
  permission (`src/common/views/read-state.ts:433-435`), and the field
  `deployments` of the MachineDeployments, which the modules of the views
  name today (`src/common/views/context.ts:601-626, 717-724`), is no literal
  of the kind. The case is seen failing once on a line planted for the
  purpose, the line printed (kit, `docs/testing.md`, "Checks worth
  trusting"). That no object of the model keeps a `spec` or a template is no
  case of this check, whose patterns cannot tell whose `spec` a line reads
  (`src/renderer/read-only.test.ts:11-40`; `src/common/views/context.ts:553`
  reads that of a Cluster), and a line planted for it would fail the
  compiler and not the check: the case that can fail on it is the unit case
  of the model (`context-models.test.ts`, below). In Freelens, every
  request that the frame of the cluster sends to the groups that the views read,
  `clusterctl.cluster.x-k8s.io`, `apiextensions.k8s.io` and `apps` included, is
  a GET, a list or a watch; every request for Deployments that it sends while a
  page of the extension is shown carries the label selector
  `cluster.x-k8s.io/provider`, the list and the watch alike, on the page of
  the Clusters, with the details over it, and in the tree as in the overview
  (H15), and a Deployment that the session makes with no label of a provider
  reaches no view (P21); and every object of the fixtures has after the
  session the version that it had before, or the one that a write of the
  session itself gave it, which the session records from the answer of the
  server and checks that it changed; both are seen failing once, on a run in
  which the session patches a label of a fixture from the frame (SPEC-0004,
  "Safety").

## Tests

### Unit

The cases start from the objects of the fixtures of SPEC-0002 and of the nine
sets of SPEC-0028, read with the YAML reader of the scripts of the test
environment, as those of SPEC-0003, SPEC-0004 and SPEC-0005 do
(`test/fixture-sets.ts:22-29`), and a value that the schema rejects is written
at this layer only (kit, `docs/testing.md`, "The test environment has two
tiers"). What the overview shows of each state, the group of every object that
it counts, the Clusters that need a look, the cell Where of each, the rows of
"Why" and of "What is changing" and the rows of the providers, is written by
hand from the results that SPEC-0003 and SPEC-0028 give the objects of the sets,
and never computed by the code that it tests, in
`integration/__tests__/overview-expectations.ts`, which the unit tests and the
session in Freelens both read, as `tree-expectations.ts` serves both (SPEC-0005,
"Unit"). The functions of the overview live in `src/common/views/`, whose
program has neither the DOM nor Node (SPEC-0003, P35), and a case takes each
result of the model from `statusOf` with the context of SPEC-0003, since the
overview adds no rule of status. A case that reads a Kamaji set reads the nine
sets of the second pull request of SPEC-0028, which `main` holds ("Notes and
deviations").

- `src/common/views/overview-counts.test.ts` (P4, P5, P12): on each state, the
  group of P4 of every object of the six kinds, each counted once, from the
  expectations: the control planes, a KubeadmControlPlane or, on the Kamaji
  states, a KamajiControlPlane, found by the reference of their Cluster; the
  Machines of a control plane among the Machines; a Cluster with no control
  plane reference, that of `without-topology` with its reference removed by the
  case, counting no control plane; a Machine labelled with a Cluster that the
  overview did not read counted nowhere. The stale ones of a group other than
  Healthy in parentheses after its words, as on `kamaji-sleeping` and
  `kamaji-not-ready`, whose control plane and workers SPEC-0028, P1 expects with
  the mark of SPEC-0003, P25; a stale Healthy in its own group, left out of the
  share that the card calls healthy, seen failing once against a count that adds
  it to Healthy; Deleting, as on `deleting` and `kamaji-deleting`, in the group
  with no health, with `transparent` and no token, and the same objects at a
  time past their 15 minutes, which the case gives, in the group with no health
  past its threshold, in the token of a warning, seen failing once against one
  group for both (SPEC-0003, P31). The ClusterClasses counted by the class
  reference of the Clusters read: one that two Clusters name counted once, one
  that no Cluster names counted nowhere, and one in a namespace that the list
  does not read in the group Not read. A control plane that its reference names
  and that cannot be read, its definition refused by the case, or that is not
  found, in the group Not read, with the reason in the notice of its kind; an
  object that waits for an input in no group, and its panel waiting; a kind
  refused in every namespace of its load "Not counted", and in some "read in
  part", never a zero, seen failing once against a panel that counts what it
  has. The words, the color and the tone of each group as the table of P4 gives
  them, the tone `healthy` on Healthy alone, and every color the variable of a
  token of SPEC-0003, P31, or `transparent` for the group with no health and
  for no other, seen failing once against a color written by hand, since the
  check of the stylesheets reads no module (P4); the empty words of the host
  for one namespace, several and every one (H4). A copy left in `items`: a
  Cluster and its Machines of a namespace that the filter left, still among
  the items of their stores and not in the namespaces loaded, counted in no
  panel, in no count of the filter, in no group of "Why" and in no row, seen
  failing once against a count made from every item of a store (H19; P3).
  What needs a look, on each state, from
  the expectations: never the pause of a Cluster alone, the Cluster of `paused`
  needing a look exactly when the same Cluster with its pause removed by the
  case does, and a worker Machine of `healthy` paused by its own annotation,
  written by the case, needing one, as in the tree; never another activity
  alone, the Cluster of `kamaji-healthy`, Healthy with its activity Unknown
  (SPEC-0028, P1, P9), and the MachinePool of `machine-pools` with its Machine
  made `Ready` by the case, Healthy with its activity Unknown (SPEC-0003, P1),
  needing none; seen failing once against the rule of the tree, which counts the
  activities (SPEC-0005, P13). A management cluster of 200 Clusters and 2,200
  Machines that the case builds with the generation of P17: every count right; a
  change of one Machine that evaluates again that Machine and the objects whose
  context holds it, and no other, counted by a spy on `statusOf`, seen failing
  once against a computation that evaluates every object again; and the groups,
  the filter and the rows of P8 and P9 computed once for that change, never at a
  render. The evaluation in slices on that management cluster, the next slice
  queued through a function that the case gives in the place of the frame of
  the browser: each slice the Machines of whole Clusters, in a task of its own,
  eleven slices for a pass at the size that P12 proposes; the parts that need
  the results of the Machines, the list among them with no row, waiting until
  the first pass ends; and changes that keep coming during a pass, one written
  by the case at every slice of three passes running, then none: each pass
  ends in its eleven slices and is never restarted, at most one pass waits, the
  parts show the values of the last complete pass, and each change shows at
  the end of the pass that took it, the last after the pass that follows the
  changes, seen failing once against an evaluation that a change restarts,
  which ends no pass while the changes come (P12).
- `src/common/views/overview-cells.test.ts` (P6): the cell Where of each Cluster
  of each state, from the expectations, its kinds in the order of P6, the counts
  in the words and the order of `countWords`, and the word of the health for a
  kind of which a Cluster has one; "None" with its tooltip; the tooltip with
  each object, its health and what it rests on, twenty at most and then how many
  more, on a Cluster of thirty Machines that need a look, built by the case; the
  value by which the column sorts, the number of objects that need a look and
  the worst health first; and the cells Activity, Condition and Status of each
  Cluster equal to those of `rowCells` of the page of the Clusters, seen failing
  once against a cell of its own; and the words of the cell equal to the first
  words of the groups of P4 for the same objects, so that the page has one
  vocabulary.
- `src/common/views/overview-address.test.ts` (P2): `details` and `show` read
  and written; each form of `show`; the empty value; a word of health in another
  case, a kind of no panel, a group with a part missing and a value of another
  form, each naming no list, with the Clusters that need a look and the value as
  written; the address that a door writes, with no parameter of an empty value
  (SPEC-0005, "Notes and deviations", `treeParams`).
- `src/common/views/overview-filter.test.ts` (P7): on the fixtures of every
  state, the Clusters that each value of `show` keeps, from the expectations,
  and its count; `holds:` for each kind of P4, and for `Cluster` the Clusters
  that need a look themselves; `reason:` and `provider:` for a group and a
  provider of the cases below; `stale` keeping the Clusters of `paused` and of
  `kamaji-paused`, their health marked Paused (SPEC-0003, "Freshness");
  `changing` leaving out a Cluster whose one activity is Unknown, as that of
  `kamaji-healthy`; `health:Healthy` keeping no Unhealthy Cluster, seen failing
  once against a filter that matches the word as the search of the host does
  (H10); the counts waiting while a Cluster that they count waits for an input.
- `src/common/views/overview-reasons.test.ts` (P8): on each state, the groups of
  the expectations, each with its kind, its group of P4, what its health rests
  on and its numbers of objects and of Clusters: the condition, its status and
  its reason for a kind that one condition sums up, as the KamajiControlPlane of
  `kamaji-version-refused`, Degraded from `TenantControlPlaneCreated` `False`
  `Pending` (SPEC-0028, P1); the words of SPEC-0005, P10 without their numbers
  for a kind that no condition sums up, two MachineSets of different numbers of
  Machines in one group; the reason of SPEC-0004, P18 for an object that cannot
  be read; the cause of the mark for a stale health with nothing else to look
  at, as Older generation. One group for the Machine of `machine-without-node`
  copied by the case into three Clusters, three objects and three Clusters, seen
  failing once against a grouping by the message, which names its object (R2.89
  to R2.93). The order of P8, worst first and the larger groups first within a
  tone; eight groups, then all; the id of each group, its parts encoded and
  joined by a semicolon, read back to the same group, also for a reason of a
  provider that holds a semicolon, written by the case; the tooltip with twenty
  objects at most and then how many more.
- `src/common/views/overview-changes.test.ts` (P9): on each state, the rows of
  the expectations, one for each activity of each Cluster other than Idle and
  Unknown, with its state, its start, or none where the project wrote none, and
  its tone at the time of the case; none for `healthy`, nor for
  `kamaji-healthy`, whose activity is Unknown (SPEC-0028, P9); the cell Through,
  with the `source` of the activity for a Provisioning through a part, where the
  expectations name one, and N/A with the condition that it comes from for every
  other row, the Cluster's own Provisioning, its Rolling out, its scaling, its
  Remediating and its Upgrading among them; the tooltip of an activity with no
  threshold, Blocked, Unknown or Paused; the order of P9, the oldest start first
  within a tone and those with no start last; an activity that passes its
  threshold at an instant that the case gives, which moves its row, and the
  group of P4 of its Cluster, at that instant and not before, seen failing once
  against an evaluation at the time of the first render alone; eight rows, then
  the count.
- `src/common/views/provider-rows.test.ts` (P10): from the definitions of
  the first tier, the rows `cluster-api`, `bootstrap-kubeadm`,
  `control-plane-kamaji`, `control-plane-kubeadm` and `infrastructure-docker`,
  in that order, the order of the types of `clusterctl` and then of their labels
  (C2), each with its kinds, their served and storage versions and their
  contract labels, the core with no contract; no row for the Cluster API
  Operator, whose components carry no label of a provider (SPEC-0003, P24;
  cluster-api-operator:config/default/kustomization.yaml:12-15), nor for the
  inventory, whose definition carries none (C1); the `Provider` of `no-status`,
  `infrastructure-docker`, giving its row the version `v1.14.4`, its type and
  its namespace (`integration/fixtures/no-status/provider.yaml:1-9`); a
  `Provider` that the case writes for a provider that no definition names, a row
  of its own with its kinds N/A and the reason. With objects of the operator
  that the case writes, as the operator writes them (R2.88): the version from
  `status.installedVersion`, `spec.version` after it as the one wanted while the
  two differ (SPEC-0016, P2), and the column Controller Available with its time
  while `Ready` is `True`, and Not available while it is `False` (SPEC-0003, P24); an
  object of the operator that is Provisioning, with no version installed,
  showing Provisioning and its `spec.version`; with none, Not known and why, for
  each reason of P10; an object of the operator that is Provisioning with no
  `spec.version` set, showing Provisioning alone. With Deployments that the
  case writes, each with the label of a provider and the status that
  Kubernetes writes (H20): one, `Available` `True` with one available
  replica, Available since its transition; one, `Available` `True` with no
  `availableReplicas` in its status, as one scaled to none, Not available with
  no instant and the reason that no replica runs, seen failing once against a
  rule that reads the condition alone; one with `availableReplicas` 0, the
  same; one, `Available` `False`, Not available since its transition, with
  the reason that the cluster wrote; one with no `Available`, Not known; two
  of one provider, both available, since the later transition, and one of
  them `False`, Not available since the earlier of those that are `False`;
  none not available and one with no `Available`, Not known; a Deployment and
  an object of the operator of one provider, the Deployment winning and the
  tooltip saying that the two disagree, as for a Deployment scaled to none
  whose object of the operator reads `Ready`; the object of the operator
  alone giving the controller while the Deployments are held back; a
  Deployment with no label of a provider, as that of the operator, never a
  row. The tooltip of the column Controller with the name and the namespace
  of each Deployment. The read refused, for each of its three sources, with
  the notice of the part and the columns of that source N/A or Not known; not
  followed, with what was read and the time of the read; read namespace by
  namespace in the one namespace that the frame knows, with the rows of what
  that namespace holds, "Not known" for the others with that namespace named
  and the permission that covers the rest; read over none, every Controller
  "Not known" with that reason and the permission, each seen failing once
  against a part that says "Not known" with no reason; a cluster that does
  not serve the Clusters at `v1beta2`, with Version and Namespace N/A and
  Controller "Not known", each with its tooltip (P15); and a cluster that
  serves no `Provider` of `clusterctl`, the versions from the objects of the
  operator, with no notice and the tooltip of P10 on an N/A (P15). The
  Clusters that each provider serves, by the fields of
  P10, the nine Kamaji Clusters for `control-plane-kamaji` and every Cluster for
  the core.
- `src/common/views/read-state.test.ts` (P3, P15, P20): the values `inventory`
  and `deployments` of `KindFeeds`, each with the notice of the part of the
  providers; a source refused over the whole cluster, which holds back that
  source and no kind of the list; a refusal told from the code of the answer
  that the handler of the load received, and a load that ended empty with no
  call of its handler told as a kind with no object (H16); no notice of the
  list or of the tree for a source of the read of the providers that was
  refused or that failed, the kinds of the operator included, and none for
  one read namespace by namespace; and, while a source of that read is not
  followed, the notice of SPEC-0004, P34 for the controllers among those of
  the list and of the tree, with the time of the read, in one notice with
  that of the list where the list is not followed either.
- `src/common/status/freshness.test.ts` (P10; SPEC-0003, P24, as amended), its
  cases of Controller not available
  (`src/common/status/freshness.test.ts:317-391`): the mark carries the
  `reason` that `controllers` gives, beside its provider and its time, seen
  failing once against a mark built as today, `{ cause, provider, since }`;
  an entry with no reason gives a mark with none, as a context built before
  this spec does; and the reason changes no other rule, the same object marked
  or not with and without it.
- `src/common/views/context.test.ts` (P20): `controllers` from what the read of
  the providers holds, one value and one version for the context of a list and
  for that of a view of one Cluster built on the same objects; not given while a
  store of the read loads, the marks of the Cluster of `healthy` and of its
  Machines waiting, seen failing once against a context that gives an empty
  record meanwhile; with a Deployment of `cluster-api` whose `Available` is
  `False`, written by the case, the mark Controller not available, with its
  provider, its time and the reason that the case wrote, on the Cluster of
  `healthy`, on its MachineDeployment and on its Machines, and with one of
  `infrastructure-docker` on its DevCluster alone; with the Deployments refused
  and an object of the operator that is `Ready`, the controller of that provider
  from the operator and the others noted as not known; with both sources refused
  or failed, or read namespace by namespace with a namespace refused, a record
  held back, the note of each controller that the model does not know and no
  mark; with one kind of the operator refused and the others read, that kind
  held back alone, the others and the Deployments giving their controllers and
  their marks, seen failing once against a context that holds back the seven
  kinds together; with a read that is not followed, the record of a read that
  is, and the mark from the Deployment that is not available, seen failing
  once against a context that holds back a read for that reason alone; with a
  read namespace by
  namespace, the mark from the namespaces read, and the note of not known, never
  available, for a provider that none of them holds; with a Deployment that
  writes `Available` `True` and no available replica, the mark, with no instant
  and with the reason that no replica runs, seen failing once against a mark
  that carries no reason; and no object of the operator read from the namespaces
  of the filter but by the second load that follows a refusal over the whole
  cluster (P3). A copy left in `items`: an object of a namespace that the filter
  left, still among the items of its store, in no context (H19; SPEC-0004, P19).
- `src/common/views/cluster-cells.test.ts`, `cluster-details.test.ts`,
  `tree-rows.test.ts` and `node-details.test.ts` (P20), the list, the details
  and the tree: with the Deployment of `cluster-api` not available, the word
  "stale" after the health of the row of `healthy`, its tooltip with the cause,
  the provider, the reason and the time, the cause with the reason next to the
  health in the details of the Cluster, and the same on the rows of the tree and
  in the details of a node, one tooltip in all of them; with the read refused,
  no mark in any of them, the note that the availability of the controller of
  each provider is not known, and after the notes of the details of the Cluster
  and of a node the one line with the read that was refused, the message of the
  answer and the permission, once, and no notice for it among those of
  `treeNotices` and `listNotices` (`src/common/views/read-state.ts:538, 560`),
  seen failing once against the notice that the kinds of the operator give
  today; with a read that is not followed, the mark kept in every one of them,
  the time of the read in its tooltip and beside the cause, the line of the
  details with the words that the controllers were read once, at that time, and
  are not followed, and the notice of SPEC-0004, P34 for the controllers among
  those of the list and of the tree; with a read that did not cover the whole
  cluster, the marks from what was read, the notes for the providers not known,
  and the line with the namespaces read, or that none was, and the permission
  that covers the rest; with a refusal over the whole cluster and a second load
  that read the namespace of a provider, the mark from it, as the page of the
  Clusters gives it today from the objects of the operator of that namespace,
  and the line with the refusal and the namespaces read; and with a Deployment
  that writes `Available` `True` and no available replica, the mark with the
  reason that no replica runs.
- `src/renderer/api/context/context-models.test.ts` (P3): the model of the
  `Provider` of `clusterctl`, its kind, its version `v1alpha3`, its scope and
  its `apiBase`; `providerName`, `type` and `version` typed, and no status; it
  fits the input of P10; and it is not in `customResources`. The model
  `ProviderDeployment`, at `apps/v1`: an object built from a Deployment with a
  template, with the annotation that `kubectl apply` writes and with three
  conditions keeps what P3 lists, its name, its namespace, its `uid`, its
  `resourceVersion`, its `selfLink` and its labels, and of its status the
  condition `Available` and the counts of its replicas, and nothing else: no
  value of `spec`, no template, no annotation, no managed field and no other
  condition, seen failing once against the class of the host, which keeps
  them all (H14, H15). It is the case that can fail on a `spec` or a template
  kept, which the check of the modules cannot (Safety). The model is not in
  `customResources` either.
- `src/renderer/reads/page-reads.test.ts` (P3): the kinds of the list of the
  overview are those of the list of the page of the Clusters, from the one
  function of `src/renderer/reads/page-stores.ts`, seen failing once against an
  overview that names a list of its own, and no kind of the operator among the
  dependent stores of either; the source of the mounted page published while the
  overview is mounted, and dropped as it unmounts
  (`src/renderer/reads/cluster-source.ts:23-57`).
- `src/renderer/reads/providers-read.test.ts` (P3, P20), on the stub of the SDK,
  whose `KubeApi` the first pull request makes a function that returns an object
  of another class, as the host does (H13; P3). A module can still declare a
  class that extends it, as the probe declared one (H15), and the planted
  failure below needs one; the object that `new` builds then has the prototype
  of the class of the stub, never that of the subclass. The class of the stub,
  which has a constructor alone today (`test/freelens-extensions.ts:985-989`),
  gains a `getWatchUrl` that builds the address as the host builds it, the query
  of the listing with `watch` and the resource version, then the query given
  (freelens:kube-api.ts:812-818), since the case asserts that address. The case:
  the stores built in the effect of the first holder and never registered, one
  for each kind that the cluster serves and none for a kind that it does not;
  none on a cluster that does not serve the Clusters at `v1beta2`; one
  `loadAll`, given its handler, and then one `subscribe` for each, under one
  `AbortController`; the selector in the query of the list of the Deployments,
  and in the address that `getWatchUrl` of the built API gives, which the case
  asserts, an own property of that object, seen failing once against an API that
  gives the selector by a method of a class that extends `KubeApi`, which the
  stub, as the host, never calls; no selector for the `Provider` and the kinds
  of the operator; the store of the `Provider` built only while the overview
  holds the read, and stopped alone as it lets go; a second holder building
  nothing and sending nothing while every source was read and is followed, and a
  second holder that takes the read while a source is held back, or is not
  followed, reading that source anew and no other; the read let go by a
  microtask queued as its last holder lets go, its controller aborted then, and
  kept when a holder takes it again before that microtask, as at a navigation
  and at the second run of an effect (H17); its state for a refusal, told from
  the code 403 of the answer that the handler received while the promise
  resolved with an empty array and the store read loaded and not failed, seen
  failing once against a read that asks the store whether it failed (H16), for a
  failure, for a load in which some namespaces failed and for a load that the
  host does not follow, each from the code of the answer and never from its text
  (SPEC-0004, P25); what the read records of its cover, from the context of the
  store of the stub: over the whole cluster with more than one namespace known
  and no accessible namespaces; namespace by namespace, with the namespaces,
  where accessible namespaces are set and where one namespace alone is known;
  and over none where none is known, no request sent and the load ended with no
  failure; after a refusal over the whole cluster, one load more in the
  namespaces of the filter, given to `loadAll` with the handler, with the same
  selector in the query of its lists and in the address of its watches, and
  `subscribe` called after it alone, the controllers from what it holds and the
  cover naming those namespaces, seen failing once against a read that makes no
  second load; no second load where the filter selects every namespace known, or
  where accessible namespaces are set; a namespace refused in the second load
  holding that store back whole, and no other store; at a change of the
  filter, the namespaces now selected loaded, and the objects of those that it
  left, which `items` keeps (H19), given to no view; a source held back, and a
  source that is not followed, read again when a view takes the read anew and
  at the refresh of the tree, what was read kept until the new read ends, and
  no other source with them.
- `src/renderer/pages/clusters-page-v1beta2.test.tsx`,
  `src/renderer/details/cluster-details-v1beta2.test.tsx`,
  `src/renderer/pages/cluster-tree-page.test.tsx` and
  `src/renderer/reads/cluster-namespace-read.test.tsx` (P20): each view holds
  the read of the providers while it is mounted and lets it go as it unmounts,
  the details over a page and those of a node holding nothing themselves; the
  dependent stores of the list of the Clusters hold no kind of the operator;
  the rows of the list show at once, their marks showing the spinner until
  the first loads of the read have ended; the tree shows the spinner of the
  host in the place of its rows until the first loads of the read of the
  providers that tell the controllers have ended too; with a read of the
  providers that ends last, after every load of the tree, on the objects of
  `rolling-out`, the expansion at first is computed then, the nodes of the
  objects that need a look expanded as the expectations of the tree give
  them, seen failing once against a tree shown on its own first loads, which
  opens with the Cluster alone expanded and stays so (SPEC-0005, P13); with
  that read refused, the tree shows as soon as the refusal has come; the node
  that the address names is shown and scrolled to in that first render; and
  with the read refused each view draws whole, with no notice over its list
  or its tree.
- `src/renderer/pages/overview-page.test.tsx` (P1 to P16), on the stub of the
  SDK, which gains the `StatusCard`, the `PieChart`, `getOverviewStyle()` and
  the active theme as the host declares them (`test/freelens-extensions.ts`;
  AGENTS.md, "Tests and tooling"): the page with its parameters and its title;
  each state of P15 with its words, the spinner until the first loads end and
  never a zero; the list with the spinner of the host and no row until the
  first pass of the evaluation of the Machines ends, whatever the value of
  `show`, and then the rows of its filter, seen failing once against a list
  that draws its rows before (P12); the panels as charts while the stub gives
  `"charts"` and as cards while it gives `"cards"`, rendered again when it
  switches; the props of
  each `StatusCard`, its title, its total, its statuses with the variable of the
  token as their color and their tone, its empty text, its `onClick` and its
  `data-testid`; the datasets of each `PieChart`, their colors the values that
  the active theme gives the tokens, and new ones when the theme changes, seen
  failing once against colors read at the mount alone; the title of a ring a
  button; the list layout with its id, its store and its dependent stores from
  the adapters, no selection and no menu, sorted at first by Condition, and its
  header with no namespace filter; the buttons of the filter with
  `aria-pressed`, and the address that each door writes through `navigate`; the
  focus on the button of the filter that a door pressed; "Why", "What is
  changing" and the providers, eight rows and then a button, their buttons and a
  click on a row; the part of the providers with its notice while a source of
  its read is refused, with the time of the read while it is not followed, and
  with the namespaces read and the permission while it did not cover the whole
  cluster, the other parts drawn; the details over the page, keyed by the
  address, the focus back on the name that opened them; an error thrown in one
  part shown in that part alone, the others drawn.
- `src/renderer/index.test.tsx` (P1, P2): three pages, the overview with the
  parameters `details` and `show`; the root entry with the page of the Clusters
  as its target, as before, and its two children, "Management Cluster" with the
  order 10 and "Workload Clusters" with the order 20, text only;
  `customResources` as before.
- `src/renderer/styles.test.ts` (P4, P6, P14, P16): the stylesheet of the
  overview holds no color but tokens and `transparent`; its six rings share one
  row in the window that Freelens opens, 1440 px wide, 16 px apart, and its
  cards have columns at least 200 px wide; "Why" and "What is changing" lie side
  by side in that window and one under the other in one 1280 px wide, sharing
  the row whole also where a third would fit (`auto-fit`); the cells of its
  tables and of its list hold one line and cut what overflows with an ellipsis,
  as those of the list of the Clusters (`src/renderer/styles.test.ts:120-161`);
  the columns of its three tables, as those of every table of the host that a
  view draws, take their width from a rule that names the cell of the host too,
  fit at their smallest in the narrowest table that a window gives them, and
  show the longest kind, health, activity and instant whole in a window 1728 px
  wide, and the health and the activity in one 1440 px wide too; the page, the
  list and the list layout form a chain of flexible boxes, each with
  `min-height: 0`; its buttons show their focus with the outline of DESIGN.md,
  as those of the page of the Clusters (`src/renderer/styles.test.ts:163-178`);
  each seen failing once on a planted value.
- `src/renderer/read-only.test.ts` (Safety): the check over the modules of the
  overview and of the read of the providers, and its new case of the literals
  of the Deployments, seen failing once on a planted line, the line printed.
- `test/restricted-access.test.ts` (P15, P20): the kinds of the identity are
  those of the models of the page, of the tree and of the overview, each under
  its group, the seven kinds of the operator no longer among the kinds of the
  page (`PAGE_KINDS` of `integration/__tests__/restricted-access.ts:52-69`)
  but among those of the read of the providers; the grants of that read over
  the whole cluster, on `deployments` of `apps`, on the kinds of the operator
  and on the `Provider` of `clusterctl`, are those that the cases name; and
  the refusals that each case expects hold those of that read that its grants
  leave, each by its status and its address, the selector of the label
  included for the Deployments
  (`integration/__tests__/expected-refusals.ts`; H16).
- `test/large-management-cluster.test.ts` (P17): the generation of the large
  management cluster, as P17 says.
- `test/real-project-checks.test.ts`: the rows of the table of
  `clusterctl upgrade plan`, read from its standard output alone, which the
  case writes as the command prints it (upgrade_plan.go:104-123), the lines
  before the header of the table skipped, as those that it prints first of
  cert-manager and of the contract, and those after it (H21), and their
  comparison with the rows of the providers.
- `test/overview-expectations.test.ts`: the expectations name every state of the
  fixtures and the objects of its set alone.

### In Freelens, on the definitions and the fixtures

`integration/__tests__/overview.tests.ts`, a session on the cluster of the
definitions with the fixtures of every state of SPEC-0002 and of SPEC-0028, each
in its namespace (SPEC-0004, P33), which fails on any error that either process
logs (AGENTS.md, "Workflows"), and runs in the integration workflow on Freelens
2.1.0, the release of its matrix (SPEC-0001, A8). Like the sessions of the
Clusters and of the tree, it fails at its start when the fixtures were applied
more than 25 minutes before it, the window in which their marks hold (SPEC-0004,
"Notes and deviations"); it sets the metrics of the root page to 1280 by 900 CSS
pixels (SPEC-0005, "In Freelens"); and it finds a row once the list shows only
the rows that a search keeps, and a cell by what it holds, never by the class of
its column (TESTING.md, "How a session finds a cell"). It selects in the filter
of the page the namespaces of every state, and reads what it expects from
`overview-expectations.ts` at the time of the session.

1. The entry and the page: the root entry "Cluster API" shows its two children,
   "Management Cluster" and then "Workload Clusters", text only; the first opens
   the overview, which it marks active, with the root entry, and the second the
   page of the Clusters, as before (P1; H8). The page is titled "Management
   Cluster", and its header holds the namespace filter of the host, whose choice
   sets the namespaces that the list loads, as the step reads from the requests
   of the frame (H9, H19). Until the first pass of the evaluation of the
   Machines has ended, the list shows the spinner of the host and no row, and
   then the Clusters that need a look: the step records each row that the list
   draws from the click on, and finds none drawn while the counts of the filter
   show the spinner of the host (P12).
2. The numbers as charts, the default of the profile of the session (H2): a ring
   for each of the six kinds, each count of its legend as the expectations give
   it, the color of the mark of each badge of the legend the value of the token
   of its group in the frame (freelens:chart.tsx:212-245; H6), and its title a
   button with the noun and the total (P4). Then the session picks Cards in the
   preferences of the root frame, Personalization, Overview style, by the tile
   `overview-style-cards` (H12), and comes back to the page: with no load of the
   frame again (H2, H18), each panel is a `StatusCard` that is one button,
   with its title, its total, "N% healthy" and "N failing" as the host gives
   them, its statuses in the order of P4 with their counts, and each
   part of its bar in the value of its token (H2, H3). At its end it picks
   Charts again, also when a step failed. With the root page at 1024 by 900 CSS
   pixels, the panels take fewer columns, "Why" and "What is changing" stand as
   the width of the page lets them, which the step records, no part scrolls
   inside, and the page does not scroll across (P4, P9; kit, `docs/design.md`,
   "Interaction and performance").
3. What needs a look: with `show` empty, the list holds the Clusters that need a
   look, as the expectations give them, under "Clusters that need a look" and
   their count; the Cluster of `kamaji-healthy`, Healthy with its activity
   Unknown, is not among them, and with "Every Cluster" its cell Activity says
   Unknown with the note of SPEC-0028, P9 in its tooltip (P5). The cell Where of
   each Cluster listed, its words and its tooltip, as the expectations give
   them; every cell one line, and the parts of the cells of Activity and
   Condition at least 2 px apart, read from the boxes of their elements
   (SPEC-0004, P12); the rows sorted by Condition, worst first. The list draws
   twenty rows in a height of its own and scrolls them itself, the page
   scrolling as a whole, which the step reads; it also records whether the list
   layout draws its rows in a column whose height the page gives, the fact that
   P6 leaves to this pull request (P6).
4. The filter: each button with the number of the Clusters that it keeps, as the
   expectations give it, the button of the list shown pressed; "Every Cluster"
   lists every Cluster of the fixtures, "Unhealthy" none whose health is
   another, and "Stale" those of `paused` and of `kamaji-paused` among others;
   each press writes `show` and adds an entry to the history, so that Back shows
   the list of before, with the button of its value pressed (P2, P7).
5. The doors of the parts: the card of the Machines, or the title of their ring,
   shows the Clusters that hold a Machine that needs a look, writes `show`
   `holds:Machine`, and moves the focus alone, to the button of the filter that
   says so, in view, which the step reads; it records whether the page could
   bring the header of the list into view there, the fact that P14 leaves to
   this pull request; the count of the Clusters of the first group of "Why"
   shows the Clusters of that group (P8); the count of `control-plane-kamaji`
   shows the nine Kamaji Clusters, and that of `control-plane-kubeadm` those
   whose control plane is a KubeadmControlPlane (P10). The same by the keyboard,
   Tab and Enter, through the doors in the order of P14.
6. What is changing: the rows of the expectations, in the order of P9, each
   start in the date component of the host, the activities that are Blocked
   first and Paused last; its button shows every Cluster that is changing. The
   name of a Cluster opens its details over the overview, their left edge at 480
   px of the frame (SPEC-0005, H19), and Escape closes them, the focus back on
   the name (P11); the part of the column Through opens the tree of its Cluster
   at its node, with its details (SPEC-0005, P2).
7. The providers: the rows `cluster-api`, `bootstrap-kubeadm`,
   `control-plane-kamaji`, `control-plane-kubeadm` and `infrastructure-docker`,
   in that order; `infrastructure-docker` with the version, the type and the
   namespace of the `Provider` of `no-status`, and the others with N/A and its
   tooltip in the columns Version and Namespace, and in the column Type the
   one that the prefix of their label says, which is never N/A (P10); the
   kinds and the contracts of each from its definitions; and Not known in the
   column Controller of every row, with why, since the first tier holds no
   object of the operator and no Deployment that carries the label of a
   provider (TESTING.md, "The definitions alone"; P10).
   The filter selects the namespaces of the states, and the `Provider` of
   `no-status` is read whatever it selects, as the step checks with the
   namespace of `healthy` alone selected (P3). The session of P21 checks
   Available and Not available.
8. Live, on `healthy`: a status that the session writes on a worker Machine
   through the status subresource, with `Ready` `False`, moves that Machine to
   its group of Unhealthy in the numbers, adds the Cluster of `healthy` to the
   list, with the Machine in its cell Where, and a group to "Why", with no
   reload (P13). The session undoes the write at its end, also when a check
   failed, and records each write of its own, and each undo, by the version that
   the answer of the server carries, and checks that it changed (kit,
   `docs/testing.md`, "Checks worth trusting"; SPEC-0005, "In Freelens", 6); the
   check of step 10 takes them as writes of the session.
9. The details over the overview: a click on a row of the list opens the details
   of its Cluster over the page; their row Tree opens the tree of the Cluster,
   and their references to its objects of Cluster API open the tree at their
   node; no door of the overview opens the details of the host for an object of
   Cluster API (P11; SPEC-0001, A7).
10. The read-only check of "Safety", on the fixtures, seen failing once on a run
    in which the session patches a label of a fixture from the frame.
11. The last step, on the cluster of P18, which has no definition of Cluster
    API, opened from the catalog as the session of the fixtures opens its own
    (`integration/__tests__/extension-helpers.ts:785-787`): the overview says
    that Cluster API is not installed, with the words of the page of the
    Clusters, that `clusterctl init` or the Cluster API Operator installs it,
    that the cluster serves no kind of the operator, and that no definition
    carries the label of a provider (P15); the page of the Clusters says that it
    is not installed (SPEC-0004, P20); and no request of the frame goes to a
    group of Cluster API or of the operator, and none for Deployments carries
    the selector of the label of a provider, since the read of the providers
    does not start there (P3).

### A large management cluster

**P17.** Proposed: the large management cluster is no state of the fixtures. A
session of its own, `integration/__tests__/overview-large.tests.ts`, makes it at
run time in a namespace of its own, `freelens-capi-overview-large`, which is the
namespace of no state, from manifests that it generates from the objects of
`healthy`, as the session of the tree makes its large Cluster (SPEC-0005, P22):
200 Clusters, each a copy of the Cluster of `healthy` with its DevCluster, its
KubeadmControlPlane with one Machine, its MachineDeployment and its MachineSet
with ten worker Machines, each a copy of the first worker of the set, as the
large Cluster of the tree copies it, and its two MachineHealthChecks, each
object named apart and owned by its own objects, the counters of each at its
Machines; and the ClusterClass of `healthy` with its templates, once. That is
2,200 Machines. The Machines come without their infrastructure machines and
their bootstrap configs, which neither the overview nor the details of a Cluster
read (P3; `src/renderer/reads/page-stores.ts:47-56`), so that the set holds
about 3,600 objects, 18 for each Cluster, less than half of the 8,000 that the
40 of each would make with them. A copy carries only what the controllers write
in that state, which the set of `healthy` captured (kit, `docs/testing.md`, "The
test environment has two tiers"). The generation is a pure function of
`integration/__tests__/large-management-cluster.ts`, with its unit test, as
`large-cluster.ts` makes the Cluster of SPEC-0005, P22
(`integration/__tests__/large-cluster.ts:6-17`): every copy named apart, every
owner reference naming an object of the set, the labels of each object naming
its own Cluster, and the counters adding up to the Machines. The session applies
the set through the function of the scripts that the session of the tree uses,
and deletes its namespace at its end, also when a step failed, and checks that
it is gone (SPEC-0005, P22).

Time. The scripts applied 922 objects in 52.6 s and deleted them in 77.0 s
(SPEC-0005, P22), so about 3,600 would take about three and a half and five
minutes at that pace, which the 25 minutes of the step of the tests share with
every other session, as does the window of the marks of the fixtures (SPEC-0005,
P22). So the session runs in a step of its own of the integration workflow,
after the step of the tests, through a configuration of its own,
`vitest.integration-large.config.ts`, as the sessions of the real tier have
theirs (`vitest.integration-real-project.config.ts:1-20`), and the configuration
of the integration tier leaves it out as it leaves those out
(`vitest.integration.config.ts:5-9, 18-19`). Its step has a limit that the pull
request sets at about three times the apply, the deletion and the session that
it measures on a runner, as SPEC-0005, P22 set its own. The filter of the page
selects the namespace of the set alone, so the session reads no fixture, and the
window of their marks does not bind it. The reasons: P12 holds a management
cluster of hundreds of Clusters and thousands of Machines, which no test reaches
today, and no capture can make 200 Clusters on a runner of CI.

The session, on that namespace alone:

1. The numbers: 200 Clusters, 200 control planes, 200 MachineDeployments, no
   MachinePool, with the empty words of the host, 2,200 Machines and one
   ClusterClass, each in the group that the expectations of `healthy` give its
   original; "Why" says that nothing needs a look, and "What is changing" that
   nothing is changing; the list with "Every Cluster" counts 200, and the rows
   of its table in the page are far fewer, which the virtual rows of the host
   draw (P12).
2. The time: from the navigation to the numbers drawn, the time, the CPU of the
   renderer and its long tasks, recorded through CDP, as the probe of SPEC-0005
   recorded them for the page of the Clusters (SPEC-0005, H24), and the same for
   the page of the Clusters on the same namespace, and the time of each slice
   of the evaluation and of the whole of it (P12). The pull request sets their
   limits from what it measures, and records the times under "Notes and
   deviations", the fact that P12 leaves to it.
3. Live: a status that the session writes on one worker Machine through the
   status subresource, with `Ready` `False`, moves one Machine from Healthy to
   Unhealthy, lists its Cluster among those that need a look, and adds a group
   of one object to "Why", with no reload, within a time that the step records;
   the session records the write and its undo as step 8 of the session of the
   overview does.
4. The read-only check of "Safety": every request that the frame sends meanwhile
   to the groups that the overview reads is a GET, a list or a watch.

Amended on 2026-12-28, after the approval of M2, under the delegation: before
step 4, a step 5 opens the page of the Machines on the same set, waits for the
2,200 Machines that its header counts, and records the same times, then those of
the filter by one Cluster (SPEC-0008, "Notes and deviations").

### A cluster without Cluster API

**P18.** Proposed: the test environment gains a kind cluster with no definition
of Cluster API, `freelens-capi-bare`, which `pnpm e2e:cluster:up:bare` makes, at
the version of Kubernetes of the cluster of the definitions, applying nothing,
and `pnpm e2e:cluster:down` deletes with the others; the scripts check its
target before every request, as they check that of each of their clusters
(`checkTarget` and `verifyTarget` of `e2e/scripts/commands.mts:321-342`,
called at :349 and :375; TESTING.md, "Safety"). The integration workflow makes
it after the cluster of the definitions and adds its kubeconfig to the profile
of Freelens dev as an entry of its own, next to those of the cluster of the
definitions and of the restricted identity, and the last step of the session
of the overview opens it (step 11). The reasons: the root entry
shows on every cluster (SPEC-0004, P4), and the overview is its first child
(P1), so the state that a cluster without Cluster API gives is the one that most
users who open another cluster see first; it says what it found from the store
of definitions of the host, which only a cluster without the definitions loads;
and no session reaches it today, the page of the Clusters and the tree checking
it with unit cases alone
(`src/renderer/pages/clusters-page-v1beta2.test.tsx:957-972`;
`src/renderer/pages/cluster-tree-page.test.tsx:344-359`). The cost is a kind
cluster more on the runner, whose image the cluster of the definitions has
already pulled; the pull request measures its time. It departs from SPEC-0002,
whose test environment has two tiers, and three clusters since SPEC-0028 added
that of the captures (SPEC-0028, P2; `e2e/scripts/commands.mts:169-175`): the
scripts keep a closed list of their clusters
(`e2e/scripts/commands.mts:174-175`), which gains this one, for `down` and for
the check of the target ("Changes to the approved specs").

### The controllers, on every view

**P21.** Proposed: the cluster of the definitions runs no controller of a
provider (TESTING.md, "The definitions alone"), and a Deployment applied there
is no static fixture: Kubernetes reconciles it and writes its status itself.
So Available comes from the real project, whose controllers run ("With the
real project", 1 and 4), and Not available from a session of its own,
`integration/__tests__/controllers.tests.ts`, in the step of the tests of the
integration workflow, which makes through the scripts of the test environment
a namespace of its own, `freelens-capi-controllers`, the namespace of no
state, with three Deployments that pull no image: one of `cluster-api`, of one
replica whose Pod no node can take, by a node selector that no node of the
cluster carries, which Kubernetes writes `Available` `False` in its first
status; one of `bootstrap-kubeadm`, scaled to none, which Kubernetes writes
`Available` `True` with no `availableReplicas` (H20), and which the rule of P10
reads Not available; and one with no label of a provider, which no view may
receive (P3). The session reads through the scripts the status that the
cluster wrote on each before it reads a view, and fails there if it is not
the one that H20 found, so that a change of Kubernetes shows as one. It
deletes the namespace at its end, also when a step failed, and checks that it
is gone and that the marks went with it. The reasons: the availability of a
Deployment cannot be written as a fixture; a Pod that is never scheduled and a
Deployment of no replica pull no image and need no network; the mark must be
seen on every view from a Deployment that is really not available, which the
real project, whose controllers run, never shows; and the Deployment of the
core marks every object of the core in every namespace while it stands, so it
has a session of its own, the sessions of the tier running one at a time
(`vitest.integration.config.ts:22`), and no session reads the expectations of
the fixtures meanwhile.

The session, with the namespaces of `healthy` and of `no-status` selected,
its checks of the overview coming with the third pull request, which brings
the overview, and the others with the first ("Notes and deviations", the
plan):

1. The overview: the row `cluster-api` says Not available, with the time of
   the transition and the reason that the cluster wrote, and the row
   `bootstrap-kubeadm` Not available, with no time and the reason that no
   replica runs, each with a tooltip that names its Deployment and its
   namespace; the other rows say Not known, with why (P10).
2. One mark on every view: the Cluster of `healthy` reads "stale" after its
   health, its tooltip naming Controller not available, `cluster-api` and that
   time, in its row of the list of the overview and in its row of the page of
   the Clusters; its details over each page name the cause next to its health;
   so does the panel in the details of the host, opened as the session of the
   Clusters opens it; and so do its node in the tree, the details of that node
   and the node of a Machine. The words, the provider and the time are the same
   in all of them, which the step compares; and an object of
   `bootstrap-kubeadm` that the tree shows, the KubeadmConfig of a Machine,
   carries the mark with the reason that no replica runs (P10, P20).
3. One read, by the selector: from the overview, through the page of the
   Clusters and the details over it, to the tree, the frame sends one list of
   the Deployments and one watch, each with the label selector, which the step
   counts from the requests of the frame (H15, H17); the tree opens with the
   nodes of the objects that the marks make stale expanded, its expansion at
   first computed after the read of the providers (P20; SPEC-0005, P13); and
   the Deployment with no label of a provider is in no row and in no tooltip
   12 s after the session made it; and, on the overview, the label of a
   provider given to it through the scripts brings a row of that provider in
   the part of the providers within a few seconds, and the label taken away
   removes the row (H15).
4. Live: the session scales the Deployment of `cluster-api` to no replica,
   through the scripts; the cluster then writes it `Available` `True` with no
   replica (H20), and the mark stays on the row, the details and the node, its
   reason now that no replica runs, with no reload. The session then deletes
   that Deployment: the row `cluster-api` says Not known, and the mark leaves
   the row, the details and the node, with no reload (P10, P13, P20).
5. The read-only check of "Safety": every request of the frame meanwhile is a
   GET, a list or a watch, and the session records the writes of its own, made
   through the scripts and never from the frame.

### With a restricted identity

`integration/__tests__/clusters-restricted.tests.ts` gains these steps and
cases, each check in the pull request that the plan names ("Notes and
deviations"), with the identity of SPEC-0004, P23, its checks of the messages
and its loads of the frame again (SPEC-0004, "Notes and deviations"). That
identity may read the Deployments for the start page of the host alone, in the
namespace that the filter selects at first (`START_PAGE_RULES` of
`integration/__tests__/restricted-access.ts:112-120`), so the read of the
providers is refused over the whole cluster in every case of the session, those
of SPEC-0004 and of SPEC-0005 included, and the second load follows in the
namespaces of the filter unless the case selects every namespace (P3): each case
expects the refusals of that read that its grants leave, over the whole cluster
and in each namespace of the filter that the second load reads, as it expects
every refusal that it waits for
(`integration/__tests__/clusters-restricted.tests.ts:42-44`), and its page, its
details and its tree read as before, with no notice more (P20). The collector of
the sessions counts as an error the line that the browser writes for each
refused request, "Failed to load resource: the server responded with a status of
403", so each of those cases expects it, by its status and its address, as
`/api-kube/apis/apps/v1/deployments` with the selector of the label, and the
same address under a namespace for the second load, once for each load of the
read (H16). A case that needs the read of the providers grants it over the whole
cluster, `list` and `watch` on the three groups, through a role of the cluster
for the identity, but for what the case refuses, so that no other refusal
arrives (SPEC-0004, P23); with that grant the host reads once and follows
nothing, since the identity may not watch every resource of the core group over
the whole cluster (case 4), and the views say so in those cases, the marks
staying, as case 13 checks (H22). `integration/__tests__/restricted-access.ts`
gains those grants, and its unit test checks them (Unit):

- Case 1, with the Clusters refused in the namespace of `paused` alone, opens
  the overview too, with the namespaces of `paused` and of `healthy` selected:
  the notice of Partial over the parts, which names the Clusters and the
  permission; the panel of the Clusters "read in part"; the objects of `paused`
  counted nowhere, since their Cluster was not read (P4). Refused in both: the
  list says in the place of its rows that the user may not list the Clusters,
  with "not counted", and every part but the providers says that the Clusters
  could not be read (P15).
- Case 2, with the Machines refused in the namespace of `paused`, then in both:
  the panel of the Machines "read in part", then "Not counted" with the reason
  and the permission, never a zero (P4).
- Case 10, new: the `Provider` of `clusterctl` refused over the whole cluster,
  the other reads of the providers granted: the notice of the inventory in the
  part of the providers alone, which names the kind and the permission; the row
  `infrastructure-docker` with its kinds and its contracts from its definitions,
  and its version and its namespace N/A, with the reason; no notice over the
  page and no mark of the host in the header of the list for it; every other
  part as with the grant, and never Restricted (P10, P15).
- Case 11, new, in the frame of case 3, which may not list the definitions, with
  the read of the providers granted and the namespace of `healthy` alone
  selected: the row `infrastructure-docker` from the inventory, which the read
  holds whatever the filter selects, with its version, its type and its
  namespace, and its kinds and its contracts N/A with the permission, `list` on
  `customresourcedefinitions`; no other row, since only the definitions name the
  others; and every other part as with the grant (SPEC-0004, P20; P15).
- Case 12, new, the read of the providers refused: the identity with every grant
  of the page of the Clusters and of the tree in the namespaces of `healthy` and
  of `paused`, and none on the Deployments or on the kinds of the operator, over
  the whole cluster or in those namespaces, so that the second load in the
  namespaces of the filter is refused too (P3), while the Deployments of P21
  stand, made by the session through the scripts, so that a mark would show with
  the grant. Every view works: the overview with every part, its part of the
  providers saying the refusal of each read, with the message of the answer, the
  permission and what a user may be granted, and Not known in its column
  Controller; the page of the Clusters with every row, its marks drawn and no
  notice for it; the details of `healthy` over it, and the panel in the details
  of the host, with the note that the availability of the controller of each
  provider is not known and, once, the line of the refusal with its permission;
  the tree of `healthy` with every node, and the details of its node with the
  same line. No view carries the mark Controller not available, or the word
  "stale" for it, seen failing once on a run that makes the same checks in the
  frame of the session of P21, whose identity may read and follow the
  Deployments. The case expects the refusal that the browser logs for each
  load of the read, over the whole cluster and in each namespace of the
  filter, and removes the Deployments at its end, also when a check failed
  (P20, P21; H16).
- Case 13, new, the read of the providers not followed: with that read granted
  over the whole cluster and the Deployments of P21, the identity may not watch
  every resource of the core group over the whole cluster (case 4), so the host
  reads once and follows nothing (H22): the part of the providers says that it
  was read once, at its time, and is not followed, with Not available in the
  row `cluster-api`; every view keeps the mark Controller not available on the
  Cluster of `healthy`, with the time of the read in its tooltip; the page of
  the Clusters, the list of the overview and the tree carry the notice of
  SPEC-0004, P34 for the controllers; the details say in their line that the
  read is not followed; and once the session has deleted that Deployment
  through the scripts the mark stays, since nothing follows the read, until
  the page is opened again, which reads anew and drops the mark, seen failing
  once on a run with the identity of the session of P21, whose read is
  followed and whose mark leaves with no new mount (P15, P20).
- Case 14, new, a read that did not cover the whole cluster. The identity of
  the session may list the namespaces
  (`integration/__tests__/restricted-access.ts:299-306`), so the host reads
  over the whole cluster in every case above. This case takes that grant
  away and names the namespace of `healthy` in the context of its kubeconfig,
  with the read of the providers granted in that namespace alone: the frame
  knows that one namespace (H13), the read is made in it, and the part of the
  providers and the line of the details of `healthy` say that the controllers
  were read in that namespace alone, with the permission that covers the
  rest, every Controller "Not known" with that reason. A second part sets the
  accessible namespaces of the cluster in Freelens to the namespaces of
  `healthy` and of the Deployments of P21, with the read granted in both: the
  host reads and follows namespace by namespace, and the mark shows, followed.
  The cover of the read is checked by the unit cases of the cover
  (`providers-read.test.ts`, Unit), which is the rule. No probe reached a
  cluster whose namespaces the identity may not list, or the accessible
  namespaces of a cluster set in the profile of Freelens dev; so the case
  runs each of its two parts that a session can reach, and the first pull
  request records under "Notes and deviations" each part that cannot run,
  with why, and what its first run found ("Notes and deviations", the facts that
  no probe reached, 4).
- Case 15, new, the identity of a user who may read the providers in some
  namespaces alone: `list` and `watch` on the Deployments and on the kinds of
  the operator in the namespaces of `healthy` and of the Deployments of P21,
  and nowhere else, with the grants of the page of the Clusters and of the
  tree in the namespace of `healthy`, while the Deployments of P21 stand. With
  those two namespaces selected in the filter, the read over the whole
  cluster is refused and its second load reads them (P3): the Cluster of
  `healthy` carries the mark Controller not available on the page of the
  Clusters, in its details, in the panel in the details of the host and in
  its tree, as the page of the Clusters gave it before from the objects of
  the operator of a namespace selected, seen failing once against a build
  whose read makes no second load; the details say, in their line, the
  refusal over the whole cluster, the two namespaces read and the
  permission that covers the rest; and once the session has deleted the
  Deployment of `cluster-api` through the scripts, the mark leaves with no
  new mount, since the second load is followed. With every namespace
  selected, the host reads over the whole cluster again, no second load is
  made, and no view carries the mark, as on the page of the Clusters before;
  the details say the refusal. The case expects the refusals of each load,
  and removes the Deployments at its end, also when a check failed (P3,
  P20, P21; H16).

### With the real project

`integration/__tests__/overview-real.tests.ts`, in the job of the real project
of `test-environment.yaml`, on Freelens 2.1.0 (SPEC-0004, P33; SPEC-0001, A8).
It joins `REAL_PROJECT_SESSIONS` (`vitest.integration.config.ts:5-9`) and the
paths that start that job on a pull request
(`.github/workflows/test-environment.yaml:21-50`). It compares the overview with
the tools of the project, run by the scripts with the pinned `clusterctl`, its
configuration with the local repository of the scripts and no check for a newer
`clusterctl` (`e2e/scripts/commands.mts:353-385`;
`e2e/scripts/manifests.mts:171-206`), on the cluster of the real project, whose
inventory `clusterctl init` made, so that `clusterctl upgrade plan` writes
nothing there (cmd/clusterctl/client/cluster/inventory.go:163-176):

1. The providers: every row that `clusterctl upgrade plan` prints, NAME,
   NAMESPACE, TYPE and CURRENT VERSION (C3), is a row of the part of the
   providers with the same label, namespace, type and version, and the part has
   no other row: `cluster-api`, `bootstrap-kubeadm`, `control-plane-kubeadm` and
   `infrastructure-docker` at the version of the pins; the kinds and the
   contracts of each are those of the definitions that the scripts list with its
   label; its column Controller says Available, with the time of the transition
   that the scripts read on the Deployment of each, since `clusterctl init`
   installed them and their controllers run; and each provider serves
   `freelens-capi-md` and `freelens-capi-mp`. The filter selects the namespaces
   of the two Clusters alone: the read of the providers is over the whole
   cluster, so the rows match the NAMESPACE of the command with no namespace of
   a provider selected (P3). The command lists them with no network, from the
   local repository of the scripts, and writes nothing (H21); the session
   reads its standard output alone and skips the lines before the header of
   the table, since its standard error holds lines of progress and warnings.
2. The Machines of both Clusters, in the numbers, are those that
   `clusterctl describe cluster` prints of them with `--grouping=false`, every
   Machine on a row of its own (R4.2, R4.15), with the flags of the session of
   the tree (`TREE_FLAGS` of
   `integration/__tests__/real-project-checks.ts:140`), and the Machines of each
   group those whose row shows, for the condition that their health rests on,
   the status and the reason that the model reads as that health (SPEC-0005,
   "With the real project", 2).
3. `freelens-capi-mp`, Degraded, is among the Clusters that need a look, and
   `freelens-capi-md` is not, while both are settled (SPEC-0004, "With the real
   project", 2).
4. The controllers, on every view: no row of the list of the overview or of the
   page of the Clusters, no details of the two Clusters, and no node of the tree
   of `freelens-capi-md` carries the mark Controller not available, and the
   notes of those details hold no controller that is not known, since every
   provider of the project runs there (P20).

Each side is read again until they agree, five minutes at most, as the
controllers still write the objects, and the session writes nothing (SPEC-0004,
"Notes and deviations"). The domain is the project's: the kit asks the suite to
compare what the view says with what the project's own tool reports (kit,
`docs/testing.md`, "Domain correctness").

**P19.** Proposed: the workflows of CI change with the sessions of this view,
each in the pull request that adds its session, and with them AGENTS.md,
"Workflows", and TESTING.md, "Continuous integration". The session of the
controllers (P21) runs from the first pull request with no change of a step,
since the configuration of the integration tier takes its sessions by a glob
(`vitest.integration.config.ts:18`), its checks of the overview joining it
with the third pull request: the first pull request changes the comment of
the step of the tests of `integration-tests.yaml`, AGENTS.md and TESTING.md
for it, and for the Deployments that it makes. The fourth pull request changes
the rest: `integration-tests.yaml` makes the cluster of P18 and adds its entry
to the profile in its step "Seed the Freelens dev profile"
(`.github/workflows/integration-tests.yaml:286-298`), runs the session of the
overview in the step of the tests, and the session of the large management
cluster in a step of its own after it (P17); `test-environment.yaml` runs
`overview-real.tests.ts` with the other sessions of the real tier. The reasons
are those of P17 and P18, and the job of the real project already runs the
sessions of the real tier on a pull request that changes what they run
(SPEC-0004, P33).

### Manual verification

None but the check of the themes (kit, `docs/design.md`, "How it is enforced"):
the session of the overview, run in CI from a branch made for it, with one job
for each theme, which is set in the profile of Freelens dev before it starts, as
for the session of the tree
(`integration/__tests__/cluster-tree.tests.ts:41-42`), in the freelens and the
High Contrast themes of 2.1.0, dark and light, takes the screenshots of the page
with the namespaces of every state selected, from its top and at its list, as
charts and as cards; of the list with the filter `holds:Machine`; of the details
of a Cluster over the page; and of the states that are not the happy one that
the session reaches: Not installed on the cluster of P18, an address with no
filter and one with no Cluster, and, from the restricted session on the same
branch, Partial, Restricted, and the part of the providers and the details of a
Cluster with the read of the providers refused (case 12); and, from the session
of P21, the mark Controller not available in the list, in the details and in the
tree. The pull request shows them in a comment, until the pass before the review
of M1 runs it (SPEC-0007). The fixtures are synthetic, so the screenshots carry
no data of a real environment (kit, `docs/safety.md`, "Data of real
environments").

## Changes to the approved specs

The pull request of this spec adds to the "Notes and deviations" of each
approved spec below, as its last entry, the text that follows its name, which
takes effect with the implementation of the rule that it names, as the kit asks
of a change to an approved spec (kit, `docs/specs.md`, "Evidence"), and lists
these documents among those that it changes. The amendments of SPEC-0001,
SPEC-0003, SPEC-0004, P2 and SPEC-0005 follow the two decisions of the
maintainer, and belong to this pull request, since no view may read a Deployment
before SPEC-0001 says so. Each names what the maintainer decided, with its
date; what was decided under the delegation of the maintainer for M1, with its
date, as "Notes and deviations" lists it for the review of the milestone; and
gives everything else as what SPEC-0006 proposes in P3, P10 and P20, which the
approval of this spec confirms or reopens:

- **SPEC-0001**: Amended by SPEC-0006. Decided by the maintainer on 2026-11-29,
  for the overview, and on 2026-11-30, for every view of the extension: the
  views read the Deployments that carry the label of a provider, and of them
  the label and their availability alone, to say whether the controller of a
  provider installed by `clusterctl` runs; nothing of the template of their
  Pods is shown or kept; a user who may not read them sees "Not known" with
  the permission that it needs; and, on 2026-11-30, to whether every view
  also reads them through the same read: "yes, on every view". It is an
  exception to A2 and A3 for one kind of Kubernetes, as SPEC-0028, P16 records
  one for one kind of another project, and no rule for another kind of
  Kubernetes, which would need a decision of its own. Everything else in this
  entry is what SPEC-0006 proposes for it, in P3, P10 and P20, but what it names
  as decided under the delegation for M1, with its date. A2, the first way,
  gains: the Deployments, at `apps/v1`, that carry the label
  `cluster.x-k8s.io/provider`, listed and watched by the selector of that label,
  through stores of the extension's own, for the availability of the controller
  of each provider (SPEC-0006, P3). A3 gains: of such a Deployment the extension
  keeps its name, its namespace, its `uid`, its `resourceVersion`, its
  `selfLink` and its labels, and of its status the condition `Available` and the
  counts of its replicas; it reads the label of its provider and its
  availability; it shows its name and its namespace, the provider and the
  availability, the name and the namespace being the identity of the object
  read, as decided under the delegation for M1 on 2026-11-30; it never reads,
  keeps or shows its `spec`, the template of its Pods included, nor keeps its
  annotations, one of which can hold that template, never receives or keeps a
  Deployment that carries no label of a provider, and never reads a Pod
  (SPEC-0006, P3, P10); and `apps/v1` of a Deployment is a version that A2
  names. A12, whose views read the kinds of R1, the operator's included, "in the
  namespaces of the Clusters and of their ClusterClasses", gains: every view
  also reads the kinds of the operator and those Deployments, and the overview
  the `Provider` of `clusterctl`, since they live in the namespaces of the
  providers (R1.2, R3.19): over the whole cluster where the frame knows the
  namespaces and the user set no accessible namespaces, which takes `list` and
  `watch` on them over the whole cluster and `list` on `namespaces`; else
  namespace by namespace, in the accessible namespaces of the cluster set in
  Freelens, or in the one namespace of the kubeconfig; and, after a refusal over
  the whole cluster, in the namespaces of the filter. A read made namespace by
  namespace is followed in each namespace that it read; one made over the whole
  cluster is followed only for a user who may also watch every resource of the
  core group over the whole cluster, the views otherwise saying that it was made
  once and is not followed. Every view works without those permissions: it gives
  the marks from what the read reached, and says, in the overview and in the
  details, that the availability of the other controllers is not known, with the
  permission that covers the rest; `docs/permissions.md` says so (SPEC-0006, P3,
  P20).
- **SPEC-0002**: Amended by SPEC-0006: the test environment has a fourth kind
  cluster, `freelens-capi-bare`, with no definition of Cluster API, which
  `pnpm e2e:cluster:up:bare` makes at the version of Kubernetes of the cluster
  of the definitions and `pnpm e2e:cluster:down` deletes with the others; the
  scripts add it to the closed list of their clusters, check its target as they
  check that of each, and the integration workflow makes it for the session of
  the overview, which shows there the state of a cluster without Cluster API
  (SPEC-0006, P18). On the cluster of the definitions, a session makes at run
  time, in a namespace of its own that it deletes at its end, three
  Deployments that pull no image, two that carry the label of a provider, one
  whose Pod no node takes and one scaled to none, and one that carries none,
  for the availability of the controllers on every view; they are no fixture
  of a state (SPEC-0006, P21).
- **SPEC-0003**: Amended by SPEC-0006. Decided by the maintainer: the overview
  reads the Deployments that carry the label of a provider, and of them the
  label and their availability alone, to say whether the controller of a
  provider installed by `clusterctl` runs (2026-11-29), and every view reads
  them through the same read (2026-11-30). P24 says: "Where the Cluster API
  Operator installed the provider, the view reads it from the `Ready` of the
  operator's object of that provider", and "With no such object the
  availability is Unknown", since "A2 and A12 give the views no other way to
  the controllers". It now says, its first sentence as decided and the rest
  as SPEC-0006 proposes it in P10 and P20: every view gives `controllers`
  from the read of the providers, which reads the Deployments that carry the
  label `cluster.x-k8s.io/provider`. It gives the availability of a provider
  first from its Deployments, whoever installed it (SPEC-0006, P10, the
  Deployment winning over the operator). A Deployment is available while it
  writes `Available` `True` and at least one available replica in its status;
  not available while it writes `Available` `False`, or `True` with no available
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
  its notes that it "maps the manifest label
  of a provider to its availability, `true`, `false` or `unknown`, with the time
  of its last change"; it now gives, beside those, the reason of a controller
  that is not available: the reason that the cluster wrote with the `Available`
  `False` of a Deployment, or with the `Ready` `False` of an object of the
  operator, or "no replica runs" for a Deployment that writes `Available` `True`
  with no available replica (`ControllerAvailability` of
  `src/common/status/types.ts:459-464` gains `reason`). The row Controller not
  available of the table of the marks gives as its evidence "the availability of
  the controller of its provider, from `controllers` (P24)"; the mark now
  carries that reason beside its provider and its time (`FreshnessMark` of
  `src/common/status/freshness.ts:50`, built at :192), and the views show it
  after the provider in the tooltip of the mark and in the cause of the details
  (SPEC-0006, P20). The model, the table of the kinds and their providers, the
  time of the mark and every other rule do not change, and no rule of status is
  added: the reason is evidence of the mark, as its provider is. With it change:
  the row of P24 in the table of these notes, "A mark when the controller of a
  kind is not available (H1)", which gains the Deployments and the reason; and
  the note "Decided while implementing" on `controllers`, which gains the
  reason.
- **SPEC-0004**: Amended by SPEC-0006, as SPEC-0006, P1 proposes. P4 says of
  the root entry "Cluster API": "Its target is the page of the Clusters, and
  its one child is titled "Workload Clusters"". It now says: its target is the
  page of the Clusters, and it has two children, "Management Cluster", the
  overview, with the order 10, and "Workload Clusters", the page of the
  Clusters, with the order 20 (SPEC-0006, P1). The page of the Clusters, its
  title, its address and its list do not change.
- **SPEC-0004**, again: Amended by SPEC-0006. Decided by the maintainer on
  2026-11-30: the page of the Clusters, its details and the panel in the
  details of the host take `controllers` from the read of the providers of
  SPEC-0006, as the overview does. Decided under the delegation for M1: that
  no user loses a mark Controller not available that the page of the
  Clusters gives today (2026-11-30), and so the second load in the
  namespaces that the user may read after a refusal over the whole cluster
  (2026-12-01). The rest of this entry, the Deployments first among it, is
  what SPEC-0006 proposes in P3, P10 and P20. P2 says: "the seven kinds of
  the operator are read as every other kind, in the namespaces of the filter,
  by the subscription of the list layout (P19), and only when the cluster
  serves them", and "Where the filter leaves out the namespace of a provider,
  the context has no object of the operator for it [...]: the model then notes
  that the availability of that controller is not known, and marks nothing";
  it gives its views `controllers` from the objects of the operator alone. It
  now says: every view of this spec gives the model `controllers` from the
  read of the providers of SPEC-0006, P3 and P20: over the whole cluster,
  whatever the filter selects, or, where the cluster refuses that, in the
  namespaces that the user may read, the accessible namespaces of the
  cluster where they are set, else those of the filter, through stores of the
  extension's own, shared by the views of the frame, the Deployments that
  carry the label of a provider first, then the `Ready` of the objects of the
  seven kinds of the operator, read only when the cluster serves them. The
  kinds of the operator are no dependent stores of the list, and the filter
  decides which controllers a view knows only for a user refused over the
  whole cluster, as it did for every user before. What changes for a user,
  said plainly:
  - A user who may list and watch over the whole cluster: the mark covers
    every provider whatever the filter selects, and the providers that
    `clusterctl` installed, which the objects of the operator never told.
  - A user who may list the kinds of the operator and the Deployments over
    the whole cluster, and may not watch every resource of the core group.
    Before: the mark from the objects of the operator of the namespaces of
    the filter, followed where the filter left a namespace out, and read once
    where it selected every namespace (P34). Now: the mark from the whole
    cluster, read once and not followed whatever the filter selects, and
    kept, with the notice of P34 for the controllers and the time of the
    read.
  - A user who may not list them over the whole cluster. Before: with the
    namespace of a provider selected in the filter, and the right to list the
    objects of the operator there, the mark from them, followed. Now: the
    same mark, with the same namespace selected: the read over the whole
    cluster is refused, and a second load reads the namespaces of the
    filter, with the same selector and the same fields, and follows them;
    the details and the overview say the refusal over the whole cluster, the
    namespaces read and the permission that covers the rest. With every
    namespace selected the host reads over the whole cluster again and gives
    no mark, as before. A user with no such right saw no mark before, and
    sees none now.
  - A user who may not list the namespaces. Before: the page read the
    objects of the operator in the one namespace that the frame knows, that
    of the kubeconfig, or in none, and gave the mark from an object of the
    operator there, followed. Now: the read covers that namespace alone, or
    none, the Deployments with the objects of the operator, followed, and
    gives the mark from what it holds, as before; the overview and the
    details say which namespace it covered, with the permission that covers
    the rest.

  With it change: the row of the kinds of the operator in "What the view
  reads", now over the whole cluster, and its sentence "as P2 and P31 say of
  the kinds that they leave out"; P19, whose dependent stores of the list are
  "those of the operator included (P2)", and its unit case of the page, which
  expects "those of the operator among them (P2)" among `dependentStores`:
  neither holds them now; the entry of ARCHITECTURE.md in its Scope, "the
  kinds of the operator in the namespaces of the filter (P2)"; "Its limits" of
  P31, since a view of one Cluster takes the same `controllers`, and the entry
  of these notes that gave it the note of an input not read; the notice of
  Partial of P25 for the kinds of the operator, which a refusal of that read
  no longer gives: the model notes the controllers that it does not know, and
  the details say the refusal, with the message of the answer and the
  permission, after their notes (SPEC-0006, P20); the notice of P34, which
  also says a read of the controllers that is not followed; the cases of
  `context.test.ts` that read `controllers` from the namespaces read; the row
  of P2 in the table of its notes, "A view of one Cluster reads its objects in
  its namespace (A13)", which gains the read of the providers over the whole
  cluster; and the sentence of "What the view reads", "Every kind is read
  through the stores of the host, watched (A2), as P19 says", since the
  Deployments are read through a store of the extension's own, and that read
  is followed only where SPEC-0006, P3 says.
- **SPEC-0005**: Amended by SPEC-0006. Decided by the maintainer on 2026-11-30:
  the tree of a Cluster takes `controllers` from the read of the providers, as
  every view does. Decided under the delegation for M1 on 2026-11-30: the tree
  shows no row before the first loads of that read have ended, the change of
  P13 below. The rest of this entry is what SPEC-0006 proposes in P20.
  "What the tree reads" says: "The kinds of the operator are not read, as for
  every view of one Cluster (SPEC-0004, P31): the model notes the availability
  of the controllers as not read, and marks nothing", then "with no
  `controllers`, the label of the provider of a definition changes only which
  note the model writes", and these notes that "The availability of the
  controllers is not read". It now says: the tree takes `controllers` from the
  read of the providers of SPEC-0006, P3 and P20, which its read holds while
  the tree is mounted, so its nodes and the details of a node carry the mark
  Controller not available as every view does, by the label of the provider of
  each definition, which the tree already gives the model and which now
  decides the mark, and no longer a note alone; a source of that read that
  could not be read gives no notice over the tree, the note of the model and
  one line in the details of a node; one that is not followed gives its
  notice among those of the tree; and the refresh of P23 reads both again.
  P13 says: "the tree shows its rows once the first load of every kind that it
  reads has ended in this mount of the page, loaded or failed, the kinds of
  the providers that the objects of those loads name included, or once their
  references cannot be resolved". It now says: the tree shows its rows once
  the first load of every kind that it reads has ended in this mount of the
  page, loaded or failed, the kinds of the providers that the objects of those
  loads name included, or once their references cannot be resolved, and once
  the first loads of the stores of the read of the providers that tell the
  controllers have ended, loaded, refused or failed, the second load that
  follows a refusal over the whole cluster among them. The rest of P13 stands:
  the expansion at first is computed once, then, and a change of state expands
  nothing after it. Without the change, a read of the providers that ended
  after the loads of the tree would leave every result waiting at that one
  computation, and the tree with its Cluster alone expanded (SPEC-0006, P20).
  The kinds of the operator and the `Provider` of `clusterctl` stay no nodes
  of the tree (P8), and the Deployments of the providers, which P8 never
  listed, are none either. With it change: the row Loading of the table of
  the states, which restates P13; the unit cases of the rows and of the
  refresh that wait for the first load of every kind; and the note of "Notes
  and deviations" on `firstLoadsEnded`, whose first loads now count those of
  the read of the providers that tell the controllers.

SPEC-0028 cites SPEC-0004, P2 nowhere: it cites SPEC-0003, P24 for the label by
which the controller of a kind is found (SPEC-0028, K2, P8), which stands, and
its unit cases give the model `controllers` themselves. Its views, P9 to P13,
take `controllers` as every view does, so the objects of a provider such as
Kamaji carry the mark while a Deployment with the label of that provider is not
available; on the cluster of the definitions none carries one, and the
expectations of its nine sets do not change. No other approved spec changes: the
overview reads the `Provider` of `clusterctl` at `v1alpha3`, which SPEC-0001, A2
names, adds no rule of status to SPEC-0003, opens the tree by the address that
SPEC-0005, P2 gives it, and reads the TenantControlPlanes within the terms of
SPEC-0028, P16 ("Notes and deviations").

## Notes and deviations

Filled during implementation.

Every rule below is proposed in this draft for the approval to confirm or
reopen, and listed for the review of the milestone; none is the maintainer's
yet, but the two decisions that P3 and P10 record with their dates: that the
overview reads the Deployments of the providers (2026-11-29), and that every
view reads them through the same read (2026-11-30), of which P3, P10 and P20
propose only how. The rules decided under the delegation of the maintainer for
M1 are listed at the end of these notes with their dates; none of them is the
maintainer's. Each rule adds to the kit, to SPEC-0001, SPEC-0002, SPEC-0003,
SPEC-0004, SPEC-0005 or SPEC-0028, or departs from them, and the last column
says why. A probe in Freelens 2.1.0 ran the facts of the read of the providers
on the real project on 2026-11-30 (H15 to H22); the other facts of the host
come from the sources at `v2.1.0` (H1 to H14), and those that only the running
application shows and the probe did not reach are listed after the table, each
with the rule that holds without it and the pull request that settles it.

| Rule | What the kit, SPEC-0001 to SPEC-0005, SPEC-0028 or AGENTS.md say                                                                                                                                                                                                                                | What the rule adds or changes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1   | An ad hoc view is a page of its own or a section of the details (kit, "Ad hoc views"); one root entry, its children text only, a title that collides with one of the host qualified (kit, "Navigation"); the root entry targets the page of the Clusters, its one child (SPEC-0004, P4)         | A page `overview`, "Management Cluster", the first child of the root entry, with the order 10, and the Clusters with 20; the root entry keeps its target                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | A root entry with children only expands and collapses, and is active while a child is, whatever its target (H8); the host gives its Workloads overview the first child of its root (H8); "Overview" is the host's (H8); the project's word for the cluster (C4)                                                                                                                                                                                                                                                       |
| P2   | The details of a Cluster have an address, `details` (SPEC-0004, P6); the tree has its own (SPEC-0005, P2)                                                                                                                                                                                       | A second parameter, `show`, of a closed form, for what the list of the overview shows; an entry of the history for each filter                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Every door is an address that Back undoes; a value of another form says so and shows the Clusters that need a look                                                                                                                                                                                                                                                                                                                                                                                                    |
| P3   | A list stays live through the subscription of the list layout of the host, never through a reader of the extension's own (kit, "Lists"); the reads of the page of the Clusters (SPEC-0004, P19); a view of one Cluster reads through stores of its own (SPEC-0004, P31); A2 reads no Deployment | Two reads: the list of the overview, with the kinds of the page of the Clusters from one function; and the read of the providers, apart from the list, over the whole cluster, through stores of the extension's own: the `Provider` of `clusterctl`, the kinds of the operator and the Deployments by the selector of the label of a provider, with a state of its own and the feeds `inventory` and `deployments`; after a refusal over the whole cluster, a second load in the namespaces that the user may read. Decided by the maintainer: the Deployments (2026-11-29), on every view (2026-11-30). Decided under the delegation for M1: no rule lists or watches every Deployment (2026-11-30); the second load after a refusal (2026-12-01)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | The list layout alone follows the filter (H1); the providers live in their own namespaces, which a filter on the Clusters leaves out (C5); a store of the extension can list by a label, an API given an own property can watch by it, and a model can keep no `spec` (H13, H14), as the probe saw in the requests of the frame and in the store, so the rule has no fallback (H15); the read records what it covered, since the host reads by namespace, or nothing, where it knows one namespace or none (H13)      |
| P4   | Numbers follow the user's choice of cards or charts, and every count opens the filtered list (kit, "Ad hoc views"); a count keeps its stale ones next to it (SPEC-0003, "Freshness"); no health takes no token (SPEC-0003, P31)                                                                 | Six panels of thirteen groups, in the words of the counts of the tree, each with the token of its mark and its tone, the group with no health in `transparent` and a deletion past its threshold apart; the ClusterClasses counted by the Clusters read; the card, or the title of the ring, opens the Clusters that hold an object of the kind that needs a look; the counts of a card are words of the card                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | The cards and the charts of the host have no door for each count, and a canvas no control (H3, H5); the lists of each kind come in M2; one vocabulary for the page (SPEC-0005, P11)                                                                                                                                                                                                                                                                                                                                   |
| P5   | The tree expands what needs a look, its activities included, a pause apart (SPEC-0005, P13)                                                                                                                                                                                                     | The same rule without the activities, which the overview shows apart (P9), a pause by its own annotation still a reason                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | An activity read Unknown for good, as on every Cluster of Kamaji and every MachinePool (SPEC-0028, P9; SPEC-0003, P1), would hold a Cluster there with nothing to look at                                                                                                                                                                                                                                                                                                                                             |
| P6   | A list inside an ad hoc view is the list of the host (kit, "Ad hoc views"); the columns and the cells of the list of the Clusters (SPEC-0004, P7, P11, P12)                                                                                                                                     | The Clusters that the filter keeps, with a column Where, sorted by Condition at first, with no namespace filter in its header, and a height of its own of twenty rows, the page scrolling as a whole                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | The objects below a Cluster counted as the tree counts them (SPEC-0005, P11); the page of the Clusters gives no sort at first (SPEC-0004, P28); no probe showed the list layout in a column whose height the page gives, which the fourth pull request records (the facts that no probe reached, 1)                                                                                                                                                                                                                   |
| P7   | Every count opens the filtered list (kit, "Ad hoc views"); the search of the host (SPEC-0004, P14)                                                                                                                                                                                              | Buttons of the filter with their counts, toggles with `aria-pressed`, in the overview alone                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | The search of the host cannot keep one health (H10); the lists filter by state from M2 (ROADMAP.md)                                                                                                                                                                                                                                                                                                                                                                                                                   |
| P8   | No catalog of failures (ROADMAP.md, "Out of scope"); the reasons of the project (R2.89 to R2.93)                                                                                                                                                                                                | "Why": groups by kind, group of P4 and what the health rests on, eight at first, with a count of Clusters that opens them                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | One cause reaches many objects at once; the words are the project's                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| P9   | The activities, their start and their threshold (SPEC-0003, "Activity", P2, P34)                                                                                                                                                                                                                | "What is changing": the activities of each Cluster other than Idle and Unknown, with their start and their part, in the order of their tones, eight at first                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | What is changing is a part of the task of its own (ROADMAP.md); the part opens the tree                                                                                                                                                                                                                                                                                                                                                                                                                               |
| P10  | The providers from the definitions (R1.16, R7.18), the inventory (R2.87) and the operator (R2.88; SPEC-0003, P24); A2 reads no Deployment                                                                                                                                                       | The providers with their kinds, versions, contracts, controllers and Clusters; decided by the maintainer on 2026-11-29: the controller from the availability of the Deployments of a provider; proposed: the Deployments win over the `Ready` of the operator, and Not known, always with why, where neither says, where the read is refused or where it did not cover; decided under the delegation for M1: `Available` `True` with no available replica is Not available (2026-11-30), and the reason of a controller that is not available carried by `controllers` and the mark (2026-12-01); the row no door, its count of Clusters a door                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | The inventory records no status (R2.87); the operator copies the `Available` and keeps it while it is stopped (C5); Kubernetes writes `Available` `True` on a Deployment scaled to none (H20); no view of a provider before SPEC-0016                                                                                                                                                                                                                                                                                 |
| P11  | The details over the list (SPEC-0004, P15); the address of the tree (SPEC-0005, P2)                                                                                                                                                                                                             | The details of a Cluster over the overview, with its reads as their source; a part opens the tree at its node                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | One Escape gives the picture back                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| P12  | No work in the render path; a virtual list stays virtual (kit, "Interaction and performance")                                                                                                                                                                                                   | Numbers and groups for any size, eight rows, the list virtual, indexes once for each change, passes linear in the objects; decided under the delegation for M1 (2026-12-01): the Machines evaluated in slices, always, a change folded into one more pass and never restarting one, and the list the spinner of the host with no row until the first pass ends; proposed: a slice of at least 200 Machines                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Hundreds of Clusters and thousands of Machines; no probe measured the time of one evaluation of every Machine, which the fourth pull request records (P17; the facts that no probe reached, 3); a pass that each change started again would end none while changes came                                                                                                                                                                                                                                               |
| P13  | Live data polled at an interval, with a refresh (kit, "Interaction and performance"); a list is live through the subscription of the list layout (kit, "Lists")                                                                                                                                 | Live through the watches of its list and of the read of the providers, with no refresh, the model evaluated at the time of its evaluation and again at the earliest time that a result names                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | The overview is no list, so it departs where the page of the Clusters does not; its reads are those of a list, and stores that the host watches (SPEC-0004, P19, P25, P31)                                                                                                                                                                                                                                                                                                                                            |
| P14  | Controls reachable from the keyboard, focus visible (kit, "Interaction and performance")                                                                                                                                                                                                        | Every door a button; a door above the list writes `show` and moves the focus alone, to the button of the filter; the click of each row                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | The list that a door opens lies under the parts, the button of the filter above it; no probe showed a scroll to the list, which the fourth pull request records (the facts that no probe reached, 2)                                                                                                                                                                                                                                                                                                                  |
| P15  | The states that are not the happy one (kit); those of the page of the Clusters (SPEC-0004, P20, P25, P26, P34)                                                                                                                                                                                  | The states of the page and of each part; those of the read of the providers, refused, failed, not over the whole cluster or a kind not served, said in its part alone, and not followed, said there and over the list and the tree, as SPEC-0004, P34; Not installed says what it found; a render error held in its part                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | The overview is the first page of the extension on many clusters (SPEC-0004, P4); a refusal of the read of the providers takes nothing from the other parts                                                                                                                                                                                                                                                                                                                                                           |
| P16  | No hardcoded color; a dark and a light theme, and one that is not the default (kit, "Theme")                                                                                                                                                                                                    | The statuses of a card in the variables of the tokens, the arcs of a ring in the values of the active theme; both styles checked in four themes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | The host asks an extension for the color of a status (H3); a canvas takes values (H5, H6)                                                                                                                                                                                                                                                                                                                                                                                                                             |
| P17  | A static object carries what the controller writes (kit, "The test environment has two tiers"); a large Cluster made at run time (SPEC-0005, P22)                                                                                                                                               | A management cluster of 200 Clusters and 2,200 Machines made at run time, in a session, a configuration and a step of their own                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | No test reaches the scale of P12; the 25 minutes of the step of the tests                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| P18  | The clusters of the test environment (SPEC-0002; SPEC-0028, P2)                                                                                                                                                                                                                                 | A fourth kind cluster, with no definition of Cluster API                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | The state that most users see first; no session reaches it today                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| P19  | The workflows of SPEC-0004, P33                                                                                                                                                                                                                                                                 | The cluster of P18, the step of P17, and the session of the real tier                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | P17, P18                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| P20  | The views take `controllers` from the objects of the operator in the namespaces of the filter, and a view of one Cluster reads none (SPEC-0004, P2, P31; SPEC-0005, "What the tree reads"); a kind of the context that is refused gives a notice over the list (SPEC-0004, P25)                 | Decided by the maintainer on 2026-11-30: every view takes `controllers` from the read of the providers. Decided under the delegation for M1: the tree shows no row before the first loads of the read have ended (2026-11-30; SPEC-0005, P13, amended); no rule lists or watches every Deployment (2026-11-30); a refusal over the whole cluster followed by a load in the namespaces that the user may read, so that no user loses a mark that the page of the Clusters gives today (2026-11-30, 2026-12-01); a store of the read refused or failed held back alone, a kind of the operator alone, the others still giving their controllers (2026-12-01). Proposed: one read for the frame, held by the pages and by the read of one Cluster, let go by a microtask; the marks of a list wait until its first loads end; a mark from whatever the read holds, followed or not, over the whole cluster or some namespaces; for a store held back, the model noting and marking nothing; the refusal said in the part of the providers and in the details, with no notice over a list or a tree; a read that is not followed said in the notice of SPEC-0004, P34, with its time; what a read did not cover said with the permission | One mark on every view; no second read of the same objects; a refusal of this read takes no row, and is the standing state of a user of some namespaces; no mark that the page of the Clusters gives today is lost, a refusal over the whole cluster being followed by a read of the namespaces of the filter, as the amendment of SPEC-0004, P2 says plainly; the tree computes its expansion once. The release at the end of the task, the refusal and the read that is not followed hold as probed (H16, H17, H22) |
| P21  | A static object carries what the controller writes (kit, "The test environment has two tiers"); the first tier runs no controller (SPEC-0002)                                                                                                                                                   | A session that makes at run time three Deployments, one of a provider that no node can take, one of a provider scaled to none and one with no label of a provider, checks what the cluster wrote on them, and removes them; Available comes from the real project                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | The availability of a Deployment cannot be a fixture, and the real project never shows one not available. What Kubernetes writes on each holds as probed (H20)                                                                                                                                                                                                                                                                                                                                                        |

Proposed: the spec is implemented in four pull requests, one more than SPEC-0004
and SPEC-0005 took (ROADMAP.md, M1), the one that the decision of 2026-11-30
adds coming first:

1. The read of the providers, and `controllers` on the views that exist:
   `ProvidersRead` with the model of the Deployments and the kinds of the
   operator, `controllersOf` and the contexts, the page of the Clusters, its
   details, the panel in the details of the host and the tree, which shows no
   row before that read has ended (the amendment of SPEC-0005, P13), their
   notes, the line of the details and the notice of a read that is not followed,
   the README, the stub of the SDK, whose `KubeApi` is built as the host builds
   it, the unit cases of P20, and the session of P21 with its checks of the
   views that exist, with the comment of the step of the tests of the workflow,
   AGENTS.md and TESTING.md for it (P19). Every view sends the read from this
   pull request on, so it also brings, for every case of the restricted session
   that now meets the read, the cases 1 to 9 of SPEC-0004 and of SPEC-0005 as
   well as the new 12 to 15, with their checks of the views that exist: the
   refusals of the read that the case expects
   (`integration/__tests__/expected-refusals.ts`), the kinds of its identities,
   the seven kinds of the operator leaving the kinds of the page for those of
   the read (`integration/__tests__/restricted-access.ts:47-69`), and the grants
   of the read over the whole cluster and in some namespaces, with their unit
   test (P3, for that read; P20, P21). It comes first for three reasons: the
   functions and the page of the overview build on that read; it changes what
   approved views read and say, which takes a review of its own, on views that
   sessions already cover; and it stands alone, the details saying a refusal
   before the overview has a part for it.
2. The model of the `Provider` of `clusterctl`, which joins the read of the
   providers for the overview, the kinds of the page in `page-stores.ts`, the
   feed `inventory`, and the functions of `src/common/views/` with their unit
   tests (P2 to P5, P7 to P10, P12). Until the page of the third pull request
   imports them, `knip.jsonc` lists the modules of those functions as
   production entries, since only their tests reach them and the production
   pass of knip reports such a module (AGENTS.md, "Knip"), as SPEC-0005
   listed the three modules of its tree until its page imported them
   (SPEC-0005, "Notes and deviations"); the third pull request removes the
   entries.
3. The page, its entry, its parts, the details over it, its styles and the stub
   of the SDK, with their unit tests and the documents (P1, P4, P6, P11, P13 to
   P16); and the checks of the overview in the sessions that the first pull
   request changed, since the overview comes with this one: step 1 of the
   session of P21, the checks of its steps 2 to 4 on the overview, the row of
   a provider that its label brings in step 3, and that leaves with the label,
   among them, and the checks of the cases 12 to 14 of the restricted session
   on the overview.
4. The sessions of the overview in Freelens, the cluster of P18, the large
   management cluster, the cases 10 and 11 of the restricted identity and the
   steps of the cases 1 and 2 on the overview, the session of the real tier
   and the workflows that they need (P17 to P19).

Which pull request each session, step and case belongs to, so that no job of
a pull request checks a view that it does not bring, and none is left red:

| Session, step or case                                     | First pull request                                                                                                                                                         | Third pull request                                                                                                                                                                                        | Fourth pull request                            |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| P21, step 1                                               | None                                                                                                                                                                       | The whole step: the rows of the part of the providers                                                                                                                                                     | None                                           |
| P21, step 2                                               | The mark in the row of the page of the Clusters, the details over it, the panel in the details of the host, the node in the tree, the details of that node and the Machine | The mark in the row of the list of the overview and in the details over the overview, and their words compared with the others                                                                            | None                                           |
| P21, step 3                                               | One list and one watch of the Deployments from the page of the Clusters through its details to the tree; the expansion of the tree                                         | The same count from the overview on; the Deployment with no label in no row of the part of the providers; the label of a provider given to it bringing a row of that provider, and taken away removing it | None                                           |
| P21, step 4                                               | The mark that stays and leaves on the page of the Clusters, the details and the node                                                                                       | The row `cluster-api` of the part of the providers, Not available then Not known                                                                                                                          | None                                           |
| P21, step 5                                               | The whole step                                                                                                                                                             | The requests of the overview among those checked                                                                                                                                                          | None                                           |
| Restricted, cases 1 and 2                                 | The refusals of the read that each case expects                                                                                                                            | None                                                                                                                                                                                                      | Their steps on the overview                    |
| Restricted, cases 3 to 9                                  | The refusals of the read that each case expects                                                                                                                            | None                                                                                                                                                                                                      | None                                           |
| Restricted, cases 10 and 11                               | None                                                                                                                                                                       | None                                                                                                                                                                                                      | The whole cases, which read the inventory      |
| Restricted, case 12                                       | The page of the Clusters, the details over it, the panel in the details of the host, the tree and the details of its node                                                  | The part of the providers, with the refusal of each read and Not known                                                                                                                                    | None                                           |
| Restricted, case 13                                       | The marks, the notice of SPEC-0004, P34 over the page of the Clusters and over the tree, the line of the details, the mark kept after the deletion                         | The part of the providers, read once and not followed, and the notice over the list of the overview                                                                                                       | None                                           |
| Restricted, case 14                                       | The line of the details of `healthy` in each part that a session can run                                                                                                   | None: its part moved to the fourth, with the case                                                                                                                                                         | The case itself, with its part on the overview |
| Restricted, case 15                                       | The whole case                                                                                                                                                             | None                                                                                                                                                                                                      | None                                           |
| The sessions of the overview, of P17 and of the real tier | None                                                                                                                                                                       | None                                                                                                                                                                                                      | The whole sessions                             |

The second pull request brings no session and no step: its functions have no
page yet.

The facts that no probe reached. None is assumed, and no rule waits for one:
each rule below is the one that holds without the fact, as the kit asks of a
fact left to probe at the approval (kit, `docs/specs.md`), decided under the
delegation for M1 on 2026-12-01, but the size of a slice of the third, which
this draft proposes (P12). The first pull request that can settle a fact
records what it found under "Notes and deviations"; where the fact holds, the
rule may then change, by a change of this spec:

1. Whether the list layout of the host draws its virtual rows in a column
   whose height the page gives, as the `Table` of the host does in the chain
   of flexible boxes of SPEC-0005, H5. The rule: the list has a height of its
   own, of twenty rows, the page scrolling as a whole (P6). Settled by the
   fourth pull request, step 3 of the session of the overview.
2. Whether a door above the list can bring the header of the list into view in
   that column. The rule: the door moves the focus alone, to the button of the
   filter (P14). Settled by the fourth pull request, step 5 of the session of
   the overview.
3. The time that the renderer takes to evaluate the model on every object of a
   large management cluster and to draw the page, against the first draw of
   the page of the Clusters on the same objects. The rule: the numbers of the
   Machines wait for an evaluation made in slices, always, each slice the
   Machines of whole Clusters in one task, a change folded into one more pass
   and never restarting one, the parts that need them, the list among them,
   showing the spinner of the host until the first pass ends (P12). Proposed,
   and out of the decision: a slice of at least 200 Machines (P12). Settled by
   the fourth pull request, step 2 of the session of the large management
   cluster (P17).
4. Whether a session can open a cluster with an identity that may not list
   the namespaces, and can set the accessible namespaces of a cluster in the
   profile of Freelens dev, so that a read made namespace by namespace, in one
   namespace and in the accessible ones, is seen in Freelens with what the
   views say of it. The rule: the unit cases of the cover of the read check
   it (`providers-read.test.ts`), and case 14 of the restricted session runs
   each of its parts that a session can reach, each part that cannot run
   recorded with why (P3, P20). Settled by the first pull request, in the
   first run of case 14; the probe reached no such cluster.

Settled by the probe of 2026-11-30, and out of this list: the overview style
with no load of the frame (H18), so that the session loads no frame again
after the choice; the namespace filter on a page of the extension (H19); the
selector in the list and in the watch of the Deployments (H15), whose
fallback, a watch of every Deployment, is gone, with the sentence that a
session measured its cost; the effects of two pages within one task (H17),
with no read built again; what the host shows for a refused load of a store
that is no dependent store of a list, which is nothing (H16); what Kubernetes
writes on a Deployment of no replica and on one whose Pod no node takes
(H20); and `clusterctl upgrade plan` with no network (H21), so that the
session of the real project compares with the command, and no longer falls
back on the inventory that the scripts read.

What the probe did not reach, beside the facts above: the stores of the
`Provider` and of the kinds of the operator, built on APIs that the host
registered, since it built the store of the Deployments alone and the real
project holds no object of the operator, which the session of the fixtures
and case 10 read; a load that fails for another reason than a refusal; the
navigations between the pages of the extension themselves, whose order of
effects is that of any two pages that one switch of the route replaces, and
which step 3 of the session of P21 counts; and a packaged Freelens, the probe
and the sessions running Freelens dev. The times of P17, P18 and P21 on a
runner are measured by the pull request that adds them.

A limit of the read of the providers, as SPEC-0004, P31 lists the same for a
view of one Cluster. The stores of the `Provider` and of the kinds of the
operator are built on the APIs that the host registered, and every list and
every watch event of such an API sets the resource version that it keeps for the
whole cluster (freelens:kube-api.ts:584-585, 1011-1012), from which a watch of
the host on that API over the whole cluster starts again after a failure. Those
reads are over the whole cluster themselves, so the version that they set is one
of the whole collection; where the user set accessible namespaces they read
namespace by namespace, and the limit of P31 holds as it does there. The API of
the Deployments is the extension's own, built with `autoRegister` false (H13),
and shares no resource version with the API of the Deployments of the host.

What the views cannot see. Whether a controller runs where the user may not read
its Deployments, or in the namespaces that the read did not cover, which the
part of the providers and the details say (P15, P20); what changed since a
read that the host does not follow, which the views say with its time (P20); a
controller whose Deployment carries no label of a provider, as one applied
without the labels of its release, which reads Not known (C1); whether a
controller whose Deployment is available reconciles, since the availability
tells that a replica of it is available and nothing of what it does, as no
mark tells a controller that restarted (SPEC-0003, P24, P25); where the
Deployments cannot be read and the objects of the operator can, that a
controller was scaled to none: the `Ready` of an object of the operator copies
the condition `Available` of the Deployment alone
(cluster-api-operator:healthcheck_controller.go:160, 193-201), which
Kubernetes writes `True` for a Deployment of no replica (H20), so that such a
controller reads Ready there, as it has since the views read the operator
alone (SPEC-0003, P24); on the page of the Clusters and in the tree, with no
details open, that the read of the providers was refused (P20); a kind that
no reference of a Cluster names, as for the page of the Clusters (SPEC-0004,
P3); the events of the objects (SPEC-0017) and the next versions of the
providers (SPEC-0016).

Decided under the delegation of the maintainer for M1, and not by the
maintainer, and listed here for the maintainer to see at the review of the
milestone, each with where it acts. On 2026-11-30, while this draft was revised
after its second review, inside the decisions of the maintainer of 2026-11-29
and 2026-11-30:

- **The tree waits for the read of the providers.** The page of the tree shows
  no row before the first loads of the stores of the read of the providers
  that tell the controllers have ended, with or without a failure, beside its
  own first loads; a refusal ends at once, so that no user waits for a read
  that was refused; and the expansion is computed then, once. It acts in P20,
  "While it loads", in the amendment of SPEC-0005, P13, and in the unit cases
  of the tree and of the read of one Cluster.
- **No rule lists or watches every Deployment.** The extension never receives
  or keeps a Deployment that carries no label of a provider, the decision of
  2026-11-29 read so; a watch of every Deployment would take a decision of the
  maintainer of its own. It acts in P3, the read of the Deployments, which
  carries the selector in its list and in its watch (H15), and in Safety.
- **No user loses a mark that the page of the Clusters gives today.** A mark
  Controller not available comes from what the read holds, followed or not,
  over the whole cluster or some namespaces; and, as decided on 2026-12-01
  below, a refusal over the whole cluster is followed by a load in the
  namespaces that the user may read. It acts in P3, P20, the amendment of
  SPEC-0004, P2, the unit cases of the read and of the views, and cases 13 to
  15 of the restricted session.
- **A controller with no replica is Not available (P10).** A controller is
  available while its Deployment writes `Available` `True` and at least one
  available replica in its status; a Deployment that writes `Available`
  `True` with no available replica, as one scaled to none does on the
  Kubernetes of the pins (H20), is Not available, with the reason, that no
  replica runs, in the tooltip and in the details, and its objects carry the
  mark; one that writes `Available` `False` is Not available; one that
  writes no such condition is Not known. It reads the status alone, the
  condition and the count of the available replicas, as the decision of
  2026-11-29 takes the availability; the condition taken alone, which the
  draft read before, would call a controller that was stopped Available.
- **The name and the namespace of a Deployment that is read (P3, P10).** The
  views show them, in the column Namespace and in the tooltips of the part of
  the providers, and the model keeps them, with the `uid`, the
  `resourceVersion` and the `selfLink` that the class of the host asks for:
  they are the identity of the object read, and fall within the decision of
  2026-11-29, as SPEC-0028 records the same for the TenantControlPlanes, of
  which the views keep the name, the namespace and the owner references
  (SPEC-0028, P16). It acts in P3, P10, Safety and the amendment of
  SPEC-0001, A3.

On 2026-12-01, after the third review of this draft:

- **A refusal over the whole cluster is followed by a load in the namespaces
  that the user may read.** A user who may read the kinds of the operator, or
  the Deployments of the providers, only in some namespaces keeps the mark:
  when the read over the whole cluster is refused, the read of the providers
  reads in the namespaces that the user may read, the accessible namespaces
  when set, else the namespaces of the filter, with the same selector and the
  same fields, and `controllers` come from what that read holds, the cover of
  the read saying which namespaces it reached. It acts in P3, "What the read
  covers" and "Its state", in P20, in the amendments of SPEC-0001, A12 and of
  SPEC-0004, P2, in the unit cases of `providers-read.test.ts` and of the
  views, and in cases 12 and 15 of the restricted session.
- **The checks of the overview come with the pull request that brings it.**
  Step 1 of the session of P21, the checks of its steps 2 to 4 on the
  overview, and those of cases 12 to 14 of the restricted session on the
  overview come with the third pull request; the first keeps the checks of
  what it brings. It acts in P19, P21, the restricted session and the plan.
- **The reason of a controller that is not available reaches the mark.**
  `ControllerAvailability` gains its reason, the reason that the cluster
  wrote or that no replica runs, and the mark Controller not available
  carries it, so that its tooltip and the cause in the details say it. It
  acts in P10, P20, the unit cases of the model and of the views, and the
  amendment of SPEC-0003, P24.
- **What the maintainer decided is quoted whole, and nothing proposed is put
  into it.** That the Deployments come first is P10's proposal, not part of
  the decision of 2026-11-30, whose answer was "yes, on every view"; the
  decision of 2026-11-29 is quoted with "installed by `clusterctl`"; and the
  decisions above are named as decided under the delegation. It acts in P3,
  P10, P20, the amendments and DESIGN.md.
- **No rule waits for a probe.** The rule of each fact that no probe reached
  is the one that holds without it, written with no condition, and the pull
  request that can settle the fact records what it found here: the list of
  P6 in a height of its own, the doors of P14 moving the focus alone, the
  Machines of P12 evaluated in slices, always, and the cover of the read
  checked by its unit cases, with each part of case 14 that cannot run
  recorded with why (the facts that no probe reached, 1 to 4).
- **The minor findings of the third review applied as their reviewer
  proposed.** The times of H17, the counts of H20 and the 45 s that the probe
  watched, the reason of the microtask in P20, the stub of the SDK, the
  amendment of A12, the "Before" of a user who may not list the namespaces
  and the old words of SPEC-0004, P4, the places that change with the
  amendments, a second holder of the read, the row of P6, and DESIGN.md.

On 2026-12-01, after the fourth review of this draft:

- **The row that the label of a provider brings is checked with the
  overview.** Step 3 of the session of P21 checks that the label of a provider
  given to the Deployment with no label brings a row of that provider in the
  part of the providers, and that the label taken away removes it, with the
  third pull request, which brings those rows; the first keeps that the
  Deployment is in no row and no tooltip of the views that it brings. It acts
  in P21, step 3, and the plan.
- **A change never restarts a pass of the evaluation in slices.** A change
  that comes during a pass is folded in, by one more pass after it ends, with
  at most one pass waiting, however many changes come; the parts show the
  values of the last complete pass, and a change shows at the end of the pass
  that took it. It acts in P12, the facts that no probe reached, 3, the row of
  P12 and the unit case of `overview-counts.test.ts`, with changes that keep
  coming during a pass.
- **The list waits for the first pass.** Until the first pass ends, the list
  shows the spinner of the host and no row, as the other parts that need the
  results of the Machines do, since its first filter, "Those that need a
  look", reads those results; then it applies its filter. It acts in P5, P7,
  P12, P15, P20, "While it loads", the unit case of `overview-page.test.tsx`,
  step 1 of the session of the overview, and DESIGN.md.
- **A door moves the focus alone, in DESIGN.md too.** The copy of DESIGN.md
  says what P14 says: a door above the list moves the focus alone, to the
  button of the filter that it pressed, and scrolls the page no further. It
  acts in DESIGN.md, "The doors".
- **The size of a slice is proposed, and the reason that reaches the mark is
  decided.** That a slice holds at least 200 Machines is this draft's
  proposal, and out of the decisions of the facts that no probe reached; the
  reason of a controller that is not available, carried to the mark, is
  decided under the delegation (above), as P10 and the amendment of
  SPEC-0003, P24 now say. It acts in P10, P12, the facts that no probe
  reached, the row of P12 and that amendment.
- **A store that could not be read is held back alone.** A kind of the
  operator that is refused is held back alone, and the other kinds and the
  Deployments still give their controllers, as `controllersOf` holds back
  each kind alone today (`src/common/views/context.ts:265-271`); a namespace
  refused in the second load holds back that store. It acts in P3, P20, the
  row of P20, the unit case of `context.test.ts` and of the read, and
  DESIGN.md.

The first pull request, the read of the providers and `controllers` on the views
that exist. It brings what point 1 of the plan lists, but case 14 of the
restricted session (below). The rules of the facts that the probe settled are
those that the code takes, with no fallback, as this spec says: the selector in
the list, through the getter `query` of the store, and in the watch, through an
own property `getWatchUrl` of the API (H15); and the release of the read by a
microtask, in the one function that the effects call, `holdProvidersRead` (H17).
Decided while implementing, and not by the maintainer, each for the review of
the milestone:

- **Where the model lives.** `ProviderDeployment` is in
  `src/renderer/api/context/context-models.ts`, where this spec puts its unit
  case, with no `crd`, so that nothing registers it and it is in no
  `customResources`; the counts of the replicas that it keeps are the six counts
  of the status of a Deployment, `replicas`, `updatedReplicas`, `readyReplicas`,
  `availableReplicas`, `unavailableReplicas` and `terminatingReplicas`. The
  words of the kind, of its group and of its resource come from its `kind` and
  its `apiBase`, so that the check of "Safety" finds their literals in the two
  modules that it allows alone. That check comes with this pull request, with
  the read that it checks. Beyond the words of "Safety", it also refuses outside
  those two modules the model class of the host, `Renderer.K8sApi.Deployment`,
  whose `apiBase` reaches the store of the host through `apiManager.getStore`,
  and the names `ProviderDeployment` and `providerDeploymentApi`, with which a
  module could build another API of the Deployments: decided while fixing the
  reviews of this pull request.
- **When the read starts.** Once the host has registered the API of the Clusters
  at `v1beta2`, the condition by which the views tell the state in which they
  evaluate the model (SPEC-0004, P20), and with the store of each kind of the
  operator for which the host registered an API.
- **A refusal over the whole cluster.** A load over the whole cluster whose
  failures are all refusals. At a change of the filter, a source refused over
  the whole cluster loads the namespaces now selected, also when the filter
  selects every namespace that the frame knows: the host then reads them over
  the whole cluster in one request, refused again, so that the source is held
  back as refused and keeps nothing of the namespaces that the filter left; one
  request more than the least, for no state of its own.
- **The subscription.** Each store is subscribed after its loads, unless the
  last of them was refused over the whole cluster: every list gives the API of
  the host a version of the whole cluster, the list of a namespace included,
  from which its watch would start over the whole cluster, refused in turn and
  tried again with no end while the read holds the store. Such a source has
  nothing to follow, and is read anew when a view takes the read. After a load
  of some namespaces, the host watches those whose list gave it a version.
- **Read anew.** A holder that takes the read while a source is held back, or is
  not followed, reads that source with the whole of its loads, the one over the
  whole cluster first; while the second load that follows a new refusal runs,
  the source reads as held back by that refusal, for that moment. A holder that
  takes the read in the task in which a source was read anew reads nothing anew:
  the second run of an effect that Freelens dev renders in `React.StrictMode`
  takes the read in the task of the first, while the release of the first is
  pending, which it cancels, and a second read would end the first and ask
  again. Decided while fixing the reviews of this pull request.
- **Not given yet.** A source is pending until its first loads have ended, the
  second load after a refusal among them; a source built later, on an API that
  the host registers later, is pending until its own have, and the marks wait
  for it then. A context that gives no read of the providers at all, as a unit
  case builds one, gives no `controllers`, which the model notes as not read;
  before the read has built its stores, `controllers` is not given yet.
- **One provider, several Deployments.** The reasons of those that are not
  available are joined with a semicolon, each reason once, in the order of their
  names.
- **The time of a read that is not followed.** The earliest of the sources read
  once over the whole cluster, the Deployments and the kinds of the operator
  alike, which one function computes for the notices, the tooltips and the
  lines of the details (`readOnceAt` of `src/common/views/read-state.ts`). The
  list and the details of a Cluster take it from the row of the Cluster
  (`controllersReadOnce`), the tree and the details of a node from the read of
  the frame. Where the list is not followed either, its notice says both, with
  the earlier of the two times.
- **The lines of the details.** One line for each case that applies, once for
  all the sources that it concerns, after the notes of the model, in the row
  Notes: a source that could not be read, with the reads that could not be made,
  one message and, for a refusal, the permission; a read that is not followed,
  with its time; and a read that did not cover the whole cluster, with the
  namespaces that it read, or that it read none, the one refusal over the whole
  cluster that it followed, and the permission that covers the rest. The one
  message of a line is that of the Deployments of the providers where they are
  among its sources, else that of its first source, as P20 asks for "the message
  of the answer as the cluster wrote it" in one line, once; the message of a
  source that could not be read is the refusal over the whole cluster that the
  load of the namespaces of the filter followed, where that load was refused
  too, else the first failure that holds it back: decided while fixing the
  reviews of this pull request, after the first version gave one message for
  each namespace refused, and the second one for each source, eight in the
  details of a user refused every source, which the screenshots of the theme
  check showed.
- **The stub of the SDK.** Beside its `KubeApi`, a function that returns an
  object of a class of its own, as this spec asks: the APIs built with
  `autoRegister` false are kept apart from those that it registers; a load that
  the context of the frame reads over the whole cluster is one request, which a
  failure of the namespace `""` fails; the objects of a list are built with the
  class of the objects of its API; the label selector of the query of a store
  keeps what the list gives; and the loads of one API can be held, so that a
  case makes the read of the providers end last.
- **The restricted session.** The seven kinds of the operator and the
  Deployments are granted apart from the kinds of the page, by default nowhere
  but the Deployments of `default`, which the start page reads; so in every case
  but 13 and 15 the read is refused over the whole cluster and in each namespace
  of the filter but `default` for the Deployments. The session leaves those
  refusals out for its whole length, from the frame of the identity, on any
  page, by the address of each list and, for the Deployments, by the selector,
  since that read follows the filter and reads again at each mount of a view,
  also between two cases; the expectations of a case keep their pages. Case 13
  ends with the read refused again in a frame loaded again, so that its notice
  does not reach the next case; case 15 expects the refusals of the kinds of the
  page in the namespace of the Deployments, which no access grants, and its part
  with every namespace selected grants the kinds of the views over the whole
  cluster, with the same grant of the read, since the identity of its first part
  may not list the Clusters there, and its page would show no row.
- **The Deployments of P21.** The one with no label of a provider is scaled to
  none too, so that no Pod of the three is ever made but that of `cluster-api`,
  which no node takes; their containers name an image that is never pulled.
  Step 3 of the session starts from the page of the tree with no Cluster, which
  holds no read, so that the one list and the one watch that it counts are made
  in the step.
- **What the first run in CI found.** The details of the host list the events
  of each namespace of the filter as they open, for the section of the events
  that they show for every object, and the identity may list the events in
  `default` alone, for the start page of the host: case 12, which opens them
  over the page with the namespaces of `healthy` and of `paused` selected,
  expects those two lists refused, on the page, and waits for both before the
  frame leaves the page. The end of case 13 selects `default` alone before it
  loads the frame again, as every other load of the frame in the session does:
  a frame that starts on the address of a page of the extension shows the start
  page of the host, whose overview of the workloads reads its kinds and the
  events in the namespaces of the filter, and the filter of the case held the
  namespace of `healthy`; it does not wait for no notice, as the state between
  two steps does, since the notice of the read that is not followed is there
  until the frame is loaded again. Step 3 of the session of the controllers
  reaches the tree from the row Tree of the details over the page, as a person
  does: `openTree`, which it called, goes through the page of the tree with no
  Cluster, which holds no read ("Who holds it"), so the read ended there and the
  tree built it again, with a second list, as this spec says. A failure of the
  step prints each request for Deployments that it counted, with its time and
  its address.
- **The checks of the views that exist, decided while fixing the findings of its
  reviews.** Step 2 takes the tooltip of the mark on the row as the reference,
  its words, its provider and its time, and finds the same in the details over
  the page, in the panel, on the node of the Cluster, in the details of that
  node and on the node of a Machine, where the details end the time with how
  long the cause has lasted. Step 3 compares the tree as it opens from the row
  Tree with the same tree with every node expanded: every node that a mark makes
  stale is shown at first, and none is collapsed. Step 3 no longer looks for the
  Deployment with no label in a row or a tooltip: no view of this pull request
  names a Deployment, so that check could not fail; the selector on every
  request for Deployments keeps it out, which steps 3 and 5 check, and the part
  of the providers of the overview, which names Deployments, checks it with the
  third pull request, where the row of the plan now puts it. Step 4 reads "with
  no reload" as no list of the Deployments after the first mark of the step, the
  node reached after the scale and the row after the deletion through
  navigations that keep the read held (H17). Step 5 records each write of the
  session through the scripts, with its time, and prints them; its check is the
  one of the requests of the frame to the groups that the views read. Case 12
  takes any of the messages that the cluster writes for the Deployments refused,
  over the whole cluster or in a namespace of the filter, and the words of the
  permission in any order. Case 13 checks that each view gives a time for the
  read that is not followed, not that the times are equal: a view that takes the
  read reads anew what is not followed ("Read anew"), so its time is that of its
  own read. Cases 13 and 15 expect the lists of the events that the details of
  the host make in the namespaces of the filter, refused, as case 12 does. Case
  15 still grants the kinds of the views in every namespace of the fixtures,
  where "With a restricted identity" names `healthy` alone: its filter selects
  `healthy` alone among them, so the reads of the case are the same; and with
  every namespace selected it waits until the details show the line of the
  refusal before it reads the row.

Left to a later run, and not reached by this pull request: case 14, whose parts
need a frame for an identity that may not list the namespaces and the accessible
namespaces of a cluster set in the profile of Freelens dev, which no session of
this repository makes yet (the facts that no probe reached, 4); the runs that
show the checks of cases 12, 13 and 15 failing on a planted run; and the times
of P21 on a runner. No session of this pull request was run before CI.

Waiting on other work. The cases and the steps that read the Kamaji states need
the nine sets and the corrections of the views, P9 to P13, of the second pull
request of SPEC-0028, which `main` holds now: the case of
`kamaji-version-refused`, the counts of `control-plane-kamaji` and the cells of
the Kamaji Clusters have their fixtures, and wait for nothing. The
TenantControlPlanes join the kinds of `page-stores.ts` with the third pull
request of SPEC-0028, the tenant (SPEC-0028, P14 to P17), which gives the
details over the overview the row Tenant with no change of this spec. The
overview is a view that SPEC-0028, P16 does not list, since it did not exist: it
reads the TenantControlPlanes for the details of a Cluster over it, as the page
of the Clusters does, within the terms that the maintainer decided there, their
name, their namespace and their owner references, only while the Kamaji
extension is enabled; the approval of this spec confirms or reopens that it
falls within them.

The second pull request, the model of the `Provider` of `clusterctl` and the
functions of the overview. It brings what point 2 of the plan lists, as far as
"What the second pull request leaves" says below. Decided while implementing,
and not by the maintainer, each for the review of the milestone:

- **The model of the inventory.** `ClusterctlProvider`, in
  `src/renderer/api/context/context-models.ts` beside the model of the
  Deployments, named after `clusterctl` so that no reader takes it for one of
  the kinds of the operator, which are named for the providers too. Its fields
  stand at the top of the object, beside its metadata, where the constructor of
  the host copies them (H14), so the model declares them on its class, with no
  constructor of its own: `providerName`, `type` and `version`, each optional,
  as the schema of the release requires none of them, and `type` a string, since
  the schema gives it no closed set; the deprecated `watchedNamespace`, which no
  part reads, is not typed. It has the `crd` of its definition, with no short
  name, which has none, so that the read finds the API that the host registered
  for it by its kind and its version, and it is in no `customResources`.
- **The inventory apart from the sources of `controllers`.** What the read of
  the providers holds gives the inventory as `inventory`, beside `sources`,
  and never among them, while a holder needs it and the cluster serves the
  kind. So `controllers`, the wait of the tree for the first read of the
  providers, the version that keys the results of the model, the lines of the
  details and the notice of a read that is not followed read nothing of it,
  as P20 asks that no view but the overview show a refusal of it, and a
  refusal of the inventory holds back nothing of the controllers. Its store
  makes the second load after a refusal over the whole cluster, in the
  namespaces of the filter, as every source of the read does (P3); the spec
  does not say it of the inventory apart.
- **How a holder says what it needs.** `holdProvidersRead` takes the needs of
  its holder, `{ inventory, now }`, where it took the clock alone. The store of
  the inventory starts as the first holder that needs it takes the read, and
  stops alone, its loads and its watch ended and the store forgotten, in the
  microtask of the release of the last holder that needs it, as the read
  itself does (H17): the two runs of an effect and a navigation from the
  overview to itself keep one store and one list. The inventory is never read
  anew while no holder needs it, so that the page of the Clusters, which
  takes the read in the task in which the overview lets it go, sends no list
  of the inventory for a store that stops at the end of that task; while a
  holder needs it, one that does not, as the details over the overview, takes
  the read as any holder does, and a refused or a not followed inventory is
  read anew with the other sources.
- **The kinds of both lists.** `pageKinds` and `PageKinds` move unchanged from
  the page of the Clusters to `src/renderer/reads/page-stores.ts`, the items
  typed by the one field that they read, `spec`, and the page imports them;
  what the page reads does not change, which the unit cases of the page show,
  and two cases of `src/renderer/reads/page-stores.test.ts` hold the order of
  the kinds, no kind of the operator, and each store once.
- **The address.** `src/common/views/overview-address.ts` reads `details`
  through the parser of the page of the Clusters and `show` by its closed
  form, and writes both with no parameter of an empty value. Where the spec is
  silent: a group of `reason:` is a kind, the id of one of the thirteen groups
  of P4 and at least one part of what its health rests on, the first of them
  not empty, a later part empty being the reason of a condition that the
  project writes with none; a part that is no component of an address, which
  `decodeURIComponent` refuses, names no list; and the label of `provider:` is
  the value of a label of Kubernetes, at most 63 characters. A value that
  named no list writes no `show`, so that the first filter that the user
  chooses replaces it.
- **The rows of the providers.** `providerRows` of
  `src/common/views/provider-rows.ts` reads plain data, the definitions,
  what the read of the providers holds, the `controllers` that the context of
  the overview gives the model and the Clusters and the Machines read, and
  gives each row its label, its type, its version, its namespace, its kinds,
  its contracts, its column Controller, the Deployments of its label for the
  tooltip, and the Clusters that it serves. Decided while fixing the second
  review, in the place of a first reading that made every label with no
  prefix of a type the core: the type is the one that the inventory records,
  else the kind of the object of the operator that names the provider, whose
  kind and name give its label (SPEC-0003, P24), else the one that the prefix
  of the label says, `cluster-api` being the core, as C2 gives it its name
  alone; a label with no prefix of a type that none of them records is a
  provider of a type not known, "Not known" in the column Type with why, last
  in the order of the rows, and its Clusters N/A with why, since the Clusters
  that a provider serves follow from its type. The column Controller is
  the entry of `controllers` for the label, so that the part and the marks
  never disagree, the spinner while `controllers` is not given yet, and "Not
  known" with one of five reasons: nothing that was read names it, a source
  of the read held back or not read, a Deployment of the label that writes no
  `Available`, a read that did not cover the whole cluster, with the
  namespaces that it covered, or none, and a cluster that does not serve the
  Clusters at `v1beta2`. Decided while fixing the second review, so that "Not
  known" always says why, as P10 asks: where no Deployment of the label is
  read and `controllers` takes the availability from the operator, two more
  reasons, its object of the operator that writes no `Ready`, or a status of
  it other than `True` and `False`, which the words give, and objects of the
  operator of one label, as two in two namespaces, that do not agree on
  `Ready`, which `controllers` reads as not known; so the column never shows
  an availability not known without its reason. A Deployment that writes
  `Available` with a status other than `True` and `False`, as `Unknown`, is
  said with that status, and never as one that writes no `Available`. "Not
  known" after a source that could not be read names the sources held back,
  carries the message of the answer, once, the Deployments first, as the line
  of the details gives it (P20), and, for a refusal, the permission over the
  whole cluster, `list` and `watch` on the resources of the sources refused,
  as `deployments` of `apps`, which the table of P10 and its bullet "A
  refusal" ask in the column; what a user may be granted stays in the notice
  of the part, as that bullet gives it. A read that did not cover the whole
  cluster names the resources of the permission that covers the rest.
- **Every contract that a definition declares.** The column Contract shows
  "the contract versions that the labels of its definitions declare,
  `v1beta2` and `v1beta1`, as the parser reads them", where the parser of
  SPEC-0003, `parseContractLabel`, gives the newest contract of a definition
  alone, for the version of a reference. `contractsDeclared` of
  `provider-rows.ts` reads the labels that the parser names, through its
  `CONTRACT_LABELS`, and gives every contract whose label holds a value,
  `v1beta2` first; the parser is unchanged. So a definition that declares both
  shows both, and the core, whose definitions carry no contract label, none.
- **The version and its activities.** The model of SPEC-0003, P14, through
  `statusOf` with the time of the evaluation alone, which the rule of a kind
  of the operator needs, gives the activities of the object of the operator:
  Upgrading follows the version, from the inventory or from
  `status.installedVersion`; while the object is Provisioning the column
  shows `Provisioning` and its `spec.version`, "No version is installed yet."
  in its tooltip, or `Provisioning` alone, "No version is installed, and none
  is set yet."; the version of the inventory comes first, as P10 orders them.
- **The source of the column Controller.** Each row gives, for the tooltip,
  each Deployment of its label with its name, its namespace, the status of
  its `Available`, its available replicas, an absent count being none (H20),
  and whether no replica runs; its object of the operator with its kind, its
  name, the status of its `Ready` and the word of its health by the model;
  and whether the two disagree: the Deployments, which win, available while
  the object reads `Ready` `False`, or not available while it reads `Ready`
  `True`, as for a Deployment scaled to none. A provider whose Deployments
  are held back takes the `Ready` of its object of the operator from
  `controllers`, as `controllersOf` gives it, with no disagreement to say.
- **The notices of the part.** `providersNotices` of `provider-rows.ts`,
  and not `read-state.ts`, whose notices stand over a list or a tree, which no
  source of the read of the providers gives, holds the notice of the part of
  the providers for `inventory`, `deployments` and `controllers` alike, which
  the unit bullet of `read-state.test.ts` names; it gives one notice for each
  source of the read, the inventory first: one that could not be read, with
  the message of each answer and, for a refusal alone, the permission, `list`
  and `watch` on its resource over the whole cluster with `list` on
  `namespaces`, or the same in every accessible namespace of the cluster set
  in Freelens, the namespaces of the providers among them, as what a user may
  be granted; one read once and not followed, with the time of the read; one
  read namespace by namespace, in the namespaces that it read or in none, with
  the refusal over the whole cluster that it followed and the permission that
  covers the rest. A kind that the cluster does not serve has no source and
  so no notice, as P15 asks.
- **A cluster that does not serve the Clusters at `v1beta2`.** The input of
  the rows says whether the cluster serves them, and where it does not, every
  row has its Version and its Namespace N/A and its Controller "Not known",
  each with the tooltip that the providers are read only where the cluster
  serves the Clusters at `v1beta2` (P15), the rows coming from the
  definitions alone.
- **What is changing.** `src/common/views/overview-changes.ts` takes the
  Clusters of the rows of the list with their results, never the `items` of a
  store (P3), and gives the rows of P9, eight at first and a count of the
  rest, and, with `changesNextAt`, the earliest instant that a result names,
  at which the overview evaluates the model again (P13), so that a row that
  passes its threshold moves then and not before. Where the spec is silent:
  the tooltip of an activity gives the length of its threshold in seconds,
  which the page words as a duration of the host, the instant of its warning
  where that is later than the length, as in the first 30 minutes of its
  Cluster (SPEC-0003, P2; since 2026-12-30), and for Blocked, Unknown and
  Paused that it has none; the cell Through names where the model reads an
  activity of the Cluster itself, "From its condition" and its type, "From its
  deletion timestamp", "From spec.paused", "From the annotation
  cluster.x-k8s.io/paused", or both; rows of one start come by the namespace
  and the name of their Cluster, then by the order of the closed set; Rollout
  paused comes after Paused, in the tone terminated. What the spec gets wrong:
  the cell Through of P9 says that the own Provisioning of a Cluster shows that
  the Cluster has written no `ControlPlaneInitialized` yet, which never shows:
  the model gives a Cluster its own Provisioning only while that condition is
  `False`, reads the activity Unknown while none is written, and gives
  Provisioning through a part where one provisions
  (`src/common/status/activity.ts:565-577`); the module has no words for it,
  and a case holds what the model does.
- **Why.** `src/common/views/overview-reasons.ts` groups the objects that need
  a look, read as plain data with their results, or with the reason of
  SPEC-0004, P18 for one that the overview cannot read, which the caller gives.
  What the spec gets wrong, and the rule taken: the first point of P8 says that
  a group rests on the condition that sums its objects up, while its own unit
  case puts the KamajiControlPlane of `kamaji-version-refused`, whose summary
  `Available` is `True`, in a group that rests on `TenantControlPlaneCreated
  False Pending`; a Degraded health whose summary is `True` rests on the first
  issue that the model gives it, a condition by its type, its status and its
  reason, a Machine as "Machine with" and its condition, a MachinePool and a
  resource by their state. Where the spec is silent: "the groups of one tone"
  are those of one token next to each other in P4, ranked as the groups of P4
  come from the last, error, warning, info, vague, `transparent`, then "Healthy,
  stale", vague but placed by P4 before the group with no health, and ok, then
  by the number of their objects, their kind, their words and the words of
  their group (decided while fixing the second review, which found "Healthy,
  stale" ranked with the vague groups before the group with no health); the
  words of SPEC-0005, P10 without their numbers, as "Machines available of the
  replicas" and "Targets healthy of those expected", and a summary that is not
  written as its type and "not written"; a health stale with nothing else to
  look at rests on the causes of its marks, each once, and a pause by its own
  annotation with no mark on "Paused"; a stuck deletion on "Deleting Blocked"
  or "Deleting past its threshold", with the condition that it comes from; the
  tooltip names each object `<namespace>/<name>`, sorted, with the headline of
  the condition that its group rests on, else its message, else its reason;
  the part waits while an object waits for an input, and an object of a kind
  with no status is in the group with no health. Left unsaid by the spec: P5
  lets a deleting object with the mark Older generation need a look, as the
  KamajiControlPlane of `kamaji-deleting`, in the group with no health, which
  the expectations of that state say, as the bullet on the groups of "Why" on
  every state records below.
- **The filter.** `src/common/views/overview-filter.ts` reads what the other
  parts computed of each Cluster, its result, whether it needs a look, the kinds
  of the numbers of which it holds an object that needs a look, the groups of
  "Why" that hold one of its objects and the providers that serve it, and gives
  the Clusters that each value keeps, the counts, with the spinner while a
  Cluster that they count waits, and the buttons. Decided while fixing the first
  review, as P7 is read: a count waits while a Cluster waits when it rests on
  the results of the model, those of the empty value, of `holds:`, of a word of
  health, of `stale`, of `changing` and of `reason:`, whose groups of "Why" rest
  on the results of the objects of the Cluster; `all`, which keeps every Cluster
  read, and `provider:`, which rests on the references of the Clusters and of
  their Machines and on the definitions, rest on no result and stay numbers. A
  word of health is matched whole; `changing` reads the activities that hold,
  which never hold Idle or Unknown; and `stale` keeps a mark Paused. Where the
  spec is silent: the words of the button of a value that a card, a group or a
  provider set, "With Machines that need a look", "That need a look themselves"
  for the Clusters, "With" and the kind of a group with its words, and "Served
  by" and the label of a provider; and a value that names no list presses "Need
  a look". Decided while fixing the first review: the words of a group are those
  that "Why" gives it, the words of its group of P4 and what it rests on, as
  "With Machine objects Unknown: Ready not written", which the function takes
  from the groups of "Why"; for a group that "Why" does not hold, as one that
  the address alone names, the words of its group of P4 and the parts of what it
  rests on that are not empty; and those of a provider are its label, as its row
  says it.
- **The numbers, what needs a look and the slices.**
  `src/common/views/overview-counts.ts` holds the thirteen groups of P4,
  which "Why" and the address read, the rule of P5 for one object and for the
  Clusters, the six panels, and the slices and the passes of P12. Where the
  spec is silent: a panel waits whole while an object that it counts waits for
  an input; the share that the card calls healthy counts Healthy alone;
  neither Healthy nor "Healthy, stale" says a stale count after its words, and
  every other group says it, Unknown among them; the functions that choose
  what a panel counts give identities, the control planes by the reference of
  a Cluster read, the MachineDeployments, the MachinePools and the Machines by
  the label `cluster.x-k8s.io/cluster-name` of a Cluster read, the
  ClusterClasses by the class reference of the topology, in the namespace of
  the Cluster where it names none, and the page turns each into its object,
  or into Not read or Not found (SPEC-0004, P18); the state of the passes is
  pure, a change during a pass marking one more pass, at most one waiting,
  and the page queues each slice after a frame; a slice holds whole Clusters
  until it holds the 200 Machines that P12 proposes, or they run out. Decided
  while fixing the first review: whether one more pass starts is decided before
  the callback of the end of a pass, so that a change that the page makes from
  it starts the next pass alone, never a second one at once.
- **The group of the Cluster of a row of "What is changing".** Each row
  carries the group of P4 of its Cluster, computed at each evaluation, so that
  it moves with the row when an activity passes its threshold, at that instant
  and not before; P9 shows no column for it, and the unit case ties it to the
  row.
- **The columns of the providers that do not apply.** The Namespace N/A says
  why, the cluster that does not serve the Clusters at `v1beta2` first, then a
  source of the read held back, with the permission of its resources, though
  it might not have named that provider, else that nothing that the read holds
  names it; the core always shows its count of Clusters, `0` with no Cluster
  read, and any other provider that serves none shows N/A with the words of
  P10; the permission of the column Kinds, `list` on
  `customresourcedefinitions`, is given whatever made the list of the
  definitions fail; a provider other than the core whose definitions declare
  no contract shows N/A, that no definition of it declares one, where the spec
  is silent; and a kind with no served version, or no storage version, reads
  at no version. Decided while fixing the second review, as P10 asks: where a
  source that could name a provider was read in some namespaces alone, the
  inventory among them, the Version and the Namespace that no object read
  gives say the namespaces read and the permission that covers the rest,
  never that no object names it; the Version reads the sources that give a
  version, the inventory and the kinds of the operator, the inventory first,
  and says those held back by their nouns, with the permission for a refusal
  alone, as the column Controller does.
- **The groups of "Why" on every state.** The expectations are read at the
  capture, as the column "at the capture" of SPEC-0003 gives the results. An
  object that the table of SPEC-0003 does not list, as the MachineSet of
  `scaling-down` or the KubeadmControlPlane of `scaling-up`, has the
  expectation that the rule of its kind gives, a Degraded health resting on
  the first issue of the model and a MachineSet or a MachinePool on its
  replicas. Left unsaid by the spec, and taken as P5 is written: the
  KamajiControlPlane of `kamaji-deleting`, which is deleting within its 15
  minutes and keeps the mark Older generation, needs a look, any mark other
  than Paused being a reason, and is in the group with no health, resting on
  Older generation.
- **What a panel says of a kind not read.** How a kind was read, loading, not
  served, refused or failed in every namespace, in some, or read, is an input
  of the panel, which the page takes from the state of its reads: a kind not
  read in any namespace is "Not counted", with the reason and, for a refusal,
  the permission, never a zero, and one read in some namespaces is counted
  and marked as read in part. A reference whose namespace is not read gives
  Not read, before Not found is asked.
- **The passes on a large management cluster.** A pass takes its slices as it
  begins, so that it holds every change that came before it, and the next pass
  starts after the last slice of the one before, which ran in a task of its
  own. The panels build their groups in one pass over the objects, never
  copying a group at each object. The unit case of 200 Clusters and 2,200
  Machines counts the evaluations through the function that it gives the
  evaluation in slices, in the place of a spy on `statusOf`.
- **The cases of what needs a look that change a set.** The case that removes
  the pause of the Cluster of `paused` also writes what its controller writes
  once it reconciles, the observed generation of the Cluster and of its
  conditions, without which the Cluster reads Older generation and needs a
  look; the case that makes the Machine of the MachinePool of `machine-pools`
  `Ready` also writes the available replicas of the MachinePool, whose health
  rests on them (SPEC-0003, P10). The unit bullet assumes those writes and
  does not say them.
- **The empty words of a panel.** "None in any namespace" whenever the filter
  selects every namespace, whatever their number, "None in this namespace"
  for one and "None in these namespaces" for several (H4).
- **A control plane whose definition cannot be read.** Every object that the
  references of its Clusters name is Not read, with the reason of the
  definition, in the group Not read of its panel.

What the second pull request leaves. Of point 2 of the plan, two cases of
`overview-counts.test.ts`, which need the computation of the page: a change of
one Machine that evaluates again that Machine and the objects whose context
holds it, and no other, counted by a spy on `statusOf`, with the groups, the
filter and the rows of P8 and P9 computed once for that change and never at a
render; and a copy left in `items` in no count of the filter, in no group of
"Why" and in no row, which the functions of this pull request never meet, since
they take the objects that the context of a view gives, and that the numbers
alone hold today. Left to the third pull request, with the page: the page
`overview` and its entry in the sidebar (P1); the effect of the page that holds
the read of the providers with the inventory, `holdProvidersRead({ inventory:
true })`, so that no view reads the inventory before then; the list of the
overview through `pageKinds`, and the cell Where (P6, `overview-cells.ts`); the
details over the overview (P11); the parts, the words of the functions of this
pull request wired to them, their styles, the spinner while they wait, and their
states (P13 to P16), the `StatusMemo` and the evaluation in slices of
`slicedEvaluation`, queued after a frame; the removal of the entries of
`knip.jsonc`; the README, "Permissions", for the inventory, which the overview
alone reads; DESIGN.md and TRY-IT.md; the unit case of `page-reads.test.ts` that
the list of the overview names the kinds of the page of the Clusters; and the
checks of the overview in the sessions that the first pull request changed (P21,
step 1 and steps 2 to 4 on the overview; cases 12 to 14 of the restricted
session on the overview). Left to the fourth: the sessions of the overview, the
cluster of P18, the large management cluster of P17, cases 10 and 11 and the
steps of cases 1 and 2 on the overview, the session of the real tier and the
workflows (P17 to P19). This pull request brings no session and no step, and was
run with its unit cases alone, in a worktree with no cluster.

The third pull request, the page of the overview and the checks of the overview
in the sessions that the first pull request changed. It brings what point 3 of
the plan lists, as far as "What the third pull request leaves" says below.
Decided while implementing, and not by the maintainer, each for the review of
the milestone:

- **Every object of a Cluster.** `clusterObjectsOf` of
  `src/common/views/context.ts`, beside `clusterPartsOf`, gives the overview
  every object of a Cluster with its result: its control plane, its
  MachineDeployments and MachinePools, every MachineSet and every Machine
  labelled with its name, those of its control plane and of its MachinePools
  among them, the MachineHealthChecks of its namespace that name it in
  `spec.clusterName`, each with the Machines that its `status.targets` names,
  its infrastructure cluster and its ClusterClass, each evaluated with the
  context and under the key that the details and the tree give it. An object
  that a reference names and that the overview cannot read says why in the
  closed set of SPEC-0004, P18, through `targetReadOf`, so that Not read and Not
  found are told apart with the words of the details; a ClusterClass in a
  namespace that the filter leaves out is Not read, with the words that its
  namespace is not among those that the overview reads.
- **The cell Where.** `whereCell` of `src/common/views/overview-cells.ts`. Where
  the spec is silent: the word of a kind of which a Cluster has one is followed
  by "(stale)" for a stale health; each line of the tooltip names the kind, the
  namespace and the name of an object, the whole words of its group of P4 and
  what its health rests on, which the function of "Why" gives for that object
  alone, so that the cell and "Why" say one thing; the value by which the
  column sorts is the number of the objects that need a look, the most first,
  then the rank in `COUNT_ORDER` of the worst of them; and the search of the
  list matches the words of the cell, as it matches those of the other columns
  (SPEC-0004, P14).
- **What the slices evaluate.** A slice evaluates, for each Cluster in it, every
  object whose result rests on the results of its Machines, the Machines, the
  MachineSets and the MachineHealthChecks, with the rest of the Cluster; the
  Clusters, their control planes, MachineDeployments, MachinePools,
  infrastructure clusters and classes are evaluated outside the slices, once
  for each change of what they read, for the parts that draw first (P12). The
  first pass of P12 is the first that took its slices once the first loads of
  the list had ended: a pass over no Cluster read counts for nothing. A Cluster
  that a later change brings waits for the end of the pass that takes it, the
  spinner in its cell Where and in the counts that rest on it. A slice is
  queued with `requestAnimationFrame` and then a task of its own; the page
  takes the function that queues it as a prop, which the unit cases give.
- **Once for each change.** The time of the evaluation changes with what the
  results read, a Cluster itself among it, and at the earliest time that a
  result names, and the parts are computed again only when one of these
  changes: the indexes of the context, the identity and the version of every
  Cluster of the list, which those indexes do not hold, the time, the passes
  ended, what the read of the providers holds, the inventory among it, and the
  definitions; the rows that the filter keeps and its buttons only when those
  parts or the value of `show` change. So a render that changes no result, as
  the details opening over the page, computes none of them again, and a change
  of a Cluster alone starts a pass.
- **The panels.** The panel of the control planes counts as read in part, or not
  counted, by the first kind of control plane whose read is not whole; that of
  the ClusterClasses counts the classes that the class references of the
  Clusters read name, each once; "Not counted" gives the message of the first
  failure and, for a refusal, `list` and `watch` on the resource of the kind.
  The title of a card is the noun of the kind, followed by ", read in part"
  where it is; the title of a ring is a button with the noun and the total, as
  `Machines (14)`. A kind that the page holds back in every namespace that the
  filter selects is "Not counted", even after a load that failed in some of
  them alone: the page holds a kind back in every namespace of a load that
  failed, since the store names no namespace in a failure (SPEC-0004, P25), so
  that a panel read in part would count nothing, a zero.
- **The title of the list** is the words of the value of its filter: "Clusters
  that need a look", "Every Cluster", the word of a health and "Clusters",
  "Stale Clusters", "Clusters that are changing", and "Clusters" with the words
  of the button of a value that a card, a group of "Why" or a provider set, as
  "Clusters with Machines that need a look"; the count of its header counts the
  rows that the filter keeps, which the header of the list of the page of the
  Clusters counts as every Cluster of the namespaces loaded.
- **The column Controller.** Its tooltip says first the word, the instant since
  when where the status gives one, in the date component of the host, and the
  reason of a controller that is not available after a colon, as
  `MinimumReplicasUnavailable`, or "Not known:" and why; then each
  Deployment of the provider and its object of the operator. The cell of the
  label of each provider carries a test id of its own, by which the sessions
  find its row.
- **Waiting, never a zero.** "What is changing" shows the spinner of the host
  until the first load of the Clusters has ended and while a Cluster waits for
  an input, never that nothing is changing before it knows; "Why" shows it until
  the first pass has ended.
- **The parts of the page of the Clusters.** The model of the list of the
  overview extends that of the page of the Clusters, `ListModel`, and its source
  for the details is `PageSource`, both now exported from
  `src/renderer/pages/clusters-page-v1beta2.tsx`, with the views of the cells of
  Activity, Condition and Status, so that both lists read one model and say one
  Cluster in the same words (P6). The namespace filter of the header is the
  `NamespaceSelectFilter` of the host; the header of the list has no
  `filters`, which the list layout gives the namespace filter of the host.
- **The unit cases that need the page.** The two cases of
  `overview-counts.test.ts` that the second pull request left, and the case of
  `page-reads.test.ts` that the kinds of the list of the overview are those of
  the page of the Clusters, are in `src/renderer/pages/overview-page.test.tsx`,
  which renders the page that computes them: the spy on `statusOf` is a mock of
  its module, and "computed once for that change" reads as once for the change
  of the Cluster and once at the end of the pass that took the Machine, and
  never at a render that changes no result.
- **The restricted session.** The `Provider` objects of `clusterctl` join the
  kinds of the read of the providers of `restricted-access.ts`, since the
  overview, which cases 12 and 13 open, reads them: their refusals over the
  whole cluster and in the namespaces of the filter are left out for the whole
  session, as those of the other kinds of the read, and the grant of the read
  over the whole cluster, in case 13, gives them too.
- **The row that a label brings.** Step 3 of the session of the controllers
  gives the Deployment with no label the label `addon-freelens-capi-probe`,
  which no other object of the cluster names, so that the row that comes is
  that of the Deployment alone, and checks that the row names it.
- **The ClusterClass of `no-status` in "Why".** The expectations of "Why" held
  the ClusterClass of `no-status` in a group of the one Cluster of the set,
  which names no class, having no topology: the case of the second pull request
  takes an object that no Cluster holds as its own Cluster, whose name the class
  shares. The page counts a class by the class reference of a Cluster read
  alone, as P4 says and as the expectations of the numbers already write it for
  `no-status`, so the row went from the expectations of "Why", and the case
  takes a ClusterClass only when a Cluster of its set names it; the case of
  eight groups and then every group takes the groups of `no-status` and of
  `provisioning` together, more than eight. The cell Where of the Cluster of
  every state is checked against those groups, each object of a group counted
  by its kind under the first word of its group, which the stale ones aside
  give it.
- **The stub of the SDK.** Its `StatusCard` and its `PieChart` record the props
  that the host would receive, its overview style and its active theme are
  observable, and it has the `NamespaceSelectFilter` of the host and the
  `filters` of the header of a list layout.
- **The focus of the buttons of the filter.** A pressed button of the filter is
  filled with `--primary`, and every door moves the focus to the button that it
  pressed, so the focus of every button of the filter is a ring outside its
  box, 2 px off it, in `--textColorAccent`, the token of the text that stands
  out most from the background, never `--primary`, on which it would not show;
  the other buttons keep their outline in `--primary` inside their box (P14).
- **The definitions not listed, before the list.** The store of definitions of
  the host keeps no message of a list that failed, so the states before the
  list, Not installed and An older Cluster API, ask the cluster once, through
  the host, for a list of the definitions of one item (`limit` 1), and say that
  the definitions could not be listed, with the message of that answer and, for
  a refusal, the permission, `list` on `customresourcedefinitions` of
  `apiextensions.k8s.io`, in the place of the sentence on the kinds of the
  Cluster API Operator and of the part of the providers, which would otherwise
  be a table with no row (P15). The words of Not installed stay those of the
  page of the Clusters.
- **A kind of control plane with no store.** A kind of control plane whose
  definition is being read, refused or failed, names no version of the
  contract that the extension knows, is not served, or resolves before the host
  registers its API, has no store, and counts as P4 says for that kind alone:
  its control planes wait, or are Not read or Not found with the reasons of
  SPEC-0004, P18, which say a refusal as one and never name
  `cluster.x-k8s.io`, and the reads of the kinds with a store alone give the
  state of the panel, which keeps their counts. The words that a kind is not
  served, with `cluster.x-k8s.io/v1beta2`, stay for the panels of the kinds of
  that group and version, whose group and version they name.
- **The focus after details that a row opened.** A click on a row of the list
  opens the details with no name pressed, so as they close the focus goes to
  the name in that row, searched in the list before the rest of the page, and
  never to the name of the same Cluster in "What is changing", which stands
  above the list (P11).
- **The evaluation ends with the page.** The evaluation of the Machines runs
  while the page is mounted: the cleanup of an effect stops it, the slice that
  it queued doing nothing when it runs, and a mount starts it again with a pass
  that takes every change, as React's StrictMode of Freelens dev stops and
  starts it on the same model (P12).
- **The boundaries of the header and of the states.** The header of the page,
  its title and its namespace filter, and the notices over the parts are a part
  of their own, inside an error boundary keyed by the address, and so is the
  part of the providers of a state before the list, keyed by the state, so that
  an error there leaves the rest drawn (P15).
- **No part that a Cluster owns outside the slices.** `clusterObjectsOf` takes
  from `clusterPartsOf` neither the Machines nor the MachineSets that a Cluster
  owns, the control plane Machines of a Cluster that names no control plane
  among them, which the overview reads by their label in the slices alone, and
  gives it the context of the Cluster that it computed, once (P12).
- **The Machines of a MachineHealthCheck.** A MachineHealthCheck takes the
  Machines that its `status.targets` names in the order of its targets, each
  once, as the tree gives them, so that it is evaluated under one key in both;
  the overview finds them among the Machines labelled with the name of the
  Cluster, which every Machine of a Cluster carries, and leaves out a target
  with no such label, which the tree, finding it by its name, would give.
- **The unit cases of the reviews.** Each rule of this pull request that a
  mutation of its reviews left unchecked has a case, seen failing on that
  mutation, but the sweep of the memo at the end of a pass: a cache, whose
  removal changes no result that a case can see, and which has none.

What the third pull request leaves. Nothing of point 3 of the plan: the part of
case 14 of the restricted session on the overview went to the fourth pull
request, with the case itself, which is not in the session (the first pull
request, "Left to a later run"), by a change of the row of case 14 in the table
of the plan, which gave that part to the third. No session of this pull request
ran before CI. Left to the fourth, as the plan says: the sessions of the
overview, the cluster of P18, the large management cluster of P17, cases 10 and
11 and the steps of cases 1 and 2 on the overview, case 14 with its part on the
overview, the session of the real tier, the workflows (P17 to P19), and the
check of the themes with its screenshots.

The fourth pull request, the sessions of the overview in Freelens and the
workflows that they need. It brings what point 4 of the plan lists, as far as
"What the fourth pull request leaves" says below. Decided while implementing,
and not by the maintainer, each for the review of the milestone:

- **What the sessions expect of several states at once.** The session of the
  overview selects the namespaces of every state, so it adds up the
  expectations of each state of `overview-expectations.ts`: the groups of a
  panel by their words, with their stale objects, in the order of P4, which the
  module writes by hand with the token of each group (`GROUP_ORDER`), a unit
  case holding it equal to the groups of the code; the groups of "Why" of the
  same kind, group and rest, their objects and their Clusters added, compared
  as a set, the order of "Why" being that of its unit cases; and the cell Where
  of a Cluster from the groups of its state, `whereOfReasons`, which moved from
  the unit case of the cells to the module, so that the unit case and the
  session read one function (`test/overview-expectations.test.ts`).
- **The choice of the filter in step 1.** The session starts with the
  namespaces of every state but `without-topology` selected, whose Cluster needs
  no look, and adds it in step 1, so that the step reads in the requests of the
  frame the list of the Clusters of the namespace that the choice adds (H19);
  the observer of the DOM records, from the click on the entry, the rows drawn
  and whether the counts of the filter show the spinner, and the step fails on
  a row drawn while they do.
- **The colors of step 2.** The value of a token is the color that the browser
  computes for an element given the variable of the token, which the step
  compares with the color computed for the mark of each badge of the legend, and
  for each part of the bar of a card; `transparent` for the group with no
  health. Charts are picked again at the end of the cards, also when a check
  failed, and the mark that the session leaves in the frame shows that the
  choice loaded no frame (H18).
- **The facts that no probe reached, 1 and 2, as the steps record them.** Step
  3 measures the column of the list, gives it a height 99 px lower, as the page
  could, reads whether the list of the host follows it, and gives the height
  back; step 5 reads where the header of the list stands as a door has moved the
  focus, and where it stands once `scrollIntoView` brings it into view, and
  gives the page its scroll back. Both log what they find, and assert only the
  rules that hold without the facts: twenty rows at least drawn in the height
  of the list, which scrolls itself, the page scrolling as a whole, and the
  focus on the button of the filter, in view.
- **One line, and sorted.** Every cell of the rows drawn is one line, read from
  the boxes of the lines of each text, as the session of the tree reads its
  own; the rows sorted by Condition read the word of the health of each row, in
  the order Unhealthy, Degraded, Unknown, Healthy, then no health (SPEC-0004,
  P11).
- **The addresses of the states that are not the happy one.** Step 4 opens an
  address whose `show` names no list, whose title says so over the Clusters that
  need a look, and an address whose `details` names no Cluster, the two states
  of "Manual verification" that the screenshots take.
- **What is changing, in step 6.** The rows drawn, eight at first, each of a
  Cluster and an activity that the expectations at the capture name, the
  Paused ones last; their whole order is that of the unit cases of P9. The
  details of the first row open at 480 px of the frame, Escape closes them with
  the focus back on its name, and the part of the column Through, where a row
  has one, opens the tree with the details of its node.
- **The status of step 8.** The condition `Ready` `False` of a worker of
  `healthy`, with its transition at the time of the write, brings one group to
  "Why", `Machine | Unhealthy | Ready False NotReady | 1 | 1`, the Machines of
  the group Unhealthy one more and their total the same.
- **The cluster with no Cluster API.** The scripts give a kind cluster the kinds
  of its fixtures, none for this one; `takeDown` deletes the other clusters of
  the scripts after the cluster of the definitions, each only when the state
  folder records it, which a unit case of `down` holds; `up-bare` asks Docker
  what the cluster of the definitions asks. Step 11 opens it in the catalog as
  `kind-freelens-capi-bare`, and skips with a warning outside CI where the
  profile does not list it; it reads the requests of the frame of that cluster
  by the host of its frame.
- **The large management cluster.** Each Cluster holds 18 objects, as P17 counts
  them, so the templates that a topology cloned for a Cluster are left out with
  the infrastructure machines and the bootstrap configs, and so are the
  ClusterResourceSet and its binding, which P17 does not list; the ClusterClass
  and its templates are the objects of `healthy` whose names do not hold the
  name of its Cluster: 3,607 objects. Step 2, which measures, runs before step
  1, so that it measures the first navigation to the overview of the session;
  the slices of the evaluation are read as the long tasks of the frame, since
  the page gives no time of its own for them.
- **The limits.** The step of the large management cluster has `timeout 2100`,
  about three times the apply, the deletion and the session that the times of
  SPEC-0005, P22 give for 3,607 objects, 3.5, 5 and 3 minutes, until a run on a
  runner measures them, and it runs after the step of the tests also when that
  step failed, unless the run was cancelled; the job has 100 minutes. The step
  of the tests keeps 25 minutes, the window of the marks of the fixtures, and
  the job of the real project keeps `timeout 2400` for its sessions; the
  sessions of this pull request measure their own times in their first runs.
- **The restricted session.** A grant of the read of the providers over the
  whole cluster may leave kinds out by their plural (`but`), which case 10
  takes for the inventory; an access may grant no list of the namespaces
  (`namespaces: false`), which case 14 takes, and every access asks the cluster
  that permission too, before the identity reads again. Cases 1 and 2 expect
  the refusals of their kinds on the overview as on the page of the Clusters;
  case 10 runs in a frame loaded again, before case 3; case 11 runs in the frame
  of case 3, after case 9, with the list of the definitions refused on any page;
  case 14 runs last, on a cluster of its own, the list of the namespaces
  refused on any page, and what the start page of the host reads granted in
  the namespace of `healthy` too (`startPage` of the access), since a frame
  that knows that namespace alone shows its start page there (the fix round,
  below). Cases 10 and 11 end, as case 13 does, with the
  read refused again in a frame loaded again, so that the notice of a read made
  once over the whole cluster and not followed does not reach the next case.
- **The session of the real tier.** The scripts give the session of the real
  project `upgradePlan`, the pinned `clusterctl upgrade plan` with their
  configuration, read from its standard output alone; the rows of its tables
  are read from the first four columns of the lines after a header, the next
  version, which may hold spaces, left out (`upgradePlanRows`, with its unit
  case). The kinds and the contracts of each row are compared with the
  definitions that the scripts list with its label, the contracts as the
  labels `cluster.x-k8s.io/v1beta2` and `cluster.x-k8s.io/v1beta1` of any of
  them declare; the time of Available, which the date component of the host
  writes as an instant of ISO 8601 with its offset, is parsed and compared with
  the `lastTransitionTime` of the condition `Available` of a Deployment of the
  provider, as the scripts read it. The Machines of a group are compared for the
  group Healthy, the rows whose cell STATUS is `True`, and for the total.

- **The window of the session of the overview, and its order.** The session
  fails at its start when the fixtures were applied more than 10 minutes before
  it, and the configuration of the integration tier runs it first, by a
  sequencer that puts it before the order that Vitest gives the others (below).

What the spec gets wrong or leaves unsaid, and the rule taken:

- "In Freelens" gives the session of the overview the window of 25 minutes of
  the sessions of the Clusters and of the tree, in which their marks hold. The
  overview counts what needs a look, which changes sooner: the deletions of
  `deleting` and `kamaji-deleting` pass their 15 minutes about 14 minutes and
  47 seconds after the apply, held to the creation of their objects (SPEC-0003,
  P34), and their Clusters then need a look, in the numbers, in "Why" and in the
  list, where the expectations, those of the capture, have none. So the session
  starts within 10 minutes of the apply, its steps 2 to 5 ending within about
  four minutes of its start, and runs first, which the order of Vitest, by the
  size of the files, would not do: it would start after the restricted session,
  the session of the tree and the session of the Clusters.

- Step 11 asks the overview to say that no definition carries the label of a
  provider (P15); the page of the third pull request drew the part of the
  providers with no row and the title "Providers (0)", and no sentence of its
  own. The fix round changes the page (below).
- P17 counts 18 objects for each Cluster and lists their kinds, and says nothing
  of the templates that the topology of `healthy` cloned for its Cluster, of
  the ClusterResourceSet and of its binding; they are left out, as above.
- P17 and the facts that no probe reached, 3, ask the pull request to set the
  limits of the times of the large management cluster from what it measures;
  no session of it ran before CI, so the steps record the times and assert the
  time of a view alone, and the limits follow the first run.
- Step 3 asks that the list draw twenty rows in a height of its own; the list
  of the host draws ten rows beyond those in view once it is ready, so that the
  24 Clusters of the fixtures are all drawn, and the step asserts twenty rows at
  least, a list that scrolls itself and a page that scrolls as a whole.
- Case 11 assumes that the overview reaches its list in a frame whose host
  could not list the definitions; whether the host registers the API of the
  Clusters there, so that the page is not in a state before the list, is what
  the first run of the case shows.

What the fourth pull request leaves. What the runs in CI find, which this pull
request cannot record before them: the two facts that the steps 3 and 5 record
(the facts that no probe reached, 1 and 2), the time of the removal of the large
management cluster in one run of kubectl (3), both parts of case 14 (4), the
times of the cluster with no Cluster API and of the sessions, and the
screenshots of the check of the themes, taken on a branch made for it. The
planted run of step 10, `TEST_PLANT_WRITE`, which no workflow sets: the main
session makes it from a throwaway branch after the fix round. The defect of the
view that the first run in CI found in "What is changing" (below), left to the
main session. No session of this pull request ran before CI.

The fix round of the fourth pull request, decided while fixing, after the two
reviews of the pull request and its first run in CI (46957780232):

- **`main` taken in** by a merge, with the walk of the pass before a milestone
  review (SPEC-0007), both sides of each conflict kept.
- **The first run in CI.** The session of the overview found the list of the
  host by the class of the page, which the list layout of the host gives the
  element of its layout, its table and its virtual list alike: three elements,
  so steps 2, 3 and 9 failed at once. It finds the element of the layout alone,
  `.ItemListLayout.KubeObjectListLayout`. Step 8 read the counts of the
  Machines before the first pass of their evaluation had drawn the legend, 0 in
  place of 11: it reads them from the expectations, once the panel shows them.
  Cases 1 and 2 of the restricted session waited for the title "read in part"
  of a panel, where the page draws "Not counted": the host loads every selected
  namespace again at each change of the filter (host,
  `renderer/kube-watch-api/kube-watch-api.ts:181-194`;
  `common/k8s-api/kube-object.store.ts:286-288`), and the page holds a kind back
  in every namespace of a load that failed in one of them, as the panels of the
  third pull request record above, so the cases check "Not counted" with the
  message of the refusal and the permission, never a zero, where the spec says
  "read in part"; the unit case of a later load that adds a refused namespace
  keeps "read in part" (`overview-page.test.tsx`). The refusals of those two
  cases, which ended with the overview open, then failed every later case;
  case 11 stopped leaving out the refused list of the definitions of the frame
  loaded again before it arrived (review B, 4), which failed cases 12, 13 and
  15: the case waits for that refusal first, as case 3 does. Case 14 waited in
  vain for the frame of the cluster opened again (review B, 1, below). The
  large management cluster applied its 3,607 objects in 50.2 s and its steps
  took 19 s; its end did not remove them: a run of kubectl for each of the
  3,200 objects that hold a finalizer took more than 13 minutes, and a check of
  the target that timed out stopped it, the namespace left. The scripts remove
  the finalizers of a namespace in one run of kubectl, which patches every
  object of the list that it reads (`removeNamespaceObjects`), at most 15
  minutes, and the hooks of the session have 25 minutes, the limits of the
  removal and of the deletion of the namespace with a minute more for each of
  the rest, until a run measures the removal; the step keeps `timeout 2100`.
- **A defect of the view, left to the main session.** Step 6 could not click
  the name of the first Cluster of "What is changing": it was not visible. The
  cell Cluster of that part holds the name, a button with `overflow: hidden`,
  and the namespace beside it, a text that does not wrap; the cell of the host
  is a flexible box (host, `renderer/components/table/table-cell.scss:11-18`),
  where the button can shrink to nothing and the text cannot, so in a cell
  narrower than the namespace the name takes no width. Fixed by the main session
  in this pull request, as decided while fixing: in that cell the name keeps its
  width, cut with an ellipsis at the width of the cell, and the namespace after
  it gives way, cut with an ellipsis in turn (`.cluster .nameButton` and
  `.namespaceText` of `overview-page.module.scss`), with a case of
  `src/renderer/styles.test.ts`, seen failing with the name allowed to shrink.
  Only the step in CI shows the name pressed.
- **Case 14 (review B, 1 and 2).** The first file could not serve: the host
  copies the namespace of the context into the proxy kubeconfig of a cluster
  once, at its first connect, and reuses that file while the cluster stays in
  the catalog (host, `main/kubeconfig-manager/kubeconfig-manager.ts:86-91,
  158-197`; `main/cluster/cluster-connection.injectable.ts:396-409, 648-673`),
  and the session connects the cluster of the identity in its hook with no
  namespace. The first part writes a second kubeconfig file in the folder that
  the profile syncs, with a context of its own that names the namespace of
  `healthy` from its first write (`namespacedContext` of the identity), a
  cluster of its own in the catalog, opens it, registers for its frame the
  leave-outs of the refused read of the providers and of the list of the
  namespaces, selects the namespace of `healthy`, and at its end disconnects
  that cluster and removes the file, also when a check failed. The second part
  is driven: the settings of the cluster of the first file in the root window,
  section Namespace, Accessible Namespaces, the namespace of `healthy` added
  and the cluster opened, the same words checked; the list is emptied at its
  end, also when a check failed, since it is written to the profile.
- **The real tier (review B, 3).** Step 4 checks the tree of
  `freelens-capi-md` too, every node expanded: no node carries the mark, each
  stale node read in the tooltip of its cell Condition.
- **The session of the overview (review A).** Step 3 clears the search after
  its loop over the Clusters and waits for the whole list before the cells, the
  parts and the order. Step 4 compares the count of every button with the
  expectations: the healths from the groups of the panel of the Clusters, a
  stale Healthy among the Healthy and a Cluster with no health under no button,
  the stale ones, and those that are changing from the rows of "What is
  changing". Step 5 compares the rows of the door of the Machines with the
  Clusters whose groups of "Why" in the expectations hold Machines, and those
  of the first group of "Why" with the Clusters of the states that hold its
  kind, group and rest; by the keyboard it goes on from the doors of the
  panels through every part in the order of P14 to the list of the host, and
  records the order; the namespace filter of the header, a select of the host,
  is not entered. Step 7 waits for the choice of the namespace of `healthy`,
  the button Every Cluster counting its Cluster alone, and checks the kinds
  and the contracts of each provider from its definitions, read with three
  labels each and not with their schemas, and the tooltips of the N/A of
  Version and Namespace.
- **The part of the providers with no row (review A, 4).** The page says, in
  the place of the table of the part, "No provider was found: no definition
  carries the label cluster.x-k8s.io/provider, and no Provider of clusterctl,
  provider of the Cluster API Operator or Deployment with that label was read."
  (P15; kit, `docs/design.md`, "States that are not the happy one", Empty): the
  sources of its rows, none of which names a provider. A unit case of the page
  holds it, step 11 checks it, and DESIGN.md records it, a change of the view
  of the third pull request.
- **The catalog of the walk (SPEC-0007, P17).** The page of the overview has
  three entries on the cluster of the definitions, recorded in SPEC-0007.
- **The minors of the reviews.** The real tier reads each side of step 1 again
  until they agree, five minutes at most, and step 3 checks that
  `freelens-capi-mp` is listed as Degraded; step 2 still compares the total of
  the Machines and the group Healthy alone, since the groups of P4, Degraded and
  in progress among them, are not the statuses of the column STATUS of
  `clusterctl describe cluster`, and step 1 the number of the Clusters that each
  provider serves, the two of the project, by its cell. Case 10 checks the
  reason of the N/A of the version and of the namespace of the inventory; its
  kinds and contracts stay checked as counted and not N/A, case 11 the part of
  the providers alone, and case 14 the word Not known, which the unit cases of
  the part of the providers hold with their reasons. The screenshots of the
  restricted session beyond "Manual verification", `overview-not-counted` (case
  2), `overview-inventory-refused` (case 10), `overview-definitions-refused`
  (case 11) and `overview-one-namespace` (case 14), are kept, the states of the
  overview that the check of the themes would otherwise not see. Step 2 of the
  large management cluster measures the page of the Clusters first and the
  overview second, on the stores that the page of the Clusters loaded, which the
  overview reads warm; the log says it. The undo of the large set is registered
  before its apply, and step 3 records the versions of its write and of its
  undo. The unit cases hold the references inside the spec and the status of the
  copies, the order of the counts of the cell Where, and the lines that
  `clusterctl` v1.14.4 prints, a row colored by a terminal and a line of fewer
  than four cells.

The second fix round of the fourth pull request, decided while fixing, after a
narrow review of what the pull request writes:

- **Case 14, its first part.** The frame of the cluster of the second file
  lists the namespaces as it mounts, a new cluster having no accessible
  namespaces (host, `renderer/frames/cluster-frame/cluster-frame.tsx:34`;
  `renderer/components/namespaces/store.ts:106-113`), which the identity may
  not do, and that refusal could arrive before the leave-outs for the frame
  were registered. The case works out the host of the frame before it opens
  it, the id of the cluster in the catalog, found by its name as
  `openCluster` finds it, under the host of the root frame (`clusterFrameHost`
  of `extension-helpers.ts`), registers its leave-outs first, the list of the
  namespaces among them, and checks the host of the frame once it has opened.
  The list of the namespaces from the frame of the first cluster is left out
  from the grant that refuses it until that cluster is disconnected.
- **The part of the providers with no row.** "No provider was found" was said
  whatever was read: with the definitions not listed, which leaves the rows no
  definition, and every source refused, the part said that no definition
  carries the label, which is not known (P15, "A refusal is never an empty
  part"). The sentence that nothing was found stands only where the
  definitions were read and every read of a source ended without a refusal;
  otherwise the part says "Whether this cluster holds a provider is not known:",
  what could not be read (the definitions that could not be listed, the
  sources held back, the sources read in some namespaces alone after a refusal
  over the whole cluster), and "Nothing that was read names a provider."
  (`providersNoneWords` of `provider-rows.ts`). In the states before the
  list, where the read of the providers does not start, the sentence names the
  definitions alone, which step 11 checks. Unit cases of the page hold the
  three, each seen failing on the page as it was.
- **Step 3 and the tooltip of the cell Where (CI of 77cdd2a).** The page
  writes each line as P6 asks, the object, the whole words of its group of P4
  and what its health rests on, joined by commas, and the words of a group can
  hold a comma ("Unhealthy, in progress"); the reader of the step cut the group
  at its first comma. It reads the group as one of the words of the groups of
  the expectations, the longest first.
- **Left from the CI of 77cdd2a and the run of the overview session alone
  (46972900460, 46975821674), each with what the next run logs.** Step 2: at
  1024 px the page scrolls across while no part scrolls inside; the sum of the
  smallest widths of the columns of the list, 48em with the padding of the
  cells of the host, is the likely cause, not measured: the step logs the
  outermost elements past the edge of the page, with their widths. Step 8: the
  panel of the Machines counted the Machine written Unhealthy, and the list
  never drew the Cluster of `healthy`: the step logs the rows that it read and
  the counts of the buttons of the filter, which tell a filter that does not
  count the Cluster from a list that does not draw it. The walk on the
  overview waited in vain for the parts of its first entry, whose test ids the
  page draws in the state of its list: the walk names the parts that it did
  not find. Step 1 of the run of the session alone saw rows of the list drawn
  while the counts of the filter still waited (P12; H8), where the CI at the
  same head did not, a race left to the main session: once the first pass has
  ended, the list shows the Clusters that the value keeps and leaves out one
  whose result waits for an input (`filteredClusters`), while a count of the
  filter waits as long as one Cluster waits (`countOf`), so rows and the
  spinner of the counts stand together whenever a Cluster still waits after
  the first pass; whether P12 asks the list to wait for every count, as the
  step checks, or allows that, as the page does, is not decided here.
- **The accessible namespaces of the cluster of the identity.** The profile
  keeps them, under an id that the next run gets again, so a run killed in the
  second part of case 14 could leave the namespace of `healthy` there, and the
  host would read that namespace alone in every case of a later run. The
  restricted session empties them in its settings before it opens the cluster,
  and fails there, saying why, when it cannot; it empties them again at its
  end; and it finds the settings by the cluster of that name whose kubeconfig
  is the file of the identity, never by the name alone.
- **The limit of the removal of the finalizers.** A unit case of the scripts
  holds the limit of the one run of kubectl that patches them, 15 minutes,
  which no case held before: its fake kubectl records the limit of each run.

The third fix round of the fourth pull request, decided while fixing, after the
CI of 43e3283 (46980356331) and the run of its screenshots and planted write
(46980386321):

- **The counts of the filter and the list end their wait together (P7, P12).**
  Decided under the delegation for M1, as a defect of the view against P12:
  the list waited for the end of the first pass and then left out a Cluster
  whose result waited for an input, while a count waited as long as one
  Cluster waited, so rows stood beside the spinner of a count, the race that
  step 1 met in the run of the screenshots. Every count that rests on a result
  of the model now waits for the same event, the end of the first pass, and
  then counts the rows that the list shows for its value, a Cluster that waits
  for an input left out of both until it comes, so that a count opens the list
  that it counts; `all` and `provider:` rest on no result and are numbers at
  once, as before. P7 said that a count shows the spinner while one of the
  Clusters that it counts waits; that holds now until the first pass alone.
  Unit cases of the filter and of the page, each seen failing on the code
  before (`countOf` of `overview-filter.ts`); step 1 keeps its check. Step 4,
  which read the counts once as the spinner left them, as the final ones,
  reads them now until they are those that the expectations give, since a
  count is a number from the end of the first pass, a Cluster that still
  waits for an input left out of it as of the list.
- **Step 2, the page across in a window 1024 px wide.** Measured on the page
  with every state: the page gives the list 673 px there, and the head of the
  host, which no element clips, needed 735 px, its 8 px before the first cell,
  its cell of the menu, 55 px, and the columns at their smallest, 672 px, the
  minimums of the page of the Clusters; so the page scrolled 48 px across. The
  buttons of the column Through that the step logged reach past the page but
  are clipped by their cells, and draw no width. The columns of state keep
  their room, and those of the domain shrink further: the name to 5em, the
  namespace to 4em, Where to 5.5em and the age to 3.5em, 658 px in all with
  the head of the host. A unit case of the stylesheet adds them up against the
  673 px, seen failing with the minimums before (735 px). Also measured: at
  1280 px the table of "Why", beside "What is changing", had 429 px and its
  columns 434 at their smallest, so it scrolled 5 px inside itself, which
  step 2 does not read, since it reads the part and not its table. It fits
  now, in every window, decided under the delegation for M1: the grid of the
  parts gives a part 440 px at the least, and the part takes 1em of padding on
  each side of its table, 14 px each, so the narrowest table has 412 px; the
  kind and what the group rests on, which no other table draws, shrink to 5em
  each, so that its columns need 406 px at their smallest, and Health keeps
  its room, 10em; a unit case of the stylesheet adds the five minimums up
  against the 412 px, which it reads from the stylesheet, seen failing with
  the minimums before (434 px) and with the kind alone lowered (420 px).
- **"Clusters (23)" in the run of the screenshots, not step 8.** Step 8
  passed in every job of 46980386321, in the CI of 43e3283 and in a run of
  the session on 43e3283 before CI. "Clusters (23)" was step 2 of the job of the
  theme high-contrast light, whose step 1 had failed on the race above before
  it added the namespace of `without-topology`, a Cluster that needs no look:
  the filter held 23 Clusters for every later step, step 2 counting 23, step
  4 "Every Cluster" 23 and "Healthy" 7, and step 5 missing that Cluster among
  the rows of a door. Neither step 8 nor the view: step 1, whose failed check
  skipped the choice of the filter that the next steps count. Step 1 now
  checks the race once it has made that choice, and makes it at its end when
  an earlier check failed, so that no failure of step 1 changes what the next
  steps read. The failure of step 8 at 77cdd2a, the list without the Cluster of
  `healthy`, has not come back since; the step logs its rows and the counts of
  the filter when it fails.
- **The walk on the overview (SPEC-0007, P17).** The entry `every-state` did
  not open because the host gave the list of the overview back the search of
  the entry of the page of the Clusters that matches nothing, which it keeps
  for the frame by the namespaces of the filter and the placeholder of the
  input, and the list opened filtered to no row; and its part for the list,
  the name of a row, is drawn by every row. The walk and the part were wrong,
  not the view: SPEC-0007 records both changes.
- **The words of the part of the providers, whatever the order in which its
  reads end (P15).** Decided under the delegation for M1, after the first
  attempt of a run of `main` (47094463976), where case 12 of the restricted
  session read the refusal of the Deployments before the read of the
  `Provider` objects of `clusterctl` had ended, and so not its refusal; the
  second attempt read both. The part drew the notice of each read as it ended,
  and the spinner in the place of its rows until the sources alone had ended,
  since the views that wait for `controllers` never wait for the inventory
  (P20). It now waits for the sources and for the inventory, while the
  overview holds it, before it says anything (`providersPartEnded` of
  `provider-rows.ts`), the spinner in the place of its notices and of its
  rows, and then says every refusal in the order of `providersNotices`, the
  inventory first and the sources after it. Two unit cases of the page end
  the two reads in both orders, each seen failing on the code of `main`; the
  other views still wait for the sources alone.
- **The other failures of the run of the screenshots (46980386321).** Steps
  4 and 5 of the job of high-contrast light follow from its step 1, as above:
  "Every Cluster" 23 and "Healthy" 7 in step 4, and the Cluster of
  `without-topology` missing from the rows of a door in step 5. Step 2 failed
  in the four other jobs on the page across at 1024 px, as above. The job of
  the planted write failed its check of the plant because step 2 failed beside
  step 10, which failed as planted, on the PATCH of the Cluster of `healthy`.

What the third fix round leaves. What only CI shows: the race of step 1 on a
runner, which no run of the session before CI met, before the change of the
counts or after it; the walk at the end of the whole step of the tests, and
case 12 of the restricted session with its reads ending in either order; the
screenshots of the check of the themes. What only a run in Freelens shows: the
table of "Why", which no step reads and which fits by the sum of its minimums
alone, as above. The session of the planted runs of the walk needs no
clear of the search: it loads the frame again after each plant, which empties
what the host keeps of the searches of the frame.

The fourth fix round of the fourth pull request, decided while fixing, after the
run of the screenshots and the planted write of a3a8111 (47110335454), whose
step 11 failed in two jobs of five, "expected 0 to be greater than 0":

- **Step 11 counted the requests of the frame from too late a moment.** Before
  it checks that the frame of the cluster with no Cluster API asked nothing of
  Cluster API, of the operator or of the Deployments of the providers, the step
  wants to have recorded that frame, and it wanted one request of the frame at
  least from the moment at which the sidebar of the frame showed. Neither page
  of the extension sends a request there: both say that Cluster API is not
  installed from the store of definitions of the host and from the APIs that it
  registers. The requests of the frame are the reads that the host makes as the
  frame starts, the discovery, the namespaces, the nodes, the Pods and the
  events of `default`, its metrics, and the list of the definitions with its
  watch, and in the runs on the worker the last of them came between 110 ms
  before that moment and 102 ms after it. Four runs printed them, the session
  and three runs of step 11 alone: the list of the definitions came 3, 85 and
  199 ms before the moment and 25 ms after it; three runs counted 3, 12 and 3
  requests, those of two of them from 1 to 4 ms after the moment, and the
  fourth none, every request of the frame before the moment, which is the
  failure of CI. In each run the requests of the frame carried the host of its
  address, so the host had not loaded the frame again, and the recorder held
  them, the list of the definitions among them: the moment was wrong, not the
  host or the recorder. In CI the two jobs that failed were those in which the
  overview said soonest that Cluster API is not installed, 150 and 56 ms from
  its opening to the next line of their logs, against 360 to 500 ms in the
  three that passed, which fits a frame that had listed the definitions before
  the moment. The step now counts from the moment at which it opens the
  cluster, by the host that the id of the cluster in the catalog gives the
  frame, read before the frame opens and checked against it once it has
  opened, and it wants there the reads of the definitions, the list from which
  both pages say that Cluster API is not installed and its watch, in the place
  of any request. No unit case holds it: the defect was the moment at which the
  step read its clock against the start of the frame, which the order of the
  calls of the step and the speed of the frame decide, and a function that took
  the requests and the moment would be given the moment. The step passed in 17
  runs in a row on the worker, in three fresh profiles, the whole session in
  each, the last with the planted write, beside step 10, which failed as
  planted, and step 11 alone 14 times; the nine that printed the requests
  counted both reads of the definitions, the list and its watch, and in two of
  them a count from the moment at which the sidebar showed would have held no
  request and one. With the recorder stopped just before the step opens the
  cluster, as a recorder that does not see the frame, the step failed on that
  check.
- **The table of "Why" taken in.** The three commits of its fix, made on a
  branch of their own from a3a8111, are taken in as they were, and their cases
  of the stylesheet pass here; the point on step 2 of the third round, above,
  records the change.

What the fourth fix round leaves. What only CI shows: step 11 on the runners of
the five jobs of the run of the screenshots, and the screenshots of the check
of the themes with the table of "Why" as it is now.

- Verified on 2026-12-03: the four pull requests of the spec, the read of the
  providers for the controllers of every view (#42), the model of the
  `Provider` of `clusterctl` and the functions of the overview (#44), the page
  (#47) and the sessions in Freelens with the jobs of CI (#50), are merged, and
  every job of CI ran green on `main` after them, at `f4104c3`, the sessions in
  Freelens 2.1.0 included: the session of the overview on the fixtures of every
  state, the cluster without Cluster API, the large management cluster, the
  restricted identity, the session of the controllers and the session of the
  real tier. The check of the themes, in the freelens and the High Contrast
  themes of 2.1.0, dark and light, is recorded with the screenshots of #50, and
  the planted write of the session of the overview failed where it should, in
  the run of the branch of those screenshots. The spec has no other manual
  check.
- Amended on 2026-12-23 (SPEC-0002, "Notes and deviations", which keeps the
  decision of the maintainer apart from what was decided while implementing it),
  for P17 and P19: the session of the large management cluster keeps its step of its
  own, in the full scope of the integration workflow alone, at night and by hand;
  so do the cases of the overview with a restricted identity; the session of the
  overview and that of the controllers run in both scopes; and
  `overview-real.tests.ts` runs in the job of the real project at night and by
  hand, no longer on a pull request that changes one of its paths. The view and
  the sessions of this spec change nothing.
- Decided while implementing the move to Freelens 2.2 on 2026-12-25, under the
  delegation for M2, for H3, P4, P14 and P15:
  - the `StatusCard` keeps in the page, closed, the row of the legend and the
    part of the bar of a status that lost its objects or that it is no longer
    given: marked `data-collapsed`, the row also hidden from screen readers and
    `inert` (freelens:status-card.tsx:97-132, 143-152, 202-231 at `v2.2.0`).
    The view gives it the same groups as before, one with no object left out
    (P4), and what the user sees in the card is the same once a row has closed.
    The session of the overview counts the rows and the parts that are not
    collapsed;
  - a panel whose kind a refresh that failed holds back in every namespace of the
    filter gives the reason of that refresh after "Not counted", as its notice
    does (P4). It gave none, reading only the failures of the last load;
  - the focus that a door moves to a button of the filter (P14) is given by the
    view of those buttons, inside the boundary of its part. That boundary draws
    its children one commit after the page, so the page would look for a button
    that its door adds, such as that of the Clusters with Machines that need a
    look, before it is there;
  - each part of the page keeps its own error boundary and its key, and the
    boundary is the one of the host, so a part that throws shows the error view
    of the host in its place, and no error page of the template
    (freelens:packages/ui-components/error-boundary/src/error-boundary.tsx:88-120
    at `v2.2.0`; SPEC-0001, "Notes and deviations").

Step 8 of the session of the overview, after its three failures in about 40 runs
of the sessions (48426525028, 49058240792 and 51840364863), decided while
implementing under the delegation for M2:

- **The groups of "Why" before the write.** Twice the step counted 29 groups
  after its write against 7 and 4 expected: it had read 6 and 3 groups before
  it. Step 7 ends by choosing the namespaces again, the host then loads every
  store of the list again (SPEC-0004, P19), and until the load of a kind ends
  "Why" leaves out the objects that wait for it and shows the groups of the
  others, with no spinner once the first pass has ended, as the third and the
  fourth fix rounds above decided for the counts, the list and "Why". The view
  is left as it is. The step now reads the groups before its write until they
  are those of the expectations added up over the states, as step 5 compares
  them, and then writes: it waits for the part, never for a time, and it still
  fails when the write adds no group or more than one. The field `pending` of
  the groups (`Reasons` of `overview-reasons.ts`) is never true on the page,
  which gives `reasonsOf` only the objects that need a look, and one that waits
  needs none (`needsLook`): whether "Why" should show the spinner while an
  object waits after a change of the filter is left to the review.
- **The watch that never starts.** Once the step waited 60 s for the Machines
  Unhealthy to go from 14 to 15, the write accepted by the cluster. Not a
  defect of the view, and not one that the session can wait out. The host opens
  one watch for each store and each namespace that it loaded, when the filter
  selects some namespaces and not all (freelens:packages/core/src/common/k8s-api/kube-object.store.ts:571-573);
  every request of a frame shares one HTTP/2 session, on which the browser of
  the host never opens more than 256 streams, whatever its proxy allows; the
  session selects the namespaces of the states one by one, 29 then, 35 since
  the sets of SPEC-0012, 36 since that of SPEC-0010, P12, and 39 since those of
  SPEC-0015, SPEC-0013 and SPEC-0014, and the list gives the layout 10 stores,
  so the frame
  asked for 290 watches. Measured on Freelens 2.1.0 in dev, on the fixtures of
  every state, through the requests that the session records: 45 watches had no
  answer in each of 43 choices of the 29 namespaces, of two stores that change
  from one choice to the next, the Machines among them in 4 of 40, all their
  namespaces in 1; none waited with 20 namespaces or with every namespace of the
  cluster; an object written behind a waiting watch was not in the store of the
  host 10 s later, one behind an open watch after about 1.2 s; and a GET of one
  object sent from the frame while watches waited had no answer in 5 s. On
  Freelens 2.2.0, with 26 namespaces, 15 watches waited in each of 3 choices.
  That the watch of the Machines of `healthy` was among those that waited in the
  run that failed is not measured: the log of that run does not tell. The step
  now logs, when the numbers do not move, the version of its write, the version
  that the store of the host holds for the Machine and that of its API for the
  whole cluster, what the open watches of the Machines cover, and how many
  watches of the frame wait with no answer (`waitingWatches` of
  `integration/__tests__/request-checks.ts`, with a unit case seen failing), so
  that the next such run tells a watch that did not start from a view that did
  not follow its store. A user met the same with about 25 namespaces chosen one
  by one on the overview or on the page of the Clusters, counted from the stores
  of the page and not measured between 20 and 26: some kinds stopped following
  the cluster with no notice, and the frame answered no new request until the
  filter changed. What the extension does about it is the budget of the watches
  of a page, below, under which the step no longer writes behind such a watch;
  what is asked of the host is not decided here.

Decided while implementing the budget of the watches of a page on 2026-12-25,
under the delegation for M2. SPEC-0004, "Notes and deviations", has the reason,
the measure and the rule. For this spec it amends P3, the rows Not followed and
"The read of the providers not followed" of P15, P20 in the words of a read that
is not followed, the entries "Read anew" and "The time of a read that is not
followed" above, and steps 1 and 7 of the session of the overview, whose text
stays:

- **The list.** "The list is the read of the Clusters" holds, and the budget
  with it: the overview hands the layout the stores of the page of the Clusters
  through `PageReads`, ten on the fixtures, so its reads change past 200 watches
  as those of that page do, and it decides nothing itself. Where the host may
  follow a list over the whole cluster, each kind is read so, in one list and
  one watch; elsewhere the kinds are followed in the order of the layout, the
  Clusters first, while the budget lasts, and the notice that names the others,
  read once, stands with the notices of the page. The numbers, the groups of
  "Why" and the rows of "What is changing" that rest on a kind read once are
  those of that read, at the time that the notice gives.
- **The items of a store.** "Never the items that the filter left" holds, with
  one more reason: past the budget the `items` of a store also hold objects of
  namespaces that the filter does not select and may never have selected. No
  part of the overview reads them, since each takes its objects from the
  namespaces that the state of the reads counts as loaded, and that state is
  given those of the filter alone.
- **The read of the providers.** P3 says that the read "subscribes the store
  after that load, so that it follows each namespace that it loaded". Where it
  reads namespace by namespace, in the namespaces of the filter after a refusal
  over the whole cluster or in the accessible namespaces of the cluster, that is
  one watch in each of them for each of its sources, eight at most and nine on
  the overview, on the session that the watches of the page share. So that read
  has a budget of its own, 25 watches, `PROVIDERS_WATCH_BUDGET` of
  `src/common/views/read-state.ts`: within it the read is as P3 says; past it
  its sources are followed in their order, the Deployments, the kinds of the
  operator and the inventory, while the 25 last, and the others are read once
  and not followed. The order is not the one of the refusals over the whole
  cluster, which come as the cluster answers: where some sources do not fit, two
  views opened under one filter would else follow different ones, and the
  Deployments could be read once beside a kind of the operator that is followed.
  So a source that is not answered yet over the whole cluster counts at the
  namespaces of the filter, those that it reads once refused: a kind of the
  operator can be read once for which the answer to a source before it, over the
  whole cluster after all, would have made room, which its notice says. And a
  source read anew alone, below, takes no watch from one that is followed, also
  where it comes first, until the filter changes. Every view says a source read
  once as P20 has it say a read that the host does not follow, without "over the
  whole cluster" after its time, with why, and, where the sources follow the
  filter, with what the user can do, and that a change reaches the marks "when
  the namespace filter changes or a view of this cluster opens again"; the part
  of the providers of the overview then has two notices for such a source, that
  it is not followed and what it covered (P15). A view that takes the read anew reads such a source again: one
  read in the namespaces of the filter is read in those alone, and not "with the
  whole of its loads, the one over the whole cluster first", as "Read anew"
  above says, since the host empties the store when that list is refused, and
  what was read would not stand until the new read ends. The share goes beyond
  the budget of the page, which was what the change set out to do: without it a
  page that keeps its own could still pass the 256 streams of the browser for
  such a user.
- **What the share takes from some users.** It is fixed, whatever the page
  takes, so it bites long before the frame is near the 256 streams: with the
  eight sources of a cluster that has the operator, from 4 namespaces, where 6
  of them are followed, and with the nine of the overview from 3, where 8 are.
  Before this change every one was followed there. So P3 no longer holds whole
  where it says that a user who may read the kinds of the operator, or the
  Deployments, in the namespace of a provider alone "gets the mark with that
  namespace selected, as before, followed": the mark is there as before, and its
  source is followed within the share. The same goes for the second load that
  "reads the namespaces of the filter, with the same selector and the same
  fields, and follows them", in what changes for a user, said here above and in
  the entry of SPEC-0004 on the same read. A share that is only what the page
  leaves free was weighed and left: the read outlives the page, so a page with
  more kinds, or a provider found on the one that is open, would have to take
  back watches that are open, and the marks would go from followed to read once
  with no act of the user. The Deployments, which come first and tell of a
  controller before any object of the operator does (P10), are followed up to 25
  namespaces less one for each source read over the whole cluster.
- **The time of a read that is not followed, and its notice.** Two sentences of
  that entry above read otherwise now. "The earliest of the sources read once
  over the whole cluster" is the earliest of the sources read once, over the
  whole cluster or namespace by namespace. "Where the list is not followed
  either, its notice says both" holds where the list and every source read once
  were read over the whole cluster; where one of them was read namespace by
  namespace the two stand in two notices, each with its own time and its own
  reason.
- **The session.** In step 1, the choice of the filter no longer "sets the
  namespaces that the list loads": the namespaces of every state are past the
  budget, so the list of the Clusters in the namespace that the choice adds,
  which the step waited for, is not sent. The step reads instead that the
  Cluster of that namespace is not under "Every Cluster" before the choice,
  though the stores hold the whole cluster already, that the choice lists the
  Clusters over the whole cluster, and that its Cluster is counted then. And it
  reads the watches of the frame once it has sent nothing for 3 s and no list
  waits for its answer: none waits with no answer, and each kind of the list has
  one open watch, over the whole cluster. Step 7 reads the same after its last
  choice, from one namespace back to those of every state, before step 8 writes.
  The session was not run, on this code or on the code before it, as this entry
  was written. That the check fails on the code before is expected from the
  measure, not seen: 15 watches waited with 26 namespaces on 2.2.0, and 45 on
  2.1.0 with the 29 that the fixtures then had, 39 now. What this session and the restricted one take of
  the requests, the watches that wait, those that are open, the namespaces that
  they cover and whether the frame is quiet, is in
  `integration/__tests__/request-checks.ts`, each with its unit cases, seen
  failing once.

- Amended by SPEC-0017, in its first pull request, as its "Changes to the
  approved specs" says:
  - for "With a restricted identity", the identity may read the events of the
    core group where it may read the kinds of the views, in `default` and in the
    namespaces of the fixtures, or over the whole cluster. So what the notes
    above say of the lists of the events that the details of the host send, in
    "What the first run in CI found" and in "The checks of the views that
    exist", holds no longer for those namespaces: cases 12 and 13 expect none of
    them refused, and case 15 the one of the namespace of the Deployments alone,
    for which it waits before the frame leaves the page;
  - the details of a Cluster that open over the overview gain the section Events
    and the line of the newest Warning, as those over the page of the Clusters
    (SPEC-0017, P1, P4). The parts of the overview read no event and count none.
- Changed by SPEC-0016, P1 and P2, on 2026-12-26, with its first pull request,
  for P10. The notes above on the rows of the providers stay as the record of
  what was built first; where they differ, this one holds:
  - the functions that build a row and its words live in
    `src/common/views/provider-rows.ts`, the name that this spec now gives them,
    since the page of the providers of SPEC-0016 will use them too. For that
    reason the N/A of the column Clusters says "No field of a Cluster that was
    read names a kind of this provider.", and names no view;
  - a row keeps every entry of the inventory and every object of the operator
    that names its label, in the order of their namespaces and then of their
    names, where it kept the first of each. Its type is the first one known that
    an entry records, else the kind of an object of the operator, else the one
    of the label;
  - the column Version reads the object of the operator first, and the entry of
    the inventory after it, since the operator does not update the entry. It
    shows "v1.14.3, wanted v1.14.4" in the place of "v1.14.3" and the activity
    Upgrading, from the two fields and not from the activities of the model; the
    words of Provisioning are the same. The column Namespace follows the same
    order;
  - the tooltip of the column Controller names each object of the operator with
    its namespace, and says that the Deployments and the operator disagree when
    one of those objects does. The rule of the availability is unchanged;
  - `ClusterctlProvider` types the deprecated `watchedNamespace` too, which a row
    now keeps and which the overview does not show.
- Changed by SPEC-0016, P13, on 2026-12-26, with its second pull request. Where
  this spec says that the inventory is read while the overview holds the read
  (P3, P20, and the notes above), the page of the providers holds it too:
  - the page takes `holdProvidersRead({ inventory: true })` as it mounts and
    lets it go as it unmounts, as the overview does. The holders were counted
    already, so the code of the read does not change: the store of the inventory
    starts with the first of the two, stays while one of them holds it, with no
    second list, and stops as the last lets it go;
  - the cell of the controller, the words of a cell and the notice of the
    providers live in `src/renderer/pages/provider-parts.tsx`, which both pages
    import. The overview draws what it drew;
  - a notice of the providers stands over the table of that page too, whose rows
    come from this read; over any other list, and over a tree, there is still
    none (P20);
  - the column Clusters of that page reads 0, with why, for a provider that
    serves no Cluster, while that of the overview keeps its N/A (P10):
    SPEC-0016, "Notes and deviations", says why;
  - the tooltip of a type not known (P10) gives, while the inventory or a kind of
    the operator was not read whole, why, and no more that no object of theirs
    records the type, in the overview too (SPEC-0016, P11).
- Changed by SPEC-0016, P14, with its third pull request, as its "Changes to the
  approved specs" says, for P7, P10 and "Keyboard and focus" (P14). Where P10
  says that a provider is no door, this holds:
  - the title of the part "Providers", its count included, is a button that
    opens the page of the providers;
  - the label of a provider is a button that opens its details on that page, and
    a click on its row does the same. Until now that click did what the count of
    its Clusters does, and nothing where they are not counted;
  - the count of the Clusters of a provider alone keeps the filter of P7, and a
    click on it stops there, as one on the label does;
  - Tab reaches the title before the rows, and in each row the label before the
    count. These buttons say nothing in `data-capi-opens`, as the others of the
    overview.
- Changed by SPEC-0014, P3, with its third pull request, as its "Changes to the
  approved specs" says, for P3. Where P3 says that the dependent stores of the
  overview are those that the page of the Clusters reads, this holds: that page
  reads two kinds more, the ClusterResourceSets and their bindings, for the
  section Add-ons of the details of a Cluster, and the overview does not. The
  details of a Cluster over the overview have the section, whose button opens
  the page of the sets with the filter by the Cluster and has no number when
  they take the reads of the overview; those that read the namespace of the
  Cluster by themselves (SPEC-0004, P19, P31) read the two kinds, and have it
  (SPEC-0014, "Notes and deviations").
- Amended by SPEC-0015, P16, with its sixth pull request, on 2026-12-28, for the
  item 1 of "With the real project": the real project has two providers more,
  `ipam-in-cluster` at the release of its own pin and
  `runtime-extension-test-extension` at that of Cluster API, and the part of the
  providers has a row for each, compared with `clusterctl upgrade plan` as those
  of the others. No Cluster names a provider of their types, so their cell
  Clusters reads N/A, and the session asks of the other four alone that each
  serves `freelens-capi-md` and `freelens-capi-mp`. The definitions of
  `in-cluster` carry no label of a contract, and the test extension has no
  definition, so its cell Kinds reads N/A too.
- **The doors of the cards.** Answered on 2026-12-28, after the approval of M2,
  under the delegation, for P4, which left the card on the Clusters until each
  kind had a list, and which SPEC-0010 and SPEC-0011 left to the review:
  - each card, or the title of its ring, stays the door to the Clusters that
    hold an object of its kind that needs a look, which no list of a kind gives,
    since no page of a kind has that filter;
  - under each of the six panels, as cards and as charts, a button in the form
    of the other text buttons of the page says "Open the list", with the
    accessible name "Open the list of the <kinds>", and opens the page of the
    kind with no parameter, so in the namespaces of the filter of the host,
    which every page shares: the Workload Clusters, the control planes, the
    MachineDeployments, the MachinePools, the Machines and the ClusterClasses;
  - it is there while the kind is counted, also at 0 and when read in part, and
    not while the kind waits for its count, is not served or could not be read,
    when the panel says why;
  - the list can hold more than the panel counts: the panel counts the objects
    of the Clusters read, and the list every object of the kind in the namespaces
    selected, those of no Cluster read and the classes that no Cluster names
    among them;
  - it adds one entry to the history of the frame, and Tab reaches it after the
    door of its panel (P14). It says `page:<id of the page>` in
    `data-capi-opens`, the word of the kinds of a provider (SPEC-0016, P14), the
    only buttons of the overview that say one. The walk of the pass follows the
    references of the details alone, so the session of the overview reads the
    six and presses that of the Machines.
- **An object that several Clusters name counts once** (P4, P8). Corrected on
  2026-12-28: "Why" counted a ClusterClass once for each Cluster that names it,
  and named it as many times in its tooltip, while the panel of the ClusterClasses
  counted it once, and the panel of the control planes counted twice one that two
  Clusters name, which nothing excludes (SPEC-0011, P2), while its list has one
  row for it. Now the number of the objects of a group, its tooltip and the order
  of the groups of a tone take each object once, by its kind, its namespace and
  its name; the Clusters of the group are still every Cluster that names one of
  its objects. The panel counts such a control plane once, as read with the first
  of its Clusters by name, the Cluster that its list gives it.
- **The namespaces that the frame knows, while the read of the providers runs**
  (P3). Corrected on 2026-12-28: the read loaded those known at its start and did
  not follow a change of them. A user who may not list the namespaces, and who set
  the accessible ones as the part of the providers advises, went on reading "Not
  known" until every view of the extension was closed. One case stays: a source
  refused over the whole cluster follows the filter alone, also when accessible
  namespaces are set later.
- **The widths of the columns of the three tables** (P8 to P10). Corrected on
  2026-12-30, seen in the pictures of the demo. The host gives every cell of a
  table one width, with a rule of three classes, `.Table.autoSize .TableCell`
  (freelens:packages/core/src/renderer/components/table/table.scss:10-14 at
  v2.2.0), which outweighs the class of a column alone. The widths of "Why", of
  "What is changing" and of the providers were written so, and only their
  minimums ever counted: each column was as wide as the others, and in a window
  1728 px wide "Unhealthy, in progress" and `KubeadmControlPlane` were cut beside
  two columns of one digit. Now:
  - a rule names the cell of the host too, as those of the details did already,
    and a unit case holds it for every table of the host that a view draws, seen
    failing on the stylesheet before;
  - a column of numbers has the room of its title, "Clusters", in every window,
    those of kinds, of states and of instants that of their longest usual word,
    and what a group rests on, the part of the column Through and the namespace
    of a provider take the rest;
  - in a narrow window the columns of state give their room last, and never under
    10em, and Since gives its own first, since the activity beside it says for how
    long. The columns of "Why" still fit in 412 px at their smallest;
  - a part in the column Through that its cell does not hold ends with an ellipsis
    and has a tooltip that carries it whole, as a name of a list, where the edge
    of the cell cut it.
- **The overview in the window that Freelens opens** (P4, P9). Changed on
  2026-12-30 under the delegation, seen in the app on the fleet of the demo.
  Freelens opens a window of 1440 by 900 pixels, where the page has 1089 px. With
  columns of 200 px at least, five rings filled the first row and the sixth stood
  alone in a second one, and "Why" and "What is changing" began under the fold. At
  1280 px, the page having 929 px, the two stood side by side with 429 px for each
  table, and the kinds that begin with "Machine" and what each group rests on
  were cut to the same few letters. Now:
  - the rings, 120 px wide each, have columns of 166 px at least, so the six share
    one row at 1440 px and the two parts are in view under them; the cards, whose
    legend is one line of words and numbers, keep the 200 px of the host (H3); and
    no window leaves an empty column beside the six, as cards from about 1850 px;
  - the title of a ring keeps to one line, so that the rings stand on one line;
    one that says "read in part" wraps;
  - the two parts stand side by side where each has 520 px at least, as at 1440 px,
    where the health and the activity stay whole and the other columns give their
    room, and one under the other in a narrower window, each with the whole row,
    where every column shows its usual words, down to 1024 px. A part is never
    wider than the page.
- **The page opened at its end** (P14). Corrected on 2026-12-31, seen in the pictures
  of the demo. The search of a list of the host takes the focus as the list mounts
  (freelens:packages/core/src/renderer/components/input/search-input.tsx:28 at
  v2.2.0), and the browser scrolls to what takes the focus. The list of the overview
  is its last part, and it mounts again once the reads name the kinds of a provider
  and at each choice of namespaces. On the fleet of the demo, in Freelens 2.2.0, the
  page was 1174 px down of its 1554 at the first opening and at each return from
  another page, and as far down after each choice of the filter. The list now gives
  its search `autoFocus` only while the search of before has the focus, so that who
  is typing goes on. The tree and the page of the providers gave it none already
  (SPEC-0005, P15; SPEC-0016).

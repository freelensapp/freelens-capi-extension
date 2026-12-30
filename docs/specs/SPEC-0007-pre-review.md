# SPEC-0007: The pass before a milestone review

- **Status:** Verified
- **Milestone:** `M1` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`
- **Freelens:** 2.1.0, tag `v2.1.0`
- **Dependencies:** [SPEC-0002](SPEC-0002-test-environment.md),
  [SPEC-0004](SPEC-0004-clusters.md) and
  [SPEC-0005](SPEC-0005-cluster-tree.md), verified on `main`: the pass runs on
  the two tiers of the first, with the sessions and on the views of the other
  two; [SPEC-0028](SPEC-0028-other-control-plane.md), verified, its three
  pull requests on `main` (the third at `97458e4`, P8), whose nine states
  are among those that the pass opens (P7). SPEC-0006, the overview of a
  management cluster, approved on `main` at `ed3ba24` and not implemented
  yet, is no dependency: its page enters the pass as P17 says
- **Approval:** Approved on 2026-12-01 under the maintainer's delegation for
  the work inside M1, after three rounds of independent review and a probe of
  its facts in Freelens 2.1.0 ("Facts probed in Freelens", F1 to F6, F8 to
  F13 and F15 to F17); the pass in Freelens dev built from the tag `v2.1.0`,
  the decisions under the delegation in a section of its report, and the
  report kept as an artifact of CI for 30 days and brought to the review of
  M1 on a private page, as the maintainer decided on 2026-12-01 ("Notes and
  deviations"); it is reviewed with the rest of M1 at its review
- **Review of M1:** the maintainer approved M1 on 2026-12-08, by their word and
  with no session in the application, and with it this spec as it was approved
  under the delegation ([ROADMAP.md](../development/ROADMAP.md), M1)

## Goal

The maintainer sits down to the review of a milestone with a report in hand: a
script has opened every view of the milestone in Freelens, in a dark and then
in a light theme, on the demo cluster and, for the states that the demo does
not hold, on the cluster of the definitions; it has checked what a machine can
check, photographed what it opened, and listed what is left to judgment. One
command does it, `pnpm pre-review`, and TRY-IT.md walks the same path by hand.
On the clusters, the walk only reads ("Safety").

## Upstream reference

The sources were read at the tag and commit of each. They are a reference for
what the pass must do and for the domain: no code, text or style is copied
from them.

| Source                               | At                        | Read for                                                                                                                                                                                                                              |
| ------------------------------------ | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `freelensapp/freelens-extension-kit` | `v0.1.7`                  | What the pass does, where it runs, what its report holds and what the review asks next: `docs/review.md`, `docs/testing.md`, `docs/process.md`, `docs/design.md`, `docs/safety.md`, `docs/specs.md`, `templates/pre-review-report.md` |
| `freelensapp/freelens`               | `v2.1.0`, `c4700f9`       | The themes of the host, the preferences that choose one, and what an extension reads of the active theme                                                                                                                              |
| `kubernetes-sigs/cluster-api`        | `v1.14.4`, `4356c154f4a7` | `clusterctl describe cluster`, which the sessions of the real tier compare the views with (SPEC-0004, "With the real project"; SPEC-0005, "With the real project")                                                                    |
| This repository                      | `main` at `ab0a489`       | The test environment, the sessions in Freelens, the workflows and the documents that the pass reuses                                                                                                                                  |

As in the earlier specs, a path with the prefix `freelens:` is in Freelens at
`v2.1.0`, and `kit` is the Freelens extension kit at `v0.1.7`, the version that
this repository followed when this spec read it (AGENTS.md:119-120), though
AGENTS.md follows `v0.1.9` since. A path with no prefix is a file of this
repository, with the lines that it has on `main` at `ab0a489`, but for one file:
the session of the two extensions of SPEC-0028, P18,
`integration/__tests__/clusters-kamaji.tests.ts`, which came to `main` after
`ab0a489`, with the third pull request of SPEC-0028, is read at `97458e4`. A
path with the prefix `vitest:` is in the package of Vitest 5.1.1 that the
lockfile of this repository installs (package.json:103; pnpm-lock.yaml:1771),
under `node_modules/vitest/`. This spec cites no path of Cluster API. A section
of a spec or of a document is cited by its title.

What the kit asks, in its words, and where:

- The pass is a script, in a real Freelens, before every milestone review. It
  runs with `pnpm pre-review`, on the demo cluster of `pnpm demo:up`. In a
  dark theme and then in a light one, it opens every page and the details of
  every object of the demo cluster, with a screenshot of each; asserts on the
  page the rules of the design that can be checked there; opens every write
  dialog and closes it without confirming; and compares what the views say
  with what the cluster says. It takes the list of the views from the
  registrations of the extension. It ends with a report, from the template,
  which is in the maintainer's hands before the review (kit,
  `docs/review.md`, "The pre-review pass").
- In CI the pass is one more suite of the views, taken by the same rule; it is
  run in full, with its report and its screenshots, before the review of a
  milestone (kit, `docs/testing.md`, "What runs when").
- The report is written by the pass and by nobody by hand; a check is a
  sentence that names the view and the rule; a failed check keeps what was
  expected and what was found; "For human judgment" is written with the
  checks, not after a run; the report and the screenshots hold synthetic data
  only (kit, `templates/pre-review-report.md`, "Rules").
- `docs/development/TRY-IT.md` is the walkthrough and the path of the review,
  in six parts, the fifth of which is the pass that precedes a review (kit,
  `docs/review.md`, "The demo cluster and its walkthrough").
- At the review the maintainer walks every view that the milestone introduced,
  in a dark and in a light theme, with the report in hand, and the session
  covers judgment, the "for human judgment" list and what cannot be automated
  (kit, `docs/process.md`, "Milestone review").

## Scope

Included:

- The command `pnpm pre-review`, which the kit names (kit, `docs/testing.md`,
  "Commands") and SPEC-0002 left to this spec (SPEC-0002, "Scope"): its
  arguments, what it needs, where it runs and how long it may take (P1 to P4).
- The walk: two sessions of the integration tests that open every view of M1
  in every state that reading alone reaches, on the demo cluster and on the
  cluster of the definitions (P5 to P8), with the checks that a script can
  make (P9 to P11).
- The screenshots: the themes, the sizes of the window, the names of the
  files, where they are kept and for how long (P3, P12, P13).
- The report, from the template of the kit (P14).
- The walkthrough of the demo in TRY-IT.md for M1, and how the pass proves
  that its steps still hold (P15).
- How a failure of a view is told apart from a failure of the environment
  (P16).
- The pass in CI: as a suite of the views on every pull request, and in full
  when it is dispatched (P4; as amended on 2026-12-23, as a suite at night and by
  hand, "Notes and deviations").
- How the later milestones extend the pass (P17).
- Safety, and the tests of the pass itself.
- The documents that the pass changes, in the pull request that changes what
  they say (kit, `docs/process.md`, "The loop"): TESTING.md, TRY-IT.md,
  AGENTS.md, the row of the roadmap, and the sentences of SPEC-0004, SPEC-0005
  and SPEC-0028 that hand their check of the themes to this pass ("Changes to
  the approved specs").

Excluded:

- The review itself, which the maintainer holds in a real Freelens, and its
  outcome, which is recorded in the specs involved (kit, `docs/process.md`,
  "Milestone review").
- Any view. This spec adds no page, no panel and no menu item, and changes
  what no view shows. A defect that the pass finds is fixed through the loop,
  with a test that fails without the fix (kit, `docs/testing.md`,
  "Non-regression policy").
- The states that reading alone does not reach, and what proves each instead
  (P7).
- The screenshots and the video of the README, which are those of the release:
  SPEC-0027 (ROADMAP.md:96).
- The write dialogs. M1 registers no menu item and no action
  (src/renderer/index.tsx:96-98), so the third step of the kit has nothing to
  open; the first write spec, SPEC-0018, adds it (P17).

Left to the pass of M2 and of the later milestones, which extend this spec
and do not rewrite it (P17):

- M2: the views of every kind, SPEC-0008 to SPEC-0017. Each adds its entries
  to the catalog of the walk in the pull request of its sessions, and a test
  fails until it has.
- M3: every write dialog, opened and closed without confirming, with the
  proof that nothing was written, which SPEC-0018 sets for all of them.
- M4: the pass before `1.0.0`, with the extension installed from its
  official package, where the exit of M4 tries it (ROADMAP.md:98-99):
  SPEC-0027 says how. The packaged release of Freelens is tried there, at
  the release, as for every extension, and the pass before the review of M1
  runs in Freelens dev built from the tag `v2.1.0`, as the maintainer
  decided on 2026-12-01 ("Notes and deviations").

## The host and the repository, as read

What the pass needs of the host and of the harness, each with the line that
shows it: H1 to H10 are facts of Freelens at `v2.1.0`, read in its source,
and R1 to R16 facts of this repository. What no spec settled and no line
shows is under "Facts probed in Freelens", F1 to F17: each says what was
tried and what it showed, and the rule that stands on it (kit,
`docs/specs.md`, "Evidence").

The files of Freelens whose paths do not fit in a line are cited by their
name:

| File                                                         | Path                                                                                                               |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `freelens:vars.ts`                                           | `packages/core/src/common/vars.ts`                                                                                 |
| `freelens:preference-descriptors.injectable.ts`              | `packages/core/src/features/user-preferences/common/preference-descriptors.injectable.ts`                          |
| `freelens:preferences-helpers.ts`                            | `packages/core/src/features/user-preferences/common/preferences-helpers.ts`                                        |
| `freelens:high-contrast.theme.yaml`                          | `packages/core/src/features/theme/files/common/high-contrast.theme.yaml`                                           |
| `freelens:freelens.theme.yaml`                               | `packages/core/src/features/theme/files/common/freelens.theme.yaml`                                                |
| `freelens:zoom/register-injectables.ts`                      | `packages/core/src/features/application-menu/main/menu-items/view/zoom/register-injectables.ts`                    |
| `freelens:lens-renderer-extension.ts`                        | `packages/core/src/extensions/lens-renderer-extension.ts`                                                          |
| `freelens:page-registration.ts`                              | `packages/core/src/renderer/routes/page-registration.ts`                                                           |
| `freelens:cluster-page-menu.ts`                              | `packages/core/src/renderer/components/layout/cluster-page-menu.ts`                                                |
| `freelens:kube-object-detail-registration.ts`                | `packages/core/src/renderer/components/kube-object-details/kube-object-detail-registration.ts`                     |
| `freelens:kube-object-menu-registration.ts`                  | `packages/core/src/renderer/components/kube-object-menu/kube-object-menu-registration.ts`                          |
| `freelens:content.tsx`                                       | `packages/core/src/renderer/components/item-object-list/content.tsx`                                               |
| `freelens:column-resize-storage.injectable.ts`               | `packages/core/src/renderer/components/item-object-list/column-resize-storage/storage.injectable.ts`               |
| `freelens:table-cell.tsx`                                    | `packages/core/src/renderer/components/table/table-cell.tsx`                                                       |
| `freelens:directory-for-user-data.injectable.ts`             | `packages/core/src/common/app-paths/directory-for-user-data/directory-for-user-data.injectable.ts`                 |
| `freelens:home-directory-path.injectable.ts`                 | `packages/core/src/common/os/home-directory-path.injectable.ts`                                                    |
| `freelens:drawer-item.scss`                                  | `packages/core/src/renderer/components/drawer/drawer-item.scss`                                                    |
| `freelens:table.scss`                                        | `packages/core/src/renderer/components/table/table.scss`                                                           |
| `freelens:badge.module.scss`                                 | `packages/core/src/renderer/components/badge/badge.module.scss`                                                    |
| `freelens:for-extension.ts`                                  | `packages/core/src/renderer/routes/for-extension.ts`                                                               |
| `freelens:extension-sidebar-item-registrator.injectable.tsx` | `packages/core/src/renderer/components/layout/extension-sidebar-item-registrator.injectable.tsx`                   |
| `freelens:add-metrics-route.injectable.ts`                   | `packages/core/src/main/routes/metrics/add-metrics-route.injectable.ts`                                            |
| `freelens:theme-variant.tsx`                                 | `packages/core/src/features/preferences/renderer/preference-items/personalization/theme-variant/theme-variant.tsx` |
| `freelens:get-electron-theme.injectable.ts`                  | `packages/core/src/main/electron-app/features/get-electron-theme.injectable.ts`                                    |
| `freelens:app-paths-channel.ts`                              | `packages/core/src/common/app-paths/app-paths-channel.ts`                                                          |
| `freelens:setup-app-paths.injectable.ts`                     | `packages/core/src/main/app-paths/setup-app-paths.injectable.ts`                                                   |
| `freelens:initialize-state.injectable.ts`                    | `packages/core/src/renderer/utils/create-storage/initialize-state.injectable.ts`                                   |
| `freelens:app.scss`                                          | `packages/core/src/renderer/components/app.scss`                                                                   |
| `freelens:select.scss`                                       | `packages/core/src/renderer/components/select/select.scss`                                                         |
| `freelens:input.scss`                                        | `packages/core/src/renderer/components/input/input.scss`                                                           |
| `freelens:icon.scss`                                         | `packages/ui-components/icon/src/icon.scss`                                                                        |
| `freelens:maybe-link.tsx`                                    | `packages/core/src/renderer/components/maybe-link/maybe-link.tsx`                                                  |
| `freelens:link.tsx`                                          | `packages/routing/src/link.tsx`                                                                                    |
| `freelens:header.tsx`                                        | `packages/core/src/renderer/components/item-object-list/header.tsx`                                                |

- **H1.** Freelens 2.1.0 has eight built-in themes, each with a dark and a
  light variant: `freelens`, `ayu`, `ayu-mirage`, `dracula`, `graphite`,
  `catppuccin`, `solarized` and `high-contrast`. `freelens` is the default,
  and the theme that every other takes the tokens it leaves out from; the
  other built-in themes set every token (freelens:docs/themes.md:126-143).
- **H2.** The user picks a theme in Preferences, Personalization, and can
  import more: an imported theme is a file in the `themes` directory of the
  user data directory, picked up also while Freelens runs
  (freelens:docs/themes.md:3-5, 269-275).
- **H3.** The preference `theme` holds the `metadata.name` of the theme,
  `freelens` when it is not set, and `themeVariant` one of `system`, `dark`
  and `light`, `system` when it is not set (freelens:vars.ts:8-9;
  freelens:preference-descriptors.injectable.ts:102-109;
  freelens:preferences-helpers.ts:169).
- **H4.** `Renderer.Theme.activeTheme` describes the active theme in the
  variant in use: `name` is its `metadata.name`, the same in both variants,
  `type` tells dark from light, and `isDefault` is set for the default theme
  alone (freelens:docs/themes.md:282-285).
- **H5.** The theme `high-contrast` states a contrast of its own: "text at
  the WCAG AAA contrast and borders at 3:1"
  (freelens:high-contrast.theme.yaml:30).
- **H6.** A renderer extension of 2.1.0 has nineteen fields of
  registrations, from `globalPages` to `kubeObjectHandlers` and
  `customResources` (freelens:lens-renderer-extension.ts:60-77, 85). A page
  is told by its `id` (freelens:page-registration.ts:13-18), and an entry of
  the sidebar by its own `id` and that of its parent
  (freelens:cluster-page-menu.ts:15-17). An id names a registration within
  its field alone: a page and an entry of the sidebar can share one, as
  `clusters` is both here (R7). Both ids are optional
  (freelens:page-registration.ts:18; freelens:cluster-page-menu.ts:16). A
  page with no `id` takes the address of the extension itself, and is the
  page that an entry of the sidebar with no target opens
  (freelens:page-registration.ts:15-16; freelens:for-extension.ts:11-19);
  an entry of the sidebar with no `id` takes the id of the extension itself
  (freelens:extension-sidebar-item-registrator.injectable.tsx:46-48). Two
  registrations of one field with no id would share that address or that
  id. A panel in the details and a menu item have no id: each is its
  `kind`, its `apiVersions` and its components
  (freelens:kube-object-detail-registration.ts:26-32;
  freelens:kube-object-menu-registration.ts:30-35).
- **H7.** In a list of the host whose table has an id, a drag of the edge of
  a column changes the width of every other column too, and its end saves
  the width of every column of the table in the storage `column-resizes`,
  by the id of the table and of the column; the list loads them again when
  it mounts (freelens:content.tsx:124, 136-148, 234-262;
  freelens:column-resize-storage.injectable.ts:10-22). The reset is a
  double click on the edge, and it drops the width of that one column, from
  the list and from the storage (freelens:table-cell.tsx:120-123;
  freelens:content.tsx:150-161). The storage of a frame of a cluster is a
  file of the profile, named by the id of the cluster
  (freelens:initialize-state.injectable.ts:28-36; F8).
- **H8.** Freelens takes `FREELENS_INTEGRATION_TESTING_DIR` as the folder of
  its user data and of its home only when the value starts with the
  temporary directory as `os.tmpdir()` gives it; otherwise it starts on its
  real profile, with no word
  (freelens:directory-for-user-data.injectable.ts:16-22;
  freelens:home-directory-path.injectable.ts:16-22).
- **H9.** The word of a mark has no color of its own: the stylesheet of the
  marks sets a border and a background
  (src/renderer/components/marks.module.scss:32-39), and the badge of the
  host sets no color of the text (freelens:badge.module.scss:24, 35). It
  inherits the color of where it stands: in the value of a row of the
  details `--drawerItemValueColor` (freelens:drawer-item.scss:31), in a
  selected row of a table
  `--tableSelectedRowColor` (freelens:table.scss:39). In `freelens` dark
  those are `#a0a0a0` and `#ffffff`, where `textColorPrimary` is `#8e9297`;
  in `freelens` light they are `#555555` and `#222222`, and
  `textColorPrimary` `#555555` (freelens:freelens.theme.yaml:21, 51, 96, 196,
  226, 271). The views select no row, so the second is never met (F9).
- **H10.** The host serves the API of a cluster to the frame of that
  cluster under `/api-kube/`, and its own routes under `/api/`
  (freelens:vars.ts:15-16). One of them is `POST /api/metrics`, which the
  main process answers with the metrics that it asks the Prometheus of the
  cluster for, by the queries in the body of the request
  (freelens:add-metrics-route.injectable.ts:84-100, 161-162).
- **R1.** A session attaches to Freelens dev, the application started with
  `pnpm dev` from a checkout of Freelens, over the Chrome DevTools Protocol,
  at `http://127.0.0.1:9223` unless `FREELENS_CDP_URL` names another address,
  and drives its renderer with Playwright
  (`integration/__tests__/extension-helpers.ts`:6-10, 30-32). No session starts
  or stops the application.
- **R2.** In CI the workflow owns the application. It checks Freelens out at
  the tag of its matrix, `v2.1.0` alone, into `freelens/`, which `.gitignore`
  leaves out (.gitignore:20); builds what `pnpm dev` needs; seeds a fresh
  profile in `FREELENS_INTEGRATION_TESTING_DIR`, which the application takes
  only under the temporary directory of the system (H8), with the kubeconfigs
  that it syncs; and starts `pnpm dev` under `xvfb-run`, waiting 900 seconds
  at most for the endpoint (.github/workflows/integration-tests.yaml:27,
  152-157, 276-320). The job of the real project does the same with the
  kubeconfig of the cluster of the real project alone
  (.github/workflows/test-environment.yaml:416-446).
- **R3.** Two sessions take screenshots today, and only when
  `TEST_SCREENSHOTS_DIR` names a folder, each of the root window. The session
  of the tree writes `tree-<name>.png`: the trees of `rolling-out`,
  `deleting` and `no-status` with every node expanded, `deleting` as it
  opens, four states that are not the happy one, and the details of a Machine
  of `rolling-out` (`integration/__tests__/cluster-tree.tests.ts`:177, 272-280,
  512, 707, 1004, 1013, 1022, 1036, 1578). The restricted session writes
  `restricted-tree-restricted.png` and `restricted-tree-partial.png`
  (`integration/__tests__/clusters-restricted.tests.ts`:207-208, 361-370, 850,
  886). No session photographs the page of the Clusters, its details or the
  panel in the details of the host.
- **R4.** With `TEST_THEME` and `TEST_THEME_VARIANT` set, the session of the
  tree checks, in the root frame and in the frame of the cluster, that
  `Renderer.Theme.activeTheme` gives that name and that type, and that the
  body carries the class `theme-light` for a light type alone
  (`integration/__tests__/cluster-tree.tests.ts`:457-485). The theme itself is
  set in the profile before the application starts, by the preferences
  `theme` and `themeVariant` of H3 (SPEC-0005, "Notes and deviations").
- **R5.** No job of `main` takes a screenshot. The integration workflow has
  one job of tests for each release of its matrix, sets none of the three
  variables of R3 and R4, and uploads nothing
  (.github/workflows/integration-tests.yaml:22-27, 353-360). The screenshots
  of SPEC-0005 came from a branch made for them, which is no part of the
  repository: one job for each of four themes, `freelens` and
  `high-contrast`, each dark and light, their screenshots uploaded as
  artifacts of the run, as the kit has it, and shown in a comment of the
  pull request (SPEC-0005, "Manual verification", "Notes and deviations";
  kit, `docs/testing.md`, "What runs when"). SPEC-0004 has every pull
  request of a view record the check of the themes with its screenshots,
  naming no theme and no machine (SPEC-0004, "Manual verification"), and
  SPEC-0028 takes its screenshots from a machine at hand that runs the
  application or from such a branch (SPEC-0028, "Manual verification").
- **R6.** The two sessions of the tree alone give the window a size: 1280 by
  900 pixels, and 1024 by 900 for the narrow step of the tree
  (`integration/__tests__/cluster-tree.tests.ts`:144-145, 391, 540;
  `integration/__tests__/cluster-tree-real.tests.ts`:156). The sessions of the
  Clusters and the restricted session set none, and take the size that the
  window has.
- **R7.** The extension registers two pages, `clusters` and `cluster-tree`;
  the root entry of the sidebar and its one child; one panel in the details
  of the host, for Cluster at `v1beta2`; no menu item; and `Cluster` in
  `customResources`, which draws nothing and keeps the kind out of the tree
  of custom resources of the host (src/renderer/index.tsx:39-46, 53-68,
  73-89, 94, 96-98; src/renderer/pages/page-ids.ts:9-11;
  freelens:lens-renderer-extension.ts:79-85). The template wraps in an
  error boundary also the fields that it does not use yet, the preferences
  and the items of the workloads overview (src/renderer/index.tsx:30-33;
  src/renderer/components/error-boundary.tsx:8-9, 40-41).
- **R8.** Outside CI a session skips with a warning when Freelens dev does
  not answer or its cluster cannot be reached; with `CI` set it fails
  (`integration/__tests__/extension-helpers.ts`:143-150; AGENTS.md:1582-1585).
- **R9.** The times of the fixtures move to the moment of their apply, and
  the marks that the sessions check hold for 25 minutes after it, so the
  integration workflow applies the fixtures last, once Freelens dev answers
  (.github/workflows/integration-tests.yaml:328-333; AGENTS.md:1604-1611).
- **R10.** The kind clusters of the scripts have different names and can be
  up at the same time, and the demo is the cluster of the real project
  (TESTING.md:202-203).
- **R11.** Two sessions of the real tier compare the views with
  `clusterctl describe cluster` and write nothing:
  `integration/__tests__/clusters-real.tests.ts` and
  `integration/__tests__/cluster-tree-real.tests.ts` (TESTING.md:546-556,
  574-585).
- **R12.** The sessions read their configuration from variables, each of
  which counts only when it holds a value (AGENTS.md:1571-1590):
  `FREELENS_CDP_URL`, the endpoint of R1; `FREELENS_MAIN_LOG`, the log of
  the main process, without which only the errors of the renderer are
  checked; `TEST_KIND_CLUSTER_NAME`, the kind cluster, whose context
  `kind-<name>` every kubectl call of a session names, `kind` by default
  (`integration/__tests__/extension-helpers.ts`:30-40, 1181-1187); and
  `TEST_FIXTURE_STATE`, `TEST_RESTRICTED_KUBECONFIG_FOLDER`,
  `TEST_SCREENSHOTS_DIR`, `TEST_THEME`, `TEST_THEME_VARIANT` and the
  variables of the planted runs. The workflows set the cluster to
  `freelens-capi-definitions` and to `freelens-capi-management`, and give
  kubectl the kubeconfig of the scripts through `KUBECONFIG`
  (.github/workflows/integration-tests.yaml:357;
  .github/workflows/test-environment.yaml:466; AGENTS.md:1573-1575). The
  restricted session skips outside CI when
  `TEST_RESTRICTED_KUBECONFIG_FOLDER` names no folder that the profile
  syncs (`integration/__tests__/clusters-restricted.tests.ts`:224-237).
- **R13.** The details draw a reference to an object of the host as a link,
  with `MaybeLink` of the host (src/renderer/details/object-details.tsx:43,
  290-292), and a reference that opens something of the extension as a
  `button`, with `TextButton`
  (src/renderer/details/cluster-details-v1beta2.tsx:146-160); a reference
  whose target does not exist is text. The name of a row of the page of the
  Clusters carries its Cluster in `data-capi-cluster`
  (src/renderer/pages/clusters-page-v1beta2.tsx:633). An object that is
  not found, not read or not valid is a state of the page, each with its
  test id: `capi-details-not-found` and `capi-details-not-read`
  (src/renderer/details/cluster-details-v1beta2.tsx:1069, 1075),
  `capi-details-invalid`
  (src/renderer/details/cluster-details-drawer.tsx:110),
  `capi-tree-not-found` (src/renderer/pages/cluster-tree-page.tsx:515),
  `capi-tree-details-absent` and `capi-tree-details-invalid`
  (src/renderer/details/tree-details-drawer.tsx:102, 164); the sessions read
  them (`integration/__tests__/cluster-tree.tests.ts`:1014-1046).
- **R14.** The page of the Clusters is the list layout of the host, with the
  table id that its widths are saved by, no selection, and ten columns with
  the ids `name`, `namespace`, `control-plane`, `workers`, `version`,
  `cluster-class`, `activity`, `condition`, `status` and `age`
  (src/renderer/pages/clusters-page-v1beta2.tsx:93-102, 590, 601). Its rows
  keep an empty cell of the menu, which lines them up with the header,
  where the host always renders one (DESIGN.md:308-312); its session and its
  unit cases assert that empty cell
  (`integration/__tests__/clusters.tests.ts`:1217;
  src/renderer/pages/clusters-page-v1beta2.test.tsx:172, 187).
- **R15.** The configurations of the integration tests set no order of the
  files (vitest.integration.config.ts:14-29), and Vitest 5.1.1 orders them
  by the results that it cached of the last run, and a file with no result
  by its size, the larger first
  (vitest:dist/chunks/index.ER9afepi.js:7911-7934). In the
  step of the tests of the integration workflow every session of the first
  tier runs in one invocation, with a limit of 1500 seconds, and took 7.8
  minutes (.github/workflows/integration-tests.yaml:348-354).
- **R16.** `writesOfTheFrame` keeps the requests that are not a GET to the
  groups that the tree reads alone: those under `/apis/` of
  `cluster.x-k8s.io` and its subgroups, and of `apiextensions.k8s.io`
  (`integration/__tests__/tree-checks.ts`:208-220, 556-560).

### Facts probed in Freelens

F1 to F6, F8 to F13 and F15 to F17 were probed on 2026-12-01 in Freelens dev
2.1.0, built from the tag `v2.1.0` (`c4700f9`), with the extension at `ab0a489`,
on the demo cluster, on a Linux machine under `xvfb-run -a` as the workflows
start the application (.github/workflows/integration-tests.yaml:310). Each is
written below with what was tried, what it showed and the rule that stands on it
(kit, `docs/specs.md`, "Evidence"). Where the probe did not reach a part of a
fact, that part has a rule that runs on its own and gives a result, as P16 says
of every fact. F7 is a measure, which the pull requests take, and F14 is read in
part, the rest in the second pull request; each has its fallback written now.

- **F1. The theme changed in the running application. Holds.** With a
  cluster open, five choices through Preferences, Personalization (H2),
  each a click on the tile of a theme and on the radio of its variant
  (freelens:theme-variant.tsx:29-40): the root frame and the frame of the
  cluster both took the theme and the variant in 79 to 188 ms, read by
  `Renderer.Theme.activeTheme`, the class of the body and two tokens, with
  no load of either frame, the same `timeOrigin` and the same mark in each
  before the first choice and after the last.
  Proposed: the pass does not use it yet, and keeps one start of the
  application for each theme, the theme and the variant written in the
  profile before it starts (P3). The reasons: that is the way of the
  sessions of the approved specs and of the jobs of CI (R4, R5); a start
  for each theme tries the profile, the start and the end of the
  application in every theme (P2); and a theme changed in place would walk
  the second theme in an application whose profile the first walk had
  used. F1 is recorded for a later revision, which may use it to shorten a
  run.
- **F2. What the variant `system` resolves to.** Under `xvfb-run -a`, with
  its screen of 1280 by 1024, a profile that sets neither `theme` nor
  `themeVariant` (H3) started in `freelens` light in both frames, and
  `prefers-color-scheme: dark` was false: the host resolves `system` from
  what Electron says of the desktop
  (freelens:get-electron-theme.injectable.ts:16), and under Xvfb no desktop
  says dark. A runner of GitHub and a workstation were
  not probed. Proposed, on every machine: the pass never relies on
  `system`. It writes both preferences in every profile that it makes (P2),
  and where a suite of a pull request runs with a profile that sets none,
  the variant that the frame shows is read and logged, never assumed (P4,
  P9).
- **F3. A viewport of 1920 by 1080. Holds.** Under `xvfb-run -a`, with a
  screen of 1280 by 1024, `setViewportSize` at 1920 by 1080, as the
  sessions set their sizes (`integration/__tests__/cluster-tree.tests.ts`:391),
  gave a screenshot of the root window of 1920 by 1080, whole, with the
  status bar of the host at its foot; the window of Electron kept its own
  size. The large size is an emulation of the
  viewport, and needs no screen of that size. A workstation whose screen is
  smaller was not probed. Proposed, on every machine: the size of each
  screenshot of the large size is read back from its file, and one that is
  not 1920 by 1080 is a failure of the environment, exit 2, never `not run`
  (P12, P16).
- **F4. The registrations from the frame. Does not hold.** The frame of a
  cluster offers no API and no global that lists an extension or its
  registrations: its one global of the extension API holds `Common`, `Renderer`
  and the libraries, and none of them lists the extensions. The registrations
  were read only through the internal fiber of React of a mounted page of this
  extension, which reaches the running instance because the extension passes it
  to its pages as a prop (src/renderer/index.tsx:58, 65). The spec rejects that
  read: it is no API of the host, it needs a page of the extension mounted, and
  a page that stopped passing the prop would make the read fail, not the check.
  So the rule is the unit test that ties the catalog to the registrations (P5).
- **F5. The form of the colors. Holds.** In the frame of a cluster,
  `getComputedStyle` gives, in the four themes of P3 alike: the word and the
  border of a mark as `rgb(r, g, b)`; the background of a mark of a mixed tone
  as `color(srgb r g b / 0.2)`, the channels as fractions of 1, the token at
  that alpha and composed over nothing; the background of a mark of the tone of
  Unknown as `rgb(r, g, b)`, the token itself; a token read on the root element
  as the string that the theme writes, such as `#4caf50`, since the host sets
  the tokens inline there; and a token read through an element made for it, with
  `color: var(--colorOk)`, as `rgb(r, g, b)`. There is no token of the focus.
  The checks of the colors are written on these forms (P10, P11).
- **F6. The end of Freelens dev. Holds on Linux.** Started with `setsid xvfb-run
  -a corepack pnpm dev`, so that it had a session and a process group of its
  own, the tree spanned two groups in that session: turbo runs its task in a
  group of its own, which held the dev server, Electron and the proxy of the
  cluster. `kill -TERM` to the group that the script made ended every process of
  the session, in both groups, in about one second, twice, and then nothing
  answered on the endpoint. The proxy of a cluster held the socket of the
  endpoint too, which it inherited from Electron, so the endpoint is free only
  once the proxies are gone. Two things stayed, outside the tree: the session
  bus and the accessibility bus of the user, which Electron had activated
  through the systemd of the user; and the folder `/tmp/xvfb-run.<random>` of
  each start, which xvfb-run does not remove when it is ended by a signal. On
  macOS, `pgrep` has no option `-s` and `ps` gives every process the session 0,
  as tried on macOS (Darwin 25.6): no tool there reads the session of a process.
  The rule is that of P2: the end by the process group, and what is left read by
  the session on Linux, and on macOS from the processes that descend from the
  one that the command started, recorded by their parent ids before the end.
- **F7. How long a start and a walk take on a workstation.** A measure,
  which the pull requests take. Until they do, the limits of P2, ceilings
  taken from the workflows, are the rule, and a limit that is reached is a
  failure of the environment (P16). The pull requests measure the times and
  revise the limits, as the workflows revise theirs (TESTING.md:631-638).
  Measured in three runs of the full pass: the first form on a workstation
  with Linux and 16 CPUs at 55e2f0a, and the first two runs of the workflow
  of the pass in CI on the third pull request. The slowest of each, in
  seconds: a start of Freelens dev 10; the build under 1 on the workstation;
  the apply of the fixtures of every state 206; on the cluster of the
  definitions the invocation of the walk 256, the restricted session 397 and
  the session of the two extensions 35; on the demo cluster the walk 324, and
  the two sessions of the real tier beside it 17 and 29; the places of the
  walk on the definitions, the Clusters 27, their details 60, the panel 20,
  the trees 101, the details of the nodes 19 and the overview 20; on the
  demo, the details of the nodes 203, and every other place 23 at most. Each
  limit is now at least one and a half times the slowest: the places of the
  walk on the demo share 14 minutes and no longer 12, so that its place of
  the details of the nodes, 25 of its 40 entries, has 322 seconds where it
  had 247; the build has 5 minutes and the apply of the fixtures 10, which
  had none; a start keeps its 15 minutes, the sessions of a walk 25 minutes
  on the definitions (688 seconds at most) and 40 on the demo (370 at most),
  the places of the walk on the definitions their 13 minutes (the trees 235
  seconds of them), and the end of the application its minute. The steps
  that hold them keep their limits: in the workflow of the pass 30 minutes
  for a walk on the definitions, 45 for one on the demo, and 110 for the two
  themes of the first form, whose limits add up to 107 (the build, and two
  starts, applies, sessions of a walk and ends); in the job of the real
  project of `test-environment.yaml`, 2400 seconds, of which the walk on the
  demo now takes 1920 at most, its start 300, the health 480, its places 840
  and the case of every node 300, which leaves 480 to the four other
  sessions of the real tier.
- **F8. The drag, the reset and the storage. Holds, with a change.** On the page
  of the Clusters, a drag of the edge of a column through the protocol, with the
  mouse of Playwright, resized the list, and a double click on an edge gave that
  one column back (H7). The storage of the widths is the file `<user
  data>/lens-local-storage/<id of the cluster>.json` of the profile
  (freelens:initialize-state.injectable.ts:28-36), under the key
  `column-resizes`, by the id of the table, `clusterApiClustersTable`, and of
  the column, in flex factors and not in pixels. The end of a drag saved all ten
  columns, those whose width had not changed too, and a reset dropped one. After
  a drag and ten resets, every width was the one read before the drag, to a
  tenth of a pixel, also once the page was opened again, and the entry of the
  table in the file was `{}`. The check of the resize stands on these (P10).
- **F9. The color of the word of a mark where it stands. Holds.** In 47
  marks of each of the four themes of P3, the word had the color of the
  element that holds the mark: `--textColorPrimary` in a row of the list
  and of the tree, the active row of the tree included, and in a cell of
  the table of the parts of the panel; `--drawerItemValueColor` in the
  value of a row of the details and of the panel. No
  row of the views is ever selected: with the details of a Cluster open, no
  row carries `selected`, `aria-selected` or `active`, so the color of a
  selected row of H9 is never met. A hovered row changes its background
  alone, to `--tableBgcSelected`, and not the color of its words.
- **F10. Where Tab stops in the page of the Clusters.** From the body of the
  frame, one Tab at a time until the focus left it, in `freelens` dark and light
  and in `high-contrast` light, the same 37 stops: the menu of the cluster in
  the sidebar and two stops for each of its 13 entries; the filter of namespaces
  of the host; its search; its icon `link_off`; the names of the rows, which are
  the extension's; then the dock of the host. The heads of the columns take no
  Tab: their `tabIndex` is -1, by the design of the host. The host shows the
  focus of its controls in forms of its own, none of them an outline: a ring of
  1 pixel in `--primary` on the control of the select around the filter
  (freelens:select.scss:44-46), a line of 2 pixels under the search, drawn by
  the `::after` of its label (freelens:input.scss:21-25), a ring of 2 pixels
  drawn as a shadow on the icon (freelens:icon.scss:129-131), and nothing on the
  sidebar. The name of a row shows it with the outline of the extension,
  `outline: 2px solid` in `--primary`. The keyboard path stands on these (P11);
  it runs on the demo cluster, so F10 is a fact of the second pull request.
- **F11. The user data directory that the application took. Holds.** In the root
  frame, which has Node, `require("electron").ipcRenderer.invoke("app-paths")`
  asks the main process for the paths that it set at its start
  (freelens:app-paths-channel.ts:11), and gave as `userData` the folder of
  `FREELENS_INTEGRATION_TESTING_DIR` joined with `FreelensDev`, the name of
  Freelens dev (freelens:setup-app-paths.injectable.ts:28-37). The check of the
  profile stands on it (P2).
- **F12. The Clusters of the demo after `pnpm demo:up`. Does not hold.**
  Read every 5 seconds for 13 minutes from the end of `pnpm demo:up`, and
  on their rows of the page from 264 seconds after it: `freelens-capi-md`
  did not change, Healthy and Idle; `freelens-capi-mp` was Degraded from
  the first reading and never Idle, its activity Provisioning from its
  creation and, from 247 seconds after the end, Remediating Blocked too,
  for good. Its MachinePool has no network add-on, so its Nodes never
  become ready (TRY-IT.md:102-106), its health check finds the Machine of
  its control plane unhealthy, and a control plane of one replica cannot
  be remediated. So the walk waits for the health of
  each Cluster alone (P6).
- **F13. A frame open for a walk. Holds.** A frame of the cluster open for 25
  minutes got no response of 400 or more, to a watch that the host started again
  or to any other request, but the two 404 that F17 asked for. The host ends
  every watch at its `timeoutSeconds` of 600 and starts it again about a second
  later, and ends the watches of a page at each change of page or filter;
  Chromium reports each of those ends as a request that failed,
  `net::ERR_ABORTED`, 221 times in that session. So no response of 400 or more
  is expected (P9), and an `ERR_ABORTED` is no failed request. How a frame that
  lost its cluster while kubectl still answers shows was not probed: P16 gives
  the rule that holds for it.
- **F14. What Vitest 5.1.1 gives a reporter.** Read in part, in its source:
  Vitest serializes an error from a worker as a plain object of its own and
  inherited properties
  (vitest:dist/chunks/source-map.DPHGMWvM.js:862-881), so a
  `TargetRefusal`, which sets no `name` (e2e/scripts/commands.mts:319),
  reaches a reporter with the name "Error", and its class shows only as the
  name of its constructor (same file, :838). What a reporter gets of a case
  of `it.runIf` and of `describe.skipIf`, and of a file whose import
  throws, is read by the second pull request, which writes the reporter.
  The scripts throw a plain `Error` when a command does not complete or
  fails (e2e/scripts/commands.mts:255, 260; for kubectl, :2036), which
  reaches a reporter as "Error" too. Proposed, the fallback, which runs on
  its own: every class of an error of the environment that a session can
  throw sets its `name` to the name of the class, a failed command of the
  scripts gets a class of its own, `CommandFailure`, and the reporter
  classes an error by its `name` alone (P16).
- **F15. The requests that are not a GET that the frames send on their own.
  Probed.** For a whole session of 25 minutes, through the opening of the
  cluster, the pages and the details of the extension and of the host, the tree,
  five changes of the theme, the drag and the resets, every request of the root
  page and its frames that was not a GET was recorded: one, `POST
  /api/metrics?start=<s>&end=<s>&step=60`, on the host of the frame of the
  cluster, sent once as the frame opened, by the overview of the cluster, its
  first page; a second session met the same one, once. No review of access and
  no other request that is not a GET came from either frame. That request is the
  route of the host for the metrics (H10), not the API of the cluster, which the
  host serves under `/api-kube/` ("Safety").
- **F16. The page of the tree at 1024 pixels. Holds.** At 1024 by 900, on
  the tree of `freelens-capi-md`, the document of the frame did not scroll
  sideways, and the list of the tree, the virtual list of the host, did, by
  7 pixels as it opened and by 15 with every node expanded: the minimum
  widths of its columns (src/renderer/pages/cluster-tree.module.scss:89-125)
  make it, which SPEC-0005 keeps on purpose (SPEC-0005, "Notes and
  deviations"). At 1280 by 900 no element scrolled.
  So the list of the tree at 1024 is out of the rule of no horizontal
  scroll, by design (P10).
- **F17. The details of the host for an object that does not exist.
  Probed.** Two addresses of the extension whose parameter of the details
  of the host named a DevCluster and a Cluster that do not exist: the
  drawer of the host opened with an empty title and the words
  `Resource loading has failed:` followed by the message of the cluster,
  `... "<name>" not found`, after one GET answered 404, with no
  notification. Those are the states of an object not
  found in the details of the host (P10), and the 404 is a failed request
  of P9 that no entry expects.

## Design

### No view

This spec adds no view, as SPEC-0002 added none (SPEC-0002, "Design"), so
the question of a standard or an ad hoc view has no answer here, and nothing
of DESIGN.md changes. The pass is what checks the views of the other specs
against the kit and against DESIGN.md.

### What the pass reuses

The pass builds nothing that exists. What it takes, and from where:

| What exists                                                                                                                            | Where                                                                                                                                                                                     | What the pass does with it                                                                                                                                                                                                                                                                              |
| -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The demo cluster                                                                                                                       | `pnpm demo:up` (package.json:62; e2e/scripts/commands.mts:1352-1370; TRY-IT.md:38-74)                                                                                                     | Walks it. Never creates it and never writes to it                                                                                                                                                                                                                                                       |
| The cluster of the definitions and the fixtures of every state                                                                         | `pnpm e2e:cluster:up:definitions`, `pnpm e2e:fixtures:up` (package.json:53, 59; TESTING.md:67-96)                                                                                         | Walks the states that the demo does not hold                                                                                                                                                                                                                                                            |
| The checks of the target before every request                                                                                          | `openRealProject`, `openDefinitions` (e2e/scripts/commands.mts:1967-2053)                                                                                                                 | Every read that a session of the pass makes of a cluster goes through them                                                                                                                                                                                                                              |
| Connecting to the application, installing the checkout, opening a cluster by its name, a page by its address, the filter of namespaces | `connectApp`, `installExtension`, `openCluster`, `navigateCluster`, `openExtensionPage`, `selectNamespaces` (`integration/__tests__/extension-helpers.ts`:511, 651, 798, 968, 1200, 1209) | Uses them as they are                                                                                                                                                                                                                                                                                   |
| The errors of both processes, and an expected one left out narrowly                                                                    | `AppSession` (`integration/__tests__/extension-helpers.ts`:107-141); `integration/__tests__/expected-refusals.ts:22-48`                                                                   | The first two checks of every entry (P9)                                                                                                                                                                                                                                                                |
| The requests of a frame, and the writes among them to the groups of the tree                                                           | `recordRequests` (`integration/__tests__/extension-helpers.ts`:1241); `writesOfTheFrame` (`integration/__tests__/tree-checks.ts`:558)                                                     | The record of the requests of the walk. `writesOfTheFrame` counts the groups of the tree alone (R16), so the walk counts every request that is not a GET with a wider function beside it ("Safety")                                                                                                     |
| A cell on one line, and the parts of a cell apart                                                                                      | `lineProblems`, `partsProblems` (`integration/__tests__/tree-checks.ts`:139, 178)                                                                                                         | Checks of the lists and of the tree (P10), on the cells that the reader of each list gives them. The session of the Clusters measures its cells with code of its own (`integration/__tests__/clusters.tests.ts`:1161-1167), so for the list of the host the pass reuses the functions and not a measure |
| The tree of a Cluster as a session reads it, and a tooltip                                                                             | `openTree`, `expandAll`, `tooltipLines` (`integration/__tests__/tree-page.ts`:88, 223, 313)                                                                                               | Opens the trees, and reads a value that is cut (P10)                                                                                                                                                                                                                                                    |
| The case of the theme, and the screenshot of the root window                                                                           | `integration/__tests__/cluster-tree.tests.ts`:272-280, 457-485                                                                                                                            | Moved to a helper, `integration/__tests__/theme-shots.ts`, that the session of the tree, the restricted session and the walk use (P1, P8)                                                                                                                                                               |
| The lists of the host for a kind, where the panel opens                                                                                | `hostLists` (`integration/__tests__/extension-helpers.ts`:1166)                                                                                                                           | Opens the list of the host for `clusters.cluster.x-k8s.io`, and in it the details of the host with the panel (P7)                                                                                                                                                                                       |
| The comparisons with `clusterctl describe cluster`                                                                                     | The two sessions of R11                                                                                                                                                                   | Run as they are in the full pass: the fourth step of the kit (P8)                                                                                                                                                                                                                                       |
| Restricted and Partial, with a second identity                                                                                         | `integration/__tests__/clusters-restricted.tests.ts` (TESTING.md:983-1003)                                                                                                                | Run as it is in the full pass (P8)                                                                                                                                                                                                                                                                      |
| The profile of Freelens dev with its kubeconfigs                                                                                       | .github/workflows/integration-tests.yaml:286-296                                                                                                                                          | The same file, with the two preferences of H3 (P2)                                                                                                                                                                                                                                                      |
| The steps that build and start Freelens dev in CI                                                                                      | .github/workflows/integration-tests.yaml:38-320; .github/workflows/test-environment.yaml:164-446                                                                                          | Copied into the workflow of the pass, as the second took them from the first (TESTING.md:664-665, 681-683)                                                                                                                                                                                              |

### The command

**P1.** Proposed: the pass has three parts, each a file of the kind that its
job needs.

- **The walk**: two sessions of the integration tests,
  `integration/__tests__/pre-review.tests.ts` on the cluster of the
  definitions and `integration/__tests__/pre-review-real.tests.ts` on the
  demo cluster. They open what the catalog lists and check it; under the
  command (P2) they also photograph what they open and write the outcome of
  every check, as records (P13).
- **The catalog, the checks and the report**: modules with no effect,
  `e2e/scripts/pre-review-catalog.mts` (P5),
  `e2e/scripts/pre-review-checks.mts`, the functions that judge what a
  reader read (P9 to P11), and `e2e/scripts/pre-review-report.mts` (P14).
- **The command**: `e2e/scripts/pre-review.mts`, which `pnpm pre-review`
  runs, with the reporter that it gives Vitest,
  `e2e/scripts/pre-review-reporter.mts` (P16).

"The modules of the walk", wherever this spec says so, are these paths and
no other: the two sessions; `integration/__tests__/pre-review-walk.ts`, what
both share, the loop over the entries, the readers of the page and the
writer of the records; `integration/__tests__/theme-shots.ts`, the case of
the theme and the screenshot of the window, which the session of the tree
and the restricted session use too (P8); and the catalog and the checks.
The command and the reporter are not among them: the command applies the
fixtures, through the scripts ("Safety"). The planted cases of "Seen
failing" live in a session of their own,
`integration/__tests__/pre-review-plants.tests.ts`, which is no module of
the walk and which the command never runs.

The reasons:

- The kit asks for both a command and a suite of CI "taken by the same rule"
  (kit, `docs/testing.md`, "What runs when"). Two sessions are that suite
  with no new rule: the glob of `pnpm test:integration` collects the first
  (vitest.integration.config.ts:18), and the second joins the sessions of
  the real tier (vitest.integration.config.ts:5-9), so each runs where the
  sessions of its tier run.
- The command is an entry of its own, not a command of `environment.mts`: a
  command of the scripts holds the lock of the state folder for its whole
  run (TESTING.md:840-841; e2e/scripts/commands.mts:2348), and the sessions
  of the pass take that lock themselves, through `openRealProject` and
  `openDefinitions`, as a session of the real tier does (TESTING.md:487-497;
  e2e/scripts/commands.mts:1910).
- The modules with no effect live in `e2e/scripts/` because the sessions
  import from there already
  (`integration/__tests__/cluster-tree.tests.ts`:137) and the command cannot
  import from a session; `tsc -p e2e/scripts` and the unit tests of `test/`
  cover them (package.json:69; TESTING.md:19-20).
- The plants are apart so that the unit check that the modules of the walk
  send no write does not meet a write planted on purpose, and so that no
  planted case is ever a case of a session that the command runs ("Safety";
  "Seen failing").

**P2.** Proposed: the command has three forms.

```text
pnpm pre-review [--theme <name>:<variant>]... [--cluster <cluster>]...
                [--freelens <folder>] [--output <folder>] [--walk-only]
                [--sizes <all|base>]
pnpm pre-review walk --attach <endpoint> --profile <folder>
                --theme <name>:<variant> --cluster <cluster>
                --output <folder> [--freelens <folder>] [--walk-only]
                [--sizes <all|base>] [--packaged <extension>]
pnpm pre-review report <folder>... [--output <folder>]
```

| Argument                   | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                            | When it is not given                                                                                                                                                                                                    |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--theme <name>:<variant>` | A theme of the host by its `metadata.name`, and `dark` or `light`. May be given more than once in the first form                                                                                                                                                                                                                                                                                                                   | The four themes of P3, in their order                                                                                                                                                                                   |
| `--cluster <cluster>`      | `demo` or `definitions`. May be given more than once in the first form                                                                                                                                                                                                                                                                                                                                                             | Both                                                                                                                                                                                                                    |
| `--freelens <folder>`      | A checkout of Freelens at a release that `engines.freelens` admits (package.json:15-18), with its dependencies installed and its resources built, as the workflow prepares it (.github/workflows/integration-tests.yaml:152-267). The first form starts the application from it; both forms of a walk read its version, its tag and its commit for the report, which says whether that commit is the one of the tag `v2.1.0` (P14) | `freelens/` in the checkout of the extension, where the workflows have it (R2)                                                                                                                                          |
| `--output <folder>`        | Where the screenshots, the records and the report go (P13)                                                                                                                                                                                                                                                                                                                                                                         | The first form: a new folder of the run, outside the repository (P13). The second form must be given it. The third: the folder that it was given, when it was given one; with more than one it must be given `--output` |
| `--walk-only`              | Leaves out the sessions of the views that the full pass runs beside the walk (P8). Their rows are `not run`, so the run ends with 3 at best (P16)                                                                                                                                                                                                                                                                                  | They run                                                                                                                                                                                                                |
| `--sizes <all\|base>`      | Whether a walk takes the small and the large size of P12 beside 1280 by 900: `all`, or `base` for 1280 alone. A run in which no walk of a cluster takes `all` is narrowed by it (P16)                                                                                                                                                                                                                                              | The first form: `all` in the first theme of its run and `base` in the others. The second form: `base`                                                                                                                   |
| `--attach <endpoint>`      | The second form alone: the endpoint of an application that the command did not start, which it then drives. The report says so (P14)                                                                                                                                                                                                                                                                                               | The second form does not run: no form attaches to an application that no argument named                                                                                                                                 |
| `--profile <folder>`       | The second form alone: the folder that whoever started that application gave it as its profile                                                                                                                                                                                                                                                                                                                                     | The second form does not run                                                                                                                                                                                            |
| `--packaged <extension>`   | The second form alone, for the official package of Freelens, whose profile is the folder `Freelens` of `--profile`: the name of the extension on npm, such as `@freelensapp/capi-extension@next`, or the file of its package. The sessions install it in the place of the checkout. It takes no `--freelens`                                                                                                                       |

The first form is the pass on a workstation, and the full pass when it is
given no `--theme`, no `--cluster` and no `--walk-only`. It owns the
application, since a theme is set before the application starts (R4):

1. It checks what it needs, below. A need of the whole run that is not met
   stops it, with exit 2. A cluster that is not up leaves its own walks
   `not run`, with the command that brings it up, and the walks of the other
   cluster run: a working tier is not discarded because another prerequisite
   failed (kit, `docs/testing.md`, "Checks worth trusting"); that run ends
   with 3 at best (P16). In the second form, whose run is one walk, a
   cluster that is not up is a need of the whole run, and exit 2. It reads
   the commit of the checkout and whether its tree is clean, for the report
   (P14).
2. It builds the extension with `pnpm build`, as the workflow does before
   its sessions (.github/workflows/integration-tests.yaml:104-117).
3. For each theme, a dark variant before a light one (kit, `docs/review.md`,
   "The pre-review pass"):
   1. it makes a fresh profile, in a folder of its own under the temporary
      directory of the system (R2), readable by the user alone, with a copy
      of the kubeconfig of the scripts for each cluster of the run, the
      folder of the restricted session, which the profile syncs and which
      is empty until that session writes its kubeconfig there
      (.github/workflows/integration-tests.yaml:286-296; TESTING.md:1016-1024),
      and the preferences `theme` and `themeVariant` (H3);
   2. it starts Freelens dev from the checkout of Freelens with that
      profile, in a session and a process group of its own, as `setsid`
      gives them (F6), on Linux under `xvfb-run -a` as the workflows start
      it (.github/workflows/integration-tests.yaml:310), its output in a
      file that the sessions read as the main log (R12), with
      `TURBO_LOG_ORDER=stream` in its environment, on a workstation as in
      CI, and waits for its endpoint. In GitHub Actions turbo holds the
      output of a task until the task ends, and `dev` never ends, so
      without it the main log stays empty (AGENTS.md:1527-1529); the
      workflows set it in the step of the start
      (.github/workflows/integration-tests.yaml:318;
      .github/workflows/test-environment.yaml:444), which the job of the
      first form does not run (P4). Proposed: a main log that holds no line
      when the endpoint answers is a failure of the environment, exit 2,
      since the first check of P9 would read nothing of the main process;
   3. before anything else, it reads from the application which profile it
      took, and stops with exit 2, ending the application, if it is not the
      one that the command made ("The profile that the application took",
      below);
   4. when the run walks the cluster of the definitions and that cluster is
      up, it applies the fixtures of every state (P6), and otherwise
      applies nothing;
   5. it runs the sessions of the cluster of the definitions and then those
      of the demo cluster, in the order of "The order of the sessions",
      below, each with the variables of "The variables", below;
   6. it ends the application ("The end of the application", below) and
      removes the profile, with its copies of the kubeconfigs.
4. It writes the report (P14), prints its path and its first lines, and
   exits as P16 says.

The second form is one walk against an application that the command did not
start, in the theme that its profile has: steps 3.3 and 3.5 alone, for one
theme and one cluster. It exists for the workflow of the pass, where the
workflow owns the application (R2; P4), and it runs only when `--attach`
names the endpoint and `--profile` the folder: on a workstation the
endpoint of the sessions is the Freelens dev of the developer, with the
catalog that the developer gave it (AGENTS.md:1592-1596), and a form that
attached to whatever answers there would photograph it into a folder made
to be handed over (kit, `docs/safety.md`, "Browser automation"). It makes
the same check of the profile as the first form, against `--profile`. It
fails, as a failure of the environment, when the active theme is not the
one that it was given (R4). It does not build: it says in its records that
it found `dist/` built (P14). It writes records and no report.

The third form writes one report from the folders of several walks, and
starts nothing.

**The profile that the application took.** Freelens uses the folder of
`FREELENS_INTEGRATION_TESTING_DIR` only when its value starts with the
temporary directory as the application itself reads it, and otherwise
starts on its real profile, with no word (H8). A folder given by another
spelling of that directory, a resolved link or another `TMPDIR`, would
start Freelens dev on the profile of the developer, with the kubeconfigs
that it syncs: what the kit forbids (kit, `docs/safety.md`, "Browser
automation"). So the command makes the folder from the temporary directory
as its own process reads it, never resolved, gives the application its own
environment, and still checks. Before anything else, in the root frame, it
reads the user data directory that the application took with
`require("electron").ipcRenderer.invoke("app-paths")`, and stops with exit 2
unless its `userData` is the folder of the pass joined with `FreelensDev`,
the name of Freelens dev (F11). The check stands on what the main process
set at its start, and not on what the application lists, so a profile of a
developer that syncs the same clusters cannot pass it.

**The end of the application.** The command sends `TERM` to the process
group that it made, then waits, within a minute, until no process of the
session of that group is left, read by the session and not by the group
(`pgrep -s` on Linux): turbo runs the dev server, Electron and the proxies
in a group of its own inside that session, and the signal to the first
group ended both on Linux (F6). On macOS no tool reads the session of a
process (F6), so the command records, before the end, every process that
descends from the one that it started, and waits until none of them is
left. Then it checks that nothing answers on the endpoint, which the proxy
of a cluster holds too until it is gone (F6). A process that is left after
that is a failure of the environment, exit 2, which names it, on Linux and
on macOS alike; on macOS the end is not probed, and the rule is the same,
with no `xvfb-run`. Proposed: on macOS the descendants are computed by a
pure function from a listing of `ps` with the id and the parent id of each
process, with its unit case ("Tests"), so that the rule is tried on every
pull request. No job of CI runs the first form on macOS (P4), so the first
full pass on macOS is where that end runs first, and the report of that
pass records what it found (P14). Two things that the start leaves are no
process of the session:

- the session bus and the accessibility bus of the user, which Electron
  may activate through the systemd of the user (F6). They are not of the
  tree of the command, serve every application of the user, and stay: the
  command stops nothing that it did not start;
- the folder `/tmp/xvfb-run.<random>` of the start, on Linux, which
  xvfb-run does not remove when a signal ends it (F6). Proposed: the
  command removes the one that its own start made, found by name, as the
  one folder of xvfb-run that is there after the start and was not before
  it; with none or more than one new, it removes none and the report says
  so. The reason for that choice over ending the application first so that
  xvfb-run removes its folder itself: the probe saw the folder stay after
  the signal, and did not try an end of the application that leaves
  xvfb-run to finish on its own, so the removal by name stands on what was
  seen, and it removes no folder of another start of xvfb-run.

**The order of the sessions.** The command runs one file in each invocation
of Vitest, one after the other, in an order that it fixes; it never gives
Vitest two files to order (R15).

| Cluster         | Order                                                                                                                                                 | Why                                                                                                                                                                                                                                                     |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The definitions | `pre-review.tests.ts`; then, unless `--walk-only`, `clusters-restricted.tests.ts`; then the session of the two extensions, `clusters-kamaji.tests.ts` | The walk has the whole window of the fixtures, which the command applied just before it (P6). It runs before the session that installs the Kamaji extension, so that it sees the row Tenant as text (P7), and before any session that a limit could cut |
| The demo        | `pre-review-real.tests.ts`; then, unless `--walk-only`, `clusters-real.tests.ts`; then `cluster-tree-real.tests.ts`                                   | The walk first, as above; the two sessions of R11 in the order of their specs                                                                                                                                                                           |

**The variables.** The sessions run as they are, so the command gives each
one every variable that it reads (R12): it sets each of them, or removes it
from the environment of the session, as the table says, so that none is
left to the environment of the person, and a session is never skipped for
a variable that the command did not set.

| Variable                                            | Who reads it                                                                                                                                 | On the cluster of the definitions                                                                                                                                                                                                                      | On the demo cluster                      |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| `FREELENS_CDP_URL`                                  | Every session (R1)                                                                                                                           | The endpoint of the application that the command started, or that of `--attach`                                                                                                                                                                        | The same                                 |
| `FREELENS_MAIN_LOG`                                 | Every session, for the errors of the main process (R12)                                                                                      | The file of the output of the application. In the second form it is taken from the environment of the command, which does not run without it: the first check of P9 is of both processes                                                               | The same                                 |
| `TEST_KIND_CLUSTER_NAME`                            | Every session, which opens `kind-<name>` (R12)                                                                                               | `freelens-capi-definitions`                                                                                                                                                                                                                            | `freelens-capi-management`               |
| `KUBECONFIG`                                        | The kubectl calls of the sessions (R12)                                                                                                      | The copy of the kubeconfig of the scripts for that cluster, in the profile                                                                                                                                                                             | The copy for the demo cluster            |
| `TEST_RESTRICTED_KUBECONFIG_FOLDER`                 | The restricted session, which skips without it (R12)                                                                                         | The folder of the profile that the profile syncs (step 3.1)                                                                                                                                                                                            | Not set: no session of the demo reads it |
| `TEST_FIXTURE_STATE`                                | The session of the fixtures alone                                                                                                            | Not set: the command does not run that session                                                                                                                                                                                                         | Not set                                  |
| `TEST_SCREENSHOTS_DIR`                              | The walk, the restricted session and the session of the two extensions (R3)                                                                  | The folder of the theme in the output (P12)                                                                                                                                                                                                            | The same                                 |
| `TEST_THEME`, `TEST_THEME_VARIANT`                  | The case of the theme (R4)                                                                                                                   | The theme of the walk                                                                                                                                                                                                                                  | The same                                 |
| `TEST_PRE_REVIEW_RECORDS`                           | The walk: where it appends its records (P13). With it the walk knows that it runs under the command, and makes the check of the resize (P10) | The file of the records of that walk                                                                                                                                                                                                                   | The same                                 |
| `TEST_PRE_REVIEW_SIZES`                             | The walk (P12)                                                                                                                               | `all` or `base`, from `--sizes`                                                                                                                                                                                                                        | The same                                 |
| `CI`                                                | Every session: with it a session that cannot run fails, often as its file is imported, and without it skips (R8)                             | Removed, in every form, also in a job of CI, where the runner sets it: a session that cannot reach its environment then skips, as it does outside CI, and P16 classes that skip as a failure of the environment, exit 2, never as `not run` by request | The same                                 |
| The variables of the planted runs, `TEST_PLANT_...` | The planted branches of the sessions; none of the sessions that the command runs registers a case on one (P8)                                | Never set, and the command does not start when one holds a value                                                                                                                                                                                       | The same                                 |
| `TURBO_LOG_ORDER`                                   | No session: turbo, as Freelens dev starts (AGENTS.md:1527-1529)                                                                              | `stream`, on the start of the application (step 3.2), on a workstation as in CI; the second form starts nothing                                                                                                                                        | The same                                 |

What the command needs:

| Need                                                                   | How it is checked                                                                                                                                                                                                                                                      | When it is not met                                                                                                                                                                                       |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A local Docker that runs Linux containers                              | The check of the scripts (TESTING.md:865-870)                                                                                                                                                                                                                          | A failure of the environment (P16)                                                                                                                                                                       |
| The demo cluster, with its providers at the pins, and its two Clusters | `openRealProject`, which refuses a real project without the providers of the pins (e2e/scripts/commands.mts:1967-1981); then the two Clusters of the demo, read through the scripts by their names, as `pnpm demo:up` checks them (e2e/scripts/commands.mts:1353-1357) | Its walks are `not run`, the report says "Run `pnpm demo:up`", and the walks of the other cluster run; in the second form, exit 2. A demo without its Clusters is never read as a failed check of a view |
| The cluster of the definitions                                         | `openDefinitions` (e2e/scripts/commands.mts:2020-2053)                                                                                                                                                                                                                 | Its walks are `not run`, the report says "Run `pnpm e2e:cluster:up:definitions`", and the walks of the other cluster run                                                                                 |
| The checkout of Freelens of `--freelens`                               | Its version, read from the checkout, against `engines.freelens`                                                                                                                                                                                                        | The pass does not start                                                                                                                                                                                  |
| No application on the endpoint, in the first form                      | A request to the endpoint before the first start                                                                                                                                                                                                                       | The pass does not start: it never drives an application that it did not start, with clusters that it does not know                                                                                       |
| On Linux, a sandbox that Electron can use                              | By the start itself. The workflows make the sandbox helper of Electron of the checkout setuid root, with `sudo`, in the step that starts the application (.github/workflows/integration-tests.yaml:302-309); the command never runs `sudo`                             | The application does not start: a failure of the environment, which quotes those two commands for the person to run                                                                                      |
| The tools of the demo: Node.js, pnpm, kind, kubectl                    | As `pnpm demo:up` checks them (TRY-IT.md:13-36)                                                                                                                                                                                                                        | A failure of the environment                                                                                                                                                                             |

That the two Clusters of the demo have settled is no need of the command:
`pnpm demo:up` ends when the first reports `Available` `True`
(TRY-IT.md:47-48), and the walk waits for each before it opens it (P6).

The network, form by form:

- With `--walk-only`, and the downloads of the scripts in place from
  `pnpm demo:up`, the command needs no network: the walk downloads nothing.
  Without those downloads `openRealProject` fetches the pinned files that it
  reads and checks them against their pins
  (e2e/scripts/commands.mts:1983-1988).
- The full pass needs the network the first time on a machine, and not
  after: the session of the two extensions installs the Kamaji extension
  from the file of its package on the npm registry, which the scripts
  download once and check against its pin (SPEC-0028, P18). The sessions of
  R11 run the pinned clusterctl of those downloads with no check for a
  newer release (TESTING.md:546-550).
- The command itself, the catalog, the report and the third form reach no
  network.

How long it may take. The limits are ceilings, taken from the workflows
until the runs give their own (F7): 15 minutes for a start of Freelens dev,
the 900 seconds of R2; 25 minutes for the sessions of the cluster of the
definitions, as amended by SPEC-0013 50 ("Notes and deviations"), the limit
of the step of the tests of the integration workflow
and the window of the marks of the fixtures
(.github/workflows/integration-tests.yaml:354; R9); 40 minutes for those of
the demo cluster, the limit of the step of the sessions of the real tier
(.github/workflows/test-environment.yaml:463). So the start and the sessions
of a theme have 80 minutes at most, and those of the four themes 5 hours and
20 minutes if every limit were reached. Beside them are the build, once,
and in each theme the apply of the fixtures and the end of the application,
for which the workflows give no limit to take: the first runs give them one
(F7). What the runs took in CI says how far below that a pass should stay:
the job of the integration tests took 10 minutes with every session of the
first tier, and a job of the real project 8 to 10 with sessions that
settled at once, and 22 when its sessions waited their polls
(.github/workflows/integration-tests.yaml:29-30; TESTING.md:671-674). A limit
that is reached is a failure of the environment (P16).

**P3.** The pass walks four themes of Freelens 2.1.0, in this order:
`freelens` dark, `freelens` light, `high-contrast` dark and `high-contrast`
light.

- `freelens`, in both variants, is the dark theme and then the light one of
  the kit and of the exit of M1 (kit, `docs/review.md`, "The pre-review
  pass"; ROADMAP.md:48-50). It is the default theme (H1): what a user sees
  who chose nothing.
- A theme that is not the default is checked too where the host lets its
  user add themes, as Freelens does from 2.1.0 (kit, `docs/design.md`,
  "Theme"; H2). SPEC-0004 asks the check "in a theme that is not the
  default, such as the high contrast theme of 2.1.0" (SPEC-0004, "The
  theme"), and SPEC-0005 and SPEC-0028 took their screenshots in the
  `freelens` and the High Contrast themes of 2.1.0, dark and light
  (SPEC-0005, "Manual verification"; SPEC-0028, "Manual verification").
  Each of the three leaves that check to this pass, "until the pass before
  the review of M1 runs it" (their "Manual verification"). So the pass
  takes the same one, and its screenshots compare with theirs.
- Among the seven themes that are not the default, High Contrast is the one
  that states a contrast of its own (H5): a color that the extension
  authored, an accent derived from the wrong token or a fallback made for
  one theme shows there the most. Like the other six it sets every token
  (H1), so it tries what any of them would.
- The other six are not walked. Each theme more is a start of the
  application, a walk and a set of screenshots more for the maintainer to
  read, and none of them adds a mechanism to what `high-contrast` tries.

Proposed: `--theme` takes any theme by its name, so that one of the other
six, or the theme that a report of a user names, is walked with the same
command; the command holds no list of the themes of the host, as an
extension assumes none (kit, `docs/design.md`, "Theme"). A name that the
host does not have is caught by the case of the theme (R4), since Freelens
falls back to the default theme (freelens:docs/themes.md:277-278). A run
whose themes do not hold the four above is not the full pass, and ends with
3 at best (P16).

The theme is set in the profile before the application starts, one start for
each theme (R4), the way that the runs of SPEC-0005 proved. Both frames
follow a theme changed in the running application (F1); the pass does not
use that yet, for the reasons that F1 gives, and a later revision may.
Every profile that the pass makes holds both preferences, so no walk relies
on what `system` resolves to on its machine (F2).

**P4.** Proposed: where the pass runs.

- **On a workstation with Docker**, in full, with the first form of P2: on
  Linux or macOS, as the demo (TRY-IT.md:15). Proposed: on Linux under
  `xvfb-run -a` as the workflows start the application
  (.github/workflows/integration-tests.yaml:310), with a display or
  without, so that a run on a workstation is the run of CI and its window
  is not on the screen of the person (F3, F6); on macOS with its display.
- **In CI, as a suite**, with no screenshot (R5), no record and no report, in
  the theme that the profile of the job has, which sets none, with its sync
  entries alone (.github/workflows/integration-tests.yaml:286-296): the walk
  reads the theme and the variant that the frame shows and logs them, and
  assumes neither (F2). `pre-review.tests.ts` runs in the job of the integration
  tests, on every pull request and every push to `main`
  (.github/workflows/integration-tests.yaml:3-10, 353-360), and
  `pre-review-real.tests.ts` in the job of the real project, whose paths gain
  the files of the pass, on `main` and every night
  (.github/workflows/test-environment.yaml:14-53); as amended on 2026-12-23 and
  on 2026-12-30, both in the long suite, on a workstation ("Notes and
  deviations"). This is the pass as "one more suite of the views, taken by the
  same rule" (kit, `docs/review.md`, "The pre-review pass"). There the walk
  shares the application, the profile and the step with the other sessions, in
  the order that Vitest picks (R15), so two things differ from the walk under
  the command: the resize of a column does not run (P10), and a group of entries
  that would be opened past the window of the fixtures fails its case, naming
  the window, where under the command it is `not run` (P6). The step of the
  tests has 1500 seconds, which is also the window, and takes 7.8 minutes today
  (.github/workflows/integration-tests.yaml:348-354): the first pull request
  measures what the walk adds and revises the limit of the step, or gives the
  walk a step of its own after an apply of the fixtures, if the measure asks it
  (F7).
- **In CI, in full**, in a workflow of its own,
  `.github/workflows/pre-review.yaml`, which runs when it is dispatched, and on
  a pull request that changes the workflow or the command; as amended on
  2026-12-23, only when it is dispatched, and gone since 2026-12-30 ("Notes and
  deviations"). It has a walk for each theme and each cluster, eight in all, in
  seven jobs: those of the cluster of the definitions on `ubuntu-24.04-arm`, as
  the integration tests, and those of the demo cluster on `ubuntu-24.04`, as the
  real project (.github/workflows/integration-tests.yaml:31;
  .github/workflows/test-environment.yaml:149).

The jobs of the workflow of the pass:

- **Six jobs of a walk.** Each takes the steps of its model up to the
  start of Freelens dev, with the theme of the job and both of its
  preferences in the profile (F2), applies the fixtures where its cluster
  is that of the definitions (P6), and runs the second form of P2, with
  `--attach`, `--profile` and the checkout of Freelens of the job. The
  jobs of the demo cluster leave out two steps of their model, "Bring the
  real project up again" and "Run the tests of the real tier", which write
  to the cluster of the real project
  (.github/workflows/test-environment.yaml:247-257): the pass never writes
  to the demo cluster ("Safety").
- **One job of the first form.** The job of `freelens` on the cluster of
  the definitions does not start the application in a step: after the
  steps that prepare the checkout of Freelens and the sandbox helper
  (.github/workflows/integration-tests.yaml:152-267, 305-309), it runs the
  first form of P2 with two themes, `freelens` dark and then `freelens`
  light, and its one cluster; the command starts the application with
  `TURBO_LOG_ORDER=stream`, as the step of the start of the workflow does
  (P2). So the profile of each theme, the start, the
  check of the profile, the end of the application, the removal of the
  profile and a start after an end are tried by CI on every run of the
  workflow, and not once on a workstation: "nothing is verified only once"
  (kit, `docs/testing.md`, "Non-regression policy"), and "a local run is
  evidence for a pull request, not a status" (kit, `docs/process.md`,
  "Rules on top of the loop"). It keeps one cluster, so its run is narrowed
  by its arguments and ends with 3 at best, as the job of a walk may (P16).
  A dispatch that asks for one `freelens` variant alone gives it that one.
- **The sizes are taken once for each cluster.** On every run, a dispatch
  too, the first walk that the run asks of each cluster, whatever its
  theme and whichever job runs it, takes `--sizes all`: `freelens` dark on
  a pull request, and the first theme that a dispatch asks when it leaves
  that one out. The job of the first form gives it by its default, which
  takes the sizes in the first theme of its run (P2), and a job of a walk
  by the argument, as the unit case says ("Tests"); every other walk takes
  `--sizes base`. The third form judges the rules of the sizes over its
  folders as one run, so a rule of the small or the large size has run on a
  cluster when one walk of that cluster took them, the `--sizes base` of
  the other walks narrows nothing, and a run of a pull request, which asks
  every walk, can end with 0 (P16).
- **Every job uploads its folder whatever its walk did**, also when the
  walk failed or its step was cut by its limit: the records are appended as
  they are made (P13).
- **The last job** runs whatever the others did. It downloads the folders
  that exist and writes the report with the third form, which it gives the
  walks that the run asked: the themes, the clusters and `--walk-only` of
  the dispatch, or the full pass on a pull request (P2). A walk that was
  asked and whose folder is missing is a walk that the environment failed,
  exit 2 (P16). The job puts the first lines of the report and the failed
  checks in the summary of the run, uploads the report and the screenshots
  as one artifact, kept 30 days (P13), and is red or green as P16 says.
- **The dispatch has three inputs**, the themes, the clusters and whether to
  leave out the sessions of P8, each with the full pass as its default. A
  dispatch that narrows one is "incomplete by request" for the rows that
  its inputs left out, and for those alone (P16).

The reasons for the third:

- **Dispatched, on `main`, at the commit to review.** The review comes after
  the closure step (kit, `docs/process.md`, "Milestone review"), when that
  commit is on `main`. A run of CI ties the report to a commit and to a
  clean checkout that anyone can read, which a workstation does not: "a
  local run is evidence for a pull request, not a status" (kit,
  `docs/process.md`, "Rules on top of the loop").
- **Not on a tag.** Tags are created by the tag workflow of the template
  alone (kit, `docs/process.md`, "Working agreements"), for a release, and
  no tag marks the end of a milestone: M1 has no release of its own
  (ROADMAP.md:21-23).
- **Not on a schedule.** Its checks already run as suites, on every pull
  request and on `main`, those of the demo cluster every night too, and a
  screenshot that nobody looks at proves nothing (kit, `docs/testing.md`,
  "What runs when").
- **On a pull request that changes it.** GitHub dispatches a workflow only
  once its file is on the default branch (TESTING.md:693-694), so the pull
  request that adds the workflow could not try it otherwise, and a session in
  Freelens runs in CI on its branch before the diff is reviewed (kit,
  `docs/testing.md`, "What runs when").
- **A workflow of its own, with the steps copied.** As
  `test-environment.yaml` took its steps from `integration-tests.yaml`
  (TESTING.md:664-665, 681-683). The harness is that of the template (kit,
  `docs/testing.md`), and this spec does not reshape it.
- **It also serves the pull request of a view.** The kit takes the
  screenshots of a view in each theme from a machine at hand that runs the
  application, and from CI when none does: a run dispatched on a branch
  made for them, deleted once they are read (kit, `docs/testing.md`, "What
  runs when"). With this workflow on `main`, the run is dispatched on the
  branch of the pull request itself, and no branch is made. That does not
  reach a pull request from a fork, whose branch is not in the repository:
  for one the way of the kit stays, a branch made for it and deleted after
  ("Notes and deviations").

### The catalog of the walk

**P5.** Proposed: what the walk opens is data, in
`e2e/scripts/pre-review-catalog.mts`: one entry for each thing that it opens,
and nothing else decides what the walk does.

Two words, each with one meaning in this spec. A **view** is a registration
of the extension that draws something: a page, a panel in the details of
the host, a menu item, an entry of the sidebar. A **place** is where an
entry opens a state: `sidebar`, `clusters`, `cluster-details`,
`host-details`, `cluster-tree` or `node-details` for M1. A view can have
more than one place: the page `clusters` has the list and the drawer of the
details. The rows of the report and the names of the files go by place
(P12, P14); the tie to the registrations goes by view.

An entry holds:

- `view`: the one registration that it belongs to, named by its field and
  by what a registration of that field holds (H6). Proposed: a page by
  `clusterPages` and its `id`, such as `clusterPages` `clusters`; an entry
  of the sidebar by `clusterPageMenus`, its own `id` and the `id` of its
  parent, such as `clusterPageMenus` `clusters` under `cluster-api`, so
  that it is never taken for the page of the same id (R7); a panel or a
  menu item by its field, its `kind` and its `apiVersions`, since neither
  has an id, and by its place among those of the same kind and versions
  when there are two. A page or an entry of the sidebar with no `id` is
  named by its field and no id, which is what the host gives it: the
  address or the id of the extension itself (H6). Since two of one field
  with no id would share them, the case of the registrations fails on a
  second one, naming the field;
- `place`: where it opens its state, one of the names above;
- `state`: what it is opened on: an object of the demo, a state of the
  fixtures, or a state that is not the happy one, by its name;
- `cluster`: `demo` or `definitions`;
- how it is opened: the address of the page with its parameters, the
  namespaces of the filter, and the steps after it, each a click on an
  element found by its exact name, or a key;
- `parts`: what must be there, each by its role and its name or its text;
- the rules of P10 and P11 that apply to it, and, for a rule that reads
  elements, that there is something to read (P10);
- `window`: whether what it shows depends on the window of the fixtures
  (P6);
- `expects`: the refusals that it expects, as the sessions name theirs
  (`integration/__tests__/expected-refusals.ts`:22); none unless it says so;
- `shots`: the screenshots that it takes and at which sizes (P12);
- `judgment`: what the pass looked at there and cannot decide (P14);
- `walkthrough`: for an entry of the demo, that a step of TRY-IT.md marks
  it (P15).

Beside the entries the catalog holds three lists: for each place, whether
it is opened on every state of the fixtures, which for M1 the page of the
Clusters, through its one entry `every-state`, the details of a Cluster and
the tree are (P7); the states that no walk reaches, each with the test that
proves it (P7); and the fields of the registrations that it knows, below.

The kit takes the list of the views from the registrations of the extension,
not from a list of the pass, "so that a new view is covered without anyone
remembering to add it" (kit, `docs/review.md`, "The pre-review pass"). A
registration says that a page or a panel exists (R7). It does not say which
objects and which states are worth opening in it, nor how a state is reached.
So the views come from the registrations, what to open in each comes from the
catalog, and a test fails when the two disagree: new cases of
`src/renderer/index.test.tsx`, which builds the extension on the stub of the
SDK and already imports what the sessions open
(src/renderer/index.test.tsx:8, 55-59), check that

- every field of the registrations of the extension that is not empty is a
  field that the catalog knows. A renderer extension of 2.1.0 has nineteen
  fields of registrations (H6), and the case reads them from the extension
  that it built, not from a list of three: a later spec that registers a
  status bar item, a preference or an item of the workloads overview, which
  the template of this repository already wraps (R7), fails the case until the
  catalog knows the field. The catalog knows a field in one of two ways: as
  one whose registrations are views, with how each is told, or as one that
  draws nothing, with the reason, as `customResources` is for M1 (R7);
- every registration of a field whose registrations are views has at least
  one entry: for M1 the two pages, the panel and the two entries of the
  sidebar (R7);
- no entry names a registration that is not there;
- every state of the fixtures (`statesOf`, e2e/scripts/sets.mts:33) is
  opened by every place that the catalog lists as opened on every state.

A pull request that registers a view with no entry does not pass its unit
tests, which is the aim of the kit by another way; "Notes and deviations"
lists the departure. The walk does not read the registrations in the frame:
the host offers no way to, and the internal fiber of React, which reaches
them, is a read that this spec rejects, since it is no API of the host
(F4). The unit test is the rule.

**P6.** Proposed: the fixtures and their window, and the demo settled.

In the first form of P2 the command applies the fixtures of every state,
with `pnpm e2e:fixtures:up all`, before the sessions of the cluster of the
definitions in each theme, once the application answers, as the integration
workflow applies them as its last step before its tests (R9). For the second
form the workflow of the pass applies them in a step of its own, as the
integration workflow does. The reasons:

- The times of the fixtures move to the moment of their apply, and a mark of
  a state in flight holds for a bounded time (R9; kit, `docs/design.md`,
  "Status"). A screenshot of `provisioning` taken an hour after the apply
  shows another state than the one that its file is named for.
- Four walks last longer than the window of 25 minutes.

The apply is a write of the command, made by the scripts of the environment
on the cluster that they created; "Safety" lists it with the others, and with
them the one that the session of the walk asks of the same scripts between
its two laps.

The window is checked through the walk, not at its start alone. The session
of the tree checks it once, before a first step that comes first
(`integration/__tests__/cluster-tree.tests.ts`:148, 376-385); the walk
photographs to its end, so a walk that passed the 25 minutes on the way
would photograph another state than the one that a file is named for, with
no check failing.

- Before each group of entries that depend on the window (P5), a group being
  the entries of one place, the walk reads through the scripts when the
  Clusters of the fixtures were created, as the session of the tree does.
- If the group cannot end inside the window, by the time that the slowest
  group has taken so far, none of its entries is opened: each is `not run`,
  "the fixtures are past their window", and never photographed. The entries
  that do not depend on the window, such as an address with no Cluster,
  still run. The run is then incomplete (P16).
- In the suite of a pull request, which has no report, such a group fails
  its case, naming the window, as the session of the tree fails (P4).
- The walk of one theme on the cluster of the definitions no longer fits the
  window since the entries of SPEC-0013, so it has two laps in its one
  session, each after an apply of its own: the places before that of the page
  of the Machines, then the others. Between them the session makes the check
  of "Safety" of the first lap, disconnects the cluster, asks the scripts for
  the apply, and opens the cluster again. When that apply fails, the entries
  of the second lap are `not run`, with why (P16). It was to be split in two
  invocations, which would have changed the command, its records, its report
  and the steps of the workflows ("Notes and deviations"); no other rule
  changes.

On the demo cluster nothing is applied, and its Clusters may still move
when `pnpm demo:up` ends: it ends when the first reports `Available` `True`
(TRY-IT.md:47-48), `freelens-capi-mp` is Degraded only while the project
writes its `Available` as `True`, and the activities are in flight while a
Cluster is provisioning (TRY-IT.md:102-106). `freelens-capi-mp` is never
Idle: its activity stays Provisioning, and from about four minutes after
`pnpm demo:up` ends it is Remediating Blocked too, since its control plane
of one replica cannot be remediated (F12). So, once for each Cluster of the
demo in each walk, before the first entry that opens it, the walk waits for
its health alone, read in its row of the page: `freelens-capi-md` Healthy
and `freelens-capi-mp` Degraded, for five minutes at most, the limit of the
sessions of R11 (TESTING.md:554-556). Then it opens the Cluster in the
state that it found, and says which: the report gives the health and the
activities of each, under "Measured", beside what TRY-IT.md describes
(P14). A Cluster that did not reach its health in the limit is no failed
check: the checks of the walk do not depend on its state, the file is named
for the Cluster and not for a state (P12), and the sessions of R11 are where
a view that disagrees with the project fails.

### The views and their states

**P7.** The walk opens every view of M1 in every state that reading alone
reaches: on the demo cluster what the demo holds, and on the cluster of the
definitions what exists only as a fixture, or as an address.

| Place                                                                                   | On the demo cluster                                                                                                                                                                                      | On the cluster of the definitions                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The entries of the sidebar, "Cluster API", with its icon, and its child (SPEC-0004, P4) | The sidebar of the cluster with the entry expanded                                                                                                                                                       | None                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| The page of the Clusters, `clusters` (SPEC-0004, "The list")                            | The namespace `default`: `freelens-capi-md` and `freelens-capi-mp`, each in the state that P6 waits for (TRY-IT.md:96-111)                                                                               | The namespaces of every state selected, one Cluster for each state (TRY-IT.md:149-164), the nine Kamaji states among them (SPEC-0028, P1, P19); Empty, with the filter on a namespace that holds no Cluster, which the session finds by reading; a search that matches nothing                                                                                                                                                                                                                         |
| The details of a Cluster, the drawer of that page (SPEC-0004, "The details")            | Both Clusters (TRY-IT.md:112-123)                                                                                                                                                                        | The Cluster of every state; the address of a Cluster that is not found, and an address that names no Cluster (SPEC-0004, "The states that are not the happy one")                                                                                                                                                                                                                                                                                                                                      |
| The panel in the details of the host, registered for `Cluster` (SPEC-0004, P16)         | Both Clusters, from the list of the host for `clusters.cluster.x-k8s.io` (TRY-IT.md:124-129), which `hostLists` opens ("What the pass reuses")                                                           | The Clusters of `healthy`, of `deleting` and of `kamaji-healthy`, the last for the row Tenant, which SPEC-0028 puts in the panel too (SPEC-0028, P17)                                                                                                                                                                                                                                                                                                                                                  |
| The page of the tree of a Cluster, `cluster-tree` (SPEC-0005)                           | The tree of each Cluster, as it opens and with every node expanded (TRY-IT.md:171-189); on `freelens-capi-md` also the search with words that match, with its count, and the refresh (TRY-IT.md:196-199) | The tree of the Cluster of every state, as it opens; those of `rolling-out`, `deleting` and `no-status` also with every node expanded, from their top, as SPEC-0005 photographed them; a search that matches nothing; the page with no Cluster named, an address with no Cluster, and a Cluster that is not found (SPEC-0005, P19)                                                                                                                                                                     |
| The details of a node, the drawer of the tree (SPEC-0005, P17)                          | Every node of both trees, checked; one node of each kind in each tree photographed (P12)                                                                                                                 | What the demo does not hold, and what SPEC-0005 photographed: a Machine of `rolling-out` (SPEC-0005, "Manual verification"); the IPAddressClaim of `no-status` and its address (TRY-IT.md:215-219); a node that is not found of `deleting`; a Machine of `remediation`; the control plane of `kamaji-healthy`, with its row Tenant as text once the third part of SPEC-0028 is on `main` (SPEC-0028, P17); the details of a node that is not in the tree, and an address with no node (SPEC-0005, P19) |
| The overview of a management cluster (SPEC-0006, approved, not implemented yet)         | Its page and its parts, from the pull request of P17                                                                                                                                                     | The same                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

Proposed, where the specs of the views name the states and not which of
them a pass opens: the panel is opened on `healthy`, on `deleting` and on
`kamaji-healthy`, a Cluster with every part, one whose parts are going and
one with a control plane of another provider, and the details of a node on
the kinds and the states that the demo does not hold. The page of the
Clusters, its details and the tree are opened on every state.

No screenshot that an approved spec asks is lost. The session of the tree
takes nine today (R3), and the walk takes each of them, the details of a
Machine of `rolling-out` and the trees from their top included (P12), under
the command, which the second pull request brings; that session stops
photographing in the same pull request, and not before (P8).

SPEC-0028 left to this spec whether the pass runs on the cluster of the
definitions too, where the review looks at the Kamaji Clusters (SPEC-0028,
P19). It does, for every state of the fixtures and not for those of Kamaji
alone: the demo holds two Clusters, one Healthy and one Degraded, and every
other state that the views tell apart exists as a fixture alone
(TRY-IT.md:149-153).

The states that no walk opens, which the catalog lists with their proof, and
the report under its checks (P14):

| State                                                                | Why reading alone does not reach it                                                  | What proves it                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Restricted and Partial, on the page of the Clusters and on the tree  | They need a second identity, which a session makes on the cluster of the definitions | The restricted session, run beside the walk (P8)                                                                                                                                                                                                                                                                                                                                                      |
| The row Tenant as a link, with the details of the host of the tenant | It needs the Kamaji extension installed beside this one                              | The session of the two extensions (SPEC-0028, P18), on `main` at `97458e4`, run beside the walk (P8)                                                                                                                                                                                                                                                                                                  |
| Checking                                                             | It lasts a moment                                                                    | The unit cases of the pages (src/renderer/pages/clusters-page-v1beta2.test.tsx:957; src/renderer/pages/cluster-tree-page.test.tsx:344)                                                                                                                                                                                                                                                                |
| Loading                                                              | It lasts a moment                                                                    | The unit cases of the spinner: in the place of the marks whose inputs are still loading (src/renderer/pages/clusters-page-v1beta2.test.tsx:365), in the place of the tree until its first load has ended (src/renderer/pages/cluster-tree-page.test.tsx:377), and in the details while the Clusters of their namespace are not read (src/renderer/details/cluster-details-v1beta2.test.tsx:418, 1320) |
| Not installed, and an older Cluster API                              | Both clusters of the pass serve Clusters at `v1beta2`                                | The unit cases of Checking, which are titled for these two also. A cluster without Cluster API enters the pass if a later spec gives the test environment one (P17)                                                                                                                                                                                                                                   |
| Failed, a refresh that failed, Stale, Not followed                   | They need an API server that fails, or a list that is not followed                   | The unit cases and the sessions of their specs (SPEC-0004, "Tests"; SPEC-0005, "Tests")                                                                                                                                                                                                                                                                                                               |
| A render error                                                       | It needs a defect                                                                    | The cases of the error boundary (src/renderer/index.test.tsx:115, 173, 210)                                                                                                                                                                                                                                                                                                                           |

A proof is a test file and a case that the file holds, or it is pending:
a session that an approved spec gives and that is not on `main` yet. A unit
case fails on a file or a case that is not there, and on a proof that is
still listed as pending once its file exists ("Tests").

**P8.** Proposed: the full pass runs four sessions of the views beside the
walk, as they are, each in an invocation of its own and in the order of P2,
and each of their cases becomes a row of the report under its own name
(P14):

- on the demo cluster, the two sessions of R11: they are the fourth step of
  the kit, what the views say against what the tool of the project says (kit,
  `docs/testing.md`, "Domain correctness"), and they write nothing;
- on the cluster of the definitions, the restricted session, for Restricted
  and Partial. It gains the screenshots of those two states on the page of
  the Clusters, next to those of the tree that it takes today (R3). It writes
  its second identity to that cluster, through the scripts, and deletes it,
  and it writes the kubeconfig of that identity, with its token, in the
  folder that the profile syncs (TESTING.md:983-1003, 1016-1024);
- on the cluster of the definitions, the session of the two extensions of
  SPEC-0028, P18, for the row Tenant as a link. It
  keeps the screenshots that SPEC-0028 gives it, of the row Tenant as a link
  and of the details of the host of the tenant (SPEC-0028, "Manual
  verification"), under its own names. It installs the Kamaji extension in
  the application, from a package that the scripts download, and it sets a
  label on the TenantControlPlane of `kamaji-healthy`, an object of the
  fixtures, with kubectl, and removes it (SPEC-0028, P18): "Safety" lists
  both.

`--walk-only` leaves them out, and the report then says of each of their
rows that it was not run (P14). The command reads the outcome of every case
from the file of the reporter of the pass (P16). The reasons, and what
stays out:

- These sessions exist, hold their own safety rules, and reach what the walk
  cannot. Running them is reuse; a second way to a second identity would be a
  rebuild.
- The session of the tree is not among them. Every screenshot that it takes
  today is of a state that reading reaches (R3), and the walk takes every one
  of them under the command (P7), so the session stops photographing in the
  second pull request, which brings the command, and not before: one file
  has one source, and between the first pull request and the second the
  session still takes its nine. It keeps every check and its own planted
  runs, and the case of the theme and the screenshot of the window move, in
  the first pull request, to a helper that it shares with the walk and the
  restricted session (P1). SPEC-0005 gave the session its screenshots
  "until the pass before the review of M1 runs it" (SPEC-0005, "Manual
  verification").
- The session of S6 is not among them either: it writes a label on
  `freelens-capi-md` (TESTING.md:587-591), and the pass never writes to the
  demo cluster ("Safety").
- No session that the command runs registers a planted case: a unit case
  reads the files that the command names and fails on one that registers a
  case on a variable of a planted run ("Seen failing"). At `97458e4` one
  does: the session of the two extensions registers its planted read of the
  Secrets as a case of its own, on `TEST_PLANT_SECRET_READ`
  (clusters-kamaji.tests.ts:651-658), and plants the read of the
  TenantControlPlanes as a branch inside the case of its step 6, on
  `TEST_PLANT_TENANT_READ` (:621-629). Proposed: the first pull request
  makes the first a branch inside the case of step 7, which it plants for,
  as the second is ("Changes to the approved specs"), so that a normal run
  registers no planted case and skips nothing; a case registered and not
  run would be a skip, exit 2 (P16). The reason for changing the session
  over a rule of the reporter: a rule that left such a case out of the rows
  would hide a skip, which the reporter cannot tell from a session that
  lost its environment. The other three sessions that the command runs
  register none (clusters-restricted.tests.ts, clusters-real.tests.ts and
  cluster-tree-real.tests.ts at `97458e4`: no `runIf` and no `skipIf` but
  the `describe.skipIf` of each). The sessions of the page of the Clusters
  and of the tree register such cases (clusters.tests.ts:1700;
  cluster-tree.tests.ts:1592), and two more each at `97458e4`, from the third
  pull request of SPEC-0028; the command runs neither.

### What "checked" means

A check is one sentence that names the place and the rule (kit,
`templates/pre-review-report.md`, "Rules"), and a walk reports every check
that failed, not the first alone (kit, `docs/testing.md`, "Checks worth
trusting"): a failed check is recorded with what was expected and what was
found, the walk goes on to the next entry, and its case fails at its end.
Every wait is for the expected content, never for a fixed time, and a hover
or a click waits until the host has applied the input before it: the search
of a list of the host filters a moment after its input changes (kit,
`docs/testing.md`, "Checks worth trusting"; SPEC-0004, "Notes and
deviations").

Proposed: a check counts what it read. Each check is two parts: a reader,
which takes cells, rows, links, marks or controls from the page, and a
function with no effect, which judges what the reader gave it. The record of
a check holds how many elements its reader read, and on an entry that the
catalog gives a rule, a reader that read none is a failed check, "nothing
read". The reason: every rule of P10 is of the form "no cell is ...", and a
reader that finds no cell would hold on any page; the unit cases try the
functions on boxes and texts made by hand, and never the readers ("Seen
failing").

**P9.** On every entry, the walk checks five things.

| Check                                  | Rule                                                                                                                                                                                                                   | How it is read                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No error of the page                   | No error in either process while the entry is open (kit, `docs/testing.md`, "Layers")                                                                                                                                  | The errors of the session (`integration/__tests__/extension-helpers.ts`:107-141). An expected one is left out narrowly (kit, `docs/testing.md`, "Checks worth trusting"): the refusals that the entry names, and the repeated key that the list of the host logs for a custom resource with no details panel open (`integration/__tests__/extension-helpers.ts`:72-88; TESTING.md:638-646)                                                                                                                                                                                                                                   |
| No failed request that is not expected | A view reads its state from the status of an answer (kit, `docs/design.md`, "States that are not the happy one"), so an answer that failed and that no entry expects is a defect or a failure of the environment (P16) | Every response to a request of the frame to the API of the cluster with a status of 400 or more, against `expects` (`integration/__tests__/expected-refusals.ts`:22-48). The walk is an administrator on both clusters, so an entry expects none unless it says so; a frame open for 25 minutes gets none from the watches that the host starts again (F13). A request that Chromium reports as `net::ERR_ABORTED` is no failed request: the host ends every watch at its timeout and at each change of page or filter (F13). The GET answered 404 of the details of the host for an object that does not exist is one (F17) |
| The parts present                      | The parts that its spec gives the place                                                                                                                                                                                | Each part of the entry found once, by its role and its name. For a list, the titles of its columns in their order: for the page of the Clusters those of R14, for the tree those that its session reads (`integration/__tests__/cluster-tree.tests.ts`:150-151)                                                                                                                                                                                                                                                                                                                                                              |
| The theme applied                      | The walk is in the theme that it was given                                                                                                                                                                             | The case of R4, which reads H4, in both frames, once for each walk. In the suite of a pull request, whose profile sets no theme, it reads and logs the theme and the variant that the frame shows, and asserts neither (F2)                                                                                                                                                                                                                                                                                                                                                                                                  |
| No write                               | No frame sends a request that is not a GET, on any path of the host of the frame, but the one request of the metrics of the host, `POST /api/metrics` (H10; F15)                                                       | "Safety", the second proof                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

**P10.** On the entries that each rule applies to, the walk asserts the
rules of the kit that a page shows (kit, `docs/review.md`, "The pre-review
pass"; `docs/design.md`).

| Rule                                                                                                                                                                                                                                        | Entries                                                                                                                           | How it is read                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A reference to an object is a link, or plain text when its target does not exist, and never a link that fails; every link navigates without a load error                                                                                    | The details of a Cluster, the panel and the details of a node, on the demo cluster and on `healthy` and `deleting`                | Every reference of the details, told from any other control as "A reference", below, says, is followed; the walk asserts that what opened is the object that the reference named and that no state of an object that is not found shows; then it comes back                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| No link is nested in a link                                                                                                                                                                                                                 | Every entry                                                                                                                       | No `a` and no `button` inside an `a` or a `button`, in the subtree of the extension                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| No cell of a column of a list is empty: a missing value says so                                                                                                                                                                             | The page of the Clusters, the tree                                                                                                | The cells of the columns of each list, named by their ids or their titles, of every row of the list, as "The cells of a list", below, says: their text, or the accessible name of a cell that holds an icon alone                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| No row of the details is empty: an optional row is hidden, and a value that has to show as absent says "N/A" (kit, `docs/design.md`, "Details")                                                                                             | The details of a Cluster, the panel, the details of a node                                                                        | The value of every row                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Quantities are humanized, never raw runs of digits                                                                                                                                                                                          | Every entry                                                                                                                       | No word of a cell or of a value is raw, as "A raw run of digits", below, defines it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| The columns of a list can be resized                                                                                                                                                                                                        | The page of the Clusters, the one list of the host among the views (SPEC-0004, "The list"), on one entry, under the command alone | "The resize of a column", below: after every screenshot of its entry the edge of the head of a column is dragged, the widths read before and after, and every column that the storage then holds for the table given back (F8)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| A filter that matches nothing shows the empty state of the host, not a blank area (kit, `docs/review.md`, "The pre-review pass")                                                                                                            | The page of the Clusters; the search of the tree                                                                                  | A search for a word that no row holds. In the list of the host: the element that the host renders for a list with no item, with its words "No items found." (freelens:content.tsx:457-479). In the tree, which is a view of the extension: no row, and the sentence that its spec gives a search with no match (SPEC-0005, P15)                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| A cell is one line, and the parts of a cell stand apart (kit, `docs/design.md`, "Lists")                                                                                                                                                    | The page of the Clusters, the tree                                                                                                | `lineProblems` and `partsProblems`, at 2 pixels (`integration/__tests__/tree-checks.ts`:139, 172, 178), on the cells that the reader of each list gives them ("What the pass reuses")                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| A long value is truncated, and has a tooltip (kit, `docs/design.md`, "Lists")                                                                                                                                                               | The page of the Clusters, the tree, at the small size of P12                                                                      | Every cell whose content is wider than its box has a tooltip that is not empty (`integration/__tests__/tree-page.ts`:313). What a tooltip says is its view's: that of a name is the name and the role, that of the replicas a line for each counter (`integration/__tests__/cluster-tree.tests.ts`:517-525, 668-670), and the sessions of the views assert it. Whether it carries the value whole is under "For human judgment"                                                                                                                                                                                                                                                                                                                                       |
| Rows and their parts do not overlap (kit, `docs/design.md`, "How it is enforced"), and a view holds at a small and at a large window, with nothing that overflows it (kit, `docs/design.md`, "Interaction and performance", "Ad hoc views") | Every entry, at every size that the walk takes (P12)                                                                              | The boxes of the cells of a row, of the label and of the value of a row of the details, and of the parts of a header do not intersect. The document of the frame has no horizontal scroll at any size, nor the list of the tree at 1280 and above. At 1024 the list of the tree scrolls sideways by the minimum widths of its columns, by the design of SPEC-0005, so the rule does not apply to it there, and its overflow in pixels is written under "Measured" (F16)                                                                                                                                                                                                                                                                                               |
| No color is authored by the extension: a state takes the token of its tone (kit, `docs/design.md`, "Status", "Theme"; SPEC-0004, P21)                                                                                                       | Every entry with a mark, in every theme                                                                                           | In the forms of F5: the border of a mark, `rgb()`, equals the token of its tone read through an element made for it in the same frame; the background of a mark of a mixed tone, `color(srgb r g b / a)`, has the channels of that token, times 255, and the alpha 0.2, and that of a mark of the tone of Unknown is the token itself; the word, `rgb()`, equals the color that the element that holds the mark computes, `--textColorPrimary` in a list and in the tree and `--drawerItemValueColor` in a value of the details (H9; F5, F9). No row of the views is selected, and a hovered row changes its background alone (F9). `src/renderer/styles.test.ts:93` already fails on a color written in a stylesheet; this check is the same rule seen in each theme |

Proposed, where the kit gives a rule and no measure, or no way to read it:

- **A reference.** The views draw a reference to an object in one of two
  ways, and plain text is the third (R13). A link to the details of the
  host is the `a` with an `href` that `MaybeLink` of the host draws. What
  opens something of the extension is the `button` that `TextButton` draws,
  the one `button` that the details render. Proposed: `TextButton` says
  what it opens in an attribute, `data-capi-opens`, as the name of a row
  already says its Cluster in `data-capi-cluster` (R13): `cluster` with the
  address of the details, `node` with the id of the node, `tree` with the
  address of the Cluster, or `page`. It changes nothing that a view shows.
  So a reference is an `a` with an `href`, or a `button` with that
  attribute, in the subtree of the details of the extension, or, for the
  panel, in the subtree of the panel alone, and not in the rest of the
  details of the host, which hold links of the host; no other control is
  one, not the close icon, a sort, an expander or the refresh.
- **What opened.** For an `a`: the details of the host, over those of the
  extension, their title ending in the name that the link shows, and the
  parameter of the address for the details of the host equal to that of
  the `href`, as the session of the tree reads them for a DevMachine
  (`integration/__tests__/cluster-tree.tests.ts`:938-957). For `cluster`: the
  details of the extension, titled "Cluster: <name>", with the parameter
  `details` of the page at the address named. For `node`: the page of the
  tree with the details of that node, the parameter `details` at its id
  and its row in the tree. For `tree`: the page of the tree of that
  Cluster, by its title. And in every case none of the states of an object
  that is not found, each by the test id that the sessions read (R13):
  `capi-details-not-found`, `capi-details-not-read`, `capi-details-invalid`,
  `capi-tree-not-found`, `capi-tree-details-absent` and
  `capi-tree-details-invalid`; and, for an `a`, none of the states of an
  object not found of the details of the host: a title that is empty, the
  words "Resource loading has failed:" with "not found", and a GET of the
  frame answered 404, which is also a failed request of P9 (F17). The
  reason: a link of the extension to an object that does not exist opens a
  state of the page, with no error and no failed request, since the views
  find absence by reading lists
  (`integration/__tests__/cluster-tree.tests.ts`:1014-1046). "No error" would
  pass on the very defect that the rule names.
- **Which entries.** The references are followed on the demo cluster and on
  two states of the fixtures, `healthy`, where every target exists, and
  `deleting`, where some do not (TRY-IT.md:215-217) and must be text:
  every reference of every state would be the same doors again.
- **The cells of a list.** On the page of the Clusters the rule reads the cells
  of its ten columns, those of the domain and those of state
  (src/renderer/pages/clusters-page-v1beta2.tsx:90), by their place under the
  heads with the ids `name`, `namespace`, `control-plane`, `workers`, `version`,
  `cluster-class`, `activity`, `condition`, `status` and `age` (R14). It never
  reads the cell of the menu, which the page keeps empty on purpose so that the
  rows line up with the header, nor a cell of the selection, which the page does
  not have (R14): the rule holds on `main` as the session asserts the page
  today. In the tree it reads the seven columns of its session
  (`integration/__tests__/cluster-tree.tests.ts`:150-151), where no cell is
  empty (src/common/views/tree-cells.ts:8-9).
- **Every row, not those in view.** Both lists draw only the rows in their
  window. The reader scrolls each list from its top to its end and reads every
  row as it is drawn, as the session of the tree reads every row of a tree
  (`integration/__tests__/tree-page.ts`:210-211;
  `integration/__tests__/cluster-tree.tests.ts`:497-499), and the check fails
  when the rows that it read are fewer than the list has. Proposed: on the page
  of the Clusters the count is the one that the header of the list of the host
  states, the number of "N items", or the first number of "Filtered: N / M" when
  a filter is on (freelens:header.tsx:56-69). The tree states none
  (src/renderer/pages/cluster-tree-page.tsx:1030-1038), and its session compares
  its rows with an outline written for each state of the fixtures
  (`integration/__tests__/cluster-tree.tests.ts`:497-505), which the demo does
  not have. So on the tree the reader scrolls by less than its height, and the
  check fails when a window of rows shares no row with the one before it, or
  when the last row that it read is not the one drawn last with the list at its
  end; the number of rows read is written in the record. It then scrolls back to
  the top.
- **A raw run of digits.** The text of a cell or of a value is split at
  white space. A word is raw when it is six digits or more and nothing
  else, or six digits or more followed by letters alone, a unit: `1234567`
  and `1234567s` are raw. A word that holds digits among letters, hyphens,
  dots or colons is not: a name, a version, a digest, an address, a time
  of day. No count that a view of M1 shows on these clusters reaches six
  digits, and a time in seconds or a size in bytes does.
- **The resize of a column.** A drag of the edge of a column changes the
  width of every other column and, at its end, the host saves the widths of
  the table in its storage, by the id of the table and of the column, and
  loads them again at the next mount (H7). The page of the Clusters gives
  its list an id (R14), so a width that the walk left would be in every
  later screenshot of that page and in front of every later session. So
  the check runs on one entry of the page, after the last screenshot of
  that entry at every size. It reads the widths of every column, drags one
  edge through the protocol, and reads that the width of that column
  changed (F8). The end of the drag saves every column of the table, all
  ten, those whose width did not change too, and the reset of the host, a
  double click on an edge, drops one column alone (H7; F8). So the walk
  gives back every column that the storage then holds for the table, each
  by its own reset: all ten after any drag. Then it reads that every width
  is the one read before the drag, to a tenth of a pixel, and that the
  storage holds no width of the walk, which it proves by reading the file
  of the storage, `<user data>/lens-local-storage/<id of the cluster>.json`,
  from the user data directory that the application reported (P2) and the
  id of the cluster that its catalog gives: the entry
  `clusterApiClustersTable` of the key `column-resizes` is `{}` (F8). A
  width that does not come back, or a storage that is not `{}`, is a
  failure of the environment, and the walk ends (P16): no session after it
  is given a resized list.
- **Not in the suite of a pull request.** There the walk shares one
  application and one profile with the session of the Clusters and the
  restricted session, in an order that Vitest picks (R15), and those
  sessions measure the cells of that list. So the resize runs under the
  command alone, where the walk runs first and the profile goes at the end
  of its theme (P2): a pull request never leaves a session a list that
  another session dragged. It is the one check of the walk that the suite
  leaves out.
- **Overlap.** Two boxes overlap when they share more than a pixel, since
  the boxes that a page gives are rounded.

"Where it can be measured" is the limit of the two rules on text: a script
reads boxes and widths. It does not read whether a word that fits is the
right word, or whether a line that is cut can still be understood: that is
under "For human judgment" (P14).

**P11.** Proposed: the contrast, and the keyboard.

The kit asks no contrast ratio: no document and no template of the kit names
one. It asks that words and icons carry the meaning without the color (kit,
`docs/design.md`, "Status"), which a mark of the extension does by its word.
So the pass fails on no ratio of its own making, and measures one thing: the
word of a mark, in the color that it inherits where it stands (H9), on the
background of the mark. For every tone but one that background is made by
the extension, a `color-mix` over the token of the tone (SPEC-0004, P21;
src/renderer/components/marks.module.scss:32-35). For the tone of Unknown
it is the token itself, the background that the host gives every badge
(src/renderer/components/marks.module.scss:37-39; SPEC-0004, P21): there
the ratio is the theme's own, and no doing of the extension.

- In every theme the pass computes the ratio for every mark that it opens,
  its background, which the frame gives uncomposed as
  `color(srgb r g b / 0.2)` (F5), composed by the script over the
  background of the element under the mark, and writes the lowest of each
  theme in the report, under "Measured", with the mark and the entry that
  gave it (P14).
- In `high-contrast` it fails on a mark of a mixed tone whose ratio is
  under 7 to 1: that theme states that its text is at the WCAG AAA contrast
  (H5), and a background of the extension that broke it would break what
  its user chose the theme for.
- A mark of the tone of Unknown is measured and never failed: its ratio is
  written apart, under "Measured", as a ratio of the theme. A contrast that
  is low on a token of the host alone is said to the maintainer as of the
  theme, and is no failed check of a view.

The reason for measuring more than the kit asks: SPEC-0004 chose the form of
a mark from contrasts computed by hand on the dark variant of the default
theme (SPEC-0004, P21), and nothing has computed the contrast of a mark as
it is drawn, in any theme, since.

The keyboard path follows "Controls are reachable and operable from the
keyboard. Focus is visible and comes back after a dialog" (kit,
`docs/design.md`, "Interaction and performance"), on one entry of each
place on the demo cluster, in every theme, since a ring of focus is a
color. It is checked on the controls of the extension, those that the
extension renders and styles, each read where the view draws its focus,
and on no other:

| Place                                                      | The controls of the extension                                        | Where the view draws the focus                                                                                                                                                                                                     |
| ---------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The page of the Clusters                                   | The name of each row                                                 | On the `button` in the cell `capi-cluster-name` itself, `outline: 2px solid` in `--primary` (src/renderer/pages/clusters-page-v1beta2.tsx:629-640; src/renderer/pages/clusters-page.module.scss:148; F10)                          |
| The details of a Cluster, the panel, the details of a node | The `TextButton` of the details, the `button` of "A reference" (P10) | On that `button` itself (src/renderer/details/cluster-details.module.scss:45; src/renderer/styles.test.ts:163-173)                                                                                                                 |
| The page of the tree                                       | The tree, one stop                                                   | Not on the element `capi-tree`, which holds the focus (role `treegrid`, `tabIndex` 0), but on the row of its active node (src/renderer/pages/cluster-tree-page.tsx:1031-1038; src/renderer/pages/cluster-tree.module.scss:183-189) |

- Tab, pressed from the first element of the page until the focus leaves
  the frame of the cluster, stops on each of those controls that is not
  disabled. The tree is one stop: its keys are those of SPEC-0005, P18,
  which its session checks and the pass does not repeat; the names and the
  expanders of its rows take no Tab, by that rule.
- Each of those controls, with the focus, shows it where the table says:
  an outline that is drawn, in the token of the theme that the views give
  it (SPEC-0004, "Notes and deviations"; src/renderer/styles.test.ts:163-168),
  read in the forms of F5, on the element itself for a name and a
  `TextButton`, and on the row of the active node for the tree.
- Enter on the name of a row opens its details; Escape closes them, and the
  focus is back on the name that opened them (SPEC-0004, P15). In the tree,
  Escape closes the details of a node and the focus is back on the element
  of the tree (SPEC-0005, P17, P18).

The controls of the host inside a view are left to the host: the filter of
namespaces, the search and the heads of the columns of the page of the
Clusters, the list layout of the host; the search and the refresh of the
tree, which are the `SearchInput` and the `Icon` of the host
(src/renderer/pages/cluster-tree-page.tsx:113-119, 605-627); and every `a`
of a reference, which the `MaybeLink` of the host draws
(src/renderer/details/object-details.tsx:43, 290-292;
src/renderer/details/cluster-details-v1beta2.tsx:198, 556). The host takes
the outline away from every element (freelens:app.scss:64-75) and shows the
focus of its controls in forms of its own, none an outline: a ring on the
control of a select, a line under a search, a shadow on an icon
(freelens:select.scss:44-46; freelens:input.scss:21-25;
freelens:icon.scss:129-131; F10). The walk records where Tab stops among
them and how each shows its focus, as found, and the report writes it under
"Measured" (P14); no check of the pass fails on them, and the eye judges
them at the review. Whether the focus that the host draws on a link of the
details is enough is said to the maintainer there, and if it is a defect
of the views, it is fixed first, through the loop ("The plan of the pull
requests"). Where Tab stops in the page of the Clusters, and how the host
draws each focus there, is F10; the keyboard path runs on the demo cluster,
in the second pull request.

That the extension adds no global key binding, and that a view stays
coherent when the user zooms, the walk does not check: the zoom is an item
of the menu of the application
(freelens:zoom/register-injectables.ts:10-13), which belongs to the main
process, where the protocol does not reach (AGENTS.md:1681-1682). Both are
under "For human judgment".

### What "photographed" means

**P12.** Proposed: which screenshots, at which sizes, under which names.

- **Of what.** Of the root window, as the sessions take theirs today (R3):
  the sidebar and the frame of the cluster, what the maintainer sees.
- **When.** Once the parts of the entry are there and its waits have ended,
  and before every check that changes what the page shows: a hover, a
  search, a scroll of a list, a link that is followed, the keyboard path
  and the resize of a column all run after the last screenshot of their
  entry. What is fixed for a screenshot: the pointer away from the rows, no
  tooltip open, and every list at its top, as the session of the tree
  scrolls a tree to its top before it photographs it
  (`integration/__tests__/cluster-tree.tests.ts`:511-512; SPEC-0005, "Manual
  verification"). Every element that scrolls inside the page of the
  extension is reset and read back, as the page is, not the page and its
  ancestors alone; and the focus is taken off the page in each frame that
  shows, and no element shows a focus outline (`:focus-visible`), read back:
  a screenshot is a page at rest, with no ring that a step before it left,
  the keyboard path, the expansion of the tree or the selected row of the
  tree. The frame of a cluster keeps the focus of the window, so that a key
  that a session presses after a screenshot still reaches it; its own focus
  is taken off when it is read (`settle` of
  `integration/__tests__/theme-shots.ts`). What does not hold after three
  seconds is a failure of the environment of the walk and a failed case of
  a session.
- **What a screenshot keeps in view.** A screenshot of an entry or of a
  session whose state the page tells below the fold scrolls the element
  that tells it into view, keeps that scroll, and reads back that the page
  draws that element from its top to its bottom, on every one of five
  vertical lines spread across the part of it that lies inside the window
  and inside the clips of its ancestors, never across its whole box, which
  can reach under the sidebar of the frame past the edge of the list that
  clips it (`elementsFromPoint` at its top and at its bottom). Every point
  lies 2 px inside that part on each side, never 1 px: the edges 2 px inside
  the top and the bottom of the element, the lines from 2 px inside the left
  to 2 px inside the right of their part, since Chromium gives at a point
  every element whose box meets the square of one pixel from it, [x, x + 1)
  by [y, y + 1), and a point 1 px inside the bottom of a box that ends a
  fraction of a pixel past the edge of what clips it reads what lies under
  that edge; that part, under 4 px, is empty, and not inside the window. Each of those points is read first against the part of the
  window where the element can show, the window cut by each ancestor that
  clips it: a point outside it is not inside the window,
  whatever the page draws there, as where the `main` of the tab layout of
  the host clips the page under the strip of the tabs and its margin. An
  ancestor does not clip an element out of its flow, as that `main` does not
  clip the drawer of the details, which reaches past its bottom, over the dock.
  A point inside that part that the page draws with another element is covered
  by that element, a notification at the top right of the window or anything
  fixed or sticky above it, which counts as outside the window too. What
  the page draws at a point is the first element of the stack there that
  draws something, read on its computed style and never on a class or a
  name of the host: a background color that is not transparent or a
  background image, a border, an outline, a shadow, or text, an image, an
  SVG, a canvas or a video of its own; the element kept, an element inside
  it and an element that holds it end the search whether they draw or not.
  An element that draws nothing lets the point through to the element
  under it, as the areas of the host that take the pointer to resize the
  sidebar of the frame and the drawer of the details do, each 12 px wide
  over the edge of what it resizes, over the two ends of the row of the
  selected node. The words of a failure name the element and, for a cover,
  what the page draws over it. The scrollers that
  hold it keep their scroll, and every other is reset. The details of a
  node are the one page that brings the element into view itself, the
  selected node, as they open; there the list of the tree keeps that
  scroll, and the row of the selected node is read back the same way, by
  the part of it beside the drawer of the details, which covers its right
  part by design: the five lines are spread over that part, which must not
  be empty. An element taller than the window never shows to its bottom,
  so a screenshot keeps the head of what it shows, the toolbar of a list
  or the heading of a part, at the top of the window of the page, the top
  of the `main` of the tab layout of the host, under the strip of the tabs
  and its margin, which nothing covers and which clips the page above it.
  Every screenshot that keeps a scroll, with
  the element that it shows:

  | Screenshot                                                                                                                              | The element that it shows                                                                                                                         | Brought into view by                             |
  | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
  | `node-details-<state>-<kind>.png`, of a node that the walk selects (31 entries)                                                         | The row of the selected node, `[data-testid="capi-tree"] [role="row"][aria-selected="true"]`                                                      | The page of the tree, as the details open        |
  | `overview-no-match.png`                                                                                                                 | The toolbar of the list, with the words searched and its count, `.ItemListLayout > .header` of the overview, the empty state of the list under it | The walk, to the top of the window               |
  | `overview-every-state-list.png`, `overview-demo-list.png`, `overview-holds-machine-list.png`                                            | The list of the Clusters that need a look from its toolbar, `.ItemListLayout > .header` of the overview                                           | The walk, to the top of the window               |
  | `restricted-clusters-restricted.png`                                                                                                    | The notice that the case waits for, `capi-notice-list-restricted`, the mark not counted                                                           | The restricted session, as little as it needs    |
  | `restricted-overview-definitions-refused.png`, `restricted-overview-inventory-refused.png`, `restricted-overview-providers-refused.png` | The part of the providers from its heading, `[data-testid="capi-overview-providers"] > h6`                                                        | The restricted session, to the top of the window |
  | `restricted-events-refused.png`, `restricted-events-not-followed.png`                                                                   | The notice of the section Events of the details of a Machine, `capi-events-notice` (SPEC-0017)                                                    | The restricted session, as little as it needs    |
  | `kamaji-tenant-link.png`                                                                                                                | The row Tenant of the details, `capi-details-tenant`                                                                                              | The session of the two extensions                |

  The walk takes them from the catalog (`keep` of a screenshot), and the
  restricted session from `SHOTS_KEPT_IN_VIEW` of
  `integration/__tests__/restricted-access.ts`.
- **Which entries.** Every entry of P7, in every theme of P3. One departure
  from the kit, which asks a screenshot of the details of every object of
  the demo cluster: the walk opens and checks the details of every node of
  both trees of the demo, and photographs one node of each kind in each
  tree: the object of that kind that belongs to the control plane, by its
  role in the tree (`nodeByRole` of the catalog), the node under the node
  of the control plane or the one that bears its name, its
  MachineHealthCheck, which the topology names after the object that it
  checks; of a kind of which the control plane has no object, the first of
  its kind in the order of the tree, which each tree of the demo holds
  once. So two runs and two themes photograph the same object: the order
  of the tree among the objects of one kind is that of their names, whose
  random suffix differs from one demo cluster to the next, and the
  shortest name is, in the tree of `freelens-capi-mp`, that of an object
  of its MachinePool. On the cluster of the definitions,
  whose fixtures keep their names, the details of a node take the first of
  its kind in the order of the tree. Two nodes of one kind have the
  same parts, and a screenshot is there to be looked at (kit,
  `docs/testing.md`, "What runs when"). The overview is photographed at
  its top and, in a screenshot of its own, at its list, on the cluster of
  the definitions and on the demo cluster, and with the filter of the
  Clusters that hold a Machine, as the check of the themes of SPEC-0006
  photographed it.
- **Which sizes.** 1280 by 900 for every entry, the size that the sessions
  of the tree give the window (R6). For the pages alone, the page of the
  Clusters and the tree, also 1024 by 900, the small size of the session of
  the tree (R6), and 1920 by 1080, a large one, since "a view holds at a
  small and at a large desktop window" (kit, `docs/design.md`, "Interaction
  and performance"). A layout does not follow a theme, so these two are
  taken once for each cluster, and `--sizes` says in which walk (P2): by
  default the first form takes them in the first theme of its run, and the
  second form takes the size of 1280 alone, so that in the workflow only
  the walks of the first theme that the run asks take them, one on each
  cluster (P4). The rules of P10 that read the small size, or every size,
  run in the walks that take those sizes, and a run in which no walk of a
  cluster took them is narrowed (P16). The large size is an emulation of
  the viewport, which needs no screen of that size (F3). Proposed: on every
  machine, the size of each screenshot of the large size is read back from
  its file, and one that is not 1920 by 1080 is a failure of the
  environment, exit 2, never `not run` (F3; P16).
- **Which names.** One folder for each theme, `<theme>-<variant>/`, and in
  it `<place>-<state>[-<part>][-<width>].png`. `<place>` is the place of
  the entry (P5): `sidebar`, `clusters`, `cluster-details`, `host-details`,
  `cluster-tree` or `node-details`. `<state>` is `demo-md` or `demo-mp` for
  an object of the demo, the name of a state of the fixtures, such as
  `rolling-out` or `kamaji-healthy`, `every-state` for the page with the
  namespaces of every state selected, or the name of a state that is not
  the happy one, such as `empty`, `no-match`, `not-found` or
  `no-cluster-named`; for the sidebar, which shows no object, it is `demo`,
  the cluster that it is opened on. `<part>` is `expanded`, the kind of a
  node, `search` for the tree with words that match, `refreshed` for the
  tree after its refresh, or `list` for the overview at its list.
  `<width>` is `1024` or `1920`, and absent at 1280. So
  `high-contrast-light/cluster-tree-deleting-expanded.png` and
  `freelens-dark/clusters-every-state-1024.png`. A name holds lower case
  letters, digits and hyphens alone, comes from one function of the catalog,
  is unique in it, and is the same from a run to the next, so that two runs
  compare file by file. The template names a file `<theme>-<view>.png`
  (kit, `templates/pre-review-report.md`); a folder for each theme and the
  state in the name are a departure from it, which "Notes and deviations"
  lists.
- **The same picture.** Two files of one theme that are the same picture,
  byte for byte, fail the run, unless the catalog says that their entries
  show one view by design (`ONE_VIEW_BY_DESIGN`): the entries of the
  sidebar of the demo and the page that each opens, `sidebar-demo.png`,
  `sidebar-demo-clusters.png` and `clusters-demo.png`, and
  `sidebar-demo-overview.png` and `overview-demo.png`. The report gives it
  as a failed check, the row of "Checks" "Screenshots: every file of a
  theme is a picture of its own, but those of the entries that show one
  view by design", with a line for each file, `<theme>: <file> is the same
  picture as <file>`, the file before it; "Screenshots" still says of every
  such file "the same picture as", those of one view by design included.
- **Those of the sessions of P8.** They keep the names that their sessions
  give them (R3; SPEC-0028, "Manual verification"), in the folder of their
  theme, and the size that the window has: the restricted session and the
  session of the two extensions set none (R6). The report gives the size
  of every file, read from the file (P14), so that a screenshot that is
  not at 1280 by 900 says so.

**P13.** Proposed: where the screenshots, the records and the report are
kept, and for how long.

- **Never in the repository.** The kit keeps the screenshots of a check with
  its pull request and uploads those of CI as artifacts of a run (kit,
  `docs/design.md`, "How it is enforced"; `docs/testing.md`, "What runs
  when"); it puts none of them in the repository. The pictures of the README
  are another thing, with SPEC-0027. Every form refuses an output folder
  inside the checkout.
- **On a workstation.** By default a new folder for each run, named by its
  time in UTC and its commit, under
  `$XDG_STATE_HOME/freelens-capi-extension-pre-review`, or under
  `~/.local/state` without that variable: beside the state folder of the
  scripts (TESTING.md:835-836) and never inside it, which the command
  refuses too. The state folder holds the kubeconfigs of the clusters
  (TESTING.md:837-839), and what is handed to someone has to be a folder
  that holds none. The command deletes no run, and `pnpm e2e:cluster:down`
  touches none; the person removes a run once the outcome of its review is
  recorded in the specs (kit, `docs/process.md`, "Milestone review").
- **In CI.** The folder of each job is an artifact of its run, and the last
  job uploads one, `pre-review-<commit>`, with the report and every
  screenshot. As the maintainer decided on 2026-12-01, the report and the
  screenshots stay as that artifact of the run of CI for 30 days, and at
  the review of M1 they are brought to the maintainer on a private page.
  Proposed: the workflow sets the 30 days on the upload itself, so that they
  do not hang on a default of the repository, and a review that falls after
  them dispatches the pass again. The summary of the run carries the first
  lines of the report and the failed checks, so that a reader needs no
  download to know the outcome. A folder of a workstation is evidence for a
  pull request, and never what a review reads (P4).
- **The files of a walk.** In the folder of its theme, beside the
  screenshots, a walk leaves two files, each named for its cluster, so that
  the two walks of one theme share no name: `<cluster>.records.jsonl`, one
  line for each check of each entry, with what its reader read and what was
  found, appended as it is made and closed by a last line that says how the
  walk ended (P16); and `<cluster>.sessions.jsonl`, the lines of the
  reporter for the sessions of P8 (P16), closed too by a last line, which
  the command appends after the last session that it runs on that cluster
  and which names the sessions that it ran. Two runs of one theme and one
  cluster are in two folders of two runs, and the third form says which it
  took (P16).
- **Where the third form writes.** `report.md` goes where `--output` says.
  Given one folder and no `--output` it writes in that folder; given more
  than one it does not run without `--output` (P2).
- **Cleaned as the report is.** A record quotes what a check found, and an
  error of the page can carry a path of the machine: Freelens dev serves
  its modules under `/@fs/`, by their absolute paths
  (`integration/__tests__/expected-refusals.ts`:113-119), so an error that a
  record quotes can hold the home of the user (kit, `docs/safety.md`,
  "Browser automation"). So every line of the records and of the file of
  the reporter goes through the one function that cleans the report (P14)
  before it is written in the folder: the reporter writes outside the
  folder, in the profile, and the command writes the cleaned lines. A unit
  case scans a folder for the path of the checkout, of the home and of the
  temporary directory ("Tests").
- **What a folder never holds.** The state folder, a kubeconfig, the
  profile, or the main log: only the lines of the log that an error of a
  check quotes, cleaned (kit, `docs/safety.md`, "Data of real
  environments", "Browser automation"). TESTING.md says that no workflow
  uploads a file of a cluster but the captures of Kamaji
  (TESTING.md:706-710); the pull request of the workflow adds what the pass
  uploads to that sentence.

### The report

**P14.** The report is `report.md`, written by
`e2e/scripts/pre-review-report.mts` from the records of the walks and from
the catalog, in the form of the template (kit,
`templates/pre-review-report.md`). The first form writes it in the folder of
the run, and the third where `--output` says (P2). Nobody fills it in by
hand.

| Part of the template | What fills it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Date                 | The time in UTC at which the first walk started and the last one ended                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Extension            | The version of `package.json` and the commit of the checkout; when its tree was not clean, that the pass ran with changes that are in no commit, since what was tested is what is in the commit (kit, `docs/testing.md`, "Checks worth trusting"); and whether the command built `dist/` from that commit, as the first form does, or found it built, as the second does, which it then says and does not check                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Freelens             | The version, the tag and the commit of the checkout of Freelens of `--freelens`, which both forms of a walk read (P2), and whether that commit is the one of the tag `v2.1.0`; that the application is Freelens dev (R1); and, for a walk of the second form, that the command attached to an application that it did not start, at the endpoint that `--attach` named                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Cluster              | The demo cluster with Cluster API at the release of the pins and its providers (e2e/scripts/commands.mts:1975-1981), and the cluster of the definitions with the states that were applied                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Verdict              | One of the four of P16, in the first lines: "Every automated check passed", "FAILED", "The environment failed" or "Incomplete", each with its number and, when more than one holds, all of them                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Checks               | Proposed: the rows come from the catalog, not from the records: one row for each place and each rule of P9 to P11 that the catalog gives it, over every theme and every size that the rule applies to, as a sentence: "The page of the Clusters: no cell of a column of the list is empty". The records fill the rows, and a rule that no walk ran is a row `not run` with its reason, so a run cannot end with 0 for lack of a row. Then the rows of the sessions of P8, from the catalog too: the command knows from the order of P2 which sessions each walk runs (none with `--walk-only`), and gives one row for each case of each, under the name of the case; a session with no line of its own in `<cluster>.sessions.jsonl`, or a file of the sessions with no closing line (P13), is a failure of the environment, exit 2, never a row left out (P16) |
| Screenshots          | The files, by the folder of their theme (P12), each with its size in pixels                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| For human judgment   | The `judgment` of the catalog, place by place, and nothing that a run measured                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

Proposed: the outcome of a row. A row is one place and one rule over every
entry, every theme and every size that the rule applies to, and it has one
of three outcomes, the first that holds:

- `FAILED:` when the rule failed anywhere, with a line for each entry that
  failed it: the theme, the state, what was expected and what was found;
  and, when it also did not run somewhere, a line that says where and why;
- `not run:` when it failed nowhere and did not run somewhere: the themes,
  the entries or the sizes that it lacks, each with its reason, and then
  where it held. A row that ran in part is never `passed`: one that held in
  three themes and did not run in the fourth reads "not run: `high-contrast`
  light, the environment failed; held in 3 of 4 themes";
- `passed`, when it held everywhere that it applies: with the number of
  themes and of entries, and the number of elements that its reader read,
  cells, rows, links, marks or controls. A check that read nothing where
  the catalog says there is something to read is a failed check, "nothing
  read" (P10), so `passed` always counts what was read.

A row of a case of a session of P8 is `passed`, `FAILED:` with the errors
of the case, or `not run:`; a planted case is no row ("Seen failing").

Proposed: six additions to the form of the template, each for a rule of
the kit that the form has no place for.

- **Two more verdicts.** The template has two, every automated check
  passed or the number of checks that failed (kit,
  `templates/pre-review-report.md`, "Report"). The pass adds "The
  environment failed" and "Incomplete", the four of P16, since a run in
  which a view could not be judged, or in which something was not run, is
  neither of the two.

- **A third outcome, `not run: <reason>`.** The template has `passed` and
  `FAILED`. A check that did not run is neither: "a test that was not run
  is unverified, not passed" (kit, `docs/testing.md`, "Checks worth
  trusting"). A report with one such row does not say that every automated
  check passed, and its command does not exit with 0 (P16).
- **A list "Not opened"**, after the table of the checks: the states of P7
  that no walk reaches, each with what proves it, from the catalog. The
  maintainer then knows what no screenshot shows, and can ask to see it.
- **The themes and the sizes walked**, in the head, after "Cluster": a
  report of two themes must not read as one of four.
- **A list "Measured"**, after the screenshots: what a run measured and the pass
  does not judge. The lowest ratio of a mark in each theme, with the mark and
  the entry that gave it, and apart from it the ratio of the tone of Unknown,
  which is the theme's own (P11); the color that the word of a mark inherits in
  each place and each theme (F9); the health and the activities that the walk
  found of each Cluster of the demo, beside what TRY-IT.md describes (P6; F12);
  where Tab stopped among the controls of the host in each place, and how each
  showed its focus (P11; F10); the overflow in pixels of the list of the tree at
  1024 (P10; F16); the variant that a profile with no theme showed, where one
  ran (F2); on macOS, the descendants that the end of the application
  recorded and whether one was left (P2; F6); and how long each walk took
  (F7). The template has "For human judgment" written with the checks, not
  after a run (kit,
  `templates/pre-review-report.md`, "Rules"), so a measure of a run cannot go
  there.
- **A section "Decisions under the delegation"**, last. The kit has the
  decisions taken under a delegation listed "in the report of the milestone" for
  the maintainer to confirm, and at the review the maintainer confirms the specs
  approved under it and the decisions listed in the report, or reopens them
  (kit, `docs/process.md`, "Delegation for a milestone", "Milestone review");
  the report that the review has in hand is the report of the pass (same
  section, step 1). The maintainer decided on 2026-12-01 that the decisions
  taken under the delegation, of SPEC-0002 to SPEC-0005 and SPEC-0028, go in a
  section of the report of the milestone, each with the link to its spec ("Notes
  and deviations"). Proposed: how the writer fills it, since nobody fills the
  report by hand. It reads the specs of the repository at the commit of the run,
  and takes each spec of the milestone whose "Approval" says that it was
  approved under the delegation: today those six, as their approvals say
  (SPEC-0002, SPEC-0003, SPEC-0004, SPEC-0005, SPEC-0006 and SPEC-0028,
  "Approval"), and a spec approved under it later, such as this one, with no
  change to the writer. For each it writes the line of its approval, whole,
  which also names what the maintainer decided in it, and then its
  decisions, each a rule that the spec marks "Proposed:" or "Decided:", with
  the link to the spec at the commit of the run. A mark is told from a mention
  of the word by where it stands: a paragraph or an item of a list that starts
  with a bold number and the mark, such as "**P6.** Proposed:", or with the mark
  itself; and, since the specs also mark a rule inside an item, as this one does
  under P10, a sentence of a paragraph or of an item that starts with the mark.
  The word anywhere else, inside a sentence that explains the marks, in quotes
  or in a cell of a table, is a mention, and is not listed. A numbered mark is
  listed by its number and its first sentence; a mark with no number by the
  title of its section and its first sentence, the one that starts with the
  mark. A spec of the milestone that marks no rule is listed with its approval
  and the words "no rule is marked: the spec as a whole". The reason: the specs
  already keep their decisions, as SPEC-0003 names D1 to D4 in its approval and
  marks "Decided:" a rule decided under the delegation (SPEC-0003, "Approval",
  "Design"), so the section copies them and keeps no second list that could
  drift.

A row is one place and one rule, not one entry and one rule: four themes, a
hundred entries and a dozen rules would make a table that nobody reads. The
records keep every check of every entry, for whoever wants one.

Nothing of the machine goes into the report, into the records or into the
file of the reporter (P13): one function replaces the path of the checkout,
of the home of the user and of the temporary directory with a word in every
line that is written, and a unit case scans a report and a folder for them
("Tests"; kit, `docs/safety.md`, "Browser automation").

What a person still has to judge, which the catalog holds for M1 and the
report lists, written with the checks and not after a run (kit,
`templates/pre-review-report.md`, "Rules"):

- of every view, whether it is the best possible view for its task (kit,
  `docs/process.md`, "Milestone review");
- the words: the titles, the words of the states, the sentences of the
  states that are not the happy one, whether a value that is cut at 1024
  pixels can still be understood, and whether the tooltip of a value that
  is cut says the whole of it;
- whether the state of a Cluster shows at a glance in the list and in the
  tree; the order and the widths of the columns; the balance and the density
  of the details;
- the icon of the sidebar, in a dark and in a light theme (kit,
  `docs/design.md`, "Navigation");
- the marks in High Contrast, with the ratios under "Measured";
- the controls of the host inside the views, the filter, the search and
  the heads of the columns of a list of the host, the search and the
  refresh of the tree, and the links of the details: whether the keyboard
  reaches them and how they show the focus is the host's, and the pass
  leaves it to the eye, with where Tab stopped under "Measured" (P11);
- what no screenshot shows: that a view follows the cluster with no flicker
  and no jump, that Loading keeps a stable layout, that a view stays
  coherent when the user zooms, and that no key of the extension shadows one
  of the host;
- what the views say of Cluster API beyond the rows that the sessions
  compare with `clusterctl`, which the reviewer of the domain checks (kit,
  `docs/process.md`, "Milestone review");
- TRY-IT.md: that what each step tells its reader to look at is there, and
  that what it says the view does still holds (P15);
- the states of the list "Not opened";
- every screenshot: each is looked at (kit, `docs/testing.md`, "What runs
  when").

### The walkthrough of the demo

**P15.** `docs/development/TRY-IT.md` is the path of the review, in the six
parts of the kit (kit, `docs/review.md`, "The demo cluster and its
walkthrough"). Where it stands, and what M1 still needs:

| Part of the kit                             | In TRY-IT.md today                                          | What M1 adds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. What the machine needs                   | TRY-IT.md:13-36                                             | The checkout of Freelens that the pass starts, and on Linux its sandbox helper (P2)                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2. How to bring the demo cluster up         | TRY-IT.md:38-74                                             | Nothing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 3. How to install the extension in Freelens | TRY-IT.md:76-88                                             | How to change the theme, in Preferences, Personalization (H2), since the review walks every view in a dark and in a light theme (kit, `docs/process.md`, "Milestone review")                                                                                                                                                                                                                                                                                                                                          |
| 4. The walk through the views               | The Clusters, TRY-IT.md:90-164; the tree, TRY-IT.md:166-219 | The marks of the steps, below; the activities of `freelens-capi-mp`, which TRY-IT.md:102-106 leaves to "Idle once a Cluster has settled": it is never Idle, but Provisioning, and Remediating Blocked too from about four minutes after `pnpm demo:up` ends, since its control plane of one replica cannot be remediated (F12), in the second pull request; the Kamaji Clusters, on the cluster of the definitions (SPEC-0028, P19), and the overview (SPEC-0006), each with the pull request of its view             |
| 5. The pass that precedes a review          | A sentence that leaves it to this spec, TRY-IT.md:10-11     | "The pass before a review": the command and what it needs (P2), how long it may take, where the report is (P13), how to read its first lines, its checks, its lists "Not opened", "Measured" and "For human judgment" and its section of the decisions under the delegation (P14), that the report and the screenshots are an artifact of the run of CI, kept 30 days, and are brought to the maintainer at the review of M1 on a private page (P13), and that the review then follows part 4 with the report in hand |
| 6. How to tear everything down              | TRY-IT.md:221-232                                           | That the folders of the pass are left in place (P13)                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

Proposed: the pass proves that every step of part 4 that opens something
in Freelens still opens it, by tying the document to the catalog with
marks, and the catalog to the application by the walk. It reads no
sentence of the document.

- **A mark for each step that the walk opens.** A step of a section "Walk
  through ..." carries, on a line of its own before it, one comment for
  each entry of the catalog that the walk opens for it, which names the
  entry: `<!-- pre-review: clusters demo-md -->`, the place and the state
  of the entry. A comment shows nothing in the rendered page. The tie is
  the mark and nothing else: the test never reads the words that a step
  quotes, since a step quotes in the same marks what the application shows
  and what it does not, a label as `key=value`, a placeholder, a path or a
  command (TRY-IT.md:110, 113, 137-141).
- **A step that opens nothing** is marked too, with why:
  `<!-- pre-review: none, clusterctl -->` for the steps that run
  `clusterctl` (TRY-IT.md:130-148, 200-214). For those the test checks
  instead that every flag that they pass is one that the sessions of R11
  pass, read where the sessions take them: the flags of the step of the
  tree from `TREE_FLAGS`
  (`integration/__tests__/real-project-checks.ts`:140-146), and the
  `--kubeconfig` of the demo cluster, which both steps pass (TRY-IT.md:140,
  209), from the wrapper of the scripts, which adds it to every call
  (e2e/scripts/commands.mts:378-381; TESTING.md:574-578).
- **The unit test**, `test/pre-review-walkthrough.test.ts`, reads TRY-IT.md
  and fails on a mark that names no entry of the catalog; on an entry of
  the demo that no step marks; on a numbered step of part 4 with no mark;
  and on a `pnpm` command anywhere in the document, in a step or not, that
  is neither a script of `package.json` nor `pnpm install` (TRY-IT.md:41).
  The names of the clusters and the paths of their kubeconfigs are those of
  the scripts (e2e/scripts/commands.mts:1352-1370).
- **The walk** then opens each marked entry in Freelens and finds its
  parts (P9): an entry whose way in or whose parts are gone fails the walk,
  and with it the step that marks it.

On `main` the steps and their entries are these: the page, the details, the
details of Freelens and every state of the walk of the Clusters
(TRY-IT.md:96-129, 149-164), and the way in, the rows, the details and the
keys, the search and the refresh, and every state of the walk of the tree
(TRY-IT.md:171-199, 215-219), each with the entries of P7 for its place; and
the two steps of `clusterctl`, marked as opening nothing.

What the pass does not prove of the document, part by part, which the
report leaves to the person who reviews, under "For human judgment" (P14):

- **Parts 1 to 3**: that a person can follow them on a machine of their
  own. The walk installs the checkout as part 3 says, through the Extensions
  page (`integration/__tests__/extension-helpers.ts`:651; AGENTS.md:1657-1661),
  but it gets its kubeconfigs from a profile seeded for it (P2), not from
  the Kubeconfig Syncs of the preferences.
- **Part 4, what to look at.** A step tells its reader what to look at, and
  the pass does not read that it is there: the words of the states, Healthy,
  Degraded and Idle (TRY-IT.md:102-106), the row Tree (TRY-IT.md:172),
  Workers, Add-ons and Health checks (TRY-IT.md:179-182), Other objects
  (TRY-IT.md:218-219). The walk asserts the value of no mark, and the
  sessions of the views, which do, are tied to their specs and not to this
  document.
- **Part 4, what a step says the view does**, beyond what P7 and P11
  check, which open the search with words that match and the refresh of the
  tree, and press Escape on the details with the focus coming back: no
  checkbox and no menu, the search by label, health or version
  (TRY-IT.md:109-111), the two other ways to close the details
  (TRY-IT.md:123), the keys of the tree (TRY-IT.md:193-195), what the count
  of the search says and what the refresh changes (TRY-IT.md:196-199), the
  place of the panel (TRY-IT.md:127-129). A behavior that goes while its
  entry still opens leaves the pass green.
- **Part 5**: the pass does not run itself from the document; the unit test
  holds its command to a script of `package.json`.
- **Part 6**: that `pnpm demo:down` leaves what the document says, which
  the tests of the scripts cover and the pass does not.

### A failed check, a failed environment, an incomplete run

**P16.** Proposed: every form of the command ends in one of four ways, and
says which. They are written here once: the report, the workflow and the
tests use these four and define no other.

| Exit | Name        | Meaning                                                               | The first lines of the report                                                                                 |
| ---- | ----------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 0    | Passed      | Every check passed, and none was left out                             | "Every automated check passed"                                                                                |
| 1    | Failed      | The pass judged, and a check of a view failed                         | "FAILED", the number of checks that failed, each with its detail                                              |
| 2    | Environment | Something that is no view failed, and kept the pass from judging      | "The environment failed", what failed and where, the checks that ran before it, and `not run` for every other |
| 3    | Incomplete  | Nothing failed, and at least one row was not run, whatever the reason | "Incomplete", the number of rows that were not run, each with its reason                                      |

When more than one holds, the exit is the first of 2, 1, 3 and 0 that does,
and the first lines of the report name every one that does: a failed check
beside a failed environment exits with 2 and shows both. The reason for the
fourth: "a test that was not run is unverified, not passed" (kit,
`docs/testing.md`, "Checks worth trusting"). A run in which nothing failed
and something was left out is neither a pass nor a failure, and an exit that
could be read as either would be read as the better one.

A row is `not run`, and a run in which nothing failed is incomplete, when

- an argument asked for less than the full pass of P2: `--theme` without one
  of the four themes of P3, `--cluster` without one of the two clusters,
  `--walk-only`, or `--sizes base` in a run in which no walk of a cluster
  takes the other sizes (P12);
- a cluster was not up while the walks of the other ran (P2);
- an entry depends on the window of the fixtures and would have been opened
  past it (P6).

Proposed: no fact leaves a row `not run`. At the approval each rule stands
on the facts of its probe, or its fallback becomes the rule (kit,
`docs/specs.md`, "Evidence"), so every fallback that remains is a rule that
runs on its own and gives a result, and a check that would have no result
leaves the catalog for "For human judgment", recorded under "Notes and
deviations". With the probe of F1 to F17 no check leaves: F3, F5, F8 and
F16 stand on the probe, and the parts that it did not reach each have such
a rule, which "Facts probed in Freelens" gives with its fact: F2 on a runner
and on a workstation, both preferences written in every profile and the
variant read and logged where a suite has none; F3 on a smaller screen, the
size read back from the file, exit 2; F6 on macOS, the end of P2, a process
of the session left being exit 2; F13 for a frame that lost its cluster,
the two questions below; F7, the ceilings of P2; F14, the classes by their
`name`, below.

What each form can give:

| Form                                 | Judged on                                                                                      | 0                                                                                                             | 1   | 2                                                                                                        | 3                                                                  |
| ------------------------------------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| The first, the pass on a workstation | Every theme and every cluster that it was given                                                | Only with the four themes of P3, both clusters, the sizes taken and no `--walk-only`                          | Yes | Yes                                                                                                      | Yes: also every run that an argument narrowed                      |
| The second, one walk                 | Its one theme and its one cluster, which are its task and no subset                            | Every check of that walk passed and none was left out                                                         | Yes | Yes: also a cluster that is not up (P2)                                                                  | Yes: `--walk-only`, `--sizes base`, an entry past the window       |
| The third, the report                | Every folder that it was given, as one run, against the walks that it was told were asked (P4) | Only when the folders hold the four themes of P3 on both clusters, the sizes taken on each, and every row ran | Yes | Yes: also folders that it cannot read, of two commits, or a walk that was asked and that no folder holds | Yes: also a theme or a cluster of the full pass that was not asked |

In the workflow of the pass (P4) a job of a walk is red on 1 and on 2 and
green on 0 and on 3: whether the whole is incomplete is judged once, by the
last job. The last job runs whatever the others did, writes the report with
the third form, given the walks that the run asked (P4), and is red on 1 and
on 2; a walk that was asked and that no folder holds is 2. On 3 it is red
too, unless every row that was not run was left out by the inputs of the
dispatch; then it is green, and the first lines of the report say
"Incomplete by request" and which themes, clusters or sessions the inputs
left out. "By request" covers those rows alone: a row `not run` for any
other reason, a window passed, a cluster that was not up, a session of P8
that left no line, keeps the last job red. A run that a pull request starts
has no inputs, so there a 3 is red.

A failure is of the environment by where it is raised, never by its text:

- **Before a walk**: a need of the whole run that is not met (P2), or an
  application that did not take the profile of the pass (P2).
- **In a walk, by the harness**: the application that does not answer; the
  catalog of Freelens that does not list the cluster; the frame of the
  cluster that does not start; the extension that is not installed and
  enabled; the entry of the sidebar that the sessions wait for before they
  open a page (`integration/__tests__/extension-pages.ts`:51-57); a namespace
  of the fixtures that is missing; a theme that is not the one of the walk
  (R4); a width of a column that the walk could not give back, or a
  storage of the widths that is not `{}` after the resets (P10; F8); a
  screenshot of the large size that is not 1920 by 1080 (P12; F3). The
  walk ends there: nothing after it can be judged.
- **In a walk, behind a check**: when one of the first two checks of P9
  fails, the walk asks two things before it records the failure. Through
  the scripts, whether the target still passes their checks and answers a
  read; and in the application, whether the frame still has its cluster, as
  the harness checks it when it opens one. If either says no, the failure
  is recorded as one of the environment and the walk ends: a kind cluster
  that stopped answering, or a proxy of the host that lost it while kubectl
  still answers, is not a defect of a view. If both say yes it is a failed
  check of a view, and the walk goes on to the next entry. How a frame that
  lost its cluster while kubectl still answers shows was not probed (F13).
  Proposed, the rule that holds for it: the second question is the check
  that the harness makes when it opens a cluster, made again, and a frame
  that passes it is taken as one that has its cluster. A frame that lost
  its cluster in a way that this check does not see then gives a failed
  check of a view, exit 1, never a pass, with its errors and its requests
  in the record, so the person sees the cause and runs the walk again.
- **A limit of P2 that is reached.** In the workflow the limit is that of a
  step, which ends the walk with no last word. So a walk appends each record
  as it is made (P13), the step that uploads its folder runs whatever the
  walk did, and a folder whose records have no closing line is a walk that
  was cut: the third form reads it as a failure of the environment.
- **A session that skips, and a file that fails as it is imported.**
  Outside CI a session skips with a warning when the application, its
  cluster or the folder of the second identity cannot be reached; with `CI`
  set it throws instead, often while its file is imported, with no case
  reported (R8). Proposed: the command runs every session with `CI`
  removed from its environment, in every form (P2), so that a session that
  cannot reach its environment skips, as it does outside CI. The command
  gives every session that it runs all that the session reads (P2), so
  under the command a case that was skipped is `not run` and a failure of
  the environment, exit 2, never `not run` by request; and a file that
  fails as it is imported, with no case reported, is exit 2 as well. A skip
  never reads as a pass, nor as a run that is only incomplete. Proposed,
  for the same reason: a session that the order of P2 gives a walk and
  that has no line of its own in `<cluster>.sessions.jsonl`, or a file of
  the sessions with no closing line, is exit 2 as well (P13, P14).

Everything else is a failed check of a view: a part that is missing, a rule
of P10 that does not hold, a ratio of P11, an error or a failed request with
the cluster answering in both ways, a comparison of R11 that still differs
after its five minutes (TESTING.md:554-556).

Proposed: how the class of a failure crosses from a session to the command.
The helpers raise a failure of the environment with an error of a class of
their own, `EnvironmentFailure`, as the scripts raise a `TargetRefusal` for
a target that their checks refuse (TESTING.md:494-496), which counts as one,
and, from the second pull request, a `CommandFailure` for a command that
does not complete or fails, which counts as one too (F14).
It crosses by the name of the class, in two ways:

- the walk writes its own records (P13), and a record of a failure holds
  the name of the class of its error;
- the sessions of P8 run as they are, so the command gives Vitest a reporter
  of the pass, `e2e/scripts/pre-review-reporter.mts`, chosen on the command
  line as the workflows choose theirs
  (.github/workflows/integration-tests.yaml:354). It writes one line for
  each case: its file, its name, whether it passed, failed or was skipped,
  and the name of the class of each of its errors. A `TargetRefusal`, a
  `CommandFailure` or an `EnvironmentFailure` in a session of P8, such as a
  clusterctl that does not run or an identity that cannot be made, is then
  a failure of the environment and no failed check of a view. Vitest gives
  a reporter an error of a worker as a plain object, whose `name` is
  "Error" for a class that sets none (F14). So every class of an error of
  the environment that a session can throw sets its `name` to the name of
  the class:
  `EnvironmentFailure`, new, from the start; `TargetRefusal` of the
  scripts (e2e/scripts/commands.mts:319); and `CommandFailure`, new, which
  the scripts throw where they throw a plain `Error` today, when a command
  does not complete or fails (e2e/scripts/commands.mts:255, 260, 2036). The
  last two are a change in `e2e/scripts/`, in the second pull request, each with
  its unit case ("Changes to the approved specs"). The reporter classes an
  error by its `name` alone: a known name is a failure of the environment,
  and an error of a name that it does not know is a failed check, exit 1,
  never a pass.

What is known of Freelens dev stays with the helpers: a frame for which
Chromium refused modules of the dev server is loaded again once its host has
answered again for a while, three loads at most, and its refusals are left out
once it rendered (SPEC-0005,
"Notes and deviations"; `integration/__tests__/expected-refusals.ts`:125;
"Notes and deviations" below, the defect of the second load). A second failure of the
frame is of the environment. The command retries no check: the sessions are
deterministic, and a failure is not retried
(.github/workflows/integration-tests.yaml:347).

After an exit with 2 the person repairs the environment and runs again the
walks that did not end, with `--theme` and `--cluster`: that run is narrowed
by its arguments, so it ends with 3 at best. The third form then writes one
report from the folders of both runs, where `--output` says (P2). When two
folders hold a walk of the same theme and the same cluster, the one that
started later replaces the other whole, never row by row, and the head of
the report says that the walk was run again, with both times. Folders of
two commits are refused.

### The later milestones

**P17.** Proposed: a later milestone extends the pass through the catalog
and through a note here, and this spec is not written again.

- **A view.** A spec of a view, from SPEC-0006 on, lists under its "Tests"
  the entries that it adds to the catalog, with their parts, their
  screenshots and their questions for human judgment, and adds them in the
  pull request of its sessions. The cases of P5 fail until it has: for a
  page, a panel or a menu item that is registered with no entry, and for a
  state of the fixtures that a view does not open. SPEC-0006 and SPEC-0028
  were written before this spec: of the pull request of a view and that of
  the walk, the one that lands second adds the entries, and its unit tests
  say so.
- **A cluster.** If a later spec gives the test environment another kind
  cluster, such as one without Cluster API, `cluster` gains a value, the
  needs of P2 a row, and the list "Not opened" loses the states that it
  reaches.
- **A write dialog.** From M3 the catalog has entries for the dialogs, which
  the walk opens and closes without confirming (kit, `docs/review.md`, "The
  pre-review pass"). SPEC-0018 sets how, with the ground rules of every
  write, and how the pass proves that nothing was written. The pass never
  confirms a dialog.
- **A rule.** A rule of the kit or of DESIGN.md that a script can read
  becomes a row of P10, in the pull request of the spec that brings it,
  after it was seen failing once.
- **A finding.** What a full pass or a review finds, and a script can
  assert, becomes a check of the walk or a case of the session of its view,
  in the pull request that fixes it (kit, `docs/review.md`, "The pre-review
  pass"; `docs/testing.md`, "Non-regression policy").
- **A release of Freelens.** When `engines.freelens` admits another
  release, the matrix of the workflows gains it
  (.github/workflows/integration-tests.yaml:22-27), the workflow of the pass
  with them, and the themes of P3 are read again in its source: H1 is a
  fact of 2.1.0.
- **A review.** The outcome of each review is recorded under "Notes and
  deviations" of this spec and of the specs of its milestone: the date, the
  role, the commit, the verdict of the pass and that of the review (kit,
  `docs/process.md`, "Milestone review").

### Safety

The walk of the pass writes to no cluster, but for the apply of the fixtures
between the two laps of that on the cluster of the definitions, which it asks
of the scripts (P6), and it runs on clusters that the
scripts created. What it reads: what the views of M1 read, through the
connection of the host (SPEC-0004, "What the view reads"; SPEC-0005, "What
the tree reads"), and, through the scripts, the namespaces, the Clusters and
the versions of the objects of the fixtures. It sends no write, through
Freelens or through kubectl. The one thing that it changes is in the
application, and it gives it back: the width of a column (below). What the
command writes and downloads beside the walk is listed whole, below: on the
clusters, all of it on the cluster of the definitions and none on the demo
cluster.

- **Only clusters that the scripts created.** Every read that a session
  makes of a cluster goes through `openRealProject` or `openDefinitions`,
  which check the target before every request: one context, an API server
  on a loopback address, and the node that the scripts recorded as theirs
  (TESTING.md:851-861). A session opens a cluster by its exact name (kit,
  `docs/safety.md`, "Browser automation";
  `integration/__tests__/extension-helpers.ts`:798). The pass is never pointed
  at a real cluster: its tool sends screenshots and page content to whoever
  reads the report (kit, `docs/safety.md`, "Browser automation").
- **Only an application with the profile of the pass.** In the first form
  the command starts the application on a profile of its own, which syncs
  the kubeconfigs of the scripts alone, never drives an application that it
  did not start, and checks before anything else that the application took
  that profile and no other, since Freelens falls back to its real profile
  with no word (H8; P2). The second form drives an application that it did
  not start only when `--attach` names it, makes the same check against
  `--profile`, and the report says that it attached (P2, P14). No form
  attaches to whatever answers on the endpoint: a development profile syncs
  no kubeconfig of the user unless one was added
  (freelens:preference-descriptors.injectable.ts:232-235), and on a
  workstation one may have been (AGENTS.md:1592-1596).
- **The walk sends no write, proven three ways.**
  1. In the sources: a unit test reads the modules of the walk, by the paths
     of P1, and fails on a call of kubectl with a verb other than `get`, on
     an import of what applies or removes objects
     (e2e/scripts/commands.mts:2187-2196), and on a call of the API of the
     host that is no read, as `src/renderer/read-only.test.ts:105-126` reads
     the modules of the views. The planted cases are in a session that is
     no module of the walk (P1), so the test does not meet the writes that
     they plant. It reads those paths and not the helpers that they import,
     such as `extension-helpers.ts`, `tree-page.ts` and `tree-checks.ts`,
     which the second proof covers when the walk runs.
  2. In the application: the requests of the frames are recorded for the
     whole walk (`recordRequests`), and its last check fails on every
     request of the frames that is not a GET, on any path of the host of
     the frame, but one. Proposed: the check of today does less.
     `writesOfTheFrame` counts the requests that are not a GET to the groups
     of the tree alone, those of `cluster.x-k8s.io` and
     `apiextensions.k8s.io` (R16); a write to the core API, to
     `kamaji.clastix.io` or to any other group passes it, and the walk goes
     further than the tree: it follows links into the details of the host,
     and opens the Kamaji states. So the first pull request adds a second
     function to `integration/__tests__/tree-checks.ts`, which counts every
     request of the frames that is not a GET, on any path of the host of
     the frame, and the walk uses that one; the session of the tree keeps
     its own, as its spec has it. The one request left out, by its method
     and its path, its query ignored, is `POST /api/metrics`, which the host
     sends once as the frame of a cluster opens (F15). It is no write to a
     cluster: its path is a route of the host, under `/api/`, while the host
     serves the API of the cluster under `/api-kube/`, and the main process
     answers it with the metrics that it asks the Prometheus of the cluster
     for, by the queries in its body, which is a read (H10). No other
     request that is not a GET came from the frames in 25 minutes of a
     session that went through every place of the walk, no review of
     access among them (F15), so nothing else is left out. The check is
     seen failing on a write planted to the core API ("Seen failing").
  3. On the cluster of the definitions: the version of every object of the
     fixtures is read before and after each lap of the walk, with the apply
     between the two outside both, and has to be the same, as
     the session of the tree reads them
     (`integration/__tests__/cluster-tree.tests.ts`:253-270, 1620-1637);
     nothing reconciles there (TESTING.md:90-94), so a version that moved is
     a write. The demo cluster has no such proof, since its controllers
     write its objects all the time (TESTING.md:554-556): there the first
     two hold.
- **What the walk changes in the application, and gives back.** One thing:
  the check of the resize drags the edge of a column of the page of the
  Clusters, which the host saves in its storage of the widths, in the
  profile (H7). It gives back every column that the storage then holds for
  the table, all ten after any drag, each with the reset of the host, and
  reads that the widths are back and that the entry of the table in the
  file of the storage is `{}` (F8); when it cannot, the walk ends as a
  failure of the environment (P10, P16). It changes nothing of a
  cluster. Beside it the walk does what
  every session does to the application: it installs the checkout, opens a
  cluster and sets the filter of namespaces (AGENTS.md:1592-1596), all in a
  profile that goes at the end of the theme.
- **What the command writes and downloads, and where.**

  | What                                                                        | Where                                                                                                                                         | By whom, and what is left                                                                                                                                                                      |
  | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | The fixtures of every state                                                 | The cluster of the definitions                                                                                                                | The command, and the walk between its two laps, through the scripts (P6). They stay, as after `pnpm e2e:fixtures:up`                                                                           |
  | The second identity: its namespace, its account and its bindings            | The cluster of the definitions                                                                                                                | The restricted session, through the scripts, which deletes them at its end (TESTING.md:983-1003)                                                                                               |
  | The kubeconfig of the second identity, with a token that lasts an hour      | The folder of the profile that the profile syncs, readable by the user alone                                                                  | The restricted session (TESTING.md:1016-1024). It goes with the profile                                                                                                                        |
  | A label on the TenantControlPlane of `kamaji-healthy`, set and then removed | The cluster of the definitions, on an object of the fixtures                                                                                  | The session of the two extensions, with kubectl, which records both by the version of the answer (SPEC-0028, P18)                                                                              |
  | The package of the Kamaji extension                                         | Downloaded from the npm registry and checked against its pin; kept by the scripts, with a `.sha256` beside it (SPEC-0028, P18)                | The session of the two extensions, the first time on a machine. It stays with the downloads of the scripts                                                                                     |
  | A copy of the package of the Kamaji extension, with its `.sha256`           | A folder of its own under the temporary directory of the machine, `freelens-capi-kamaji-<random>` (clusters-kamaji.tests.ts:135-136, 331-333) | The session of the two extensions, from which the host installs it; the session removes the folder at its end (:378-381)                                                                       |
  | The Kamaji extension, installed and then removed                            | The profile of the application                                                                                                                | The session of the two extensions (SPEC-0028, P18). It goes with the profile                                                                                                                   |
  | The pinned files that `openRealProject` reads, when the downloads lack them | The downloads of the state folder of the scripts                                                                                              | The scripts, checked against their pins (e2e/scripts/commands.mts:1983-1988)                                                                                                                   |
  | The lock of the state folder                                                | The state folder of the scripts                                                                                                               | Every session that opens a cluster through the scripts, for the time of a call (e2e/scripts/commands.mts:1910)                                                                                 |
  | The local repository and the configuration of clusterctl                    | The state folder of the scripts                                                                                                               | The sessions of R11, which delete them and write them again at the first describe of each session (e2e/scripts/commands.mts:137-138, 562-572, 1985-1987). They stay                            |
  | The main log of the application                                             | The profile, in the first form                                                                                                                | The first form, the output of Freelens dev. It goes with the profile; only the lines that an error of a check quotes reach the folder of the run, cleaned (P13)                                |
  | The raw lines of the reporter                                               | The profile                                                                                                                                   | The reporter of the pass (P13). In the first form they go with the profile; in the second they stay in the folder of `--profile`, which the command does not remove, and the report says where |
  | The folder `/tmp/xvfb-run.<random>` of a start, on Linux                    | The temporary directory                                                                                                                       | `xvfb-run`, in the first form. The command removes the one that its start made, found by name (P2; F6)                                                                                         |
  | The limits of inotify, raised until the next restart, on Linux              | The machine                                                                                                                                   | `openRealProject`, as `pnpm demo:up` does, with `sudo -n`, or it says that it could not (e2e/scripts/commands.mts:1972; TRY-IT.md:31-36)                                                       |
  | `dist/`                                                                     | The checkout                                                                                                                                  | The first form, by `pnpm build`                                                                                                                                                                |
  | The profile, with its copies of the kubeconfigs                             | The temporary directory                                                                                                                       | The first form, which removes it at the end of each theme                                                                                                                                      |
  | The folder of the run: screenshots, records, report                         | Outside the repository (P13)                                                                                                                  | The command. It stays until the person removes it                                                                                                                                              |

  To the demo cluster the command writes nothing. `--walk-only` leaves the
  sessions of P8 out: the writes to a cluster are then the fixtures alone,
  and the command downloads nothing when the downloads of the scripts are
  in place (P2).
- **The profile is removed.** With its copies of the kubeconfigs and the
  kubeconfig of the second identity, readable by the user alone while it
  lives, also when a walk failed; a removal that failed is reported, not
  passed over (kit, `docs/safety.md`, "Development and tests").
- **The processes.** The command ends the application that it started, and
  no other: the process group that it made, and then no process of its
  session left, the proxies of the clusters included, which hold the socket
  of the endpoint too (P2; F6). The session bus and the accessibility bus of
  the user, which Electron may activate through the systemd of the user,
  are not of that tree, serve every application of the user, and stay
  (F6). A session that closes its browser closes its connection alone
  (AGENTS.md:1635-1639).
- **Synthetic data only.** Both clusters hold what the scripts made, so the
  report and the screenshots carry no data of a real environment (kit,
  `templates/pre-review-report.md`, "Rules"; `docs/safety.md`, "Data of real
  environments"). The walk exports no storage state of the application, and
  no entry of the catalog is a Secret (kit, `docs/safety.md`, "Browser
  automation"). The records, the file of the reporter and the report are
  cleaned of the paths of the machine (P13). The demo publishes the load
  balancers of its workload clusters on every address of the machine
  (TRY-IT.md:70-74): the pass changes nothing of that, and TRY-IT.md keeps
  its warning.
- **In CI.** The workflow of the pass has the permissions of the
  integration workflow, `contents: read`
  (.github/workflows/integration-tests.yaml:12-13), uploads the folders of
  the walks alone, and keeps the artifact of the report and the screenshots
  30 days (P13). For the section of the decisions the third form reads the
  specs of the checkout of the run, and nothing more (P14).

## Tests

### Unit

`pnpm test:unit` runs them (TESTING.md:19-20). Every function of the pass
that judges is a function with no effect, and each has a case that it holds
on and a case that it fails on (kit, `docs/testing.md`, "Checks worth
trusting"). The readers that take cells, links and marks from a page are
not functions with no effect: the planted runs try them ("Seen failing").

- `test/pre-review-catalog.test.ts`: the catalog as data. Every entry has
  its view, its place, its state, its cluster, its way in, at least one part
  and a name for each screenshot; the names are unique, of lower case
  letters, digits and hyphens, and the same at each call; every state of the
  fixtures is opened by each place that the catalog lists as opened on
  every state, the page of the Clusters, its details and the tree (P5);
  every proof of the list "Not opened" names a test file that exists and a
  case that the file holds, or is pending with the rule that brings it, and
  a pending proof whose file exists fails (P7).
- `src/renderer/index.test.tsx`, new cases: the registrations against the
  catalog (P5): as they are on `main`, no problem, the entry of the sidebar
  `clusters` under `cluster-api` told from the page `clusters`; with a page
  more, with a panel of another kind or of other versions, with a second
  menu item of one kind, each reported by its field and what tells it; with
  a page with no id, named by its field and no id, and a second one,
  reported by its field; with a field that the catalog does not know and
  that is not empty, a status bar item, reported by the name of the field;
  with an entry whose registration is gone, reported too.
- `test/pre-review-checks.test.ts`: the functions of P9 to P11, on boxes,
  texts and colors as a reader gives them. A link in a link. A cell of a
  column with no text, one with an icon that has a name, and the empty cell
  of the menu, which is no cell of a column. A reader that read nothing on
  an entry with something to read. A row of the details with no value. The
  words `123456`, `1234567s`, `12345`, a name and a digest that hold six
  digits. A cell that is cut with a tooltip, and one with none. Two boxes
  that share more than a pixel, and two that touch. A page wider than its
  window; the list of the tree at 1024 wider than its box by 7 pixels,
  which is no failure and is measured, and the document wider than the
  window at 1024, which fails (F16). Rows read that are fewer than the
  header of the list states; windows of the tree that share no row, and a
  last row that was not reached. The widths of the columns before a drag
  and after the resets, the same to a tenth of a pixel and not; a storage
  whose entry for the table is `{}`, and one that still holds a column
  (F8). What opened after a reference: the object named, another object,
  each state of an object that is not found of the extension, and the
  details of the host with an empty title and "Resource loading has
  failed: ... not found" (F17). In the forms of F5: the border of a mark,
  `rgb()`, that is the token of its tone read through an element, and one
  that is another color; a background `color(srgb r g b / 0.2)` with the
  channels of the token, and one with others; a word in the color of what
  holds it, and one in another. The ratio of black on white,
  21 to 1; that of a word on a background at 20 percent of a token over the
  color under it (src/renderer/components/marks.module.scss:34); a mark of
  a mixed tone at 7 to 1 in `high-contrast`, one under it, and one of the
  tone of Unknown under it, which is measured and does not fail. A control
  of the extension that Tab did not reach, one with no outline, the tree
  with its outline on the row of its active node and none on the element
  that holds the focus, which holds, and a control of the host with
  neither, which is no failure and is measured. A failed request that an
  entry expects, one that none does, and an `ERR_ABORTED` of a watch, which
  is none (F13). A request that is not a GET on a path of the API of the
  cluster, of the core API or of any group, and one on another path of the
  host of the frame, each counted; `POST /api/metrics` with any query, not
  counted, and a `POST` on another path under `/api/`, counted (F15).
- `test/pre-review-report.test.ts`: the writer (P14). The head from the facts of
  a run, with a tree that was not clean, with a walk that attached, and with
  `dist/` found built. A row that passed, with its counts and what was read; one
  that failed in two entries, each on a line with what was expected and what was
  found; one that was not run, with its reason; one that held in three themes
  and did not run in the fourth, which is `not run`; one that failed in a theme
  and did not run in another, which is `FAILED` with both. The four verdicts of
  P16 in the first lines, and two that hold together. The rows of "Checks" from
  the catalog: with no record at all, every row of the catalog is there and
  `not run` with its reason; a rule of the small size that one walk of each
  cluster took is run, and one that no walk of a cluster took is `not run`. The
  rows of the sessions of P8 from the lines of the reporter, a skipped case as
  `not run`. "Not opened" and "For human judgment" written from the catalog with
  no record at all, and "Measured" from the records alone, with the Tab stops of
  the host. The head with the tag and the commit of Freelens, and a commit that
  is not that of `v2.1.0`, said. The screenshots by theme with their sizes, and
  a report of two themes that says two. Records and lines of the reporter that
  quote the path of the checkout, of the home, of the temporary directory and a
  path under `/@fs/` give a folder and a report that hold none. Two folders of
  one theme and one cluster: the later one whole, said in the head. Records with
  no closing line: the environment failed. Records of two commits are refused.
  The section of the decisions under the delegation, from the specs of the
  repository as they are: SPEC-0002 to SPEC-0005 and SPEC-0028, each with the
  line of its approval and its rules marked "Proposed:" or "Decided:", each with
  the link to its spec at the commit; SPEC-0001, which the maintainer approved,
  left out; and on copies changed for the test, a spec whose approval names the
  delegation added, one that marks no rule listed as a whole, one whose approval
  no longer names it left out, a sentence that mentions the word "Proposed:" not
  listed, a mark with no number listed by its section and its first sentence,
  and a mark that starts a sentence inside an item listed. The third form given
  the walks that a dispatch asked: a walk asked with no folder gives 2; every
  row `not run` left out by the inputs gives "Incomplete by request"; one more
  `not run` for another reason gives "Incomplete".
- `test/pre-review-command.test.ts`: what the command decides, with no
  effect (P2, P13, P16). The themes when none is given, a dark variant
  before a light one; a theme with no variant, refused. The profile of a
  theme: its sync entries and the two preferences of H3, in a folder that
  starts with the temporary directory as the process reads it. The folder
  of a run, and the refusal of one inside the checkout or inside the state
  folder of the scripts. The sessions of each cluster in their order, one
  file for each invocation, with and without `--walk-only`. The variables
  of each tier, each of R12 with a value or a reason to have none, `CI`
  removed even when the command was given it, and the refusal to start
  with a variable of a planted run set. The profile taken: a `userData`
  that is the folder of the pass joined with `FreelensDev`, and one that is
  not, which gives 2 (F11). The end: the processes of the session read
  after the signal, none left, and one left, which gives 2 and names it
  (F6); the folder of `xvfb-run` found as the one new after the start, and
  none or two new, which removes none (P2). The descendants on macOS, by a
  pure function from a listing of `ps` of ids and parent ids: none left,
  one left, which gives 2 and names it, and a grandchild counted among
  them (P2). `TURBO_LOG_ORDER=stream` in the environment of every start of
  Freelens dev, and a main log with no line when the endpoint answers,
  which gives 2 (P2). The second form without
  `--attach`, without `--profile` or without the main log, refused, and
  with a cluster that is not up, 2.
  The third form with two folders and no `--output`, refused. The sizes of
  each walk from `--sizes` and its defaults. The exit from the outcomes,
  for each form, as the two tables of P16 give it: 0, 1, 2 and 3; a skipped
  case gives 2; a failed check and a failure of the environment give 2,
  with both in the first lines; nothing failed and a row not run gives 3; a
  run narrowed by an argument, `--sizes base` in a run in which no walk of a
  cluster takes the other sizes among them, never gives 0. No file that the
  command names registers a planted case (P8). The sessions of each walk
  from the order of P2, none with `--walk-only`, each a row; a session with
  no line of its own in the file of the sessions, and a file of the
  sessions with no closing line, each giving 2 (P13, P14, P16).
- `test/pre-review-reporter.test.ts`: the reporter of the pass (P16), on
  cases made for it: a case that passed, one that failed with an
  `EnvironmentFailure`, one with a `TargetRefusal`, one with a
  `CommandFailure`, each classed by the
  `name` that its class sets, one with an error of a name that the reporter
  does not know, a failed check, one skipped, and a file whose import
  throws with no case, a failure of the environment; each line with its
  file, its name, its state and the names of the errors (F14). With it, a
  case of the tests of the scripts that a `TargetRefusal` has the `name`
  `TargetRefusal`, and cases that a command that fails and one that does
  not complete each throw a `CommandFailure`, with the `name`
  `CommandFailure` and the message of today.
- `test/pre-review-walkthrough.test.ts`: TRY-IT.md against the catalog and
  the scripts (P15), on the document as it is and on copies changed for the
  test: a mark that names no entry, an entry of the demo that no step
  marks, a step of part 4 with no mark, a `pnpm` command anywhere in the
  document that is neither a script nor `pnpm install`, a flag of
  `clusterctl` that is neither in `TREE_FLAGS` nor added by the wrapper of
  the scripts. `pnpm install` in the document as it is holds.
- `test/pre-review-read-only.test.ts`: the modules of the walk, by the
  paths of P1, read only ("Safety"), each pattern of the check tried on a
  line written for it, as `src/renderer/read-only.test.ts:170` tries its
  own; and the session of the plants is not among the paths that it reads.
- `test/environment.test.ts`, new cases: the workflow of the pass (P4). It
  takes the version of kind where the integration workflow pins it
  (TESTING.md:21-22); has a walk for each theme of P3 and each cluster, in
  seven jobs, the two of `freelens` on the cluster of the definitions in
  the one job of the first form; gives `--sizes all` to the walk of the
  first theme asked on each cluster alone; leaves out the two steps of the
  real project that write; has the permissions `contents: read`; uploads
  the folder of every job whatever its walk did, and the folders of the
  walks alone; gives the third form the walks that the run asked; keeps the
  artifact of the last job 30 days, set on its upload (P13); runs its
  last job whatever the others did; and runs when it is dispatched and on a
  pull request of its own paths, never on a push, on a tag or on a
  schedule.

### In Freelens, on the definitions and the fixtures

`integration/__tests__/pre-review.tests.ts`, which `pnpm test:integration`
runs, on the cluster of the definitions with the fixtures of every state.

1. It connects to the application, installs the checkout and opens the
   cluster by its name. Expected: no error in either process; the theme of
   the walk in both frames, when the walk names one (R4).
2. For each entry of the catalog on this cluster, in its order: before a
   group that depends on the window, the check of P6; then it opens the
   entry, waits for its parts, takes its screenshots when it runs under
   the command, and makes the checks of P9 to P11 that apply to it.
   Expected: every check holds on `main`, the empty cell of the menu of the
   page of the Clusters included; every reader read what the catalog says
   is there. It asserts the value of no mark: those belong to the sessions
   of the views.
3. Under the command alone, the resize of a column, after the screenshots
   of its entry. Expected: the width changes; after the reset of every
   column that the storage holds, every width is back to a tenth of a
   pixel, and the entry of the table in the file of the storage is `{}`
   (P10; F8).
   Before the place that begins the second lap, the check of 4 for the first,
   and the apply of the fixtures with the cluster disconnected (P6).
4. Last, the check of "Safety". Expected: no request of the frames to the
   API of the cluster that is not a read, of any group, and every object of
   the fixtures at the version that it had before its lap.

### With the real project

`integration/__tests__/pre-review-real.tests.ts`, which
`pnpm test:integration:real-project` runs, on the demo cluster: the same
steps on the entries of the demo, after the wait of P6 for each Cluster,
with every reference of the details followed and the keyboard path of P11.
Expected: every check holds; each reference opened the object that it
named; no request of the frames that is not a read. In the full pass the
two sessions of R11 run after it and give the rows of the domain (P8).

### The full pass

Each form is run where it can be seen whole.

- **The first form on a workstation**, in the second pull request:
  `pnpm pre-review` with the four themes and both clusters. When no machine
  at hand runs the application, the second pull request says so, records
  the first form as not run, and the third, whose workflow runs it in a job
  on every run with two themes, a start after an end among them, is where
  it is first seen (P4): a test that was not run is unverified, not
  passed.
- **The workflow of the pass**, in the third pull request, on the pull
  request that adds it: the seven jobs, one of them with the first form
  and two themes, and the report of the last.

Expected of both: the first lines "Every automated check passed", every row
run, every screenshot of the catalog in every theme, and exit 0. No fact
leaves a row `not run` (P16). The session of the two extensions is on `main`
at `97458e4`, and it registers no planted case once the first pull request
has changed it (P8; "Changes to the approved specs"): before that change a
full pass would skip its planted case and exit with 2. The pull request
states the durations, and the limits of P2 are revised from them (F7).

### Seen failing

A new check is run once against the broken case before it is trusted, and
the line that was broken on purpose is printed (kit, `docs/testing.md`,
"Checks worth trusting"). The unit cases above hold a failing case for
every function that judges. They do not try the readers: a function fed
boxes made by hand says nothing of the reader that takes them from a page,
and a reader that finds nothing passes every rule of the form "no ...". So
every rule of P9 to P11 that reads the page has a plant, and three rules
hold for all of them.

- **A plant changes the page itself**, as the session of the tree plants
  its own (AGENTS.md:1357-1363): it removes an element, empties one, moves
  one, or sets a style on the element itself, through the frame. It never
  adds a stylesheet that finds its element by the selector of the check: a
  check that read the wrong element would then fail with the plant and
  pass without it, and prove nothing. Where the defect is one that the view
  decides, such as where a link leads or a color written in a stylesheet,
  the plant is a build of the extension made for it, from a change that is
  no part of the pull request, as SPEC-0028 sees its focus fail "on a
  build whose details give no focus back"
  (docs/specs/SPEC-0028-other-control-plane.md:2669-2670).
- **A plant finds what it changes by another way than the reader of its
  check**: by the test ids that the sessions of the views use for that
  element, where the reader goes by role, by column or by `data-tone`.
- **A planted case is no case of the walk.** The plants live in
  `integration/__tests__/pre-review-plants.tests.ts` (P1), each case set by
  a variable that counts only when it holds a value, as those of the
  session of the tree (AGENTS.md:1585-1590). In a normal run of the suite
  its cases are skipped, as the planted cases of the sessions are today
  (`integration/__tests__/cluster-tree.tests.ts`:1592;
  `integration/__tests__/clusters.tests.ts`:1700). The command never runs
  that file and does not start with one of its variables set (P2), so a
  planted case is no row of a report, and its being skipped is never
  `not run`. Each planted case opens one entry, plants, runs the reader and
  the function of its check on it, and expects the check to fail with the
  words of the plant; it undoes what it planted by loading the page again.

The plants, each a variable `TEST_PLANT_...` of that session:

| Plant                             | What it changes in the page                                                                                                                                                                                                                                             | The check that must fail                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `COLOR`                           | A build whose word of a mark takes a fixed color written in its stylesheet, the value that the word has in a list in `freelens` dark, `#8e9297` (H9)                                                                                                                    | One theme to a run. Run in `freelens` light, the check of the colors of P10 fails on every mark of a list, and the ratio of P11 falls; run in `freelens` dark, it holds, which the run shows too. The default theme gives its text different colors in its two variants (H9). This is the defect that the kit calls a fallback for one theme only (kit, `docs/design.md`, "Forbidden"). The unit test of the stylesheets fails on that build too (src/renderer/styles.test.ts:93): the plant is there to see the check of the walk fail |
| `BORDER`                          | The border of a mark gets a color that is no token                                                                                                                                                                                                                      | The border of P10                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `MISSING_PART`                    | The row Tree of the details of a Cluster is removed from the page                                                                                                                                                                                                       | The parts of P9, on that entry, naming the row; and the keyboard path of P11, which no longer reaches its button                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `EMPTY_CELL`                      | The text of the cell Version of one row of the page of the Clusters is removed                                                                                                                                                                                          | The cells of P10, naming the row and the column, while the cell of the menu stays empty and does not fail                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `EMPTY_ROW`                       | The value of a row of the details is removed                                                                                                                                                                                                                            | The rows of the details of P10                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `NESTED_LINK`                     | A reference of the details is moved into another                                                                                                                                                                                                                        | No link in a link                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `RAW_DIGITS`                      | The text of a cell is set to `1234567s`                                                                                                                                                                                                                                 | Quantities are humanized                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `DEAD_LINK`                       | A build whose details draw the link of a reference to an object that does not exist, the name of its target changed where the view computes it, as SPEC-0028 plants a build                                                                                             | What a reference opened, which must fail on the states of F17, an empty title and "Resource loading has failed: ... not found", and on the GET answered 404 as a failed request of P9, both seen in the planted run                                                                                                                                                                                                                                                                                                                     |
| `NO_RESET`                        | Under the conditions of the resize, the reset is skipped after the drag                                                                                                                                                                                                 | The width that is not back and the storage that holds the columns: a failure of the environment, and the walk ends. The plant then resets every column that the storage holds itself, and the run reads the entry of the table `{}` (F8)                                                                                                                                                                                                                                                                                                |
| `MISSING_ROW`                     | A build of the page of the Clusters whose list renders one row fewer than the Clusters that it holds, the row of one Cluster left out where the view builds its rows, as `DEAD_LINK` and `COLOR` are planted builds; never rows removed from the page, which React owns | Every row: the rows read are fewer than the header of the list states                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `NO_ENTER` and `NO_FOCUS_BACK`    | A listener on the name of a row stops the key Enter before the view gets it; a build whose details give no focus back on Escape, as SPEC-0028 plants it                                                                                                                 | Enter opens the details, and the focus comes back on the name that opened them, of P11                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `NO_EMPTY_STATE`                  | The element of the empty state is removed after a search that matches nothing                                                                                                                                                                                           | The empty state of P10                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `TWO_LINES` and `PARTS_TOGETHER`  | A cell is given a height of two lines; two parts of a cell are moved onto each other                                                                                                                                                                                    | One line, and parts apart                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `NO_TOOLTIP`                      | The tooltip of a cell that is cut is removed                                                                                                                                                                                                                            | A long value has a tooltip                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `OVERLAP` and `OVERFLOW`          | The value of a row of the details is moved over its label; an element of the page is given a width wider than the window                                                                                                                                                | Nothing overlaps, and nothing overflows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `LOW_CONTRAST`                    | In `high-contrast`, the background of a mark of a mixed tone is set near the color of its word; and that of a mark of Unknown too                                                                                                                                       | The 7 to 1 of P11 on the first, and not on the second, which is measured alone                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `NO_OUTLINE`                      | The outline of the name of a row is taken away as a style of its own                                                                                                                                                                                                    | The focus that is drawn, of P11                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `PAGE_ERROR` and `FAILED_REQUEST` | The frame logs an error; the frame asks the API of the cluster for a kind that it does not serve                                                                                                                                                                        | The first two checks of P9; and, with the cluster answering in both ways, a failed check of a view and no failure of the environment (P16)                                                                                                                                                                                                                                                                                                                                                                                              |
| `WRITE`                           | A label on the Cluster of `healthy`, through the API of the host in the frame, removed at the end through the scripts, as the session of the tree plants it (`integration/__tests__/cluster-tree.tests.ts`:1592-1619)                                                   | The last check, twice: a request that is not a read, and a version that moved                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `WRITE_CORE`                      | A label on the Namespace of `healthy`, through the API of the host in the frame, a request to the core API, removed at the end through the scripts                                                                                                                      | The last check, on the request. The run prints that `writesOfTheFrame` of today counts none for it: the write that the check of the two groups would have passed                                                                                                                                                                                                                                                                                                                                                                        |

The two writes are planted on the cluster of the definitions alone. The
plants that write to no cluster run on the demo cluster too, on one entry
each, with `TEST_KIND_CLUSTER_NAME` naming it (R12): they prove the checks on
the pages of the demo, with the setup of the walk of the demo that their cases
repeat, and not the wiring of the walk itself, which no case runs. The plants
of the keyboard path, `NO_OUTLINE`, `NO_ENTER`, `NO_FOCUS_BACK` and the
keyboard half of `MISSING_PART`, run on the demo cluster alone, where the
keyboard path runs, so they are seen in the second pull request (F10).

They are run in the pull request that adds their check, on a machine at
hand that runs the application, or in CI from a branch that is no part of
the pull request, as the session of the tree ran the plants of its page
from the branch of its screenshots (AGENTS.md:1362-1363).

And four of the command, each seen once: with nothing answering on the
endpoint of `--attach`, the second form exits with 2 and leaves records
whose last line says that the environment failed, from which the third form
writes a report with every row `not run`; with a theme that the host does
not have, the walk ends at the case of the theme, with 2; with an
application started on another profile, the first form stops at the check
of the profile, with 2, before it opens a cluster; and with `--walk-only`
on a run where every check holds, exit 3 and "Incomplete".

And five of the screenshots, which the looks at the screenshots of a full
pass asked for ("Manual verification"), each a planted run of the command
on a throwaway branch, since each needs the application: `LIST_SCROLLED`,
every element inside the page that can scroll scrolled after the reset of
`settle`, which must fail a screenshot with "the page is not at its top:
<element> scrolled by <n> px", the element not the page; `FOCUS`, the name
of a row focused as the keyboard focuses it after `settle` takes the focus
off, "a focus shows: ..."; `OUT_OF_WINDOW`, the scroll that keeps an
element in view reset, "the element that the screenshot shows is not
inside the window", "is covered at its top" or "at its bottom by" what the
page draws there, or "is not there", at the details of a node or at the
overview; `COVERED`, an element set over the top of the toolbar of the
list of the overview, found by the search of the list and not by the
selector of the element kept, which must refuse
`overview-every-state-list.png` with "the element that the screenshot
shows is covered at its top by plant-covered"; and `SAME_PICTURE`, the
screenshot of the overview whose search matches nothing written as the
picture of the overview of every state, which must end the run with 1 and
the row of the same picture FAILED with its two files. Their unit cases
hold `settle` on documents of jsdom, given the boxes that the read and
what the page draws there read, the catalog and the report on folders
made by hand.

The session of the two extensions keeps its two plants, each now a branch
inside the case that it plants for (P8): its planted run with
`TEST_PLANT_SECRET_READ` set must fail on the check of the Secrets of its
step 7, "The frame read a Secret", and on nothing else, which the first pull
request records ("Changes to the approved specs").

A planted run is written down as seen failing only once it has run and
failed where it should; until then the notes of the pull request say that
it is still to be seen (kit, `docs/testing.md`, "Checks worth trusting").
The log of each, with its planted line, goes to the reviewer of the diff
(kit, `docs/review.md`, "The independent reviewer").

### Manual verification

The pass takes the place of the check of the themes that the specs of the
views recorded by hand ("Changes to the approved specs"). Two checks stay
with a person.

1. Before a report is handed over, the contributor looks at every screenshot
   of the run (kit, `docs/testing.md`, "What runs when"). Expected: each
   shows the entry of its name, in the theme of its folder, settled, with no
   spinner and no tooltip, its lists at their top and no column dragged. A
   defect that only a screenshot shows gets a check of the walk that fails
   on it, then its fix. The look at every screenshot of the first full pass
   is recorded under "Notes and deviations" at the closure, with its date
   and its commit, since a spec is Verified when its manual checks are
   recorded (kit, `docs/specs.md`, "Statuses").
2. The review of the milestone, which is no test of this spec: its outcome
   is recorded here, with date, role and verdict (P17).

## The plan of the pull requests

The draft is reviewed by a session with none of its author's context, and
the facts of Freelens were probed before the approval, all of F1 to F17 but
the measure F7 and F14, which the second pull request reads in Vitest
("Facts probed in Freelens"; kit, `docs/review.md`, "The independent
reviewer"). The spec is then approved in the pull request
that introduces it, which moves the row of the roadmap to `Draft` and then
to `Approved` (kit, `docs/process.md`, "The loop"). Then three pull
requests, each a slice that is tested on its own and leaves every job of CI
green.

| Pull request                                                | What it adds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Facts that it rests on                                                        | What keeps CI green                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Documents that it completes                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. The walk on the cluster of the definitions               | The catalog with the entries of M1 on that cluster; the functions of P9 to P11 and their readers, but those of the resize and of the keyboard path, which come with the second; `pre-review.tests.ts` and the session of the plants; the attribute of `TextButton` (P10); the wide check of the requests in `tree-checks.ts` ("Safety"); the helper of the case of the theme and of the screenshot, which the session of the tree shares and through which it keeps taking its nine screenshots (P8); the planted read of the Secrets of the session of the two extensions as a branch of the case of its step 7 (P8); the unit tests of the catalog, of the checks, of the registrations and of the reads                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | F2, F3, F4, F5, F7, F8, F9, F13, F15, F16, F17                                | The new session runs in the job of the integration tests of the pull request itself, in the theme of its profile, with no screenshot and no resize, its length measured against the limit of the step (P4); the unit tests in theirs; `tsc -p integration` and `tsc -p e2e/scripts`; knip, whose globs hold the new files (knip.jsonc:24, 34). A change under `e2e/scripts/` also starts both jobs of the test environment and the check of the pins (.github/workflows/test-environment.yaml:26; .github/workflows/e2e-pins-check.yaml:17), which must stay green. The plants of the walk are seen failing, but those of the keyboard path, which the second pull request sees; and the planted run of the session of the two extensions with `TEST_PLANT_SECRET_READ` fails on the check of the Secrets of its step 7 | TESTING.md: the row of the pass in "Layers", the sessions that `pnpm test:integration` runs, a section for the walk and its plants, "Continuous integration". AGENTS.md, "Workflows": the sessions and their variables. The notes of SPEC-0004, SPEC-0005 and SPEC-0028 ("Changes to the approved specs"), and the comment of the plants of the session of the two extensions. The roadmap: "In PR, the first of three"           |
| 2. The walk on the demo cluster, the command and the report | The readers of the resize and of the keyboard path, whose functions the first brings (P10, P11); the entries of the demo in the catalog and the marks of TRY-IT.md (P15); `pre-review-real.tests.ts`, among the sessions of the real tier, with the paths of `test-environment.yaml`; `pre-review.mts`, `pre-review-report.mts` with the section of the decisions under the delegation (P14), `pre-review-reporter.mts` and the script `pre-review` of `package.json`; the `name` of the classes of the errors of the environment, `TargetRefusal` of the scripts among them, and `CommandFailure`, the class of a failed command of the scripts, each with its unit case (P16; F14); the start of the application with `TURBO_LOG_ORDER=stream`, and the end on macOS from a listing of `ps`, with its unit case (P2); the two screenshots more of the restricted session (P8); the end of the screenshots of the session of the tree, which the walk takes over under the command (P8); the keyboard path and its plants, on the demo cluster (P11); the unit tests of the report, of the command, of the reporter and of the walkthrough; the first full pass on a workstation, or the record that it was not run ("The full pass") | F1, F2, F6, F7, F10, F11, F12, F14                                            | The new session runs in the job of the real project, which the paths of the pull request start; the restricted session, changed, runs in the job of the integration tests; the unit tests. The four planted runs of the command and the plants of the keyboard path are seen failing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | TRY-IT.md: the marks, part 5, the theme, what the pass leaves, and the activities of `freelens-capi-mp`, never Idle (P15; F12). TESTING.md: `pnpm pre-review` in "Commands", the session in "Tests of the real tier", what the command writes and downloads in "Safety". AGENTS.md: "Common Commands" and the scripts. The notes of SPEC-0004 and SPEC-0005 for the restricted session. The roadmap: "In PR, the second of three" |
| 3. The full pass in CI                                      | `.github/workflows/pre-review.yaml`, with its job of the first form and the 30 days of its artifact (P13); the cases of `test/environment.test.ts` for it; the first full run in CI, on the pull request itself                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | None. The third part of SPEC-0028 is on `main` at `97458e4` ("The full pass") | The workflow runs on the pull request, by its own paths, ends with 0, and its report is in the pull request; the limits of P2 are revised from its durations                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | TESTING.md, "Continuous integration", with the sentence on what a workflow uploads. AGENTS.md, "Workflows". The notes of SPEC-0004, SPEC-0005 and SPEC-0028 ("Changes to the approved specs"). The roadmap: "In PR, the third of three"; this spec: Implemented                                                                                                                                                                   |

What a probe or the first run of a check finds wrong in a view is fixed
first, in a pull request of its own through the loop, with the check as the
test that fails without the fix (kit, `docs/testing.md`, "Non-regression
policy"): a pull request of this plan does not land with a check that it
knows to fail.

After the third merge comes the closure: the runs of `main` are checked,
the workflow of the pass is dispatched once on `main`, every screenshot of
that run is looked at and the look recorded ("Manual verification"), and a
small follow-up moves the row of the roadmap to `Done` and this spec to
Verified (kit, `docs/process.md`, "The loop").

The pass before the review of M1 is no pull request of this spec. It is
dispatched on `main` once every row of M1 is `Done`, the overview of
SPEC-0006 and the three parts of SPEC-0028 included, each with its entries
in the catalog (P17), and after the closure of the last (kit,
`docs/process.md`, "Milestone review"). It runs in Freelens dev built from
the tag `v2.1.0`; its report and its screenshots stay as an artifact of
the run for 30 days, and at the review of M1 they are brought to the
maintainer on a private page, as the maintainer decided on 2026-12-01
("Notes and deviations"). Proposed: a review that falls after those 30
days dispatches it again (P13).

## Changes to the approved specs

Each is made in its spec, under "Notes and deviations", in the pull request
that needs it, and the description of that pull request calls it out (kit,
`docs/specs.md`, "Evidence"). Every change to a session of an approved spec
is in this list.

- **SPEC-0004, SPEC-0005 and SPEC-0028, "Manual verification".** Each keeps
  the check of the themes of its views with its pull requests "until the
  pass before the review of M1 runs it (SPEC-0007)": SPEC-0005 and
  SPEC-0028 show the screenshots in a comment of the pull request, and
  SPEC-0004 records them with it. From the third pull request of this spec,
  the check of the themes of a pull request that touches a view is a run of
  the workflow of the pass, dispatched on its branch, or the way of the kit
  for a pull request from a fork (P4).
- **SPEC-0005, "Tests" and "Manual verification": the session of the
  tree.** In the first pull request the case of the theme and the
  screenshot move to a helper that it imports (P1), and it still takes its
  nine screenshots. In the second, which brings the command, it takes no
  screenshot any longer: the walk takes each of its nine under the
  command, the details of a Machine of `rolling-out` and the trees from
  their top included (P7, P12). Its checks, its planted runs and its case
  of the theme stay.
- **SPEC-0004, P23, and SPEC-0005, "With a restricted identity": the
  restricted session.** It gains two screenshots, of Restricted and of
  Partial on the page of the Clusters, and takes its four through the
  shared helper (P8). In the second pull request, which completes the notes
  of both specs.
- **SPEC-0004, P18, and SPEC-0005, P5 and P17: `TextButton`.** It gains the
  attribute that says what it opens (P10). No view shows anything else, and
  the unit cases of the details assert the attribute. In the first pull
  request.
- **SPEC-0005, "Safety": `integration/__tests__/tree-checks.ts`.** It gains
  the function that counts a request that is not a read to any group
  ("Safety"). `writesOfTheFrame` and the session of the tree do not change.
  In the first pull request.
- **SPEC-0028, P18: the session of the two extensions.** Proposed: its
  planted read of the Secrets, a case of its own on `TEST_PLANT_SECRET_READ`
  at `97458e4` (`integration/__tests__/clusters-kamaji.tests.ts`:651-658),
  becomes a branch at the start of the case of its step 7, the check of the
  Secrets that it plants for (:660), as the read of the TenantControlPlanes
  is a branch of the case of step 6 on `TEST_PLANT_TENANT_READ` (:621-629),
  and the comment of its plants says so (:44-46). A normal run then
  registers no planted case and skips nothing (P8, P16). The planted run
  with `TEST_PLANT_SECRET_READ` set must still fail, on the check of the
  Secrets of step 7 alone ("The frame read a Secret"), and the pull request
  records that run ("Seen failing"). Nothing else of it changes: the full
  pass runs it with its screenshots and its writes (P8). In the first pull
  request. No other session that the command runs registers a planted case
  (P8), so no other spec changes for it.
- **SPEC-0028, P19**, which leaves to this spec whether the pass runs on
  the cluster of the definitions too: it does (P7).
- **SPEC-0002, "Scope"**, which leaves the pass to a spec of its own:
  nothing of it changes, and `pnpm pre-review` joins its commands in
  TESTING.md.
- **SPEC-0004 and SPEC-0005: the helpers of the sessions.** Where the
  application has no window or no API or does not answer on its endpoint
  (`connectApp`), the catalog does not list the cluster or its frame does not
  start (`openKindCluster`, and the open of the restricted identity), the frame
  shows no entry of the sidebar (`navigateCluster`), or has no API of the host
  or no store of namespaces (`selectNamespaces`), the extension is not
  installed and enabled (`installExtension`, `installExtensionFile`), the
  pinned package of the Kamaji extension cannot be downloaded, or the profile
  holds the Kamaji extension, the helpers raise an `EnvironmentFailure`, which
  extends `Error`, with the same message and the error that it wraps as its
  cause (P16). A checkout that the host marks Incompatible is no such failure:
  its own `engines.freelens` is what the host refuses, so `installExtension`
  fails the check saying so. A session that catches an `Error` gets what it
  got. In the second pull request and its fix rounds; the notes of both specs
  say so.
- **SPEC-0002: `TargetRefusal` and `CommandFailure`.** The class of the
  scripts (e2e/scripts/commands.mts:319) sets its `name` to the name of the
  class, so that the reporter of the pass classes it by that name (P16;
  F14). Proposed: a class beside it, `CommandFailure`, with its `name`, is
  what the scripts throw where they throw a plain `Error` today, when a
  command does not complete or fails (e2e/scripts/commands.mts:255, 260,
  2036), so that the reporter classes a failed command as a failure of the
  environment by its `name` (P16). It extends `Error` and keeps the
  message, so a caller that catches an `Error` gets what it gets today. No
  script changes what it does. In the second pull request, each with its
  unit case.

## Notes and deviations

Filled during implementation. What the draft already knows:

Where the pass departs from the kit, and why.

| The kit                                                                                                                                                                | This pass                                                                                                                                                                                          | Why                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The pass runs in a real Freelens (kit, `docs/review.md`)                                                                                                               | In Freelens dev built from the tag `v2.1.0` (R1)                                                                                                                                                   | It is the harness of every session of this extension, as the template has it, and the kit puts the pass on "the same machinery" (kit, `docs/testing.md`, "Layers"). As the maintainer decided on 2026-12-01: the first decision below                                                                                                                                                               |
| It runs on the demo cluster                                                                                                                                            | On the demo cluster, and on the cluster of the definitions                                                                                                                                         | The demo holds two Clusters; every other state exists as a fixture alone (P7)                                                                                                                                                                                                                                                                                                                       |
| It takes the list of the views from the registrations                                                                                                                  | The views from the registrations, what to open in each from a catalog, and a test that fails when they disagree, on any field of the registrations (P5)                                            | A registration names no object, no state and no way to reach one                                                                                                                                                                                                                                                                                                                                    |
| A screenshot of the details of every object of the demo                                                                                                                | Every object checked; one node of each kind photographed                                                                                                                                           | A screenshot is there to be looked at (P12)                                                                                                                                                                                                                                                                                                                                                         |
| It opens every write dialog                                                                                                                                            | None in M1                                                                                                                                                                                         | M1 registers no action (R7); from M3 (P17)                                                                                                                                                                                                                                                                                                                                                          |
| The report has a head, one table with two outcomes, and two lists (kit, `templates/pre-review-report.md`)                                                              | Two more verdicts, a third outcome, the themes and the sizes walked in the head, the lists "Not opened" and "Measured", and the section "Decisions under the delegation": the six additions of P14 | A run that could not be judged or was not whole is neither of the two verdicts of the template; a check that was not run is not passed; the maintainer has to know what no screenshot shows; a measure of a run is not written with the checks; the decisions under the delegation go in the report of the milestone, as the maintainer decided on 2026-12-01 (P14, P16; the second decision below) |
| A screenshot is `<theme>-<view>.png` (kit, `templates/pre-review-report.md`)                                                                                           | A folder for each theme, and in it `<place>-<state>...png`                                                                                                                                         | A view is opened in many states, and two runs compare folder by folder (P12)                                                                                                                                                                                                                                                                                                                        |
| The screenshots of a view in each theme come from a machine at hand, or from CI on a branch made for them and deleted after (kit, `docs/testing.md`, "What runs when") | From a machine at hand with `pnpm pre-review`, or from the workflow of the pass dispatched on the branch of the pull request; for a pull request from a fork, the way of the kit                   | The workflow is on `main`, so no branch is made for a branch of the repository (P4)                                                                                                                                                                                                                                                                                                                 |
| A check is seen failing once                                                                                                                                           | Every rule that reads the page has a plant that changes the page                                                                                                                                   | A reader that finds nothing would pass ("Seen failing")                                                                                                                                                                                                                                                                                                                                             |

Where the kit is silent, which is said here so that the kit can settle it
(kit, `AGENTS.md`, "Rules that hold at every step"): it asks no contrast
ratio (P11); it gives a run two outcomes, and none for a run in which
nothing failed and something was not run (P16); it does not say how the
report reaches the maintainer, or for how long it is kept, which the third
decision below settles for this extension (P13); and its template of the
report has no place for the decisions that it lists "in the report of the
milestone", which the second decision below settles (P14).

Decisions of the maintainer. The draft asked three questions, each with a
default that it took meanwhile, and the maintainer answered them on
2026-12-01, each with the option that its question proposed. Each answer
below is first written as it was decided; what follows it, the sources and
what it changes, is the draft's. Of the defaults of the draft, the first is
what was decided; the second had kept the list in the specs alone; the
third had the artifact of CI as what the review reads, with no private
page.

1. **The packaged release.** Decided by the maintainer on 2026-12-01: the pass
   before the review of M1 runs in Freelens dev built from the tag `v2.1.0`; the
   packaged release of Freelens is tried at the release, in M4, as for every
   extension. The sources that the draft gave for its default: the kit has the
   pass on "the same machinery on the demo cluster", and the row "Integration in
   Freelens" runs on "the harness of the template" (kit, `docs/testing.md`,
   "Layers"); the harness of this repository is Freelens dev over the protocol
   (TESTING.md:14; R1); and the roadmap puts the official package at the exit of
   M4 (ROADMAP.md:98-99), where P17 leaves it to SPEC-0027. The review itself is
   held in a real Freelens (kit, `docs/process.md`, "Milestone review"). What it
   changes: nothing of P2 to P16; the scope says where the packaged release is
   tried ("Scope"), and the plan when the pass before the review of M1 runs
   ("The plan of the pull requests").
2. **The decisions under the delegation.** Decided by the maintainer on
   2026-12-01: the decisions taken under the delegation, of SPEC-0002 to
   SPEC-0005 and SPEC-0028, go in a section of the report of the milestone, each
   with the link to its spec. The sources: the kit has them listed "in the
   report of the milestone" for the maintainer to confirm at the review (kit,
   `docs/process.md`, "Delegation for a milestone", "Milestone review"), and the
   five specs record their approval under the delegation (SPEC-0002 to SPEC-0005
   and SPEC-0028, "Approval"). What it changes: P14 gains the section and the
   way the writer fills it from the specs, which is proposed; the unit cases of
   the writer gain it ("Tests"); the second pull request writes it; TRY-IT.md
   says how to read it (P15).
3. **Where the report stays.** Decided by the maintainer on 2026-12-01: the
   report and the screenshots stay as an artifact of the run of CI for 30 days,
   and at the review of M1 they are brought to the maintainer on a private page.
   The sources: the kit uploads the screenshots of CI as artifacts of a run
   (kit, `docs/testing.md`, "What runs when"), and says that the report is in
   the maintainer's hands before the review (kit, `docs/review.md`, "The
   pre-review pass"). What it changes: P13 says it, and P15 has TRY-IT.md say
   it; the workflow sets the 30 days on the upload ("Tests"), and a review that
   falls after them dispatches the pass again, which the draft proposes (P13);
   the pass before the review of M1 is dispatched so that its artifact is in its
   30 days at the review ("The plan of the pull requests").

The facts F1 to F6, F8 to F13 and F15 to F17 were probed before the
approval, and each is written above with what was tried and what it
showed, and the rule that stands on it; F7 is measured by the pull
requests, and F14 was read in part and is read whole in the second. No rule
that waits for a probe is left waiting at the approval (kit,
`docs/specs.md`, "Evidence"): the parts that the probe did not reach each
have a rule that runs on its own (P16).

The second revision of the draft, after the second round of review and the
probe of its facts on a Linux machine under `xvfb-run`. The probe settled
the facts that it reached: each is now written as a fact, and none says
what holds "until probed". F4 and F12 did not hold: the unit test of the
registrations is the rule (P5), and the walk waits for the health of each
Cluster of the demo alone, once in each walk, since `freelens-capi-mp` is
never Idle, which TRY-IT.md is corrected to say (P6, P15). F8 held with a
change: every column that the storage holds is given back, all ten after
any drag, and the storage is read from its file (P10). F11 gave the check
of the profile (P2); F6 the end of the application by the session of its
process group, the folder of `xvfb-run` removed by name and the buses of
the user left (P2, "Safety"); F15 the second proof of "reads only", every
request that is not a GET but the one of the metrics of the host
("Safety"); F2, F3, F5, F9, F10, F13, F16 and F17 the rules of P3, P4 and
P9 to P12. F1 held and is not used yet, for the reasons that it gives. No
row is left `not run` by a fact, and no check left the catalog for "For
human judgment": every fallback that remains runs on its own (P16). The
second round changed the keyboard path, which reads the controls of the
extension where the views draw their focus and measures those of the host
without failing on them (P11); `CI`, removed from the sessions, so that a
session that cannot run skips and is a failure of the environment (P2,
P16); how a registration is named, with no id among them (P5); the
screenshots of the session of the tree, kept until the second pull request
(P8); the rows of the report, from the catalog, and the sizes, taken once
for each cluster (P4, P12, P14); the dispatch of a subset (P4, P16); the
planted builds of `DEAD_LINK` and `COLOR`, and the plants of every row and
of the keys ("Seen failing"); the marks of the decisions under the
delegation (P14); the job of the first form, with two themes (P4); the
`name` of the classes of the errors of the environment (P16; F14); and the
minor points of both reviews. Each fact of the probe is written whole,
with what was tried and what was seen, and cites no file outside the
repository (kit, `docs/specs.md`, "Evidence").

The third revision of the draft, after the third review. The session of the
two extensions came to `main` at `97458e4`, and the draft reads it there
("Upstream reference"). It registered a planted case, which every full pass
would have skipped and counted as a failure of the environment, so the
first pull request makes it a branch of the case that it plants for, as
its other plant already is, and lists the change with its planted run (P8;
"Changes to the approved specs"); the other sessions that the command runs
register none. The rows of the sessions of P8 come from the order of P2,
and their file has a closing line (P13, P14, P16); a failed command of the
scripts gets a class of its own, `CommandFailure` (F14, P16); the command
starts Freelens dev with `TURBO_LOG_ORDER=stream` (P2, P4); the first walk
asked of each cluster takes the sizes on every run, a dispatch too (P4);
the descendants on macOS come from a listing of `ps` by a function with a
unit case, and the first full pass on macOS is where that end is first
seen (P2, P14); `MISSING_ROW` is a planted build ("Seen failing"); the
installed Vitest has a prefix of its own ("Upstream reference"); and
"Safety" lists the temporary folder of the package of the Kamaji
extension. Each rule added is "Proposed:" with its reason.

The first pull request, the walk on the cluster of the definitions. It adds
the catalog with the entries of M1 on that cluster, the functions of P9 to P11
and their readers, but those of the resize and of the keyboard path,
`pre-review.tests.ts`, the session of the plants, the
attribute of `TextButton`, `writesOfAnyGroup` in `tree-checks.ts`, the helper
of the case of the theme and of the screenshot, `theme-shots.ts`, the planted
read of the Secrets of the session of the two extensions as a branch of its
step 7, and the unit tests of the catalog, of the checks, of the registrations
and of the reads, each case seen failing once against a broken line. Each
change to a session or a view of an approved spec is recorded in the notes of
that spec. Decided while implementing, each where the spec is silent:

- Decided under the delegation for M1 on 2026-12-01, where the row of this pull
  request in the plan said otherwise: the readers of the resize of a column and
  of the keyboard path come with the second pull request, and the plan says so
  now. In this one the resize runs only under the command and the keyboard path
  only on the demo cluster, both of the second; their functions, and the unit
  cases of those functions, are in this one.
- The Cluster of a state is read from its namespace, which is named as its
  Cluster (`states.mts`, `kamaji.mts`), so the catalog writes the address of
  every Cluster with no effect.
- The tie of P5 holds before the walk of the demo: the two entries of the
  sidebar, which the walk opens on the demo cluster alone (P7), are listed as
  pending in the catalog, with the pull request that brings them, and the case
  of the registrations fails on a pending view that has an entry. The stub of
  the SDK gains the nineteen fields of the registrations of the host, empty,
  so that the case reads them from the extension that it builds.
- A proof of "Not opened" names its case by the words of its title, which its
  file must hold, and not by a line, which moves: the lines that P7 cites at
  `ab0a489` had moved by `648bd75`. Failed, Stale, Not followed and a refresh
  that failed are proven by named cases of the page of the Clusters, of its
  cells and of the tree; Restricted and Partial by cases 1 and 5 of the
  restricted session.
- The names of the states that are not the happy one, beside `empty`,
  `no-match`, `not-found` and `no-cluster-named`: `address-with-no-cluster`,
  for the details and the tree, as the session of the tree names its
  screenshot, and, for the details of a node, `not-in-tree` and
  `address-with-no-node`. The part of a node is its kind in lower case, and
  `not-found` for the node of `deleting` that is not found.
- A rule that the catalog gives an entry is a rule with something to read
  there, so the catalog holds no flag beside it (P5, P10). A part is an
  element by its role and its name, an element whose text starts with words,
  an element by the test id that the sessions of the views read (R13), or the
  titles of the columns of a list.
- `data-capi-opens` holds what a button opens and its target, split at the
  first colon: `cluster:<namespace>/<name>`, `node:<id>`,
  `tree:<namespace>/<name>`, and `page` alone. SPEC-0008 adds two words,
  `machine:<namespace>/<name>` and `machines:<namespace>/<name>`, which its
  "Notes and deviations" record with how the walk judges them; P10 lists the
  four of this spec, for the review of M2.
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: P10 stays as it is, and the list of all the words is the one of
  the judge of the walk, `e2e/scripts/pre-review-checks.mts`, which the spec of
  each view extends.
- The sessions of SPEC-0008 bring the views of the Machines into the walk, as
  its "Changes to the approved specs" say: two places, the page of the Machines
  and the details of a Machine, with their entries on both clusters, the panel
  of the Machines among the entries of the place of the panel in the details of
  the host, and the page of the Machines among the places opened on every
  state. No view is listed as pending after them (`PENDING_VIEWS`). The places
  of the walk on the cluster of the definitions share 15 minutes, no longer 13,
  and those of the walk on the demo cluster 17, no longer 14, so that each
  place of M1 keeps about the limit that it had; the limits of the steps that
  hold the walks do not change, and the restricted session leaves the step of
  the tests of the integration workflow for a step of its own, so that the
  other sessions of that step end within the 600 seconds that the 900 of the
  places leave them. The "Notes and deviations" of SPEC-0008 record
  the entries and their numbers, and that step ("The entries of the pass").
- `writesOfAnyGroup` leaves out a `POST` whose path is `/api/metrics`, on any
  host, its query ignored, and counts every other request that is not a GET.
- The case of the theme of `theme-shots.ts` reads and logs the theme of each
  frame also in a run that names none, and asserts nothing then (F2); the
  session of the tree, which returned at once before, takes it as it is
  (SPEC-0005, "Notes and deviations").
- The walk on this cluster is one case for each place, its entries in the
  order of the catalog, and the check of the window runs before each case
  whose entries depend on it, by the time that the slowest case took so far
  (P6). The empty state of the search of the tree is its count, "0 nodes
  match", with no row (SPEC-0005, P15). The tooltip of a cell that is cut is
  read by a hover, as `tooltipLines` reads it, at the small size alone. The
  background under a mark, for its ratio, is composed from the backgrounds of
  the elements under it (`underOf`, below). Two colors are the same
  when each channel is within one step of 255 and the alphas within a
  hundredth.
- The namespace that holds no Cluster, for the entry `empty`, is read on the
  cluster as the walk starts, `default` when it holds none.
- The session of the plants opens nothing unless the variable of one of its
  plants is set, `TEST_PLANT_<NAME>` with the names of the table of "Seen
  failing". `TEST_PLANT_WRITE` is also the variable of the planted write of
  the sessions of the Clusters and of the tree, so a run with it set plants a
  write in each, which each must see.
- Decided while fixing the reviews of this pull request: the planted builds
  `COLOR`, `DEAD_LINK` and `MISSING_ROW` are no case of the session of the
  plants. Each is a patch file of the throwaway branch that sees the plants
  of this pull request fail, applied to the views before the build, in a job
  of its own, where the walk itself fails on the build made from it, as a
  patch of the branch of the screenshots planted a page of SPEC-0005. `COLOR`
  gives the rule of a mark with a tone, `.mark.mark[data-tone]` of
  `src/renderer/components/marks.module.scss`, the color `#8e9297`: run in
  `freelens` light, the colors of P10 must fail on the marks of the lists,
  the word not the color of what holds it, and the unit test of the
  stylesheets fails on that branch too. `DEAD_LINK` changes the name at the
  end of the link that `selfLinkOf` of `src/common/views/cluster-details.ts`
  gives a reference: what a reference opened must fail on the states of F17,
  and the failed requests of P9 on the GET answered 404, on the entries whose
  references the walk follows. `MISSING_ROW` hands `KubeObjectListLayout` of
  `src/renderer/pages/clusters-page-v1beta2.tsx` every row but the first:
  every row must fail, the rows read fewer than the header of the list
  states. Their cases, which ran the check on whatever build the application
  had, are gone.
- Decided while fixing the reviews of this pull request, where six plants
  could not fail or passed whatever they planted: each planted case runs the
  readers and the functions of the checks of its entry twice, first on the
  page as it is, where the words of its plant must not be found, then after
  the plant, where they must, so that the plant alone fails its check. A
  plant changes the element that the reader of its check reads, found by the
  test ids of the sessions, never by the words that the reader looks for, and
  fails its case, saying so, when that element is not there: `BORDER` and
  `LOW_CONTRAST` a mark that carries a tone, the N/A of a Cluster that is
  deleting carrying none; `PARTS_TOGETHER` the second of two marks drawn in
  one cell, moved back onto the first by the distance between their boxes;
  `NESTED_LINK` the link of the infrastructure cluster of `healthy`, whose
  control plane, of Cluster API, is a button; `NO_EMPTY_STATE` the element of
  the empty state of the list of the host, `.NoItems`, as the sessions find
  it; `NO_TOOLTIP` the badge of a name, replaced by a copy of it that holds the
  name made longer than its cell and carries no tooltip of the host;
  `TWO_LINES` the button of the name, which keeps its text on one line itself;
  and `OVERFLOW` the page of the Clusters, taken out of the flow as the drawer
  of the details is, since the main layout of the host clips what overflows
  in its flow (`.contents`, `overflow: hidden`), which the width of the
  document never shows. A plant on the rows of a list is applied after the
  first run, whose reader of every row leaves the list at its top, and follows
  its row: the frame plants again each row of it that the list draws anew,
  until the frame is loaded again, since the list of the host draws only the
  rows in view.
- Decided while fixing the reviews of this pull request: a planted case undoes
  its plant, the size of the window and the page loaded again, also when its
  check did not fail as it should, so that no plant reaches the next case; the
  end of the session of the plants tries each of its steps whatever failed
  before it, the undo of each write, the disconnect and the close, and fails
  last with every step that failed; and the session expects no Kamaji
  extension in the profile, as the walk does.
- Decided while fixing the reviews of this pull request: the session of the
  plants reads the theme that both frames show once the cluster is open, with
  the case of the theme of the walk, and its checks judge the contrast in that
  theme, never in the one that a plant names; `LOW_CONTRAST` fails at its
  start, naming the theme, when the frames do not show `high-contrast`, which
  the profile of its run sets.
- Decided while fixing the reviews of this pull request: the limits of the
  places fit the step of the tests together (P4). The step has 1500 seconds,
  of which the sessions before and after the walk took 654 in the first run
  of this pull request, and the walk 120, so the places share 13 minutes:
  each has a minute and a share of the rest by its number of entries, 80,
  235, 80, 269 and 114 seconds for the 71 entries of the places in their
  order. A place opens no entry once it is 30 seconds from its limit, names
  each entry that it did not open, and fails; a case that Vitest stops at
  its limit opens no entry after it, and the next case and the end of the
  walk start once its loop has ended, so that one loop at a time drives the
  frame.
- The unit test that the walk only reads lists `pre-review-real.tests.ts`
  among the modules of the walk as pending, and fails once it is there until
  it leaves the list.

The first run in CI and the two reviews of this pull request found defects of
the walk, none of the views of `main`, and each is fixed in the walk, never by
a rule made looser. Decided while fixing the catalog, the checks and their
readers, under the delegation for M1:

- A part of a cell of marks is an element drawn with a width and a height, as
  the session of the tree reads it: the badge of the host holds, after its
  parts, an empty element of no height. Every problem of the parts names its
  entry.
- The count of the header of a list of the host is read from the element of
  the count, `.info-panel`, and matched with no boundary after it: the host
  draws the parts of its header with no space between them, "Workload
  Clusters24 itemsNamespaces: ...".
- The empty state of the list of the host is read where the sessions read it,
  `.NoItems`, and its words are either of the two that the host draws there:
  "No items found." with a filter on, followed in the same element by the link
  "Reset filters?", and "Item list is empty" with none
  (freelens:content.tsx:457-479). An exact match of "No items found." matched
  neither (`emptyStateProblems`).
- The rule of overlap reads the parts that the views of the extension draw.
  The rows of the labels, the annotations and the finalizers that the metadata
  of the host draws itself, `.DrawerItem.labelsOnly`, pull their value over the
  column of the label by a negative margin, on purpose
  (freelens:drawer-item.scss:53-57): they are left out of its boxes, and read by
  the other rules of the details.
- An entry is read once every drawer of the frame has ended its slide, its
  right edge at that of the window, as the session of the tree waits for one: a
  drawer of the host enters from `translateX(100%)`, and the width of the
  document measured during the slide held the part still out of the window.
- The parts of a header are three headers: that of a list of the host, its
  title, its count, its filters and its search; that of the page of the tree,
  its first element; and the title of a drawer, its text and its icons. Each
  is a group of boxes of the rule of overlap, beside the cells of each row and
  the label and the value of each row of the details, and the rule counts the
  groups that it read. A page of the tree that draws no tree has its header
  read alone.
- The catalog gives each rule of P10 to every entry where the column
  "Entries" gives it, with something to read there: the overlap and the
  overflow to every entry, the states that are not the happy one, `empty` and
  `no-match` among them; no link in a link to every entry whose view draws an
  `a` or a `button`; the colors and the contrast to the details of a node that
  draw a mark; the references to the details of a node of `deleting`. Seven
  entries draw no `a` and no `button`, so the rule of nested links has nothing
  to read there: `clusters empty`, a list with no row and no filter; the
  search of the tree with no match, whose search and refresh are no `a` and no
  `button`; and the details of a Cluster that is not found or whose address
  names none, the tree whose address names no Cluster, and the details of a
  node that is not in the tree or whose address names none, each a sentence
  alone. The node of `deleting` that is not found has no status, and draws no
  mark. A unit case writes the rules of each kind of entry from P10 apart from
  the catalog, and fails when an entry carries another set.
- The details of a node open the address of the IPAddressClaim of `no-status`
  too, its IPAddress, which P7 names with the claim; its health is N/A, and it
  draws no mark. A unit case pins the six nodes that P7 names, the Machine of
  `remediation` among them.
- One line, the colors and the contrast read every row of a list, window by
  window as the reader of every row scrolls it, each cell and each mark once by
  its row, and never the rows drawn once the list is back at its top alone. A
  mark is told by its row, the Cluster of a row of the page, the id of a row of
  the tree or the label of a row of the details, and by its place among the
  marks of that row.
- The rule of the tooltips runs in the suite of a pull request too, on the
  entries that carry it: the walk makes the window 1024 px wide for the entry,
  once, reads every row there, and gives the window back, so that the resize
  of a column stays the one check that the suite leaves out (P10). A cell is
  cut when the cell or an element in it, such as the badge of a name, clips
  content wider than its box, as the sessions measure a name, and is hovered
  on that element; the host wraps in `.content` the cells of the head alone.
  The rule counts the cells that it judged, and writes under "Measured" how
  many were cut. A cell whose tooltip has not shown in 10 seconds has none: the
  session of the tree saw 27 tooltips in 2.4 seconds in the first run in CI, and
  a page with many cells cut and no tooltip would otherwise take a view timeout
  for each. In those seconds it is hovered again after each hover that showed
  none in two, since the row that a list draws anew under the pointer shows no
  tooltip until the pointer enters it again, and "Measured" says why each did
  not: in two runs of 2026-12-28 and 2026-12-29 one cell of the 273 of the
  overview read as a cell with none, not the same in both, and the log could not
  say why.
- The rule of the empty cells counts the cells that it judges, those under a
  head whose id or title is one of its columns (`judgedCells`): a head renamed
  out of them reads nothing, and fails, rather than passing cells that it never
  judged.
- The word of a mark is compared with the color of the element of the host
  that holds it, read as the token of its place through an element made for
  it, as the token of a tone is read: `--textColorPrimary` in a row of a list or
  of the tree, and in a row of a table in the details, `--drawerItemValueColor`
  in the value of a row of the details (F9). The element of the extension
  around the mark, which the reader compared with before, takes a color
  authored on it together with the word.
- A reference to the tree is judged by the title of the page of the tree,
  "Cluster Tree: <name>, <namespace>", beside the page and the parameter
  `cluster` of its address.
- A request of a frame that failed with no response is a failed request, but
  one that Chromium reports as `net::ERR_ABORTED`, as P9 says; the recorder
  kept its error, and the check had left out every one. No refusal expects
  one, since a refusal is expected by its status.
- A word of a text is judged raw without the punctuation around it, so that
  "(1234567)", "1234567," and "1234567s)", as a tooltip writes them, are raw;
  a unit may be in capitals, `2097152Ki`.
- The unit test that the walk only reads also fails on a call of kubectl whose
  verb is not written in the call, in a variable or in a spread of one, and on
  kubectl run through a process of its own: a write of the session through
  kubectl is no request of a frame, which the second proof records, and a
  label on a namespace changes no object of the fixtures, which the check of
  the versions reads.
- A registration of a panel or a menu item is counted among those of its kind
  and its versions by its whole name, so that a panel of `v1beta2` after one
  of `v1beta2` and `v1beta1` is the first of its versions. A view listed as
  pending that is not registered any longer is a problem of the registrations,
  and the list of the pending views ends with the session of the walk of the
  demo: a unit case fails once its file is there while a view is pending.
- Loading is proven by the four cases that P7 cites, the two of the details
  among them: "shows the spinner, never Unknown, in the place of the marks
  whose inputs are still loading" was left out, and a unit case now names
  each.
- An entry is named in the problems of its checks by its place, its state and
  the part that its screenshots name (`entryName`): the tree of a state as it
  opens and with every node expanded, and the two nodes of `no-status`, are
  told apart.
- A link of the host followed from the details of a Cluster or of a node opens
  its details over those of the extension, which stay open under them, by the
  title that they had before the click; and a second reference with the same
  text, or the same target, is followed through its own control, by its place
  among those that share it.
- The color under a mark, for its ratio, composes the backgrounds of the
  elements under it that are not transparent, from the nearest, down to the
  first that is opaque (`underOf`): one with an alpha lets the next show
  through, where the reader took the nearest as opaque. White, the canvas of a
  frame, is under them when none is opaque; whether a theme leaves a frame with
  no opaque background is seen in the app alone.
- TESTING.md says which checks the walk runs, each on the entries
  that the catalog gives it, one line and the tooltips among them, and what
  the test that the walk only reads fails on.
- A value of a row of the details that a view leaves empty is a row with no
  value, though the host draws a dash in it (freelens:drawer-item.scss:36-38):
  the dash is the host's, and the rule asks the view to hide an optional row or
  to say "N/A" (P10). The rule reads the text of the value, which holds no
  dash.
- Decided while making the plants agree with these readers: the badge of
  `NO_TOOLTIP` is a copy, never a badge deaf to the pointer, and the plant
  runs at the size of the walk. The walk hovers a cell that is cut on the
  element that cuts it, by its test id, and waits for that element to receive
  the pointer: a badge deaf to the pointer took no hover, and showed no tooltip
  only once the bound of the tooltips had passed, while the hover went on
  trying. The host binds the tooltip to the element of the badge, with
  listeners of the pointer (freelens:tooltip.tsx:86-88), which a copy does not
  carry. The check makes the window 1024 px wide for the rule of the tooltips
  and gives it back, and the plant follows its row through both.
- Decided while making the plants agree with these readers: every other plant
  changes the element that the reader of its check reads now, and expects the
  words that the check writes now, after the name of the entry, so no word of
  a plant changed. `EMPTY_ROW` empties the value of the row Tree, which the
  reader of the rows of the details reads as its text, with no dash; the marks
  that `BORDER`, `LOW_CONTRAST` and `PARTS_TOGETHER` change are read window by
  window by the reader of the marks, and by the reader of the parts among the
  children of what holds them; and every name of the fixtures, which
  `TWO_LINES` lets wrap, wraps at its hyphens. `OVERFLOW` stays planted out of
  the flow, since this pull request adds no reader of the widths of a view.
- Decided while making the plants agree with these readers: a second
  reference with the same text, or the same target, needs no other change than
  the one above on the links of the host, since the walk judges that what
  opened is what the reference read names, the details of the host at the
  address of its `href`, or the target of its `data-capi-opens`
  (`openedProblems`): a control that is not the one read fails there.
- Decided while fixing the wait for the slide of a drawer, which the walk in
  the CI of this round waited for in vain on the places cluster-details and
  host-details: the host keeps no closed drawer. `Animate` sets the class
  `leave` on a drawer that closes and renders nothing at the end of its
  slide, 100 ms; a drawer opened again within that slide cancels that end and
  keeps `leave`, which comes after `enter` in the rules of the host, so the
  drawer stays open out of the window, to its right
  (freelens:animate.tsx:60-89; freelens:animate.scss:25-39). The walk opened
  the details of an entry a few milliseconds after the address of its page
  had closed them: the entries opened again to follow their references,
  `healthy` and `deleting` of cluster-details and `healthy` of host-details,
  and once `scaling-up-held`, had their own drawer kept out of the window,
  and the wait ran out its 60 seconds. So the walk waits for every drawer to
  leave before the address that opens the details, in the three ways that
  close them first: the page of the Clusters, the list of the host and the
  node of a step (`left`); and the wait for the slide still reads every
  drawer, since each drawer that the frame then holds is open or sliding. A
  wait that left out the drawers with `leave` would have had the walk read
  details that the window does not show. The waits read the page, so they
  have no unit case ("Seen failing"): only the walk in CI shows the drawers
  leave and the details open, since no machine at hand runs Freelens.
- Decided while taking `main` in, once the third pull request of SPEC-0006 had
  brought the page of the overview and its entry of the sidebar there before
  this one: P17 has a view add its entries in the pull request of its sessions,
  and of that pull request and the one of the walk, the one that lands second.
  The sessions of the overview come with the fourth pull request of SPEC-0006,
  which lands after this one, so its page is listed as pending with that pull
  request, and its entry of the sidebar, which the walk opens on the demo
  cluster alone (P7), with the walk of the demo, as the other entries of the
  sidebar. Since the session of the walk of the demo fails a unit case while a
  view is pending, of the walk of the demo and the sessions of the overview, the
  pull request that lands second leaves nothing pending. The case of the
  registrations that names the pending views lists the four, and the case of a
  page more names a page that is not registered.
- Decided while fixing the first run of `main` after this pull request came
  there, which failed on `clusters every-state: nested-links: nothing read`,
  where the run of the pull request had read 24 controls: a list draws its rows,
  and the controls of its rows, a frame or more after the parts that the walk
  waits for, and the reader of nested links read once, first among the readers
  of an entry. It now reads again until it finds a control, within 10 seconds,
  since an entry gets that rule only when its view draws an `a` or a `button`;
  an entry that draws none by then still reads nothing. The wait reads the page,
  so it has no unit case: only the walk in CI shows it.
- Decided while fixing the fourth pull request of SPEC-0006, which landed second
  (P17): the page of the overview has three entries on the cluster of the
  definitions, in a place of its own, `overview`, opened at its address with
  `show=all`, so that its list holds every Cluster of every state: the page, its
  parts found by the test ids that its sessions read (its panels, "Why", "What
  is changing", the providers and the names of its list), never by the titles of
  columns, since its parts hold three tables beside the list, and read by the
  rules of a list on its list alone, with the ids of its columns
  (`OVERVIEW_COLUMN_IDS`), and by overlap, nested links, colors and contrast on
  the whole page; the search of its list that matches nothing, its empty state
  read as on the page of the Clusters, the rows of the search counted on its
  list alone; and the page on a namespace that holds no Cluster, its state Empty
  of SPEC-0006, P15, its panels and its providers there, read for its empty
  list, its controls and its boxes, as the page of the Clusters with no Cluster
  is, but for the controls, which the overview still draws, the buttons of its
  filter and the doors of its providers. The count of the rows against the
  header of the list stays with the page of the Clusters, whose header the
  reader of the walk reads, the first of the frame. Its screenshots are those of
  a page, 1280, 1024 and 1920 px wide, and its questions those of the cells and
  the words, with whether the numbers, "Why" and "What is changing" say at a
  glance which Clusters need a look, and why. The page leaves `PENDING_VIEWS`;
  its entry of the sidebar stays there, with the walk of the demo. The overview
  is not among the places opened on every state, whose entries open each state
  apart. The cluster with no Cluster API of SPEC-0006, P18 is not a cluster of
  the walk yet (P17, "A cluster"): its session reads the overview there. Only CI
  shows whether the walk passes on the overview; a check that finds a defect of
  the view is recorded and left to the main session, never a rule made looser.
- Decided in the second fix round of that pull request: its run in CI waited
  in vain for the parts of the entry `every-state` of the overview, whose test
  ids the page draws in the state of its list, so the two other entries did
  not open. The wait names the parts that it did not find, so that the next run
  tells which; the parts of the entries stay as they are until it does.
- Decided in its third fix round, after the next run in CI named the part,
  `capi-overview-name`, and the whole walk run again before CI showed why: the
  frame was at `overview?show=all&search=pre-review-no-match`, the list
  "Filtered: 0 / 24". Freelens 2.1.0 keeps the words of the search of a list
  for the frame, by the namespaces of the filter and the placeholder of the
  input, and gives them back to the next list that mounts with the same ones,
  in its input and in the address
  (freelens:packages/core/src/renderer/components/input/search-input-url.tsx:
  95-110; persistent-search-store.injectable.ts:12-38): the words of the entry
  `no-match` of the page of the Clusters came back in the list of the
  overview, which drew no row; the place of the overview alone, run before CI,
  opened it. The walk was wrong, not the view: an entry that searches now
  clears its search as it leaves (`leaveEntry`), with Escape in the input,
  which the host clears at once in the address and in what it keeps
  (search-input.tsx:64-80); a search left uncleared is a problem of the
  entry. A clear of the search as the next entry opened came too early: the
  input gives the words back as it mounts, after the address was read. The
  same run of the place alone found the part wrong too: every row draws the
  name, so the part was found 24 times and not once (P9). The list of the
  overview is found, as the list of the page of the Clusters is, by the titles
  of its columns (`OVERVIEW_COLUMNS`), which the walk reads from the head of
  the list of the host where the page holds one, apart from the tables of its
  parts, and from every head of the page else, as for the tree. The unit case
  of the entries holds the part, seen failing on the part before; the reader
  and the clear have no unit case, and the walk shows them.

What the spec got wrong or left unsaid, beside the decisions above: R16 has
`writesOfTheFrame` keep `cluster.x-k8s.io` and `apiextensions.k8s.io`; on
`main` it keeps `kamaji.clastix.io` too, since SPEC-0028, so its gap is the
core API and every other group, which `WRITE_CORE` shows. F14 stays with the
second pull request, which writes the reporter. F7 is measured for the walk on
this cluster by the first run of this pull request in CI, in the job of the
integration tests on `ubuntu-24.04-arm` (P4): the step of the tests ran 774 of
its 1500 seconds, of which the walk took about two minutes, from the start of
its session to the end of its check of "Safety", at 1280 by 900 with no
screenshot, no resize and no tooltip; its 70 entries opened in 8.9, 50.9,
18.4, 20.9 and 8.4 seconds by place, with the 30 references that four of them
followed. So the limit of the step needs no change, the walk needs no step of
its own and no apply of its own (P4, P6), and the places share the room that
the step leaves (the limits above). The second pull request measures the walk
of the demo, the start of the application and the command.

What this pull request leaves: the resize of a column, the screenshots and the
sizes, which run under the command; the keyboard path and its plants, and
`NO_RESET`, with the walk on the demo cluster; the entries of the demo and the
marks of TRY-IT.md; `pre-review-real.tests.ts`, the command, the report and the
reporter, the `name` of the classes of the errors of the environment and
`CommandFailure`, the two screenshots more of the restricted session, the end of
the screenshots of the session of the tree, and the unit tests of the report,
of the command, of the reporter and of the walkthrough: the second pull
request. The workflow of the pass and its first full run: the third. The
planted runs of this one, the planted builds and the session of the two
extensions with `TEST_PLANT_SECRET_READ` among them, are seen failing before
it is merged, in CI from a throwaway branch that is no part of the pull
request, made once the fixes of its reviews are in, since no machine at hand
runs the application: until then they are not written down as seen failing.

The second pull request, the walk on the demo cluster, the command and the
report, in part. It adds the readers of the resize of a column and of the
keyboard path, with the functions that judge what they leave; `CommandFailure`
and the `name` of `TargetRefusal` in the scripts; `EnvironmentFailure` in the
helpers; the reporter of the pass; what the command decides, in a module with no
effect; the writer of the report; the records, the screenshots and the resize
of the walk on the cluster of the definitions under the command; the command
`pnpm pre-review` in its three forms; and the unit tests of the report, of the
command and of the reporter, each case seen failing once against a broken line,
the line printed as it was mutated. Decided while implementing, each where the
spec is silent:

- What the command decides is in `e2e/scripts/pre-review-command.mts`, a module
  with no effect, beside the entry `e2e/scripts/pre-review.mts`, which acts, as
  `commands.mts` stands beside `environment.mts`;
  `test/pre-review-command.test.ts` imports the first, never the entry, which
  runs as it is imported.
- `CommandFailure` is thrown by `completed` of `e2e/scripts/commands.mts`, the
  part of the runner of the scripts that judges how a command ended, exported
  for its unit case with results made by hand, and by the call of kubectl as the
  second identity; the messages are those of the plain `Error` before it. Each
  class sets `name` as a field, with no `override`, which the stripping of types
  of Node takes as it is.
- `EnvironmentFailure` is a class of
  `integration/__tests__/extension-helpers.ts` with its `name`. The helpers
  throw it for a cluster that the catalog does not
  list or whose frame does not start (`openKindCluster`), and for the entry of
  the sidebar that a frame does not show before a page of the extension opens,
  and, through `environmentStep`, for the other steps that the environment gives
  a session (the fifth round below);
  the walk throws it for a theme that is not the one of the walk, and records a
  failure of the environment for a screenshot of the large size that is not
  1920 by 1080, for a width or a storage that the resize did not give back, and
  for an `EnvironmentFailure` of the helpers while it opens an entry, after
  which it opens no entry and records each as not run.
- F14, read whole in Vitest 5.1.1, with the reporter, on a probe of cases made
  for it run in a copy of the repository: a case that passed and one that failed
  on an assertion, `AssertionError`; a class that sets its `name`, by that name;
  one that sets none, "Error"; `it.skip`, `it.runIf(false)` and the cases of
  `describe.skipIf(true)` alike, `skipped`, with no error; an error of an
  `afterAll` among the errors of its suite, not of a case; and a file whose
  import throws, no case and its error among those of the file, by its name. So
  the reporter writes a line for each case, and one for the errors of a file or
  of a suite that no case holds; the errors of a file with no case are a failure
  of the environment whatever their names, and every other error is classed by
  its name.
- The reporter writes to the file that `TEST_PRE_REVIEW_SESSIONS` names, in the
  profile, which the command sets for each session; the command then writes the
  lines of the sessions of P8, cleaned, in `<cluster>.sessions.jsonl` of the
  folder of the theme, and closes it with the sessions that it ran. The table of
  the variables of P2 did not name that variable.
- The walk writes its records itself, cleaned by `cleanLine` of the report, in
  the folder of its theme as each is made, so that a walk cut by the limit of
  its step leaves every record that it made (P13, P16): a record is a check of
  an entry by its rule, the five checks of P9 among them, with what its reader
  read and its problems; a measure; a screenshot with its size read back from
  its file; a check not run with its reason; and the closing line. The check of
  the theme is one for the walk, and so is that of the writes, at its end: each
  entry records both.
- The walk takes its screenshots in CSS pixels, so that a file of the large
  size is 1920 by 1080 on a screen of any density, as P12 reads it back;
  `shoot` of `theme-shots.ts` takes that as an option, and the sessions keep
  the pixels of the device.
- The rule of the overflow reads the widths of the frame at each size that the
  walk takes for the screenshots of an entry, 1024 and 1920 beside 1280, once
  the screenshot of that size is taken, and its problems and measures join those
  of the rule of overlap of the entry (P10; F16). The other rules read the page
  at 1280, but that of the tooltips, at 1024 as before.
- The resize drags the edge of the first column of the list, the name, 60
  pixels to the right with the mouse of the window in six steps, and waits 10
  seconds at most for the storage to hold the widths of the drag and then for
  `{}` after the resets. A drag that leaves the width of its column as it was is
  a failed check of the rule; a width that is not back, or a storage that is not
  `{}`, a failure of the environment (P10, P16).
- The keyboard path starts from a focusable element made at the start of the
  body and removed, as a reader of a token makes and removes its element, so
  that the first Tab goes to the first control of the frame; it stops after 300
  stops, which no frame of M1 reaches (F10: 37), and fails then. It reads how a
  control of the host shows its focus as found: an outline, a shadow, or a line
  that the `::after` of its label draws. Enter and Escape are pressed on the
  name of the first row of the page of the Clusters, and Escape on the details
  of a node from their first control. A reader removes an element that it made
  with `removeChild`, since the test that the walk only reads counts a call of
  `remove`.
- The profile of a theme is a folder of `mkdtemp` under the temporary directory
  as the process reads it, with the copies of the kubeconfigs, the folder of the
  restricted session, readable by the user alone, and the main log. Node gives
  the start a session and a process group of its own with `detached`, which is
  `setsid`, so the end sends `TERM` to the group that the id of the start names,
  and reads what is left by that session on Linux.
- The folder of a run is named by its time in UTC, to the second, and the first
  twelve characters of its commit. The sessions of a cluster share the ceiling
  of P2 for that cluster, 25 or 40 minutes, from the start of the first.
- The second form ends with the exit that its walk judges from its folder, as
  the report judges it, with no report written: with the size of 1280 alone,
  its default, or `--walk-only`, it ends with 3 at best, as the second table of
  P16 gives it.
- A walk of the second form that the environment keeps from starting, the
  endpoint, the profile or the cluster, leaves records whose closing line says
  so, from which the third form writes a report with every row not run.
- `NO_RESET` is a case of the session of the plants on the entry that the
  catalog gives the resize, `clusters every-state`, on the cluster of the
  definitions: the check of the resize runs there under the command, so its
  plant runs there too, and not with the walk on the demo cluster. It runs the
  check first as it is, where it must hold, then with its resets skipped, where
  a failure of the environment must name a width not back or a storage that is
  not `{}`, and then gives back every column that the storage holds and waits
  for `{}`.
- The test of the walkthrough holds its function in its own file and tries each
  rule on copies of a document made for it. On TRY-IT.md as it is it asserts the
  commands and the flags of `clusterctl`, found on every call of
  `describe cluster` and the lines that continue it, whatever marks a step; the
  marks, the entries of the demo and the steps with no mark are asserted on
  TRY-IT.md once its steps carry their marks, with the entries of the demo.

What the spec left unsaid, beside the decisions above: the third form, as P2
gives it, takes no argument for the walks that a run asked, which P4 and P16
need to tell a walk that no folder holds and "Incomplete by request"; it judges
against the full pass until the pull request of the workflow gives it the walks,
and the function of the report already takes them. P13 has the command write
the records cleaned, while a walk cut by its step must leave them: the walk
cleans them itself.

The first full pass on a workstation was not run while this pull request was
implemented: no machine at hand to the work ran Freelens then. It ran after the
sixth round, as the paragraph of that run says, below; the job of the first form
in the workflow of the third pull request runs it with two themes on every run,
a start after an end among them ("The full pass"). Of the four planted runs of
the command, the first
was seen failing on a machine with no application: with nothing answering on the
endpoint of `--attach`, the second form exited with 2 and left records whose
closing line says that the environment failed, from which the third form wrote a
report whose rows were all `not run`, with exit 2. The other three need the
application, and are seen in CI: a theme that the host does not have, a start
on another profile, and `--walk-only` on a run where every check holds.

The walk on the demo cluster, decided while implementing it:

- The entries of the demo (P7): the sidebar, by two entries, one for each of its
  registrations, the root entry and the page under it, each photographed,
  `sidebar-demo.png` and `sidebar-demo-clusters.png`, with no rule of P10, since
  the sidebar is the host's, and the checks of P9; the page of the Clusters in
  `default`, the namespace of the demo, a value of the namespaces of an entry of
  its own; the details and the panel of both Clusters; their trees as they open
  and with every node expanded; and the details of the first node of each kind
  that the walk of the tree of TRY-IT.md names, with those of the fixtures of
  `healthy` and `machine-pools`, captured from Clusters of the same templates:
  every kind that the tree of each holds, fourteen for `freelens-capi-md` and
  eleven for `freelens-capi-mp`, each photographed (the fix round below). The
  references are followed on all of them but the sidebar and the page, and the
  keyboard path runs on the entries of `freelens-capi-md`, one of each place,
  the page of the Clusters with both rows, and the node of the Cluster.
- `pre-review-real.tests.ts` waits for the health of each Cluster in the mark
  `capi-cluster-health` of its row, once, before the first entry that opens it,
  outside the deadline of its place, and gives each case twice four minutes more
  than its limit for those waits. Its places share 12 minutes, a ceiling until a
  run measures them (F7; the fix round below). It reaches the demo through
  `openRealProject`, as the sessions of the real tier do, and installs no Kamaji
  extension.
- The plants `NO_OUTLINE` and `NO_ENTER` are a part of the session of the
  plants that runs on the demo cluster, on the page of the Clusters, each first
  on the page as it is: `NO_OUTLINE` sets `outline: none` with `important` on
  the button of each name, and `NO_ENTER` a listener in the capture of the
  keydown of each name that stops Enter.
- The plants that write to no cluster run on the demo cluster too, on one entry
  each, as "Seen failing" says: `BORDER`, `EMPTY_CELL`, `RAW_DIGITS`,
  `TWO_LINES`, `PARTS_TOGETHER`, `NO_TOOLTIP`, `OVERFLOW`, `PAGE_ERROR` and
  `FAILED_REQUEST` on the page of the Clusters in `default`, and `EMPTY_ROW`,
  `NESTED_LINK` and `OVERLAP` on the details of `freelens-capi-md`, each a case
  of a part of the session of the plants that a run on the demo cluster runs.
  Until that part was added, a run on the demo cluster ran the plants of the
  keyboard path alone, and every other case skipped. Four plants have no case on
  the demo cluster, which departs from that sentence: `NO_RESET`, whose check,
  the resize, runs under the command on the cluster of the definitions alone
  (above); `NO_EMPTY_STATE`, since no entry of the demo has the rule of the
  empty state; `LOW_CONTRAST`, which needs the profile in `high-contrast` and a
  mark of Unknown beside a mark of a mixed tone, and TRY-IT.md lists no mark of
  Unknown among those of the demo; and the parts half of `MISSING_PART`, which
  shares its variable with the keyboard half, so that a run on the demo cluster
  holds one case of the plant. The case of `PARTS_TOGETHER` needs a cell of two
  marks, which the demo draws late: the second mark of the activities of
  `freelens-capi-mp`, Remediating Blocked, shows from about four minutes after
  the demo is up (TRY-IT.md, part 1), and the first run of the case, from the
  throwaway branch, reached its plant 1.3 minutes after the demo was up and
  found none. The case waits for the cell, five minutes at most, before it
  checks the page and plants, and past the bound fails saying that it waited
  and for what: the bound is about twice the 2.7 minutes that the first run
  still had to wait, and ends a run 6.3 minutes after the demo is up. What only
  a run on the demo cluster shows: that the cell comes within the bound, and
  that the details of `freelens-capi-md` hold a link in the row of the
  infrastructure, for `NESTED_LINK`.
- TRY-IT.md gains the checkout of Freelens of the pass and its sandbox helper in
  part 1, how to change the theme in part 3, part 5, the pass before a review,
  the folders of the pass left in place in part 6, and in part 4 the activities
  of `freelens-capi-mp`, never Idle (F12).
- The details of every node of both trees are checked in a case of their own,
  after the places: every row of an object that the tree draws with every node
  expanded, `<group>/<kind>/<name>`, opened by the address of the tree that
  names it, with the checks of the details of a node but the references, which
  the entries of the first node of each kind follow, and with the colors and the
  contrast where the details draw a mark; no screenshot, each node named in its
  problems and its records.
- The search of the tree of `freelens-capi-md` with words that match is a step
  of its own, `searchMatching`, which waits for the count of the nodes that
  match, and the refresh another, `refresh`, which presses the refresh of the
  tree and waits for its rows; each entry is photographed, `search` and
  `refreshed`.
- The keyboard path expects the buttons that the parts of its entry name, so
  that the keyboard half of `MISSING_PART`, which removes the row Tree from the
  details of `freelens-capi-md` on the demo cluster, fails it with "Tab does not
  reach the button". A run with `TEST_KIND_CLUSTER_NAME` naming the demo cluster
  runs the two parts of the session of the plants that are written for it, the
  plants of the keyboard path and the plants that write to no cluster, and none
  of the cases of the cluster of the definitions, which a run on that cluster
  runs alone.
- The marks of TRY-IT.md name an entry by its place and its state; a step that
  opens nothing of the walk says why: `clusterctl`, the commands of the cluster
  of the definitions, and the Kamaji extension, which the session of the two
  extensions installs. The test of the walkthrough asserts every rule on the
  document as it is.

What the second pull request still leaves, in its own branch, before it is
reviewed, once the fourth round below is in: its planted runs seen failing in
CI from a throwaway branch, the plants of the keyboard path, the plants that
write to no cluster on the demo cluster and the planted build `NO_FOCUS_BACK`
among them, beside the three planted builds of the first pull request; the
measures of the command, which only a run of the command gives (F7); and its
join with `main` after the fourth pull request of SPEC-0006, which gives the
page of the overview and its entry of the sidebar their entries (the third round
below), which the sixth round made. The fourth round made the patch of
`NO_FOCUS_BACK`, gave `EnvironmentFailure` to the extension that is not
installed and enabled, and read the measures of the walk of the demo and of
the start in the runs of the branch at `7410103`; the fifth round, below,
answers the narrow review of the third and fourth rounds. The sessions of this pull
request ran first in the CI of its branch at `72c2725`, before the fix round
below: the walk on the cluster of the definitions failed on the row
Activities of the details of the node of an IPAddress, a defect of the view
that `main` fixed before the join; the walk on the demo cluster failed on the
sidebar, on the details of the node of each Cluster, on two kinds of
`freelens-capi-md`, on the links of DevCluster and DevMachine, and on the same
row Activities of templates and bindings; the other sessions of the real tier
passed. At `7410103`, after the third round, the runs of the integration tests
and of the test environment passed whole. The third pull request keeps its
row: the workflow of the pass, with the argument of the third form for the
walks that a run asked, the first full run in CI, and the three planted runs
of the command that need the application.

The fix round of the two reviews of the second pull request, decided while
fixing it, each a commit of its own on its branch, before its join with
`main`:

- The second form gives its sessions the endpoint of `--attach`, never that of
  the first form; the setting of the sessions of a walk is built in each form
  by one function with no effect, `walkSettingOf`, with a unit case for each
  form.
- The closing line of the file of the sessions records how each invocation of
  Vitest ended: its status, its signal, and whether the limit of the walk was
  reached, before it started or while it ran. A limit or a signal is a failure
  of the environment, and so is a status that is not 0, but the 1 with which
  Vitest ends on the failed cases or errors that the lines of the reporter for
  that file already count, which would otherwise make every failed check a
  failure of the environment too. The reporter writes, at the end of a run, a
  line for its unhandled errors, classed by their names, and one for a run
  that was interrupted, a failure of the environment.
- A row of "Checks" takes the records of its own entry alone, by the name
  that the walk gives it (`entryName`), and so does the reason of a check not
  run. The records of entries that the catalog does not list, those of the
  case of every node, count once under their place and their rule.
- An entry of either walk that does not open, or a step of it that throws,
  writes a failed record of its own, its parts when it did not open, else the
  rule of the step, and the rest of its checks as not run; a throw of the
  resize after its drag ends the walk as a failure of the environment (P10).
  A throw in the start of a walk, its `beforeAll`, closes it with the line of
  a failure of the environment, whatever the class of what it threw.
- A case of a session of the views that failed in its environment is `not
  run`, with the environment that failed, never a failed check. A case that a
  hook of its suite kept from running carries the names of the errors of the
  hooks above it, and is `not run`, a failure of the environment only when
  those names say so.
- The walk finds the sidebar by the test id that the host draws on it,
  `cluster-sidebar`, which the helpers wait for too. The details of a node
  wait for the parts of its kind: the node of the Cluster for the metadata
  and the status of the view of a Cluster in the tree, any other for the
  metadata of the details of an object; the case of every node takes them so.
  The kind of a node is read from its id, with or without a namespace.
- The kinds of the nodes of the demo are every kind that the tree of each
  workload cluster holds, as the tree of the fixtures captured from the same
  template gives them, which a unit case ties to the scripts and to those
  fixtures: fourteen for `freelens-capi-md`, the templates and the binding of
  the ClusterResourceSet among them, and eleven for `freelens-capi-mp`. The
  first run found no node of ClusterClass and ClusterResourceSet in the tree
  of `freelens-capi-md`, which its case of every node found there later: the
  step that opens the first node of a kind read the rows once, right after
  the page opened; it now looks again, every node expanded, until a node of
  its kind is drawn, within the time of a view. The templates and the binding
  show the row Activities that `main` fixed, with the join.
- A link of the details is judged by the name of the object that it names,
  the last part of the address of its details, against the title of the
  details of the host, `<Kind>: <name>`, or the name alone, never by its whole
  text, which on the demo names the kind.
- A drag whose widths never reached the storage of the frame is a failed
  check of the resize; a width left in the storage stays a failure of the
  environment.
- The case of every node is managed as a place is: one case drives the frame
  at a time, with a deadline of its own, and a failure of the environment
  ends the walk. It runs in every run of the walk, as P7 asks of the details
  of every node, and TESTING.md says so.
- The walk on the demo waits for the health of both Clusters before the
  entries of the demo as a whole, the sidebar and the page of the Clusters.
- The limits of the walk on the demo fit in the step of the job of the real
  project, 2400 seconds for the four sessions of the real tier: its start 300,
  the health of both Clusters 2 times 240, its places 720 and the case of
  every node 300, 1800 seconds at most, which leaves 600 to the three other
  sessions, which took about two minutes in the first run.
- The command: the application of the first form is held from its spawn in
  one `try` whose end ends it and removes the profile; nothing may answer on
  the endpoint before the start of each theme; the end sends TERM to the
  group of the start only while the process that it started is alive or a
  process of its start recorded while it was alive still shows; the folder of
  `xvfb-run` is read once the endpoint answers; a failure of the environment
  in a theme closes each walk of the theme with a line that says so, stops
  the run there and writes the report; the file of the reporter starts empty
  for each walk, in the second form in a folder of the walk's own.
- Every form refuses an output folder inside the checkout or the state folder
  of the scripts, compared through their links, and the first one that holds
  files. The third form refuses the arguments of the walks, which it would
  ignore, until it takes the walks that a run asked.
- Each walk records its run as it starts, in `run.jsonl` of its folder: its
  theme and its cluster, the commit and whether the checkout was clean,
  whether the command built `dist/`, Freelens, the endpoint of an application
  that the command did not start, and its start, which decides between two
  walks of one theme and one cluster. The report takes the head from those
  lines and refuses walks of a commit that is not the one of the checkout.
- The report counts the rows not run apart from the narrowing of the run,
  which the verdict Incomplete says on its own; it takes the milestone of the
  run from the command, `M1` until the roadmap names the next; it cleans every
  path of the machine longest first, the checkout of Freelens of the run
  among them, each also percent-encoded.
- A failed record of an entry says whether the entry did not open, or its
  checks threw after it opened, under the rule of its parts, or the step that
  threw, under the rule of that step. The paths of the machine are cleaned also
  as the file system reaches them through a link, such as the temporary
  directory of macOS, in the records of the walks and in the files of the
  command.
- A screenshot that the walk under the command could not take is a failure of
  the environment. A stop of the keyboard path is named by its label, or its
  text as the page renders it, which leaves out the style of an inline icon.
  The plants of the keyboard path wait for what they plant on, and refuse to
  plant on nothing. The refresh step waits for the refresh to end, its control
  enabled again.

The second fix round, after a narrow review of what the command does to the
processes and the folders of a workstation, decided while fixing it, each a
commit of its own on the same branch:

- The end of the walk's own Vitest is judged as that of every session: the
  closing line of the file of the sessions keeps how every invocation ended,
  the walk's first, and the report judges the walk's against the records of
  the walk, `--walk-only` too, where a failed check or a closing line of a
  failure of the environment counts the 1 of Vitest. A walk whose end failed,
  the disconnect, the close of the application or of the cluster, or errors
  that the application logged, writes its closing line after that end, as a
  failure of the environment with each failure on one line, so that a walk
  that fails after its checks never ends a run where every check passed.
- A spawn of Freelens dev that fails, such as `xvfb-run` missing on a Linux
  workstation, is listened for from the spawn on: the wait for the start ends
  on its error as a failure of the environment, within the `try` that ends the
  application and removes the profile, and the end reads no process of a start
  that started none.
- Nothing before the TERM of the end can throw: a listing of `ps` or `pgrep`
  that cannot be read, and a folder of `xvfb-run` that cannot be removed, are
  problems of the end, each said once, and the profile is removed in a
  `finally` of its own, whatever the end does.
- The entry of the child of the sidebar expands its parent first, a step of
  its own: the host draws the children of an entry of the sidebar only while
  it is expanded, which a new profile does not keep, and the step clicks the
  parent only while the child is not drawn, so that it never closes it. The
  second run in CI found the child not drawn.
- The details of a node of the demo carry the rules of the colors and the
  contrast only for a kind whose objects have a status, and so a mark, as on
  the cluster of the definitions: the templates and the binding of the
  ClusterResourceSet draw none, which the kinds that the tree of each workload
  cluster holds brought in. A unit case ties the list to the model of the
  status on the nodes of the tree of the fixtures, each with its role.
- The step that opens the first node of a kind says, when it finds none, what
  its last look saw, the rows that it read, their kinds and the last of them,
  or the error of its last expansion: the wait takes a throw of its check for a no and
  reads its deadline only between two looks, so that one expansion that waits
  in vain hid its own error. The second run in CI found no node of
  ClusterResourceSet in the tree of `freelens-capi-md` within the minute of
  the step, while the case of every node opened it later; its node sits under
  the virtual node of the add-ons and its kind is read from its address, which
  the case of every node opened, so the cause stays to be read in the next
  run.
- The folders that the refusals compare are resolved with the native real
  path, which gives the case of their names as they are on disk, so that on a
  file system that ignores the case, such as that of macOS, a case variant of
  the checkout or of the state folder is refused as the folder itself.
- While the command holds an application that it started, from its spawn to
  the end of its theme, Ctrl-C, a TERM and a closed terminal end the group of
  the start while its leader is alive, remove the profile and end the run as
  Incomplete, 3: the application runs in a session of its own, which those
  signals do not reach, and Node would exit on them before the end of the
  theme. A signal that comes while a session of Vitest runs is handled once
  that session returns, since the command waits for it synchronously; Ctrl-C
  reaches that session too.
- The group of the start is signalled only while its leader, the process that
  the command started, is alive, by the end and by a signal alike: the branch
  that signalled it on a recorded process that still showed never ran, since
  the end records only while the leader is alive, and would have sent TERM to
  a reused id.
- When the leader of the start had ended before the end, the end says that the
  processes of its start were neither checked nor ended, a failure of the
  environment: it recorded none of them, so an Xvfb, turbo or Vite that it
  left would otherwise go unnoticed.
- The profile of a theme is made inside the `try` that removes it, after the
  lines of the runs of its walks, so that nothing leaves it behind, empty or
  not.

The third fix round, on what the third run of the sessions in CI left, at
`5eb62d7`, with the first join of this branch with `main`, decided while
doing it, the join one commit and each fix one of its own:

- Decided while taking `main` in, which had brought the page of the overview
  and its entry of the sidebar with the third pull request of SPEC-0006 before
  this one: both stay listed as pending, the page until the sessions of the
  overview, the fourth pull request of SPEC-0006, give it its entries, and its
  entry of the sidebar until the walk of the demo, joined with that pull
  request, opens it (P17); that join empties the list. The case that the list
  ends with the session of the walk of the demo names those two as the only
  views pending while the file of that session is there, and the case of a
  pending view that has an entry keeps them pending. The three steps of the
  walk of the overview in TRY-IT.md are marked as opening nothing of the walk,
  a view still pending in the catalog, until entries of the overview mark them.
- The third run read ten rows of the details with no value, all the row
  Activities of a kind with no status: on the demo, the two DevMachineTemplates
  and the KubeadmConfigTemplate of `freelens-capi-md`, its
  ClusterResourceSetBinding and the DevMachineTemplate of `freelens-capi-mp`,
  in the case of every node, and the first node of each of those kinds in its
  own entry too; on the cluster of the definitions, the IPAddress of
  `no-status`. The join gives each N/A with why (SPEC-0005, "Notes and
  deviations").
- The cause of the ClusterResourceSet of `freelens-capi-md` that the step that
  opens the first node of a kind did not find, in the first three runs, and of
  its ClusterClass in the first, is read in their logs: the page of the tree
  keeps the words of its search, what it expanded and the nodes that an
  address revealed during a search while it stays mounted, and a navigation to
  another address of the same Cluster keeps it mounted (SPEC-0005, P15). The
  entry of the search of `freelens-capi-md` left its words for every entry
  after it on that Cluster. Its refresh read the rows of the search, 175 cells
  in each run as the search, where the tree with every node expanded had 196,
  seven columns of 25 rows against 28; and the step read the tree that the
  search filtered, where `quick-start` and `cni-kindnet` match nothing: 26 rows
  in the third run, the ClusterClass among them once an address had named it
  during the search, which reveals a node, never the ClusterResourceSet. The
  case of every node found both on a tree mounted anew after the entries of
  `freelens-capi-mp`. The step that read the rows once, which the first round
  took for the cause, was not it. Each entry of the page of the tree now opens
  it on a new mount, through the page with no Cluster, as the sessions of the
  tree open theirs (`navigateTreeAnew` of `tree-page.ts`, which no session of
  SPEC-0005 calls), so that its refresh reads the tree as it opens; a unit case
  reads it in the walk, as the case of the sidebar does, since no unit case
  starts Freelens.

The fourth round, on what the second pull request still left before its
review, at `7410103` and with no join with `main`, decided while doing it, each
a commit of its own on the same branch:

- Where the extension is not installed and enabled, whatever kept it, such as
  a status of its row that never reads Enabled, `installExtension` raises an
  `EnvironmentFailure`, with the message of the step that failed and its error
  as the cause, as `openKindCluster` does for a cluster. A walk closed its
  records as a failure of the environment already, whatever its `beforeAll`
  threw; a session of P8 failed in its `beforeAll` on the `TimeoutError` of
  Playwright, which the reporter classes as a failed check. A case of the unit
  tests of the reporter drives the helper on a window made for it, whose
  status never reads Enabled, and classes what it throws.
- The `EnvironmentFailure` that the first round gave an application with no
  API never reached the session: the helper that navigates the root frame
  threw it in the function that runs in the page, where no class of the
  helpers is defined, so the page threw a `ReferenceError`, which Playwright
  gives the session as a plain `Error`. The page now says whether it has the
  API, and the helper raises the failure in the process of the session, which
  a case of the same unit tests shows on a window whose page runs the function
  from its text, as Playwright runs it. The wait of the root page for the API,
  which a window with none ends on its timeout, raises one too, with the
  message of the wait; no unit case reaches it, since it starts from a
  connection to the application.
- `NO_FOCUS_BACK` is a patch of
  `src/renderer/details/cluster-details-drawer.tsx`, whose details give no
  focus back as they close, as SPEC-0028 planted its build, kept with the three
  planted builds of the first pull request for the throwaway branch, with one
  line of context: with three, its blank lines of context lose their space as
  the three are kept, and `git apply` refused it. It applies to `7410103` and
  builds, and on it the six cases of the unit tests of the page that give the
  focus back fail.
- With it, the keyboard path of the walk held: the details take no focus as they
  open, so after Enter on the name and Escape the name still had the focus
  whether or not the details gave it back, as a probe of the unit tests of the
  page with the same keys showed on the patch. The keyboard path now presses
  Escape from the first control of the details, as it does on the details of a
  node, which the same probe with that step fails on the patch and holds on the
  branch; a unit case reads the step in the walk, as the cases of the sidebar
  and of the page of the tree read theirs. On the build of the patch the walk on
  the demo cluster must fail on the keyboard path of `clusters demo` alone, the
  focus on nothing after Escape and not on the name of the first row.
- The measures of F7 that the runs of the branch at `7410103` gave, with no
  command, so with no screenshot and no resize, at 1280 by 900. In the job of
  the real project of the test environment, on `ubuntu-24.04`, the walk on the
  demo cluster took about 211 seconds, from the start of the Vitest that ran it
  first to the first line of the session after it, of which its start, the
  application connected, the checkout installed and the cluster opened, about
  12; its places 0.9, 1.5, 12.8, 9.5, 18.3 and 138.4 seconds, 181.4 of the 715
  that they share, the details of the nodes 138.4 of their 296; the case of
  every node, 36 nodes, 15.0; and the step of the sessions of the real tier 276
  of its 2400 seconds. In the job of the integration tests, on
  `ubuntu-24.04-arm`, the walk on the cluster of the definitions took 20.3,
  61.4, 19.8, 87.4 and 17.5 seconds by place, 206.4 of the 778 that they share,
  the place of the tree 87.4 where the first run measured 20.9, now that each of
  its entries opens the page anew (the third round); the step of the tests 931
  of its 1500 seconds, where the first run measured 774; and the apply of the
  fixtures 69. The step that starts Freelens dev, with the caches of the
  workflows, saw the endpoint answer in about 10 seconds in the test
  environment, polled every five, and in about 5 in the integration tests,
  against the 15 minutes of P2. The ceilings of P2 stay until a run of the
  command gives its own measures.
- The step of the test environment that starts Freelens dev prints how long
  its endpoint took to answer, polled every second: "Freelens dev answered on
  its endpoint <seconds> s after its start".
- The command records what each part of a run took, in seconds to a tenth, as
  a measure of the walk of its theme and its cluster, which the report writes
  under "Measured": "the build of the extension, once for the run", "the start
  of Freelens dev, from its spawn to its endpoint", "the apply of the fixtures
  of every state", the file of the walk and of each session with "its
  invocation of Vitest", and "the end of the application", those of a theme in
  the records of its first walk. A measure that cannot be written is said and
  lost: it is no check. A unit case tries the measure, and only a run of the
  command writes them: the first full run in CI, with the third pull request,
  or a pass on a workstation.

The fifth round, on the narrow review of the third and fourth rounds, at
`8464d36` with `de0765a` read, decided while doing it, each a commit of its own
on the same branch. The review found nothing that blocks. Its first finding, the
case of `PARTS_TOGETHER` on the demo that had no cell of two marks to plant on
when it reached it, is answered by the wait that `de0765a` gave the case, which
only a run on the demo cluster judges, so nothing changes here for it:

- The steps that the environment gives a session end as an
  `EnvironmentFailure` through one helper, `environmentStep`, which raises the
  error of the step with its message and the error as its cause and keeps one
  that already is such. `installExtension`, `openKindCluster` and the wait of
  the root page for the API of the host use it, and so now do the install of a
  package from a file, `installExtensionFile`, which the session of the two
  extensions runs for the Kamaji extension, and the download of its pinned
  package in that session, whose failed download after three attempts, or
  digest that is not the pin, ended the session as a failed check. A case of
  the unit tests of the reporter drives the install from a file on a window
  whose status never reads Enabled; another the helper, on a download that
  fails, a step that succeeds and an error that already is one; and a case
  reads the session of the two extensions in its text, which no unit case
  starts.
- The session of the restricted identity runs the wait for the catalog to list
  the identity and the open of its cluster in one step of the environment, the
  two cases that `openKindCluster` wraps for the kind cluster; a case reads the
  session in its text.
- `connectApp` raises the failure of the environment for an application that
  does not answer on its endpoint, with the message of the connection; the
  endpoint is an argument, whose default is the one of the run, so that a case
  connects to a port that nothing listens on. `selectNamespaces` has the frame
  say whether it has the API of the host and the store of namespaces, as the
  helper that navigates the root frame does, and raises the failure in the
  process of the session, where its class is defined; a case on a window made
  for it, with no API, with no `Renderer` and with no store, and one where the
  store is there.
- A checkout that the host marks Incompatible stays a failed check: its own
  `engines.freelens` is what the host refuses, a defect of the extension under
  review and not of the environment. The install waits for the status of the
  row to read Enabled or Incompatible, and on the second fails at once, not when
  the time for Enabled is out, saying Incompatible, that the host refuses
  `engines.freelens` of the checkout, and the text of the row; a status that
  never reads either stays a failure of the environment. A case on a window
  whose status reads Incompatible. The two walks close their records as a
  failure of the environment for any error of their start, as the first round
  decided, so a walk whose checkout the host refuses says so there, with the
  words of the row now in its line, and is an incomplete run either way.
- The keyboard path checks that the focus is inside the details after it
  focuses their first control, on the page of the Clusters and on the details of
  a node, since `focus()` on a control that takes none, a disabled button or a
  link with no `href`, does nothing and leaves the focus on the name, which is
  the blind spot that the first control closed, and details that draw no control
  made it wait for the 30 seconds of Playwright and throw an error of the
  entry. It waits for a control, focuses it and reads the active element with
  waits of its own, five seconds each, and names a problem for details that hold
  no control and for a focus that is not inside them, beside what the path
  judges after Escape. Cases on the function that judges, on the function that
  enters the details, with details made for it, and on the walk, read in its
  text.
- The reason of the pending entry of the sidebar of the overview names the join
  with the sessions of the overview, #50, which the walk on the demo cluster
  waits for, and not the second pull request, which this branch is and which
  lands without that entry; a case reads the reason.
- The comment of the part of the demo of the session of the plants, TESTING.md
  and this spec say what the plants on the demo cluster prove: the checks on the
  pages of the demo with the setup of the walk of the demo, which their cases
  repeat (the recorder of the responses, the start of the window of each read,
  the errors before it and the width of the viewport), and not the wiring of the
  walk itself, which no case runs, so that a drift between that setup and the
  walk would not show in them.

The sixth round, the second join of this branch with `main`, at `1efaf22`, once
the fourth pull request of SPEC-0006 (#50), the sessions of the overview, had
landed there at `f4104c3`, decided while doing it, the join one commit and the
entries of the overview one of their own:

- `main` is taken in by a merge, with both sides of each conflict kept: the
  three entries of the overview on the cluster of the definitions, in a place of
  its own, `overview`, with what the walk reads of it, and the clear of the
  search of an entry as it leaves (`leaveEntry`), which the walk on the cluster
  of the definitions runs after each entry; the sessions of the real tier, of
  the paths of the test environment and of the configuration of Vitest, the
  overview of the real project beside the walk of the demo; the rule of the
  empty cells, which this branch records by its rule and `main` runs on the
  window of the tree alone; the row of SPEC-0006 of the roadmap from `main` and
  that of SPEC-0007 from this branch, "In PR, the second of three". A file that
  one side alone changed is that side's, but three of this branch that the join
  asks to change.
- What the join asks beside the conflicts: the report gives the place of the
  overview a title, "The overview", which a record of a place needs; TESTING.md
  counts five sessions of the real tier, and the walk of the demo leaves its
  600 seconds to four other sessions (below); and step 4 of the walk of the
  overview in TRY-IT.md, the cluster with no Cluster API, which `main` added, is
  marked as opening nothing of the walk, since the session of the overview opens
  that cluster and the walk does not (P17, "A cluster").
- In the restricted session `main` empties the accessible namespaces of the
  cluster of the identity between the wait for the catalog to list it and its
  open, which the fifth round made one step of the environment: the emptying
  runs inside that step, in the order of `main` and with its message, so that a
  setting that a run that was killed left in the profile is a failure of the
  environment too, and the case that reads the session in its text reads it
  there. Case 14, which `main` added, waits for the catalog to list the second
  file of the identity and opens a cluster of the identity twice: each runs in
  a step of the environment, as in the hook, and the case fails on an open of a
  cluster of the identity outside one.
- The clear of the search is a problem of the place, as `main` wrote it, with
  no record of its own: under the command, a search that the walk did not clear
  is read through the status of the invocation of Vitest of the walk, which no
  record counts.
- The page of the overview and its entry of the sidebar have their entries on
  the demo cluster, so that no view is pending, as the list that ends with the
  session of the walk of the demo asks (P5, P17); the case of the pending views
  asserts that the list is empty, and the case of the reason that named #50 went
  with the entry. The page is opened in the namespace of the demo at its address
  with no `show`, its list on the Clusters that need a look, as step 1 of the
  walk of the overview in TRY-IT.md opens it, with the parts, the rules, the
  screenshots and the questions of the overview of every state on the cluster of
  the definitions, the question of the overview one constant for both; it is a
  place of its own between the panels and the trees, as TRY-IT.md walks them.
  Its entry of the sidebar opens the overview, so that the sidebar marks its
  entry, after the entry of the Clusters, which expands the root entry, so that
  its step clicks no link of the root entry, which would open the page of the
  Clusters. The keyboard path does not run on the overview, whose controls P11
  does not name: the session of the overview presses its doors by the keyboard
  and reads where the focus goes (SPEC-0006, P14).
- The steps of the walk of the overview in TRY-IT.md that were marked as
  opening nothing of the walk, a view still pending in the catalog, are marked
  by their entries: step 1 by the sidebar and the overview of the demo, step 2
  by the overview of the demo, and step 3 by the overview of every state.
- The walk on the demo cluster has seven places and 40 entries: the places
  still share 720 seconds by `limitOf`, the details of the nodes 247 of them,
  where they took 138.4 at `7410103`, the trees 105, where they took 18.3, and
  the overview 67. The 600 seconds that the walk leaves in the step of the
  sessions of the real tier go to four other sessions since the join, the
  overview of the real project among them: the four took 86 seconds together
  in the run of the test environment on `main` at `f4104c3`, 47125186232.

The first full pass on a workstation ran after the sixth round, at `55e2f0a`:
the first form, `pnpm pre-review` with the four themes and both clusters, on a
workstation with Linux and 16 CPUs, against Freelens dev at `v2.1.0`, both
clusters brought up first by the scripts, with `pnpm demo:up` and
`pnpm e2e:cluster:up:definitions`. It ended with 0 and "Every automated check
passed": 209 rows, each `passed`, 89 of the places and 120 of the cases of the
sessions, and 572 screenshots; every walk ended by itself, every invocation of
Vitest with 0, and each file of the sessions with its closing line. The run took
58 minutes, each theme 13 to 15, and a start followed an end three times. The
measures of F7, alike in each theme within a few seconds:

| Measure                                                   | Seconds    |
| --------------------------------------------------------- | ---------- |
| The build of the extension, once                          | 0.7        |
| The start of Freelens dev, from the spawn to the endpoint | 5.0        |
| The apply of the fixtures, in the first theme and after   | 50 and 189 |
| The walk on the cluster of the definitions                | 187 to 193 |
| The restricted session                                    | 244 to 248 |
| The session of the two extensions                         | 25         |
| The walk on the demo cluster                              | 222 to 224 |
| The two other sessions on the demo cluster                | 9 and 18   |
| The end of the application                                | 1.0        |

From the second theme on, the apply first deletes the namespace of each state,
which the theme before applied, and waits until it is gone. Every measure is
under its limit of P2: the sessions of the cluster of the definitions took 464
seconds of their 1500, those of the demo cluster 250 of their 2400, and the
nearest to its limit is the place of the details of the nodes of the demo, 149
to 151 seconds of its 247. The limits stay until the first run of the workflow
gives the durations on a runner of CI, from which, with these, the third pull
request revises them (F7).

The run failed no row. It showed what no row judges, which the third pull
request fixes:

- The list "Screenshots" holds the files that the walks recorded, 516 of the
  572: the 14 of the restricted session and of the session of the two
  extensions in each theme are in the folder and not in the list, since `shoot`
  of `theme-shots.ts` writes no record, and it takes them in the pixels of the
  device, which on a screen with a scale of 2 are twice the CSS pixels that P12
  gives (P12, P14).
- The head says "as recorded" for the sizes of every walk, and the cluster of
  the definitions "with the states every state of the fixtures", where P14 asks
  for the sizes walked and the states that were applied.
- The list "Measured" holds a line of contrast for each entry, 552 in all,
  where P14 asks for the lowest ratio of each theme, with its mark and its
  entry, and that of Unknown apart; no line of the color that the word of a
  mark inherits (F9); and lines of the keyboard that carry the text of a
  control as the DOM has it, with its line breaks and the names of the icons
  of the font, and the controls of the host twice, as their element and as
  their link.
- The third form ends with 2 when the folder of `--output` does not exist;
  with the folder made first, it wrote from the folder of the run a report the
  same, byte for byte, as that of the first form.
- A signal does not end the run as the second round says, "once that session
  returns": the command runs the sessions with `spawnSync`, one after the
  other, with no turn of the event loop between them, so the handler of the
  signal runs only once the sessions of both clusters of the theme are over.
  Tried on the cluster of the definitions alone: a TERM to the command waited
  42 seconds for the end of the walk, then ended the application and the run
  with 3; a Ctrl-C, a SIGINT to the group of the process, ended pnpm, the shell
  and the walk, while the command, unseen, ran the next two sessions and ended
  with 3 fifteen minutes later. Neither left a report, and both left the folder
  of `xvfb-run` of their start, which the end of the application removes by its
  name and the end on a signal does not.
- In the 29 screenshots that were looked at, every part, mark and word drew,
  but the overview is photographed scrolled down, its title out of view; a
  tooltip of a cell stays open in a screenshot of the session of the two
  extensions; and the entry "Cluster API" of the sidebar is collapsed in the
  screenshots of the cluster of the definitions, so that none shows its active
  child, and expanded in those of the demo.

For the review of the milestone, beside "Measured": at 1024 pixels the page of
the Clusters cuts every name and every namespace of the cluster of the
definitions to the same stem, so that its 24 rows read alike, their values whole
in their tooltips alone, and at 1280 the nine Clusters of Kamaji read alike; on
the demo cluster it cuts the version and the class with two rows; and the title
of the tree repeats the name where the namespace is the same. The lowest ratio
of a mark of a mixed tone is 3.15 in `freelens` dark, at a KamajiControlPlane
Degraded past its threshold, 4.98 in `freelens` light, and above 13 in
`high-contrast`. Not tried in this run: macOS, a Linux with no setuid helper of
the sandbox, a cluster that is not up, the second form, and the workflow.

What only CI shows of the fix round: every change to the walks, the sessions
and the command, whose unit cases try their functions with no effect alone;
the cause of the two kinds that the first run did not find stays a reading of
its log until the next run finds them. What only a run shows of the second
round: the walks' own end judged in a real pass, the expansion of the parent
in the sidebar of the host, the interrupts and the end of the application on
a workstation, and the cause of the ClusterResourceSet that the step did not
find. What only a run shows of the third: the ClusterResourceSet and the
ClusterClass found by the step on a tree mounted anew for each entry, the
refresh of the tree as it opens, the row Activities N/A in the details of the
templates, the binding and the IPAddress, and the length of the places now
that each entry of the tree reads its Cluster again, which the fourth round
read. What only a run shows of the fourth: a session of the command whose
checkout is not installed and enabled, which no run has met; the keyboard
path with the focus moved into the details, in the next run of the test
environment, and `NO_FOCUS_BACK` failing it, from the throwaway branch; the
seconds of the start, in the next run of the test environment; and the
measures of the command, in its first run. What only a run shows of the fifth:
a session of the command that ends as a failure of the environment for the
package of the Kamaji extension that does not download or install, for the
restricted identity that the catalog does not list, for no application on the
endpoint and for a frame with no API, which no run has met; a checkout that the
real host marks Incompatible, whose row reads as the helper expects; and the
keyboard path of the demo with the focus read inside the details, on the first
control of the details of a Cluster and of a node, which the run that passed
before this round did not read. What only a run shows of the sixth: the walk on
the cluster of the definitions with the entries of the overview and the clear
of the search beside the records of this branch; the entries of the overview on
the demo cluster, their parts, their rules and their screenshots, the entry of
the sidebar with the overview open, and the length of the place of the
overview; and the restricted session with the emptying in the step of its hook
and the steps of case 14.

The third pull request, the full pass in CI. It adds `.github/workflows/pre-review.yaml`, with its job of the first form
and the 30 days of its artifact (P4, P13); the argument of the third form for the walks that a run asked; the cases of
`test/environment.test.ts` for the workflow, each seen failing once against a broken rule, the broken line printed as it
was mutated; and the three planted runs of the command that need the application, below. Decided while implementing,
each where the spec is silent:

- A first job of the workflow reads the walks that the run asks, the inputs of a dispatch or the full pass on a pull
  request, which has none: the themes and the clusters as words separated by spaces, the full pass by default, and
  `walk_only`, a boolean, false by default. It refuses a theme that is not `<name>:<variant>` with a name of lower case
  letters, digits and hyphens, as a `metadata.name` of the host is, and a cluster that is not `definitions` or `demo`,
  and orders the themes as the command does, each name in the order in which it was first given, its dark variant
  before its light one (P2). The walks of `freelens` on the cluster of the definitions go to the job of the first
  form, and every other to a job of the second form, one job for each cluster whose matrix that first job gives, so
  that a dispatch can walk any theme by its name (P3) and the full pass is eight walks in seven jobs. A unit case runs
  its step with bash, as a runner runs it, on the full pass and on dispatches made for it.
- The first walk that the run asks of each cluster, in that order, takes `--sizes all`, and every other `--sizes base`
  (P4, P12); the job of the first form takes the sizes by its default when `freelens` is the first name asked, and is
  given `--sizes base` when another theme comes first, so that one walk alone of a cluster takes them.
- A pull request starts the workflow when it changes the workflow or one of the four modules of the command, its
  entry, what it decides, its report and its reporter (P1): the walk and its modules run as suites in the integration
  tests and in the test environment, and the pass runs in full where the command changes.
- The jobs of the walks take the steps of their models as they are, but that they restore the caches of the
  integration tests and of the test environment under their keys and save none, since they run side by side, as the
  job of the fixtures of the test environment restores its own; the jobs of the demo cluster also leave out the steps
  of their model after its sessions, the workload clusters shown on a failure, the end of the test environment and its
  check, which are the test environment's, and keep the output of Freelens dev in the log of the job. The job of the
  first form makes the sandbox helper of Electron setuid root in a step of its own, and runs the command with the Node
  of the extension, as its model runs its sessions; Freelens dev then runs on the same Node 24.22.3 that its own
  `.nvmrc` names at `v2.1.0`. Each job of the second form seeds the profile as the first form makes one, the copy of
  the kubeconfig of its cluster, on the cluster of the definitions with the folder of the restricted session, and the
  theme of its walk with both of its preferences (F2); the cluster with no Cluster API is no cluster of the walk (P17),
  and no profile of the pass syncs it.
- The release of Freelens of the pass is a value of the workflow, `v2.1.0`, which a unit case ties to the release of
  the matrix of the integration tests (P17).
- A step of a walk turns the exit 3 of the command into a green step and prints how the command ended; the limits of a
  step of a walk, 30 minutes on the cluster of the definitions, 45 on the demo cluster and 110 for the two themes of the
  first form, stand above the ceilings of the sessions of P2, so that the command reaches its own limit first and closes
  its records; the step of the workflow, which cuts a walk with no closing line, is the limit after it (P16). They are
  revised from the durations of the first runs (F7).
- The folder of every job is uploaded whatever its walk did, as `pre-review-walk-<theme>-<cluster>`, and
  `pre-review-walk-freelens-definitions` for the job of the first form, kept 30 days as the report, whose rows its
  records back. The last job downloads each into a folder of its own, since each holds the line of its runs at its top,
  and takes the folder of the download as the one folder of the run when its pattern matched one artifact alone, which
  `actions/download-artifact` extracts there; writes the report from that folder, empty, when no walk left one, so that
  every walk asked is said to be held by no folder; says that the walks of the run could not be read, with 2 and no report, when the first job failed; puts in
  the summary of the run the report up to its checks and every failed row with its lines; gathers every screenshot
  into the folder of the report, each in the folder of its theme, which is the folder that holds it in either layout; and is green on 3 only when the third line of the
  report, the first verdict, starts with "Incomplete by request".
- A new push to a pull request cancels the run that still runs for it; a dispatched run has a group of its own.
- The third form takes `--theme`, `--cluster` and `--walk-only` as the walks that the run asked, read as the first form
  reads them, the full pass when none is given, and still refuses `--sizes`, `--freelens`, `--attach` and `--profile`,
  which it would ignore (`reportRunOf` of `e2e/scripts/pre-review-command.mts`). A run that those arguments narrow is
  narrowed by request: the inputs of a dispatch, or a person who names the walks of a run. It makes the folder of
  `--output` when it is new.
- The sessions that a walk is expected to have run beside it are those of the order of P2 for the `--walk-only` of the
  run that the report judges, and no longer those that the closing line of their file names: so a walk run with
  `--walk-only` in a run that asked the sessions has no line of them, a failure of the environment, and not a run
  where every check passed. The first and the second form judge their own walks, for which the two are the same.
- A row of "Checks" that no walk asked holds an entry of, a place or a rule of a cluster that the run did not ask, is
  `not run` with "no walk that the run asked holds its entries", and is not counted again, since the narrowing of the
  run counts it. So the second form judges one walk on its theme and its cluster alone, as the second table of P16
  has it, and ends with 0 when that walk is whole: before, every walk ended with 3 at best, the rows of the sidebar,
  of the empty state or of the resize, which one cluster alone holds, read as not run for the other.
- "Incomplete by request" is said only when every row that was not run was left out by the inputs, nothing failed and
  the environment did not fail: one row more not run for another reason, a window passed or an entry not opened,
  keeps "Incomplete", and the last job red (P16). The writer said it whenever the run was narrowed by request before.
- The third form judges the sizes (P4, P12, P16): it takes the sizes of each walk that the run asked as the workflow
  asks them, the first theme of the run on each cluster `all` and every other `base`, and an entry of a walk that does
  not hold its screenshots at those sizes is `not run` there, with the files that it lacks, its checks counted in no
  row that holds; so a full pass with no screenshot at 1024 or at 1920 ends with 3, and never with "Every automated
  check passed". The first form gives the report the sizes that each of its themes took, and the second form those of
  its walk, which the line "Sizes walked" of the head says. This predated the branch, since the report of the second
  pull request took the sizes as recorded and judged none of them; found in the review of this pull request, it is
  fixed here.
- `.gitignore` leaves out `/.apt/`, where the workflows cache the archives of apt in the checkout: the command reads
  an untracked folder as a change that is in no commit, and the head of every report of CI would have said so.

What only the first run in CI shows: the whole of the workflow, on the pull request that adds it, which its paths
start; the first form in CI, two themes with a start after an end, the check of the profile that the application
took, its end by the session of its process group and the folder of `xvfb-run` that it removes; the jobs of the second
form against Freelens dev with the theme in its profile; the artifacts, their download each in a folder of its own,
the report of the third form on them and the summary of the run; the 30 days on the artifacts; the durations, from
which the limits of P2 and of the steps are revised (F7); and whether that report reads "Every automated check passed",
which "The full pass" expects. The look at every screenshot of the first full pass, after the merge, at the closure, is
recorded here ("Manual verification").

The three planted runs of the command that need the application ("Seen failing"), made in the third pull request for
a throwaway branch that is no part of it, one branch for each, since the third needs a run where every check holds.
Each is two patches of that pull request, applied in order with `git apply`. The first is its checker: it narrows the
defaults of the step of the workflow that reads the walks of a run, which a run of a pull request takes, having no
inputs, so that a draft pull request from the throwaway branch walks the one walk that the plant needs, and it judges
the jobs that the plant reaches green only when the command failed there as the plant must make it fail, and nowhere
else, a planted job judged by its checker, a rule of the kit from `v0.1.9` (`docs/testing.md`, "Checks worth
trusting"), which this repository follows; the run of the checker alone, with no plant, is where each job is seen red
once. The second plants the defect. Decided while implementing:
each checker was tried, run by bash as a runner runs it, on the result that its plant must give and on sixteen others
made by hand, green on the first alone. Once the workflow is on `main`, the first and the third are also a dispatch of
the throwaway branch with its checker alone and the inputs that the plant names. Until each has run and failed where it
should, none is written down as seen failing:

- **A theme that the host does not have**: the walks of the run are `no-such-theme:dark` on the cluster of the
  definitions alone, `high-contrast:dark` with the checker alone, whose job seeds the profile with that theme and its
  variant; Freelens falls back to its default
  theme, so the case of the theme finds `freelens` in both frames (R4). Its walk of the second form must end with 2,
  "The walk ends with 2", its records closed by a failure of the environment, `the theme of the walk: the root frame:
  expected 'freelens' to be 'no-such-theme' ...`, with no entry opened and no screenshot; and the last job with 2, the
  first line of its report "The environment failed: no-such-theme-dark definitions: the theme of the walk: ...". With
  the checker alone the walk ends with 0 or 3, and both jobs are red. Its checker takes the words of that fallback,
  `expected 'freelens' to be 'no-such-theme'`, in the closing line of the walk and in the first line of the report, and
  no other failure of the case of the theme: a theme that could not be read, or a page that closed, leaves both jobs
  red.
- **An application started on another profile**: a build of the command whose start of Freelens dev gives it
  `<profile>-other`, a folder under the temporary directory that Freelens takes, in place of the profile that the
  command made, with the walks of the run `freelens:dark` on the cluster of the definitions alone, so that the job of
  the first form runs one theme. The first form must stop at the check of the profile with 2, before it applies the
  fixtures and before a session opens a cluster: the records of its walk hold the measures of the build, the start and
  the end alone and the closing line "The application took the profile <temporary>/freelens-capi-pre-review-...-other/
  FreelensDev, not the one of the pass, <temporary>/freelens-capi-pre-review-.../FreelensDev", which is the first line
  of its report after "The environment failed: freelens-dark definitions:", and the last job ends with 2 with the same
  line. With the checker alone the first form ends with 3, and both jobs are red.
- **`--walk-only` on a run where every check holds**: the walks of the run are `freelens:dark` on the demo cluster
  alone, which takes every size, with `--walk-only` given to the walk and to the third form. Its walk must end with 3,
  green, its file of the sessions closed with no session of the views; and the last job with 3, green, the first line
  of its report "Incomplete by request: the theme freelens-light was not asked; the theme high-contrast-dark was not
  asked; the theme high-contrast-light was not asked; the cluster definitions was not asked; --walk-only left out the
  sessions of the views", with no row of a session. The run of the pull request itself, whose walk of `freelens` dark
  on the demo cluster takes the same sizes with the sessions, is the run where every check holds: that walk must end
  with 0 there, which the second form can give now that one walk is judged on its theme and its cluster alone (above),
  and so does the checker alone, whose jobs are then red.

The round of the review of the third pull request, each decision taken while fixing it:

- The cases of the workflow check the safety of every job and every step, not of the top alone: no job that grants
  itself a write, no expression of an input, of the event or of a secret inside the script of a step, where the runner
  writes it into the shell as text, and no line of a job that reads a secret.
- The cases try the wiring of the jobs. The steps of the walks run in a case on each status, with the env that the
  workflow gives them, red on 1 and on 2 and green on 0 and on 3, with `--walk-only` on every walk when the run asks it
  and on none when it does not; the step that reads the walks of a run takes its env from the workflow as written; the
  folder that a walk writes is the one that its job uploads, the folder of the download the one that the last job
  reads, and the report goes into the folder that the last job uploads; the result of the first job is the one that
  the last job reads; the condition of each job of the walks is read against the outputs of runs that ask none of its
  walks and of the full pass; and the group of a run is pinned, one for each pull request and one for each dispatched
  run.
- The third form judges the sizes, as the bullet above says.
- What the entry of the command decided out of reach of a case, since the module runs on import, is in functions of
  `e2e/scripts/pre-review-command.mts`, each with a case: the sessions that a walk is expected to have run
  (`walkSessionsOf`), all that the third form gives the report (`reportRunOf`), and the folder of the report made
  before its file (`writeReportFile`).
- The workflow installs mise with no cache, as `claude.yaml` does, so that no job saves one; refuses an input on several
  lines, which `read` would take as its first line alone; runs its last job unless the run was cancelled, which a new
  push to its pull request replaces; uploads each artifact with `overwrite`, since a re-run of a job uploads the same
  name again; and says in its header that the log of a job prints the main log of Freelens dev and the profile that it
  seeds, as its models do, while no artifact holds them.
- The rows of a cluster that a first form asked and could not bring up say why its walks were not run, and no longer
  that no walk that the run asked holds their entries.
- The checker of the planted run of a theme that the host does not have takes the words of the fallback alone (above);
  that of an application started on another profile is red on records that hold a measure of the apply of the
  fixtures, since the check of the profile comes before it (P2). The six patches were made again on the head of the
  round, and tried as before.

Each new or changed case was seen failing once against the code before it, in a copy of the worktree with the module
cache of Vitest off, the broken line printed as it was mutated.

The round of the third pull request that fixes what the first full pass on a workstation showed, at 55e2f0a, as the
paragraphs of the second pull request record it, each decision taken while fixing it:

- The signals. The command handles SIGINT, SIGTERM and SIGHUP as they arrive, for its whole run and whatever it runs, in
  the first form and in the second: it runs each invocation of Vitest, the build and the apply of the fixtures as a child
  in a process group of its own, which it awaits without blocking its event loop, and no longer with `spawnSync`
  (`runChild` of `e2e/scripts/pre-review-run.mts`). On a signal it sends TERM to the group of the child that runs, KILL
  after ten seconds to what is left of it, and waits until no process of the group is left; it starts no other session,
  walk or theme; it ends the application as its end does, the group of the start while its leader is alive, the profile,
  and the folder of `xvfb-run` of the start by its name, which the end now also reads for a start that a signal or a
  failure ended before its endpoint answered; and it writes the report from the records that the run has, and exits with
  what P16 gives: 3, Incomplete, with "the run was interrupted by <signal>" among its reasons, or 1 or 2 when a failed
  check or a failed environment was recorded before. Every row that was not run says that the run was interrupted by
  that signal, each session that the signal cut or left out as a row of its file, and none of them is a failure of the
  environment. The run leaves the signal in its folder, a closing line `how: "interrupted"` for each walk of the theme
  that ran with no closing line of its own and a line of `run.jsonl`, so that a walk cut by the signal reads as
  interrupted, not as cut (P13), and the third form writes from the folder the report that the command wrote. A second
  signal while the end runs is said once and does not cut it: an end cut short would leave the application, the profile
  with the copies of the kubeconfigs, and no report; KILL stops the command at once, and leaves them. What the command
  runs that a case can call is in `e2e/scripts/pre-review-run.mts`, which the workflow of the pass now names among its
  paths: `test/pre-review-run.test.ts` runs the function that runs the sessions on real child processes that stand for
  Vitest, each with a grandchild, sends each signal while the first runs and a second one while the end runs, and holds
  that the handler acts within five seconds, that no next session starts, that no process of a child is left, that the
  exit is 3 and the first lines of the report say Incomplete with the signal, and that the report of the folder is the
  same; seen failing with each invocation run by `spawnSync`. The sentence of the second round, "A signal that comes
  while a session of Vitest runs is handled once that session returns", no longer holds: a signal is handled as it
  comes.
- "Screenshots" lists every PNG file of the folder of each theme, those of the sessions included, each with its size
  read from its first bytes; a file whose size is not the one that its name gives, 1024 by 900 for `-1024`, 1920 by 1080
  for `-1920` and 1280 by 900 for every other, is a failure of the environment, exit 2, as P12 and F3 have it for the
  large size. The sessions take their screenshots in CSS pixels, as the walk does, so that a screen with a scale of 2
  gives the sizes of P12: the restricted session and the session of the two extensions, which the command runs, and
  those of the overview and of the controllers, which it does not.
- The head says for each walk the sizes that it took, read from the screenshots that it recorded, beside the sizes that
  the run asked of it; and the line of the cluster names, in a sentence, the states whose fixtures were applied to the
  cluster of the definitions, those of the checkout, which the command and the workflow apply whole (P2, P4, P6), and
  the demo cluster at the release of the pins, each cluster when the run asked a walk of it.
- "Measured" gives, for each theme, the lowest ratio of a mark of a mixed tone with its mark and its entry, and the
  lowest of the tone of Unknown apart, one line each; the color that the word of a mark inherits in each place and each
  theme (F9), which the walk now records for each entry of the rule of the colors, and which a run before this round
  does not hold, so that the report says that no walk recorded it; and, for each place and each theme, the controls of
  the host on the keyboard path on one line, each once under the name that a person reads, grouped by where Tab stops
  and how each shows its focus, the icons and the controls with no name counted. The report leaves out of a name the
  words of the font of the icons and the line breaks, and the walk now names a control by its label, else by its text
  without its icons, else by its title or its placeholder, else as an icon. Every other measure is written as the walk
  recorded it, on one line.
- The third form on a copy of the folder of the run, its commit set to the head of the checkout, which the report
  requires: "Screenshots" holds 516 lines before the round and 572 after it, "Measured" 2471 and 304; the checks, "Not
  opened", "For human judgment" and the decisions are the same, and every line of "Screenshots" before it is there, as
  is every measure that is not a line of contrast or of the keyboard.
- The screenshots that a person looks at. A screenshot of a whole view is taken once its page is at its top: the page
  of the extension and each of its ancestors that scrolls are reset, as P12 resets the lists, and read back, with the
  pointer away and no tooltip open (`settle` of `integration/__tests__/theme-shots.ts`); what still does not hold after
  three seconds is a failure of the environment of the walk, as a screenshot of the large size that is not of its size,
  and a failed case of the session that takes the screenshot. This extends P12, which fixes the lists at their top, to
  the page. Every walk expands the root entry of the sidebar, "Cluster API", at its start, before its first screenshot,
  so that each shows the entry of the page that is open, which the host draws only while the root entry is expanded and
  which a new profile does not keep. The three rules need the application to be seen failing: three planted runs,
  SCROLLED, TOOLTIP and NO_EXPAND, are prepared for throwaway branches as the three above, a checker and a plant each,
  their checkers tried with bash on reports made by hand.

Each new or changed case of this round was seen failing once against the code before it, in a copy of the worktree with
the module cache of Vitest off, the broken line printed as it was mutated. What only a run shows of it: the signals on a
workstation, Ctrl-C to the group of the process and TERM to the command, as the first run tried them, and SIGHUP, and a
signal during the start and during the apply of the fixtures; the screenshots of the sessions in CSS pixels on a screen
with a scale of 2; the page of the overview at its top in its screenshots, and no tooltip in those of the sessions, read
back; the root entry of the sidebar expanded in every screenshot of the cluster of the definitions; the names of the
controls of the host that the walk now gives, and the color that the word of a mark inherits; the length of the pass on
a runner of CI, from which the limits of P2 are revised; and the three planted runs of this round, until each has run
and failed where it should.

The round of the third pull request that fixes what the review of the round above found, what the first two runs of the
workflow of the pass in CI and a run on a workstation of the signals and of one theme showed, each decision taken while
fixing it:

- The signal of one folder. The signal of a run is the reason of the rows of the walks that it interrupted alone, read
  from their closing lines, and of the walks that it left before they started, which the line of `run.jsonl` that says
  the signal now names (`left`); the head still says that the run was interrupted. A walk with no closing line is cut,
  a file of the sessions with no closing line, a session that failed before the signal and a walk that was asked and
  that no folder holds are failures of the environment, exit 2 with their own reasons, beside an interrupted folder too,
  so that the third form over the folders of several jobs concludes what each folder holds. The sentences of the round
  above that give the signal to every walk with no closing line, and to every walk that no folder holds, no longer hold.
- The screenshots of the sessions. Their size is read from the file and said in "Screenshots", and never fails the run:
  a session sets no size and takes the window as it is, which Freelens 2.1.0 opens at 1440 by 900
  (`create-application-window.injectable.ts`), and which `xvfb-run -a` gave 1280 by 900 in the runs on Linux. The check
  of the size, exit 2, holds for the screenshots of the walks alone, those that a walk recorded, whose sizes the walk
  sets and whose names give them (P12, F3). The sentence of the round above that fails a file of a session on its size
  no longer holds.
- The end of a child. TERM to its group, then KILL to the whole group once the grace of ten seconds has passed since the
  TERM, whether its leader has ended or not, then a wait of five seconds at most for the group: the end of a child takes
  15 seconds at most, and the whole end of a run on a signal, the child, the application within its minute and the two
  seconds of the check of its endpoint, then the report, a minute and a half at most, the numbers of `GRACE`,
  `AFTER_KILL` and `APPLICATION_END` of `e2e/scripts/pre-review-run.mts` and of TRY-IT.md. A case runs a leader that
  ignores TERM. The sentence of the round above, "KILL after ten seconds to what is left of it, and waits until no
  process of the group is left", no longer holds: the wait for the leader had no bound.
- The scroll that a session makes on purpose, and P12 as the round above extended it to the page: a screenshot of a
  view that a session scrolled itself to what it photographs keeps that scroll, `restricted-overview-providers-refused.png`,
  the part of the providers of the overview, and `kamaji-tenant-link.png`, the row Tenant of the details; every other
  screenshot of a whole view, of the walks and of the sessions, is taken from its top (`keepScroll` of `settle`).
- The names of the controls. A word of the font of the icons of the host is told by the element that draws it, which
  the walk leaves out of the text that it records, never by the shape of the word: the report names a control by the
  text that the walk recorded, so that the link of the namespace in the details of the host keeps its name, `default`.
- The minors of the review: the controls with no name are counted once for each control, and each name is listed with
  every focus that it showed; each read of a frame by `settle` is bounded by its deadline, a frame that does not answer
  holding nothing of the screenshot; the restricted session expands "Cluster API" in the frame of the cluster of its
  identity before each screenshot, as the walks do, since the storage of the sidebar is one for each cluster; the
  checker of the planted run TOOLTIP requires, in the log of the step, the refusal of a screenshot of the restricted
  session by its plant; the head says "applied" for the states of the fixtures only before the walks for which the
  command applied them, which the first form now records once the apply has ended with 0, and names the release of
  Cluster API of the pins, v1.14.4, and its providers; the first form writes to its folder what failed in its
  environment outside a walk, what the end of the application could not do among it, a signal or not, so that the third
  form gives the exit of the command, and gives its run from `passRunOf`, which the case of the signals runs, with the
  third form given its own arguments; that case sends its second signal on the mark that the end has begun, the TERM
  that the invocation that runs received, which holds the end open until the case lets it end; the comment of
  `expandRootEntry` says that a click on an entry with children toggles it and opens no page; and every screenshot is
  written whole or not at all, to a temporary file renamed over it.
- The head of a run of both forms. It says which walks built `dist/` and started their application, and which found
  `dist/` built and attached to one, by walk when they differ, as in the workflow of the pass, and once when they agree.
- The limits of P2, revised from the measures of three runs, each at least one and a half times the slowest (F7): the
  places of the walk on the demo share 14 minutes, so that its place of the details of the nodes has 322 seconds for 203
  at most, and the build and the apply of the fixtures have limits of their own, 5 and 10 minutes.
- What the run on a workstation of the signals and of one theme showed. The rings of the overview were photographed in
  their opening animation: `settle` now waits, within its bound, until no canvas of the page changes between two reads
  and no animation of a finite length runs, read back as the scroll is. "Measured" glued the texts of the cells of a row
  and cut them: the walks record the texts of the cells apart and whole, and the name of a control whole. Three
  screenshots of the walk on the demo, `sidebar-demo.png`, `sidebar-demo-clusters.png` and `clusters-demo.png`, are the
  same picture byte for byte, since the entries of the sidebar on the demo open the page of the Clusters in `default`,
  as its own entry does: "Screenshots" says of a file of a theme that is the same picture as one before it which, from
  the digest of its bytes. A restricted session cut by a signal leaves its identity on the cluster of the definitions,
  its namespace, its ServiceAccount, five ClusterRoles and two ClusterRoleBindings, which the next start of that session
  removes before it makes it again, as its code already did (TESTING.md, "Safety"). After a Ctrl-C with
  `pnpm` in front, `pnpm` ends at once and the prompt comes back while the command ends about a second later with 3,
  which TRY-IT.md and TESTING.md now say, with the third form giving the report of the command only with the same
  `--theme`, `--cluster` and `--walk-only`.

Each new or changed case of this round was seen failing once against the code before it, or under a mutation printed
in the log of the round, in a copy of the worktree with the module cache of Vitest off. The planted runs SCROLLED and
TOOLTIP were made again on the new `settle`, the six applying, the checker then the plant, on the last commit of the
round. What only a run shows of it: a leader that ignores TERM under the real command; the size of the screenshots of
the sessions on macOS; the scroll kept in the two screenshots that a session scrolls; the rings of the overview drawn
whole, and no screenshot refused by an animation of the host that never settles; "Cluster API" expanded in the
screenshots of the restricted session; the texts of "Measured" as a run records them now; the head of a run of the
workflow, by walk; the limits on a runner of CI; and the six planted runs, until each has run and failed where it should.

The round of the third pull request that fixes what the review of the round above found, each decision taken while
fixing it:

- The frames before a screenshot. `settle` reads the frames of the window side by side, each read within a bound of a
  second of its own, which does not grow with the deadline of three seconds, so that a frame that does not answer never
  takes the time of the others. A frame whose element does not show, read from its parent frame, is not read: an element
  with no box in the window, with `visibility: hidden`, or with an opacity of 0, its own or that of an ancestor, as
  Freelens 2.1.0 keeps the frame of every cluster but the one that it shows (the class `hidden` of the frames of its
  clusters, an opacity of 0 with the frame left in place), which the visibility of Playwright counts as shown; a frame
  that shows and does not answer within its bound is a problem of the screenshot, said with its address, `the frame
  https://... did not answer within 1000 ms`, which the walk takes as a failure of its environment and a session as a
  failure of its case once the three seconds have passed. Cases on a fake window hold both orders of the frames that the
  review tried: the first read of a chart that draws is read again, and a frame of the cluster that answers late and
  says that a chart still draws is refused, and a case on a document of jsdom holds the frame with an opacity of 0
  unread. The sentence of the round above, "each read of a frame by `settle` is bounded by its deadline, a frame that
  does not answer holding nothing of the screenshot", no longer holds.
- The states of the fixtures of the walks of the second form. Each walk records, before its places, the states whose
  namespaces it found holding objects of the fixtures (`found`), in either form. The head names, for every walk of the
  cluster of the definitions, the states that the command applied before it, and, for the others, the states that the
  walk found, applied outside the command, as the workflow of the pass applies them in a step of each job of the second
  form: "the same states" when they are those that the command applied before another walk, else each by its name. A
  case holds a run of both forms, a walk of the first form and two of the second, one of which found one state alone;
  it fails under the mutation of the review that takes every walk of the definitions for one before which the command
  applied the fixtures.
- The minors of the review. "The same picture as" names a file of the same theme alone, with a case of two themes that
  hold the same bytes. A session that the file of the sessions closed as ended, with no line of its own, in a walk that
  a signal interrupted afterwards, stays a failure of the environment and not a row of the signal, with a case. The head
  counts the applications that the walks attached to by the job of each walk, from the folder that holds it, since each
  job of the workflow leaves a folder of its own, "in the job of each of" its walks, or by walk when several walks of
  one folder attached to one endpoint, "by each of" them, never as one because their endpoints read alike. `keepScroll`
  of `settle` is now the selector of the element that a case scrolled into view itself, the part of the providers of
  the overview and the row Tenant of the details: the scrollers that hold that element keep their scroll, and they
  alone, every other scroller of every frame reset and read back, with cases on a document of jsdom.
- The third run of the workflow of the pass in CI on the third pull request, 47178637283 at `ecfce92`, the code of the
  round above, ended green on every job, "Every automated check passed": `settle` refused no screenshot, and
  `overview-every-state.png` of `freelens-dark` shows the rings of the overview drawn whole, the page from its top and
  "Cluster API" expanded; the head says by walk which walks built `dist/` and started their application and which found
  it and attached to one; and "Screenshots" says six times that a file is the same picture as one before it. Its head
  also says "attached at http://127.0.0.1:9223, an application that the command did not start" for the six walks of the
  second form, and names no state for the two walks of the second form on the cluster of the definitions, beside the 24
  states that the command applied before the walks of `freelens-dark` and `freelens-light`: the two findings of the
  review that this round fixes above.
- The limits of P2 and the new `settle`. The measures of the three runs from which the round above revised the limits
  predate its `settle`, which reads the frames one after the other, each read with its 150 ms between the two reads of
  the canvases; the third run took it, and measured the place of the details of the nodes of the demo at 148, 154, 156
  and 209 seconds, the walk on the definitions at 253.5 to 286.1 and the walk on the demo at 231.4 to 334.3. The
  `settle` of this round reads the frames side by side and leaves unread a frame that does not show, so that it adds
  nothing to those measures: a screenshot of a page that holds still takes one read of the slowest frame that shows,
  about 0.2 seconds, the 150 ms and two frames of the page, and a screenshot whose page still moves waits the three
  seconds at most and one bound of a second more, about four seconds. The catalog gives the walk on the demo 48
  screenshots at most, 25 of them in its place of the details of the nodes, and the walk on the definitions 126 at most,
  79 of them in its trees. The details of the nodes of the demo keep 322 seconds for 209 at most, more than one and a
  half times (313.5); were each of their 25 screenshots to wait its four seconds, the place would end within 307
  seconds. The trees of the definitions, measured at 101 seconds before the `settle` of the round above, take 117 at 0.2
  seconds a screenshot, of their 235. Only the overview draws charts, five screenshots at most on the definitions and
  three on the demo, which add 21 and 13 seconds at most to places measured at 20 and 23 seconds, whose limits are 77
  seconds and 70. A frame of another cluster, which cost a screenshot up to three seconds where a window holds one, is
  no longer read. The limits stay as the round above set them, one and a half times the slowest of the four runs or
  more, and a run in CI measures them again.

Each new or changed case of this round was seen failing once against the code before it, or under a mutation printed
in the log of the round, in a copy of the worktree with the module cache of Vitest off. What only a run shows of it:
whether the frame of another cluster that the window keeps hidden reads as not shown from its element, and whether a
frame that shows answers within a second on a runner of CI; the states that each walk of the second form found, in the
head of a run of the workflow, and the applications of its jobs; the scroll kept in the two screenshots that a session
scrolls, every other scroller at its top; and the limits of P2 with the new `settle` on a runner of CI.

The fourth pull request of this spec, after the plan of three: what the look at every screenshot of a full pass showed,
each defect given a check of the walk or of the session that fails on it, then its fix ("Manual verification", item 1).
The look was made on the fourth run of the workflow of the pass on the third pull request, 47185709573, the tree of
`2d38c6e`: 30 files of `freelens` and 18 of `high-contrast` failed the expectation, nine names in all. The decisions,
under the delegation for M1, and what was decided while implementing them:

- The lists inside the page. Before a screenshot every element that scrolls inside the page of the extension is reset
  and read back, as the page is, not the page and its ancestors alone (`readFrame` of `settle`). The one exception, the
  details of a node, whose page brings the selected node into view: there the list of the tree keeps that scroll, and
  the walk reads back that the row of the selected node lies inside the window, from its top to its bottom. The five
  names of the look whose tree was scrolled, `node-details-demo-md-clusterresourceset`, `-clusterresourcesetbinding`,
  `-machinehealthcheck`, `node-details-no-status-ipaddress` and `-ipaddressclaim`, pass for that reason, and a list
  scrolled anywhere else fails. Decided while implementing: the kept element is read back in every frame that shows,
  and the screenshot fails when no frame holds it ("is not there") or none shows it ("is not inside the window", "is
  not in the window"); the part of the window where an element can show is the window cut by each ancestor that clips
  what it holds.
- The focus. Before a screenshot the focus is taken off the page in each frame that shows, and no element shows a
  focus outline, `:focus-visible`, read back. Sixteen files of `freelens` carried a ring that an earlier step left: the
  keyboard path, the expansion of the tree, the selected row of the tree. Decided while implementing: the element of
  the frame of a cluster keeps the focus of the window in the root frame, so that a key that a session presses after a
  screenshot still reaches that frame, whose own focus is taken off when it is read.
- The state of its name in the window. The screenshot of an entry or of a session whose state the page tells below
  the fold scrolls the element that tells it into view, keeps that scroll as the two kept screenshots do, and reads
  back that the box of that element meets the window: `overview-no-match`, the empty state of the list that the search
  leaves, scrolled to the middle of the window; `restricted-clusters-restricted`, the notice that the case waits for,
  `capi-notice-list-restricted`, with the mark not counted; `restricted-overview-definitions-refused` and
  `restricted-overview-inventory-refused`, the part of the providers. P12 lists every screenshot that keeps a scroll,
  with the element that it shows. Decided while implementing: the restricted session takes the element of each name
  from one table, `SHOTS_KEPT_IN_VIEW` of `integration/__tests__/restricted-access.ts`, which its case of the part of
  the providers refused now reads too, in place of a scroll of its own.
- "The same picture as". Two files of one theme that are the same picture fail the run, unless the catalog says that
  their entries show one view by design, `ONE_VIEW_BY_DESIGN`: `sidebar-demo`, `sidebar-demo-clusters` and
  `clusters-demo`; `sidebar-demo-overview` and `overview-demo`. The report gives it as a failed check, exit 1 where
  nothing else fails before it: the row of "Checks" "Screenshots: every file of a theme is a picture of its own, but
  those of the entries that show one view by design", FAILED, with a line `<theme>: <file> is the same picture as
  <file>` for each file whose bytes are those of a file before it; "Screenshots" still names the same picture for
  every file. Decided while implementing: the row stands when the report reads the files of the folders, and has none
  when it reads the screenshots that the walks recorded alone.
- The list of the overview. No screenshot showed the list of the Clusters that need a look: a screenshot of it,
  `overview-every-state-list.png` on the cluster of the definitions and `overview-demo-list.png` on the demo cluster,
  scrolled into view from its head and kept, at 1280 by 900. Decided while implementing: the name of an entry in the
  problems of its checks is that of its first screenshot, so that the second leaves it as it was.
- The node "first of its kind". The details of a node of the demo name the node of its kind whose name is the shortest,
  then the first of those by their names (`nodeByName`), the object of the control plane, which the topology names
  `<cluster>-<random>` before those of the workers, `<cluster>-<topology>-<random>`: two runs and two themes
  photograph the same object, and the folders compare file by file. The order of the tree among the objects of one
  kind is that of their names, whose random suffix differs from one demo cluster to the next:
  `node-details-demo-md-machinehealthcheck` photographed the check of the control plane in one theme and that of the
  workers in another. Decided while implementing: the cluster of the definitions keeps the first node of a kind in the
  order of the tree, since its fixtures keep their names.
- The states of the check of the themes of SPEC-0006. "The pass takes the place of the check of the themes that the
  specs of the views recorded by hand" ("Manual verification"), and SPEC-0006 keeps its own "until the pass before the
  review of M1 runs it", so the pass must show the states that it photographed. The pass runs the restricted session
  and the session of the two extensions beside the walk (P8), not the sessions of the overview and of the controllers,
  and no folder of the run holds their screenshots. Decided: the states that reading alone reaches become entries of
  the catalog, the first of them the list with the filter of the Clusters that hold a Machine, `overview holds-machine`,
  opened by its address, `show=holds:Machine`, and photographed at its list, `overview-holds-machine-list.png`. The pass
  does not show yet, a point for the review of the milestone: the overview as cards, a preference that the root frame
  writes; the details of a Cluster over the overview; the state Not installed, on a cluster with no Cluster API, which
  the environment of the pass does not create; an address with no filter and one with no Cluster; and the mark
  Controller not available in the list, in the details and in the tree, which needs the Deployments that the session
  of the controllers makes. Running the sessions of the overview and of the controllers under the command, as P8 could,
  would also have to meet the window of ten minutes of the fixtures of the session of the overview, which a session
  that runs after the walk passes, and its cluster with no Cluster API.
- The planted runs. Four, prepared for throwaway branches as those of the third pull request, a checker and a plant
  each ("Seen failing"): `LIST_SCROLLED`, `FOCUS`, `OUT_OF_WINDOW` and `SAME_PICTURE`. The six of the third pull request
  were made again, since the change of SC2337 below changed the lines of the workflow that their checkers hold.
- The pipelines of the workflow of the pass under pipefail. actionlint 1.17.1 with shellcheck 0.12.0, the versions that
  Trunk pins, exits 1 on `.github/workflows/pre-review.yaml` of `2d38c6e`: five SC2337, a `printf ... | grep -Eqx` of
  the themes and of the version of kind, and the `sed ... | grep -q` of the step "Judge the run". Under pipefail `grep
  -q` can end at its first match before the command that writes into the pipe has written it all, and the SIGPIPE of
  that command then fails the pipeline where the match held; with shellcheck 0.11.0 it exits 0. Those tests are now
  tests of the shell, a case of `test/environment.test.ts` fails on a pipeline that ends in a `grep -q` in a step of
  the workflow, seen failing on the five lines, and actionlint with shellcheck 0.12.0 exits 0. The checkers of the
  planted runs, which add such lines too, are written the same way: no pipeline of theirs ends in a `grep -q`.
- The review of this pull request, and its round of fixes. The read of `settle` finds again, at its end, every element
  inside the page that is not at its top, whether or not it was scrolled when the read began, so that a list that
  scrolls during the read fails that screenshot and not the next: before, the read took an element inside the page
  only when it was scrolled at the start, and a list that the page scrolled after the reset passed that read. The
  checker of `LIST_SCROLLED` requires `clusters-every-state.png`, the first screenshot that its plant scrolls, so that
  its green shows that screenshot refused; that of `OUT_OF_WINDOW` also accepts "is not there", the words of the read
  when the virtual list of the tree unmounts the selected row once the plant reset its scroll; that of `FOCUS`
  requires `button`, the name that its plant focuses. The case of SC2337 reads every `run`, of one line or of a block,
  with a line continued after a pipe or a `\` joined to it, and every form of a quiet grep, `-q` among or after other
  options, `--quiet`, `--silent`, `egrep`, `fgrep`, and leaves out a `grep -q` that is no part of a pipeline, after
  the `||` of a list. A screenshot that the third form reads twice, its folder given twice, is no same picture of
  itself, and a case shows the row of the same picture alone ending the report with 1. The test of the shell that
  replaced `grep -Eqx` is not its equivalent on a value of two lines, which the `sed` of the version of kind prints
  when `integration-tests.yaml` holds two `kind_version:` lines: `grep -Eqx` let it through, one of its lines
  matching, and `[[ =~ ^...$ ]]` refuses it, so such a value no longer reaches the download; every value of one line
  is judged as before. `SHOTS_KEPT_IN_VIEW` of `restricted-access.ts` stands after the group of the definitions that a
  view reads by their names. The ten planted pairs apply on the last commit of the round, the checker then the plant.

The catalog now gives the walk on the definitions 128 screenshots at most, 7 of them on the overview, and the walk on
the demo 49, 4 on the overview and 25 in its place of the details of the nodes. Each new or changed case of this pull
request was seen failing once against the code before it, or under a mutation printed in the log of the round, in a
copy of the worktree with the module cache of Vitest off. What only a run shows of it: that the lists inside the page,
the list of the host and the list of the tree, read back at their top, and that the row of the selected node of the
details reads back inside the window in the frame of the cluster; that the focus taken off leaves the keyboard path of
the walk and the keys of the sessions as they were, and that no element of the host takes the focus back; that the
element of each kept screenshot comes into view where the walk and the restricted session scroll it, the empty state of
the overview, its list, the notice of the Clusters and the part of the providers; that no two files of a theme of a
full run are the same picture but those of one view by design; that the nodes of the demo that `nodeByName` picks are
the same in two runs; the place of the overview within its limit with its new entry and its two new screenshots; and
the ten planted runs, until each has run and failed where it should.

A pull request of its own, after the fourth part: the defect of the second load of a cluster frame, found by the full
passes of #59 and #61 and by the integration tests of a pull request of Renovate. The restricted session loads the frame
of its identity again at many of its steps, and at some of those loads Chromium refused about 350 requests of its
modules for lack of resources: 4 of the last 6 jobs of the full pass on `high-contrast` dark on the cluster of the
definitions, and the integration tests now and then. The helpers loaded the frame a second time 2 s after the first
refusal, and that load never rendered: every case after it failed on its timeout. A probe on a throwaway branch, in
twelve runs of the workflows, settled it. At a first refusal the load had started 865 to 976 requests, at most 363 to
451 at once, fewer than the 570 to 780 of a load that renders, and 2 s later none was in flight; the renderer held 4 to
15 documents and a heap far from its limit, the window and the frame were its only frames, and the defect came with a
limit of open files of 1024 as with the 65,536 of the runner. In 5 refusals out of 5 the second load made 2 s after it
died: one request and the error page of Chromium, whose `location.reload()` stays there, or 5 to 32 requests and
nothing more, also when it navigated the frame to its address; the host then stayed dead for the whole session, while
the frame of the cluster of the definitions, opened after it, loaded every time. Asked every 5 s after a refusal, the host answered a new connection of
HTTP/2 from the tests at once, and through Chromium from the window 5 s later; in 3 refusals out of 3 a load made then
rendered whole, 3,525 requests. So the server is never at fault, and Chromium refuses the requests of that host for a
few seconds. Decided while implementing, under the delegation: a load after refusals waits until the host has
answered a module through Chromium for ten seconds in a row, asked from the window every second, a minute and a half at
most, and navigates the frame to its address; when Chromium refuses modules of that load too, it waits and loads once
more, three loads in all (`untilHostAnswers` of `integration/__tests__/frame-recovery.ts`, with its unit cases, each
seen failing under a mutation printed in the log; `loadAgainAfterRefusals` of `extension-helpers.ts`); the refusals of
the waits are left out with those of the loads. Two answers in a row were not enough: on the first head of this pull
request, which waited for them, the host answered 3 s after the refusal in each of four refusals, and the load made
then rendered once out of four, the other three with 20 to 35 of their modules refused again; the loads of the probe,
made about 12 s after the refusal, rendered three times out of three. Why Chromium refuses at all is not known: the probe saw no count of the renderer near a limit, and
the network service of Electron runs where the tests cannot read it. Two other failures came in those runs, apart from
it and from the probe, to count: the walk of `freelens` dark by the first form, whose application took no profile
("The application took the profile none"), and step 9 of the session of the overview, which waited 60 s for the rows of
a search.

Decided on 2026-12-25, while implementing under the delegation for M2, after three runs of the restricted session failed
on requests refused for lack of resources, the lists of a page in a push on `main`, one module in a pull request and one
in a scheduled run (TESTING.md, "The refused loads of a frame", with the measures and what is not known). What Chromium
runs out of, which the paragraph above did not know, is, as measured on a workstation, the shared memory of the buffers
of the answers, 2 MiB reserved for each, and not a count of requests, and the load that is refused is one that starts
while the buffers of the load before it are still held. So `reloadClusterFrame` asks the renderer to collect its garbage
before each reload (`HeapProfiler.collectGarbage`), a step that the load does without: when it fails, or does not end in
ten seconds, the log says so and the load goes on (`attemptWithin` of `frame-recovery.ts`). The wait and the second load
above stay under it, with the same collection before each load made again, not measured, since no load was refused in
the runs with the first. Each load, refused or not, says in the log what was free in `/dev/shm` at the least
(`SharedMemoryWatch` of `frame-recovery.ts`). The four modules that every load asks outside the folders of the dev
server are modules of a load too (`isRefusedModuleLoad`): one refusal of `/register-injectables.ts`, in a load that was
made again, had failed eleven cases of the scheduled run and seven of that of the pull request. Each case of the
restricted session reports the errors that no check before its own had (`reported-errors.ts`; SPEC-0008, "Notes and
deviations"). The unit cases of these functions were each seen failing under a mutation.

The fifth pull request of this spec: what the look at the screenshots that the fourth changed or added showed, on the
run of the workflow of the pass on the fourth pull request, 47208569062, the tree of `338dd54`. Every file that the first
look found wrong is fixed there; three points were left, each given a check of the walk that fails on it, then its fix
("Manual verification", item 1). The decisions, under the delegation for M1, and what was decided while implementing
them:

- What covers an element kept in view. The read-back of the element that a screenshot keeps in view, by the walk and by
  the sessions (`settle`), counts as outside the window any part of it that another element covers, a notification at
  the top right of the window or anything fixed or sticky above it, as a part beyond the window or clipped by an
  ancestor does: the element must show from its top to its bottom, read by what the page draws at those points,
  `elementFromPoint`, and not by its box against the window alone. The second point of the look, the part of the
  providers of `restricted-overview-inventory-refused` brought into view from its middle, its first notice cut at the
  top and its heading out of the window, fails that read as the fourth pull request took it: `main` clips the top of the
  part, "the element that the screenshot shows is not inside the window". The first point, `overview-no-match`, whose
  toolbar, with the words searched and "Filtered: 0 / 24", was cut in half at the top, passes the read as the fourth
  pull request took it, since that pull request kept the empty state of the list, which showed whole; the element that
  this pull request keeps there, the toolbar of the list, fixes it (the next decision), and the read refuses that
  toolbar cut at the top. The cases of `settle` say the same: the part of the providers and the toolbar, each where
  `main` clips its top, are not inside the window, and each fails on the read before. Decided while implementing, and
  in the round of the review of this pull request: the element shows when the page draws it, or an element inside it,
  at its top and at its bottom on every one of five vertical lines, spread across the part of it that lies inside the
  window and inside the clips of its ancestors, never across its whole box, and beside the drawer of the details, the
  one element that covers a part by design, the right part of the row of the selected node of a tree; that part empty
  is not inside the window. Each point is read first against the clips of the ancestors: outside them it is "not inside
  the window", whatever the page draws there, as where `main` clips the page under the strip of the tabs and its
  margin, so the words no longer depend on where in the strip or in the margin the point falls; inside them, another
  element drawn there is a cover, named as the outermost element that does not hold the element kept, by its test id
  or by its tag and its first class, "covered at its top by <what>" or "at its bottom". The first version of the read
  took one line of the five for enough, which passed a toolbar whose search a notification covered, and named the strip
  of the tabs as a cover where `main` clips the page, which nothing covers. The runs of the three planted pairs on the
  head of that version, `eb4eada`, 47401057149 and 47401082342 (`COVERED`), 47401115013 and 47401138162
  (`OUT_OF_WINDOW`), 47401161812 and 47401280987 (`FOCUS`), refused a page that shows whole: each that reached it, with
  no plant or with the plant of `COVERED`, which acts on the overview alone, ended the walk on the cluster of the
  definitions at `node-details-no-status-ipaddress.png`, "covered at its top by div.main-layout-module__sidebar--4VRWJ"
  for the row of the selected node, the words of the first line, at the left end of the box of the row, which reaches
  under the sidebar of the frame past the edge of the list that clips it. The lines spread over the part that the clips
  show are the fix, and a case holds it; where the box of that row sits is read from those words, not from the code,
  so a run shows whether the page passes now. The rule is one for every element kept, so the option `whole` of
  `settle`, which read the row of the selected node inside the window and any other element meeting it, is gone. A
  case holds each rule of the read that none held before: a point that lands on an element inside the element kept
  counts as the element, and the cover named is the outermost element drawn there that does not hold the element kept.
  The walk of the head of that round, `988dcdc`, 47408205603, then refused a page that the tree of `338dd54` accepted
  and that the look saw whole, `node-details-rolling-out-machine.png`, "covered at its top by
  div.main-layout-module__sidebar--4VRWJ" on the row of the selected node. A probe on a throwaway branch, the read of
  `988dcdc` writing its geometry into its words, 47409870373, showed why, at 1205 by 839 CSS pixels of the frame: of the
  five lines over the part of the row beside the drawer, from 200 to 480, those at 271, 340 and 410 met the cell of the
  name, while at 201 the page drew `div.ResizingAnchor.horizontal`, the area that takes the pointer to resize the
  sidebar, 6 px past the sidebar that holds it, and at 479 the one of the drawer of the details, 6 px over the row;
  both draw nothing, and the screenshots show the row whole. Decided under the delegation for M1: what the page draws
  at a point is the first element of `elementsFromPoint` that draws something there, read on its computed style and
  never on a class or a name of the host, a background color that is not transparent or a background image, a border,
  an outline, a shadow, or text, an image, an SVG, a canvas or a video of its own; an element that draws nothing lets
  the point through to the element under it, and the words name the first element that draws something and does not
  hold the element kept, climbed as before. Decided while implementing: the element kept, an element inside it and an
  element that holds it end the search whether they draw or not, as the first element of the stack did before, since
  the element kept may draw nothing where a line meets it, as a toolbar with no background of its own; the fake of the
  cases gives the stack, and their covers draw a background. A case holds the two areas, 12 px wide over the two ends
  of the row with the cell of the name under them, which fails on the read of `988dcdc` with "covered at its top by"
  the sidebar, and a case an element that draws something at their place, still a cover. What that rule cannot see: an
  element is read on its own computed style, so one that draws only through `::before` or `::after` lets the point
  through, and one that an opacity of 0 hides still covers.
  The full pass of the head of the next round, `c7a38eb`, 47417277736, no longer refused the pages of those areas, but
  refused three pages "covered at its bottom by div.main-layout-module__footer---nGaS", whose screenshots show each
  element whole, its last row of pixels just above the top border of the dock of the host:
  `node-details-demo-md-machinehealthcheck.png` on the demo, in the three themes where the MachineHealthCheck of the
  control plane is the last row of the tree, the list scrolled to its end; `node-details-no-status-ipaddress.png` on
  the definitions, in both themes of high contrast; and, in the restricted session, `restricted-clusters-restricted.png`,
  its notice of the Clusters, case 1. A probe on a throwaway branch, the read of `c7a38eb` writing into its words its
  geometry, the element drawn, the boxes of the footer, the clips and the first elements of the stack, 47421680452
  (four walks of the demo) and 47421875559 (the walk on the definitions in `high-contrast:dark`), gave the same in all
  five, at 1205 by 839 CSS pixels of the frame: the row of the selected node at [200, 773.4, 1189, 806.4], its clips,
  the list and the contents of the layout, ending at 806, and from 806 the footer of the layout, the dock, its tabs with
  a top border of 1 px and the area that resizes the dock; at the point 1 px inside the bottom of the row, (201, 805.4),
  the stack held that area, the area that resizes the sidebar, the tabs of the dock, the dock and the footer, and only
  then the row. So Chromium gives at a point every element whose box meets the square of one pixel from it, [x, x + 1)
  by [y, y + 1), and a box that ends a fraction of a pixel past the edge of what clips it puts the point 1 px inside
  its bottom on the element past that edge; the square is open at its far side, since the line at 479 beside a drawer
  from 480 is not covered (`node-details-demo-md-cluster` passes in every theme of 47417277736). Decided under the
  delegation for M1: every point of the read lies at least 2 px inside the part of the element that it reads, on each
  side, the edges 2 px inside the top and the bottom of the element and the five lines from 2 px inside the left to
  2 px inside the right of their part, beside the drawer as well, never 1 px, and that part, under 4 px, is empty, not
  inside the window; the fake of the stack of the cases gives the elements whose box meets that square and that no
  clip hides there, in the same order as before, and a case reproduces the probe, cut to the window of jsdom, a row
  whose box ends 0.4 px past the bottom of the list that clips it and the footer of the layout from that bottom, with
  a child that draws its top border, which fails on the read of `c7a38eb` with "covered at its bottom by" the footer.
  Decided while implementing: the drawer of the details lies over the element from its top to its bottom when it
  reaches the two edges of the read, 2 px inside them. What that rule cannot see is said below.
- Each element kept clear of what covers it. The narrowest way: the element kept in view becomes the toolbar of the
  list of the overview and the heading of its part of the providers, each scrolled to the top of the window of the
  page, which scrolls inside the `main` of the tab layout of the host, under the strip of the tabs and its margin, so
  that nothing covers what the page brings to its top; no margin for the scroll, which would be a style of the page
  that a screenshot must not change. `overview-no-match` shows the toolbar of the list with the words searched and its
  count above the empty state, and the three screenshots of the part of the providers start at its heading, the same
  place. Decided while implementing: the three screenshots of the list of the overview keep its toolbar too, at the
  scroll that they had, since the list, 759 px, is taller than the page in a window 900 px high, 740 px, and its
  bottom, which `main` clips above the dock of the host, fails the read above; the scroll to the middle of the window and the
  empty state as an element kept are gone; the restricted session keeps its notice of the Clusters scrolled as little
  as it needs, `SHOTS_KEPT_IN_VIEW` saying of each element whether it goes to the top of the window; the heading is
  found by its tag in the part, `[data-testid="capi-overview-providers"] > h6`, since it carries no test id and a view
  does not change for a screenshot.
- The node of each kind of the demo by its role. `nodeByName` became `nodeByRole`: of the nodes of a kind, the object
  of the control plane, read from the rows of the tree as the walk reads them, their ids and their levels: the node of
  the control plane, of the group `controlplane.cluster.x-k8s.io` under the Cluster, a node under it, its Machine with
  the infrastructure machine and the bootstrap config of that Machine, and its template, or the node that bears its
  name, its MachineHealthCheck, which the topology names after the object that it checks; of a kind of which the
  control plane has no object, the first node of the kind in the order of the tree. The shortest name had picked the
  objects of the MachinePool in the tree of `freelens-capi-mp`, `worker-<random>` for its Machine and its DevMachine and
  `freelens-capi-mp-mp-0-<random>` for its KubeadmConfig, where the comment of the function and P12 said the object of
  the control plane, which held for the tree of `freelens-capi-md` alone; the run on `2d38c6e` had photographed the
  Machine of the control plane there. A unit case with the ids of that tree, the names that the look read, fails on the
  code of the fourth pull request with those three objects. Decided while implementing: the levels come from
  `aria-level` of the rows, which `allRows` already reads, since the ids alone do not give the template of the control
  plane, which the topology names after the Cluster; a case with the workers drawn before the control plane holds the
  role, not the order of the tree.
- The planted run. `COVERED`, prepared for a throwaway branch as those of the fourth pull request, a checker and a plant
  ("Seen failing"): an element set over the top of the toolbar of the list of the overview, found by the search of the
  list and not by the selector of the element kept. The pair of `OUT_OF_WINDOW` still applies, but its checker no
  longer held the words of the read nor the element that the overview keeps: it was made again, with the same plant,
  and in the round of the review narrowed back to the words that its plant gives, "is not inside the window" or "is
  not there", since a clip no longer reads as a cover.
- What the read cannot see, recorded in the round of the review and not changed. Each frame is read in its own window,
  so an element of the root frame over the frame of the cluster, such as a notification of the root frame, is not
  seen; `elementsFromPoint` leaves out an element with `pointer-events: none`, so such a cover passes, the tooltips
  being caught apart by the check of the open tooltips; the five lines read the top and the bottom of the element, so a
  cover over the middle of a tall element alone passes; `settle` reads once before the screenshot, so a cover drawn
  after that read passes; and every point lies 2 px inside the part of the element that it reads, so a cut or a cover
  of less than 2 px at an edge, where the boxes of the host meet at a fraction of a pixel, is not seen, but for one of
  more than 1 px at the bottom or at the right, which the square of the point there reaches, read as a cover by what
  the square meets past that edge. The words of a failure are taken from the first line that fails, top edge first, so they
  name what is drawn there, which may be a small element and not what covers most of the element. `nodeByRole` off the
  demo: with no node of the control plane it picks the first node of the kind in the order of the tree, so the order
  of the names; with two control planes under the Cluster, the object of the first in the order of the tree; and while
  the Machine of the control plane is not drawn yet, a worker, since the step of the walk takes the first look that
  finds a node of the kind, as `nodeByName` did. None of this occurs in the trees of the demo once they are drawn,
  where each control plane has one replica.

Each new or changed case of this pull request was seen failing once against the code before it, or under a mutation
printed in the log of the round, in a copy of the worktree with the module cache of Vitest off. What only a run shows of
it: that the page draws every element kept in view from its top to its bottom in a full run, the rows of the selected
nodes, the toolbar of the list of the overview, the heading of the part of the providers, the notice of the Clusters and
the row Tenant, none covered; that the three screenshots of the part of the providers start at its heading and that of
the search that matches nothing shows its toolbar; that the row of the selected node of
`node-details-no-status-ipaddress.png`, which the first version of the read refused, passes, and that of
`node-details-rolling-out-machine.png`, which the read of `988dcdc` refused; that the nodes of the demo that `nodeByRole` picks are those of the
control plane in both trees, the same in two runs and in two themes; and the planted runs of `COVERED` and of
`OUT_OF_WINDOW`, until each has run and failed where it should.

- Verified on 2026-12-05: the pull requests of the spec, the walk on the cluster of the definitions (#43), the walk on
  the demo cluster with the command and its report (#56), the workflow of the full pass (#57), the two that came from
  the look at every screenshot (#59, #61) and the second load of a cluster frame after refused modules (#62), are
  merged, and the full pass dispatched once on `main` after them, at `5a6ec77`, ended green, "Every automated check
  passed" (47573380931), with the 584 files of the run of #61 on its last head (47570118861) by the same names, every
  job of CI green on `main` at `5a6ec77` as well. The looks at the screenshots: LOOK1 at every screenshot of
  47185709573, LOOK2 at what #59
  changed in 47208569062, and LOOK3 at every screenshot of the full pass of #61 on `ddbecde`, 584 files with the five
  restricted ones of 47429442653, none failing its expectation; the points of the views that they found are gathered
  for the review of the milestone, none a failure. The planted runs, each red by its own checker alone and green with
  its plant: the six of #57 (THEME, PROFILE, WALK_ONLY, SCROLLED, TOOLTIP, NO_EXPAND), the four of #59 (LIST_SCROLLED,
  FOCUS, OUT_OF_WINDOW, SAME_PICTURE) and the three of #61 (COVERED, OUT_OF_WINDOW, FOCUS). Decided at the closure,
  under the delegation: LOOK3 stands for the tree that `main` has, since the merge of `main` into #61 before its own
  merge brought #62 alone, which changes the helpers and the documents and no view. The spec has no other manual
  check.
- Amended by the decision of the maintainer of 2026-12-23 (SPEC-0002, "Notes and deviations"), for P4: the workflow of
  the pass, `pre-review.yaml`, runs only when it is started by hand, no longer on a pull request that changes it or the
  command. Its seven jobs held the hosted runners, which the repositories of the organization share, for about 40
  minutes.
- Decided while implementing on 2026-12-23, and not by the maintainer, for the same workflow: what the reason "On a pull
  request that changes it" asked for holds by hand, since the file is on the default branch now, so a run dispatched on
  the branch of such a change tries it before the merge. The run has no pull request to read a full pass from, and an
  input left empty is the full pass, as before. Its concurrency group, which only a pull request used, is gone, and the
  unit case of the workflow refuses every start but a dispatch.
- Decided while implementing on 2026-12-23, and not by the maintainer: the walk as a suite,
  `pre-review.tests.ts`, runs in the full scope of the integration workflow alone, at night on `main` and by hand, and
  `pre-review-real.tests.ts` with the job of the real project, at night and by hand. So "the suite of a pull request" in
  P4, P6, P10 and the notes above is the suite of the full scope since then, with the same rules, and the reason "Not on
  a schedule" holds for the pass in full: its checks run as suites on the schedule, on every commit of `main` that a run
  of the schedule sees (SPEC-0002, "Notes and deviations"), and no longer on every pull request. A pull request that
  changes a view, the catalog, the readers or the checks has the full scope started by hand on its branch before the
  merge (TESTING.md, "What runs when").
- Decided while implementing the move to Freelens 2.2 on 2026-12-25, under the delegation for M2, for H6, R7, P3, P7,
  P9, P14 and P16:
  - a renderer extension of 2.2.0 has twenty fields of registrations: the new one is `customResourceColumns`
    (freelens:lens-renderer-extension.ts:61-94 at `v2.2.0`), which this extension leaves empty, and the case of P5 reads
    the twenty from the extension that it built;
  - the release of Freelens of the pass is one constant, `FREELENS_RELEASE` of `e2e/scripts/pre-review-report.mts`, now
    `v2.2.0`. The command takes from it which Freelens it admits, the same major with that minor or a later one, and the
    report says whether the commit of Freelens is the one of its tag, where P14 says `v2.1.0`. A unit case ties it to
    the release of the matrices of the workflows and to `engines.freelens`;
  - the four themes of P3 stand: the files of the eight built-in themes are the same at both tags;
  - the extension wraps none of its registrations, since the host does (R7; SPEC-0001, "Notes and deviations"), so the
    proofs of the state "A render error" (P7) are the cases of the boundaries inside a view;
  - the first check of P9, no error of the page, also reads the error views of the host that the frame shows, found by
    their class, `ErrorBoundary` (freelens:packages/ui-components/error-boundary/src/error-boundary.tsx:96-120 at
    `v2.2.0`): an error is logged once, as it is caught, while its view stays, so an entry can show one whose error came
    before it opened. Their reading has a unit test, `pre-review-error-views.test.ts`, on the markup of that file, and a
    plant, `ERROR_VIEW` ("Seen failing"), which puts such a view in the page of the Clusters and logs no error: it is
    still to be seen failing in Freelens;
  - the install of the sessions, written again for the cards of the Extensions page, ends its wait on "Failed to load"
    too, and fails the check as for Incompatible: what the host could not load is the code of the checkout under review.
    It does so only for a failure that the host has recorded by then, since the card reads Enabled from the moment the
    extension is on, before the host has loaded it (freelens:extension-status.ts:17-30; extension-loader.ts:831-837,
    893-912, at `v2.2.0`). After a later one the install passes, and a frame where the extension did not load never
    shows its root entry in the sidebar, which the sessions and the walks take for a failure of the environment, without
    the reason of the host. Before the move, a checkout whose failure was recorded before the wait saw Enabled was
    such a failure too, once the time for Enabled was out (P16).
- Amended by SPEC-0017, in its first pull request, as its "Changes to the approved specs" says, for P5, P7, P10 and P11:
  - for P5 and P7, the section Events, `capi-details-section-events`, is one of the parts of each entry that opens the
    details of an object over a page or over the tree, a Cluster, a Machine or a node, on both clusters. It is no part
    of a panel in the details of the host, which has no such section (SPEC-0017, P7), nor of an entry whose state has no
    object to show;
  - for P11, the keyboard path of the details takes in the two buttons that the events bring, when they are there: the
    line of the newest Warning, `capi-events-newest-warning`, and the button of the rows past the 20 newest,
    `capi-events-more`. Neither opens an object, so neither carries `data-capi-opens`, and neither is a reference (P10);
  - decided while implementing on 2026-12-25, under the delegation for M2, and not by the maintainer: the path names
    those two by their test ids and not by their words, which hold an age and a number that change between two reads of
    them;
  - decided the same way, a departure from P10, by which every reference of the details is followed: of the links of the
    section Events, one for each row, the walk follows one for each entry, that of the newest event, and reads its words
    and its target again just before the click. The rows are made by one component from one function, so the other links
    would prove nothing more, and would open each entry up to 20 times again; and an event that arrives, or that the
    cluster deletes, between two openings would fail the check with no defect in the view;
  - decided the same way: the walk reads an entry once the section has read its events, so that no check and no
    screenshot meets its spinner;
  - for P10, decided the same way on 2026-12-26: the rows of the section, the one table of the details, are read by the
    rules of the empty row, of the raw digits and of the overlap as the rows of the details are, a cell for a value. The
    raw digits leave out two of its columns: the message, which shows the text of the writer of the event, whom no pin
    of the demo holds, and the count, a number of times and no quantity with a unit. The reading has a unit test,
    `pre-review-events-rows.test.ts`, on the classes of the table of the host at `v2.2.0`.
- Amended by SPEC-0010, "The pass of SPEC-0007", with its third pull request, and decided while implementing it where
  that section is silent, under the delegation for M2: the catalog gains the page of the MachinePools and the details of
  a MachinePool as places, twenty entries on the cluster of the definitions and three on the demo cluster, among them
  the page of the Machines under the chip of a pool, and the two entries, the details and the tree, that a new state
  adds. A step, `machinePoolOf`, finds the pool of the demo by its Cluster, as `machineOf` finds a Machine. The page,
  its entry of the sidebar and its panel leave `PENDING_VIEWS`. The places of the walk on the cluster of the
  definitions, ten with 137 entries, keep their 15 minutes, since the limit of the step of the tests is the window of
  the fixtures and cannot grow. They share them by the seconds that the entries of each took in the slowest of four full
  runs in CI of 2026-12-26, and no longer by their number beside a minute, and a place has no limit of its own any more:
  it ends at a second of the walk, after the shares of the places before it, and so has also what they left (`placeEnds`
  of the catalog). The first run with the 137 entries, while each place had a limit of its own, did not open the last
  entry of two places and used 489 seconds of the 900: what a place takes changes from run to run more than its own share
  can hold, 64 seconds and 115 for the details of a Cluster in two runs of that day. None can take the share of a place
  after it, as F7 asks. The end of each is at least one and a half times what the entries up to it take at the slowest
  rate, and the last 30 seconds are those of the last entry. Those of the demo, eleven with 50 entries, keep their 17
  minutes and share them by their number of entries, 19 seconds for each, in the same way: the first run with these
  entries took 290 seconds for them, 168 for the details of the nodes, and the most that these took is 209, above, and 40
  for the link of the section Events that the walk follows for each of its 25 entries since SPEC-0017. A unit case for
  each of the two walks holds its ends to one and a half times those seconds.
- Amended by SPEC-0012, "The pass of SPEC-0007", with its fifth pull request, and decided while implementing it where
  that section is silent, under the delegation for M2: the catalog gains the page of the ClusterClasses and the details
  of a ClusterClass as places, their entries on the two clusters (`CLUSTER_CLASSES_ENTRIES`), and the page of the
  Clusters under the chip of a class. The page, its entry of the sidebar and its panel leave `PENDING_VIEWS`. For P4 and
  P6, the walk on the cluster of the definitions leaves the step of the tests of the integration workflow, in its full
  scope, for a step of its own after an apply of the fixtures of its own, which this spec foresaw should a measure ask
  for it: with the entries of the ClusterClasses beside those of the MachinePools, twelve places with 156 entries, one
  and a half times what the entries take at the slowest rate is more than the 900 seconds that the places shared, and
  the step of the tests cannot grow. The step of the walk has 1500 seconds, the window of the fixtures, and the places
  share 1100 of them as the entry above says: the window counts from the start of the apply, 319 seconds at most in CI,
  and the walk opens its first entry about 15 after its own start. Those of the demo, thirteen with 53 entries, keep
  their 17 minutes, and the step of the sessions of the real tier its 40. The slowest of the first three full runs with
  the 156 entries took 597 seconds for the places, and gives the seconds of an entry of ten of them, the page of the
  ClusterClasses 6.9 and their details 1.3 (SPEC-0012, "Notes and deviations").
- Amended by SPEC-0017, in its second pull request, as its "Changes to the approved specs" says, for P9 to P11:
  - the tree has eight columns, and `TREE_COLUMNS` of the catalog names Events between Status and Age, so the rules of
    the cells read it as they read the others: never empty, on one line, whole in its tooltip when it is cut;
  - decided while implementing on 2026-12-26, under the delegation for M2, and not by the maintainer: the walk reads a
    tree once no cell of that column shows its spinner, `capi-tree-events-loading`, as it waits for that of the section,
    since the events are listed after the first rows are drawn (SPEC-0017, P8) and a cell with a spinner holds no text.
    It looks for that spinner in the whole frame and not under the root of the entry alone, so that the details of a
    node are never photographed over a tree that still reads its events;
  - no check compares the text of the column between two reads: on the clusters where the controllers of the project
    run, an event arrives, ages and goes while the walk reads.
- Amended by SPEC-0017, in its third pull request, decided while implementing on 2026-12-26, under the delegation for
  M2, and not by the maintainer:
  - no entry of the catalog changes. The walk has the section, the line of the newest Warning and the column since the
    first two pull requests. On the cluster of the definitions nothing writes an event in the namespaces of the
    fixtures, so the walk photographs there the words of an empty section and None; the section and the column with
    Warnings that are known beforehand are in the screenshots of the session of the events,
    `integration/__tests__/events.tests.ts`, which the command of the pass does not run (SPEC-0017, "Notes and
    deviations");
  - the pass gains two screenshots, of its restricted session: the section Events of a worker whose events are refused,
    and with their watch alone refused, `restricted-events-refused.png` and `restricted-events-not-followed.png`, each
    with its notice in view (the table of P12);
  - for P12, the read of what a screenshot keeps in view cuts an element by the ancestors that clip it alone, as CSS has
    them: the host draws the drawer of the details inside the page and out of its flow, `position: absolute`, from the
    top of the frame to its bottom, over the dock, and the `main` that holds it, which ends above the dock, does not
    clip it. A run of the session of the events and of the restricted session in Freelens refused as "not inside the
    window" the section Events and its notice, which the end of a drawer showed whole.
- Amended by SPEC-0013, in its third pull request, as its "Changes to the approved specs" says, for P10: the words of
  `data-capi-opens` that the walk judges gain `machine-health-check`, `machine-health-checks` and `health-check`, whose
  rows are in SPEC-0009, "Notes and deviations". The case of every other word whose page is that of the Machines also
  asks that its parameter `health-check` be empty. The panel in the details of the host for a MachineHealthCheck is in
  `PENDING_VIEWS`, beside its page, until the fifth pull request of SPEC-0013 gives both their entries.
- Amended by SPEC-0016, P14, with its third pull request, as its "Changes to the approved specs" says, for P10:
  `data-capi-opens` has two words more, which the walk judges.
  - `provider:<label>`, on the link beside the cause Controller not available, "Open the provider": the page
    `providers`, its parameter `details` at the label, the label alone for the title, and no other parameter;
  - `page:<id>`, on a kind of the section Kinds of the details of a provider: the page of that id, with no parameter and
    no details over it. `page` alone stays the page of the Clusters;
  - the link of the first is the one of the details of a node that opens a page of a thing that is no node of the tree
    (SPEC-0009, P10).
- Amended by SPEC-0015, in its third pull request, as its "Changes to the approved specs" says, for P10: the grammar of
  `data-capi-opens` has two words more, which the walk judges from this pull request on:
  - `ip-addresses`, with the `<namespace>/<name>` of a Cluster, on the door "IPAddressClaims" of its details: the page
    `ip-addresses`, its parameter `cluster` at the value, no details over its list;
  - `ip-address`, with the value of the parameter `details` of that page, on a reference to a claim,
    `<namespace>/<name>`, or to an address, `address/<namespace>/<name>`: the page `ip-addresses`, `details` at the
    value, no `cluster`, the title "IPAddressClaim: <name>" for two parts and "IPAddress: <name>" for three.
- The two panels of SPEC-0015 in the details of the host are listed as pending with its page (`PENDING_VIEWS`), until
  the pull request of its sessions.
- Amended by SPEC-0013, in its fourth pull request, as its "Changes to the approved specs" says, for P10: the words of
  `data-capi-opens` that the walk judges gain `machine-drain-rule`, `machine-drain-rules` and `drain-rule`, whose rows
  are in SPEC-0009, "Notes and deviations". The case of every other word whose page is that of the Machines also asks
  that its parameter `drain-rule` be empty. The page of the drain rules, its entry of the sidebar and its panel in the
  details of the host are in `PENDING_VIEWS` until the fifth pull request of SPEC-0013 gives their entries.
- Amended by SPEC-0016, with its fourth pull request, as its "Changes to the approved specs" says, and decided while
  implementing it where that spec is silent, under the delegation for M2, and not by the maintainer: the catalog gains
  the page of the providers and the details of a provider as places, `providers` and `provider-details`, with their
  entries on the two clusters (`PROVIDERS_ENTRIES`, `PROVIDERS_DEMO_ENTRIES`). The page and its entry of the sidebar
  leave `PENDING_VIEWS`.
  - The page is opened once with the namespaces of every state and is not among the places opened on every state, since
    its rows are providers, whatever the filter selects.
  - The walk reads its rows and its count by test ids of the page, since it draws the plain table of the host and not a
    list of objects.
  - The walk runs with no object of the Cluster API Operator, whose states are in the screenshots of the session of the
    providers, `integration/__tests__/providers.tests.ts`, which the command of the pass does not run.
  - The seconds of an entry of the two places were estimates, until the full run of the evening of 2026-12-27 measured
    them.
- Amended by SPEC-0015, in its fourth pull request, as its "Changes to the approved specs" says, for P10:
  `data-capi-opens` has one word more, `runtime-extension:<name>`, on the handler of the upgrade plan of a ClusterClass
  that names an ExtensionConfig: the page `runtime-extensions`, its parameter `details` at the name, no other parameter,
  the title "ExtensionConfig: <name>". The link shows with no read of its target, so the walk takes one state of what
  this word opened as no problem: "ExtensionConfig <name> not found", of the name of the word. The class `topology-full`
  of the fixtures names an extension that is not there, and any other state, or a second one, still fails.
- The page of SPEC-0015 for the runtime extensions, its entry of the sidebar and its panel in the details of the host
  are listed as pending too (`PENDING_VIEWS`), until the pull request of its sessions, the fifth.
- Amended by SPEC-0011, "The pass of SPEC-0007", with its ninth pull request, and decided while implementing it where
  that section is silent, under the delegation for M2: the catalog gains the page of the control planes and the details
  that open over it, of a control plane and of a KubeadmControlPlaneTemplate, as places, their entries on the two
  clusters (`CONTROL_PLANES_ENTRIES`), and the page of the Machines under the chip of a control plane. The page, its
  entry of the sidebar and its panel leave `PENDING_VIEWS`. For P4 and P6, the places of the walk on the cluster of the
  definitions, sixteen with those of SPEC-0016, share 1160 seconds of its step, no longer 1100: with the 319 of the
  slowest apply and the 15 before the first entry they end inside the window of 1500. Those of the demo, seventeen,
  share 1080, no longer the 1020 of the 17 minutes above. The seconds of an entry of the two new places were estimates
  until the full run of the evening of 2026-12-27 measured them, and those of the page of the Clusters, of the page of
  the Machines and of the panel are counted again from the same runs (SPEC-0011, "Notes and deviations").
- Amended by SPEC-0009, as its "Changes to the approved specs" says, with its seventh pull request, and decided while
  implementing it where that section is silent, under the delegation for M2: the catalog gains as places the page of the
  MachineDeployments, that of the MachineSets and the details of each, on the two clusters, with a panel in the details
  of the host and a node of the tree for each kind, and the page of the Machines under the chip of a MachineDeployment. A
  step, `replicasOf`, finds the object of a Cluster of the demo, whose name is new in every demo. The two pages, their
  entries of the sidebar and their panels leave `PENDING_VIEWS`. The places of the walk on the cluster of the
  definitions, twenty with 218 entries, keep the 1160 seconds that those of SPEC-0011 and of SPEC-0016 brought them to:
  the window of the fixtures leaves them 1166, after the 319 of the slowest apply and the 15 before the first entry, and
  the step of the walk keeps its 1500. So the end of each is at least 1.3 times what the entries up to it take at the
  slowest rate, which its unit case holds, and no longer one and a half times, which asks 1307 with the entries of this
  spec (SPEC-0009, "Notes and deviations"). Those of the demo, twenty-one with 65 entries, share 1280 seconds, no longer
  1080, by the rule of one and a half times. The step of the walk took 413 seconds in the full run of 2026-12-27, with
  162 entries, and 612 in that of the same evening, with the 56 that came with the three specs after it and the 11 of
  SPEC-0014.
- Amended by SPEC-0014, in its third pull request, as its "Changes to the approved specs" says, for P10: the grammar of
  `data-capi-opens` has one word more, which the walk judges from this pull request on: `cluster-resource-sets`, with
  the `<namespace>/<name>` of a Cluster, on the door of the section Add-ons of its details: the page
  `cluster-resource-sets`, its parameter `cluster` at the value, no details over its list. The page of the
  ClusterResourceSets and its entry of the sidebar have their entries in the catalog, and leave `PENDING_VIEWS`. With
  them, and with its details, its panel and its node of the tree, the places of the walk on the cluster of the
  definitions are twenty-two, with 229 entries, and share 1165 seconds, one less than the window of the fixtures leaves
  them. So the end of each is at least 1.25 times what the entries up to it take at the slowest rate, and no longer 1.3.
  Those of the demo, twenty-three with 68 entries, share 1360 seconds, no longer 1280, by the rule of one and a half
  times (SPEC-0014, "Notes and deviations").
- Amended by SPEC-0014, in its fourth pull request, for the catalog, P2 and F7: the walk on the cluster of the
  definitions gains four entries of the place `node-details`, the nodes of the three KubeadmConfigs of the Machines of
  `bootstrap-content` and of its KubeadmConfigTemplate in the tree, 233 entries in all, in the same twenty-two places
  and the same 1165 seconds. The end of a place is rounded to the nearest second, no longer down, so that each is still
  at least 1.25 times what the entries up to it take. The entry of a KubeadmConfig, on both clusters, waits for the
  sections Bootstrap data and Kubeadm configuration too, and that of a template for the second. The sessions of a walk
  on that cluster have 40 minutes, no longer 25: they took 1283 seconds in the full run of the evening of 2026-12-27,
  and one and a half times that is 1925. So the step of such a walk has 45 minutes in the workflow of the pass, no
  longer 30, that of the first form 140, no longer 110, above the 137 that its limits add up to, and their jobs 115 and
  180 (SPEC-0014, "Notes and deviations").
- Amended by SPEC-0013, in its fifth pull request, and decided while implementing it, under the delegation for M2 and
  not by the maintainer: the page of the health checks, that of the drain rules and the details of each have their
  entries in the catalog on the two clusters, with the entry of the sidebar of each, the panel of each kind, the node of
  a check in the tree, the page of the Machines under the chip of each kind and the details of a Machine that both reach,
  and leave `PENDING_VIEWS`. A step, `healthCheckOf`, finds the check of the workers of a Cluster of the demo, whose name
  is new in every demo. The walk follows the references of that check alone: those of the checks of the fixtures are read
  by the session of their pages. The entries of the drain rules carry neither the rule of the colors nor that of the
  contrast, since the kind has no status and its views draw no mark there.
- The walk on the cluster of the definitions has two laps since then, with an apply of the fixtures between them (P6).
  The places of the first share 900 seconds and those of the second 950, so that each lap ends inside the window of its
  apply after the 319 seconds of the slowest and the 15 before its first entry, and the end of each place is again at
  least one and a half times what the entries of its lap up to it take at the seconds of an entry. A place belongs whole
  to the lap where it comes first, so the panels in the details of the host and the nodes of the tree of every kind are in
  the first. The apply runs in a process of its own (`e2e/scripts/pre-review-apply.mts`), which the walk on the demo
  cluster does not import, with the limit that the command gives its own; the session closes that of the scripts before it
  and opens it again after, since they take the lock of their state folder. The sessions of a walk on that cluster have
  50 minutes, no longer 40 (P2): 1755 seconds expected with the measures of the full run of the evening of 2026-12-27
  and estimates for what is new, one and a half times that, and room for SPEC-0015. The places of the walk on the demo
  cluster share 1500 seconds, no longer 1360. The first walk stopped between its laps, where the cluster did not open
  again: the session leaves its address first since then. The seconds of the two laps and of the new entries come from
  the first full run that has them (SPEC-0013, "Notes and deviations").
- Amended by SPEC-0015, in its fifth pull request, as its "Changes to the approved specs" says, and decided while
  implementing it where that spec is silent, under the delegation for M2: the catalog gains as places the page of the IP
  addresses, the details of a claim or of an address, the page of the runtime extensions and the details of an
  ExtensionConfig, `ip-addresses`, `ip-address-details`, `runtime-extensions` and `extension-config-details`, with their
  entries on the two clusters (`IP_ADDRESSES_ENTRIES`, `RUNTIME_EXTENSIONS_ENTRIES`). The two pages, their entries of the
  sidebar and their three panels in the details of the host leave `PENDING_VIEWS`, which holds none of SPEC-0015 any
  more.
  - The panels are opened from the lists of the host of the three kinds. That of the ExtensionConfigs is the first of a
    kind with no namespace: its `details` is a name alone.
  - The page of the runtime extensions is not among the places opened on every state, since the filter does not narrow
    it: its entry opens it once, with the seven objects of the fixtures. Its Empty state, and that of the page of the IP
    addresses with no claim, are read on the demo cluster, which runs an IPAM provider since the sixth pull request of
    SPEC-0015 (P16), and has neither object.
  - The references of the words `ip-address` and `runtime-extension` are followed from details over a page with no filter
    by Cluster (SPEC-0015, "Notes and deviations").
  - The places of the walk on the demo cluster, twenty-eight with 77 entries, share 1600 seconds, no longer 1500, by the
    rule of one and a half times, each new place counted there with the most that a place took, 31 seconds. Those on the
    cluster of the definitions, thirty with 280 entries, keep the 900 and the 950 seconds of the two laps: the panels of
    this spec are in the first lap and its four places in the second, which end one and a half times after what their
    entries take, and the 50 minutes of the sessions hold them.
  - The seconds of an entry of the ten places that came with SPEC-0009, SPEC-0011, SPEC-0014 and SPEC-0016 are no longer
    estimates: they come from the full run of the evening of 2026-12-27. Those of the four new places are, until a full
    run measures them.
- Decided while implementing the small corrections at the end of M2, under the delegation for M2 and not by the
  maintainer: an entry with the rule of the empty cells is read once no cell of the rows in view holds the spinner of
  what the page joins (`entryDrawn`). A list draws its rows before that is read, a cell with the spinner alone has no
  text for that rule, and the rules of the marks would miss the mark that comes in its place. The rows alone are looked
  at, and not the counts above the list of the overview. The empty state and the rows of a list were awaited already.
- Decided the same way, for P11: the boxes of the tables in the details of a Cluster are stops of Tab that the extension
  gives (SPEC-0004, "Notes and deviations"), so `keyboardControlsOf` names them for the three places that show those
  details, the page, the panel of the host and the node of the tree. Without it the path would measure them as controls
  of the host.
- Revised on 2026-12-28, for P2, with the measures of the three full runs of that day, under the delegation for M2 and
  not by the maintainer: the sessions of a walk on the cluster of the definitions have 70 minutes, no longer 50. The
  walk with its two laps, the restricted session and that of the two extensions took 2767 seconds on the slowest
  machine, where the estimates gave 1876. In the workflow the step of such a walk has 75 minutes, no longer 55, and its
  job 145, no longer 125; the step of the first form has 200, no longer 160, and its job 240, no longer 200.
- Found on 2026-12-28, for F16 and P10, while implementing under the delegation for M2 and not by the maintainer: by the
  widths computed for the tree of a Cluster, its list no longer scrolls sideways at 1024 px. The smallest widths of its
  columns add up to 654.5 px, for the 717 px of a row there, since the column Events is not drawn in a narrow table
  (SPEC-0017, "Notes and deviations"). Three trees looked at in Freelens 2.2.0 on the same day, a healthy Cluster, one
  that remediates and one that rolls out, scroll sideways at no width from 1280 to 1024 px. The walk still takes an
  overflow of that list at 1024 px as a measure and no problem, until it has measured the trees of every state: once a
  walk gives no such measure, `overflowProblems` takes the rule of 1280 px there too.
- Amended by SPEC-0018, in its second pull request, for P2 and P17: the catalog has one entry of a new place, the
  confirmation of an action, on the cluster of the definitions. It opens the details of the MachineDeployment of
  `without-topology`, presses Scale and looks at the dialog at rest. It types nothing, never presses the confirming
  button, closes the dialog with Escape and checks that the dialog is gone and the drawer still open.
- Amended by the same, for P11: the button Scale, on or off, is a stop of Tab that the extension gives, so
  `keyboardControlsOf` names it for each place that shows the details of a kind that has it.
- Amended by the same, for P9, "No write": opening that dialog asks the API server what the user may do, a POST to
  `/apis/authorization.k8s.io/v1/selfsubjectaccessreviews` that stores nothing. The walk leaves out that method on that
  path alone, and counts it: one at most for each time that the entry opens the dialog. The check of the other sessions
  has no such exception.
- Amended by SPEC-0019, in its first pull request, for P11: the button Resume, at the line that says how a Cluster is
  paused, is a stop of Tab that the extension gives, so `keyboardControlsOf` names it in the details of a Cluster, in the
  panel in the details of the host and in the details of a node. It opens a confirmation, which the walk does not press,
  and carries no `data-capi-opens`.
- Amended by SPEC-0026, in the pull request of its action, for P2 and P17: the catalog has one more entry of the place of
  the confirmations, on the cluster of the definitions. It opens the details of the Cluster of `without-topology` from
  the page of the Clusters, presses "Delete this Cluster" and looks at the dialog at rest, with "What goes" and "What
  stays". It types nothing, never presses the confirming button, and closes the dialog with Escape. No request leaves for
  it but the access review, counted as above, and one GET of `/api/v1/nodes`, which writes nothing.
- Amended by the same, for P10: a field to fill in, as that of the name in the dialog, has no text. The value of its row
  is its name for a screen reader, and a field without one is an empty row.
- Amended by the same, for P11: that icon, on or off, is a stop of Tab that the extension gives, so `keyboardControlsOf`
  names it for the details of a Cluster and for the root of its tree. The icons Pause and Resume beside it are drawn as
  it is since then, and are named there too.
- Amended by SPEC-0021, in its first pull request, for P11: the icon Delete in the toolbar of the details of a Machine,
  on or off, is a stop of Tab that the extension gives, so `keyboardControlsOf` names it for the details of a Machine
  from its page and for those of its node in the tree. For P2, the catalog has no entry more: the places of those
  details show the icon already, and the entry of the confirmation is that of SPEC-0018. The walk never presses Delete.
- Amended by SPEC-0021, in its second pull request, for the marks, for P2: the catalog has one more entry of the details
  of a Machine, on `health-check-states`, for a Machine that its health checks leave out. It presses "More actions" and
  looks at the open menu, with an item that is off and its reason and one that takes a mark off, and at the row Marks. It
  chooses no item, so no confirmation opens and no request leaves for it. Escape closes the menu, and the walk checks
  that the details are still open. For P11, the button of the menu is a stop of Tab that the extension gives, so
  `keyboardControlsOf` names it for the details of a Machine from its page and for those of its node in the tree. The
  open menu is one entry of the walk and no stop: the arrows move in it.
- Amended by SPEC-0022, for P2: the entries of the details of a Cluster, on the page, in the details of Freelens and at
  the root of the tree, look at the section Access too. The walk presses no button of it: "Open" would leave the
  management cluster, and the confirmation at rest is the one of Scale, which the catalog has. The keyboard path of these
  three places judges the buttons of the section, each a stop of Tab also while it is off.
- Amended by SPEC-0025, for P2 and P17: the confirmation of an upgrade is one more entry of the place of the actions, on
  the cluster of the definitions. It opens the details of the Cluster of `healthy` over its list, presses Upgrade and
  looks at the dialog at rest, with the field empty. It types nothing, never presses the confirming button, and closes
  the dialog with Escape.
- Amended by the same, for P11: the button Upgrade, on or off, is a stop of Tab that the extension gives, so
  `keyboardControlsOf` names it for the three places that show the details of a Cluster.
- Amended by the same, for P9, "No write": this dialog too asks the API server what the user may do as it opens, with the
  one POST that the walk leaves out and counts. With no version typed it makes no dry run and asks nothing of the
  control plane.
- Amended by SPEC-0024 on 2026-12-28, as its "Changes to the approved specs" says,
  for the catalog and for the rule that a walk sends no write: the round button of
  the page of the Clusters has an entry, the form that creates a Cluster at rest.
  The walk opens it, types nothing, never presses the button that confirms, and
  closes it with Escape, which closes at once a form where nothing was typed. The
  one request that is no GET is the question about the permission, a POST of a
  `selfsubjectaccessreviews`, once for each opening while the page shows one
  namespace; with more than one the form has no namespace and asks nothing. No dry
  run leaves, since the name is missing. That question is the exception that
  SPEC-0018, "Safety", makes, by its path.
- Amended by SPEC-0019, in its second pull request, for P11: the button Pause rollouts or Resume rollouts, one at a time,
  on or off, is a stop of Tab that the extension gives, so `keyboardControlsOf` names both for each place that shows the
  details of a MachineDeployment. For P2, the catalog has no entry more: the places of those details show the button
  already, and the entry of the confirmation is that of SPEC-0018. The walk never presses it.
- Amended by the decision of the maintainer of 2026-12-30 (SPEC-0002, "Notes and
  deviations"), for P4 and P13: the workflow of the pass, `pre-review.yaml`, is
  gone, since the long suites do not run on the hosted runners. The pass in full
  runs on a workstation, with the first form of its command.
- Decided while implementing on 2026-12-30, and not by the maintainer, to apply
  it:
  - the command keeps its three forms. The second and the third are for walks
    made apart, against an application that is open already or on another
    machine, and no workflow runs them: `test/workflows.test.ts` refuses one
    that does;
  - what the review of a milestone reads (P17) is the report of a full pass on a
    workstation, from a clean checkout of the commit under review, which its
    head names. So the last sentence of "In CI" of P13 and its 30 days hold no
    more: the folder of the run stays on that machine until the outcome of the
    review is recorded, and the report and the screenshots are brought to the
    maintainer on a private page, as decided on 2026-12-01;
  - the walk as a suite is a step of the long suite, on the cluster of the
    definitions and among the sessions of the real project (TESTING.md, "The
    long suite"): what the entries above say of the full scope, of the night and
    of a run started by hand holds of that suite since then. A pull request that
    changes a view, the catalog, the readers or the checks has the step `walk`
    run on its branch before the merge.
- Amended by SPEC-0027, P10, for P2 and P14: the second form takes `--packaged`,
  for a walk of the official Freelens with the package of the extension. The
  application is then one that somebody started from that package, so its profile
  is the folder `Freelens` and not `FreelensDev`, and the command reads its version
  from the application, since no checkout says it. The sessions install the package
  that the argument names in the place of the checkout, keep the one that is there
  when its version is that of the checkout, and refuse one of any other version,
  whose code they were not written for. The head of the report names the two, and
  "Measured" the version and the provenance that the card of the extension gives.
- Amended by SPEC-0027, for P14 and for the milestone of the run, above:
  "Decisions under the delegation" lists the specs that no review has confirmed
  yet, those approved under the delegation whose status is not Verified, in the
  place of those of one milestone. The command named `M1` for good, and the pass
  before `1.0.0` comes before the reviews of two milestones.

The reviews of the milestones are recorded here, each with its date, its
role, its commit, the verdict of the pass and that of the review (P17).

Amended by SPEC-0018, with the scaling of the workers of a topology and of the
control planes, for P11: the button Scale, on or off, is a stop of Tab in the
details of a Cluster too, one for each part of its topology, and in those of a
control plane, so `keyboardControlsOf` names it for the places that show them. For
P2 the catalog has no entry more: the entries of those details show the button
already, and the confirmation is that of the MachineDeployment of
`without-topology`, found in its own drawer, where it is the one button Scale.

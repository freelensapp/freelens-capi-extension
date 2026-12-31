# SPEC-0027: The release

- **Status:** Approved
- **Milestone:** `M4` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.15.1`, commit
  `b56eefae9e83115018d55dcd0e449a9322545f92`
- **Freelens:** 2.2.0, tag `v2.2.0`, commit `29ebe74`
- **Dependencies:** every spec of M1 to M3; this one builds on
  [SPEC-0002](SPEC-0002-test-environment.md) (the demo),
  [SPEC-0007](SPEC-0007-pre-review.md) (the pass) and SPEC-0018 (the writes)
- **Approval:** Approved on 2026-12-30 under the maintainer's delegation of
  2026-12-28, after an independent review applied in full

This spec is no approval to publish: each version goes out with a merge of the
maintainer ("The order, and who acts").

## Goal

Who runs Cluster API finds the extension in the marketplace of Freelens, reads
what it shows and what it writes, installs it with one click, and gets the
package that was tried. The next release repeats this one from its checklist.

## Upstream reference

Cluster API is followed, not copied. For the release, read on 2026-12-28, and
this repository again on 2026-12-30, at `9729de1`: the template,
`freelens-example-extension`, at `63174af`; the kit at `v0.1.10`;
`freelens-marketplace` at `0cf7e99`; SPEC-0018 of `freelens-velero-extension` at
`9f31f68`.

## Scope

Included: the prereleases; the README, its pictures and its video; the
walkthrough of the demo, `docs/development/TRY-IT.md`; the readiness checklist;
`1.0.0`, its entry in the marketplace, and what comes after.

Excluded: a change to what the extension shows or writes, which goes through its
spec; a release flow of our own; the words of the announcement.

## The repository, npm and the host, as read

Workflows are in `.github/workflows/`. "Inference" marks what no line says.

- **F1. `1.0.0-0` cannot go out.** `tag.yaml:63-78` makes no tag for a version
  that ends in `-0`, which is for development. `1.0.0-1` can.
- **F2. The flow.** `npm-version.yaml`, started by hand, opens the pull request
  of a version; its merge makes `tag.yaml` tag `main` as it is at that moment
  (`:56,82-97`), which may have moved on. The tag starts `release.yaml`, which
  runs no test: it packs, publishes under `next` for a version with a hyphen and
  `latest` for any other (`:87-90`), and makes SBOMs, checksums, an attestation
  and a GitHub release of six files with no text (`:147-209`).
- **F3. Not run here yet.** The package is 404 on npm, the environment
  `publishing` has no secret, and no version has gone through the flow. With no
  `NPM_TOKEN` the job takes trusted publishing (`:91-99`), which a package that
  does not exist cannot have: today the first release would fail after its tag.
- **F4. The three workflows** of a version, a tag and a release are the
  template's since 2026-12-30, but for the version of mise, which Renovate moves
  in each repository. A version that a token publishes has its provenance too;
  `npm-version.yaml` starts by hand alone. The template has released with pnpm
  from mise, not yet with the other two changes.
- **F5. npm.** Trusted publishing is configured in the settings of a package,
  has to allow `npm publish` by name, and expires if nothing goes out through it
  in two days (docs.npmjs.com/trusted-publishers). A token that bypasses 2FA
  stops publishing on 2027-02-28, the date npm "is targeting" (GitHub Changelog,
  2026-12-14). A number is never free again (docs.npmjs.com/policies/unpublish).
- **F6. Other first releases.** `v1.0.0` of `freelens-kubeswift-extension` ended
  green at its second attempt, once the package had its trusted publisher. That
  of the Velero extension, published with a token, has no attestation, and npm
  showed it 99 seconds after a placeholder, `0.0.0-stage`.
- **F7. Freelens** installs no prerelease by name alone, "No versions found"
  (`attempt-install-by-info.injectable.tsx:161-171`); `<name>@next` works.
- **F8. The README** has 125,935 bytes with every action of M3, 92,911 of them
  its section on the permissions, the table "Write" (9,964) among them; the
  registry documents that it keeps "the first 64K" (npm/registry,
  `docs/responses/package-metadata.md:252`). It has no Getting started, Features,
  Limits or picture, no role that reads everything, and says that there is no
  release.
- **F9. The demo** has the workload clusters `freelens-capi-md` and
  `freelens-capi-mp`, names of a test. `v1.15.1` also publishes a ClusterClass
  whose clusters are simulated in memory (`clusterclass-in-memory.yaml`;
  `docs/book/src/developer/core/tuning.md:19`). Nothing here uses it.
- **F10. The pass** of SPEC-0007 can drive an application that it did not start,
  if its profile is `FreelensDev` (`e2e/scripts/pre-review-command.mts:476`).
  The official package has `Freelens` (`common/vars/app-name.injectable.ts:18`).
- **F11. The package** at `9729de1`: eight files, 1,955,761 bytes, `renderer.js`
  2,083,112. The source maps ship, with our sources and no path of a computer.
  The modules of others in them are `@freelensapp/extensions` and `js-yaml`,
  both MIT; the second is the one of `dependencies`, and is bundled.
- **F12. The marketplace** has no entry for this extension. Its checks download
  the package, which comes first; then Renovate moves the version.
- **F13. The long suites** run on a workstation and no longer on GitHub, where no
  job that tests may take more than twenty minutes ("Continuous integration" of
  [TESTING.md](../development/TESTING.md)): with the setup, `definitions` takes
  there more than an hour and a half and `real-project` more than an hour. So no
  workflow says that they pass on a commit: whoever runs them does.

## User scenarios

1. A user installs "Cluster API" from the marketplace and sees their fleet.
2. A user reads the README: its first screen says what the extension shows, that
   it writes when they confirm, and what it needs.
3. A contributor follows the tour of the demo, and in ten minutes finds why a
   Cluster is Unhealthy and scales a MachineDeployment.
4. A published version is wrong: npm warns of it, and the next replaces it.

## Requirements

- **P1.** The three workflows are the template's, but for the version of mise,
  before the first publication. No version, tag or package is made by hand.
- **P2.** The first published version is `1.0.0-1`. A prerelease is not
  announced, has no entry in the marketplace, and says what it is for.
- **P3.** `1.0.0` goes out through the trusted publisher, with its provenance.
  The npm token used before is deleted from the repository and revoked.
- **P4.** `1.0.0` is the last prerelease tried, but for version and documents.
- **P5.** No version is unpublished, no number used again, no tag moved.
- **P6.** The README has the sections of the kit, is true, and is under 64 KiB.
- **P7.** The pictures show the official Freelens, with the extension installed
  from npm, on a demo with realistic names. One command takes them again.
- **P8.** No picture, and no frame of the video, shows the name of a computer or
  of its user, a path of its disk, an address from outside the demo, or a
  credential.
- **P9.** TRY-IT installs from npm, opens with a tour of ten minutes, which the
  video shows in less than one, and has a step for every view and every action.
- **P10.** The pass of SPEC-0007 is green on the official Freelens and package.
- **P11.** Every line of the checklist that stands before a version holds on the
  commit that is released, and the pull request of the version says so, line by
  line.
- **P12.** `1.0.0` is proven on what npm, GitHub and Freelens serve, and the
  marketplace offers it, marked as built from this repository.

## Design

### The order, and who acts

What is in bold only the maintainer can do; "Ready" is what stands before it.

1. Pull requests 1 to 3, with every action of M3 merged.
2. **The token**: granular, with write on the scope, "Bypass 2FA" and a life of
   a few days, as the secret `NPM_TOKEN` of `publishing`. Without "Bypass 2FA"
   npm asks for a code that no workflow has. Ready: `1.0.0-1` about to go out.
3. `gh workflow run npm-version.yaml -f bump=prerelease` opens `1.0.0-1`. **The
   merge of a version** publishes it. Ready, for each prerelease: C2 to C12.
4. **The trusted publisher**, by an owner of the npm scope: `freelensapp`,
   `freelens-capi-extension`, `release.yaml`, `publishing`, `npm publish`
   allowed. Then the secret is deleted and the token revoked. Ready: `1.0.0-1`
   proven, and step 5 possible within two days.
5. The same command opens `1.0.0-2`: it goes out through the trusted publisher,
   whose configuration then no longer expires.
6. Pull requests 4 and 5, then `1.0.0-3`, which has all that `1.0.0` will have
   but the pictures. **The review of M2 and of M3** in the application, on this
   version or on one before it, closes their specs (C1).
7. The pass on the official package, on `1.0.0-3`. What it finds is fixed in a
   new prerelease, on which the pass runs again.
8. Pull request 6, on the last prerelease. **The README, the pictures and the
   video** are approved together. Ready: all of them on one page, after the checks
   of P8.
9. `-f bump=manual -f version=1.0.0` opens `1.0.0`. **Its merge.** Ready: the
   whole checklist, run on its branch and written in it.
10. The proof, then **the words of the entry** in the marketplace. Ready: `1.0.0`
    proven, `pnpm build` and `pnpm verify` green there.
11. **The announcement.** Ready: a clean official Freelens installs `1.0.0` from
    its marketplace.

### What the prereleases prove, and the way back

On `1.0.0-1`, and again on each one after it:

- the tag has the tree that the checks of its pull request saw:
  `git rev-parse <head>^{tree} v<version>^{tree}` prints one value twice;
- GitHub has it as a prerelease with six files, npm under `next` within ten
  minutes; `npm pack @freelensapp/capi-extension@<version>` brings the file of
  GitHub (`cmp`), with its `.sha256`, attested (`gh attestation verify`), and
  `npm audit signatures` finds its provenance;
- `gh release edit v<version> --notes-file <file>` gives the release its text,
  which no workflow writes: what this prerelease is for (P2);
- in an official Freelens with a new profile, on Windows too, since SPEC-0022
  writes files, `@freelensapp/capi-extension@next` installs enabled, the pages
  open on the demo, one scaling goes through, and a restart keeps it;
- of `1.0.0-1` alone, `npm view @freelensapp/capi-extension dist-tags` says what
  `latest` names before `1.0.0`;
- of `1.0.0-2` alone, over `1.0.0-1` it keeps the workload clusters that the user
  had added.

A prerelease is not undone, the next number replaces it:

- A run that fails outside the code (token, configuration, registry) is started
  again on its tag, `gh run rerun <id> --failed`: `pnpm -r publish` skips a
  version that npm has (pnpm.io/cli/publish), and the rest follows.
- A tag that was not made: `/tag`, commented on the closed pull request.
- A fault in the code or in a workflow takes the next number. The bad version,
  its tag and its GitHub release stay; if it does harm, an owner deprecates it
  (`npm deprecate`, with the reason) and its item leaves the marketplace.
- After `1.0.0`, `next` stays on the last prerelease, as on other extensions.

### The demo, the pictures and the video

`pnpm demo:fleet` adds to the demo five Clusters in namespaces of their own,
named as a team would name them (`payments-prod`): one Healthy that can be
upgraded, one in a rollout, one Unhealthy with a Machine that says why, one
paused, one being created. One runs on Docker, since a Node to open needs a real
cluster (Inference), the others in memory (F9). Run again, it brings them back to
the start. The two of `pnpm demo:up` stay beside them, for the pass and for the
long walks of TRY-IT, which name them; the pictures, the video and the tour have
the namespaces of the fleet in the filter. A probe comes first: what the five can
show, and at what cost.

`pnpm screenshots` drives the official Freelens through these states and writes
`docs/screenshots/`, outside the package: PNG of the window alone, 1440x900 at
scale 2, as on other extensions, in the default dark theme, as the kit asks. At
a later release both run again and what changed is replaced, the video too.

| File                     | View and state                       | Section  |
| ------------------------ | ------------------------------------ | -------- |
| `overview-dark.png`      | The fleet, one Cluster in trouble    | Overview |
| `cluster-tree-dark.png`  | That Cluster, down to the Machine    | Overview |
| `upgrade-dark.png`       | The plan of an upgrade, to confirm   | Overview |
| `clusters-dark.png`      | The list, with the five states       | Features |
| `control-plane-dark.png` | A control plane and its members      | Features |
| `rollout-dark.png`       | A MachineDeployment in its rollout   | Features |
| `scale-dark.png`         | A scaling: what is sent, to confirm  | Features |
| `create-dark.png`        | A new Cluster, from its ClusterClass | Features |

Before each picture the command reads the text of the window and stops at the
name of the computer or of the user, the home folder, an address from outside
the demo, a PEM block or a token. It stays off what prints paths and addresses:
the settings of a cluster, the catalog, the section Access of SPEC-0022.
Somebody also looks at each picture before its commit.

The video has six scenes with a caption, between a title card and a card with
the package and the repository: the overview; the Cluster in trouble, down to
its Machine; a scaling, confirmed; an upgrade, from its plan; a Cluster created
from its class; from a Machine to its Node (SPEC-0023). A caption says where a
wait was cut. MP4, H.264, 30 frames a second, attached to pull request 6, whose
text names it: until one does, GitHub answers 404 to a reader with no login. The
recorder, which is outside this repository (decision 4), reads the text of the
window at each scene with the check of the pictures, and somebody looks at one
frame of each second before it is attached.

### The README, the walkthrough and the pass

- **README**: the sections of the kit, in its order. The Overview has "Video
  Demo" and three pictures; Features has five, and ends with the actions; Limits
  says what to use instead ("Out of scope", roadmap). The permissions of each
  view move as they are to `docs/permissions.md`. In their place the README has
  one role that reads everything, new, and the table "Write" of SPEC-0018, as it
  is.
- **TRY-IT** keeps its six parts and gains the tour, the scenes of the video as
  steps, each with a link to its long walk; the install from npm, before the one
  from the checkout; a step for each write.
- **The pass on the official package**: the second form of SPEC-0007 gains
  `--packaged`, for the profile of F10 and the version read from the application
  and not from a checkout. A trial before the code finds what else it misses.

## The readiness checklist

C2 to C12 stand before each version, C1 and the others before `1.0.0` too.

- **C1.** `git grep -L 'Status:\*\* Verified' -- 'docs/specs/SPEC-*.md'` prints
  SPEC-0001, which stays Approved, and this one. On 2026-12-30 it prints 20: the
  maintainer approved M2 on 2026-12-28 by their word, and the specs of M2 and of M3
  close after the review of the two in the application ("The order", step 6). The
  other rows of ROADMAP.md are Done, and it records the reviews of M1 to M3.
- **C2.** `pnpm test:long definitions` and `pnpm test:long real-project`, on a
  workstation, on the commit of `main` that the version is made from: green, with
  the table of their steps in the pull request of the version (F13). They hold for
  the next version too while only documents and the version changed.
- **C3.** Between C2 and the pull request of the version nothing merges but
  documents, and nothing at all while it is open: the tag would have another tree.
  Another change starts C2 again. The lock of mise can merge by itself
  (`.renovaterc.json:36`).
- **C4.** `diff` of the three workflows with the template's shows the version of
  mise alone.
- **C5.** `gh secret list --env publishing` prints nothing from step 5 on.
- **C6 to C9** are `pnpm package:check`, after `pnpm build`, which `check.yaml`
  runs on every pull request (T1):
  - **C6.** the package has `main.js`, `renderer.js`, their maps, `renderer.css`,
    LICENSE, README.md and package.json, and nothing else;
  - **C7.** no file of `dist/` names a folder of a user, or the checkout that it
    was built from;
  - **C8.** the map of each bundle names two packages beside our sources, one copy
    of each, both under MIT;
  - **C9.** each file that Freelens loads is under its ceiling, a quarter above
    its size when it was set, as in the Velero extension.
- **C10.** `package.json`: `@freelensapp/capi-extension`, MIT, `publishConfig`
  with the access `public`, without which a package of a scope is not public, the
  repository of the trusted publisher, the keywords of the template and ours.
- **C11.** `engines.freelens`, the SDK in `package.json`, `freelens_version` in
  `integration-tests.yaml` and Requirements name the latest Freelens of that day.
- **C12.** The text of the GitHub release is ready, for the command of the proof:
  of `1.0.0`, what the extension shows, writes and needs, and its limits. There is
  no CHANGELOG.md, SECURITY.md or CONTRIBUTING.md, as in the template (decision 6).
- **C13.** "Supported APIs" and "Write" of the README equal the code (T2).
- **C14.** `wc -c < README.md` is under 65,536; its links, pictures and
  alternative texts are there (T2); no document says that there is no release.
- **C15.** TRY-IT has every view and every write (T4), and somebody who did not
  write it followed it from a clean checkout to "Take it down".
- **C16.** The four watches of the kit (`docs/maintenance.md`) left their trace.
- **C17.** P4: `git diff v1.0.0-<n> <head> -- src build vite.config.mjs
  package.json pnpm-lock.yaml`, with the last prerelease, shows the version alone.
  P10: the report of the pass on it.

## `1.0.0`, and after

The proof: `npm view @freelensapp/capi-extension dist-tags` gives `1.0.0` as
`latest`; the lines of the prereleases hold for it, its release with the text of
C12; a clean official Freelens installs it by its name and by the link of the
README, and the tour goes through; npm shows the README to its last line, with
its pictures. The marketplace comes after, with the entry (step 11).

The entry is a pull request to `freelens-marketplace` with `extensions/capi/`
alone: `extension.yaml` ("Cluster API", `tier: official`, one version with its
range, the `sha256` of the tarball of npm, `provenance: true`) and `icon.png`,
drawn from our `src/renderer/icons/cluster-api.svg`.

- **The next version**, `1.0.1-0`, is opened by hand: `-f bump=prepatch` (F4).
- **Cluster API**: Renovate opens a pull request on `e2e/environment/pins.json`
  for each release (`.renovaterc.json:150-162`). It is the alarm: it merges with
  the result of the watch of the kit, and a kind that changed gets its spec.
- **Issues**: what this milestone leaves out becomes one, after `1.0.0`.

## Tests and pull requests

Each case is seen failing. The flow has no test but the prereleases.

1. The changes of F4: done on 2026-12-30.
2. This spec, the number in the roadmap, and **T1**, after the build: C6 to C9.
3. The README, `docs/permissions.md`, and **T2**, unit: C13, against
   `customResources`, the models and `ALLOWED_WRITES`, the role that reads
   everything against the tables of `docs/permissions.md`, and C14.
   Then steps 2 to 5 of "The order".
4. The probe, the fleet, `pnpm screenshots`, and **T3**, unit: the check of P8
   stops at a planted value of each sort.
5. TRY-IT, with **T4**, unit: it names every write, as its marks name every
   view; what the pass needs for the official package. Then steps 6 and 7.
6. The pictures and the video. Then steps 9 to 11.
7. The closure: what the checklist and the proof gave, here and in the roadmap.

## Success criteria

- Somebody new to the extension installs it from the marketplace and, with the
  README alone, finds why a Cluster of the demo is Unhealthy.
- It fails if a version went out by hand, if `1.0.0` is not what was tried, if a
  picture shows what P8 forbids, or if a token is left behind.

## Assumptions and decisions

Decided while drafting: the suites run on the commit that the version is made from,
since its tag publishes; the light theme is left to the pass; the entry has our
own icon.

Decided under the maintainer's delegation of 2026-12-28, each as proposed to them:

1. **The number.** `1.0.0-1` in the place of `1.0.0-0` in the roadmap. The other
   way is a tag by hand, which skips the workflows that it is there to try.
2. **The first publication.** A token for `1.0.0-1` alone, then the trusted
   publisher. If M3 is not merged by the middle of February, `1.0.0-1` goes out
   with what is, before the date of F5, as the one exception to step 1: it is there
   for the flow. Later the way is `npm stage publish` by an owner, untried here.
3. **The demo of the pictures.** A fleet in memory beside one real cluster. If
   the probe fails: the two clusters of today, renamed, and fewer states.
4. **The scripts.** That of the pictures here, for every release; the recorder
   of the video outside, as for the other extensions.
5. **The permissions of each view** in `docs/permissions.md`.
6. **Community files.** None, as the template. Of 20 extension repositories none
   has a SECURITY.md or issue templates, four have a CONTRIBUTING.md, three a
   CHANGELOG.md. If wanted, once for all, in a `.github` repository.
7. **Who reads a new Cluster API.** Whoever merges its pull request of Renovate,
   by the watch of the kit; the maintainer names somebody if they prefer.

Not verified: the cut of a README at 64K. What a publication with a token does,
and what `latest` names before `1.0.0`, are in "Notes and deviations".

## Notes and deviations

Filled during implementation. For the kit (`docs/release.md`): no workflow opens
the next version by itself (F4), and `X.Y.Z-0` gets no tag (F1).

**The order**, changed while implementing and not by the maintainer: pull requests
4 and 5 were on `main` before `1.0.0-1`. So `1.0.0-2` has all that `1.0.0` will
have but the pictures, and takes the place of `1.0.0-3` in steps 6 and 7: the
review and the pass are on it. `1.0.0-3` goes out only with what they find.

Seen with `1.0.0-1`, published on 2026-12-31:

- A token publishes with `--provenance`, and `npm audit signatures` verifies the
  attestation as it does that of a trusted publisher.
- `latest` names `1.0.0-1` too: npm gives it to the first version of a package,
  with whatever tag that is published. `1.0.0` takes it.
- npm named the tags at once, but answered 404 for the package until six minutes
  after the publication, and for its archive until seven, so an install fails
  meanwhile. Its placeholder, `0.0.0-stage`, stays among the versions (F6).

Of the README and of `docs/permissions.md`, decided while implementing pull
request 3 and not by the maintainer:

- **The trademark** (SPEC-0001, C3, which left it to the README): the Overview
  says that the extension is not a product of Cluster API, and whose trademark
  Kubernetes is, since the guidelines of the Linux Foundation are against
  implying its endorsement.
- **The pictures and "Video Demo"** have no place in it until pull request 6
  brings them: T2 fails on a picture that is not in the repository.
- **"The extension is in development and has no release yet"** stays until the
  pull request of `1.0.0` takes it out (C14): npm shows the README of a prerelease
  to whoever looks for it by its version.

Of the fleet and of `pnpm screenshots`, decided while implementing pull request 4
and not by the maintainer:

- **The probe held** (decision 3). On a workstation, on 2026-12-30, the four
  Clusters in memory were each in its state 166 seconds after the command, with no
  container. The five together, the one on Docker among them, took 168.
- **Four ClusterClasses**, in a namespace of their own, `platform`: `standard`;
  `compute-optimized`, whose machines take three minutes to start, so that the
  rollout of eight workers outlasts the tour; `dedicated`, on Docker; and
  `preview`, whose control plane never starts, so that its Cluster stays the one
  being created.
- **What puts one in trouble** is the Node of a worker, with the condition that
  a kubelet writes when its container runtime does not answer. The health check
  of the class repairs nothing: a Machine that was replaced would take the
  reason away with it. The Cluster then reads Unhealthy, and not Degraded as
  this spec said: its MachineDeployment lets no worker be unavailable, so with
  one less it is not available, and neither is its Cluster.
- **Run again, it makes them again.** A rollout that ended has no way back, so the
  command deletes what is in the namespaces of the three teams, a Cluster that the
  tour created among it, and starts over.
- **`platform-pipeline` writes its Clusters**, and not the field manager of the
  scripts: Freelens names who wrote a number last where it asks to change it, so a
  picture shows that name (SPEC-0018, G3).
- **The pictures confirm nothing.** Three of them show a confirmation, which is
  brought to where it can be confirmed and closed with Cancel.
- **The check of P8** reads the text of the window before a picture and after it,
  and what its fields hold. What is drawn and not written it cannot see, which is
  why somebody looks at each picture.

Decided while the pictures were first taken, on 2026-12-30, and not by the
maintainer:

- **The dark theme is written in the profile.** A new profile of Freelens follows
  the system, which reads as light where nothing says it, as under `xvfb-run`.
- **`overview-dark.png` is of a wider window**, 1728x1080, at the same scale 2: its
  six rings are then in one row, with the lists of what is wrong and of what is
  changing in view under them. The others stay at 1440x900.
- **They wait for the Cluster in trouble**, half an hour from its start, and then ten
  minutes from that of the other three, which are made again just before (TESTING.md,
  "The pictures of the README"). Until then its mark has the color of progress, as
  the status model says of a worker that never became available, and the column of
  the activity cuts the duration of the Cluster being created.
- **The namespace of the classes is in the filter** beside the three of the fleet:
  without it the overview reads none of the ClusterClasses that its Clusters use, and
  says so in their ring.

The tour of TRY-IT has the scenes of the video in another order: the way from a
Machine to its Node is the fourth, and the upgrade the last. Both are on
`payments-prod`, the one Cluster of the fleet with a Node to open, and the
upgrade replaces its Machines, which can take longer than the tour. The scaling
is on it too, since it is the one that is healthy and at rest.

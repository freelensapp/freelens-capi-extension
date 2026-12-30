/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The writer of the report of the pass before a milestone review (SPEC-0007, P14), in the form of the template of the
// kit, with its six additions: from the records of the walks and the lines of the reporter, which the command reads from
// the folders of a run, and from the catalog, which gives the rows, "Not opened" and "For human judgment"; and the
// section of the decisions under the delegation, from the specs of the repository at the commit of the run. Nobody fills
// it in by hand. One function cleans every line that is written, the report, the records and the lines of the reporter,
// of the paths of the machine (P13). A module with no effect: the command reads the files and writes what it gives.

import { CATALOG, entryName, NOT_OPENED, oneViewByDesign, RULES, shotName } from "./pre-review-catalog.mts";
import { exitOf, sessionsOf } from "./pre-review-command.mts";
import { outcomeOfErrors } from "./pre-review-reporter.mts";

import type { Entry, Place, WalkCluster } from "./pre-review-catalog.mts";
import type { Exit, Sizes } from "./pre-review-command.mts";
import type { SessionLine } from "./pre-review-reporter.mts";

// The release of Freelens of the pass, by its tag: the one of the matrix of the integration tests (P14, P17).
export const FREELENS_RELEASE = "v2.2.0";

// Whether `engines.freelens`, `^` and that release, admits a version of Freelens: the same major, with the same minor
// or a later one. Freelens reads the two numbers alone, so neither the patch nor a pre-release counts
// (freelens:packages/core/src/extensions/extension-discovery/is-compatible-extension/is-compatible-extension.ts:32-40).
export function admitsFreelens(version: string): boolean {
  const numbers = (text: string) => /^v?(\d+)\.(\d+)\.\d+/.exec(text)?.slice(1).map(Number) ?? [];
  const [major, minor] = numbers(FREELENS_RELEASE);
  const [itsMajor, itsMinor] = numbers(version);

  return itsMajor === major && itsMinor >= minor;
}

// The five checks of P9, which hold on every entry, beside the rules of P10 and P11 that the catalog gives.
export const ENTRY_CHECKS = ["errors", "requests", "parts", "theme", "writes"] as const;

// The sentence of each check and rule, after the name of its place.
export const RULE_SENTENCES: Readonly<Record<string, string>> = {
  errors: "no error in either process while an entry is open",
  requests: "no failed request that an entry does not expect",
  parts: "the parts that its spec gives it are there",
  theme: "the walk is in the theme that it was given, in both frames",
  writes: "no frame sends a request that is not a GET, but the question of a confirmation about a permission",
  references: "a reference to an object is a link, or text when its target does not exist, and every link navigates",
  "nested-links": "no link is nested in a link",
  "empty-cells": "no cell of a column of the list is empty",
  "empty-rows": "no row of the details is empty",
  "raw-digits": "quantities are humanized, never raw runs of digits",
  resize: "the columns of the list can be resized, and are given back",
  "empty-state": "a filter that matches nothing shows the empty state",
  "one-line": "a cell is one line, and the parts of a cell stand apart",
  tooltips: "a long value is truncated, and has a tooltip",
  overlap: "rows and their parts do not overlap, and nothing overflows the window",
  colors: "no color is authored by the extension: a mark takes the token of its tone",
  contrast: "the word of a mark keeps its contrast on the background of the mark",
  keyboard: "the controls of the extension are reached by Tab and show their focus, which comes back after the details",
};

export const PLACE_TITLES: Readonly<Record<Place, string>> = {
  sidebar: "The entry of the sidebar",
  clusters: "The page of the Clusters",
  "cluster-details": "The details of a Cluster",
  "host-details": "The panel in the details of the host",
  "cluster-tree": "The page of the tree",
  "node-details": "The details of a node",
  overview: "The overview",
  machines: "The page of the Machines",
  "machine-details": "The details of a Machine",
  "machine-deployments": "The page of the MachineDeployments",
  "machine-deployment-details": "The details of a MachineDeployment",
  "machine-sets": "The page of the MachineSets",
  "machine-set-details": "The details of a MachineSet",
  "machine-pools": "The page of the MachinePools",
  "machine-pool-details": "The details of a MachinePool",
  "control-planes": "The page of the control planes",
  "control-plane-details": "The details of a control plane or of its template",
  "cluster-classes": "The page of the ClusterClasses",
  "cluster-class-details": "The details of a ClusterClass",
  "machine-health-checks": "The page of the health checks",
  "machine-health-check-details": "The details of a health check",
  "machine-drain-rules": "The page of the drain rules",
  "machine-drain-rule-details": "The details of a drain rule",
  providers: "The page of the providers",
  "provider-details": "The details of a provider",
  "cluster-resource-sets": "The page of the ClusterResourceSets",
  "cluster-resource-set-details": "The details of a ClusterResourceSet",
  "ip-addresses": "The page of the IP addresses",
  "ip-address-details": "The details of an IPAddressClaim or of an IPAddress",
  "runtime-extensions": "The page of the runtime extensions",
  "extension-config-details": "The details of an ExtensionConfig",
  action: "The confirmation of an action",
};

// A line of the records of a walk (P13): the outcome of one check of one entry, a measure, a screenshot, a check that
// was not run with its reason, or the closing line that says how the walk ended.
export type WalkRecord =
  | {
      readonly type: "check";
      readonly entry: string;
      readonly place: Place;
      readonly rule: string;
      readonly read: number;
      readonly problems: readonly string[];
    }
  | { readonly type: "measured"; readonly text: string }
  // The states whose fixtures the command applied to the cluster of the definitions before the walk, which the first
  // form writes once the apply has ended with 0, and the second form never (P6, P14).
  | { readonly type: "applied"; readonly states: readonly string[] }
  // The states whose namespaces the walk found holding objects of the fixtures on the cluster of the definitions, which
  // it writes before its places in either form, so that the head names the states of a walk whose fixtures were applied
  // outside the command, as before a walk of the second form (P6, P14).
  | { readonly type: "found"; readonly states: readonly string[] }
  | { readonly type: "shot"; readonly file: string; readonly width: number; readonly height: number }
  | {
      readonly type: "not-run";
      readonly entry: string;
      readonly place: Place;
      readonly rule: string;
      readonly reason: string;
    }
  | {
      readonly type: "end";
      // How the walk ended: whole, by a failure of its environment, or by a signal that interrupted the run, which the
      // command writes for a walk that the signal cut, so that it reads as interrupted and not as cut (P13, P16).
      readonly how: "ended" | "environment" | "interrupted";
      readonly failure?: string;
      readonly signal?: string;
      readonly started: string;
      readonly ended: string;
    };

// How the invocation of Vitest of a session of P8 ended: its status, the signal that ended it, whether the limit of the
// walk was reached, before it started or while it ran, and the signal of the run that cut it or left it out (P2, P16).
export interface SessionEnd {
  readonly file: string;
  readonly status: number | null;
  readonly signal: string | null;
  readonly limit: boolean;
  readonly interrupted?: string;
}

// The closing line of the file of the sessions, which the command appends after the last session of a walk, with the
// sessions that it ran beside the walk and how each invocation of Vitest ended, the walk's own first (P13, P16).
export interface SessionsEnd {
  readonly type: "end";
  readonly sessions: readonly string[];
  readonly ended?: readonly SessionEnd[];
}

// What the end of an invocation of Vitest says beside what it wrote (P2, P16): a limit reached or a signal is a failure
// of the environment; so is a status that is not 0, unless it is the 1 with which Vitest ends on the failed cases or
// errors that it wrote and the report counts: for a session, the lines of the reporter for its file; for the walk's own
// Vitest, the records of the walk, a failed check or a closing line that says that the environment failed.
export function sessionEndProblems(end: SessionEnd, written: readonly (SessionLine | WalkRecord)[]): string[] {
  // An invocation that the signal of the run ended, or did not start, is no failure of the environment: its rows are
  // not run, with the signal (P16).
  if (end.interrupted !== undefined) return [];
  if (end.limit) return [`${end.file} reached the limit of the walk`];
  if (end.signal !== null) return [`${end.file} was ended by the signal ${end.signal}`];
  if (end.status === 0) return [];

  const counted = written.some((each) =>
    "type" in each
      ? (each.type === "check" && each.problems.length > 0) || (each.type === "end" && each.how === "environment")
      : each.file === end.file && (each.outcome === "failed" || each.outcome === "environment"),
  );

  return end.status === 1 && counted ? [] : [`${end.file} ended with the status ${end.status ?? "none"}`];
}

// The closing line of the records of a walk (P13, P16): how it ended, with the failures of its environment, those that
// kept it from starting or cut it and those of its own end (the disconnect, the close of the application or of the
// cluster, the errors that the application logged), each on one line; with none, the walk ended.
export function closingRecord(started: string, ended: string, failures: readonly string[]): WalkRecord {
  return failures.length === 0
    ? { type: "end", how: "ended", started, ended }
    : {
        type: "end",
        how: "environment",
        failure: failures.map((failure) => failure.replace(/\s+/g, " ").trim()).join("; "),
        started,
        ended,
      };
}

// One walk, as the command or the third form read it from a folder of a theme.
export interface Walk {
  readonly theme: string;
  readonly cluster: WalkCluster;
  readonly commit: string;
  readonly records: readonly WalkRecord[];
  // The lines of the reporter for the sessions of P8, with the closing line, if the file has one.
  readonly sessions: readonly SessionLine[];
  readonly sessionsEnd?: SessionsEnd;
  // The sessions of P8 that the order of P2 gives the walk, none with `--walk-only`.
  readonly expectedSessions: readonly string[];
  readonly started: string;
}

// What the head of the report says of a run (P14).
export interface RunFacts {
  // The milestone that the pass comes before, whose specs approved under the delegation the report lists.
  readonly milestone: string;
  readonly extension: { readonly version: string; readonly commit: string; readonly clean: boolean };
  readonly built: "built" | "found";
  readonly freelens: {
    readonly version: string;
    readonly tag?: string;
    readonly commit: string;
    // Whether the commit is that of the tag `FREELENS_RELEASE`; of the official package, whether its version is.
    readonly atRelease: boolean;
    // The official package, which has no checkout: its version is what the application says (SPEC-0027, P10).
    readonly official?: true;
  };
  readonly attached?: string;
  // What each walk recorded of its run, which the head reads when the walks of a run differ: those of the first form
  // build `dist/` and start their application, those of the second find `dist/` and attach to one (P2, P14).
  readonly walkRuns?: readonly WalkRun[];
  // The release of Cluster API of the pins and its providers, which the demo cluster runs (P14).
  readonly clusterApi?: { readonly version: string; readonly providers: readonly string[] };
  readonly themes: readonly string[];
  readonly sizes: Readonly<Record<string, string>>;
  // The sizes that the run asked of each walk, `<theme> <cluster>`: `all`, the small and the large size beside 1280, or
  // `base`, 1280 alone (P4, P12). A walk named here holds its checks only with its screenshots at those sizes.
  readonly sizesAsked?: Readonly<Record<string, Sizes>>;
  // The clusters that a first form asked and could not bring up, each with why, whose walks it then did not ask (P16).
  readonly notUp?: Readonly<Record<string, string>>;
  // The walks that the run asked, `<theme> <cluster>`, and the reasons for which it asked less than the full pass.
  readonly asked: readonly string[];
  readonly narrowed: readonly string[];
  // The reasons of a run that asked less by the inputs of a dispatch alone (P4).
  readonly byRequest?: boolean;
  // Whether the run left out the sessions of the views, which gives the sessions of a walk that no folder holds.
  readonly walkOnly?: boolean;
  // The signal that interrupted the run, read from its folder (P2, P16), which makes the run incomplete; it is the reason
  // of the rows of the walks that it interrupted alone, read from their closing lines, and of those that it left before
  // they started, read from the line of its run that names them.
  readonly interrupted?: string;
  readonly left?: Readonly<Record<string, string>>;
  // Every screenshot of the folder of each theme, those of the sessions of P8 included, each with its size read from
  // its file, which "Screenshots" lists (P12, P14); without them, the screenshots that the walks recorded. The size of
  // those of the walks alone is checked against their names.
  readonly screenshots?: readonly Screenshot[];
  // The walks that were run again, with the times of both.
  readonly runAgain?: readonly string[];
  // What failed in the environment outside a walk, such as a process that the end of the application left (P2).
  readonly environment?: readonly string[];
}

// A screenshot of the folder of a theme, with its size read from its file, none when the file is no PNG (P12, P14).
export interface Screenshot {
  readonly theme: string;
  readonly file: string;
  readonly size?: { readonly width: number; readonly height: number };
  // The digest of its bytes, which tells the files of a theme that are the same picture (P14).
  readonly digest?: string;
}

// The size that the name of a screenshot of a walk gives (P12): 1024 by 900 for a name that ends with `-1024`, 1920 by
// 1080 for one that ends with `-1920`, and 1280 by 900 for every other.
export function sizeOfName(file: string): { readonly width: number; readonly height: number } {
  if (file.endsWith("-1024.png")) return { width: 1024, height: 900 };
  if (file.endsWith("-1920.png")) return { width: 1920, height: 1080 };
  return { width: 1280, height: 900 };
}

// A screenshot of a walk whose size, read back from its file, is not the one that its name gives is a failure of the
// environment, exit 2, as P12 and F3 have it for the large size: the window was not the size asked, or the screenshot
// was taken in the pixels of the device on a screen with a scale. The check holds for the screenshots of the walks
// alone, whose sizes the walk sets: a session of P8 sets none and takes the window as it is, whose size "Screenshots"
// says, read from the file, and which is no failure (SPEC-0007, "Notes and deviations").
export function screenshotProblems(shot: Screenshot): string[] {
  const named = sizeOfName(shot.file);

  return shot.size?.width === named.width && shot.size.height === named.height
    ? []
    : [
        `${shot.theme}/${shot.file} is ${shot.size === undefined ? "no PNG" : `${shot.size.width} by ${shot.size.height}`}, not the ${named.width} by ${named.height} that its name gives`,
      ];
}

// The screenshots of the walks among those of the folders: each file that a walk of its theme recorded (P12, P13).
export function walkScreenshots(screenshots: readonly Screenshot[], walks: readonly Walk[]): Screenshot[] {
  const recorded = new Set(
    walks.flatMap((walk) =>
      walk.records.flatMap((record) => (record.type === "shot" ? [`${walk.theme}/${record.file}`] : [])),
    ),
  );

  return screenshots.filter((shot) => recorded.has(`${shot.theme}/${shot.file}`));
}

// What a walk records of its run in `run.jsonl` of its folder, as it starts (P13, P14): its theme and its cluster, the
// commit of the extension and whether the checkout was clean, whether the command built `dist/`, Freelens, the endpoint
// of an application that the command did not start, and the time at which it started.
export interface WalkRun {
  readonly walk: string;
  readonly commit: string;
  readonly clean: boolean;
  readonly built: "built" | "found";
  readonly freelens?: RunFacts["freelens"];
  // The extension that its sessions installed in the place of the checkout, as `--packaged` named it.
  readonly packaged?: string;
  readonly attached?: string;
  readonly started: string;
  // The index of the folder that holds the walk, which the third form adds as it reads the folders: walks run apart,
  // each on its own machine, leave a folder each, so that the head tells their applications apart (P14).
  readonly folder?: number;
}

// The facts of the head of a report from what its walks recorded (P14), and the refusal of walks of a commit that is
// not the one of the checkout, whose specs and catalog the report reads (P13).
export function factsOfRuns(
  runs: readonly WalkRun[],
  head: string,
): {
  readonly problems: readonly string[];
  readonly clean: boolean;
  readonly built: "built" | "found";
  readonly freelens: RunFacts["freelens"];
  readonly attached?: string;
} {
  const others = [...new Set(runs.map((run) => run.commit).filter((commit) => commit !== head))];
  const attached = [...new Set(runs.flatMap((run) => (run.attached === undefined ? [] : [run.attached])))];

  return {
    problems: others.map(
      (commit) => `The folders hold walks of the commit ${commit}, not of ${head}, the commit of the checkout`,
    ),
    clean: runs.every((run) => run.clean),
    built: runs.length > 0 && runs.every((run) => run.built === "built") ? "built" : "found",
    freelens: runs.find((run) => run.freelens !== undefined)?.freelens ?? {
      version: "unknown",
      commit: "unknown",
      atRelease: false,
    },
    ...(attached.length === 0 ? {} : { attached: attached.join(", ") }),
  };
}

// The paths of a machine that no line of a folder or of the report holds (P13).
export interface MachinePaths {
  readonly checkout: string;
  readonly home: string;
  readonly temporary: string;
  // The checkout of Freelens of the run, wherever it is, whose files Freelens dev serves under `/@fs/`.
  readonly freelens?: string;
  // The same folders as the file system reaches them through a link, each with the word of its folder.
  readonly links?: Readonly<Record<string, string>>;
}

function escapedPath(path: string): RegExp {
  return new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g");
}

// A line with every path of the machine replaced by a word: the checkout, the checkout of Freelens, the temporary
// directory and the home of the user, each also as an address writes it, percent-encoded; the longest first, so that a
// path inside another, such as a checkout in the home, keeps its own word. A path that Freelens dev serves under `/@fs/`
// is one of those (P13).
export function cleanLine(text: string, paths: MachinePaths): string {
  const words: [string, string][] = [
    [paths.checkout, "<checkout>"],
    ...(paths.freelens === undefined ? [] : [[paths.freelens, "<freelens>"] as [string, string]]),
    [paths.temporary, "<temporary>"],
    [paths.home, "<home>"],
    ...Object.entries(paths.links ?? {}),
  ];

  return words
    .flatMap(([path, word]) => [...new Set([path, encodeURI(path)])].map((each): [string, string] => [each, word]))
    .filter(([path]) => path.length > 1)
    .sort(([one], [other]) => other.length - one.length)
    .reduce((line, [path, word]) => line.replace(escapedPath(path), word), text);
}

// A row of "Checks": one place and one rule, over every walk and every entry that the rule applies to (P14).
export interface Row {
  readonly sentence: string;
  readonly outcome: "passed" | "FAILED" | "not run";
  readonly lines: readonly string[];
  // A row `not run` because no walk that the run asked holds an entry of it: its place and its rule are of a cluster that
  // the run did not ask, which the narrowing of the run says (P16).
  readonly unasked?: boolean;
}

// The screenshots of an entry that a walk asked at its sizes does not hold: each of its shots at 1280, and at the small
// and the large size when the run asked them of the walk (P12).
export function shotsMissing(entry: Entry, walk: Walk | undefined, sizes: Sizes | undefined): string[] {
  if (sizes === undefined) return [];

  const held = new Set((walk?.records ?? []).flatMap((record) => (record.type === "shot" ? [record.file] : [])));

  return entry.shots
    .flatMap((shot) =>
      shot.widths.filter((width) => width === 1280 || sizes === "all").map((width) => shotName(entry, shot, width)),
    )
    .filter((file) => !held.has(file));
}

// The signal that interrupted a walk, from its closing line, which the command writes for each walk that the signal cut
// or kept from running (P13, P16).
export function interruptedBy(walk: Walk): string | undefined {
  const end = walk.records.find((record) => record.type === "end");

  return end?.type === "end" && end.how === "interrupted" ? (end.signal ?? "a signal") : undefined;
}

// Why a walk holds no record of an entry (P16): no folder holds it, it was cut, its environment failed, a signal
// interrupted it, or it recorded none. The signal is the reason of a walk whose closing line says it, and of a walk that
// no folder holds and that the line of the run that the signal interrupted names (`left`), never of another (P13).
function whyNotRun(walk: Walk | undefined, left: string | undefined): string {
  const end = walk?.records.find((record) => record.type === "end");

  if (end?.type === "end" && end.how === "environment") {
    return `the environment failed: ${end.failure ?? "no reason recorded"}`;
  }
  if (walk !== undefined && interruptedBy(walk) !== undefined)
    return `the run was interrupted by ${interruptedBy(walk)}`;
  if (walk === undefined) return left === undefined ? "no folder holds the walk" : `the run was interrupted by ${left}`;
  return end === undefined ? "the walk was cut: its records have no closing line" : "the walk recorded no check of it";
}

// The rows of "Checks" from the catalog, filled by the records (P14): for each place and each check of P9 or rule of P10
// and P11 that the catalog gives it, every walk asked of a cluster that has entries of that place with that rule; a walk
// with no record of an entry is `not run` there, with its reason, and so is an entry of a walk that does not hold its
// screenshots at the sizes that the run asked of that walk, whose checks then count for no row that holds (P12, P16).
export function checkRows(
  walks: readonly Walk[],
  asked: readonly string[],
  catalog: readonly Entry[] = CATALOG,
  sizes: Readonly<Record<string, Sizes>> = {},
  notUp: Readonly<Record<string, string>> = {},
  left: Readonly<Record<string, string>> = {},
): Row[] {
  const places = [...new Set(catalog.map((entry) => entry.place))];
  const names = new Set(catalog.map(entryName));
  const rows: Row[] = [];

  for (const place of places) {
    for (const rule of [...ENTRY_CHECKS, ...RULES]) {
      const entries = catalog.filter(
        (entry) =>
          entry.place === place &&
          ((ENTRY_CHECKS as readonly string[]).includes(rule) || entry.rules.includes(rule as never)),
      );

      if (entries.length === 0) continue;

      const failed: string[] = [];
      const notRun: string[] = [];
      let held = 0;
      let read = 0;
      let themes = new Set<string>();

      for (const name of asked) {
        const [theme, cluster] = name.split(" ");
        const ofCluster = entries.filter((entry) => entry.cluster === cluster);

        if (ofCluster.length === 0) continue;

        const walk = walks.find((each) => each.theme === theme && each.cluster === cluster);
        const why = whyNotRun(walk, left[name]);

        for (const entry of ofCluster) {
          // The records of this entry alone, by the name that the walk gives it, which tells apart two entries of one
          // place and one state (`entryName`).
          const name = entryName(entry);
          const records = (walk?.records ?? []).filter(
            (record) =>
              record.type === "check" && record.place === place && record.rule === rule && record.entry === name,
          );
          const skipped = (walk?.records ?? []).find(
            (record) =>
              record.type === "not-run" && record.place === place && record.rule === rule && record.entry === name,
          );

          if (records.length === 0) {
            notRun.push(`${theme}, ${name}: ${skipped?.type === "not-run" ? skipped.reason : why}`);
            continue;
          }

          const missing = shotsMissing(entry, walk, sizes[`${theme} ${cluster}`]);

          if (missing.length > 0) {
            notRun.push(
              `${theme}, ${name}: no screenshot ${missing.join(", ")}, at the sizes that the run asked of the walk`,
            );
          }
          for (const record of records) {
            if (record.type !== "check") continue;
            read += record.read;
            if (record.problems.length > 0) failed.push(...record.problems.map((problem) => `${theme}: ${problem}`));
            else if (missing.length === 0) held++;
          }
          if (missing.length === 0) themes = new Set([...themes, theme]);
        }
        // The records of the walk that name no entry of the catalog, those of the case of every node of the trees of the
        // demo, each counted once under its place and its rule (P7).
        for (const record of walk?.records ?? []) {
          if (record.type !== "check" || record.place !== place || record.rule !== rule || names.has(record.entry)) {
            continue;
          }
          read += record.read;
          if (record.problems.length > 0) failed.push(...record.problems.map((problem) => `${theme}: ${problem}`));
          else held++;
        }
      }

      const sentence = `${PLACE_TITLES[place]}: ${RULE_SENTENCES[rule] ?? rule}`;

      if (failed.length > 0) {
        rows.push({ sentence, outcome: "FAILED", lines: [...failed, ...notRun.map((line) => `not run: ${line}`)] });
      } else if (notRun.length === 0 && held === 0) {
        // A cluster that the run asked and could not bring up says why, and not that the run did not ask it.
        const down = [...new Set(entries.map((entry) => entry.cluster))].filter(
          (cluster) => notUp[cluster] !== undefined,
        );

        rows.push({
          sentence,
          outcome: "not run",
          lines:
            down.length > 0
              ? down.map((cluster) => `the walks of ${cluster} were not run: ${notUp[cluster]}`)
              : ["no walk that the run asked holds its entries"],
          unasked: true,
        });
      } else if (notRun.length > 0) {
        rows.push({
          sentence,
          outcome: "not run",
          lines: [
            ...notRun,
            `held in ${themes.size} of ${new Set(asked.map((name) => name.split(" ")[0])).size} themes`,
          ],
        });
      } else {
        rows.push({
          sentence,
          outcome: "passed",
          lines: [`${themes.size} themes, ${held} checks of entries, ${read} elements read`],
        });
      }
    }
  }
  return rows;
}

// The rows of the sessions of P8 (P14): one for each case, from the lines of the reporter; a skipped case is `not run`;
// a session with no line of its own, or a file of the sessions with no closing line, is a failure of the environment.
// A session that the signal of the run cut or left out, which the closing line of the file says, is a row `not run` of
// its file, with the signal, and so is each session of a walk that the signal interrupted before its file of the
// sessions was closed (P16); a session that ended before the signal keeps what it gave.
export function sessionRows(walks: readonly Walk[]): { rows: Row[]; environment: string[] } {
  const rows: Row[] = [];
  const environment: string[] = [];

  for (const walk of walks) {
    const ran = walk.sessionsEnd?.sessions ?? [];
    const ends = walk.sessionsEnd?.ended ?? [];
    const interrupted = interruptedBy(walk);

    // The end of the walk's own Vitest, the one invocation that is not a session that it ran beside the walk, judged as
    // every session's against the records of the walk, `--walk-only` too: a walk that fails after its closing line is
    // never one where every check passed (P16).
    for (const ended of ends.filter((each) => !ran.includes(each.file))) {
      environment.push(
        ...sessionEndProblems(ended, walk.records).map((problem) => `${walk.theme} ${walk.cluster}: ${problem}`),
      );
    }
    if (walk.expectedSessions.length === 0) continue;
    if (walk.sessionsEnd === undefined && interrupted === undefined) {
      environment.push(`${walk.theme} ${walk.cluster}: the file of the sessions has no closing line`);
    }
    for (const ended of ends.filter((each) => ran.includes(each.file))) {
      environment.push(
        ...sessionEndProblems(ended, walk.sessions).map((problem) => `${walk.theme} ${walk.cluster}: ${problem}`),
      );
    }
    for (const session of walk.expectedSessions) {
      const lines = walk.sessions.filter((line) => line.file === session);
      const end = ends.find((each) => each.file === session);
      const signal = end?.interrupted ?? (end === undefined && lines.length === 0 ? interrupted : undefined);

      if (signal !== undefined) {
        rows.push({
          sentence: `${walk.theme}, ${session}: the file`,
          outcome: "not run",
          lines: [`the run was interrupted by ${signal}`],
        });
      }
      if (lines.length === 0) {
        if (signal === undefined) environment.push(`${walk.theme} ${walk.cluster}: ${session} left no line`);
        continue;
      }
      for (const line of lines) {
        const sentence = `${walk.theme}, ${session}: ${line.name === "" ? "the file" : line.name}`;

        if (line.outcome === "passed") rows.push({ sentence, outcome: "passed", lines: [] });
        else if (line.outcome === "skipped" && line.errors.length > 0) {
          // A case that a hook of its suite kept from running, which the line of that suite counts: a failed check of
          // the hook, or a failure of the environment when the names of its errors say so (P16).
          rows.push({
            sentence,
            outcome: "not run",
            lines: [`skipped: a hook of its suite failed: ${line.errors.join(", ")}`],
          });
          if (outcomeOfErrors(line.errors) === "environment") {
            environment.push(`${sentence}: skipped, the environment failed: ${line.errors.join(", ")}`);
          }
        } else if (line.outcome === "skipped") {
          rows.push({ sentence, outcome: "not run", lines: ["skipped: the session could not reach its environment"] });
          environment.push(`${sentence}: skipped`);
        } else if (line.outcome === "environment") {
          // A failure of the environment is no failed check of the view (P16).
          rows.push({ sentence, outcome: "not run", lines: [`the environment failed: ${line.errors.join(", ")}`] });
          environment.push(`${sentence}: ${line.errors.join(", ")}`);
        } else rows.push({ sentence, outcome: "FAILED", lines: [`errors: ${line.errors.join(", ")}`] });
      }
    }
  }
  return { rows, environment };
}

// A spec of the milestone as the writer reads it: its file, and its text at the commit of the run.
export interface SpecText {
  readonly file: string;
  readonly text: string;
}

// The paragraphs and the items of a list of a text, each with the title of the section that holds it: a paragraph ends
// at an empty line, an item at the next item or at an empty line.
function blocksOf(text: string): { readonly section: string; readonly text: string }[] {
  const blocks: { section: string; text: string }[] = [];
  let section = "";
  let current: string[] = [];
  let fenced = false;
  const close = () => {
    if (current.length > 0) blocks.push({ section, text: current.join(" ").replace(/\s+/g, " ").trim() });
    current = [];
  };

  for (const line of text.split("\n")) {
    if (line.startsWith("```")) {
      fenced = !fenced;
      close();
      continue;
    }
    if (fenced) continue;
    if (/^#+ /.test(line)) {
      close();
      section = line.replace(/^#+ /, "").trim();
    } else if (line.trim() === "" || line.startsWith("|")) close();
    else if (/^\s*(?:[-*]|\d+\.) /.test(line)) {
      close();
      current.push(line.replace(/^\s*(?:[-*]|\d+\.) /, ""));
    } else current.push(line);
  }
  close();
  return blocks;
}

// The first sentence of a text: up to the first full stop followed by a space, or the whole.
function firstSentence(text: string): string {
  const match = /^(.+?\.)(?:\s|$)/.exec(text);

  return match?.[1] ?? text;
}

// The decisions of a spec under the delegation (P14): each rule marked "Proposed:" or "Decided:", where the mark starts
// a paragraph or an item, after a bold number or alone, or starts a sentence inside one. A numbered mark is listed by its
// number and its first sentence, one with no number by the title of its section and its sentence.
export function decisionsOf(text: string): string[] {
  const decisions: string[] = [];

  for (const block of blocksOf(text)) {
    const numbered = /^\*\*([A-Z]+\d+)\.\*\* ((?:Proposed|Decided):.*)$/.exec(block.text);

    if (numbered !== null) {
      decisions.push(`${numbered[1]}: ${firstSentence(numbered[2])}`);
      continue;
    }
    for (const sentence of block.text.split(/(?<=\.)\s+/)) {
      if (/^(?:Proposed|Decided):/.test(sentence)) decisions.push(`${block.section}: ${firstSentence(sentence)}`);
    }
  }
  return decisions;
}

// The section "Decisions under the delegation" (P14): each spec of the milestone whose approval says that it was
// approved under the delegation, with the line of its approval and its decisions, each with the link to the spec at the
// commit of the run; one that marks no rule listed as a whole.
export function delegationSection(specs: readonly SpecText[], commit: string, milestone: string): string[] {
  const lines = ["## Decisions under the delegation", ""];

  for (const spec of specs) {
    const block = blocksOf(spec.text);
    const approval = block.find((each) => each.text.startsWith("**Approval:**"))?.text;
    const ofMilestone = block.some(
      (each) => each.text.startsWith("**Milestone:**") && each.text.includes(`\`${milestone}\``),
    );

    if (approval === undefined || !ofMilestone || !/under the maintainer's delegation/.test(approval)) continue;

    const link = `https://github.com/freelensapp/freelens-capi-extension/blob/${commit}/${spec.file}`;
    const decisions = decisionsOf(spec.text);

    lines.push(
      `### [${spec.file.split("/").at(-1)?.replace(/\.md$/, "")}](${link})`,
      "",
      approval.replace(/^\*\*Approval:\*\* /, ""),
      "",
    );
    if (decisions.length === 0) lines.push("No rule is marked: the spec as a whole.", "");
    else lines.push(...decisions.map((decision) => `- ${decision}`), "");
  }
  return lines;
}

// A line of contrast of an entry, of a control of the host on the keyboard path, and of the color that the word of a
// mark inherits, as the walks record them (P11; F9, F10).
const CONTRAST_LINE =
  /^(.+?): the lowest contrast of a mark (of a mixed tone|of the tone of Unknown, of the theme), (\d+(?:\.\d+)?) to 1, ([\s\S]+)$/;
const KEYBOARD_LINE =
  /^(.+?): the control of the host (\S+) ([\s\S]*?): (Tab stops on it|Tab does not stop on it), its focus ([\s\S]*)$/;
const INHERITS_LINE = /^(.+?): the word of a mark inherits ([\s\S]+)$/;

// The place of an entry, from its name, which starts with it (`entryName`).
function placeTitleOf(entry: string): string {
  const place = entry.split(" ")[0] as Place;

  return PLACE_TITLES[place] ?? place;
}

// A text on one line.
function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

// The name of a control of the host as a person reads it, from what a walk recorded of it, its tag and its text, on one
// line; none for an icon alone, which the walk records as an `i` or as "an icon" (P14; F10). A word of the font of the
// icons of the host is told by the element that draws it, which the walk leaves out of the text that it records, never
// by the shape of the word, so that a link named `default` keeps its name.
export function controlName(tag: string, text: string): string | undefined {
  if (tag === "i" || text === "an icon") return undefined;

  const name = oneLine(text);

  return name === "" ? undefined : name;
}

// The list "Measured" (P14, P11): for each theme, the lowest ratio of a mark of a mixed tone with its mark and its entry,
// and apart from it that of the tone of Unknown, one line each; the color that the word of a mark inherits in each place
// and each theme (F9); the controls of the host on the keyboard path in each place and each theme, each control once,
// under the name that a person reads, on one line (F10); and every other measure of a walk as it recorded it, on one
// line.
export function measuredLines(walks: readonly Walk[]): string[] {
  const lowest = new Map<string, { ratio: number; text: string }>();
  const colors = new Map<string, string[]>();
  const controls = new Map<string, { name: string | undefined; control: string; reached: boolean; focus: string }[]>();
  const others: string[] = [];

  for (const walk of walks) {
    for (const record of walk.records) {
      if (record.type !== "measured") continue;

      const contrast = CONTRAST_LINE.exec(record.text);
      const keyboard = KEYBOARD_LINE.exec(record.text);
      const inherits = INHERITS_LINE.exec(record.text);

      if (contrast !== null) {
        const [, entry, kind, ratio, mark] = contrast;
        const key = `${walk.theme}\u0000${kind}`;
        const before = lowest.get(key);

        if (before === undefined || Number(ratio) < before.ratio) {
          lowest.set(key, {
            ratio: Number(ratio),
            text: `- ${walk.theme}: the lowest contrast of a mark ${kind}, ${ratio} to 1, ${oneLine(mark)}, in ${entry} (${placeTitleOf(entry)})`,
          });
        }
      } else if (keyboard !== null) {
        const [, entry, tag, text, reached, focus] = keyboard;
        const key = `${walk.theme}\u0000${placeTitleOf(entry)}`;

        controls.set(key, [
          ...(controls.get(key) ?? []),
          {
            name: controlName(tag, text),
            control: `${tag} ${oneLine(text)}`,
            reached: reached === "Tab stops on it",
            focus: oneLine(focus),
          },
        ]);
      } else if (inherits !== null) {
        const key = `${walk.theme}\u0000${placeTitleOf(inherits[1])}`;

        colors.set(key, [...new Set([...(colors.get(key) ?? []), oneLine(inherits[2])])]);
      } else others.push(`- ${walk.theme}, ${walk.cluster}: ${oneLine(record.text)}`);
    }
  }

  const themes = [...new Set(walks.map((walk) => walk.theme))];
  const contrastLines = themes.flatMap((theme) =>
    ["of a mixed tone", "of the tone of Unknown, of the theme"].flatMap((kind) => {
      const found = lowest.get(`${theme}\u0000${kind}`);

      return found === undefined ? [] : [found.text];
    }),
  );
  const colorLines =
    colors.size === 0
      ? walks.some((walk) =>
          walk.records.some((record) => record.type === "measured" && CONTRAST_LINE.test(record.text)),
        )
        ? ["- The color that the word of a mark inherits: no walk of the run recorded it"]
        : []
      : [...colors].map(([key, found]) => {
          const [theme, place] = key.split("\u0000");

          return `- ${theme}, ${place}: the word of a mark inherits ${listed(found)}`;
        });
  const keyboardLines = [...controls].map(([key, found]) => {
    const [theme, place] = key.split("\u0000");
    // Each control once in each group of the same stop and the same focus, by its name, so that a name that showed two
    // focuses is in both groups, and the icons and the controls with no name counted once for each control, by what the
    // walk recorded of it, however many entries of the place showed it; the groups in the order in which the path met
    // them.
    const groups = new Map<string, { names: string[]; unnamed: Set<string> }>();

    for (const control of found) {
      const group = `${control.reached ? "Tab stops on" : "Tab does not stop on"}\u0000${control.focus}`;
      const held = groups.get(group) ?? { names: [], unnamed: new Set<string>() };

      if (control.name === undefined) held.unnamed.add(control.control);
      else if (!held.names.includes(control.name)) held.names.push(control.name);
      groups.set(group, held);
    }

    return `- ${theme}, ${place}: the controls of the host on the keyboard path, ${[...groups]
      .filter(([, held]) => held.names.length > 0 || held.unnamed.size > 0)
      .map(([group, held]) => {
        const [stop, focus] = group.split("\u0000");

        return `${stop} ${listed([...held.names, ...(held.unnamed.size === 0 ? [] : [`${held.unnamed.size === 1 ? "one icon or control with no name" : `${held.unnamed.size} icons or controls with no name`}`])])}, its focus ${focus}`;
      })
      .join("; ")}`;
  });

  return [...contrastLines, ...colorLines, ...keyboardLines, ...others];
}

// The words of a list: "a", "a and b", "a, b and c".
function listed(items: readonly string[]): string {
  return items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

// The sizes that a walk took, read from the screenshots that it recorded, the smallest first, and the sizes that the
// run asked of it (P12, P14).
export function sizesWalked(walk: Walk, asked: Readonly<Record<string, string>>): string {
  const sizes = [
    ...new Map(
      walk.records.flatMap((record) =>
        record.type === "shot" ? [[`${record.width} by ${record.height}`, record.width] as const] : [],
      ),
    ),
  ]
    .sort(([, one], [, other]) => one - other)
    .map(([size]) => size);
  const sizesAsked = asked[`${walk.theme} ${walk.cluster}`];

  return `${sizes.length === 0 ? "no screenshot" : listed(sizes)} (${sizesAsked === undefined || sizesAsked === "not asked" ? "no sizes asked" : `--sizes ${sizesAsked}`})`;
}

// The clusters of the walks that the run asked, in a sentence (P14): the demo cluster with the release of Cluster API
// of the pins and its providers, and the cluster of the definitions with the states of the fixtures of every walk, read
// from their records: "applied" for the walks before which the command applied them, and, for the others, the states
// whose namespaces the walk found on the cluster, applied outside the command, as before a walk of the second form.
export function clusterLine(facts: Pick<RunFacts, "asked" | "clusterApi">, walks: readonly Walk[] = []): string {
  const clusters = new Set(facts.asked.map((name) => name.split(" ")[1]));
  const all = clusters.size === 0;
  const definitions = walks.filter((walk) => walk.cluster === "definitions");
  const applied = new Map(
    definitions.flatMap((walk) => {
      const record = walk.records.find((each) => each.type === "applied");

      return record?.type === "applied" ? [[walk.theme, record.states] as const] : [];
    }),
  );
  const states = [...new Set([...applied.values()].flat())];
  const others = definitions.filter((walk) => !applied.has(walk.theme)).map((walk) => walk.theme);
  // The walks of the others by the states that they found, and those that recorded none.
  const found = new Map<string, { readonly states: readonly string[]; readonly themes: string[] }>();
  const unrecorded: string[] = [];

  for (const theme of others) {
    const record = definitions.find((walk) => walk.theme === theme)?.records.find((each) => each.type === "found");

    if (record?.type !== "found") unrecorded.push(theme);
    else {
      const key = JSON.stringify(record.states);

      found.set(key, { states: record.states, themes: [...(found.get(key)?.themes ?? []), theme] });
    }
  }

  const statesWords = (list: readonly string[]) => (list.length === 1 ? "one state" : `its ${list.length} states`);
  const whose = (themes: readonly string[]) =>
    themes.length === definitions.length ? "its walks" : `the walks of ${listed(themes)}`;
  const texts = [
    ...(applied.size === 0
      ? []
      : [
          `the fixtures of ${statesWords(states)} applied by the command before ${others.length === 0 ? "its walks" : `the walks of ${listed([...applied.keys()])}`}: ${listed(states)}`,
        ]),
    ...[...found.values()].map(({ states: list, themes }) =>
      list.length === 0
        ? `no fixture found on the cluster by ${whose(themes)}`
        : applied.size > 0 && list.length === states.length && list.every((state) => states.includes(state))
          ? `the same states, applied outside the command and found on the cluster by ${whose(themes)}`
          : `the fixtures of ${statesWords(list)} applied outside the command and found on the cluster by ${whose(themes)}: ${listed(list)}`,
    ),
  ];
  const definitionsText =
    texts.length === 0
      ? "the cluster of the definitions, with no fixture that the command applied"
      : `the cluster of the definitions, with ${texts.join(", and ")}${unrecorded.length === 0 ? "" : `, and the walks of ${listed(unrecorded)} on fixtures that the command did not apply`}`;
  const parts = [
    ...(all || clusters.has("demo")
      ? [
          facts.clusterApi === undefined
            ? "the demo cluster of `pnpm demo:up`, with Cluster API at the release of the pins and its providers"
            : `the demo cluster of \`pnpm demo:up\`, with Cluster API ${facts.clusterApi.version}, the release of the pins, and its providers ${listed(facts.clusterApi.providers)}`,
        ]
      : []),
    ...(all || clusters.has("definitions") ? [definitionsText] : []),
  ];

  return parts.join("; and ");
}

// What the head says of `dist/` and of the application of a run (P14): for the whole run when its walks agree, and by
// walk when they differ, as in a report of both forms: the first builds `dist/` and starts its application, while the
// second finds `dist/` built and attaches to the one that it was given.
export function buildAndApplication(facts: Pick<RunFacts, "built" | "attached" | "walkRuns">): {
  readonly built: string;
  readonly application: string;
} {
  const builtText = "built by the command from that commit";
  const foundText = "found built, and not checked";
  // The application of one walk, or of the walks that attached at one endpoint: one for each walk when their folders
  // tell them apart, and none counted when they do not, never one because their endpoints read alike, as walks on two
  // machines attach at the same address, each on its own.
  const attachedText = (endpoint: string, walks: readonly WalkRun[] = [], named = false) => {
    const names = named ? listed(walks.map((run) => run.walk)) : "its walks";

    if (walks.length <= 1) {
      return `attached at ${endpoint}, an application that the command did not start${named ? ` for ${names}` : ""}`;
    }
    return new Set(walks.map((run) => run.folder)).size === walks.length
      ? `attached at ${endpoint} in the job of each of ${names}, an application that the command did not start in each`
      : `attached at ${endpoint} by each of ${names}, to an application that the command did not start`;
  };
  const runs = facts.walkRuns ?? [];

  if (runs.length === 0) {
    return {
      built: facts.built === "built" ? builtText : foundText,
      application: facts.attached === undefined ? "" : `, ${attachedText(facts.attached)}`,
    };
  }

  const built = runs.filter((run) => run.built === "built").map((run) => run.walk);
  const found = runs.filter((run) => run.built !== "built").map((run) => run.walk);
  const started = runs.filter((run) => run.attached === undefined).map((run) => run.walk);
  const attached = new Map<string, WalkRun[]>();

  for (const run of runs) {
    if (run.attached !== undefined) attached.set(run.attached, [...(attached.get(run.attached) ?? []), run]);
  }

  // By walk only when the walks of the run differ.
  const whole = started.length === 0 ? attached.size === 1 : attached.size === 0;
  const application = [
    ...(started.length === 0 ? [] : [`started by the command${whole ? "" : ` for ${listed(started)}`}`]),
    ...[...attached].map(([endpoint, walks]) => attachedText(endpoint, walks, !whole)),
  ];

  return {
    built:
      found.length === 0
        ? builtText
        : built.length === 0
          ? foundText
          : `${builtText} for ${listed(built)}, and ${foundText} for ${listed(found)}`,
    application: `, ${application.join(", and ")}`,
  };
}

// What the head says of the extension and of Freelens (P14): the checkouts of the two, or the package that the sessions
// installed and the official Freelens, whose version the application said, of the walks with `--packaged` (SPEC-0027, P10).
function headOf(facts: Pick<RunFacts, "extension" | "freelens" | "built" | "attached" | "walkRuns">): string[] {
  const { extension, freelens } = facts;
  const head = buildAndApplication(facts);
  const packages = [...new Set((facts.walkRuns ?? []).flatMap((run) => run.packaged ?? []))];
  const others = (facts.walkRuns ?? []).filter((run) => run.packaged === undefined).map((run) => run.walk);
  const installed = `the sessions installed ${listed(packages)}${others.length === 0 ? "" : `, but those of ${listed(others)}`}`;
  const not = freelens.atRelease ? "" : "not ";

  return [
    `- Extension: ${extension.version} at ${extension.commit}${extension.clean ? "" : ", with changes that are in no commit: what was tested is not what is in the commit"}; ${packages.length === 0 ? `dist/ ${head.built}` : installed}`,
    freelens.official
      ? `- Freelens: ${freelens.version}, the official package, ${not}the release ${FREELENS_RELEASE}${head.application}`
      : `- Freelens: ${freelens.version}, ${freelens.tag ?? "no tag"} at ${freelens.commit}, ${not}the commit of the tag ${FREELENS_RELEASE}; Freelens dev${head.application}`,
  ];
}

// The row of "Checks" that reads the screenshots of the folders of the themes for the same picture (P12, P14): a file of
// a theme whose bytes are those of another file before it fails it, unless the catalog says that the entries of the two
// show one view by design; a file read twice, its folder given twice, is no same picture of itself; with no screenshot
// of the folders read, it has no row.
export const SAME_PICTURE_SENTENCE =
  "Screenshots: every file of a theme is a picture of its own, but those of the entries that show one view by design";

export function samePictureRows(screenshots: readonly Screenshot[] | undefined): Row[] {
  if (screenshots === undefined || screenshots.length === 0) return [];

  const lines = screenshots.flatMap((shot, index) => {
    const same =
      shot.digest === undefined
        ? undefined
        : screenshots
            .slice(0, index)
            .find(
              (other) =>
                other.theme === shot.theme &&
                other.file !== shot.file &&
                other.digest === shot.digest &&
                !oneViewByDesign(shot.file, other.file),
            );

    return same === undefined ? [] : [`${shot.theme}: ${shot.file} is the same picture as ${same.file}`];
  });

  return [{ sentence: SAME_PICTURE_SENTENCE, outcome: lines.length === 0 ? "passed" : "FAILED", lines }];
}

// The report (P14): its head, its verdict in the first lines, the rows of the checks and of the sessions, "Not opened",
// the screenshots, "For human judgment", "Measured", and the decisions under the delegation; and the exit of the run
// (P16).
export function writeReport(
  facts: RunFacts,
  walks: readonly Walk[],
  specs: readonly SpecText[],
  paths: MachinePaths,
  catalog: readonly Entry[] = CATALOG,
): { readonly text: string; readonly exit: Exit; readonly refused?: string } {
  const commits = new Set(walks.map((walk) => walk.commit));

  if (commits.size > 1) {
    return {
      text: "",
      exit: 2,
      refused: `The folders hold walks of ${commits.size} commits: ${[...commits].join(", ")}`,
    };
  }

  const { interrupted } = facts;
  const left = facts.left ?? {};
  const rows = checkRows(walks, facts.asked, catalog, facts.sizesAsked, facts.notUp, left);
  const sessions = sessionRows(walks);
  const absent = facts.asked.filter((name) => !walks.some((walk) => `${walk.theme} ${walk.cluster}` === name));
  // The sessions of the walks that the run asked and that a signal left before they started: not run, with the signal,
  // as those of a walk that it cut (P16). A walk that no folder holds and that no signal left is a failure of the
  // environment, beside an interrupted folder too.
  const unstarted: Row[] = absent.flatMap((name) => {
    const [theme, cluster] = name.split(" ");
    const signal = left[name];

    return signal === undefined
      ? []
      : sessionsOf(cluster as WalkCluster, facts.walkOnly === true)
          .slice(1)
          .map((session) => ({
            sentence: `${theme}, ${session}: the file`,
            outcome: "not run" as const,
            lines: [`the run was interrupted by ${signal}`],
          }));
  });
  const environment = [
    ...absent.filter((name) => left[name] === undefined).map((name) => `${name}: no folder holds the walk`),
    ...walks.flatMap((walk) => {
      const end = walk.records.find((record) => record.type === "end");

      // A walk with no closing line was cut: the command closes each walk that a signal interrupted (P13).
      if (end === undefined)
        return [`${walk.theme} ${walk.cluster}: the walk was cut, its records have no closing line`];
      return end.how === "environment"
        ? [`${walk.theme} ${walk.cluster}: ${end.failure ?? "the environment failed"}`]
        : [];
    }),
    ...sessions.environment,
    ...(facts.environment ?? []),
    ...walkScreenshots(facts.screenshots ?? [], walks).flatMap(screenshotProblems),
  ];
  const all = [...rows, ...samePictureRows(facts.screenshots), ...sessions.rows, ...unstarted];
  // A run that a signal interrupted is incomplete whatever it ran (P2, P16).
  const narrowed = [
    ...facts.narrowed,
    ...(interrupted === undefined ? [] : [`the run was interrupted by ${interrupted}`]),
  ];
  const failed = all.filter((row) => row.outcome === "FAILED");
  // The rows that were not run, counted as rows; a run that asked less than the full pass is incomplete by its
  // narrowing, which the verdict says apart (P16). A row that no walk asked holds an entry of is that narrowing, and is
  // not counted again: so one walk, judged on its theme and its cluster alone, ends with 0 when it is whole (P16).
  const notRun = all.filter((row) => row.outcome === "not run" && row.unasked !== true).length;
  const { exit, verdicts } = exitOf({
    failed: failed.length,
    environment: environment.length,
    notRun: notRun + narrowed.length,
  });
  // Incomplete by request when the inputs of the run left out every row that was not run, and nothing else: a row not
  // run for another reason, a window passed or a walk cut, keeps it Incomplete (P4, P16).
  const byRequest =
    facts.byRequest === true &&
    interrupted === undefined &&
    environment.length === 0 &&
    failed.length === 0 &&
    notRun === 0;
  const first = verdicts.map((verdict) => {
    if (verdict === "FAILED") return `FAILED: ${failed.length} checks failed`;
    if (verdict === "The environment failed") return `The environment failed: ${environment.join("; ")}`;
    if (verdict === "Incomplete") {
      return `${byRequest ? "Incomplete by request" : "Incomplete"}: ${[
        ...(notRun > 0 ? [`${notRun} rows were not run`] : []),
        ...narrowed,
      ].join("; ")}`;
    }
    return verdict;
  });
  const shots =
    facts.screenshots === undefined
      ? walks.flatMap((walk) =>
          walk.records.flatMap((record) =>
            record.type === "shot" ? [`- ${walk.theme}/${record.file}: ${record.width} by ${record.height}`] : [],
          ),
        )
      : facts.screenshots.map((shot, index, all) => {
          // A file of a theme that is the same picture, byte for byte, as one before it says so, since a person who
          // looks at both sees one view twice: entries that open the same view photograph it alike (P12, P14).
          const same =
            shot.digest === undefined
              ? undefined
              : all.slice(0, index).find((other) => other.theme === shot.theme && other.digest === shot.digest);

          return `- ${shot.theme}/${shot.file}: ${shot.size === undefined ? "no PNG" : `${shot.size.width} by ${shot.size.height}`}${same === undefined ? "" : `, the same picture as ${same.file}`}`;
        });
  const measured = measuredLines(walks);
  const judgment = [...new Set(catalog.map((entry) => entry.place))].flatMap((place) => {
    const texts = [...new Set(catalog.filter((entry) => entry.place === place).flatMap((entry) => entry.judgment))];

    return texts.map((text) => `- ${PLACE_TITLES[place]}: ${text}`);
  });
  const starts = walks.map((walk) => walk.started).sort();
  const ends = walks
    .flatMap((walk) => walk.records.flatMap((record) => (record.type === "end" ? [record.ended] : [])))
    .sort();
  const lines = [
    "# Pre-review report",
    "",
    ...first.map((line) => `**${line}**`),
    "",
    `- Date: ${starts[0] ?? "no walk started"} to ${ends.at(-1) ?? "no walk ended"} (UTC)`,
    ...headOf(facts),
    `- Cluster: ${clusterLine(facts, walks)}`,
    `- Themes walked: ${facts.themes.length}, ${facts.themes.join(", ")}`,
    `- Sizes walked: ${walks.map((walk) => `${walk.theme} ${walk.cluster} ${sizesWalked(walk, facts.sizes)}`).join("; ") || "no walk"}`,
    ...(facts.runAgain === undefined ? [] : facts.runAgain.map((again) => `- Run again: ${again}`)),
    "",
    "## Checks",
    "",
    ...all.flatMap((row) => [
      `- ${row.sentence}: ${row.outcome === "passed" ? "passed" : `${row.outcome}:`}${row.lines.length === 0 ? "" : ` ${row.lines[0]}`}`,
      ...row.lines.slice(1).map((line) => `  - ${line}`),
    ]),
    "",
    "## Not opened",
    "",
    ...NOT_OPENED.map(
      (state) =>
        `- ${state.state}: ${state.why}. Proved by ${state.proofs.map((proof) => ("pending" in proof ? `${proof.file}, pending: ${proof.rule}` : `${proof.file}, "${proof.test}"`)).join("; ")}`,
    ),
    "",
    "## Screenshots",
    "",
    ...(shots.length === 0 ? ["None."] : shots),
    "",
    "## For human judgment",
    "",
    ...judgment,
    "",
    "## Measured",
    "",
    ...(measured.length === 0 ? ["Nothing."] : measured),
    "",
    ...delegationSection(specs, facts.extension.commit, facts.milestone),
  ];

  return {
    text: `${lines
      .map((line) => cleanLine(line, paths))
      .join("\n")
      .trimEnd()}\n`,
    exit,
  };
}

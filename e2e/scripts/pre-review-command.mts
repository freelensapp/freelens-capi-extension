/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the command of the pass before a milestone review decides (SPEC-0007, P2, P13, P16), as functions with no
// effect, which its unit cases try: its arguments in its three forms, the themes and the sizes of its walks, the
// profile of a theme, the folder of a run, the order of the sessions of each cluster and the variables of each, the
// check of the profile that the application took, the processes that its end leaves and the folder of `xvfb-run` that
// its start made, the environment of the start, what each part of a run took, and the exit of a run from its outcomes;
// and the error of a spawn that failed, which it only listens for. `pre-review.mts` is the entry that `pnpm pre-review`
// runs, and the one module of the command that acts.

import { realpathSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import type { ChildProcess } from "node:child_process";

import type { WalkCluster } from "./pre-review-catalog.mts";
import type { SessionEnd, SessionsEnd, WalkRecord } from "./pre-review-report.mts";
import type { SessionLine } from "./pre-review-reporter.mts";

// A theme of the host by its `metadata.name`, and its variant (P3; H3).
export interface Theme {
  readonly name: string;
  readonly variant: "dark" | "light";
}

// The four themes of the full pass, in their order (P3).
export const FULL_THEMES: readonly Theme[] = [
  { name: "freelens", variant: "dark" },
  { name: "freelens", variant: "light" },
  { name: "high-contrast", variant: "dark" },
  { name: "high-contrast", variant: "light" },
];

// The two clusters of the full pass, the cluster of the definitions first (P2).
export const FULL_CLUSTERS: readonly WalkCluster[] = ["definitions", "demo"];

// Whether a walk takes the small and the large sizes of P12 beside 1280 by 900, or 1280 alone.
export type Sizes = "all" | "base";

// The arguments of the three forms (P2).
export type Arguments =
  | {
      readonly form: "pass";
      readonly themes: readonly Theme[];
      readonly clusters: readonly WalkCluster[];
      readonly freelens?: string;
      readonly output?: string;
      readonly walkOnly: boolean;
      readonly sizes?: Sizes;
    }
  | {
      readonly form: "walk";
      readonly attach: string;
      readonly profile: string;
      readonly theme: Theme;
      readonly cluster: WalkCluster;
      readonly output: string;
      readonly freelens?: string;
      // The extension as npm names it, or the file of its package: the application is then the official Freelens, and the
      // sessions install this in the place of the checkout (SPEC-0027, P10).
      readonly packaged?: string;
      readonly walkOnly: boolean;
      readonly sizes?: Sizes;
    }
  | {
      readonly form: "report";
      readonly folders: readonly string[];
      readonly output?: string;
      // The walks that the run asked, which the report judges its folders against (P4, P16): the themes and the clusters
      // of `--theme` and `--cluster`, those of the full pass when none is given, and whether `--walk-only` left out the
      // sessions of P8.
      readonly themes: readonly Theme[];
      readonly clusters: readonly WalkCluster[];
      readonly walkOnly: boolean;
    };

// An argument that the command refuses, with exit 2 before anything runs.
export class ArgumentRefusal extends Error {
  name = "ArgumentRefusal";
}

// A theme as `--theme` gives it, `<name>:<variant>`; one with no variant, or with another, is refused (P2).
export function parseTheme(text: string): Theme {
  const [name, variant, ...rest] = text.split(":");

  if (name === undefined || name === "" || rest.length > 0 || (variant !== "dark" && variant !== "light")) {
    throw new ArgumentRefusal(`--theme takes <name>:<variant>, the variant dark or light, not "${text}"`);
  }
  return { name, variant };
}

// The themes of a run in their order: those given, or the four of the full pass; each name in the order in which it was
// first given, its dark variant before its light one (P2, P3).
export function themesOf(given: readonly Theme[]): Theme[] {
  if (given.length === 0) return [...FULL_THEMES];

  const names = [...new Set(given.map((theme) => theme.name))];

  return names.flatMap((name) =>
    (["dark", "light"] as const)
      .filter((variant) => given.some((theme) => theme.name === name && theme.variant === variant))
      .map((variant) => ({ name, variant })),
  );
}

function clusterOf(text: string): WalkCluster {
  if (text !== "demo" && text !== "definitions") {
    throw new ArgumentRefusal(`--cluster takes demo or definitions, not "${text}"`);
  }
  return text;
}

function sizesOf(text: string): Sizes {
  if (text !== "all" && text !== "base") throw new ArgumentRefusal(`--sizes takes all or base, not "${text}"`);
  return text;
}

// The arguments of a run, in its three forms (P2). The second form does not run without `--attach` and `--profile`,
// nor with more than one theme or cluster; the third, given more than one folder, not without `--output`.
export function parseArguments(argv: readonly string[]): Arguments {
  const [first, ...others] = argv;
  const form = first === "walk" || first === "report" ? first : "pass";
  const rest = form === "pass" ? argv : others;
  const values: Record<string, string[]> = {};
  const folders: string[] = [];
  let walkOnly = false;

  for (let index = 0; index < rest.length; index++) {
    const argument = rest[index];

    if (argument === "--walk-only") {
      walkOnly = true;
      continue;
    }
    if (!argument.startsWith("--")) {
      if (form !== "report") throw new ArgumentRefusal(`The argument "${argument}" is not one of the command`);
      folders.push(argument);
      continue;
    }

    const value = rest[index + 1];
    const known = ["--theme", "--cluster", "--freelens", "--output", "--sizes", "--attach", "--profile", "--packaged"];

    if (!known.includes(argument)) throw new ArgumentRefusal(`The argument ${argument} is not one of the command`);
    if (value === undefined || value.startsWith("--")) throw new ArgumentRefusal(`${argument} takes a value`);
    values[argument] = [...(values[argument] ?? []), value];
    index++;
  }

  const one = (name: string) => {
    const given = values[name] ?? [];

    if (given.length > 1) throw new ArgumentRefusal(`${name} is given once`);
    return given[0];
  };
  const sizes = one("--sizes");

  if (form === "report") {
    // The arguments of how a walk runs, which the report would ignore; the walks that the run asked it takes, with
    // `--theme`, `--cluster` and `--walk-only` (P4, P16).
    for (const name of ["--sizes", "--freelens", "--attach", "--profile", "--packaged"]) {
      if (values[name] !== undefined)
        throw new ArgumentRefusal(`${name} belongs to the forms that walk, not to the report`);
    }
    if (folders.length === 0) throw new ArgumentRefusal("The report takes the folders of the walks");
    if (folders.length > 1 && one("--output") === undefined) {
      throw new ArgumentRefusal("The report of more than one folder takes --output");
    }
    return { form, folders, output: one("--output"), ...askedOf(values, walkOnly) };
  }
  if (form === "walk") {
    const attach = one("--attach");
    const profile = one("--profile");
    const theme = one("--theme");
    const cluster = one("--cluster");
    const output = one("--output");
    const freelens = one("--freelens");
    const packaged = one("--packaged");

    if (attach === undefined) throw new ArgumentRefusal("A walk attaches only to the endpoint that --attach names");
    if (profile === undefined) throw new ArgumentRefusal("A walk takes the profile of the application in --profile");
    if (theme === undefined) throw new ArgumentRefusal("A walk takes its theme in --theme");
    if (cluster === undefined) throw new ArgumentRefusal("A walk takes its cluster in --cluster");
    if (output === undefined) throw new ArgumentRefusal("A walk takes its folder in --output");
    if (packaged !== undefined && freelens !== undefined) {
      throw new ArgumentRefusal(
        "--packaged reads the version of Freelens from the application, and takes no --freelens",
      );
    }
    return {
      form,
      attach,
      profile,
      theme: parseTheme(theme),
      cluster: clusterOf(cluster),
      output,
      freelens,
      packaged,
      walkOnly,
      sizes: sizes === undefined ? undefined : sizesOf(sizes),
    };
  }
  for (const name of ["--attach", "--profile", "--packaged"]) {
    if (values[name] !== undefined) throw new ArgumentRefusal(`${name} belongs to the form walk`);
  }
  return {
    form,
    ...askedOf(values, walkOnly),
    freelens: one("--freelens"),
    output: one("--output"),
    sizes: sizes === undefined ? undefined : sizesOf(sizes),
  };
}

// The walks that `--theme`, `--cluster` and `--walk-only` ask, in the first form and in the third alike: the themes in
// their order, those of the full pass when none is given, and the clusters in the order of the full pass (P2, P4).
function askedOf(
  values: Readonly<Record<string, readonly string[]>>,
  walkOnly: boolean,
): { readonly themes: Theme[]; readonly clusters: WalkCluster[]; readonly walkOnly: boolean } {
  return {
    themes: themesOf((values["--theme"] ?? []).map(parseTheme)),
    clusters:
      values["--cluster"] === undefined
        ? [...FULL_CLUSTERS]
        : FULL_CLUSTERS.filter((cluster) => (values["--cluster"] ?? []).map(clusterOf).includes(cluster)),
    walkOnly,
  };
}

// The sizes of the walk of a theme: those given, else, in the first form, all in the first theme of its run and the
// size of 1280 alone in the others, and in the second form the size of 1280 alone (P2, P12).
export function walkSizes(form: "pass" | "walk", given: Sizes | undefined, themeIndex: number): Sizes {
  if (given !== undefined) return given;
  return form === "pass" && themeIndex === 0 ? "all" : "base";
}

// The folder of a theme in the folder of a run (P12).
export function themeFolder(theme: Theme): string {
  return `${theme.name}-${theme.variant}`;
}

// The folder of a run on a workstation, by default: its time in UTC and its commit, in
// `freelens-capi-extension-pre-review` of `$XDG_STATE_HOME`, or of `~/.local/state` without it, beside the state folder
// of the scripts and never inside it (P13).
export function runFolderOf(
  env: Record<string, string | undefined>,
  home: string,
  started: Date,
  commit: string,
): string {
  const root =
    env.XDG_STATE_HOME && isAbsolute(env.XDG_STATE_HOME) ? env.XDG_STATE_HOME : join(home, ".local", "state");
  const time = started
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z");

  return join(root, "freelens-capi-extension-pre-review", `${time}-${commit.slice(0, 12)}`);
}

// Whether a folder is the other or inside it.
function inside(folder: string, other: string): boolean {
  const path = relative(other, folder);

  return path === "" || (!path.startsWith("..") && !isAbsolute(path));
}

// A folder as the file system reaches it, through its links: the real path of the nearest folder of it that exists,
// given by `real`, which gives none for a path that is not there, joined with the rest of it (P13).
export function realFolderOf(folder: string, real: (path: string) => string | undefined): string {
  const rest: string[] = [];

  for (let at = folder; ; at = dirname(at)) {
    const found = real(at);

    if (found !== undefined) return join(found, ...rest.reverse());
    if (dirname(at) === at) return folder;
    rest.push(basename(at));
  }
}

// The real path of a path that is there, as the file system names it, or none: the native call gives the case of its
// names as they are on disk, which the one of JavaScript keeps as typed on a file system that ignores the case, such as
// that of macOS, so that a case variant of the checkout or of the state folder is refused as the folder itself (P13).
export function realPathOf(path: string): string | undefined {
  try {
    return realpathSync.native(path);
  } catch {
    return undefined;
  }
}

// The refusal of an output folder inside the checkout or inside the state folder of the scripts, which holds the
// kubeconfigs of the clusters (P13); none for another.
export function outputProblems(folder: string, checkout: string, state: string): string[] {
  if (!isAbsolute(folder)) return [`The folder ${folder} is not an absolute path`];
  if (inside(folder, checkout)) return ["The folder of a run is never inside the checkout"];
  if (inside(folder, state)) return ["The folder of a run is never inside the state folder of the scripts"];
  return [];
}

// The refusal of an output folder of the first form that holds files, where a run of its own would rewrite another's
// (P13); none for a folder that is not there or is empty, given by the names in it.
export function newOutputProblems(names: readonly string[] | undefined): string[] {
  return names === undefined || names.length === 0
    ? []
    : [`The folder of a run is new or empty, and --output holds ${names.length} files or folders`];
}

// The sessions that a walk of a cluster runs, in their order, one file in each invocation of Vitest (P2).
export function sessionsOf(cluster: WalkCluster, walkOnly: boolean): string[] {
  const walk = cluster === "definitions" ? "pre-review.tests.ts" : "pre-review-real.tests.ts";
  const others =
    cluster === "definitions"
      ? ["clusters-restricted.tests.ts", "clusters-kamaji.tests.ts"]
      : ["clusters-real.tests.ts", "cluster-tree-real.tests.ts"];

  return [walk, ...(walkOnly ? [] : others)].map((file) => `integration/__tests__/${file}`);
}

// The closing line of the file of the sessions of a walk (P13, P16): the sessions that the command ran beside the walk,
// and how every invocation of Vitest ended, the walk's own first, which the report judges against the records of the
// walk; never the sessions alone, so that a walk whose own Vitest failed after its closing line is judged too.
// The lines of the sessions of a walk, read from its file, and the sessions of P8 that the order of P2 gives the walk in
// the run that the report judges, none with `--walk-only` (P14): in the third form those of the walks that the run
// asked, whatever the closing line of their file says the command ran, so that a walk whose sessions were left out of a
// run that asked them has no line of them, a failure of the environment.
export function walkSessionsOf(
  cluster: WalkCluster,
  walkOnly: boolean,
  lines: readonly (SessionLine | SessionsEnd)[],
): { sessions: SessionLine[]; sessionsEnd: SessionsEnd | undefined; expectedSessions: string[] } {
  return {
    sessions: lines.filter((line): line is SessionLine => !("type" in line)),
    sessionsEnd: lines.find((line): line is SessionsEnd => "type" in line && line.type === "end"),
    expectedSessions: sessionsOf(cluster, walkOnly).slice(1),
  };
}

export function sessionsClosing(sessions: readonly string[], ended: readonly SessionEnd[]): SessionsEnd {
  return { type: "end", sessions: sessions.slice(1), ended: [...ended] };
}

// What a part of a run took, from its start to its end, in seconds to a tenth: the build, the start of the application
// to its endpoint, the apply of the fixtures, each invocation of Vitest and the end of the application, each a record of
// a walk that the report writes under "Measured" (P14), so that the first runs give the measures of F7 from which the
// ceilings of P2 are revised.
export function measureOf(part: string, from: number, to: number): WalkRecord {
  return { type: "measured", text: `${part}: ${((to - from) / 1000).toFixed(1)} s` };
}

// The name of a kind cluster of the scripts for a cluster of the walk (P2).
export function kindClusterOf(cluster: WalkCluster): string {
  return cluster === "definitions" ? "freelens-capi-definitions" : "freelens-capi-management";
}

// What the walk of a theme and a cluster gives every session that it runs (P2, "The variables").
export interface WalkSetting {
  readonly cluster: WalkCluster;
  readonly endpoint: string;
  readonly mainLog: string;
  readonly kubeconfig: string;
  // The folder of the restricted session that the profile syncs, on the cluster of the definitions alone.
  readonly restricted?: string;
  readonly screenshots: string;
  readonly theme: Theme;
  readonly records: string;
  readonly sessions: string;
  readonly sizes: Sizes;
  // What the sessions install in the place of the checkout, on the official Freelens (SPEC-0027, P10).
  readonly extension?: string;
}

// The endpoint of the application that the first form starts, which `pnpm dev` of Freelens opens (P2).
export const PASS_ENDPOINT = "http://127.0.0.1:9223";

// Where a walk of a theme and a cluster runs: the folder of its theme, the folder of its profile, its main log, the
// copy of the kubeconfig of its cluster and the folder of the restricted session.
export interface WalkPlace {
  readonly theme: Theme;
  readonly cluster: WalkCluster;
  readonly sizes: Sizes;
  readonly folder: string;
  readonly profile: string;
  readonly mainLog: string;
  readonly kubeconfig: string;
  readonly restricted?: string;
  // The file of the lines of the reporter, fresh for each walk.
  readonly sessions: string;
}

// What a walk gives every session that it runs, in a form (P2): the endpoint of the application that the first form
// started, or in the second the one that `--attach` names, whose profile the command checked, never another.
export function walkSettingOf(args: Extract<Arguments, { form: "pass" | "walk" }>, place: WalkPlace): WalkSetting {
  return {
    cluster: place.cluster,
    endpoint: args.form === "walk" ? args.attach : PASS_ENDPOINT,
    mainLog: place.mainLog,
    kubeconfig: place.kubeconfig,
    restricted: place.restricted,
    screenshots: place.folder,
    theme: place.theme,
    records: join(place.folder, `${place.cluster}.records.jsonl`),
    sessions: place.sessions,
    sizes: place.sizes,
    ...(args.form === "walk" && args.packaged !== undefined ? { extension: args.packaged } : {}),
  };
}

// The environment of a session: that of the command, with every variable that a session reads set or removed, as the
// table of P2 says, so that none is left to the environment of the person; `CI` removed in every form, so that a session
// that cannot reach its environment skips (P16); and no variable of a planted run, with which the command does not start
// (`plantedVariables`).
export function sessionEnvironment(
  env: Record<string, string | undefined>,
  setting: WalkSetting,
): Record<string, string> {
  const kept = Object.fromEntries(
    Object.entries(env).filter(
      (entry): entry is [string, string] =>
        entry[1] !== undefined &&
        entry[0] !== "CI" &&
        !entry[0].startsWith("TEST_") &&
        !["FREELENS_CDP_URL", "FREELENS_MAIN_LOG", "KUBECONFIG"].includes(entry[0]),
    ),
  );

  return {
    ...kept,
    FREELENS_CDP_URL: setting.endpoint,
    FREELENS_MAIN_LOG: setting.mainLog,
    TEST_KIND_CLUSTER_NAME: kindClusterOf(setting.cluster),
    KUBECONFIG: setting.kubeconfig,
    ...(setting.cluster === "definitions" && setting.restricted !== undefined
      ? { TEST_RESTRICTED_KUBECONFIG_FOLDER: setting.restricted }
      : {}),
    TEST_SCREENSHOTS_DIR: setting.screenshots,
    TEST_THEME: setting.theme.name,
    TEST_THEME_VARIANT: setting.theme.variant,
    TEST_PRE_REVIEW_RECORDS: setting.records,
    TEST_PRE_REVIEW_SIZES: setting.sizes,
    TEST_PRE_REVIEW_SESSIONS: setting.sessions,
    ...(setting.extension === undefined ? {} : { TEST_EXTENSION: setting.extension }),
  };
}

// The variables of the planted runs that hold a value, with which the command does not start (P2, P8).
export function plantedVariables(env: Record<string, string | undefined>): string[] {
  return Object.entries(env)
    .filter(([name, value]) => name.startsWith("TEST_PLANT_") && value !== undefined && value !== "")
    .map(([name]) => name);
}

// The profile of a theme: the folder that the command makes under the temporary directory as its own process reads it,
// never resolved (H8), and the user store of Freelens dev in it, with a sync entry for the copy of the kubeconfig of each
// cluster of the run and for the folder of the restricted session, and the preferences `theme` and `themeVariant` (H3).
export function profileOf(
  folder: string,
  theme: Theme,
  kubeconfigs: readonly string[],
  restricted: string,
): { readonly file: string; readonly store: unknown } {
  return {
    file: join(folder, "FreelensDev", "lens-user-store.json"),
    store: {
      preferences: {
        syncKubeconfigEntries: [...kubeconfigs, restricted].map((filePath) => ({ filePath })),
        theme: theme.name,
        themeVariant: theme.variant,
      },
    },
  };
}

// Whether a profile folder starts with the temporary directory as the process reads it, which Freelens requires of
// `FREELENS_INTEGRATION_TESTING_DIR` before it takes it (H8).
export function profileProblems(folder: string, temporary: string): string[] {
  return folder.startsWith(temporary) && folder !== temporary
    ? []
    : [`The profile ${folder} does not start with the temporary directory ${temporary}`];
}

// The check of the profile that the application took: its `userData` is the folder of the pass joined with
// `FreelensDev`, the name of Freelens dev (F11), or with `Freelens`, that of the official package (SPEC-0027, F10); any
// other is a failure of the environment, exit 2 (P2).
export function profileTakenProblems(userData: string | undefined, folder: string, packaged = false): string[] {
  const profile = join(folder, packaged ? "Freelens" : "FreelensDev");

  return userData === profile
    ? []
    : [`The application took the profile ${userData ?? "none"}, not the one of the pass, ${profile}`];
}

// The version that the application says of itself, and nothing until it can: the API of the extensions is there before the
// renderer has ended its initialization, and until then the read of its version throws. The page runs the text of this
// function, so it names nothing of this module (SPEC-0027, P10).
export function versionOfApplication(): string | undefined {
  const { FreelensExtensionApi: api } = globalThis as unknown as {
    FreelensExtensionApi?: { Common: { App: { version: string } } };
  };

  try {
    return api?.Common.App.version;
  } catch {
    return undefined;
  }
}

// The environment of a start of Freelens dev: that of the command, with the folder of the profile and
// `TURBO_LOG_ORDER=stream`, on a workstation as in CI, without which turbo holds the output of `dev` until it ends (P2).
export function startEnvironment(env: Record<string, string | undefined>, profile: string): Record<string, string> {
  return {
    ...Object.fromEntries(Object.entries(env).filter((entry): entry is [string, string] => entry[1] !== undefined)),
    FREELENS_INTEGRATION_TESTING_DIR: profile,
    TURBO_LOG_ORDER: "stream",
  };
}

// A main log that holds no line once the endpoint answers is a failure of the environment, since the first check of P9
// would read nothing of the main process (P2).
export function mainLogProblems(text: string): string[] {
  return text.trim() === "" ? ["The main log holds no line once the endpoint answers"] : [];
}

// The processes of a listing of `ps -A -o pid= -o ppid=`, each with its parent.
export function parseProcesses(listing: string): { readonly pid: number; readonly ppid: number }[] {
  return listing
    .split("\n")
    .map((line) => line.trim().split(/\s+/).map(Number))
    .filter((numbers) => numbers.length === 2 && numbers.every(Number.isInteger))
    .map(([pid, ppid]) => ({ pid, ppid }));
}

// On macOS, where no tool reads the session of a process (F6), the processes that descend from the one that the command
// started, its children and theirs, from a listing of `ps` (P2).
export function descendantsOf(listing: string, root: number): number[] {
  const processes = parseProcesses(listing);
  const found = new Set<number>([root]);

  for (let grew = true; grew; ) {
    grew = false;
    for (const each of processes) {
      if (found.has(each.ppid) && !found.has(each.pid)) {
        found.add(each.pid);
        grew = true;
      }
    }
  }
  found.delete(root);
  return [...found].sort((left, right) => left - right);
}

// The processes of the start that are left after the end: on Linux those of its session, as `pgrep -s` lists them, and
// on macOS those recorded as its descendants before the end that a listing of `ps` still holds. Each left is a failure
// of the environment, exit 2, which names it (P2).
// The text of a listing of the processes, of `ps` or `pgrep`, or, when it could not be read, the problem that names it:
// a listing that fails is never thrown, so that the end still sends its TERM and the profile is still removed (P2).
export function listingOf(
  command: string,
  result: { readonly stdout?: string | null; readonly error?: Error },
): { readonly text: string; readonly problem?: string } {
  return typeof result.stdout === "string" && result.error === undefined
    ? { text: result.stdout }
    : {
        text: "",
        problem: `The end could not list the processes with ${command}: ${result.error?.message ?? "no output"}`,
      };
}

// What the end says of a start whose leader had ended before it (P2): the end recorded none of its processes, so none
// that it may have left, an Xvfb, turbo or Vite, was checked or ended, which the report names as a failure of the
// environment.
export function endedBeforeProblems(alive: boolean): string[] {
  return alive
    ? []
    : [
        "The process that the command started had ended before the end of the application, so the processes of its start were neither checked nor ended",
      ];
}

export function leftProblems(left: readonly number[]): string[] {
  return left.length === 0 ? [] : [`The end of the application left the processes ${left.join(", ")}`];
}

// The signals that end a run from its terminal or its workstation, Ctrl-C, a TERM and a closed terminal, which the
// command handles as they arrive for its whole run, whatever it runs: the application that it started runs in a session
// of its own, which they do not reach, each invocation of Vitest in a group of its own, and Node would exit on them
// before the end of the theme (P2; `interruptsOf` of `pre-review-run.mts`).
export const INTERRUPTS: readonly NodeJS.Signals[] = ["SIGINT", "SIGTERM", "SIGHUP"];

// The error of a spawn that failed, such as that of a command that the workstation does not have (`xvfb-run` on a Linux
// without it), which the child emits once, after the spawn returned: listened for from the spawn on, so that the wait
// for the start ends on it as a failure of the environment, within the `try` that holds the application, and never as
// an error that nothing handles, which would end the command before its end and the removal of the profile (P2, P16).
export function spawnErrorOf(child: Pick<ChildProcess, "once">): () => string | undefined {
  let failed: string | undefined;

  child.once("error", (error: Error) => {
    failed = error.message;
  });
  return () => failed;
}

// Whether the end, or a signal that interrupts the run, sends TERM to the process group of the start (P2): only while
// the process that the command started, the leader of that group, is alive, with an id; never after, when its id could
// name a group that the command did not start, whatever process of it still shows.
export function signalsGroup(alive: boolean, pid: number): boolean {
  return alive && pid > 0;
}

export function stillThere(recorded: readonly number[], listing: string): number[] {
  const now = new Set(parseProcesses(listing).map((each) => each.pid));

  return recorded.filter((pid) => now.has(pid));
}

// The folder `xvfb-run.<random>` that the start made, on Linux: the one of that name in the temporary folder after the
// start that was not there before it; with none or more than one new, none, and the report says so (P2).
export function newXvfbFolder(
  before: readonly string[],
  after: readonly string[],
): { readonly folder?: string; readonly note?: string } {
  const made = after.filter((name) => /^xvfb-run\.[A-Za-z0-9]+$/.test(name) && !before.includes(name));

  if (made.length === 1) return { folder: made[0] };
  return { note: `${made.length === 0 ? "No" : made.length} folder of xvfb-run was made by the start: none removed` };
}

// How a run ends (P16): its exit and the names of every outcome that holds, the first of 2, 1, 3 and 0 that holds.
export interface Outcomes {
  readonly failed: number;
  readonly environment: number;
  readonly notRun: number;
}

export type Exit = 0 | 1 | 2 | 3;

export const VERDICTS: Readonly<Record<Exit, string>> = {
  0: "Every automated check passed",
  1: "FAILED",
  2: "The environment failed",
  3: "Incomplete",
};

export function exitOf(outcomes: Outcomes): { readonly exit: Exit; readonly verdicts: readonly string[] } {
  const holding: Exit[] = [
    ...(outcomes.environment > 0 ? [2 as const] : []),
    ...(outcomes.failed > 0 ? [1 as const] : []),
    ...(outcomes.notRun > 0 ? [3 as const] : []),
  ];
  const exit = holding[0] ?? 0;

  return { exit, verdicts: (holding.length === 0 ? [0 as const] : holding).map((each) => VERDICTS[each]) };
}

// Whether the arguments of a first or a third form ask for less than the full pass, which then ends with 3 at best
// (P16): a theme of the four missing, a cluster missing, `--walk-only`, or `--sizes base` of a first form, which no walk
// then takes the other sizes in.
export function narrowedBy(
  args: Pick<Extract<Arguments, { form: "pass" | "report" }>, "themes" | "clusters" | "walkOnly"> & {
    readonly sizes?: Sizes;
  },
): string[] {
  const reasons: string[] = [];

  for (const theme of FULL_THEMES) {
    if (!args.themes.some((each) => each.name === theme.name && each.variant === theme.variant)) {
      reasons.push(`the theme ${themeFolder(theme)} was not asked`);
    }
  }
  for (const cluster of FULL_CLUSTERS) {
    if (!args.clusters.includes(cluster)) reasons.push(`the cluster ${cluster} was not asked`);
  }
  if (args.walkOnly) reasons.push("--walk-only left out the sessions of the views");
  if (args.sizes === "base") reasons.push("--sizes base: no walk took the small and the large sizes");
  return reasons;
}

// What the third form judges its folders against (P4, P16): the walks that the run asked, `<theme> <cluster>`, and why
// it asked less than the full pass. Those are the inputs of a dispatch, or the arguments of a person who names the walks
// of a run, so a run that its arguments narrowed and that nothing else left incomplete is incomplete by request.
export function reportRunOf(args: Extract<Arguments, { form: "report" }>): {
  readonly asked: readonly string[];
  readonly narrowed: readonly string[];
  readonly byRequest: boolean;
  readonly sizes: Readonly<Record<string, Sizes>>;
  readonly walkOnly: boolean;
  readonly output: string;
  readonly environment: readonly string[];
} {
  const narrowed = narrowedBy(args);

  return {
    asked: args.themes.flatMap((theme) => args.clusters.map((cluster) => `${themeFolder(theme)} ${cluster}`)),
    narrowed,
    byRequest: narrowed.length > 0,
    // The sizes of each walk: the first theme of the run on each cluster takes the small and the large size beside
    // 1280, and every other theme 1280 alone (P4, P12).
    sizes: Object.fromEntries(
      args.themes.flatMap((theme, index) =>
        args.clusters.map((cluster) => [`${themeFolder(theme)} ${cluster}`, index === 0 ? "all" : "base"] as const),
      ),
    ),
    // Whether the run left out the sessions of the views, which the sessions that each walk is expected to have run
    // follow, the folder of the report, `--output` or the first folder, and no failure of the environment of its own.
    walkOnly: args.walkOnly,
    output: resolve(args.output ?? args.folders[0]),
    environment: [],
  };
}

// What the first form gives the report of its run (P14, P16): the walks that it asked, those of each theme on each
// cluster that came up, the reasons for which it asked less than the full pass, the clusters that it could not bring up
// with why, the sizes of each walk as it took them, the first theme with the small and the large size, and whether it
// left out the sessions of the views; what failed in its environment it writes to its folder, which the third form
// reads too. A function of its own, so that a case runs the command as the first form gives its run.
export function passRunOf(
  args: Extract<Arguments, { form: "pass" }>,
  up: ReadonlyMap<WalkCluster, string | undefined>,
  output: string,
): {
  readonly asked: readonly string[];
  readonly narrowed: readonly string[];
  readonly notUp: Readonly<Record<string, string>>;
  readonly sizes: Readonly<Record<string, Sizes>>;
  readonly walkOnly: boolean;
  readonly output: string;
  readonly environment: readonly string[];
} {
  const notUp = [...up].flatMap(([cluster, why]) => (why === undefined ? [] : [[cluster, why] as const]));

  return {
    asked: args.themes.flatMap((theme) =>
      args.clusters
        .filter((cluster) => up.get(cluster) === undefined)
        .map((cluster) => `${themeFolder(theme)} ${cluster}`),
    ),
    narrowed: [...narrowedBy(args), ...notUp.map(([cluster, why]) => `the walks of ${cluster} were not run: ${why}`)],
    notUp: Object.fromEntries(notUp),
    sizes: Object.fromEntries(
      args.themes.flatMap((theme, index) =>
        args.clusters.map(
          (cluster) => [`${themeFolder(theme)} ${cluster}`, walkSizes("pass", args.sizes, index)] as const,
        ),
      ),
    ),
    walkOnly: args.walkOnly,
    output,
    environment: [],
  };
}

// The file of the report in the folder of the run, made first, since the folder of `--output` of the third form may be
// new (P4); with the operations given, so that a case gives its own.
export function writeReportFile(
  output: string,
  text: string,
  fs: { readonly mkdir: (path: string) => void; readonly write: (path: string, text: string) => void },
): string {
  const file = join(output, "report.md");

  fs.mkdir(output);
  fs.write(file, text);
  return file;
}

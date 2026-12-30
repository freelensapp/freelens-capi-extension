/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The parts of the command of the pass before a milestone review that act and that a case can call, since its entry,
// `pre-review.mts`, runs as it is imported (SPEC-0007, P2, P13, P16): the signals of a run; each child of the command,
// an invocation of Vitest, the build or the apply of the fixtures, in a process group of its own that the command awaits
// without blocking its event loop, so that a signal is handled as it arrives; the sessions of a walk; what an interrupted
// run leaves in its folder; the walks of the folders of a run, read back; and the report of those folders, with the exit
// of the run.

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pngSize } from "./pre-review-checks.mts";
import {
  ArgumentRefusal,
  INTERRUPTS,
  measureOf,
  sessionsClosing,
  sessionsOf,
  walkSessionsOf,
} from "./pre-review-command.mts";
import { cleanLine, factsOfRuns, writeReport } from "./pre-review-report.mts";

import type { WalkCluster } from "./pre-review-catalog.mts";
import type { Exit, Sizes } from "./pre-review-command.mts";
import type {
  MachinePaths,
  RunFacts,
  Screenshot,
  SessionEnd,
  SessionsEnd,
  SpecText,
  Walk,
  WalkRecord,
  WalkRun,
} from "./pre-review-report.mts";
import type { SessionLine } from "./pre-review-reporter.mts";

// The end of a child that a signal or its limit ends (P2): TERM to its process group, then, once this grace has passed,
// KILL to the whole group, whether its leader has ended or not, and a wait of at most `AFTER_KILL` until no process of
// the group is left. So the end of a child takes 15 seconds at most from its TERM, and the whole end of a run on a
// signal a minute and a half at most: the child that runs, then the application within `APPLICATION_END` and the two
// seconds of the check of its endpoint, then the report (SPEC-0007, P2; TRY-IT.md).
export const GRACE = 10 * 1000;
export const AFTER_KILL = 5 * 1000;
export const APPLICATION_END = 60 * 1000;

// The signals of a run (P2, P16). The first that comes is kept, and every process group that the command holds then is
// sent TERM; the command starts nothing after it, ends the application as its end does, and writes the report. A second
// signal while that end runs is said once and does not cut it: an end cut short would leave the application, its profile
// with the copies of the kubeconfigs, and no report. KILL is the way to stop the command at once, which leaves them.
export interface Interrupts {
  // The first signal of the run, if one came.
  readonly signal: () => NodeJS.Signals | undefined;
  // Holds the process group of a child while it runs, which a signal ends; gives the function that lets it go.
  readonly hold: (group: number) => () => void;
  // Removes the handlers.
  readonly dispose: () => void;
}

function signalGroup(group: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-group, signal);
  } catch {
    // The group is gone already.
  }
}

// Whether a process of a group is left.
function groupAlive(group: number): boolean {
  try {
    process.kill(-group, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

async function pause(milliseconds: number): Promise<void> {
  await new Promise((done) => setTimeout(done, milliseconds));
}

// What a run says of a signal: of the first, and once of another that comes while its end runs.
interface InterruptWords {
  readonly first: (signal: NodeJS.Signals) => string;
  readonly again: (first: NodeJS.Signals, signal: NodeJS.Signals) => string;
}

const PASS_WORDS: InterruptWords = {
  first: (signal) =>
    `Error: the run was interrupted by ${signal}: what it runs is ended, then the application, and the report is written`,
  again: (first, signal) =>
    `The run is ending on ${first}: ${signal} does not cut that end, which ends the application and writes the report`,
};

// Installs the handlers of SIGINT, SIGTERM and SIGHUP for the whole run, whatever it is running (P2), with the words of
// the pass unless another command gives its own.
export function interruptsOf(
  say: (line: string) => void = (line) => console.error(line),
  words = PASS_WORDS,
): Interrupts {
  let first: NodeJS.Signals | undefined;
  let told = false;
  const groups = new Set<number>();
  const handler = (signal: NodeJS.Signals) => {
    if (first !== undefined) {
      if (!told) say(words.again(first, signal));
      told = true;
      return;
    }
    first = signal;
    say(words.first(signal));
    for (const group of groups) signalGroup(group, "SIGTERM");
  };

  for (const signal of INTERRUPTS) process.on(signal, handler);
  return {
    signal: () => first,
    hold: (group) => {
      groups.add(group);
      return () => groups.delete(group);
    },
    dispose: () => {
      for (const signal of INTERRUPTS) process.off(signal, handler);
    },
  };
}

// How a child of the command ended: its status, the signal that ended it, whether its limit was reached, and the error
// of a spawn that failed.
export interface ChildEnd {
  readonly status: number | null;
  readonly signal: NodeJS.Signals | null;
  readonly limit: boolean;
  readonly error?: string;
}

// Runs a child of the command in a process group of its own, its output on that of the command and no input, and awaits
// its end without blocking the event loop (P2). A signal of the run, or its limit when one is given, ends its group:
// TERM, then KILL to the whole group once the grace has passed since the TERM, whether its leader has ended or not, and
// the command waits a bounded time until no process of the group is left. A child is not started once the run was
// interrupted.
export async function runChild(
  command: string,
  args: readonly string[],
  options: { readonly cwd: string; readonly env?: Record<string, string>; readonly limit?: number },
  interrupts: Interrupts,
  grace = GRACE,
  afterKill = AFTER_KILL,
): Promise<ChildEnd> {
  if (interrupts.signal() !== undefined) return { status: null, signal: null, limit: false };

  const child = spawn(command, args, {
    cwd: options.cwd,
    env: options.env ?? process.env,
    detached: true,
    stdio: ["ignore", "inherit", "inherit"],
  });
  let end: ChildEnd | undefined;
  const ended = new Promise<ChildEnd>((done) => {
    child.once("error", (error) => done({ status: null, signal: null, limit: false, error: error.message }));
    child.once("exit", (status, signal) => done({ status, signal, limit: false }));
  }).then((value) => {
    end = value;
    return value;
  });
  const group = child.pid;

  if (group === undefined) return ended;

  const release = interrupts.hold(group);
  let limited = false;
  const timer =
    options.limit === undefined
      ? undefined
      : setTimeout(() => {
          limited = true;
          signalGroup(group, "SIGTERM");
        }, options.limit);

  // A signal that came between the check above and the hold.
  if (interrupts.signal() !== undefined) signalGroup(group, "SIGTERM");

  try {
    // The end of the leader, or the TERM of a signal or of the limit, whose grace counts from the moment that it is
    // seen, whether the leader ends or not.
    let termed: number | undefined;

    for (;;) {
      if (termed === undefined && (limited || interrupts.signal() !== undefined)) termed = Date.now();
      if (termed === undefined && end !== undefined) break;
      if (termed !== undefined && ((end !== undefined && !groupAlive(group)) || Date.now() >= termed + grace)) break;
      await Promise.race([ended, pause(200)]);
    }
    if (termed !== undefined) {
      const bound = Date.now() + afterKill;

      if (groupAlive(group)) signalGroup(group, "SIGKILL");
      while ((end === undefined || groupAlive(group)) && Date.now() < bound) await Promise.race([ended, pause(100)]);
    }
    return end === undefined
      ? { status: null, signal: null, limit: limited, error: "the process did not end after KILL" }
      : { ...end, limit: limited };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    release();
  }
}

// Appends what a part of a run took to the records of a walk, which the report writes under "Measured" (F7). A measure
// that cannot be written is said and lost: it is no check, and it ends nothing.
export function recordMeasure(folder: string, cluster: WalkCluster, measure: WalkRecord, paths: MachinePaths): void {
  try {
    mkdirSync(folder, { recursive: true });
    appendFileSync(join(folder, `${cluster}.records.jsonl`), `${cleanLine(JSON.stringify(measure), paths)}\n`);
  } catch (error) {
    console.error(`A measure was not written: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// The lines of a file of JSON lines, those that parse.
export function jsonLines<T>(file: string): T[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => line.trim() !== "")
    .flatMap((line) => {
      try {
        return [JSON.parse(line) as T];
      } catch {
        return [];
      }
    });
}

// The sessions of a walk: the cluster, whether the run left out the sessions of the views, the variables of every
// session, the folder of the theme, the checkout that they run in, the invocation of Vitest of one file, the limit of
// the walk, and the paths of the machine that no line holds.
export interface SessionsRun {
  readonly cluster: WalkCluster;
  readonly walkOnly: boolean;
  readonly env: Record<string, string>;
  readonly folder: string;
  readonly cwd: string;
  readonly invocation: (file: string) => readonly [string, readonly string[]];
  readonly limit: number;
  readonly paths: MachinePaths;
}

// Runs the sessions of a walk, one file in each invocation of Vitest, with the reporter of the pass, whose lines it
// writes cleaned in the folder of the theme, and closes the file of the sessions with the sessions that it ran (P2,
// P13, P16). Each invocation is awaited, so that a signal is handled as it comes: the invocation that runs is ended
// with its group, and no session starts after it; each that the signal cut or left out is recorded as such.
export async function runSessions(run: SessionsRun, interrupts: Interrupts): Promise<void> {
  const lines = run.env.TEST_PRE_REVIEW_SESSIONS;
  const sessions = sessionsOf(run.cluster, run.walkOnly);
  const deadline = Date.now() + run.limit;

  // The file of the reporter starts empty for each walk, so that no line of another walk reaches its folder (P13).
  writeFileSync(lines, "");

  const ended: SessionEnd[] = [];

  for (const file of sessions) {
    const before = interrupts.signal();

    if (before !== undefined) {
      ended.push({ file, status: null, signal: null, limit: false, interrupted: before });
      continue;
    }

    const left = deadline - Date.now();

    // A session that the limit of the walk leaves out is recorded as one that reached it (P2, P16).
    if (left <= 0) {
      ended.push({ file, status: null, signal: null, limit: true });
      continue;
    }

    const from = Date.now();
    const [command, args] = run.invocation(file);
    const end = await runChild(command, args, { cwd: run.cwd, env: run.env, limit: left }, interrupts);
    const cut = interrupts.signal();

    ended.push({
      file,
      status: end.status,
      signal: end.signal,
      limit: end.limit,
      ...(cut !== undefined && end.status !== 0 ? { interrupted: cut } : {}),
    });
    recordMeasure(run.folder, run.cluster, measureOf(`${file}, its invocation of Vitest`, from, Date.now()), run.paths);
  }
  for (const line of jsonLines<SessionLine>(lines).filter((each) => !sessions.slice(0, 1).includes(each.file))) {
    appendFileSync(
      join(run.folder, `${run.cluster}.sessions.jsonl`),
      `${cleanLine(JSON.stringify(line), run.paths)}\n`,
    );
  }

  appendFileSync(
    join(run.folder, `${run.cluster}.sessions.jsonl`),
    `${JSON.stringify(sessionsClosing(sessions, ended))}\n`,
  );
}

// The line of `run.jsonl` that says that a run was interrupted, by which signal, and the walks that it asked and left
// before they started, which no folder then holds (P13, P16).
export interface RunInterrupted {
  readonly interrupted: string;
  readonly at: string;
  readonly left?: readonly string[];
}

// What an interrupted run leaves in its folder, so that the report that the third form writes from it is the one that
// the command wrote (P13, P16): each walk that it started and whose records have no closing line gets one that says
// that the run was interrupted, by which signal, so that it reads as interrupted and not as cut; and the line of the run
// says the signal and names the walks that the run asked and did not start, so that they read as interrupted too. The
// signal belongs to those walks alone: a walk of another folder, or one of this folder that ended before it, keeps what
// it recorded.
export function recordInterruption(
  output: string,
  signal: NodeJS.Signals,
  started: readonly { readonly folder: string; readonly cluster: WalkCluster; readonly started: string }[],
  paths: MachinePaths,
  left: readonly string[] = [],
): void {
  const at = new Date().toISOString();

  for (const walk of started) {
    const records = join(walk.folder, `${walk.cluster}.records.jsonl`);

    if (jsonLines<WalkRecord>(records).some((record) => record.type === "end")) continue;

    const end: WalkRecord = { type: "end", how: "interrupted", signal, started: walk.started, ended: at };

    mkdirSync(walk.folder, { recursive: true });
    appendFileSync(records, `${cleanLine(JSON.stringify(end), paths)}\n`);
  }
  mkdirSync(output, { recursive: true });
  appendFileSync(
    join(output, "run.jsonl"),
    `${JSON.stringify({ interrupted: signal, at, ...(left.length === 0 ? {} : { left }) } satisfies RunInterrupted)}\n`,
  );
}

// The line of `run.jsonl` that says what failed in the environment of a run outside a walk, such as a process that the
// end of the application left, which the command writes to its folder as it finds it, so that the third form reads it
// and gives the exit that the command gave, a signal or not (P2, P16).
export interface RunEnvironment {
  readonly environment: string;
}

export function recordEnvironment(output: string, problems: readonly string[], paths: MachinePaths): void {
  if (problems.length === 0) return;
  mkdirSync(output, { recursive: true });
  appendFileSync(
    join(output, "run.jsonl"),
    problems
      .map((problem) => `${cleanLine(JSON.stringify({ environment: problem } satisfies RunEnvironment), paths)}\n`)
      .join(""),
  );
}

// The walks of the folders of a run, each a folder of a theme with the records of a cluster, what each recorded of its
// run as it started, the signal that interrupted the run, if one did, and the walks that it left before they started,
// each with that signal, read from the folder of the run that it interrupted (P13, P14, P16). A walk with no line of its
// run takes no commit, which the report refuses.
export function walksOf(
  folders: readonly string[],
  walkOnly: boolean,
): { walks: Walk[]; runs: WalkRun[]; interrupted?: string; left: Record<string, string>; environment: string[] } {
  const walks = new Map<string, { walk: Walk; run?: WalkRun }>();
  let interrupted: string | undefined;
  const left: Record<string, string> = {};
  const environment: string[] = [];

  for (const [index, folder] of folders.entries()) {
    const lines = jsonLines<WalkRun | RunInterrupted | RunEnvironment>(join(folder, "run.jsonl"));
    const runs = lines.filter((line): line is WalkRun => "walk" in line);

    environment.push(...lines.flatMap((line) => ("environment" in line ? [line.environment] : [])));

    for (const line of lines.filter((each): each is RunInterrupted => "interrupted" in each)) {
      interrupted ??= line.interrupted;
      for (const name of line.left ?? []) left[name] ??= line.interrupted;
    }
    for (const theme of readdirSync(folder, { withFileTypes: true }).filter((each) => each.isDirectory())) {
      for (const cluster of ["definitions", "demo"] as const) {
        const records = jsonLines<WalkRecord>(join(folder, theme.name, `${cluster}.records.jsonl`));

        if (records.length === 0) continue;

        const key = `${theme.name} ${cluster}`;
        // The last line of the walk, that of its last start in the folder, with the index of the folder (P14).
        const last = runs.filter((each) => each.walk === key).at(-1);
        const run = last === undefined ? undefined : { ...last, folder: index };
        const walk: Walk = {
          theme: theme.name,
          cluster,
          commit: run?.commit ?? "no commit recorded",
          records,
          // The lines of its sessions, and those that it is expected to have run (`walkSessionsOf`).
          ...walkSessionsOf(
            cluster,
            walkOnly,
            jsonLines<SessionLine | SessionsEnd>(join(folder, theme.name, `${cluster}.sessions.jsonl`)),
          ),
          // The time at which the walk started, from the line of its run, which a walk cut before its closing line has.
          started: run?.started ?? records.find((record) => record.type === "end")?.started ?? "",
        };
        const before = walks.get(key);

        // The walk that started later replaces the other whole (P16).
        if (before === undefined || before.walk.started < walk.started) walks.set(key, { walk, run });
      }
    }
  }
  return {
    walks: [...walks.values()].map((each) => each.walk),
    runs: [...walks.values()].flatMap((each) => (each.run === undefined ? [] : [each.run])),
    ...(interrupted === undefined ? {} : { interrupted }),
    // A walk that a folder holds was started, whatever another folder says of it.
    left: Object.fromEntries(Object.entries(left).filter(([name]) => !walks.has(name))),
    environment,
  };
}

// Every screenshot of the folders of a run: each PNG file of the folder of each theme, those of the sessions of P8
// included, in the order of the themes and of the names, each with its size read from the first bytes of its file and
// the digest of its bytes, which tells the files that are the same picture (P12, P14).
export function screenshotsOf(folders: readonly string[]): Screenshot[] {
  return folders.flatMap((folder) =>
    readdirSync(folder, { withFileTypes: true })
      .filter((each) => each.isDirectory())
      .map((each) => each.name)
      .sort()
      .flatMap((theme) =>
        readdirSync(join(folder, theme))
          .filter((file) => file.endsWith(".png"))
          .sort()
          .map((file): Screenshot => {
            const bytes = readFileSync(join(folder, theme, file));
            const size = pngSize(bytes.subarray(0, 24));
            const digest = createHash("sha256").update(bytes).digest("hex");

            return size === undefined ? { theme, file, digest } : { theme, file, size, digest };
          }),
      ),
  );
}

// What a report judges its folders against: the walks that the run asked, why it asked less than the full pass,
// whether by request, the clusters that it could not bring up, the sizes of each walk, whether it left out the sessions
// of the views, and what failed in its environment outside a walk (P14, P16).
export interface ReportRun {
  readonly asked: readonly string[];
  readonly narrowed: readonly string[];
  readonly byRequest?: boolean;
  readonly notUp?: Readonly<Record<string, string>>;
  readonly sizes: Readonly<Record<string, Sizes>>;
  readonly walkOnly: boolean;
  readonly environment: readonly string[];
}

// The checkout that the report reads: its commit, the version of its package, the specs of its milestone, the paths of
// the machine that no line holds, and the release of Cluster API of its pins with its providers.
export interface ReportCheckout {
  readonly commit: string;
  readonly version: string;
  readonly milestone: string;
  readonly specs: readonly SpecText[];
  readonly paths: MachinePaths;
  readonly clusterApi?: RunFacts["clusterApi"];
}

// The report of the folders of a run and its exit (P14, P16), the same from the command and from the third form, since
// both read the walks and the interruption from the folders. Walks of another commit than that of the checkout, or with
// no line of their run, are refused, since the report reads the specs and the catalog of the checkout (P13).
export function reportOfRun(
  folders: readonly string[],
  run: ReportRun,
  checkout: ReportCheckout,
): { readonly text: string; readonly exit: Exit; readonly refused?: string } {
  const { walks, runs, interrupted, left, environment } = walksOf(folders, run.walkOnly);
  const recorded = factsOfRuns(runs, checkout.commit);
  const noRun = walks.filter((walk) => !runs.some((each) => each.walk === `${walk.theme} ${walk.cluster}`));

  if (recorded.problems.length > 0 || noRun.length > 0) {
    throw new ArgumentRefusal(
      [
        ...recorded.problems,
        ...noRun.map((walk) => `The walk ${walk.theme} ${walk.cluster} recorded no line of its run, and so no commit`),
      ].join("; "),
    );
  }

  const facts: RunFacts = {
    milestone: checkout.milestone,
    extension: { version: checkout.version, commit: checkout.commit, clean: recorded.clean },
    built: recorded.built,
    freelens: recorded.freelens,
    ...(recorded.attached === undefined ? {} : { attached: recorded.attached }),
    // What each walk recorded of its run, which the head says by walk when they differ (P14).
    walkRuns: runs,
    ...(checkout.clusterApi === undefined ? {} : { clusterApi: checkout.clusterApi }),
    // What failed outside a walk: what the run wrote to its folders, and what the caller adds.
    environment: [...environment, ...run.environment],
    themes: [...new Set(walks.map((each) => each.theme))],
    sizes: Object.fromEntries(
      walks.map((each) => [`${each.theme} ${each.cluster}`, run.sizes[`${each.theme} ${each.cluster}`] ?? "not asked"]),
    ),
    sizesAsked: run.sizes,
    ...(run.notUp === undefined ? {} : { notUp: run.notUp }),
    asked: run.asked,
    narrowed: run.narrowed,
    ...(run.byRequest === true ? { byRequest: true } : {}),
    walkOnly: run.walkOnly,
    ...(interrupted === undefined ? {} : { interrupted }),
    ...(Object.keys(left).length === 0 ? {} : { left }),
    screenshots: screenshotsOf(folders),
  };

  return writeReport(facts, walks, checkout.specs, checkout.paths);
}

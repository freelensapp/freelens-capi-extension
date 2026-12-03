/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The command of the pass before a milestone review, `pnpm pre-review` (SPEC-0007, P2), in its three forms: the pass on
// a workstation, which owns the application and starts it once for each theme; one walk against an application that
// whoever started it named, for the workflow of the pass; and the report of the folders of several walks. What it decides
// is in `pre-review-command.mts`, the report in `pre-review-report.mts`, as functions with no effect, which their unit
// cases try; this entry acts: it reads the checkouts, builds, starts and ends Freelens dev, runs the sessions one file in
// each invocation of Vitest with the reporter of the pass, and writes the report. It writes to no cluster: the fixtures
// are applied through the scripts, which check their target ("Safety").

import { spawn, spawnSync } from "node:child_process";
import {
  appendFileSync,
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, platform, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { openDefinitions, openRealProject } from "./commands.mts";
import {
  ArgumentRefusal,
  descendantsOf,
  endedBeforeProblems,
  INTERRUPTS,
  interruptOf,
  kindClusterOf,
  leftProblems,
  listingOf,
  MILESTONE,
  mainLogProblems,
  measureOf,
  narrowedBy,
  newOutputProblems,
  newXvfbFolder,
  outputProblems,
  PASS_ENDPOINT,
  parseArguments,
  plantedVariables,
  profileOf,
  profileProblems,
  profileTakenProblems,
  realFolderOf,
  realPathOf,
  reportRunOf,
  runFolderOf,
  sessionEnvironment,
  sessionsClosing,
  sessionsOf,
  signalsGroup,
  spawnErrorOf,
  startEnvironment,
  stillThere,
  themeFolder,
  walkSettingOf,
  walkSizes,
} from "./pre-review-command.mts";
import { cleanLine, factsOfRuns, writeReport } from "./pre-review-report.mts";
import { stateFolder } from "./state.mts";
import type { ChildProcess } from "node:child_process";

import type { WalkCluster } from "./pre-review-catalog.mts";
import type { Arguments, Sizes, WalkPlace } from "./pre-review-command.mts";
import type { RunFacts, SessionEnd, SessionsEnd, SpecText, Walk, WalkRecord, WalkRun } from "./pre-review-report.mts";
import type { SessionLine } from "./pre-review-reporter.mts";

const ROOT = resolve(import.meta.dirname, "..", "..");
// The reporter of the pass, by its absolute path, which Vitest loads as it is given (P16).
const REPORTER = fileURLToPath(new URL("./pre-review-reporter.mts", import.meta.url));
const ENDPOINT = PASS_ENDPOINT;
// The paths of the machine that no line of a folder holds, and those that their links reach, such as the temporary
// directory of macOS under `/private`; the checkout of Freelens once a form names it (P13).
const MACHINE = {
  checkout: ROOT,
  home: homedir(),
  temporary: tmpdir(),
  freelens: undefined as string | undefined,
  links: Object.fromEntries(
    (
      [
        [ROOT, "<checkout>"],
        [homedir(), "<home>"],
        [tmpdir(), "<temporary>"],
      ] as const
    ).flatMap(([path, word]) => {
      try {
        const real = realpathSync(path);

        return real === path ? [] : [[real, word]];
      } catch {
        return [];
      }
    }),
  ),
};
// The ceilings of P2, taken from the workflows until the runs give their own (F7).
const START_LIMIT = 15 * 60 * 1000;
const SESSION_LIMITS: Readonly<Record<WalkCluster, number>> = { definitions: 25 * 60 * 1000, demo: 40 * 60 * 1000 };

// A failure of the environment of the command: exit 2, with what failed (P16).
class EnvironmentStop extends Error {
  name = "EnvironmentStop";
}

function git(args: string[], cwd = ROOT): string {
  const result = spawnSync("git", ["--no-optional-locks", ...args], { cwd, encoding: "utf8" });

  return result.status === 0 ? result.stdout.trim() : "";
}

// The real path of a folder, through its links and as the file system names it, for the refusals of the output folder
// (P13).
function realOf(folder: string): string {
  return realFolderOf(folder, realPathOf);
}

async function answers(endpoint: string): Promise<boolean> {
  try {
    return (await fetch(`${endpoint}/json/version`, { signal: AbortSignal.timeout(2000) })).ok;
  } catch {
    return false;
  }
}

async function pause(milliseconds: number): Promise<void> {
  await new Promise((done) => setTimeout(done, milliseconds));
}

// The version, the tag and the commit of a checkout of Freelens, and whether the commit is that of the tag `v2.1.0` (P14).
function freelensFacts(folder: string): RunFacts["freelens"] {
  const version = (JSON.parse(readFileSync(join(folder, "freelens", "package.json"), "utf8")) as { version: string })
    .version;
  const commit = git(["rev-parse", "HEAD"], folder);
  const tag = git(["describe", "--tags", "--exact-match", "HEAD"], folder) || undefined;

  return { version, tag, commit, v210: commit !== "" && commit === git(["rev-list", "-n", "1", "v2.1.0"], folder) };
}

// Whether a cluster of the walk is up, read through the scripts, which check their target and release their lock: the
// demo with its providers at the pins and its two Clusters, as `pnpm demo:up` checks them (P2).
async function clusterUp(cluster: WalkCluster): Promise<string | undefined> {
  try {
    if (cluster === "definitions") {
      (await openDefinitions()).close();
      return undefined;
    }

    const project = await openRealProject();

    try {
      const names = project
        .kubectl([
          "get",
          "clusters.cluster.x-k8s.io",
          "--all-namespaces",
          "--output",
          "jsonpath={.items[*].metadata.name}",
        ])
        .split(/\s+/);

      return ["freelens-capi-md", "freelens-capi-mp"].every((name) => names.includes(name))
        ? undefined
        : "the demo cluster does not hold its two Clusters: Run `pnpm demo:up`";
    } finally {
      project.close();
    }
  } catch (error) {
    const command = cluster === "demo" ? "pnpm demo:up" : "pnpm e2e:cluster:up:definitions";

    return `${error instanceof Error ? error.message : String(error)}: Run \`${command}\``;
  }
}

// The user data directory that the application took, read in its root frame, which has Node (F11).
async function userDataOf(endpoint: string): Promise<string | undefined> {
  const browser = await chromium.connectOverCDP(endpoint);

  try {
    for (let tries = 0; tries < 120; tries++) {
      const page = browser
        .contexts()
        .flatMap((context) => context.pages())
        .find((each) => URL.canParse(each.url()) && new URL(each.url()).hostname === "renderer.freelens.app");

      if (page !== undefined) {
        return await page.evaluate(async () => {
          const electron = require("electron") as {
            ipcRenderer: { invoke(channel: string): Promise<{ userData: string }> };
          };

          return (await electron.ipcRenderer.invoke("app-paths")).userData;
        });
      }
      await pause(500);
    }
    return undefined;
  } finally {
    await browser.close();
  }
}

// The lines of a file of JSON lines, those that parse.
function jsonLines<T>(file: string): T[] {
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

// Appends what a part of the run took to the records of a walk, which the report writes under "Measured" (F7). A measure
// that cannot be written is said and lost: it is no check, and it ends nothing.
function recordMeasure(folder: string, cluster: WalkCluster, measure: WalkRecord): void {
  try {
    mkdirSync(folder, { recursive: true });
    appendFileSync(join(folder, `${cluster}.records.jsonl`), `${cleanLine(JSON.stringify(measure), MACHINE)}\n`);
  } catch (error) {
    console.error(`A measure was not written: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// Runs the sessions of a walk, one file in each invocation of Vitest, with the reporter of the pass, whose lines it
// writes cleaned in the folder of the theme, and closes the file of the sessions with the sessions that it ran (P2,
// P13, P16).
function runSessions(cluster: WalkCluster, walkOnly: boolean, env: Record<string, string>, folder: string): void {
  const config =
    cluster === "definitions" ? "vitest.integration.config.ts" : "vitest.integration-real-project.config.ts";
  const lines = env.TEST_PRE_REVIEW_SESSIONS;
  const sessions = sessionsOf(cluster, walkOnly);
  const deadline = Date.now() + SESSION_LIMITS[cluster];

  // The file of the reporter starts empty for each walk, so that no line of another walk reaches its folder (P13).
  writeFileSync(lines, "");

  const ended: SessionEnd[] = [];

  for (const file of sessions) {
    const left = deadline - Date.now();

    // A session that the limit of the walk leaves out is recorded as one that reached it (P2, P16).
    if (left <= 0) {
      ended.push({ file, status: null, signal: null, limit: true });
      continue;
    }

    const from = Date.now();
    const result = spawnSync(
      "pnpm",
      ["exec", "vitest", "run", "--config", config, file, `--reporter=${REPORTER}`, "--reporter=default"],
      { cwd: ROOT, env, stdio: "inherit", timeout: left },
    );

    ended.push({
      file,
      status: result.status,
      signal: result.signal,
      limit: (result.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT",
    });
    recordMeasure(folder, cluster, measureOf(`${file}, its invocation of Vitest`, from, Date.now()));
  }
  for (const line of jsonLines<SessionLine>(lines).filter((each) => !sessions.slice(0, 1).includes(each.file))) {
    appendFileSync(join(folder, `${cluster}.sessions.jsonl`), `${cleanLine(JSON.stringify(line), MACHINE)}\n`);
  }

  appendFileSync(join(folder, `${cluster}.sessions.jsonl`), `${JSON.stringify(sessionsClosing(sessions, ended))}\n`);
}

// The walks of the folders of a run, each a folder of a theme with the records of a cluster, and what each recorded of
// its run as it started (P13, P14). A walk with no line of its run takes no commit, which the report refuses.
function walksOf(folders: readonly string[], walkOnly: boolean): { walks: Walk[]; runs: WalkRun[] } {
  const walks = new Map<string, { walk: Walk; run?: WalkRun }>();

  for (const folder of folders) {
    const runs = jsonLines<WalkRun>(join(folder, "run.jsonl"));

    for (const theme of readdirSync(folder, { withFileTypes: true }).filter((each) => each.isDirectory())) {
      for (const cluster of ["definitions", "demo"] as const) {
        const records = jsonLines<WalkRecord>(join(folder, theme.name, `${cluster}.records.jsonl`));

        if (records.length === 0) continue;

        const key = `${theme.name} ${cluster}`;
        // The last line of the walk, that of its last start in the folder.
        const run = runs.filter((each) => each.walk === key).at(-1);
        const sessions = jsonLines<SessionLine | SessionsEnd>(join(folder, theme.name, `${cluster}.sessions.jsonl`));
        const walk: Walk = {
          theme: theme.name,
          cluster,
          commit: run?.commit ?? "no commit recorded",
          records,
          sessions: sessions.filter((line): line is SessionLine => !("type" in line)),
          sessionsEnd: sessions.find((line): line is SessionsEnd => "type" in line && line.type === "end"),
          // The sessions of P8 that the order of P2 gives the walk in the run that the report judges, none with
          // `--walk-only` (P14): in the third form those of the walks that the run asked, whatever the closing line of
          // their file says the command ran, so that a walk whose sessions were left out of a run that asked them has
          // no line of them, a failure of the environment.
          expectedSessions: sessionsOf(cluster, walkOnly).slice(1),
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
  };
}

function specsOf(): SpecText[] {
  const folder = join(ROOT, "docs", "specs");

  return readdirSync(folder)
    .filter((file) => /^SPEC-\d{4}-.*\.md$/.test(file))
    .sort()
    .map((file) => ({ file: `docs/specs/${file}`, text: readFileSync(join(folder, file), "utf8") }));
}

// What the start of Freelens dev made: its child process, the error of its spawn if it failed, the folders of
// `xvfb-run` before it, and the folder of `xvfb-run` that it made, once read (P2; F6).
interface Started {
  readonly child: ChildProcess;
  readonly pid: number;
  readonly spawnError: () => string | undefined;
  readonly xvfbBefore: readonly string[];
  xvfbFolder?: string;
}

// Starts Freelens dev from its checkout with a profile, in a session and a process group of its own, on Linux under
// `xvfb-run -a`, its output in the main log, with `TURBO_LOG_ORDER=stream` (P2; F6). The caller holds what it gives
// from the spawn on, and ends it whatever comes after.
function spawnFreelens(freelens: string, profile: string, mainLog: string): Started {
  const xvfbBefore = readdirSync(tmpdir()).filter((name) => name.startsWith("xvfb-run."));
  const output = openSync(mainLog, "a");
  const linux = platform() === "linux";
  const child = spawn(linux ? "xvfb-run" : "pnpm", linux ? ["-a", "pnpm", "dev"] : ["dev"], {
    cwd: freelens,
    env: startEnvironment(process.env, profile),
    detached: true,
    stdio: ["ignore", output, output],
  });
  const spawnError = spawnErrorOf(child);

  closeSync(output);
  child.unref();
  return { child, pid: child.pid ?? 0, spawnError, xvfbBefore };
}

// Waits for the endpoint of the application that a start made, within the limit of a start, and checks its main log
// (P2; F6).
async function waitForStart(started: Started, mainLog: string): Promise<void> {
  const linux = platform() === "linux";
  const deadline = Date.now() + START_LIMIT;

  while (!(await answers(ENDPOINT))) {
    const failed = started.spawnError();

    // A spawn that failed started nothing: a failure of the environment, which the `try` of the theme ends (P16).
    if (failed !== undefined) throw new EnvironmentStop(`Freelens dev could not be started: ${failed}`);
    if (started.child.exitCode !== null || Date.now() > deadline) {
      throw new EnvironmentStop(
        linux
          ? "Freelens dev did not start; on Linux its sandbox helper must be setuid root: sudo chown root:root and sudo chmod 4755 on node_modules/electron/dist/chrome-sandbox of the checkout"
          : "Freelens dev did not start",
      );
    }
    await pause(5000);
  }

  // The folder of `xvfb-run` that the start made, read once its endpoint answers, so that the end removes that folder
  // alone and never one that another process made meanwhile (P2).
  if (linux) {
    const made = newXvfbFolder(
      started.xvfbBefore,
      readdirSync(tmpdir()).filter((name) => name.startsWith("xvfb-run.")),
    );

    started.xvfbFolder = made.folder;
    if (made.note !== undefined) console.log(made.note);
  }

  const problems = mainLogProblems(readFileSync(mainLog, "utf8"));

  if (problems.length > 0) throw new EnvironmentStop(problems.join("; "));
}

// Ends Freelens dev (P2; F6): `TERM` to its process group, then a wait, within a minute, until no process of its session
// is left, read with `pgrep -s` on Linux, and on macOS until none of the descendants recorded before the end; then the
// endpoint must not answer. The folder of `xvfb-run` that its start made is removed by name. What is left is a failure
// of the environment, which it names.
async function endFreelens(started: Started): Promise<string[]> {
  const { pid } = started;

  // With no id of the start, `pgrep -s 0` would read the session of the command itself; a spawn that failed started
  // nothing, which the failure of its start says already.
  if (pid <= 0) {
    return started.spawnError() === undefined
      ? ["The start of the application gave no process id, so its end could not be read"]
      : [];
  }

  const linux = platform() === "linux";
  // What the end could not do, each said once: nothing before the TERM throws, so that the TERM is sent while the
  // process that the command started is alive and the profile is removed whatever fails (P2).
  const problems = new Set<string>();
  const read = (command: string, args: readonly string[]): string => {
    const listed = listingOf(command, spawnSync(command, args, { encoding: "utf8" }));

    if (listed.problem !== undefined) problems.add(listed.problem);
    return listed.text;
  };
  const listing = () => read("ps", ["-A", "-o", "pid=", "-o", "ppid="]);
  // The processes of the start, recorded only while the process that the command started is alive, when its id still
  // names its session and its group: on Linux those of its session, on macOS its descendants (F6).
  const alive = started.child.exitCode === null && started.child.signalCode === null;
  const session = () =>
    read("pgrep", ["-s", String(pid)])
      .split("\n")
      .filter((line) => line.trim() !== "")
      .map(Number);
  const recorded = alive ? [pid, ...(linux ? session() : descendantsOf(listing(), pid))] : [];
  const leftNow = () => stillThere(recorded, listing());

  // Never a group of id 0, which is that of the command itself, and never a group whose leader is gone.
  if (signalsGroup(alive, pid)) {
    try {
      process.kill(-pid, "SIGTERM");
    } catch {
      // The group is gone already.
    }
  }

  const deadline = Date.now() + 60 * 1000;

  while (leftNow().length > 0 && Date.now() < deadline) await pause(1000);

  for (const problem of [...endedBeforeProblems(alive), ...leftProblems(leftNow())]) problems.add(problem);
  if (await answers(ENDPOINT)) problems.add(`Something still answers on ${ENDPOINT} after the end`);
  if (started.xvfbFolder !== undefined) {
    try {
      rmSync(join(tmpdir(), started.xvfbFolder), { recursive: true, force: true });
    } catch (error) {
      problems.add(
        `The folder ${started.xvfbFolder} of xvfb-run could not be removed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  console.log(`The end of the application recorded ${recorded.length} processes of its start`);
  return [...problems];
}

// The first form: the pass on a workstation (P2).
async function pass(args: Extract<Arguments, { form: "pass" }>): Promise<number> {
  const freelens = resolve(args.freelens ?? join(ROOT, "freelens"));

  if (!existsSync(join(freelens, "freelens", "package.json"))) {
    throw new EnvironmentStop(`No checkout of Freelens at ${freelens}: give it with --freelens`);
  }

  const facts = freelensFacts(freelens);

  MACHINE.freelens = freelens;

  if (!/^2\.\d+\.\d+/.test(facts.version) || Number(facts.version.split(".")[1]) < 1) {
    throw new EnvironmentStop(`Freelens ${facts.version} is not one that engines.freelens admits, ^2.1.0`);
  }
  if (await answers(ENDPOINT)) {
    throw new EnvironmentStop(
      `An application already answers on ${ENDPOINT}: the pass drives only one that it started`,
    );
  }

  const commit = git(["rev-parse", "HEAD"]);
  const clean = git(["status", "--porcelain"]) === "";
  const output = resolve(args.output ?? runFolderOf(process.env, homedir(), new Date(), commit));
  const refused = [
    ...outputProblems(realOf(output), realOf(ROOT), realOf(stateFolder(process.env, homedir()))),
    ...newOutputProblems(existsSync(output) ? readdirSync(output) : undefined),
  ];

  if (refused.length > 0) throw new ArgumentRefusal(refused.join("; "));

  const up = new Map<WalkCluster, string | undefined>();

  for (const cluster of args.clusters) up.set(cluster, await clusterUp(cluster));
  mkdirSync(output, { recursive: true });

  const building = Date.now();

  if (spawnSync("pnpm", ["build"], { cwd: ROOT, stdio: "inherit" }).status !== 0) {
    throw new EnvironmentStop("pnpm build failed");
  }

  const build = measureOf("the build of the extension, once for the run", building, Date.now());

  const environment: string[] = [];

  for (const [index, theme] of args.themes.entries()) {
    const folder = join(output, themeFolder(theme));
    // The folder of the profile, made inside the `try` below, so that nothing leaves it behind, empty or not.
    let profile: string | undefined;
    const kubeconfigs = new Map<WalkCluster, string>();
    let started: Started | undefined;
    let failure: string | undefined;
    const begun = new Date().toISOString();
    // While the command holds the application that it started: a signal ends its group while its leader is alive,
    // removes the profile and ends the run as Incomplete, which the `finally` of the theme would not do (P2, P16).
    const interrupted = (signal: NodeJS.Signals) => {
      const held = started;
      const { group, exit } = interruptOf(
        held !== undefined && held.child.exitCode === null && held.child.signalCode === null,
        held?.pid ?? 0,
      );

      if (group !== undefined) {
        try {
          process.kill(group, "SIGTERM");
        } catch {
          // The group is gone already.
        }
      }
      if (profile !== undefined) rmSync(profile, { recursive: true, force: true });
      console.error(`Error: the run was interrupted by ${signal}: the application was ended and its profile removed`);
      process.exit(exit);
    };

    // The walk of the theme that the measures of the theme go to, the first that runs (F7).
    const first = args.clusters.find((each) => up.get(each) === undefined);

    if (index === 0 && first !== undefined) recordMeasure(folder, first, build);
    // Each walk of the theme records its run as the theme starts, so that one that the environment cuts has it too.
    for (const cluster of args.clusters.filter((each) => up.get(each) === undefined)) {
      const line: WalkRun = {
        walk: `${themeFolder(theme)} ${cluster}`,
        commit,
        clean,
        built: "built",
        freelens: facts,
        started: begun,
      };

      appendFileSync(join(output, "run.jsonl"), `${cleanLine(JSON.stringify(line), MACHINE)}\n`);
    }

    // From the profile on, whatever fails, the application that the start made is ended and the profile, with its
    // copies of the kubeconfigs, removed.
    try {
      // From the temporary directory as this process reads it, never resolved (H8).
      profile = mkdtempSync(join(tmpdir(), "freelens-capi-pre-review-"));

      const restricted = join(profile, "restricted");

      mkdirSync(folder, { recursive: true });
      mkdirSync(restricted, { mode: 0o700 });
      for (const cluster of args.clusters) {
        if (up.get(cluster) !== undefined) continue;

        const copy = join(profile, `${cluster}.kubeconfig`);

        copyFileSync(join(stateFolder(process.env, homedir()), kindClusterOf(cluster), "kubeconfig"), copy);
        kubeconfigs.set(cluster, copy);
      }

      const store = profileOf(profile, theme, [...kubeconfigs.values()], restricted);
      const problems = profileProblems(profile, tmpdir());

      if (problems.length > 0) throw new EnvironmentStop(problems.join("; "));
      mkdirSync(join(profile, "FreelensDev"), { recursive: true });
      writeFileSync(store.file, JSON.stringify(store.store));

      const mainLog = join(profile, "main.log");

      // Nothing answers on the endpoint before a start: what the end of a theme before left is not driven (P2).
      if (await answers(ENDPOINT)) {
        throw new EnvironmentStop(
          `An application answers on ${ENDPOINT} before the start of the theme ${themeFolder(theme)}`,
        );
      }
      const spawned = Date.now();

      started = spawnFreelens(freelens, profile, mainLog);
      for (const signal of INTERRUPTS) process.on(signal, interrupted);
      await waitForStart(started, mainLog);
      if (first !== undefined) {
        recordMeasure(
          folder,
          first,
          measureOf("the start of Freelens dev, from its spawn to its endpoint", spawned, Date.now()),
        );
      }

      const taken = profileTakenProblems(await userDataOf(ENDPOINT), profile);

      if (taken.length > 0) throw new EnvironmentStop(taken.join("; "));
      // The fixtures of every state, through the scripts, which check their target, once the application answers
      // (P6); an apply that fails is a failure of the environment.
      if (kubeconfigs.has("definitions")) {
        const applying = Date.now();

        if (
          spawnSync("node", ["e2e/scripts/environment.mts", "fixtures-up", "all"], { cwd: ROOT, stdio: "inherit" })
            .status !== 0
        ) {
          throw new EnvironmentStop("The apply of the fixtures of every state failed");
        }
        recordMeasure(
          folder,
          "definitions",
          measureOf("the apply of the fixtures of every state", applying, Date.now()),
        );
      }
      for (const cluster of args.clusters) {
        const kubeconfig = kubeconfigs.get(cluster);

        if (kubeconfig === undefined) continue;
        runWalk(args, {
          theme,
          cluster,
          sizes: walkSizes("pass", args.sizes, index),
          folder,
          profile,
          mainLog,
          kubeconfig,
          restricted,
          sessions: join(profile, `${cluster}.sessions.jsonl`),
        });
      }
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    } finally {
      // The profile, with its copies of the kubeconfigs, is removed in a `finally` of its own, whatever the end does.
      try {
        if (started !== undefined) {
          const ending = Date.now();

          environment.push(...(await endFreelens(started)));
          if (first !== undefined)
            recordMeasure(folder, first, measureOf("the end of the application", ending, Date.now()));
        }
      } finally {
        if (profile !== undefined) rmSync(profile, { recursive: true, force: true });
        for (const signal of INTERRUPTS) process.off(signal, interrupted);
      }
    }
    // A failure of the environment in a theme ends the run, and the report is written: each walk of the theme that has
    // no closing line gets one that says so, and the themes after it are not run (P2, P16).
    if (failure !== undefined) {
      let closed = 0;

      for (const cluster of args.clusters.filter((each) => up.get(each) === undefined)) {
        const records = join(folder, `${cluster}.records.jsonl`);

        if (jsonLines<WalkRecord>(records).some((record) => record.type === "end")) continue;

        const end: WalkRecord = {
          type: "end",
          how: "environment",
          failure,
          started: begun,
          ended: new Date().toISOString(),
        };

        mkdirSync(folder, { recursive: true });
        appendFileSync(records, `${cleanLine(JSON.stringify(end), MACHINE)}\n`);
        closed++;
      }
      // Said once: by the closing lines of the walks, or here when no walk got one.
      if (closed === 0) environment.push(`${themeFolder(theme)}: ${failure}`);
      break;
    }
  }

  const notUp = [...up]
    .filter(([, why]) => why !== undefined)
    .map(([cluster, why]) => `the walks of ${cluster} were not run: ${why}`);

  return report([output], {
    asked: args.themes.flatMap((theme) =>
      args.clusters
        .filter((cluster) => up.get(cluster) === undefined)
        .map((cluster) => `${themeFolder(theme)} ${cluster}`),
    ),
    narrowed: [...narrowedBy(args), ...notUp],
    // The sizes of each walk of the run, as it took them (P12).
    sizes: Object.fromEntries(
      args.themes.flatMap((theme, index) =>
        args.clusters.map(
          (cluster) => [`${themeFolder(theme)} ${cluster}`, walkSizes("pass", args.sizes, index)] as const,
        ),
      ),
    ),
    walkOnly: args.walkOnly,
    output,
    environment,
  });
}

// One walk of a theme and a cluster against the application of its form, the one that the first form started or the
// one that `--attach` names: the sessions of the cluster with their variables, the records of the walk appended in the
// folder of the theme (P2, P13).
function runWalk(args: Extract<Arguments, { form: "pass" | "walk" }>, place: WalkPlace): void {
  runSessions(place.cluster, args.walkOnly, sessionEnvironment(process.env, walkSettingOf(args, place)), place.folder);
}

// The second form: one walk against an application that the command did not start (P2).
async function walk(args: Extract<Arguments, { form: "walk" }>): Promise<number> {
  const mainLog = process.env.FREELENS_MAIN_LOG;

  if (mainLog === undefined || mainLog === "") {
    throw new ArgumentRefusal("A walk takes the main log in FREELENS_MAIN_LOG");
  }

  const output = resolve(args.output);
  // Every form refuses a folder inside the checkout or the state folder of the scripts (P13).
  const refused = outputProblems(realOf(output), realOf(ROOT), realOf(stateFolder(process.env, homedir())));

  if (refused.length > 0) throw new ArgumentRefusal(refused.join("; "));

  const folder = join(output, themeFolder(args.theme));
  const records = join(folder, `${args.cluster}.records.jsonl`);
  const started = new Date().toISOString();

  mkdirSync(folder, { recursive: true });

  // The run of the walk, with the application that it attached to and Freelens when `--freelens` names its checkout.
  if (args.freelens !== undefined) MACHINE.freelens = resolve(args.freelens);
  const line: WalkRun = {
    walk: `${themeFolder(args.theme)} ${args.cluster}`,
    commit: git(["rev-parse", "HEAD"]),
    clean: git(["status", "--porcelain"]) === "",
    built: "found",
    ...(args.freelens === undefined ? {} : { freelens: freelensFacts(resolve(args.freelens)) }),
    attached: args.attach,
    started,
  };

  appendFileSync(join(output, "run.jsonl"), `${cleanLine(JSON.stringify(line), MACHINE)}\n`);
  try {
    if (!(await answers(args.attach))) throw new EnvironmentStop(`Nothing answers on ${args.attach}`);

    const taken = profileTakenProblems(await userDataOf(args.attach), args.profile);

    if (taken.length > 0) throw new EnvironmentStop(taken.join("; "));

    const notUp = await clusterUp(args.cluster);

    if (notUp !== undefined) throw new EnvironmentStop(notUp);
  } catch (error) {
    // A walk that the environment kept from starting leaves records whose closing line says so, from which the third
    // form writes a report with every row not run (P16; "Seen failing").
    const failure: WalkRecord = {
      type: "end",
      how: "environment",
      failure: error instanceof Error ? error.message : String(error),
      started,
      ended: new Date().toISOString(),
    };

    appendFileSync(records, `${cleanLine(JSON.stringify(failure), MACHINE)}\n`);
    throw error;
  }
  const sizes = walkSizes("walk", args.sizes, 0);
  // The file of the reporter in a folder of the walk's own, never in the profile of an application that the command did
  // not start.
  const scratch = mkdtempSync(join(tmpdir(), "freelens-capi-pre-review-walk-"));

  try {
    runWalk(args, {
      theme: args.theme,
      cluster: args.cluster,
      sizes,
      folder,
      profile: args.profile,
      mainLog,
      kubeconfig: join(stateFolder(process.env, homedir()), kindClusterOf(args.cluster), "kubeconfig"),
      restricted: process.env.TEST_RESTRICTED_KUBECONFIG_FOLDER,
      sessions: join(scratch, `${args.cluster}.sessions.jsonl`),
    });
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }

  // The exit of the walk, judged on its one theme and its one cluster, as the report would judge them, with no report
  // written (P16): `--walk-only` and the size of 1280 alone narrow it, so it ends with 3 at best then.
  const commit = git(["rev-parse", "HEAD"]);
  const judged = writeReport(
    {
      milestone: MILESTONE,
      extension: { version: "", commit, clean: true },
      built: "found",
      freelens: { version: "", commit: "", v210: false },
      states: [],
      themes: [themeFolder(args.theme)],
      sizes: { [`${themeFolder(args.theme)} ${args.cluster}`]: sizes },
      sizesAsked: { [`${themeFolder(args.theme)} ${args.cluster}`]: sizes },
      asked: [`${themeFolder(args.theme)} ${args.cluster}`],
      narrowed: [
        ...(args.walkOnly ? ["--walk-only left out the sessions of the views"] : []),
        ...(sizes === "base" ? ["--sizes base: the walk took the size of 1280 alone"] : []),
      ],
    },
    walksOf([output], args.walkOnly).walks,
    [],
    MACHINE,
  );

  console.log(`The walk ends with ${judged.exit}`);
  return judged.exit;
}

// Writes the report of the folders of a run, prints its path and its first lines, and gives the exit of the run (P14,
// P16).
function report(
  folders: readonly string[],
  run: {
    asked: readonly string[];
    narrowed: readonly string[];
    byRequest?: boolean;
    sizes: Readonly<Record<string, Sizes>>;
    walkOnly: boolean;
    output: string;
    environment: readonly string[];
  },
): number {
  const commit = git(["rev-parse", "HEAD"]);
  const { walks, runs } = walksOf(folders, run.walkOnly);
  const recorded = factsOfRuns(runs, commit);
  const noRun = walks.filter((walk) => !runs.some((each) => each.walk === `${walk.theme} ${walk.cluster}`));

  // The report reads the specs and the catalog of the checkout: it takes walks of its commit alone (P13).
  if (recorded.problems.length > 0 || noRun.length > 0) {
    throw new ArgumentRefusal(
      [
        ...recorded.problems,
        ...noRun.map((walk) => `The walk ${walk.theme} ${walk.cluster} recorded no line of its run, and so no commit`),
      ].join("; "),
    );
  }

  const facts: RunFacts = {
    milestone: MILESTONE,
    extension: {
      version: (JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { version: string }).version,
      commit,
      clean: recorded.clean,
    },
    built: recorded.built,
    freelens: recorded.freelens,
    ...(recorded.attached === undefined ? {} : { attached: recorded.attached }),
    states: ["every state of the fixtures"],
    environment: run.environment,
    themes: [...new Set(walks.map((each) => each.theme))],
    sizes: Object.fromEntries(
      walks.map((each) => [`${each.theme} ${each.cluster}`, run.sizes[`${each.theme} ${each.cluster}`] ?? "not asked"]),
    ),
    sizesAsked: run.sizes,
    asked: run.asked,
    narrowed: run.narrowed,
    ...(run.byRequest === true ? { byRequest: true } : {}),
  };
  const written = writeReport(facts, walks, specsOf(), MACHINE);

  if (written.refused !== undefined) throw new EnvironmentStop(written.refused);

  const file = join(run.output, "report.md");

  // The folder of `--output` of the third form may be new, as it is in the last job of the workflow of the pass (P4).
  mkdirSync(run.output, { recursive: true });
  writeFileSync(file, written.text);
  console.log(`The report: ${file}`);
  console.log(written.text.split("\n").slice(0, 4).join("\n"));
  return written.exit;
}

async function main(argv: readonly string[]): Promise<number> {
  const planted = plantedVariables(process.env);

  if (planted.length > 0) throw new ArgumentRefusal(`The pass does not start with ${planted.join(", ")} set`);

  const args = parseArguments(argv);

  if (args.form === "pass") return pass(args);
  if (args.form === "walk") return walk(args);

  const refused = outputProblems(
    realOf(resolve(args.output ?? args.folders[0])),
    realOf(ROOT),
    realOf(stateFolder(process.env, homedir())),
  );

  if (refused.length > 0) throw new ArgumentRefusal(refused.join("; "));
  // The walks that the run asked, those of the full pass unless `--theme`, `--cluster` and `--walk-only` name them, as
  // the last job of the workflow of the pass gives them from the inputs of a dispatch (P4, P16).
  return report(args.folders, {
    ...reportRunOf(args),
    walkOnly: args.walkOnly,
    output: resolve(args.output ?? args.folders[0]),
    environment: [],
  });
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
}

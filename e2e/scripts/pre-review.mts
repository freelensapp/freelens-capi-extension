/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The command of the pass before a milestone review, `pnpm pre-review` (SPEC-0007, P2), in its three forms: the pass on
// a workstation, which owns the application and starts it once for each theme; one walk against an application that
// whoever started it named, on this machine or another; and the report of the folders of several walks. What it decides
// is in `pre-review-command.mts`, the report in `pre-review-report.mts`, as functions with no effect, which their unit
// cases try; what it runs that a case can call, the signals, its children each in a group of its own, the sessions of a
// walk and the report of the folders of a run, in `pre-review-run.mts`; this entry acts: it reads the checkouts,
// builds, starts and ends Freelens dev, runs the sessions one file in each invocation of Vitest with the reporter of
// the pass, and writes the report. It writes to no cluster: the fixtures are applied through the scripts, which check
// their target ("Safety").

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
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { openDefinitions, openRealProject } from "./commands.mts";
import { realProjectProviders } from "./manifests.mts";
import { readPins } from "./pins.mts";
import {
  ArgumentRefusal,
  descendantsOf,
  endedBeforeProblems,
  kindClusterOf,
  leftProblems,
  listingOf,
  MILESTONE,
  mainLogProblems,
  measureOf,
  newOutputProblems,
  newXvfbFolder,
  outputProblems,
  PASS_ENDPOINT,
  parseArguments,
  passRunOf,
  plantedVariables,
  profileOf,
  profileProblems,
  profileTakenProblems,
  realFolderOf,
  realPathOf,
  reportRunOf,
  runFolderOf,
  sessionEnvironment,
  signalsGroup,
  spawnErrorOf,
  startEnvironment,
  stillThere,
  themeFolder,
  walkSettingOf,
  walkSizes,
  writeReportFile,
} from "./pre-review-command.mts";
import { admitsFreelens, cleanLine, FREELENS_RELEASE, writeReport } from "./pre-review-report.mts";
import {
  APPLICATION_END,
  interruptsOf,
  jsonLines,
  recordEnvironment,
  recordInterruption,
  recordMeasure,
  reportOfRun,
  runChild,
  runSessions,
  walksOf,
} from "./pre-review-run.mts";
import { SET_STATES } from "./sets.mts";
import { stateFolder } from "./state.mts";
import type { ChildProcess } from "node:child_process";

import type { WalkCluster } from "./pre-review-catalog.mts";
import type { Arguments, WalkPlace } from "./pre-review-command.mts";
import type { RunFacts, SpecText, WalkRecord, WalkRun } from "./pre-review-report.mts";
import type { Interrupts, ReportRun } from "./pre-review-run.mts";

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
// The limits of P2, revised from the measures of three runs, the first form on a workstation with Linux and 16 CPUs at
// 55e2f0a and the first two runs of the pass on hosted runners (F7), each at least one and a half times the slowest of
// them: a start of Freelens dev, 15 minutes for at most 10 seconds; the build, 5 minutes for under a second on the
// workstation; the apply of the fixtures of every state, 10 minutes for 206 seconds at most; the sessions of a walk on
// the demo cluster, 40 minutes for 370 seconds at most (the walk 324, the two sessions of the real tier 17 and 29); and
// on the cluster of the definitions 70 minutes, with the apply of the fixtures between the two laps of the walk (P6;
// SPEC-0013, "Notes and deviations"). In the full runs of 2026-12-28 of the integration tests the walk, with that
// apply, took 965 to 1391 seconds and the restricted session 739 to 1341, and that of the two extensions took 35 in the
// one of the evening before: 2767 in the slowest, one and a half times which are 69 minutes (SPEC-0007, "Notes and
// deviations").
const START_LIMIT = 15 * 60 * 1000;
const BUILD_LIMIT = 5 * 60 * 1000;
const APPLY_LIMIT = 10 * 60 * 1000;
const SESSION_LIMITS: Readonly<Record<WalkCluster, number>> = { definitions: 70 * 60 * 1000, demo: 40 * 60 * 1000 };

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

// The version, the tag and the commit of a checkout of Freelens, and whether the commit is that of the tag of the
// release of the pass (P14).
function freelensFacts(folder: string): RunFacts["freelens"] {
  const version = (JSON.parse(readFileSync(join(folder, "freelens", "package.json"), "utf8")) as { version: string })
    .version;
  const commit = git(["rev-parse", "HEAD"], folder);
  const tag = git(["describe", "--tags", "--exact-match", "HEAD"], folder) || undefined;

  const released = git(["rev-list", "-n", "1", FREELENS_RELEASE], folder);

  return { version, tag, commit, atRelease: commit !== "" && commit === released };
}

// Freelens of a walk on the official package, by the version that the application says (SPEC-0027, P10).
function officialFacts(version = "unknown"): NonNullable<WalkRun["freelens"]> {
  return { version, commit: "unknown", atRelease: `v${version}` === FREELENS_RELEASE, official: true };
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

// What the application says of itself, read in its root frame, which has Node (F11): the user data directory that it took
// and its version.
async function applicationAt(endpoint: string): Promise<{ userData: string; version: string } | undefined> {
  const browser = await chromium.connectOverCDP(endpoint);

  try {
    for (let tries = 0; tries < 120; tries++) {
      const page = browser
        .contexts()
        .flatMap((context) => context.pages())
        .find((each) => URL.canParse(each.url()) && new URL(each.url()).hostname === "renderer.freelens.app");

      if (page !== undefined) {
        await page.waitForFunction(() => "FreelensExtensionApi" in globalThis);
        return await page.evaluate(async () => {
          const electron = require("electron") as {
            ipcRenderer: { invoke(channel: string): Promise<{ userData: string }> };
          };
          const { FreelensExtensionApi: api } = globalThis as unknown as {
            FreelensExtensionApi: { Common: { App: { version: string } } };
          };

          return {
            userData: (await electron.ipcRenderer.invoke("app-paths")).userData,
            version: api.Common.App.version,
          };
        });
      }
      await pause(500);
    }
    return undefined;
  } finally {
    await browser.close();
  }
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
  // Whether the folder of `xvfb-run` was read, by the wait for the start once its endpoint answered, or by the end.
  xvfbRead?: boolean;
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
// (P2; F6); a signal ends the wait, and the caller the theme.
async function waitForStart(started: Started, mainLog: string, interrupts: Interrupts): Promise<void> {
  const linux = platform() === "linux";
  const deadline = Date.now() + START_LIMIT;

  while (!(await answers(ENDPOINT))) {
    if (interrupts.signal() !== undefined) return;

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
    for (let waited = 0; waited < 5000 && interrupts.signal() === undefined; waited += 250) await pause(250);
  }

  // The folder of `xvfb-run` that the start made, read once its endpoint answers, so that the end removes that folder
  // alone and never one that another process made meanwhile (P2).
  if (linux) {
    const made = newXvfbFolder(
      started.xvfbBefore,
      readdirSync(tmpdir()).filter((name) => name.startsWith("xvfb-run.")),
    );

    started.xvfbFolder = made.folder;
    started.xvfbRead = true;
    if (made.note !== undefined) console.log(made.note);
  }

  const problems = mainLogProblems(readFileSync(mainLog, "utf8"));

  if (problems.length > 0) throw new EnvironmentStop(problems.join("; "));
}

// Ends Freelens dev (P2; F6): `TERM` to its process group, then a wait, within a minute (`APPLICATION_END`), until no
// process of its session is left, read with `pgrep -s` on Linux, and on macOS until none of the descendants recorded
// before the end; then the endpoint must not answer. The folder of `xvfb-run` that its start made is removed by name. What is left is a failure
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

  // The folder of `xvfb-run` of a start that a signal or a failure ended before its endpoint answered, read now, so that
  // the end removes it by its name as it removes that of any start: the one new since the start, or none (P2).
  if (linux && started.xvfbRead !== true) {
    const made = newXvfbFolder(
      started.xvfbBefore,
      readdirSync(tmpdir()).filter((name) => name.startsWith("xvfb-run.")),
    );

    started.xvfbFolder = made.folder;
    started.xvfbRead = true;
    if (made.note !== undefined) console.log(made.note);
  }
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

  const deadline = Date.now() + APPLICATION_END;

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

// The first form: the pass on a workstation (P2). The handlers of the signals hold for the whole run, whatever it runs.
async function pass(args: Extract<Arguments, { form: "pass" }>): Promise<number> {
  const interrupts = interruptsOf();

  try {
    return await passWith(args, interrupts);
  } finally {
    interrupts.dispose();
  }
}

// A part of the first form that a signal ended: the run starts nothing after it (P2, P16).
class Interruption extends Error {
  name = "Interruption";
}

async function passWith(args: Extract<Arguments, { form: "pass" }>, interrupts: Interrupts): Promise<number> {
  const freelens = resolve(args.freelens ?? join(ROOT, "freelens"));

  if (!existsSync(join(freelens, "freelens", "package.json"))) {
    throw new EnvironmentStop(`No checkout of Freelens at ${freelens}: give it with --freelens`);
  }

  const facts = freelensFacts(freelens);

  MACHINE.freelens = freelens;

  if (!admitsFreelens(facts.version)) {
    const engine = `^${FREELENS_RELEASE.slice(1)}`;

    throw new EnvironmentStop(`Freelens ${facts.version} is not one that engines.freelens admits, ${engine}`);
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
  // The build, awaited as every child of the command is, so that a signal is handled as it comes (P2).
  const built = await runChild("pnpm", ["build"], { cwd: ROOT, limit: BUILD_LIMIT }, interrupts);

  if (interrupts.signal() === undefined && built.limit) {
    throw new EnvironmentStop(`pnpm build reached its limit of ${BUILD_LIMIT / 60000} minutes`);
  }
  if (interrupts.signal() === undefined && built.status !== 0) throw new EnvironmentStop("pnpm build failed");

  const build = measureOf("the build of the extension, once for the run", building, Date.now());

  // The walks of the theme that runs, each with a line of its run, which a signal closes as interrupted (P13), and every
  // walk that the run started, so that a signal names those that it left before they started.
  let running: { folder: string; cluster: WalkCluster; started: string }[] = [];
  const walksBegun = new Set<string>();

  for (const [index, theme] of args.themes.entries()) {
    if (interrupts.signal() !== undefined) break;

    const folder = join(output, themeFolder(theme));
    // The folder of the profile, made inside the `try` below, so that nothing leaves it behind, empty or not.
    let profile: string | undefined;
    const kubeconfigs = new Map<WalkCluster, string>();
    let started: Started | undefined;
    let failure: string | undefined;
    const begun = new Date().toISOString();
    // A signal stops the theme after the part that it ended: the `finally` of the theme then ends the application as
    // its end does and removes the profile (P2, P16).
    const stopIfInterrupted = () => {
      if (interrupts.signal() !== undefined)
        throw new Interruption(`the run was interrupted by ${interrupts.signal()}`);
    };

    // The walk of the theme that the measures of the theme go to, the first that runs (F7).
    const first = args.clusters.find((each) => up.get(each) === undefined);

    if (index === 0 && first !== undefined) recordMeasure(folder, first, build, MACHINE);
    running = [];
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
      running.push({ folder, cluster, started: begun });
      walksBegun.add(line.walk);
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
      stopIfInterrupted();

      const spawned = Date.now();

      started = spawnFreelens(freelens, profile, mainLog);
      await waitForStart(started, mainLog, interrupts);
      stopIfInterrupted();
      if (first !== undefined) {
        recordMeasure(
          folder,
          first,
          measureOf("the start of Freelens dev, from its spawn to its endpoint", spawned, Date.now()),
          MACHINE,
        );
      }

      const taken = profileTakenProblems((await applicationAt(ENDPOINT))?.userData, profile);

      if (taken.length > 0) throw new EnvironmentStop(taken.join("; "));
      stopIfInterrupted();
      // The fixtures of every state, through the scripts, which check their target, once the application answers
      // (P6); an apply that fails is a failure of the environment.
      if (kubeconfigs.has("definitions")) {
        const applying = Date.now();
        const applied = await runChild(
          "node",
          ["e2e/scripts/environment.mts", "fixtures-up", "all"],
          { cwd: ROOT, limit: APPLY_LIMIT },
          interrupts,
        );

        stopIfInterrupted();
        if (applied.limit) {
          throw new EnvironmentStop(
            `The apply of the fixtures of every state reached its limit of ${APPLY_LIMIT / 60000} minutes`,
          );
        }
        if (applied.status !== 0) throw new EnvironmentStop("The apply of the fixtures of every state failed");
        recordMeasure(
          folder,
          "definitions",
          measureOf("the apply of the fixtures of every state", applying, Date.now()),
          MACHINE,
        );
        // The states that the command applied before the walk, which the head of the report says (P14).
        recordMeasure(
          folder,
          "definitions",
          { type: "applied", states: SET_STATES.map((state) => state.name) },
          MACHINE,
        );
      }
      for (const cluster of args.clusters) {
        const kubeconfig = kubeconfigs.get(cluster);

        if (kubeconfig === undefined) continue;
        stopIfInterrupted();
        await runWalk(
          args,
          {
            theme,
            cluster,
            sizes: walkSizes("pass", args.sizes, index),
            folder,
            profile,
            mainLog,
            kubeconfig,
            restricted,
            sessions: join(profile, `${cluster}.sessions.jsonl`),
          },
          interrupts,
        );
      }
    } catch (error) {
      // What a signal ended is no failure of the environment: the rows that it left are not run (P16).
      if (interrupts.signal() === undefined) failure = error instanceof Error ? error.message : String(error);
    } finally {
      // The profile, with its copies of the kubeconfigs, is removed in a `finally` of its own, whatever the end does.
      try {
        if (started !== undefined) {
          const ending = Date.now();

          // What the end could not do, written to the folder, which the third form reads too (P16).
          recordEnvironment(output, await endFreelens(started), MACHINE);
          if (first !== undefined)
            recordMeasure(folder, first, measureOf("the end of the application", ending, Date.now()), MACHINE);
        }
      } finally {
        if (profile !== undefined) rmSync(profile, { recursive: true, force: true });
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
      if (closed === 0) recordEnvironment(output, [`${themeFolder(theme)}: ${failure}`], MACHINE);
      break;
    }
  }

  const run = passRunOf(args, up, output);
  // A run that a signal interrupted: the walks of the theme that ran close as interrupted, and the line of the run says
  // the signal and names the walks that it left before they started, so that the third form writes from the folder the
  // report that the command writes (P13, P16).
  const signal = interrupts.signal();

  if (signal !== undefined) {
    recordInterruption(
      output,
      signal,
      running,
      MACHINE,
      run.asked.filter((name) => !walksBegun.has(name)),
    );
  }
  return report([output], run);
}

// One walk of a theme and a cluster against the application of its form, the one that the first form started or the
// one that `--attach` names: the sessions of the cluster with their variables, each invocation of Vitest awaited, the
// records of the walk appended in the folder of the theme (P2, P13).
async function runWalk(
  args: Extract<Arguments, { form: "pass" | "walk" }>,
  place: WalkPlace,
  interrupts: Interrupts,
): Promise<void> {
  const config =
    place.cluster === "definitions" ? "vitest.integration.config.ts" : "vitest.integration-real-project.config.ts";

  await runSessions(
    {
      cluster: place.cluster,
      walkOnly: args.walkOnly,
      env: sessionEnvironment(process.env, walkSettingOf(args, place)),
      folder: place.folder,
      cwd: ROOT,
      invocation: (file) => [
        "pnpm",
        ["exec", "vitest", "run", "--config", config, file, `--reporter=${REPORTER}`, "--reporter=default"],
      ],
      limit: SESSION_LIMITS[place.cluster],
      paths: MACHINE,
    },
    interrupts,
  );
}

// The second form: one walk against an application that the command did not start (P2), with the handlers of the
// signals for its whole length, as the first form has them.
async function walk(args: Extract<Arguments, { form: "walk" }>): Promise<number> {
  const interrupts = interruptsOf();

  try {
    return await walkWith(args, interrupts);
  } finally {
    interrupts.dispose();
  }
}

async function walkWith(args: Extract<Arguments, { form: "walk" }>, interrupts: Interrupts): Promise<number> {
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

  const answering = await answers(args.attach);
  const application = answering ? await applicationAt(args.attach) : undefined;

  // The run of the walk, with the application that it attached to, and Freelens: its checkout when `--freelens` names it,
  // and on the official package the version that the application says, with the extension that the sessions install.
  if (args.freelens !== undefined) MACHINE.freelens = resolve(args.freelens);
  const line: WalkRun = {
    walk: `${themeFolder(args.theme)} ${args.cluster}`,
    commit: git(["rev-parse", "HEAD"]),
    clean: git(["status", "--porcelain"]) === "",
    built: "found",
    ...(args.freelens === undefined ? {} : { freelens: freelensFacts(resolve(args.freelens)) }),
    ...(args.packaged === undefined
      ? {}
      : { freelens: officialFacts(application?.version), packaged: basename(args.packaged) }),
    attached: args.attach,
    started,
  };

  appendFileSync(join(output, "run.jsonl"), `${cleanLine(JSON.stringify(line), MACHINE)}\n`);
  try {
    if (!answering) throw new EnvironmentStop(`Nothing answers on ${args.attach}`);

    const taken = profileTakenProblems(application?.userData, args.profile, args.packaged !== undefined);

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
    await runWalk(
      args,
      {
        theme: args.theme,
        cluster: args.cluster,
        sizes,
        folder,
        profile: args.profile,
        mainLog,
        kubeconfig: join(stateFolder(process.env, homedir()), kindClusterOf(args.cluster), "kubeconfig"),
        restricted: process.env.TEST_RESTRICTED_KUBECONFIG_FOLDER,
        sessions: join(scratch, `${args.cluster}.sessions.jsonl`),
      },
      interrupts,
    );
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }

  const signal = interrupts.signal();

  // A walk that a signal cut closes as interrupted, and its folder says the signal (P13, P16).
  if (signal !== undefined) recordInterruption(output, signal, [{ folder, cluster: args.cluster, started }], MACHINE);

  // The exit of the walk, judged on its one theme and its one cluster, as the report would judge them, with no report
  // written (P16): `--walk-only` and the size of 1280 alone narrow it, so it ends with 3 at best then.
  const commit = git(["rev-parse", "HEAD"]);
  const read = walksOf([output], args.walkOnly);
  const judged = writeReport(
    {
      milestone: MILESTONE,
      extension: { version: "", commit, clean: true },
      built: "found",
      freelens: { version: "", commit: "", atRelease: false },
      themes: [themeFolder(args.theme)],
      sizes: { [`${themeFolder(args.theme)} ${args.cluster}`]: sizes },
      sizesAsked: { [`${themeFolder(args.theme)} ${args.cluster}`]: sizes },
      asked: [`${themeFolder(args.theme)} ${args.cluster}`],
      narrowed: [
        ...(args.walkOnly ? ["--walk-only left out the sessions of the views"] : []),
        ...(sizes === "base" ? ["--sizes base: the walk took the size of 1280 alone"] : []),
      ],
      walkOnly: args.walkOnly,
      ...(read.interrupted === undefined ? {} : { interrupted: read.interrupted }),
      ...(Object.keys(read.left).length === 0 ? {} : { left: read.left }),
    },
    read.walks,
    [],
    MACHINE,
  );

  console.log(`The walk ends with ${judged.exit}`);
  return judged.exit;
}

// Writes the report of the folders of a run, prints its path and its first lines, and gives the exit of the run (P14,
// P16).
function report(folders: readonly string[], run: ReportRun & { readonly output: string }): number {
  const { pins } = readPins(ROOT);
  const written = reportOfRun(folders, run, {
    commit: git(["rev-parse", "HEAD"]),
    version: (JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { version: string }).version,
    milestone: MILESTONE,
    specs: specsOf(),
    paths: MACHINE,
    // The release of Cluster API of the pins and its providers, which the demo cluster runs (P14).
    clusterApi: {
      version: pins.clusterApi.version,
      providers: realProjectProviders({ clusterApi: pins.clusterApi.version, ipam: pins.ipamProvider.version }).map(
        (provider) => provider.label,
      ),
    },
  });

  if (written.refused !== undefined) throw new EnvironmentStop(written.refused);

  const file = writeReportFile(run.output, written.text, {
    mkdir: (path) => mkdirSync(path, { recursive: true }),
    write: (path, text) => writeFileSync(path, text),
  });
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
  // The walks that the run asked, those of the full pass unless `--theme`, `--cluster` and `--walk-only` name them (P4,
  // P16).
  return report(args.folders, reportRunOf(args));
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
}

// What the command of the pass before a milestone review does on a signal (SPEC-0007, "Tests", "Unit",
// `pre-review-run.test.ts`; P2, P13, P16): the function that runs the sessions of a walk, run by a child Node on real
// child processes that stand for Vitest, each with a grandchild of its own, and sent SIGINT, SIGTERM or SIGHUP while the
// first session runs. The handler acts within a few seconds, ends the invocation that runs with its group, starts no next
// session, and the run writes its report from its folder, Incomplete, with the exit 3; the report that the folder gives
// again, as the third form reads it, is the same. A second signal while the end runs is said, and does not cut it. And
// the report of a folder laid out as that of a run, read by the function that the command and the third form share.

import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseArguments, reportRunOf } from "../e2e/scripts/pre-review-command.mts";
import { SAME_PICTURE_SENTENCE } from "../e2e/scripts/pre-review-report.mts";
import { reportOfRun, runChild } from "../e2e/scripts/pre-review-run.mts";
import { SET_STATES } from "../e2e/scripts/sets.mts";

import type { Arguments } from "../e2e/scripts/pre-review-command.mts";
import type { Interrupts } from "../e2e/scripts/pre-review-run.mts";

const MODULE = join(import.meta.dirname, "..", "e2e", "scripts", "pre-review-run.mts");
const COMMAND_MODULE = join(import.meta.dirname, "..", "e2e", "scripts", "pre-review-command.mts");

// A process that stands for an invocation of Vitest: it starts a grandchild that never ends, says its own id and that of
// the grandchild, and on a TERM says that the end of the command has begun, then waits until the case lets it end, so
// that the second signal of the case comes while the command waits for it, whatever the time that a runner takes; it
// ends by itself after 8 seconds, within the grace of the command, and after 20 seconds with no TERM. Its ids come last:
// the case sends its signal as soon as it reads them, and a TERM before the handler is there would end the process.
const VITEST = [
  'const { spawn } = require("node:child_process");',
  'const { appendFileSync, existsSync } = require("node:fs");',
  'const grandchild = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });',
  'process.on("SIGTERM", () => {',
  "  appendFileSync(process.env.FAKE_TERMED, JSON.stringify({ pid: process.pid }) + '\\n');",
  "  setInterval(() => { if (existsSync(process.env.FAKE_RELEASE)) process.exit(143); }, 50);",
  "  setTimeout(() => process.exit(143), 8000);",
  "});",
  "setTimeout(() => process.exit(0), 20000);",
  "appendFileSync(process.env.FAKE_MARKER, JSON.stringify({ file: process.argv[1], pid: process.pid, grandchild: grandchild.pid }) + '\\n');",
].join("\n");

// The command, reduced to what it does around the sessions of one walk: the line of the run, the handlers of the
// signals, the sessions of the cluster of the definitions, what the end of the application could not do when the case
// gives it, written to the folder, the closing lines of an interrupted run, and the report of the folder with the exit of
// the run, which the first form gives from its arguments, `--theme freelens:dark --cluster definitions`.
const COMMAND = `
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const run = await import(process.env.RUN_MODULE);
const command = await import(process.env.COMMAND_MODULE);
const output = process.env.RUN_OUTPUT;
const folder = join(output, "freelens-dark");
const paths = { checkout: "/no-checkout", home: "/no-home", temporary: "/no-temporary" };
const started = new Date().toISOString();
const passRun = command.passRunOf(
  command.parseArguments(["--theme", "freelens:dark", "--cluster", "definitions"]),
  new Map([["definitions", undefined]]),
  output,
);

mkdirSync(folder, { recursive: true });
appendFileSync(join(output, "run.jsonl"), JSON.stringify({ walk: "freelens-dark definitions", commit: "abc", clean: true, built: "built", started }) + "\\n");

const interrupts = run.interruptsOf((line) => console.log(line));

await run.runSessions(
  {
    cluster: "definitions",
    walkOnly: false,
    env: { ...process.env, TEST_PRE_REVIEW_SESSIONS: join(output, "lines.jsonl") },
    folder,
    cwd: output,
    invocation: (file) => [process.execPath, ["-e", process.env.FAKE_VITEST, file]],
    limit: 600000,
    paths,
  },
  interrupts,
);
if (process.env.FAKE_END_PROBLEM) run.recordEnvironment(output, [process.env.FAKE_END_PROBLEM], paths);

const signal = interrupts.signal();

if (signal !== undefined) {
  run.recordInterruption(output, signal, [{ folder, cluster: "definitions", started }], paths, passRun.asked.filter((name) => name !== "freelens-dark definitions"));
}

const written = run.reportOfRun([output], passRun, ${JSON.stringify(checkoutOf())});

writeFileSync(join(output, "report.md"), written.text);
interrupts.dispose();
process.exitCode = written.exit;
`;

// The third form on the folder of the run, given its own arguments, the walks that the run asked.
function thirdForm(output: string) {
  return reportOfRun(
    [output],
    reportRunOf(
      parseArguments(["report", output, "--theme", "freelens:dark", "--cluster", "definitions"]) as Extract<
        Arguments,
        { form: "report" }
      >,
    ),
    checkoutOf(),
  );
}

function runOf() {
  return {
    asked: ["freelens-dark definitions"],
    narrowed: [],
    sizes: { "freelens-dark definitions": "base" as const },
    walkOnly: false,
    environment: [],
  };
}

function checkoutOf() {
  return {
    commit: "abc",
    version: "0.0.0",
    milestone: "M1",
    specs: [],
    paths: { checkout: "/no-checkout", home: "/no-home", temporary: "/no-temporary" },
  };
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function until(holds: () => boolean, milliseconds: number): Promise<boolean> {
  const deadline = Date.now() + milliseconds;

  while (!holds() && Date.now() < deadline) await new Promise((done) => setTimeout(done, 50));
  return holds();
}

interface Started {
  readonly file: string;
  readonly pid: number;
  readonly grandchild: number;
}

function startedOf(marker: string): Started[] {
  return existsSync(marker)
    ? readFileSync(marker, "utf8")
        .split("\n")
        .filter((line) => line.trim() !== "")
        .map((line) => JSON.parse(line) as Started)
    : [];
}

function termedOf(file: string): number {
  return existsSync(file)
    ? readFileSync(file, "utf8")
        .split("\n")
        .filter((line) => line.trim() !== "").length
    : 0;
}

// Runs the reduced command, sends it a signal while the first session runs and a second one once the end has begun, and
// gives what it said, its exit, its report and the processes that it started.
async function interruptedRun(
  signal: NodeJS.Signals,
  endProblem?: string,
): Promise<{
  said: string;
  exit: number | null | undefined;
  output: string;
  marker: string;
  folder: string;
  sent: number;
  ended: number;
}> {
  const folder = mkdtempSync(join(tmpdir(), "freelens-capi-pre-review-run-"));
  const output = join(folder, "run");
  const marker = join(folder, "started.jsonl");
  const termed = join(folder, "termed.jsonl");
  const release = join(folder, "release");
  const command = spawn(process.execPath, ["--input-type=module", "-e", COMMAND], {
    env: {
      ...process.env,
      RUN_MODULE: MODULE,
      COMMAND_MODULE,
      RUN_OUTPUT: output,
      FAKE_MARKER: marker,
      FAKE_TERMED: termed,
      FAKE_RELEASE: release,
      FAKE_VITEST: VITEST,
      ...(endProblem === undefined ? {} : { FAKE_END_PROBLEM: endProblem }),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let said = "";
  let exit: number | null | undefined;

  command.stdout.on("data", (chunk: Buffer) => {
    said += chunk.toString();
  });
  command.stderr.on("data", (chunk: Buffer) => {
    said += chunk.toString();
  });
  command.once("exit", (code) => {
    exit = code;
  });
  try {
    expect(await until(() => startedOf(marker).length === 1, 20000), said).toBe(true);

    const sent = Date.now();

    command.kill(signal);
    expect(await until(() => said.includes(`interrupted by ${signal}`), 3000), said).toBe(true);
    // The mark that the end has begun: the invocation that runs was sent TERM, and waits for the case to let it end.
    expect(await until(() => termedOf(termed) === 1, 3000), said).toBe(true);
    // A second signal while the command waits for the end of the invocation that it ended.
    command.kill(signal);
    expect(await until(() => said.includes("does not cut that end"), 3000), said).toBe(true);
    writeFileSync(release, "");
    expect(await until(() => exit !== undefined, 5000), said).toBe(true);
    return { said, exit, output, marker, folder, sent, ended: Date.now() };
  } catch (error) {
    if (exit === undefined) command.kill("SIGKILL");
    killStarted(marker);
    rmSync(folder, { recursive: true, force: true });
    throw error;
  }
}

function killStarted(marker: string): void {
  for (const each of startedOf(marker)) {
    for (const pid of [each.pid, each.grandchild]) {
      try {
        process.kill(pid, "SIGKILL");
      } catch {
        // Gone.
      }
    }
  }
}

describe("the command on a signal (SPEC-0007, P2, P16)", () => {
  it.each(["SIGINT", "SIGTERM", "SIGHUP"] as const)(
    "ends on %s the invocation of Vitest that runs, with its group, within a few seconds, starts no next session, and writes the report, Incomplete, with 3, which the third form given its own arguments writes the same",
    async (signal) => {
      const run = await interruptedRun(signal);

      try {
        expect(run.ended - run.sent).toBeLessThan(10000);
        expect(run.said).toContain("does not cut that end");

        const started = startedOf(run.marker);

        expect(started.map((each) => each.file)).toEqual(["integration/__tests__/pre-review.tests.ts"]);
        expect(await until(() => started.every((each) => !alive(each.pid) && !alive(each.grandchild)), 2000)).toBe(
          true,
        );
        expect(run.exit).toBe(3);

        const report = readFileSync(join(run.output, "report.md"), "utf8");

        expect(report.split("\n").slice(0, 3)).toEqual([
          "# Pre-review report",
          "",
          expect.stringMatching(
            new RegExp(`^\\*\\*Incomplete: \\d+ rows were not run; .*the run was interrupted by ${signal}\\*\\*$`),
          ),
        ]);
        expect(report).toContain(
          `- freelens-dark, integration/__tests__/clusters-restricted.tests.ts: the file: not run: the run was interrupted by ${signal}`,
        );
        expect(report).not.toContain("The environment failed");
        // The third form reads the interruption from the folder, given its own arguments, and writes the same report.
        expect(thirdForm(run.output).text).toBe(report);
      } finally {
        killStarted(run.marker);
        rmSync(run.folder, { recursive: true, force: true });
      }
    },
    40000,
  );

  it("writes to the folder what the end could not do on a signal, so that the third form gives the exit of the command", async () => {
    const problem = "The end of the application left 1 process: 4242 node";
    const run = await interruptedRun("SIGTERM", problem);

    try {
      expect(run.exit).toBe(2);

      const report = readFileSync(join(run.output, "report.md"), "utf8");

      expect(report.split("\n")[2]).toBe(`**The environment failed: ${problem}**`);

      const again = thirdForm(run.output);

      expect(again.exit).toBe(2);
      expect(again.text).toBe(report);
    } finally {
      killStarted(run.marker);
      rmSync(run.folder, { recursive: true, force: true });
    }
  }, 40000);
});

// The first bytes of a PNG of a size: its signature and the chunk IHDR, which is what the report reads of a file.
// The first bytes of a PNG of a size, and a mark after them, so that two files are the same picture where a case
// gives them the same mark alone.
function pngOf(width: number, height: number, mark = ""): Buffer {
  const bytes = Buffer.alloc(33 + Buffer.byteLength(mark));

  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(bytes, 0);
  bytes.writeUInt32BE(13, 8);
  bytes.write("IHDR", 12, "ascii");
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  bytes.write(mark, 33, "utf8");
  return bytes;
}

// A folder laid out as that of the first full pass: the line of the run, and in the folder of the theme the screenshots
// of the walk, which it records with their sizes, those of the restricted session and of the session of the two
// extensions, which no record names, the records of the walk with their closing line, and the file of the sessions.
function runFolder(sessionSize: { width: number; height: number }): string {
  const output = mkdtempSync(join(tmpdir(), "freelens-capi-pre-review-shots-"));
  const theme = join(output, "freelens-dark");
  const walk: readonly (readonly [string, number, number])[] = [
    ["clusters-every-state.png", 1280, 900],
    ["clusters-every-state-1024.png", 1024, 900],
    ["clusters-every-state-1920.png", 1920, 1080],
  ];

  mkdirSync(theme);
  appendFileSync(
    join(output, "run.jsonl"),
    `${JSON.stringify({ walk: "freelens-dark definitions", commit: "abc", clean: true, built: "built", started: "2026-12-03T15:18:08.539Z" })}\n`,
  );
  // The states whose fixtures the first form applied before the walk.
  appendFileSync(
    join(theme, "definitions.records.jsonl"),
    `${JSON.stringify({ type: "applied", states: SET_STATES.map((state) => state.name) })}\n`,
  );
  for (const [file, width, height] of walk) {
    writeFileSync(join(theme, file), pngOf(width, height, file));
    appendFileSync(
      join(theme, "definitions.records.jsonl"),
      `${JSON.stringify({ type: "shot", file, width, height })}\n`,
    );
  }
  appendFileSync(
    join(theme, "definitions.records.jsonl"),
    `${JSON.stringify({ type: "end", how: "ended", started: "2026-12-03T15:18:08.539Z", ended: "2026-12-03T15:21:20.000Z" })}\n`,
  );
  writeFileSync(
    join(theme, "restricted-clusters-partial.png"),
    pngOf(sessionSize.width, sessionSize.height, "restricted-clusters-partial.png"),
  );
  writeFileSync(join(theme, "kamaji-tenant-link.png"), pngOf(1280, 900, "kamaji-tenant-link.png"));
  writeFileSync(
    join(theme, "definitions.sessions.jsonl"),
    `${JSON.stringify({ type: "end", sessions: [], ended: [] })}\n`,
  );
  return output;
}

function sectionOf(report: string, title: string): string[] {
  const lines = report.split("\n");
  const start = lines.indexOf(`## ${title}`);
  const end = lines.findIndex((line, index) => index > start && line.startsWith("## "));

  return lines.slice(start + 1, end).filter((line) => line.trim() !== "");
}

describe("the screenshots of a run in its report (SPEC-0007, P12, P14)", () => {
  it("lists every file of the folder of each theme, those of the sessions included, each with its size read from the file", () => {
    const output = runFolder({ width: 1280, height: 900 });

    try {
      const report = reportOfRun([output], runOf(), checkoutOf()).text;

      expect(sectionOf(report, "Screenshots")).toEqual([
        "- freelens-dark/clusters-every-state-1024.png: 1024 by 900",
        "- freelens-dark/clusters-every-state-1920.png: 1920 by 1080",
        "- freelens-dark/clusters-every-state.png: 1280 by 900",
        "- freelens-dark/kamaji-tenant-link.png: 1280 by 900",
        "- freelens-dark/restricted-clusters-partial.png: 1280 by 900",
      ]);
      expect(report).not.toContain("that its name gives");
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });

  it("says the size of a screenshot of a session, read from its file, and never fails on it, whatever the window of the application was", () => {
    // The window of Freelens 2.1.0 opens at 1440 by 900, and a session sets no size of its own.
    const output = runFolder({ width: 1440, height: 900 });

    try {
      const written = reportOfRun([output], runOf(), checkoutOf());

      // The folder holds no line of the sessions, which is a failure of the environment of its own.
      expect(written.text.split("\n")[2]).not.toContain("restricted-clusters-partial.png");
      expect(sectionOf(written.text, "Screenshots")).toContain(
        "- freelens-dark/restricted-clusters-partial.png: 1440 by 900",
      );
      expect(written.text).not.toContain("that its name gives");
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });

  it("fails the environment on a screenshot of the walk whose size is not the one that its name gives, in the pixels of a screen with a scale of 2", () => {
    const output = runFolder({ width: 2560, height: 1800 });

    try {
      writeFileSync(join(output, "freelens-dark", "clusters-every-state-1024.png"), pngOf(2048, 1800));

      const written = reportOfRun([output], runOf(), checkoutOf());

      expect(written.exit).toBe(2);
      expect(written.text.split("\n")[2]).toContain(
        "freelens-dark/clusters-every-state-1024.png is 2048 by 1800, not the 1024 by 900 that its name gives",
      );
      expect(written.text.split("\n")[2]).not.toContain("restricted-clusters-partial.png");
      expect(sectionOf(written.text, "Screenshots")).toContain(
        "- freelens-dark/restricted-clusters-partial.png: 2560 by 1800",
      );
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });
});

describe("the same picture in the screenshots of a run (SPEC-0007, P12, P14)", () => {
  it("says which files of a theme are the same picture, byte for byte, as one before them", () => {
    const output = runFolder({ width: 1280, height: 900 });

    try {
      // Two entries that open the same view, photographed alike.
      writeFileSync(
        join(output, "freelens-dark", "sidebar-every-state.png"),
        pngOf(1280, 900, "clusters-every-state.png"),
      );
      // The same bytes in another theme, a picture of that theme, which names no file of the first.
      mkdirSync(join(output, "freelens-light"));
      writeFileSync(
        join(output, "freelens-light", "clusters-every-state.png"),
        pngOf(1280, 900, "clusters-every-state.png"),
      );

      const shots = sectionOf(reportOfRun([output], runOf(), checkoutOf()).text, "Screenshots");

      expect(shots).toContain(
        "- freelens-dark/sidebar-every-state.png: 1280 by 900, the same picture as clusters-every-state.png",
      );
      expect(shots).toContain("- freelens-dark/clusters-every-state.png: 1280 by 900");
      expect(shots).toContain("- freelens-light/clusters-every-state.png: 1280 by 900");
      expect(shots.filter((line) => line.includes("the same picture"))).toEqual([
        "- freelens-dark/sidebar-every-state.png: 1280 by 900, the same picture as clusters-every-state.png",
      ]);
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });

  it("fails the run on two files of one theme that are the same picture, in a row of Checks that names them, but on those of the entries that the catalog says show one view by design", () => {
    const output = runFolder({ width: 1280, height: 900 });

    try {
      const dark = join(output, "freelens-dark");

      // The entries of the sidebar of the demo and the page that they open, one view by design.
      for (const file of ["sidebar-demo.png", "sidebar-demo-clusters.png", "clusters-demo.png"]) {
        writeFileSync(join(dark, file), pngOf(1280, 900, "the page of the Clusters in default"));
      }
      for (const file of ["sidebar-demo-overview.png", "overview-demo.png"]) {
        writeFileSync(join(dark, file), pngOf(1280, 900, "the overview in default"));
      }

      const passed = reportOfRun([output], runOf(), checkoutOf());

      expect(sectionOf(passed.text, "Checks")).toContain(`- ${SAME_PICTURE_SENTENCE}: passed`);

      // Two entries of different states, photographed alike: the search that matches nothing out of the window.
      writeFileSync(join(dark, "overview-every-state.png"), pngOf(1280, 900, "the overview from its top"));
      writeFileSync(join(dark, "overview-no-match.png"), pngOf(1280, 900, "the overview from its top"));

      const failed = reportOfRun([output], runOf(), checkoutOf());

      // The folder holds no line of the sessions, a failure of the environment of its own, whose exit 2 comes first.
      expect([passed.exit, failed.exit]).toEqual([2, 2]);
      expect(passed.text.split("\n").slice(0, 6).join("\n")).not.toContain("checks failed");
      expect(failed.text.split("\n").slice(0, 6).join("\n")).toContain("FAILED: 1 checks failed");
      expect(sectionOf(failed.text, "Checks")).toContain(
        `- ${SAME_PICTURE_SENTENCE}: FAILED: freelens-dark: overview-no-match.png is the same picture as overview-every-state.png`,
      );
      expect(failed.text).not.toContain("clusters-demo.png is the same picture");
      expect(failed.text).not.toContain("overview-demo.png is the same picture");
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });
});

describe("the head of the report of a run (SPEC-0007, P14)", () => {
  it("says the sizes that each walk took, read from its records, beside those asked, and the states applied to the cluster of the definitions in a sentence", () => {
    const output = runFolder({ width: 1280, height: 900 });

    try {
      const head = reportOfRun([output], runOf(), checkoutOf()).text.split("\n").slice(0, 16);

      expect(head).toContain(
        "- Sizes walked: freelens-dark definitions 1024 by 900, 1280 by 900 and 1920 by 1080 (--sizes base)",
      );

      const cluster = head.find((line) => line.startsWith("- Cluster: "));

      expect(cluster).toMatch(
        /^- Cluster: the cluster of the definitions, with the fixtures of its \d+ states applied by the command before its walks: provisioning, healthy, [a-z-, ]+ and kamaji-deleting$/,
      );
      expect(cluster).not.toContain("every state of the fixtures");
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });

  it("says applied for the states of the fixtures only when the command applied them before the walk, and names the release of Cluster API of the pins and its providers", () => {
    const output = runFolder({ width: 1280, height: 900 });
    const records = join(output, "freelens-dark", "definitions.records.jsonl");

    try {
      // A run that a signal or a failure ended before the apply: no record of it.
      writeFileSync(
        records,
        `${readFileSync(records, "utf8")
          .split("\n")
          .filter((line) => !line.includes('"applied"'))
          .join("\n")}`,
      );

      const head = reportOfRun(
        [output],
        { ...runOf(), asked: ["freelens-dark definitions", "freelens-dark demo"] },
        {
          ...checkoutOf(),
          clusterApi: {
            version: "v1.14.4",
            providers: ["cluster-api", "bootstrap-kubeadm", "control-plane-kubeadm", "infrastructure-docker"],
          },
        },
      ).text.split("\n");
      const cluster = head.find((line) => line.startsWith("- Cluster: "));

      expect(cluster).toBe(
        "- Cluster: the demo cluster of `pnpm demo:up`, with Cluster API v1.14.4, the release of the pins, and its providers cluster-api, bootstrap-kubeadm, control-plane-kubeadm and infrastructure-docker; and the cluster of the definitions, with no fixture that the command applied",
      );
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });
});

// The measures of a walk as the first full pass recorded them, beside its closing line: the lowest contrast of each entry,
// the controls of the host on the keyboard path, and the color that the word of a mark inherits; the controls by the
// name that the walk now gives them, its text with no word that an icon of the host draws, which it tells by the element,
// and the link of the namespace in the details of the host, whose name is one word in lower case.
const MEASURED = [
  "clusters every-state: the lowest contrast of a mark of a mixed tone, 3.31 to 1, Healthy of freelens-capi-healthy/freelens-capi-healthy",
  "clusters every-state: the lowest contrast of a mark of the tone of Unknown, of the theme, 3.70 to 1, Unknown of freelens-capi-kamaji-healthy/freelens-capi-kamaji-healthy",
  "cluster-details provisioning: the lowest contrast of a mark of a mixed tone, 3.41 to 1, Unhealthy of MachineDeploymentfreelens-capi-provisioning-md-0-5cs96Unheal",
  "cluster-details provisioning: the lowest contrast of a mark of the tone of Unknown, of the theme, 4.43 to 1, older generation of RemoteConnectionProbe",
  "overview every-state: the lowest contrast of a mark of a mixed tone, 3.15 to 1, Degraded, past its threshold of KamajiControlPlane",
  "clusters every-state: the control of the host div Favorites: Tab stops on it, its focus nothing found",
  "clusters every-state: the control of the host a Favorites: Tab stops on it, its focus nothing found",
  "clusters every-state: the control of the host div Access Control: Tab stops on it, its focus nothing found",
  "clusters every-state: the control of the host a Custom Resources: Tab stops on it, its focus nothing found",
  "clusters every-state: the control of the host i link_off: Tab stops on it, its focus a shadow rgba(0, 0, 0, 0) 0px 0px 0px 0px",
  "clusters every-state: the control of the host i close: Tab stops on it, its focus a shadow rgba(0, 0, 0, 0) 0px 0px 0px 0px",
  "host-details healthy: the control of the host a default: Tab stops on it, its focus an outline 1px rgb(0, 167, 160)",
  "clusters no-match: the control of the host i link_off: Tab stops on it, its focus a shadow rgba(0, 0, 0, 0) 0px 0px 0px 0px",
  "clusters no-match: the control of the host i close: Tab stops on it, its focus a shadow rgba(0, 0, 0, 0) 0px 0px 0px 0px",
  "clusters no-match: the control of the host div Favorites: Tab stops on it, its focus an outline 2px rgb(1, 2, 3)",
  "cluster-details healthy: the word of a mark inherits rgb(231, 231, 231)",
  "cluster-details provisioning: the word of a mark inherits rgb(231, 231, 231)",
  "the place clusters took 18 s",
];

function measuredFolder(): string {
  const output = runFolder({ width: 1280, height: 900 });
  const records = join(output, "freelens-dark", "definitions.records.jsonl");
  const lines = readFileSync(records, "utf8").trimEnd().split("\n");

  // The measures before the closing line, as a walk appends them.
  writeFileSync(
    records,
    `${[...lines.slice(0, -1), ...MEASURED.map((text) => JSON.stringify({ type: "measured", text })), lines.at(-1)].join("\n")}\n`,
  );
  return output;
}

describe("the list Measured of the report of a run (SPEC-0007, P11, P14; F9, F10)", () => {
  it("gives for each theme the lowest ratio of a mark of a mixed tone with its mark and its entry, and that of the tone of Unknown apart, one line each", () => {
    const output = measuredFolder();

    try {
      const measured = sectionOf(reportOfRun([output], runOf(), checkoutOf()).text, "Measured");

      expect(measured.filter((line) => line.includes("the lowest contrast"))).toEqual([
        "- freelens-dark: the lowest contrast of a mark of a mixed tone, 3.15 to 1, Degraded, past its threshold of KamajiControlPlane, in overview every-state (The overview)",
        "- freelens-dark: the lowest contrast of a mark of the tone of Unknown, of the theme, 3.70 to 1, Unknown of freelens-capi-kamaji-healthy/freelens-capi-kamaji-healthy, in clusters every-state (The page of the Clusters)",
      ]);
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });

  it("gives the color that the word of a mark inherits in each place and each theme, once", () => {
    const output = measuredFolder();

    try {
      const measured = sectionOf(reportOfRun([output], runOf(), checkoutOf()).text, "Measured");

      expect(measured.filter((line) => line.includes("inherits"))).toEqual([
        "- freelens-dark, The details of a Cluster: the word of a mark inherits rgb(231, 231, 231)",
      ]);
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });

  it("keeps the name of a control of the host whose text is one word in lower case, the link of the namespace in the details of the host", () => {
    const output = measuredFolder();

    try {
      const measured = sectionOf(reportOfRun([output], runOf(), checkoutOf()).text, "Measured");

      expect(measured.filter((line) => line.includes("The panel in the details of the host"))).toEqual([
        "- freelens-dark, The panel in the details of the host: the controls of the host on the keyboard path, Tab stops on default, its focus an outline 1px rgb(0, 167, 160)",
      ]);
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });

  it("gives the controls of the host on the keyboard path in each place and each theme on one line, each once, by the name that a person reads, with no word of the font of the icons, the controls with no name counted once for each control and each name with every focus that it showed", () => {
    const output = measuredFolder();

    try {
      const report = reportOfRun([output], runOf(), checkoutOf()).text;
      const measured = sectionOf(report, "Measured");

      expect(measured.filter((line) => line.includes("The page of the Clusters: the controls"))).toEqual([
        "- freelens-dark, The page of the Clusters: the controls of the host on the keyboard path, Tab stops on Favorites, Access Control and Custom Resources, its focus nothing found; Tab stops on 2 icons or controls with no name, its focus a shadow rgba(0, 0, 0, 0) 0px 0px 0px 0px; Tab stops on Favorites, its focus an outline 2px rgb(1, 2, 3)",
      ]);
      expect(measured).toContain("- freelens-dark, definitions: the place clusters took 18 s");
      expect(report).not.toMatch(/link_off|\bclose\b/);
      expect(measured.every((line) => line.startsWith("- "))).toBe(true);
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });
});

// The folders of the walks of two jobs, or of two themes of one job, as the third form reads them: the line of the run of
// each walk, its records and its file of the sessions, and the line of a run that a signal interrupted.
function folderOf(
  walks: readonly {
    readonly theme: string;
    readonly records: readonly object[];
    readonly sessions?: readonly object[];
    readonly started: string;
  }[],
  interrupted?: object,
): string {
  const output = mkdtempSync(join(tmpdir(), "freelens-capi-pre-review-signal-"));

  for (const walk of walks) {
    mkdirSync(join(output, walk.theme));
    appendFileSync(
      join(output, "run.jsonl"),
      `${JSON.stringify({ walk: `${walk.theme} definitions`, commit: "abc", clean: true, built: "built", started: walk.started })}\n`,
    );
    writeFileSync(
      join(output, walk.theme, "definitions.records.jsonl"),
      walk.records.map((record) => `${JSON.stringify(record)}\n`).join(""),
    );
    if (walk.sessions !== undefined) {
      writeFileSync(
        join(output, walk.theme, "definitions.sessions.jsonl"),
        walk.sessions.map((line) => `${JSON.stringify(line)}\n`).join(""),
      );
    }
  }
  if (interrupted !== undefined) appendFileSync(join(output, "run.jsonl"), `${JSON.stringify(interrupted)}\n`);
  return output;
}

function askedOf(asked: readonly string[]) {
  return {
    asked,
    narrowed: [],
    sizes: Object.fromEntries(asked.map((name) => [name, "base" as const])),
    walkOnly: false,
    environment: [],
  };
}

const WALK = "integration/__tests__/pre-review.tests.ts";
const RESTRICTED = "integration/__tests__/clusters-restricted.tests.ts";
const KAMAJI = "integration/__tests__/clusters-kamaji.tests.ts";

describe("the signal of one folder of a run (SPEC-0007, P16)", () => {
  it("leaves a walk cut by the limit of its step, its file of the sessions with no closing line, and a walk that no folder holds a failure of the environment beside an interrupted folder", () => {
    // A walk that the limit of its step cut in one job: records with no closing line, a file of the sessions with none.
    const cut = folderOf([
      {
        theme: "freelens-dark",
        records: [{ type: "measured", text: "the place sidebar took 1 s" }],
        sessions: [],
        started: "2026-12-03T15:00:00.000Z",
      },
    ]);
    // Another job, whose walk a signal interrupted.
    const interrupted = folderOf(
      [
        {
          theme: "freelens-light",
          records: [
            {
              type: "end",
              how: "interrupted",
              signal: "SIGTERM",
              started: "2026-12-03T15:00:01.000Z",
              ended: "2026-12-03T15:05:00.000Z",
            },
          ],
          started: "2026-12-03T15:00:01.000Z",
        },
      ],
      { interrupted: "SIGTERM", at: "2026-12-03T15:05:00.000Z" },
    );
    const both = ["freelens-dark definitions", "freelens-light definitions"];

    try {
      const alone = reportOfRun([cut], askedOf(["freelens-dark definitions"]), checkoutOf());
      const beside = reportOfRun([cut, interrupted], askedOf(both), checkoutOf());
      const missing = reportOfRun([interrupted], askedOf(both), checkoutOf());

      expect(alone.exit).toBe(2);
      expect(beside.exit).toBe(2);
      for (const reason of [
        "freelens-dark definitions: the walk was cut, its records have no closing line",
        "freelens-dark definitions: the file of the sessions has no closing line",
      ]) {
        expect(alone.text.split("\n")[2]).toContain(reason);
        expect(beside.text.split("\n")[2]).toContain(reason);
      }
      expect(beside.text).not.toMatch(/freelens-dark, [^\n]*the run was interrupted/);
      expect(beside.text).toContain(
        "freelens-dark, clusters every-state: the walk was cut: its records have no closing line",
      );
      expect(beside.text).toContain("freelens-light, clusters every-state: the run was interrupted by SIGTERM");
      expect(missing.exit).toBe(2);
      expect(missing.text.split("\n")[2]).toContain("freelens-dark definitions: no folder holds the walk");
      expect(missing.text).not.toMatch(/freelens-dark, [^\n]*the run was interrupted/);
    } finally {
      rmSync(cut, { recursive: true, force: true });
      rmSync(interrupted, { recursive: true, force: true });
    }
  });

  it("leaves a session that failed before the signal with no line a failure of the environment, in the folder of the run that the signal interrupted", () => {
    const output = folderOf(
      [
        {
          theme: "freelens-dark",
          records: [
            { type: "end", how: "ended", started: "2026-12-03T15:00:00.000Z", ended: "2026-12-03T15:20:00.000Z" },
          ],
          sessions: [
            { file: KAMAJI, name: "a case", state: "passed", errors: [], outcome: "passed" },
            {
              type: "end",
              sessions: [RESTRICTED, KAMAJI],
              ended: [
                { file: WALK, status: 0, signal: null, limit: false },
                { file: RESTRICTED, status: 1, signal: null, limit: false },
                { file: KAMAJI, status: 0, signal: null, limit: false },
              ],
            },
          ],
          started: "2026-12-03T15:00:00.000Z",
        },
        {
          theme: "freelens-light",
          records: [
            {
              type: "end",
              how: "interrupted",
              signal: "SIGINT",
              started: "2026-12-03T15:30:00.000Z",
              ended: "2026-12-03T15:31:00.000Z",
            },
          ],
          started: "2026-12-03T15:30:00.000Z",
        },
      ],
      { interrupted: "SIGINT", at: "2026-12-03T15:31:00.000Z" },
    );

    try {
      const written = reportOfRun(
        [output],
        askedOf(["freelens-dark definitions", "freelens-light definitions"]),
        checkoutOf(),
      );

      expect(written.exit).toBe(2);
      expect(written.text.split("\n")[2]).toContain(`freelens-dark definitions: ${RESTRICTED} left no line`);
      expect(written.text).not.toContain(`freelens-dark, ${RESTRICTED}: the file: not run`);
      // The rows that the signal left not run say it: those of the walk that it interrupted.
      expect(written.text).toContain(
        `freelens-light, ${RESTRICTED}: the file: not run: the run was interrupted by SIGINT`,
      );
      expect(written.text).toContain("freelens-light, clusters every-state: the run was interrupted by SIGINT");
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });

  it("leaves a session that the file of the sessions closed as ended, with no line of its own, a failure of the environment in a walk that the signal interrupted afterwards", () => {
    const output = folderOf(
      [
        {
          theme: "freelens-light",
          records: [
            {
              type: "end",
              how: "interrupted",
              signal: "SIGINT",
              started: "2026-12-03T15:30:00.000Z",
              ended: "2026-12-03T15:50:00.000Z",
            },
          ],
          sessions: [
            { file: KAMAJI, name: "a case", state: "passed", errors: [], outcome: "passed" },
            {
              type: "end",
              sessions: [RESTRICTED, KAMAJI],
              ended: [
                { file: WALK, status: 0, signal: null, limit: false },
                { file: RESTRICTED, status: 1, signal: null, limit: false },
                { file: KAMAJI, status: 0, signal: null, limit: false },
              ],
            },
          ],
          started: "2026-12-03T15:30:00.000Z",
        },
      ],
      { interrupted: "SIGINT", at: "2026-12-03T15:50:00.000Z" },
    );

    try {
      const written = reportOfRun([output], askedOf(["freelens-light definitions"]), checkoutOf());

      expect(written.exit).toBe(2);
      expect(written.text.split("\n")[2]).toContain(`freelens-light definitions: ${RESTRICTED} left no line`);
      expect(written.text).not.toContain(`freelens-light, ${RESTRICTED}: the file: not run`);
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });

  it("gives the walks that the signal left before they started the signal of their run, from the line that names them", () => {
    const output = folderOf(
      [
        {
          theme: "freelens-dark",
          records: [
            { type: "end", how: "ended", started: "2026-12-03T15:00:00.000Z", ended: "2026-12-03T15:20:00.000Z" },
          ],
          sessions: [{ type: "end", sessions: [RESTRICTED, KAMAJI], ended: [] }],
          started: "2026-12-03T15:00:00.000Z",
        },
      ],
      { interrupted: "SIGHUP", at: "2026-12-03T15:21:00.000Z", left: ["freelens-light definitions"] },
    );

    try {
      const written = reportOfRun(
        [output],
        askedOf(["freelens-dark definitions", "freelens-light definitions"]),
        checkoutOf(),
      );

      expect(written.text).toContain("freelens-light, clusters every-state: the run was interrupted by SIGHUP");
      expect(written.text).toContain(`freelens-light, ${KAMAJI}: the file: not run: the run was interrupted by SIGHUP`);
      expect(written.text).not.toContain("freelens-light definitions: no folder holds the walk");
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });
});

// A leader that ignores TERM, as a process whose handler of TERM does not end, which says once that its handler is on.
const DEAF = [
  'const { appendFileSync } = require("node:fs");',
  'process.on("SIGTERM", () => {});',
  "appendFileSync(process.env.FAKE_MARKER, JSON.stringify({ pid: process.pid }) + '\\n');",
  "setInterval(() => {}, 1000);",
].join("\n");

describe("the end of a child of the command (SPEC-0007, P2)", () => {
  it("sends KILL to the whole group of a child whose leader ignores TERM once the grace has passed, and waits a bounded time for it", async () => {
    const folder = mkdtempSync(join(tmpdir(), "freelens-capi-pre-review-child-"));
    const marker = join(folder, "started.jsonl");
    let signal: NodeJS.Signals | undefined;
    const groups = new Set<number>();
    const interrupts: Interrupts = {
      signal: () => signal,
      hold: (group) => {
        groups.add(group);
        return () => groups.delete(group);
      },
      dispose: () => undefined,
    };

    try {
      const running = runChild(
        process.execPath,
        ["-e", DEAF],
        { cwd: folder, env: { ...process.env, FAKE_MARKER: marker } as Record<string, string> },
        interrupts,
        500,
        1000,
      );

      expect(await until(() => existsSync(marker), 10000)).toBe(true);

      const sent = Date.now();

      // What the handler of the signals does: the first signal kept, TERM to every group that the command holds.
      signal = "SIGTERM";
      for (const group of groups) process.kill(-group, "SIGTERM");

      const end = await Promise.race([
        running,
        new Promise<"not ended">((done) => setTimeout(() => done("not ended"), 4000)),
      ]);

      expect(end).not.toBe("not ended");
      expect(Date.now() - sent).toBeLessThan(4000);
      expect(end === "not ended" ? undefined : end.signal).toBe("SIGKILL");
      expect(startedOf(marker).every((each) => !alive(each.pid))).toBe(true);
    } finally {
      for (const each of startedOf(marker)) {
        try {
          process.kill(each.pid, "SIGKILL");
        } catch {
          // Gone.
        }
      }
      rmSync(folder, { recursive: true, force: true });
    }
  }, 20000);
});

describe("the head of the report of a run of both forms (SPEC-0007, P14)", () => {
  it("says which walks built dist/ and started their application, and which found it and attached to one, by walk when they differ", () => {
    const output = runFolder({ width: 1280, height: 900 });

    try {
      // A walk of the second form beside the walk of the first, as the workflow of the pass runs them.
      mkdirSync(join(output, "high-contrast-dark"));
      appendFileSync(
        join(output, "run.jsonl"),
        `${JSON.stringify({ walk: "high-contrast-dark definitions", commit: "abc", clean: true, built: "found", attached: "http://127.0.0.1:9223", started: "2026-12-03T15:18:09.000Z" })}\n`,
      );
      writeFileSync(
        join(output, "high-contrast-dark", "definitions.records.jsonl"),
        `${JSON.stringify({ type: "end", how: "ended", started: "2026-12-03T15:18:09.000Z", ended: "2026-12-03T15:21:20.000Z" })}\n`,
      );

      const head = reportOfRun(
        [output],
        { ...runOf(), asked: ["freelens-dark definitions", "high-contrast-dark definitions"] },
        checkoutOf(),
      ).text.split("\n");

      expect(head.find((line) => line.startsWith("- Extension: "))).toBe(
        "- Extension: 0.0.0 at abc; dist/ built by the command from that commit for freelens-dark definitions, and found built, and not checked for high-contrast-dark definitions",
      );
      expect(head.find((line) => line.startsWith("- Freelens: "))).toMatch(
        /; Freelens dev, started by the command for freelens-dark definitions, and attached at http:\/\/127\.0\.0\.1:9223, an application that the command did not start for high-contrast-dark definitions$/,
      );
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });

  it("names the states of the fixtures of every walk of the definitions: those that the command applied, and those that a walk of the second form found on the cluster", () => {
    const output = runFolder({ width: 1280, height: 900 });
    const names = SET_STATES.map((state) => state.name);

    try {
      // The walk of the first form records the states that it found as well, after those that the command applied.
      appendFileSync(
        join(output, "freelens-dark", "definitions.records.jsonl"),
        `${JSON.stringify({ type: "found", states: names })}\n`,
      );
      // Two walks of the second form, whose fixtures a step of their job applied: every state, and one state.
      for (const [theme, states] of [
        ["high-contrast-dark", names],
        ["high-contrast-light", ["healthy"]],
      ] as const) {
        mkdirSync(join(output, theme));
        appendFileSync(
          join(output, "run.jsonl"),
          `${JSON.stringify({ walk: `${theme} definitions`, commit: "abc", clean: true, built: "found", attached: "http://127.0.0.1:9223", started: "2026-12-03T15:18:09.000Z" })}\n`,
        );
        writeFileSync(
          join(output, theme, "definitions.records.jsonl"),
          [
            { type: "found", states },
            { type: "end", how: "ended", started: "2026-12-03T15:18:09.000Z", ended: "2026-12-03T15:21:20.000Z" },
          ]
            .map((record) => `${JSON.stringify(record)}\n`)
            .join(""),
        );
      }

      const head = reportOfRun(
        [output],
        {
          ...runOf(),
          asked: ["freelens-dark definitions", "high-contrast-dark definitions", "high-contrast-light definitions"],
        },
        checkoutOf(),
      ).text.split("\n");

      expect(head.find((line) => line.startsWith("- Cluster: "))).toBe(
        `- Cluster: the cluster of the definitions, with the fixtures of its ${names.length} states applied by the command before the walks of freelens-dark: ${names.slice(0, -1).join(", ")} and ${names.at(-1)}, and the same states, applied outside the command and found on the cluster by the walks of high-contrast-dark, and the fixtures of one state applied outside the command and found on the cluster by the walks of high-contrast-light: healthy`,
      );
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });

  it("counts the applications that the walks attached to by job, or by walk when the folders do not tell the jobs apart, never as one because their endpoints read alike", () => {
    const dark = runFolder({ width: 1280, height: 900 });
    const folders = ["high-contrast-dark", "high-contrast-light"].map((theme) =>
      folderOf([{ theme, records: [], started: "2026-12-03T15:18:09.000Z" }]),
    );
    const together = folderOf(
      ["high-contrast-dark", "high-contrast-light"].map((theme) => ({
        theme,
        records: [],
        started: "2026-12-03T15:18:09.000Z",
      })),
    );
    const asked = ["freelens-dark definitions", "high-contrast-dark definitions", "high-contrast-light definitions"];

    try {
      // Walks of the second form, each with the line of its run and a closing record, attached at one address.
      for (const folder of [...folders, together]) {
        writeFileSync(
          join(folder, "run.jsonl"),
          ["high-contrast-dark", "high-contrast-light"]
            .filter((theme) => existsSync(join(folder, theme)))
            .map(
              (theme) =>
                `${JSON.stringify({ walk: `${theme} definitions`, commit: "abc", clean: true, built: "found", attached: "http://127.0.0.1:9223", started: "2026-12-03T15:18:09.000Z" })}\n`,
            )
            .join(""),
        );
        for (const theme of ["high-contrast-dark", "high-contrast-light"].filter((each) =>
          existsSync(join(folder, each)),
        )) {
          writeFileSync(
            join(folder, theme, "definitions.records.jsonl"),
            `${JSON.stringify({ type: "end", how: "ended", started: "2026-12-03T15:18:09.000Z", ended: "2026-12-03T15:21:20.000Z" })}\n`,
          );
        }
      }

      const freelensOf = (of: readonly string[]) =>
        reportOfRun(of, { ...runOf(), asked }, checkoutOf())
          .text.split("\n")
          .find((line) => line.startsWith("- Freelens: "));

      expect(freelensOf([dark, ...folders])).toMatch(
        /; Freelens dev, started by the command for freelens-dark definitions, and attached at http:\/\/127\.0\.0\.1:9223 in the job of each of high-contrast-dark definitions and high-contrast-light definitions, an application that the command did not start in each$/,
      );
      expect(freelensOf([dark, together])).toMatch(
        /; Freelens dev, started by the command for freelens-dark definitions, and attached at http:\/\/127\.0\.0\.1:9223 by each of high-contrast-dark definitions and high-contrast-light definitions, to an application that the command did not start$/,
      );
      expect(freelensOf(folders)).toMatch(
        /; Freelens dev, attached at http:\/\/127\.0\.0\.1:9223 in the job of each of its walks, an application that the command did not start in each$/,
      );
    } finally {
      for (const folder of [dark, ...folders, together]) rmSync(folder, { recursive: true, force: true });
    }
  });

  it("says it once for the whole run when its walks agree", () => {
    const output = runFolder({ width: 1280, height: 900 });

    try {
      const head = reportOfRun([output], runOf(), checkoutOf()).text.split("\n");

      expect(head.find((line) => line.startsWith("- Extension: "))).toBe(
        "- Extension: 0.0.0 at abc; dist/ built by the command from that commit",
      );
      expect(head.find((line) => line.startsWith("- Freelens: "))).toMatch(/; Freelens dev, started by the command$/);
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });
});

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
import { reportOfRun } from "../e2e/scripts/pre-review-run.mts";

const MODULE = join(import.meta.dirname, "..", "e2e", "scripts", "pre-review-run.mts");

// A process that stands for an invocation of Vitest: it starts a grandchild that never ends, says its own id and that of
// the grandchild, ends half a second after a TERM, so that a second signal comes while the command waits for it, and
// ends by itself after 20 seconds, far beyond the few seconds in which the handler must act.
const VITEST = [
  'const { spawn } = require("node:child_process");',
  'const { appendFileSync } = require("node:fs");',
  'const grandchild = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });',
  "appendFileSync(process.env.FAKE_MARKER, JSON.stringify({ file: process.argv[1], pid: process.pid, grandchild: grandchild.pid }) + '\\n');",
  'process.on("SIGTERM", () => setTimeout(() => process.exit(143), 500));',
  "setTimeout(() => process.exit(0), 20000);",
].join("\n");

// The command, reduced to what it does around the sessions of one walk: the line of the run, the handlers of the
// signals, the sessions of the cluster of the definitions, the closing lines of an interrupted run, and the report of the
// folder with the exit of the run.
const COMMAND = `
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const run = await import(process.env.RUN_MODULE);
const output = process.env.RUN_OUTPUT;
const folder = join(output, "freelens-dark");
const paths = { checkout: "/no-checkout", home: "/no-home", temporary: "/no-temporary" };
const started = new Date().toISOString();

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

const signal = interrupts.signal();

if (signal !== undefined) run.recordInterruption(output, signal, [{ folder, cluster: "definitions", started }], paths);

const written = run.reportOfRun([output], ${JSON.stringify(runOf())}, ${JSON.stringify(checkoutOf())});

writeFileSync(join(output, "report.md"), written.text);
interrupts.dispose();
process.exitCode = written.exit;
`;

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

describe("the command on a signal (SPEC-0007, P2, P16)", () => {
  it.each(["SIGINT", "SIGTERM", "SIGHUP"] as const)(
    "ends on %s the invocation of Vitest that runs, with its group, within a few seconds, starts no next session, and writes the report, Incomplete, with 3",
    async (signal) => {
      const folder = mkdtempSync(join(tmpdir(), "freelens-capi-pre-review-run-"));
      const output = join(folder, "run");
      const marker = join(folder, "started.jsonl");
      const command = spawn(process.execPath, ["--input-type=module", "-e", COMMAND], {
        env: {
          ...process.env,
          RUN_MODULE: MODULE,
          RUN_OUTPUT: output,
          FAKE_MARKER: marker,
          FAKE_VITEST: VITEST,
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
        // A second signal while the command waits for the end of the invocation that it ended.
        command.kill(signal);
        expect(await until(() => exit !== undefined, 5000), said).toBe(true);
        expect(Date.now() - sent).toBeLessThan(5000);
        expect(said).toContain("does not cut that end");

        const started = startedOf(marker);

        expect(started.map((each) => each.file)).toEqual(["integration/__tests__/pre-review.tests.ts"]);
        expect(await until(() => started.every((each) => !alive(each.pid) && !alive(each.grandchild)), 2000)).toBe(
          true,
        );
        expect(exit).toBe(3);

        const report = readFileSync(join(output, "report.md"), "utf8");

        expect(report.split("\n").slice(0, 3)).toEqual([
          "# Pre-review report",
          "",
          expect.stringMatching(
            new RegExp(`^\\*\\*Incomplete: \\d+ rows were not run; the run was interrupted by ${signal}\\*\\*$`),
          ),
        ]);
        expect(report).toContain(
          `- freelens-dark, integration/__tests__/clusters-restricted.tests.ts: the file: not run: the run was interrupted by ${signal}`,
        );
        expect(report).not.toContain("The environment failed");
        // The third form reads the interruption from the folder, and writes the same report.
        expect(reportOfRun([output], runOf(), checkoutOf()).text).toBe(report);
      } finally {
        if (exit === undefined) command.kill("SIGKILL");
        for (const each of startedOf(marker)) {
          for (const pid of [each.pid, each.grandchild]) {
            try {
              process.kill(pid, "SIGKILL");
            } catch {
              // Gone.
            }
          }
        }
        rmSync(folder, { recursive: true, force: true });
      }
    },
    40000,
  );
});

// The first bytes of a PNG of a size: its signature and the chunk IHDR, which is what the report reads of a file.
function pngOf(width: number, height: number): Buffer {
  const bytes = Buffer.alloc(33);

  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(bytes, 0);
  bytes.writeUInt32BE(13, 8);
  bytes.write("IHDR", 12, "ascii");
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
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
  for (const [file, width, height] of walk) {
    writeFileSync(join(theme, file), pngOf(width, height));
    appendFileSync(
      join(theme, "definitions.records.jsonl"),
      `${JSON.stringify({ type: "shot", file, width, height })}\n`,
    );
  }
  appendFileSync(
    join(theme, "definitions.records.jsonl"),
    `${JSON.stringify({ type: "end", how: "ended", started: "2026-12-03T15:18:08.539Z", ended: "2026-12-03T15:21:20.000Z" })}\n`,
  );
  writeFileSync(join(theme, "restricted-clusters-partial.png"), pngOf(sessionSize.width, sessionSize.height));
  writeFileSync(join(theme, "kamaji-tenant-link.png"), pngOf(1280, 900));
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

  it("fails the environment on a screenshot of a session in the pixels of a screen with a scale of 2, as on one of the walk", () => {
    const output = runFolder({ width: 2560, height: 1800 });

    try {
      const written = reportOfRun([output], runOf(), checkoutOf());

      expect(written.exit).toBe(2);
      expect(written.text.split("\n")[2]).toContain(
        "freelens-dark/restricted-clusters-partial.png is 2560 by 1800, not the 1280 by 900 that its name gives",
      );
      expect(sectionOf(written.text, "Screenshots")).toContain(
        "- freelens-dark/restricted-clusters-partial.png: 2560 by 1800",
      );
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
        /^- Cluster: the cluster of the definitions, with the fixtures of its \d+ states applied: provisioning, healthy, [a-z-, ]+ and kamaji-deleting$/,
      );
      expect(cluster).not.toContain("every state of the fixtures");
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });
});

// The measures of a walk as the first full pass recorded them, beside its closing line: the lowest contrast of each entry,
// the controls of the host on the keyboard path with the text of the DOM, and the color that the word of a mark
// inherits, which a walk records from this round.
const MEASURED = [
  "clusters every-state: the lowest contrast of a mark of a mixed tone, 3.31 to 1, Healthy of freelens-capi-healthy/freelens-capi-healthy",
  "clusters every-state: the lowest contrast of a mark of the tone of Unknown, of the theme, 3.70 to 1, Unknown of freelens-capi-kamaji-healthy/freelens-capi-kamaji-healthy",
  "cluster-details provisioning: the lowest contrast of a mark of a mixed tone, 3.41 to 1, Unhealthy of MachineDeploymentfreelens-capi-provisioning-md-0-5cs96Unheal",
  "cluster-details provisioning: the lowest contrast of a mark of the tone of Unknown, of the theme, 4.43 to 1, older generation of RemoteConnectionProbe",
  "overview every-state: the lowest contrast of a mark of a mixed tone, 3.15 to 1, Degraded, past its threshold of KamajiControlPlane",
  "clusters every-state: the control of the host div star\nFavorites\nkeyboard_arrow_down: Tab stops on it, its focus nothing found",
  "clusters every-state: the control of the host a star\nFavorites\nkeyboard_arrow_down: Tab stops on it, its focus nothing found",
  "clusters every-state: the control of the host div security\nAccess Control\nkeyboard_arrow_d: Tab stops on it, its focus nothing found",
  "clusters every-state: the control of the host a extension\nCustom Resources\nkeyboard_arro: Tab stops on it, its focus nothing found",
  "clusters every-state: the control of the host i link_off: Tab stops on it, its focus a shadow rgba(0, 0, 0, 0) 0px 0px 0px 0px",
  "clusters every-state: the control of the host i close: Tab stops on it, its focus a shadow rgba(0, 0, 0, 0) 0px 0px 0px 0px",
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

  it("gives the controls of the host on the keyboard path in each place and each theme on one line, each once, by the name that a person reads, with no word of the font of the icons", () => {
    const output = measuredFolder();

    try {
      const report = reportOfRun([output], runOf(), checkoutOf()).text;
      const measured = sectionOf(report, "Measured");

      expect(measured.filter((line) => line.includes("keyboard path"))).toEqual([
        "- freelens-dark, The page of the Clusters: the controls of the host on the keyboard path, Tab stops on Favorites, Access Control and Custom Resources, its focus nothing found; Tab stops on 2 icons or controls with no name, its focus a shadow rgba(0, 0, 0, 0) 0px 0px 0px 0px",
      ]);
      expect(measured).toContain("- freelens-dark, definitions: the place clusters took 18 s");
      expect(report).not.toMatch(/keyboard_arro|link_off|\bstar\b/);
      expect(measured.every((line) => line.startsWith("- "))).toBe(true);
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });
});

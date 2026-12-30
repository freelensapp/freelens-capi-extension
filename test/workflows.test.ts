// The rules of the workflows that run tests, read as files (docs/development/TESTING.md, "Continuous integration"). The
// repositories of the organization share the hosted runners, so what takes long, or brings the controllers of a project
// up, runs on a workstation, with `pnpm test:long` and `pnpm pre-review`.

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { load } from "js-yaml";
import { afterAll, describe, expect, it } from "vitest";
import { FREELENS_RELEASE } from "../e2e/scripts/pre-review-report.mts";

interface Step {
  name?: string;
  if?: string;
  uses?: string;
  run?: string;
  env?: Record<string, string>;
  with?: Record<string, string>;
}

interface Job {
  name?: string;
  needs?: string | string[];
  if?: string;
  "timeout-minutes"?: number | string;
  strategy?: { matrix: { include: { freelens_version: string }[] } };
  steps?: Step[];
}

interface Workflow {
  name: string;
  on: unknown;
  jobs: Record<string, Job>;
}

const root = join(import.meta.dirname, "..");
const folder = join(root, ".github/workflows");

function workflowOf(name: string): Workflow {
  return load(readFileSync(join(folder, name), "utf8")) as Workflow;
}

// The most minutes that a job of a test may take.
const MOST_MINUTES = 20;

// The scripts of package.json that a workflow may run of those that test or that reach a cluster. One that comes here
// takes a few minutes at most and brings no controller up.
const COMMANDS = [
  "test:unit",
  "test:integration",
  "test:integration:machines",
  "e2e:pins:check",
  "e2e:cluster:up:definitions",
  "e2e:cluster:down",
  "e2e:fixtures:up",
  "e2e:fixtures:check",
];

// The commands of a step that test or reach a cluster: the scripts of package.json by their names, and Vitest or a
// script of the test environment run with no script of package.json as they are written. A name that has "vitest" in
// it, as the marker of the report of the tests, is no command.
function commandsOf(step: Step): string[] {
  const script = (step.run ?? "").replace(/^\s*#.*$/gm, "");

  return [
    ...[...script.matchAll(/\bpnpm(?:\s+(?:--\S+|run))*\s+((?:test|e2e|demo|pre-review)[\w:-]*)/g)].map(
      ([, name]) => name,
    ),
    ...(script.match(/(?<![\w-])(?:vitest(?![\w.-])|node e2e\/scripts\/\S+)/g) ?? []),
  ];
}

function isTestWorkflow(workflow: Workflow): boolean {
  return Object.values(workflow.jobs).some((job) => (job.steps ?? []).some((step) => commandsOf(step).length > 0));
}

function problemsOf(workflow: Workflow): string[] {
  if (!isTestWorkflow(workflow)) return [];

  const problems: string[] = [];

  if (JSON.stringify(workflow.on).includes('"schedule"')) problems.push("it runs on a schedule");
  for (const [id, job] of Object.entries(workflow.jobs)) {
    const minutes = job["timeout-minutes"];

    if (typeof minutes !== "number" || minutes > MOST_MINUTES) problems.push(`${id} has the limit ${minutes}`);
    for (const step of job.steps ?? []) {
      const commands = commandsOf(step);

      problems.push(...commands.filter((name) => !COMMANDS.includes(name)).map((name) => `${id} runs ${name}`));
      if (commands.includes("test:integration") && step.env?.TEST_SCOPE !== "short") {
        problems.push(`${id} runs test:integration in its long scope`);
      }
    }
  }
  return problems;
}

describe("the workflows that run tests", () => {
  const names = readdirSync(folder).filter((name) => name.endsWith(".yaml"));

  it("are four", () => {
    expect(names.filter((name) => isTestWorkflow(workflowOf(name)))).toEqual([
      "e2e-pins-check.yaml",
      "integration-tests.yaml",
      "test-environment.yaml",
      "unit-tests.yaml",
    ]);
  });

  it.each(names)("run on no schedule, no job longer than 20 minutes and no long suite: %s", (name) => {
    expect(problemsOf(workflowOf(name))).toEqual([]);
  });

  it.each<[string, (workflow: Workflow) => void, string]>([
    [
      "a schedule",
      (workflow) => {
        workflow.on = { schedule: [{ cron: "0 7 * * *" }], workflow_dispatch: {} };
      },
      "it runs on a schedule",
    ],
    [
      "a job of 21 minutes",
      (workflow) => {
        workflow.jobs["test-integration"]["timeout-minutes"] = 21;
      },
      "test-integration has the limit 21",
    ],
    [
      "a limit that the event of the run decides",
      (workflow) => {
        workflow.jobs["test-integration"]["timeout-minutes"] = "${{ github.event_name == 'push' && 20 || 200 }}";
      },
      "test-integration has the limit ${{ github.event_name == 'push' && 20 || 200 }}",
    ],
    [
      "a job with no limit",
      (workflow) => {
        delete workflow.jobs["integration-tests"]["timeout-minutes"];
      },
      "integration-tests has the limit undefined",
    ],
    [
      "the real project",
      (workflow) => {
        workflow.jobs["test-integration"].steps?.push({ run: "pnpm --color=always e2e:cluster:up" });
      },
      "test-integration runs e2e:cluster:up",
    ],
    [
      "the long suite with no script of package.json",
      (workflow) => {
        workflow.jobs["test-integration"].steps?.push({ run: "node e2e/scripts/long-suite.mts definitions" });
      },
      "test-integration runs node e2e/scripts/long-suite.mts",
    ],
    [
      "Vitest run as it is",
      (workflow) => {
        workflow.jobs["test-integration"].steps?.push({
          run: "node_modules/.bin/vitest run --config vitest.config.ts",
        });
      },
      "test-integration runs vitest",
    ],
    [
      "every session of pnpm test:integration",
      (workflow) => {
        for (const step of workflow.jobs["test-integration"].steps ?? []) delete step.env?.TEST_SCOPE;
      },
      "test-integration runs test:integration in its long scope",
    ],
  ])("are refused with %s", (_case, change, problem) => {
    const workflow = workflowOf("integration-tests.yaml");

    change(workflow);
    expect(problemsOf(workflow)).toEqual([problem]);
  });
});

describe("the workflow of the integration tests", () => {
  const { "test-integration": sessions, "integration-tests": check } = workflowOf("integration-tests.yaml").jobs;

  it("ends its sessions inside the 25 minutes in which the rows of the fixtures hold, and inside its job, by the limits of its steps", () => {
    const limits = [
      "Apply the fixtures of every state",
      "Run integration tests",
      "Run the session of the Machines",
    ].map((name) =>
      Number(/^timeout (\d+) pnpm /.exec(sessions.steps?.find((step) => step.name === name)?.run ?? "")?.[1]),
    );
    const seconds = limits.reduce((sum, limit) => sum + limit, 0);

    // A minute for what runs between the steps, and three for those before them.
    expect(seconds + 60).toBeLessThanOrEqual(25 * 60);
    expect(seconds + 180).toBeLessThanOrEqual(Number(sessions["timeout-minutes"]) * 60);
  });

  it.each([
    ["success", 0],
    ["failure", 1],
    ["cancelled", 1],
    ["skipped", 1],
  ])(
    "has the check that the branch rules require, which runs whatever the sessions did: %s ends it with %i",
    (result, status) => {
      const step = check.steps?.at(-1);

      expect(check).toMatchObject({ name: "integration tests", needs: "test-integration", if: "always()" });
      // The last, and always, so that a step before it that failed, as the summary of the reports, does not skip it.
      expect(step).toEqual({
        name: expect.any(String),
        if: "always()",
        run: expect.any(String),
        env: { RESULT: "${{ needs.test-integration.result }}" },
      });
      // As a runner runs a step that names no shell.
      expect(
        spawnSync("bash", ["-e", "-c", step?.run ?? ""], { env: { PATH: process.env.PATH, RESULT: result } }).status,
      ).toBe(status);
    },
  );

  it("tries the release of Freelens that the pass before a review and engines.freelens name", () => {
    const { engines } = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
      engines: { freelens: string };
    };

    expect(sessions.strategy?.matrix.include).toEqual([{ freelens_version: FREELENS_RELEASE }]);
    expect(engines.freelens).toBe(`^${FREELENS_RELEASE.slice(1)}`);
  });
});

// docs/development/TESTING.md, "The report of the tests".
describe("the report of the tests", () => {
  const folderOfReports = mkdtempSync(join(tmpdir(), "freelens-capi-test-report-"));
  const tested: [string, string][] = [
    ["unit-tests.yaml", "test-unit"],
    ["integration-tests.yaml", "test-integration"],
  ];

  function reportOf(name: string, files?: Record<string, string>): string {
    const reports = join(folderOfReports, name);

    if (files) mkdirSync(reports);
    for (const [file, content] of Object.entries(files ?? {})) writeFileSync(join(reports, file), content);

    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [join(root, ".github/scripts/test-report.mjs"), reports],
      { encoding: "utf8", env: { PATH: process.env.PATH } },
    );

    expect({ status, stderr }).toEqual({ status: 0, stderr: "" });
    return stdout;
  }

  afterAll(() => {
    rmSync(folderOfReports, { recursive: true, force: true });
  });

  it.each(tested)(
    "has the name of its job, a file for each run of Vitest, and is uploaded whatever they did: %s",
    (name, id) => {
      const { name: job, steps = [] } = workflowOf(name).jobs[id];
      const runs = steps.filter((step) => commandsOf(step).some((command) => command.startsWith("test:")));
      const files = runs.map(({ run }) => /--reporter=junit --outputFile\.junit="([^"]+\.xml)"/.exec(run ?? "")?.[1]);
      const upload = steps.find((step) => step.uses?.startsWith("actions/upload-artifact@"));

      expect(steps[0].env?.JOB).toBe(job);
      expect(files).not.toContain(undefined);
      expect(new Set(files).size).toBe(runs.length);
      expect(steps.indexOf(upload as Step)).toBeGreaterThan(steps.indexOf(runs.at(-1) as Step));
      expect(upload).toMatchObject({ if: "always()", with: { name: expect.stringMatching(/^junit-/) } });
    },
  );

  it("goes to the pull request from the workflows that write one, by their names", () => {
    const { on } = workflowOf("test-report.yaml") as { on: { workflow_run: { workflows: string[] } } };

    expect(on.workflow_run.workflows).toEqual(tested.map(([name]) => workflowOf(name).name));
  });

  it("says in words what failed, with what the tests wrote in code spans", () => {
    const report = reportOf("failed", {
      "job.txt": "unit tests\n",
      "unit-tests.xml": `<testsuites><testsuite name="a" tests="3" failures="1" errors="0" skipped="1">
<testcase classname="src/a.test.ts" name="a | b"><failure message="expected &lt;b&gt; @team">
</failure></testcase></testsuite></testsuites>`,
    });

    expect(report).toContain("| ` unit tests ` | 3 | 1 | 1 | 1 | **failed** |");
    expect(report).toContain("| ` unit tests ` | ` src/a.test.ts ` | ` a \\| b ` | ` expected <b> @team ` |");
    // The text rules of AGENTS.md: no emoji in the text of a pull request.
    expect(report).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("never reads as passed with a job that has no results", () => {
    const report = reportOf("empty", { "job.txt": "unit tests\n" });

    expect(report).toContain("| ` unit tests ` | | | | | **no report** |");
    expect(report).toContain("| **All** | **0** | **0** | **0** | **0** | **failed** |");
    expect(report).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  // The action that downloads the artifacts makes no folder when there is none.
  it("says that there is none for a run that uploaded nothing, as that of a branch older than the reports", () => {
    const report = reportOf("no-folder");

    expect(report).toContain("No reports of the jobs.");
    expect(report).not.toContain("| **All** |");
  });
});

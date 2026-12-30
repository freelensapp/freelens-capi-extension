// The rules of the workflows that run tests, read as files (docs/development/TESTING.md, "Continuous integration"). The
// repositories of the organization share the hosted runners, so what takes long, or brings the controllers of a project
// up, runs on a workstation, with `pnpm test:long` and `pnpm pre-review`.

import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { load } from "js-yaml";
import { describe, expect, it } from "vitest";
import { FREELENS_RELEASE } from "../e2e/scripts/pre-review-report.mts";

interface Step {
  name?: string;
  run?: string;
  env?: Record<string, string>;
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
// script of the test environment run with no script of package.json as they are written.
function commandsOf(step: Step): string[] {
  const script = (step.run ?? "").replace(/^\s*#.*$/gm, "");

  return [
    ...[...script.matchAll(/\bpnpm(?:\s+(?:--\S+|run))*\s+((?:test|e2e|demo|pre-review)[\w:-]*)/g)].map(
      ([, name]) => name,
    ),
    ...(script.match(/\b(?:vitest|node e2e\/scripts\/\S+)/g) ?? []),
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
      const [step, ...others] = check.steps ?? [];

      expect(check).toMatchObject({ name: "integration tests", needs: "test-integration", if: "always()" });
      expect(others).toEqual([]);
      expect(step).toEqual({
        name: expect.any(String),
        run: expect.any(String),
        env: { RESULT: "${{ needs.test-integration.result }}" },
      });
      // As a runner runs a step that names no shell.
      expect(
        spawnSync("bash", ["-e", "-c", step.run ?? ""], { env: { PATH: process.env.PATH, RESULT: result } }).status,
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

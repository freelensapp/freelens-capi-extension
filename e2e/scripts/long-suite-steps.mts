/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What `pnpm test:long` runs, as data and as functions with no effect, which test/long-suite.test.ts tries; its entry,
// long-suite.mts, acts. The suite is everything that needs Freelens dev and that a pull request does not run
// (docs/development/TESTING.md, "The long suite").

import { join } from "node:path";
import { stateFolder } from "./state.mts";

import type { ChildEnd } from "./pre-review-run.mts";

export const LONG_SUITES = ["definitions", "real-project"] as const;

export type LongSuite = (typeof LONG_SUITES)[number];

// A step: a script of package.json with its arguments, and the seconds after which it is ended.
export interface LongStep {
  readonly name: string;
  readonly script: string;
  readonly args: readonly string[];
  readonly limit: number;
}

// Steps that run in their order on one apply of the fixtures, whose state it names.
export interface Lap {
  readonly fixtures?: string;
  readonly steps: readonly LongStep[];
}

const RESTRICTED = "integration/__tests__/clusters-restricted.tests.ts";
const WALK = "integration/__tests__/pre-review.tests.ts";

// A session with a script and a configuration of its own.
function session(name: string, limit: number): LongStep {
  return { name, script: `test:integration:${name}`, args: [], limit };
}

// The steps of each suite. A limit is at least one and a half times the slowest run of its step, which
// docs/development/TESTING.md gives ("What the steps take"). The marks and the rows that the fixtures give hold for 25
// minutes after their apply, so the place of a step matters:
//
// - `views`, the sessions of `pnpm test:integration` but two, starts with the overview, which reads the fixtures within
//   10 minutes of their apply;
// - `walk` fills two such windows with its two laps, and applies the fixtures again itself between them (SPEC-0013,
//   "Notes and deviations");
// - `machines` to `cluster-classes` read the rows of every state inside the window of one apply; `restricted`, `events`
//   and `providers` read no mark that it holds;
// - `ip-addresses` reads marks that change 10 minutes after the apply of its set, which is therefore right before it
//   (SPEC-0015, P6); those after it hold what changes with the clock to the model, or read no state of the fixtures.
export const LAPS: Readonly<Record<LongSuite, readonly Lap[]>> = {
  definitions: [
    {
      fixtures: "all",
      steps: [
        {
          name: "views",
          script: "test:integration",
          args: ["--exclude", RESTRICTED, "--exclude", WALK],
          limit: 1500,
        },
      ],
    },
    { fixtures: "all", steps: [{ name: "walk", script: "test:integration", args: [WALK], limit: 2520 }] },
    {
      fixtures: "all",
      steps: [
        session("machines", 900),
        session("machine-deployments", 600),
        session("machine-pools", 600),
        session("control-planes", 600),
        session("cluster-classes", 600),
        { name: "restricted", script: "test:integration", args: [RESTRICTED], limit: 2700 },
        session("events", 600),
        session("providers", 420),
      ],
    },
    {
      fixtures: "ip-addresses",
      steps: [
        session("ip-addresses", 480),
        session("cluster-resource-sets", 300),
        session("health-checks", 600),
        session("actions", 1800),
        session("large", 2100),
      ],
    },
  ],
  "real-project": [
    {
      steps: [
        { name: "tests", script: "test:real-project", args: [], limit: 900 },
        { name: "sessions", script: "test:integration:real-project", args: [], limit: 9000 },
      ],
    },
  ],
};

// An apply of the fixtures, which took 364 seconds at most.
function applyOf(state: string): LongStep {
  return { name: `fixtures ${state}`, script: "e2e:fixtures:up", args: [state], limit: 600 };
}

// The steps of a run, those chosen or all of them, each lap after its apply. The first apply is of every state, also
// when the first lap chosen asks for one state alone, since its other steps read the others.
export function planOf(suite: LongSuite, chosen: readonly string[]): LongStep[] {
  const plan: LongStep[] = [];

  for (const lap of LAPS[suite]) {
    const steps = lap.steps.filter((step) => chosen.length === 0 || chosen.includes(step.name));

    if (steps.length === 0) continue;
    if (lap.fixtures !== undefined) {
      if (plan.length === 0 && lap.fixtures !== "all") plan.push(applyOf("all"));
      plan.push(applyOf(lap.fixtures));
    }
    plan.push(...steps);
  }
  return plan;
}

// The suite and the steps that a run asks. It throws, with what can be asked, on anything else.
export function parseLongSuite(argv: readonly string[]): { suite: LongSuite; chosen: readonly string[] } {
  const [name, ...chosen] = argv;
  const suite = LONG_SUITES.find((each) => each === name);

  if (suite === undefined) {
    throw new Error(`pnpm test:long <${LONG_SUITES.join("|")}> [<step>...]`);
  }

  const names = LAPS[suite].flatMap((lap) => lap.steps.map((step) => step.name));
  const unknown = chosen.filter((each) => !names.includes(each));

  if (unknown.length) {
    throw new Error(`${unknown.join(", ")}: no step of ${suite}, whose steps are ${names.join(", ")}`);
  }
  return { suite, chosen };
}

// The kind cluster of a suite, by the name that the scripts give it, and the folder where its sessions write a
// kubeconfig, which the profile of Freelens dev lists: its variable, and its name in the home folder by default.
const SETTINGS: Readonly<Record<LongSuite, { cluster: string; variable: string; folder: string }>> = {
  definitions: {
    cluster: "freelens-capi-definitions",
    variable: "TEST_RESTRICTED_KUBECONFIG_FOLDER",
    folder: "freelens-capi-restricted",
  },
  "real-project": {
    cluster: "freelens-capi-management",
    variable: "TEST_WORKLOAD_KUBECONFIG_FOLDER",
    folder: "freelens-capi-workloads",
  },
};

// The environment of every step: that of the command, with the variables that the sessions read set here and no other
// `TEST_` one, and with `CI`, so that a session that does not find what it needs fails instead of skipping.
export function environmentOf(
  suite: LongSuite,
  env: Readonly<Record<string, string | undefined>>,
  home: string,
): Record<string, string> {
  const { cluster, variable, folder } = SETTINGS[suite];
  const kept = Object.entries(env).filter(
    (entry): entry is [string, string] => entry[1] !== undefined && !entry[0].startsWith("TEST_"),
  );

  return {
    ...Object.fromEntries(kept),
    CI: "true",
    FREELENS_CDP_URL: env.FREELENS_CDP_URL ?? "http://127.0.0.1:9223",
    KUBECONFIG: join(stateFolder(env, home), cluster, "kubeconfig"),
    TEST_KIND_CLUSTER_NAME: cluster,
    [variable]: env[variable] ?? join(home, folder),
    ...(suite === "definitions" ? { TEST_FIXTURE_STATE: "healthy,kamaji-healthy" } : {}),
  };
}

// What a run lacks before it starts, each with what to do.
export function startProblems(
  suite: LongSuite,
  env: Readonly<Record<string, string>>,
  root: string,
  exists: (path: string) => boolean,
  answers: boolean,
): string[] {
  const { variable } = SETTINGS[suite];
  const problems: string[] = [];

  if (!exists(join(root, "dist", "main.js"))) problems.push("dist/ is not built: run pnpm build");
  if (!exists(env.KUBECONFIG)) {
    const up = suite === "definitions" ? "e2e:cluster:up:definitions and e2e:cluster:up:bare" : "e2e:cluster:up";

    problems.push(`${env.KUBECONFIG} is not there: run pnpm ${up}`);
  }
  if (!exists(env[variable])) {
    problems.push(
      `${env[variable]} is not there: make it for your user alone, list it in the profile, start Freelens dev again`,
    );
  }
  if (env.FREELENS_MAIN_LOG === undefined || !exists(env.FREELENS_MAIN_LOG)) {
    problems.push("FREELENS_MAIN_LOG does not name the file of the output of Freelens dev");
  }
  if (!answers) problems.push(`Freelens dev does not answer on ${env.FREELENS_CDP_URL}: start it`);
  return problems;
}

// How a step ended, and its seconds.
export interface StepResult {
  readonly step: LongStep;
  readonly seconds: number;
  readonly end: string;
}

export const PASSED = "passed";

// The words for the end of a step.
export function endOf(end: ChildEnd): string {
  if (end.limit) return "cut at its limit";
  if (end.error !== undefined) return `did not run: ${end.error}`;
  if (end.signal !== null) return `ended by ${end.signal}`;
  return end.status === 0 ? PASSED : "failed";
}

// The table that a run ends with, a line for each step, in columns.
export function tableOf(results: readonly StepResult[]): string {
  const rows = [
    ["Step", "Seconds", "Limit", "End"],
    ...results.map(({ step, seconds, end }) => [step.name, String(Math.round(seconds)), String(step.limit), end]),
  ];
  const width = Math.max(...rows.map(([name]) => name.length));

  return rows
    .map(([name, seconds, limit, end]) => `${name.padEnd(width)}  ${seconds.padStart(7)}  ${limit.padStart(5)}  ${end}`)
    .join("\n");
}

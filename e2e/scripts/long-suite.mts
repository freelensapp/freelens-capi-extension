/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The entry of `pnpm test:long <definitions|real-project> [<step>...]`: it runs the steps of a suite one after another
// against the Freelens dev that is up, goes on after one that failed, and ends with a table of what each did and took
// (docs/development/TESTING.md, "The long suite"). What the steps are, and what they are given, is in
// long-suite-steps.mts.

import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { openDefinitions, removeObjects } from "./commands.mts";
import { endOf, environmentOf, PASSED, parseLongSuite, planOf, startProblems, tableOf } from "./long-suite-steps.mts";
import { interruptsOf, runChild } from "./pre-review-run.mts";

import type { StepResult } from "./long-suite-steps.mts";

const ROOT = resolve(import.meta.dirname, "..", "..");

async function answers(endpoint: string): Promise<boolean> {
  try {
    return (await fetch(`${endpoint}/json/version`, { signal: AbortSignal.timeout(2000) })).ok;
  } catch {
    return false;
  }
}

// Some cases of the restricted session make the Deployments of two controllers that do not run, and each deletes them as
// it ends. A session cut in one of those cases leaves them, and the sessions after it would read a controller that does
// not run where they expect none.
async function removeControllers(): Promise<void> {
  const session = await openDefinitions();

  try {
    removeObjects(session, "freelens-capi-controllers");
  } finally {
    session.close();
  }
}

async function main(argv: readonly string[]): Promise<void> {
  const { suite, chosen } = parseLongSuite(argv);
  const env = environmentOf(suite, process.env, homedir());
  const problems = startProblems(suite, env, ROOT, existsSync, await answers(env.FREELENS_CDP_URL));

  if (problems.length) throw new Error(`the suite cannot start:\n- ${problems.join("\n- ")}`);

  const interrupts = interruptsOf(undefined, {
    first: (signal) => `Error: the run was interrupted by ${signal}: its step is ended, and no other starts`,
    again: (first, signal) => `The run is ending on ${first}: ${signal} does not cut that end`,
  });
  const results: StepResult[] = [];

  try {
    for (const step of planOf(suite, chosen)) {
      if (interrupts.signal() !== undefined) {
        results.push({ step, seconds: 0, end: "not run" });
        continue;
      }
      console.log(`\n${step.name}: pnpm ${[step.script, ...step.args].join(" ")}\n`);

      const from = Date.now();
      const reporter = step.script.startsWith("test:") ? ["--reporter=verbose"] : [];
      const child = await runChild(
        "pnpm",
        [step.script, ...step.args, ...reporter],
        { cwd: ROOT, env, limit: step.limit * 1000 },
        interrupts,
      );
      const end = endOf(child);

      results.push({ step, seconds: (Date.now() - from) / 1000, end });
      if (step.name === "restricted" && end !== PASSED) await removeControllers();
    }
  } finally {
    interrupts.dispose();
    console.log(`\n${tableOf(results)}`);
  }
  if (results.some(({ end }) => end !== PASSED)) process.exitCode = 1;
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}

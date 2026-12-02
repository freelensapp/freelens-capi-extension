/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The reporter of the pass before a milestone review (SPEC-0007, P16), which the command gives Vitest for the
// sessions of the views that it runs beside the walk (P8), on its command line, as the workflows choose theirs. It
// writes one line of JSON for each case, to the file that `TEST_PRE_REVIEW_SESSIONS` names: the file of the session,
// relative to the root of Vitest, the name of the case, its state, and the names of the classes of its errors; and one
// line for the errors of a file or of a suite that no case holds, such as a file whose import throws, or the checks of
// the end of a session in its `afterAll`. Vitest gives a reporter an error of a worker as a plain object, so a class is
// known by its `name` alone (F14): a known name is a failure of the environment, any other a failed check, never a pass.
// The lines are written outside the folder of the run, in the profile, and the command writes them cleaned in the
// folder (P13). With no file named, the reporter writes nothing.

import { appendFileSync } from "node:fs";

import type { Reporter, TestCase, TestModule } from "vitest/node";

// The names of the classes of the errors of the environment that a session can throw: that of the helpers of the
// sessions, and those of the scripts of the test environment (P16; F14).
export const ENVIRONMENT_FAILURES: readonly string[] = ["EnvironmentFailure", "TargetRefusal", "CommandFailure"];

// The variable that names the file of the lines.
export const SESSIONS_FILE_VARIABLE = "TEST_PRE_REVIEW_SESSIONS";

// What a line says of a case, or of the errors of a file or of a suite that no case holds: passed, a failed check of a
// view, a failure of the environment, or skipped, which the command takes for a failure of the environment (P16).
export type SessionOutcome = "passed" | "failed" | "environment" | "skipped";

export interface SessionLine {
  readonly file: string;
  // The full name of the case, of the suite whose errors it gives, or "" for the errors of the file.
  readonly name: string;
  readonly state: "passed" | "failed" | "skipped" | "errors";
  // The names of the classes of the errors, "Error" for a class that sets none.
  readonly errors: readonly string[];
  readonly outcome: SessionOutcome;
}

// The name of an error as Vitest gives it to a reporter, a plain object.
function nameOf(error: { readonly name?: unknown }): string {
  return typeof error.name === "string" && error.name !== "" ? error.name : "Error";
}

// The outcome of errors by the names of their classes: a failure of the environment when one of them is known, a failed
// check otherwise.
export function outcomeOfErrors(names: readonly string[]): "failed" | "environment" {
  return names.some((name) => ENVIRONMENT_FAILURES.includes(name)) ? "environment" : "failed";
}

// The line of a case, from its file, its full name, its state and its errors; a case that was skipped carries the
// errors of its suite and of the suites and the file above it, whose hook kept it from running, so that the report
// classes it by them, and not as a session that could not reach its environment (P16).
export function caseLine(
  file: string,
  name: string,
  state: string,
  errors: readonly { readonly name?: unknown }[] = [],
  ancestors: readonly { readonly name?: unknown }[] = [],
): SessionLine {
  const names = errors.map(nameOf);

  if (state === "passed") return { file, name, state, errors: names, outcome: "passed" };
  if (state === "failed") return { file, name, state, errors: names, outcome: outcomeOfErrors(names) };
  return { file, name, state: "skipped", errors: [...errors, ...ancestors].map(nameOf), outcome: "skipped" };
}

// The errors of the suites that hold a case and of its file, from the nearest up.
function ancestorErrors(testCase: TestCase): { readonly name?: unknown }[] {
  const errors: { readonly name?: unknown }[] = [];

  for (let parent: TestCase["parent"] | TestModule = testCase.parent; ; parent = parent.parent) {
    errors.push(...parent.errors());
    if (parent.type === "module") return errors;
  }
}

// The line of the errors of a file or of a suite that no case holds, or none when it has none. A file with errors and no
// case, one whose import threw, is a failure of the environment whatever their names (P16).
export function errorsLine(
  file: string,
  name: string,
  errors: readonly { readonly name?: unknown }[],
  cases: number,
): SessionLine | undefined {
  if (errors.length === 0) return undefined;

  const names = errors.map(nameOf);

  return {
    file,
    name,
    state: "errors",
    errors: names,
    outcome: name === "" && cases === 0 ? "environment" : outcomeOfErrors(names),
  };
}

// The lines of a file once it has ended: the errors of the file, and those of each of its suites.
export function moduleLines(module: TestModule): SessionLine[] {
  const file = module.relativeModuleId;
  const cases = [...module.children.allTests()].length;

  return [
    errorsLine(file, "", module.errors(), cases),
    ...[...module.children.allSuites()].map((suite) => errorsLine(file, suite.fullName, suite.errors(), cases)),
  ].filter((line): line is SessionLine => line !== undefined);
}

// The lines of the end of a run that its cases and its files do not give (P16): one for the errors that no case and no
// file holds, which Vitest reports as unhandled, classed by their names, and one for a run that was interrupted, a
// failure of the environment; each for every file of the run, or for none when it has none.
export function runEndLines(
  files: readonly string[],
  unhandled: readonly { readonly name?: unknown }[],
  reason: string,
): SessionLine[] {
  const names = unhandled.map(nameOf);
  const lines = (file: string): SessionLine[] => [
    ...(names.length === 0
      ? []
      : [{ file, name: "unhandled errors", state: "errors" as const, errors: names, outcome: outcomeOfErrors(names) }]),
    ...(reason === "interrupted"
      ? [
          {
            file,
            name: "the run was interrupted",
            state: "errors" as const,
            errors: [],
            outcome: "environment" as const,
          },
        ]
      : []),
  ];

  return (files.length === 0 ? [""] : files).flatMap(lines);
}

export default class PreReviewReporter implements Reporter {
  readonly #file = process.env[SESSIONS_FILE_VARIABLE] || undefined;

  #write(line: SessionLine): void {
    if (this.#file !== undefined) appendFileSync(this.#file, `${JSON.stringify(line)}\n`);
  }

  onTestCaseResult(testCase: TestCase): void {
    const result = testCase.result();

    this.#write(
      caseLine(
        testCase.module.relativeModuleId,
        testCase.fullName,
        result.state,
        result.errors ?? [],
        result.state === "skipped" ? ancestorErrors(testCase) : [],
      ),
    );
  }

  onTestModuleEnd(testModule: TestModule): void {
    for (const line of moduleLines(testModule)) this.#write(line);
  }

  onTestRunEnd(
    testModules: readonly TestModule[],
    unhandledErrors: readonly { readonly name?: unknown }[],
    reason: string,
  ): void {
    for (const line of runEndLines(
      testModules.map((module) => module.relativeModuleId),
      unhandledErrors,
      reason,
    )) {
      this.#write(line);
    }
  }
}

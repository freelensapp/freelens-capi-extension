// The reporter of the pass before a milestone review (SPEC-0007, "Tests", "Unit", `pre-review-reporter.test.ts`; P16;
// F14), on cases made for it, shaped as Vitest gives them to a reporter: an error of a worker is a plain object, whose
// `name` is "Error" for a class that sets none.

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import PreReviewReporter, {
  caseLine,
  ENVIRONMENT_FAILURES,
  errorsLine,
  moduleLines,
  runEndLines,
  SESSIONS_FILE_VARIABLE,
} from "../e2e/scripts/pre-review-reporter.mts";

import type { TestCase, TestModule } from "vitest/node";

const FILE = "integration/__tests__/clusters-real.tests.ts";

// A plain object as Vitest serializes an error of a worker: its own and inherited properties.
const errorNamed = (name?: string) => ({ message: "a message", ...(name === undefined ? {} : { name }) });

describe("the lines of the reporter of the pass (P16; F14)", () => {
  it("write a case that passed, with its file, its name and its state", () => {
    expect(caseLine(FILE, "compares the details", "passed")).toEqual({
      file: FILE,
      name: "compares the details",
      state: "passed",
      errors: [],
      outcome: "passed",
    });
  });

  it("class a case that failed with an EnvironmentFailure, a TargetRefusal or a CommandFailure as a failure of the environment, by the name that its class sets", () => {
    for (const name of ["EnvironmentFailure", "TargetRefusal", "CommandFailure"]) {
      expect(caseLine(FILE, "a case", "failed", [errorNamed(name)])).toEqual({
        file: FILE,
        name: "a case",
        state: "failed",
        errors: [name],
        outcome: "environment",
      });
    }
    expect(ENVIRONMENT_FAILURES).toEqual(["EnvironmentFailure", "TargetRefusal", "CommandFailure"]);
  });

  it("class a case that failed with an error of a name that it does not know, or of none, and a failed check, as a failed check, never a pass", () => {
    expect(caseLine(FILE, "a case", "failed", [errorNamed("TimeoutError")]).outcome).toBe("failed");
    expect(caseLine(FILE, "a case", "failed", [errorNamed()])).toMatchObject({ errors: ["Error"], outcome: "failed" });
    expect(caseLine(FILE, "a case", "failed", [errorNamed("AssertionError")])).toMatchObject({
      errors: ["AssertionError"],
      outcome: "failed",
    });
    expect(
      caseLine(FILE, "a case", "failed", [errorNamed("AssertionError"), errorNamed("CommandFailure")]).outcome,
    ).toBe("environment");
  });

  it("write a case that was skipped, by `it.skip`, `it.runIf` or a suite of `describe.skipIf` alike, as skipped", () => {
    expect(caseLine(FILE, "a case", "skipped")).toEqual({
      file: FILE,
      name: "a case",
      state: "skipped",
      errors: [],
      outcome: "skipped",
    });
  });

  it("class a file whose import throws, with no case, as a failure of the environment whatever its errors, and the errors of a suite by their names", () => {
    expect(errorsLine(FILE, "", [errorNamed()], 0)).toEqual({
      file: FILE,
      name: "",
      state: "errors",
      errors: ["Error"],
      outcome: "environment",
    });
    expect(errorsLine(FILE, "", [errorNamed()], 3)?.outcome).toBe("failed");
    expect(errorsLine(FILE, "the session", [errorNamed("TargetRefusal")], 3)?.outcome).toBe("environment");
    expect(errorsLine(FILE, "the session", [], 3)).toBeUndefined();
  });

  it("give the lines of a file once it has ended: its errors and those of its suites", () => {
    const module = {
      relativeModuleId: FILE,
      errors: () => [],
      children: {
        allTests: function* () {
          yield {};
        },
        allSuites: function* () {
          yield { fullName: "the session", errors: () => [errorNamed()] };
          yield { fullName: "the session > a part", errors: () => [] };
        },
      },
    } as unknown as TestModule;

    expect(moduleLines(module)).toEqual([
      { file: FILE, name: "the session", state: "errors", errors: ["Error"], outcome: "failed" },
    ]);
  });
});

describe("a case that a hook kept from running (P16)", () => {
  it("carry, on a case that was skipped, the errors of the hooks of its suite and of the suites above it, by their names", () => {
    expect(caseLine(FILE, "compares the details", "skipped", [], [errorNamed("AssertionError")])).toEqual({
      file: FILE,
      name: "compares the details",
      state: "skipped",
      errors: ["AssertionError"],
      outcome: "skipped",
    });
    expect(caseLine(FILE, "compares the details", "skipped").errors).toEqual([]);
  });
});

describe("the end of a run (P16)", () => {
  it("write a line for the unhandled errors of a run, classed by their names, which a probe of Vitest 5.1.1 ended with 1 and only passed cases", () => {
    expect(runEndLines([FILE], [errorNamed()], "failed")).toEqual([
      { file: FILE, name: "unhandled errors", state: "errors", errors: ["Error"], outcome: "failed" },
    ]);
    expect(runEndLines([FILE], [errorNamed("EnvironmentFailure")], "failed")[0]?.outcome).toBe("environment");
  });

  it("write a line for a run that was interrupted, a failure of the environment, which the cases that never ran left without one", () => {
    expect(runEndLines([FILE], [], "interrupted")).toEqual([
      { file: FILE, name: "the run was interrupted", state: "errors", errors: [], outcome: "environment" },
    ]);
    expect(runEndLines([], [], "interrupted")[0]?.file).toBe("");
  });

  it("write nothing more for a run that ended with its cases alone", () => {
    expect(runEndLines([FILE], [], "passed")).toEqual([]);
    expect(runEndLines([FILE], [], "failed")).toEqual([]);
  });
});

describe("the reporter of the pass (P16)", () => {
  const folders: string[] = [];

  afterEach(() => {
    vi.unstubAllEnvs();
    for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
  });

  it("append a line of JSON for each case and for the errors of a file, to the file that its variable names", () => {
    const folder = mkdtempSync(join(tmpdir(), "pre-review-reporter-"));
    const file = join(folder, "definitions.sessions.jsonl");

    folders.push(folder);
    vi.stubEnv(SESSIONS_FILE_VARIABLE, file);

    const reporter = new PreReviewReporter();
    const module = {
      relativeModuleId: FILE,
      errors: () => [errorNamed("EnvironmentFailure")],
      children: { allTests: function* () {}, allSuites: function* () {} },
    } as unknown as TestModule;

    reporter.onTestCaseResult({
      module: { relativeModuleId: FILE },
      fullName: "compares the details",
      result: () => ({ state: "failed", errors: [errorNamed("CommandFailure")] }),
    } as unknown as TestCase);
    reporter.onTestModuleEnd(module);

    expect(
      readFileSync(file, "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line)),
    ).toEqual([
      { file: FILE, name: "compares the details", state: "failed", errors: ["CommandFailure"], outcome: "environment" },
      { file: FILE, name: "", state: "errors", errors: ["EnvironmentFailure"], outcome: "environment" },
    ]);
  });

  it("write nothing when no file is named", () => {
    vi.stubEnv(SESSIONS_FILE_VARIABLE, "");

    const reporter = new PreReviewReporter();

    expect(() =>
      reporter.onTestCaseResult({
        module: { relativeModuleId: FILE },
        fullName: "a case",
        result: () => ({ state: "passed", errors: undefined }),
      } as unknown as TestCase),
    ).not.toThrow();
  });
});

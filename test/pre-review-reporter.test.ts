// The reporter of the pass before a milestone review (SPEC-0007, "Tests", "Unit", `pre-review-reporter.test.ts`; P16;
// F14), on cases made for it, shaped as Vitest gives them to a reporter: an error of a worker is a plain object, whose
// `name` is "Error" for a class that sets none; and the errors that the helpers of the sessions raise where the
// environment failed, which it classes by their names, on a window made for them.

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { errors } from "playwright";
import { afterEach, describe, expect, it, vi } from "vitest";
import PreReviewReporter, {
  caseLine,
  ENVIRONMENT_FAILURES,
  errorsLine,
  moduleLines,
  runEndLines,
  SESSIONS_FILE_VARIABLE,
} from "../e2e/scripts/pre-review-reporter.mts";
import {
  connectApp,
  EnvironmentFailure,
  environmentStep,
  expectNoKamajiExtension,
  installExtension,
  installExtensionFile,
  selectNamespaces,
} from "../integration/__tests__/extension-helpers";

import type { Frame } from "playwright";
import type { TestCase, TestModule } from "vitest/node";

import type { AppSession } from "../integration/__tests__/extension-helpers";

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

// A window of Freelens dev as the helpers drive it, made of locators that act at once: its Extensions page lists no
// extension, as in a fresh profile, and the status of the row of the checkout never reads Enabled, as the host shows an
// extension that it did not enable, so that the wait for it times out as a locator of Playwright does; or reads `shown`,
// the one word that the page then draws in the status, which a wait for it ends at once, with `title` as its title. Its
// `evaluate` runs a function as Playwright runs one in the page, from its text, without the scope of the module that
// wrote it, on a page whose API of the host is `api`.
function windowOf(
  api: Record<string, unknown> | undefined,
  shown = "",
  title: string | null = null,
): AppSession["window"] {
  // What each locator was made by, so that one that is given to another, as `or` takes one, is written whole.
  const chains = new WeakMap<object, string>();
  const locator = (chain: string): unknown => {
    const made = new Proxy(
      {},
      {
        get: (_, key) => {
          const name = String(key);
          const waitsFor = (status: string) => chain.includes(`getByText("${status}"`);

          // No promise, so that an action that is awaited gives the locator back.
          if (name === "then") return undefined;
          if (name === "count") {
            return async () => (shown !== "" && chain.endsWith(`getByText("${shown}", object)`) ? 1 : 0);
          }
          if (name === "innerText") return async () => `@freelensapp/capi-extension\n1.0.0-0\ndevelopment\n${shown}\n`;
          if (name === "getAttribute") return async () => title;
          if (name === "$$") return async () => [];
          if (name === "waitFor") {
            return async () => {
              if (waitsFor("Enabled") && !(shown !== "" && waitsFor(shown))) {
                throw new errors.TimeoutError(`locator.waitFor: Timeout 60000ms exceeded, waiting for ${chain}`);
              }
            };
          }
          if (name === "evaluate") {
            return async (inPage: (arg: unknown) => unknown, arg: unknown) => {
              try {
                return runInNewContext(`(${inPage.toString()})(arg)`, { arg, FreelensExtensionApi: api });
              } catch (error) {
                throw new Error(`page.evaluate: ${String(error)}`);
              }
            };
          }
          return (...args: unknown[]) =>
            locator(
              `${chain}.${name}(${args
                .map((arg) =>
                  typeof arg === "string" ? JSON.stringify(arg) : (chains.get(arg as object) ?? typeof arg),
                )
                .join(", ")})`,
            );
        },
      },
    );

    chains.set(made, chain);

    return made;
  };

  return locator("window") as AppSession["window"];
}

// The API of the host in a page of Freelens: a navigation that goes nowhere.
const HOST_API = { Renderer: { Navigation: { navigate: () => undefined } } };

describe("the failures of the environment that the helpers of the sessions raise (P16; F14)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("raise an EnvironmentFailure where the checkout does not end installed and enabled, with the message and the error of the step that failed, which the reporter classes as a failure of the environment", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);

    const error: unknown = await installExtension({ window: windowOf(HOST_API) } as AppSession).then(
      () => undefined,
      (thrown: unknown) => thrown,
    );

    expect(error).toBeInstanceOf(EnvironmentFailure);
    expect((error as Error).name).toBe("EnvironmentFailure");
    expect((error as Error).cause).toBeInstanceOf(errors.TimeoutError);
    expect((error as Error).message).toBe(((error as Error).cause as Error).message);
    expect(caseLine(FILE, "a case", "failed", [{ name: (error as Error).name }]).outcome).toBe("environment");
  });

  it("raise the EnvironmentFailure of a page with no API of the host in the process of the session, since the function that runs in the page knows no class of the helpers", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);

    const error: unknown = await expectNoKamajiExtension({ window: windowOf({}) } as AppSession).then(
      () => undefined,
      (thrown: unknown) => thrown,
    );

    expect(error).toBeInstanceOf(EnvironmentFailure);
    expect((error as Error).message).toBe("The page has no Renderer API");
    expect(caseLine(FILE, "a case", "failed", [{ name: (error as Error).name }]).outcome).toBe("environment");
  });

  it("raise an EnvironmentFailure where the package installed from a file does not end installed and enabled, with the message and the error of the step that failed, as for the checkout", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);

    const error: unknown = await installExtensionFile(
      { window: windowOf(HOST_API) } as AppSession,
      "/tmp/freelens-capi-kamaji/kamaji-extension-0.1.0.tgz",
      "kamaji-extension",
    ).then(
      () => undefined,
      (thrown: unknown) => thrown,
    );

    expect(error).toBeInstanceOf(EnvironmentFailure);
    expect((error as Error).cause).toBeInstanceOf(errors.TimeoutError);
    expect((error as Error).message).toBe(((error as Error).cause as Error).message);
    expect(caseLine(FILE, "a case", "failed", [{ name: (error as Error).name }]).outcome).toBe("environment");
  });

  it("fail the check, and not the environment, where the host marks the checkout Incompatible, saying so with what the host shows of it, without waiting for the status to read Enabled, since its own engines.freelens is what the host refuses", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);

    const error: unknown = await installExtension({ window: windowOf(HOST_API, "Incompatible") } as AppSession).then(
      () => undefined,
      (thrown: unknown) => thrown,
    );

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(EnvironmentFailure);
    expect((error as Error).name).toBe("Error");
    expect((error as Error).message).toContain("Incompatible");
    expect((error as Error).message).toContain("engines.freelens");
    expect((error as Error).message).toContain('"@freelensapp/capi-extension 1.0.0-0 development Incompatible"');
    expect(caseLine(FILE, "a case", "failed", [{ name: (error as Error).name }]).outcome).toBe("failed");
  });

  it.each([
    [
      "with the reason that its status has in its title",
      "Failed in the renderer process while importing its entry point: missing",
      "Failed in the renderer process while importing its entry point: missing",
    ],
    ["and that it gives no reason, where the status has no title", null, "it gives no reason"],
  ])(
    "fail the check, and not the environment, where the host could not load the checkout, saying so %s, without waiting for the status to read Enabled, since its own code is what the host could not load",
    async (_case, title, reason) => {
      vi.spyOn(console, "log").mockImplementation(() => undefined);

      const error: unknown = await installExtension({
        window: windowOf(HOST_API, "Failed to load", title),
      } as AppSession).then(
        () => undefined,
        (thrown: unknown) => thrown,
      );

      expect(error).toBeInstanceOf(Error);
      expect(error).not.toBeInstanceOf(EnvironmentFailure);
      expect((error as Error).message).toBe(
        `The host could not load @freelensapp/capi-extension: ${reason}; its card reads "@freelensapp/capi-extension 1.0.0-0 development Failed to load"`,
      );
      expect(caseLine(FILE, "a case", "failed", [{ name: (error as Error).name }]).outcome).toBe("failed");
    },
  );

  it("raise the error of a step that the environment gives as an EnvironmentFailure with its message and the error as its cause, such as a package that cannot be downloaded, and keep the value of a step that succeeds and an error that already is one", async () => {
    const download = new Error("Downloading the Kamaji extension 0.1.0 failed: fetch failed");
    const error: unknown = await environmentStep(async () => Promise.reject(download)).then(
      () => undefined,
      (thrown: unknown) => thrown,
    );

    expect(error).toBeInstanceOf(EnvironmentFailure);
    expect((error as Error).message).toBe(download.message);
    expect((error as Error).cause).toBe(download);
    expect(caseLine(FILE, "a case", "failed", [{ name: (error as Error).name }]).outcome).toBe("environment");

    const text: unknown = await environmentStep(async () => Promise.reject("refused")).then(
      () => undefined,
      (thrown: unknown) => thrown,
    );

    expect(text).toBeInstanceOf(EnvironmentFailure);
    expect((text as Error).message).toBe("refused");

    const already = new EnvironmentFailure("No Freelens window");

    await expect(environmentStep(async () => Promise.reject(already))).rejects.toBe(already);
    await expect(environmentStep(async () => 42)).resolves.toBe(42);
  });

  it("raise an EnvironmentFailure where the application does not answer on its endpoint, with the message and the error of the connection, so that the sessions that run beside the walks end as a failure of the environment and not as a failed check", async () => {
    // An endpoint that nothing listens on: the port of a server that was just closed.
    const server = createServer();

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

    const { port } = server.address() as { port: number };

    await new Promise((resolve) => server.close(resolve));

    const error: unknown = await connectApp(`http://127.0.0.1:${port}`).then(
      () => undefined,
      (thrown: unknown) => thrown,
    );

    expect(error).toBeInstanceOf(EnvironmentFailure);
    expect((error as Error).cause).toBeInstanceOf(Error);
    expect((error as Error).message).toBe(((error as Error).cause as Error).message);
    expect(caseLine(FILE, "a case", "failed", [{ name: (error as Error).name }]).outcome).toBe("environment");
  });

  it("raise an EnvironmentFailure where the frame of a cluster has no API of the host or no store of namespaces, in the process of the session, and select the namespaces where it has", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);

    const selected: string[][] = [];
    const store = { selectNamespaces: (names: string[]) => selected.push(names), selectAll: () => selected.push([]) };
    const frameOf = (api: Record<string, unknown> | undefined) => windowOf(api) as unknown as Frame;
    const failure = async (api: Record<string, unknown> | undefined): Promise<unknown> =>
      selectNamespaces(frameOf(api), ["default"]).then(
        () => undefined,
        (thrown: unknown) => thrown,
      );

    for (const [api, message] of [
      [undefined, "The frame has no Renderer API"],
      [{}, "The frame has no Renderer API"],
      [{ Renderer: {} }, "The frame has no store of namespaces"],
      [{ Renderer: { K8sApi: {} } }, "The frame has no store of namespaces"],
    ] as const) {
      const error = await failure(api);

      expect(error).toBeInstanceOf(EnvironmentFailure);
      expect((error as Error).message).toBe(message);
      expect(caseLine(FILE, "a case", "failed", [{ name: (error as Error).name }]).outcome).toBe("environment");
    }

    await selectNamespaces(frameOf({ Renderer: { K8sApi: { namespaceStore: store } } }), ["a", "b"]);
    await selectNamespaces(frameOf({ Renderer: { K8sApi: { namespaceStore: store } } }), []);
    expect(selected).toEqual([["a", "b"], []]);
  });

  it("fetch the package of the Kamaji extension in the session of the two extensions through a step of the environment, read as text: the session drives Freelens, which no unit case starts", () => {
    const session = readFileSync("integration/__tests__/clusters-kamaji.tests.ts", "utf8");

    expect(session).toContain("await environmentStep(() => cluster.kamajiExtension());");
    expect(session).not.toMatch(/await cluster\.kamajiExtension\(\)/);
  });

  it("wait for the catalog to list the restricted identity, empty the accessible namespaces of its cluster and open it in the session of the restricted identity through one step of the environment, read as text: the session drives Freelens, which no unit case starts", () => {
    const session = readFileSync("integration/__tests__/clusters-restricted.tests.ts", "utf8");

    expect(session).toMatch(
      /frame = await environmentStep\(async \(\) => \{\s*(?:\/\/[^\n]*\s*)*await vi\.waitFor\([\s\S]*?catalogLists\(app, IDENTITY\.context\)[\s\S]*?\);\s*(?:\/\/[^\n]*\s*)*try \{\s*await emptyAccessibleNamespaces\(app\);\s*\} catch \(error\) \{[\s\S]*?\}\s*return openCluster\(app, IDENTITY\.context\);\s*\}\);/,
    );
    expect(session).not.toMatch(/frame = await openCluster\(/);
  });
});

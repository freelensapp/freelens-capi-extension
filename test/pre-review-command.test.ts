// What the command of the pass before a milestone review decides, with no effect (SPEC-0007, "Tests", "Unit",
// `pre-review-command.test.ts`; P2, P13, P16).

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import {
  ArgumentRefusal,
  descendantsOf,
  endedBeforeProblems,
  exitOf,
  FULL_THEMES,
  INTERRUPTS,
  leftProblems,
  listingOf,
  mainLogProblems,
  measureOf,
  narrowedBy,
  newOutputProblems,
  newXvfbFolder,
  outputProblems,
  PASS_ENDPOINT,
  parseArguments,
  parseTheme,
  plantedVariables,
  profileOf,
  profileProblems,
  profileTakenProblems,
  realFolderOf,
  realPathOf,
  reportRunOf,
  runFolderOf,
  sessionEnvironment,
  sessionsClosing,
  sessionsOf,
  signalsGroup,
  spawnErrorOf,
  startEnvironment,
  stillThere,
  themesOf,
  versionOfApplication,
  walkSessionsOf,
  walkSettingOf,
  walkSizes,
  writeReportFile,
} from "../e2e/scripts/pre-review-command.mts";

const SETTING = {
  cluster: "definitions" as const,
  endpoint: "http://127.0.0.1:9223",
  mainLog: "/tmp/pass/main.log",
  kubeconfig: "/tmp/pass/profile/definitions.kubeconfig",
  restricted: "/tmp/pass/profile/restricted",
  screenshots: "/state/run/freelens-dark",
  theme: { name: "freelens", variant: "dark" as const },
  records: "/tmp/pass/profile/definitions.records.jsonl",
  sessions: "/tmp/pass/profile/definitions.sessions.jsonl",
  sizes: "all" as const,
};

// Where the walk of `SETTING` runs, as the entry gives it to `walkSettingOf`.
const PLACE = {
  theme: SETTING.theme,
  cluster: SETTING.cluster,
  sizes: SETTING.sizes,
  folder: SETTING.screenshots,
  profile: "/tmp/pass/profile",
  mainLog: SETTING.mainLog,
  kubeconfig: SETTING.kubeconfig,
  restricted: SETTING.restricted,
  sessions: SETTING.sessions,
};

describe("the arguments of the command (P2)", () => {
  it("give the four themes of P3 in their order when none is given, a dark variant before a light one", () => {
    expect(themesOf([])).toEqual(FULL_THEMES);
    expect(FULL_THEMES.map((theme) => `${theme.name}:${theme.variant}`)).toEqual([
      "freelens:dark",
      "freelens:light",
      "high-contrast:dark",
      "high-contrast:light",
    ]);
    expect(
      themesOf([
        { name: "high-contrast", variant: "light" },
        { name: "freelens", variant: "light" },
        { name: "high-contrast", variant: "dark" },
      ]),
    ).toEqual([
      { name: "high-contrast", variant: "dark" },
      { name: "high-contrast", variant: "light" },
      { name: "freelens", variant: "light" },
    ]);
  });

  it("refuse a theme with no variant, or with another", () => {
    expect(parseTheme("freelens:dark")).toEqual({ name: "freelens", variant: "dark" });
    expect(() => parseTheme("freelens")).toThrow(ArgumentRefusal);
    expect(() => parseTheme("freelens:system")).toThrow(ArgumentRefusal);
    expect(() => parseArguments(["--theme", "high-contrast"])).toThrow(ArgumentRefusal);
  });

  it("give the full pass with no argument, and a narrowed one with the arguments that narrow it", () => {
    const full = parseArguments([]);

    expect(full).toEqual({
      form: "pass",
      themes: FULL_THEMES,
      clusters: ["definitions", "demo"],
      freelens: undefined,
      output: undefined,
      walkOnly: false,
      sizes: undefined,
    });
    expect(full.form === "pass" && narrowedBy(full)).toEqual([]);

    const narrowed = parseArguments([
      "--theme",
      "freelens:light",
      "--cluster",
      "demo",
      "--walk-only",
      "--sizes",
      "base",
    ]);

    expect(narrowed.form === "pass" && narrowedBy(narrowed)).toEqual([
      "the theme freelens-dark was not asked",
      "the theme high-contrast-dark was not asked",
      "the theme high-contrast-light was not asked",
      "the cluster definitions was not asked",
      "--walk-only left out the sessions of the views",
      "--sizes base: no walk took the small and the large sizes",
    ]);
  });

  it("refuse the second form without --attach, without --profile, and the first form with them", () => {
    const walk = ["walk", "--theme", "freelens:dark", "--cluster", "demo", "--output", "/out"];

    expect(() => parseArguments([...walk, "--profile", "/tmp/p"])).toThrow("--attach");
    expect(() => parseArguments([...walk, "--attach", "http://127.0.0.1:9223"])).toThrow("--profile");
    expect(parseArguments([...walk, "--attach", "http://127.0.0.1:9223", "--profile", "/tmp/p"])).toMatchObject({
      form: "walk",
      attach: "http://127.0.0.1:9223",
      profile: "/tmp/p",
      theme: { name: "freelens", variant: "dark" },
      cluster: "demo",
    });
    expect(() => parseArguments(["--attach", "http://127.0.0.1:9223"])).toThrow(ArgumentRefusal);
  });

  it("take in the second form alone the package that --packaged names, and no checkout of Freelens with it (SPEC-0027, P10)", () => {
    const packaged = ["--packaged", "@freelensapp/capi-extension@next"];
    const walk = [
      "walk",
      ...["--attach", "http://127.0.0.1:9223", "--profile", "/tmp/p"],
      ...["--theme", "freelens:dark", "--cluster", "demo", "--output", "/out"],
    ];

    expect(parseArguments([...walk, ...packaged])).toMatchObject({ form: "walk", packaged: packaged[1] });
    expect(parseArguments(walk)).toMatchObject({ form: "walk", packaged: undefined });
    expect(() => parseArguments([...walk, ...packaged, "--freelens", "/f"])).toThrow("takes no --freelens");
    expect(() => parseArguments([...walk, "--packaged"])).toThrow("--packaged takes a value");
    expect(() => parseArguments(packaged)).toThrow("belongs to the form walk");
  });

  it("refuse the third form with two folders and no --output", () => {
    expect(() => parseArguments(["report", "/a", "/b"])).toThrow("--output");
    expect(parseArguments(["report", "/a", "/b", "--output", "/c"])).toEqual({
      form: "report",
      folders: ["/a", "/b"],
      output: "/c",
      themes: FULL_THEMES,
      clusters: ["definitions", "demo"],
      walkOnly: false,
    });
    expect(parseArguments(["report", "/a"])).toMatchObject({ form: "report", folders: ["/a"], output: undefined });
  });

  it("refuse in the third form the arguments of how a walk runs, which it would ignore", () => {
    for (const argument of [
      ["--sizes", "base"],
      ["--freelens", "/f"],
      ["--attach", "http://127.0.0.1:9223"],
      ["--profile", "/p"],
      ["--packaged", "/p.tgz"],
    ]) {
      expect(() => parseArguments(["report", "/a", ...argument]), argument[0]).toThrow(ArgumentRefusal);
    }
    expect(() => parseArguments(["report", "/a", "--theme", "freelens"])).toThrow(ArgumentRefusal);
    expect(() => parseArguments(["report", "/a", "--cluster", "kind"])).toThrow(ArgumentRefusal);
  });

  it("give the third form the walks that a run asked, the full pass with none, and those that the inputs of a dispatch narrowed, by request (P4, P16)", () => {
    const full = parseArguments(["report", "/a"]);

    expect(full.form === "report" && reportRunOf(full)).toEqual({
      asked: [
        "freelens-dark definitions",
        "freelens-dark demo",
        "freelens-light definitions",
        "freelens-light demo",
        "high-contrast-dark definitions",
        "high-contrast-dark demo",
        "high-contrast-light definitions",
        "high-contrast-light demo",
      ],
      narrowed: [],
      byRequest: false,
      walkOnly: false,
      output: "/a",
      environment: [],
      sizes: {
        "freelens-dark definitions": "all",
        "freelens-dark demo": "all",
        "freelens-light definitions": "base",
        "freelens-light demo": "base",
        "high-contrast-dark definitions": "base",
        "high-contrast-dark demo": "base",
        "high-contrast-light definitions": "base",
        "high-contrast-light demo": "base",
      },
    });

    const asked = parseArguments([
      "report",
      "/a",
      "/b",
      "--output",
      "/c",
      "--theme",
      "high-contrast:light",
      "--theme",
      "freelens:light",
      "--cluster",
      "demo",
      "--walk-only",
    ]);

    expect(asked).toMatchObject({
      form: "report",
      themes: [
        { name: "high-contrast", variant: "light" },
        { name: "freelens", variant: "light" },
      ],
      clusters: ["demo"],
      walkOnly: true,
    });
    expect(asked.form === "report" && reportRunOf(asked)).toEqual({
      asked: ["high-contrast-light demo", "freelens-light demo"],
      narrowed: [
        "the theme freelens-dark was not asked",
        "the theme high-contrast-dark was not asked",
        "the cluster definitions was not asked",
        "--walk-only left out the sessions of the views",
      ],
      byRequest: true,
      sizes: { "high-contrast-light demo": "all", "freelens-light demo": "base" },
      walkOnly: true,
      output: "/c",
      environment: [],
    });
  });

  it("expect of a walk the sessions that the order of P2 gives it for the --walk-only of the run that the report judges, whatever the closing line of its file names (P14)", () => {
    const left = sessionsClosing([], []);

    expect(sessionsOf("definitions", false).slice(1).length).toBeGreaterThan(0);
    expect(walkSessionsOf("definitions", false, [left])).toEqual({
      sessions: [],
      sessionsEnd: left,
      expectedSessions: sessionsOf("definitions", false).slice(1),
    });
    expect(walkSessionsOf("demo", false, [left]).expectedSessions).toEqual(sessionsOf("demo", false).slice(1));
    expect(
      walkSessionsOf("definitions", true, [sessionsClosing(sessionsOf("definitions", false), [])]).expectedSessions,
    ).toEqual([]);
  });

  it("write the report into the folder of the run, made first, since the folder of --output may be new (P4)", () => {
    const calls: string[][] = [];
    const file = writeReportFile("/out/new", "# Pre-review report\n", {
      mkdir: (path) => {
        calls.push(["mkdir", path]);
      },
      write: (path, text) => {
        calls.push(["write", path, text]);
      },
    });

    expect(file).toBe("/out/new/report.md");
    expect(calls).toEqual([
      ["mkdir", "/out/new"],
      ["write", "/out/new/report.md", "# Pre-review report\n"],
    ]);
  });

  it("give each walk its sizes from --sizes, else all in the first theme of the first form and 1280 alone after it and in the second form", () => {
    expect(walkSizes("pass", undefined, 0)).toBe("all");
    expect(walkSizes("pass", undefined, 1)).toBe("base");
    expect(walkSizes("pass", "base", 0)).toBe("base");
    expect(walkSizes("walk", undefined, 0)).toBe("base");
    expect(walkSizes("walk", "all", 0)).toBe("all");
  });
});

describe("the folders and the profile of a run (P2, P13)", () => {
  it("make the folder of a run beside the state folder of the scripts, by its time in UTC and its commit", () => {
    const started = new Date("2026-12-02T19:30:05.123Z");

    expect(runFolderOf({ XDG_STATE_HOME: "/state" }, "/home/u", started, "0123456789abcdef")).toBe(
      "/state/freelens-capi-extension-pre-review/20261202T193005Z-0123456789ab",
    );
    expect(runFolderOf({}, "/home/u", started, "0123456789abcdef")).toBe(
      "/home/u/.local/state/freelens-capi-extension-pre-review/20261202T193005Z-0123456789ab",
    );
  });

  it("refuse a folder inside the checkout or inside the state folder of the scripts", () => {
    expect(
      outputProblems("/state/freelens-capi-extension-pre-review/run", "/work/capi", "/state/freelens-capi-extension"),
    ).toEqual([]);
    expect(outputProblems("/work/capi/out", "/work/capi", "/state/freelens-capi-extension")).toEqual([
      "The folder of a run is never inside the checkout",
    ]);
    expect(
      outputProblems("/state/freelens-capi-extension/run", "/work/capi", "/state/freelens-capi-extension"),
    ).toEqual(["The folder of a run is never inside the state folder of the scripts"]);
    expect(outputProblems("out", "/work/capi", "/state/freelens-capi-extension")).toHaveLength(1);
  });

  it("seed the profile of a theme with its sync entries and the two preferences, in a folder of the temporary directory as the process reads it", () => {
    expect(
      profileOf("/tmp/pass-1", FULL_THEMES[2], ["/tmp/pass-1/definitions.kubeconfig"], "/tmp/pass-1/restricted"),
    ).toEqual({
      file: join("/tmp/pass-1", "FreelensDev", "lens-user-store.json"),
      store: {
        preferences: {
          syncKubeconfigEntries: [
            { filePath: "/tmp/pass-1/definitions.kubeconfig" },
            { filePath: "/tmp/pass-1/restricted" },
          ],
          theme: "high-contrast",
          themeVariant: "dark",
        },
      },
    });
    expect(profileProblems("/var/folders/x/T/pass-1", "/var/folders/x/T")).toEqual([]);
    expect(profileProblems("/private/var/folders/x/T/pass-1", "/var/folders/x/T")).toHaveLength(1);
  });

  it("take the profile when its userData is the folder of the pass joined with FreelensDev, and not otherwise (F11)", () => {
    expect(profileTakenProblems("/tmp/pass-1/FreelensDev", "/tmp/pass-1")).toEqual([]);
    expect(profileTakenProblems("/home/u/.config/FreelensDev", "/tmp/pass-1")).toEqual([
      "The application took the profile /home/u/.config/FreelensDev, not the one of the pass, /tmp/pass-1/FreelensDev",
    ]);
    expect(profileTakenProblems(undefined, "/tmp/pass-1")).toHaveLength(1);
    expect(profileTakenProblems("/tmp/pass-1", "/tmp/pass-1")).toHaveLength(1);
    expect(profileTakenProblems("/tmp/pass-1/Freelens", "/tmp/pass-1")).toHaveLength(1);
  });

  it("take that of the official package when its userData is the folder joined with Freelens, and not that of Freelens dev (SPEC-0027, F10)", () => {
    expect(profileTakenProblems("/tmp/pass-1/Freelens", "/tmp/pass-1", true)).toEqual([]);
    expect(profileTakenProblems("/tmp/pass-1/FreelensDev", "/tmp/pass-1", true)).toEqual([
      "The application took the profile /tmp/pass-1/FreelensDev, not the one of the pass, /tmp/pass-1/Freelens",
    ]);
  });
});

describe("the version that the application says (SPEC-0027, P10)", () => {
  // The page runs the text of the function, with its own globals and with nothing of the module.
  const said = (globals: object): unknown => runInNewContext(`(${versionOfApplication})()`, globals);

  it("is nothing before the API of the extensions is there, and nothing while its read throws, and then the version", () => {
    const starting = {
      get version(): string {
        throw new Error('Tried to inject "build-version" before initialization was complete');
      },
    };

    expect(said({})).toBeUndefined();
    expect(said({ FreelensExtensionApi: { Common: { App: starting } } })).toBeUndefined();
    expect(said({ FreelensExtensionApi: { Common: { App: { version: "2.2.0" } } } })).toBe("2.2.0");
  });
});

describe("the folders as the file system names them (P13)", () => {
  it("refuse a case variant of the checkout as the checkout itself where the file system ignores the case, as that of macOS does", () => {
    const checkout = mkdtempSync(join(tmpdir(), "freelens-capi-pre-review-case-"));

    try {
      const real = realPathOf(checkout) as string;
      const variant = join(dirname(checkout), basename(checkout).toUpperCase());

      expect(realPathOf(join(checkout, "not-there"))).toBeUndefined();
      if (existsSync(variant)) {
        expect(realFolderOf(join(variant, "run"), realPathOf)).toBe(join(real, "run"));
        expect(outputProblems(realFolderOf(join(variant, "run"), realPathOf), real, "/state")).toEqual([
          "The folder of a run is never inside the checkout",
        ]);
      } else {
        expect(realFolderOf(join(variant, "run"), realPathOf)).toBe(
          join(realPathOf(dirname(checkout)) as string, basename(variant), "run"),
        );
      }
    } finally {
      rmSync(checkout, { recursive: true, force: true });
    }
  });
});

describe("the folder of a new run (P13)", () => {
  it("read a folder through its links, from the nearest folder of it that exists, so that a link into the checkout is refused", () => {
    const real = (path: string) =>
      ({ "/home/someone/link": "/work/capi", "/home/someone": "/home/someone", "/": "/" })[path];

    expect(realFolderOf("/home/someone/link/run", real)).toBe("/work/capi/run");
    expect(outputProblems(realFolderOf("/home/someone/link/run", real), "/work/capi", "/state")).toEqual([
      "The folder of a run is never inside the checkout",
    ]);
    expect(realFolderOf("/home/someone/new/run", real)).toBe("/home/someone/new/run");
  });

  it("refuse, in the first form, an output folder that holds files, and take one that is not there or is empty", () => {
    expect(newOutputProblems(undefined)).toEqual([]);
    expect(newOutputProblems([])).toEqual([]);
    expect(newOutputProblems(["run.jsonl", "freelens-dark"])).toEqual([
      "The folder of a run is new or empty, and --output holds 2 files or folders",
    ]);
  });
});

describe("the sessions and their variables (P2)", () => {
  it("run the sessions of each cluster in their order, one file at a time, and the walk alone with --walk-only", () => {
    expect(sessionsOf("definitions", false)).toEqual([
      "integration/__tests__/pre-review.tests.ts",
      "integration/__tests__/clusters-restricted.tests.ts",
      "integration/__tests__/clusters-kamaji.tests.ts",
    ]);
    expect(sessionsOf("demo", false)).toEqual([
      "integration/__tests__/pre-review-real.tests.ts",
      "integration/__tests__/clusters-real.tests.ts",
      "integration/__tests__/cluster-tree-real.tests.ts",
    ]);
    expect(sessionsOf("demo", true)).toEqual(["integration/__tests__/pre-review-real.tests.ts"]);
  });

  it("give every session each variable that it reads, remove CI even when the command was given it, and leave none of the person", () => {
    const env = sessionEnvironment(
      {
        PATH: "/bin",
        CI: "true",
        TEST_FIXTURE_STATE: "healthy",
        TEST_PLANT_WRITE: "1",
        KUBECONFIG: "/home/u/.kube/config",
      },
      SETTING,
    );

    expect(env).toEqual({
      PATH: "/bin",
      FREELENS_CDP_URL: SETTING.endpoint,
      FREELENS_MAIN_LOG: SETTING.mainLog,
      TEST_KIND_CLUSTER_NAME: "freelens-capi-definitions",
      KUBECONFIG: SETTING.kubeconfig,
      TEST_RESTRICTED_KUBECONFIG_FOLDER: SETTING.restricted,
      TEST_SCREENSHOTS_DIR: SETTING.screenshots,
      TEST_THEME: "freelens",
      TEST_THEME_VARIANT: "dark",
      TEST_PRE_REVIEW_RECORDS: SETTING.records,
      TEST_PRE_REVIEW_SIZES: "all",
      TEST_PRE_REVIEW_SESSIONS: SETTING.sessions,
    });
    expect(sessionEnvironment({}, { ...SETTING, cluster: "demo" })).toMatchObject({
      TEST_KIND_CLUSTER_NAME: "freelens-capi-management",
    });
    expect(sessionEnvironment({}, { ...SETTING, cluster: "demo" }).TEST_RESTRICTED_KUBECONFIG_FOLDER).toBeUndefined();
  });

  it("give the sessions of the first form the endpoint of the application that it started", () => {
    const args = parseArguments(["--theme", "freelens:dark", "--cluster", "definitions"]);

    if (args.form !== "pass") throw new Error("not the first form");

    const setting = walkSettingOf(args, PLACE);

    expect(setting).toEqual({
      ...SETTING,
      endpoint: PASS_ENDPOINT,
      records: "/state/run/freelens-dark/definitions.records.jsonl",
    });
    expect(sessionEnvironment({ FREELENS_CDP_URL: "http://127.0.0.1:9333" }, setting).FREELENS_CDP_URL).toBe(
      "http://127.0.0.1:9223",
    );
  });

  it("give the sessions of the second form the endpoint of --attach, whose profile the command checked, never another", () => {
    const args = parseArguments([
      "walk",
      ...["--attach", "http://127.0.0.1:9333", "--profile", "/tmp/its-profile"],
      ...["--theme", "freelens:dark", "--cluster", "definitions", "--output", "/state/run"],
    ]);

    if (args.form !== "walk") throw new Error("not the second form");

    const setting = walkSettingOf(args, PLACE);

    expect(setting.endpoint).toBe("http://127.0.0.1:9333");
    expect(sessionEnvironment({ TEST_EXTENSION: "/its.tgz" }, setting).TEST_EXTENSION).toBeUndefined();
    expect(
      sessionEnvironment({}, walkSettingOf({ ...args, packaged: "@freelensapp/capi-extension@next" }, PLACE)),
    ).toMatchObject({ TEST_EXTENSION: "@freelensapp/capi-extension@next" });
    expect(sessionEnvironment({ FREELENS_CDP_URL: "http://127.0.0.1:9223" }, setting).FREELENS_CDP_URL).toBe(
      "http://127.0.0.1:9333",
    );
  });

  it("refuse to start with a variable of a planted run that holds a value", () => {
    expect(plantedVariables({ TEST_PLANT_WRITE: "1", TEST_PLANT_COLOR: "", PATH: "/bin" })).toEqual([
      "TEST_PLANT_WRITE",
    ]);
    expect(plantedVariables({ PATH: "/bin" })).toEqual([]);
  });

  it("name no file that registers a planted case", () => {
    for (const file of [...sessionsOf("definitions", false), ...sessionsOf("demo", false)]) {
      const text = (() => {
        try {
          return readFileSync(file, "utf8");
        } catch {
          return "";
        }
      })();

      expect(text, file).not.toMatch(/it(\.runIf|\.skipIf)?\([^)]*TEST_PLANT_/);
      expect(file).not.toMatch(/plants/);
    }
  });
});

// A command that no workstation has, by a name built at run time, which no tool takes for a binary of the project.
const MISSING_COMMAND = ["freelens-capi", "pre-review", "missing-command"].join("-");

describe("the start and the end of the application (P2; F6)", () => {
  it("say when the process that the command started had ended before the end, its processes neither checked nor ended", () => {
    expect(endedBeforeProblems(true)).toEqual([]);
    expect(endedBeforeProblems(false)).toEqual([
      "The process that the command started had ended before the end of the application, so the processes of its start were neither checked nor ended",
    ]);
  });

  it("handle Ctrl-C, a TERM and a closed terminal, which pre-review-run.test.ts sends to a run", () => {
    expect(INTERRUPTS).toEqual(["SIGINT", "SIGTERM", "SIGHUP"]);
  });

  it("name a listing of the processes that could not be read as a problem of the end, never a throw before its TERM", () => {
    const failed = spawnSync(MISSING_COMMAND, ["-A", "-o", "pid=", "-o", "ppid="], {
      encoding: "utf8",
    });

    expect(listingOf("ps", failed)).toEqual({
      text: "",
      problem: expect.stringMatching(/^The end could not list the processes with ps: .*ENOENT/),
    });
    expect(listingOf("ps", { stdout: "4242 1\n" })).toEqual({ text: "4242 1\n" });
  });

  it("hold the error of a spawn that failed, a command that the workstation does not have, for the wait for the start, never as an error that nothing handles", async () => {
    const child = spawn(MISSING_COMMAND, ["-a", "pnpm", "dev"], {
      detached: true,
      stdio: "ignore",
    });
    const failed = spawnErrorOf(child);

    child.unref();
    expect(failed()).toBeUndefined();
    for (let tries = 0; tries < 100 && failed() === undefined; tries++) {
      await new Promise((done) => setTimeout(done, 20));
    }
    expect(child.pid).toBeUndefined();
    expect(failed()).toMatch(/ENOENT/);
  });

  it("signal the group of the start only while its leader, the process that the command started, is alive, never after, whatever process of it still shows", () => {
    expect(signalsGroup(true, 4242)).toBe(true);
    expect(signalsGroup(false, 4242)).toBe(false);
    expect(signalsGroup(true, 0)).toBe(false);
  });

  it("start Freelens dev with TURBO_LOG_ORDER=stream and the folder of the profile, on a workstation as in CI", () => {
    expect(startEnvironment({ PATH: "/bin", TURBO_LOG_ORDER: "grouped" }, "/tmp/pass-1")).toEqual({
      PATH: "/bin",
      FREELENS_INTEGRATION_TESTING_DIR: "/tmp/pass-1",
      TURBO_LOG_ORDER: "stream",
    });
  });

  it("fail the environment on a main log with no line once the endpoint answers", () => {
    expect(mainLogProblems("freelens:dev: info: starting\n")).toEqual([]);
    expect(mainLogProblems("  \n")).toEqual(["The main log holds no line once the endpoint answers"]);
  });

  it("find the descendants on macOS from a listing of ps, a grandchild among them", () => {
    // A grandchild may come before its parent in a listing, by the order of the ids.
    const listing = "  1     0\n  99   101\n 100     1\n 101   100\n 102   101\n 200     1\n";

    expect(descendantsOf(listing, 100)).toEqual([99, 101, 102]);
    expect(descendantsOf(listing, 200)).toEqual([]);
  });

  it("give none left after the end, and name one left, which gives 2", () => {
    const recorded = [101, 102];

    expect(leftProblems(stillThere(recorded, "  1 0\n 200 1\n"))).toEqual([]);
    expect(leftProblems(stillThere(recorded, "  1 0\n 102 1\n"))).toEqual([
      "The end of the application left the processes 102",
    ]);
    expect(leftProblems([4321])).toEqual(["The end of the application left the processes 4321"]);
  });

  it("find the folder of xvfb-run that the start made as the one new, and none with none or two new", () => {
    expect(newXvfbFolder(["xvfb-run.aaa"], ["xvfb-run.aaa", "xvfb-run.bbb", "other"])).toEqual({
      folder: "xvfb-run.bbb",
    });
    expect(newXvfbFolder(["xvfb-run.aaa"], ["xvfb-run.aaa"])).toEqual({
      note: "No folder of xvfb-run was made by the start: none removed",
    });
    expect(newXvfbFolder([], ["xvfb-run.a1", "xvfb-run.b2"])).toEqual({
      note: "2 folder of xvfb-run was made by the start: none removed",
    });
  });
});

describe("what each part of a run took (F7)", () => {
  it("write a measure of a part, from its start to its end in milliseconds, in seconds to a tenth, as a record that the report writes under Measured", () => {
    expect(measureOf("the build of the extension, once for the run", 1_000, 13_340)).toEqual({
      type: "measured",
      text: "the build of the extension, once for the run: 12.3 s",
    });
    expect(measureOf("integration/__tests__/pre-review.tests.ts, its invocation of Vitest", 0, 754_060)).toEqual({
      type: "measured",
      text: "integration/__tests__/pre-review.tests.ts, its invocation of Vitest: 754.1 s",
    });
    expect(measureOf("the end of the application", 5_000, 5_900)).toEqual({
      type: "measured",
      text: "the end of the application: 0.9 s",
    });
  });
});

describe("the exit of a run (P16)", () => {
  it("give 0, 1, 2 and 3, the first of 2, 1, 3 and 0 that holds, with every verdict that holds in the first lines", () => {
    expect(exitOf({ failed: 0, environment: 0, notRun: 0 })).toEqual({
      exit: 0,
      verdicts: ["Every automated check passed"],
    });
    expect(exitOf({ failed: 2, environment: 0, notRun: 0 })).toEqual({ exit: 1, verdicts: ["FAILED"] });
    expect(exitOf({ failed: 0, environment: 1, notRun: 0 })).toEqual({ exit: 2, verdicts: ["The environment failed"] });
    expect(exitOf({ failed: 0, environment: 0, notRun: 4 })).toEqual({ exit: 3, verdicts: ["Incomplete"] });
    expect(exitOf({ failed: 1, environment: 1, notRun: 3 })).toEqual({
      exit: 2,
      verdicts: ["The environment failed", "FAILED", "Incomplete"],
    });
    expect(exitOf({ failed: 1, environment: 0, notRun: 3 }).exit).toBe(1);
  });
});

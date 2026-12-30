// The steps of `pnpm test:long`, what it gives them and what it says of them, with no app and no cluster
// (docs/development/TESTING.md, "The long suite").

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  endOf,
  environmentOf,
  LAPS,
  parseLongSuite,
  planOf,
  startProblems,
  tableOf,
} from "../e2e/scripts/long-suite-steps.mts";
import { IP_ADDRESSES_WINDOW_SECONDS } from "../integration/__tests__/ip-address-expectations";
import integration, { LONG_SCOPE_SESSIONS } from "../vitest.integration.config";

import type { LongStep } from "../e2e/scripts/long-suite-steps.mts";

const root = join(import.meta.dirname, "..");
const { scripts } = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { scripts: Record<string, string> };
const testing = readFileSync(join(root, "docs/development/TESTING.md"), "utf8");
const steps = Object.values(LAPS).flatMap((laps) => laps.flatMap((lap) => lap.steps));
const names = (plan: readonly LongStep[]) => plan.map((step) => step.name);

// The seconds from the apply of the fixtures in which their rows and their marks hold (SPEC-0004, "Notes and
// deviations"), and the most that an apply of every state took.
const WINDOW = 25 * 60;
const SLOWEST_APPLY = 364;

// The slowest run of each step and its limit, by the table of TESTING.md, "What the steps take".
const taken = new Map(
  [...testing.matchAll(/^\| `([a-z-]+)` +\| +\d+ \| +(\d+) \| +(\d+) \|$/gm)].map(([, name, slowest, limit]) => [
    name,
    { slowest: Number(slowest), limit: Number(limit) },
  ]),
);

function limitOf(name: string): number {
  return steps.find((step) => step.name === name)?.limit ?? Number.NaN;
}

describe("the steps of the long suite", () => {
  it("run every session once, on the cluster of the definitions or on the real project, and nothing that no script of package.json names", async () => {
    const files = readdirSync(join(root, "integration/__tests__"))
      .filter((name) => name.endsWith(".tests.ts"))
      .map((name) => `integration/__tests__/${name}`);
    const apart = integration.test?.exclude ?? [];
    const run: string[] = [];

    for (const { script, args } of steps) {
      const config = /^vitest run --config (vitest\.\S+)$/.exec(scripts[script] ?? "")?.[1];

      expect(config, script).toBeDefined();
      if (script === "test:real-project") continue;
      if (script === "test:integration") {
        const left = args.filter((_arg, index) => args[index - 1] === "--exclude");
        const named = args.filter((arg, index) => arg !== "--exclude" && args[index - 1] !== "--exclude");

        run.push(...(named.length ? named : files.filter((file) => !apart.includes(file) && !left.includes(file))));
      } else {
        const { default: own } = (await import(
          join(root, config as string)
        )) as typeof import("../vitest.integration.config");

        run.push(...((own.test?.include as string[] | undefined) ?? []));
      }
    }
    expect(run.toSorted()).toEqual(files.toSorted());
  });

  it("have a limit of at least one and a half times their slowest run, which TESTING.md gives with it", () => {
    expect([...taken.keys()]).toEqual(names(steps));
    for (const step of steps) {
      const row = taken.get(step.name);

      expect(row?.limit, step.name).toBe(step.limit);
      expect(step.limit, step.name).toBeGreaterThanOrEqual(1.5 * (row?.slowest ?? Number.NaN));
    }
  });

  it("read the fixtures inside the window of their apply", () => {
    // The two laps of the walk, each about 15 seconds after an apply, the second made by the walk itself, and both with
    // the starts of the app inside its limit.
    const walk = readFileSync(join(root, "integration/__tests__/pre-review.tests.ts"), "utf8");
    const [first, second] = ["PLACES_SECONDS", "SECOND_PLACES_SECONDS"].map((name) =>
      Number(new RegExp(`^const ${name} = (\\d+);$`, "m").exec(walk)?.[1]),
    );

    for (const places of [first, second]) expect(SLOWEST_APPLY + 15 + places).toBeLessThanOrEqual(WINDOW);
    expect(first + SLOWEST_APPLY + 15 + second + 240).toBeLessThanOrEqual(limitOf("walk"));

    // The sessions that read the rows of every state, each at its slowest and the last at its limit, on one apply.
    const readers = ["machines", "machine-deployments", "machine-pools", "control-planes", "cluster-classes"];
    const lap = LAPS.definitions.find((each) => names(each.steps).includes("machines"));
    const before = readers.slice(0, -1).reduce((sum, name) => sum + (taken.get(name)?.slowest ?? Number.NaN), 0);

    expect(lap?.fixtures).toBe("all");
    expect(names(lap?.steps ?? []).slice(0, readers.length)).toEqual(readers);
    expect(SLOWEST_APPLY + before + limitOf("cluster-classes")).toBeLessThanOrEqual(WINDOW);

    // The session of the IP addresses right after the apply of its own set.
    expect(LAPS.definitions.at(-1)).toMatchObject({
      fixtures: "ip-addresses",
      steps: [{ name: "ip-addresses" }, {}, {}, {}, {}],
    });
    expect(limitOf("ip-addresses")).toBeLessThan(IP_ADDRESSES_WINDOW_SECONDS);
  });
});

describe("the plan of a run", () => {
  it("applies the fixtures before each lap, and none on the real project", () => {
    expect(names(planOf("definitions", []))).toEqual([
      "fixtures all",
      "views",
      "fixtures all",
      "walk",
      "fixtures all",
      "machines",
      "machine-deployments",
      "machine-pools",
      "control-planes",
      "cluster-classes",
      "restricted",
      "events",
      "providers",
      "fixtures ip-addresses",
      "ip-addresses",
      "cluster-resource-sets",
      "health-checks",
      "actions",
      "large",
    ]);
    expect(names(planOf("real-project", []))).toEqual(["tests", "sessions"]);
  });

  it("takes the steps chosen in the order of the suite, after an apply of every state", () => {
    expect(names(planOf("definitions", ["restricted", "machines"]))).toEqual([
      "fixtures all",
      "machines",
      "restricted",
    ]);
    expect(names(planOf("definitions", ["health-checks"]))).toEqual([
      "fixtures all",
      "fixtures ip-addresses",
      "health-checks",
    ]);
  });

  it("refuses a suite or a step that is not there, with those that are", () => {
    expect(parseLongSuite(["definitions", "walk"])).toEqual({ suite: "definitions", chosen: ["walk"] });
    expect(() => parseLongSuite([])).toThrow("pnpm test:long <definitions|real-project> [<step>...]");
    expect(() => parseLongSuite(["all"])).toThrow("pnpm test:long <definitions|real-project> [<step>...]");
    expect(() => parseLongSuite(["real-project", "walk"])).toThrow(
      "walk: no step of real-project, whose steps are tests, sessions",
    );
  });
});

describe("what a run gives its steps", () => {
  it("sets the variables of the sessions of its cluster, and leaves out those of another run", () => {
    const env = { PATH: "/bin", FREELENS_MAIN_LOG: "/log", TEST_SCOPE: "short", TEST_PLANT_ROWS: "1", CI: undefined };

    expect(environmentOf("definitions", env, "/home/user")).toEqual({
      PATH: "/bin",
      FREELENS_MAIN_LOG: "/log",
      CI: "true",
      FREELENS_CDP_URL: "http://127.0.0.1:9223",
      KUBECONFIG: "/home/user/.local/state/freelens-capi-extension/freelens-capi-definitions/kubeconfig",
      TEST_KIND_CLUSTER_NAME: "freelens-capi-definitions",
      TEST_FIXTURE_STATE: "healthy,kamaji-healthy",
      TEST_RESTRICTED_KUBECONFIG_FOLDER: "/home/user/freelens-capi-restricted",
    });
    expect(
      environmentOf(
        "real-project",
        { XDG_STATE_HOME: "/state", FREELENS_CDP_URL: "http://127.0.0.1:1", TEST_WORKLOAD_KUBECONFIG_FOLDER: "/w" },
        "/home/user",
      ),
    ).toEqual({
      XDG_STATE_HOME: "/state",
      CI: "true",
      FREELENS_CDP_URL: "http://127.0.0.1:1",
      KUBECONFIG: "/state/freelens-capi-extension/freelens-capi-management/kubeconfig",
      TEST_KIND_CLUSTER_NAME: "freelens-capi-management",
      TEST_WORKLOAD_KUBECONFIG_FOLDER: "/w",
    });
  });

  it("says before it starts everything that is not there", () => {
    const env = environmentOf("definitions", { FREELENS_MAIN_LOG: "/log" }, "/home/user");

    expect(startProblems("definitions", env, "/checkout", () => true, true)).toEqual([]);
    expect(startProblems("definitions", env, "/checkout", () => false, false)).toEqual([
      "dist/ is not built: run pnpm build",
      `${env.KUBECONFIG} is not there: run pnpm e2e:cluster:up:definitions and e2e:cluster:up:bare`,
      "/home/user/freelens-capi-restricted is not there: make it for your user alone, list it in the profile, start Freelens dev again",
      "FREELENS_MAIN_LOG does not name the file of the output of Freelens dev",
      "Freelens dev does not answer on http://127.0.0.1:9223: start it",
    ]);
  });
});

describe("the end of a run", () => {
  it("names how each step ended, in a table", () => {
    const ended = { status: 0, signal: null, limit: false };
    const [views, walk] = steps;

    expect(endOf(ended)).toBe("passed");
    expect(endOf({ ...ended, status: 1 })).toBe("failed");
    expect(endOf({ status: null, signal: "SIGTERM", limit: true })).toBe("cut at its limit");
    expect(endOf({ status: null, signal: "SIGTERM", limit: false })).toBe("ended by SIGTERM");
    expect(endOf({ status: null, signal: null, limit: false, error: "spawn pnpm ENOENT" })).toBe(
      "did not run: spawn pnpm ENOENT",
    );
    expect(
      tableOf([
        { step: views, seconds: 312.4, end: "passed" },
        { step: walk, seconds: 0, end: "not run" },
      ]),
    ).toBe(
      ["Step   Seconds  Limit  End", "views      312   1500  passed", "walk         0   2460  not run"].join("\n"),
    );
  });
});

describe("the short scope of pnpm test:integration", () => {
  it("leaves out sessions that are there, and that the long suite runs", () => {
    for (const file of LONG_SCOPE_SESSIONS) {
      expect(readFileSync(join(root, file), "utf8"), file).not.toBe("");
      expect(integration.test?.exclude, file).not.toContain(file);
    }
  });
});

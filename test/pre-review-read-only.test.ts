// The first proof of "Safety" of SPEC-0007 ("Tests", "Unit", `pre-review-read-only.test.ts`): the modules of the walk
// of the pass before a milestone review, by the paths of P1, send no write. Each is read as text, and fails on a call
// of kubectl with a verb other than `get`, on a name of what the scripts apply or remove objects with
// (`applyObjects`, `removeObjects` and the commands of the fixtures), and on a call of the API of the host or a
// request that is no read, as `src/renderer/read-only.test.ts` reads the modules of the views. Each pattern is tried on
// a line written for it, so that a pattern that matches nothing cannot pass for a clean module. The session of the
// plants, which plants writes on purpose, is no module of the walk, and the test does not read it; nor does it read the
// helpers that the walk imports, which the second proof, the record of the requests of the frames, covers when the
// walk runs. The test reads the files with the modules of Node, which tests may import (AGENTS.md, "Biome").

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LAP_APPLY } from "../e2e/scripts/pre-review-apply.mts";

const REPOSITORY = join(import.meta.dirname, "..");

// The modules of the walk (SPEC-0007, P1): the two sessions, what they share, the case of the theme and the screenshot,
// the catalog and the checks.
const MODULES = [
  "integration/__tests__/pre-review.tests.ts",
  "integration/__tests__/pre-review-real.tests.ts",
  "integration/__tests__/pre-review-walk.ts",
  "integration/__tests__/theme-shots.ts",
  "e2e/scripts/pre-review-catalog.mts",
  "e2e/scripts/pre-review-checks.mts",
];

// The modules of the walk that a later pull request of SPEC-0007 brings, none since the walk on the demo cluster came
// with the second. A pending module that is there is read, and the case fails until it leaves this list.
const PENDING: readonly string[] = [];

const PLANTS = "integration/__tests__/pre-review-plants.tests.ts";

// The one write of a walk: the apply of the fixtures between the two laps of that of the cluster of the definitions, by
// the scripts of the environment, in a process of its own (P6; SPEC-0013, "Notes and deviations").
const APPLY = "e2e/scripts/pre-review-apply.mts";
const APPLIES = "integration/__tests__/pre-review.tests.ts";

const WRITES: readonly (readonly [string, RegExp])[] = [
  [
    "a call of kubectl with a verb other than get",
    /\bkubectl\(\s*\[\s*(?:\.\.\.\s*\[\s*)?["'`](?!get["'`])[a-z-]+["'`]/,
  ],
  // A verb that is not written in the call, in a variable or in a spread of one, which the pattern above cannot read.
  ["a call of kubectl whose verb is not written", /\bkubectl\((?:(?!\s*\[)|\s*\[(?!\s*["'`])(?!\s*\.\.\.\s*\[))/],
  [
    "a call of kubectl through a process of its own",
    /\b(?:spawn|spawnSync|exec|execSync|execFile|execFileSync)\s*\(\s*["'`]kubectl["'`]/,
  ],
  [
    "a name of what applies or removes objects",
    /\b(?:applyObjects|applyObjectsTo|removeObjects|removeCapture|fixturesUp|fixturesDown|applyFixtures|removeFixtures|applyExtensionConfigs|removeExtensionConfigs)\b/,
  ],
  [
    "a call of a method that writes",
    /\.\s*(?:create|update|patch|delete|del|post|put|remove|removeWithOptions|removeItems|removeSelectedItems)\s*\(/,
  ],
  ["a request other than a GET", /\bmethod\s*:\s*["'`](?:POST|PUT|PATCH|DELETE)["'`]/i],
  ["a request of its own", /\b(?:fetch|XMLHttpRequest|WebSocket)\b/],
  // The walk opens a confirmation and never confirms it (SPEC-0018; SPEC-0007, "Safety").
  [
    "a press of the button that confirms an action",
    /(?:ACTION_CONFIRM|["'`]capi-action-confirm["'`])\s*\)+\s*\.\s*(?:click|dblclick|press|tap|focus|dispatchEvent)\b/,
  ],
];

function codeOf(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
}

function writesIn(source: string): string[] {
  const code = codeOf(source);

  return WRITES.filter(([, pattern]) => pattern.test(code)).map(([name]) => name);
}

describe("the walk of the pass only reads (SPEC-0007, Safety)", () => {
  it("reads every module of the walk that is there, the pending ones aside, and not the session of the plants", () => {
    const missing = MODULES.filter((module) => !existsSync(join(REPOSITORY, module)));

    expect(missing).toEqual(PENDING);
    expect(MODULES).not.toContain(PLANTS);
    expect(existsSync(join(REPOSITORY, PLANTS))).toBe(true);
  });

  it("finds no write in the modules of the walk", () => {
    const found = MODULES.filter((module) => existsSync(join(REPOSITORY, module))).flatMap((module) =>
      writesIn(readFileSync(join(REPOSITORY, module), "utf8")).map((write) => `${module}: ${write}`),
    );

    expect(found).toEqual([]);
  });

  it("applies the fixtures through one module, which the walk on the cluster of the definitions alone imports, and which runs the script of the environment and nothing else", () => {
    const importing = MODULES.filter((module) =>
      /from "[^"]*pre-review-apply\.mts"/.test(readFileSync(join(REPOSITORY, module), "utf8")),
    );
    const apply = codeOf(readFileSync(join(REPOSITORY, APPLY), "utf8"));

    expect(importing).toEqual([APPLIES]);
    expect(writesIn(readFileSync(join(REPOSITORY, APPLY), "utf8"))).toEqual([]);
    expect(LAP_APPLY).toEqual(["node", "e2e/scripts/environment.mts", "fixtures-up", "all"]);
    expect(apply.match(/\bspawn\(/g)).toHaveLength(1);
    expect(existsSync(join(REPOSITORY, LAP_APPLY[1] ?? ""))).toBe(true);
  });

  it("finds each write on a line written for it, and none in a read", () => {
    const lines: readonly (readonly [string, string])[] = [
      ["a call of kubectl with a verb other than get", 'cluster.kubectl(["label", "namespaces", "a", "b=c"]);'],
      ["a call of kubectl with a verb other than get", 'cluster.kubectl([...["patch", "clusters", "a"]]);'],
      ["a call of kubectl whose verb is not written", 'cluster.kubectl([verb, "namespaces", "a", "b=c"]);'],
      ["a call of kubectl whose verb is not written", "cluster.kubectl([...args]);"],
      ["a call of kubectl whose verb is not written", "cluster.kubectl(args);"],
      ["a call of kubectl through a process of its own", 'spawnSync("kubectl", ["label", "namespaces", "a", "b=c"]);'],
      ["a name of what applies or removes objects", "removeObjects(cluster, namespace);"],
      ["a name of what applies or removes objects", "applyExtensionConfigs(cluster.kubectl, extensions, runAt);"],
      ["a name of what applies or removes objects", "removeExtensionConfigs(cluster.kubectl, extensions);"],
      ["a call of a method that writes", 'await api.patch({ name }, {}, "merge");'],
      ["a request other than a GET", 'await request(url, { method: "DELETE" });'],
      ["a request of its own", 'await fetch("/api-kube/api/v1/namespaces");'],
      ["a press of the button that confirms an action", "await frame.getByTestId(ACTION_CONFIRM).click();"],
      [
        "a press of the button that confirms an action",
        'await root.getByTestId("capi-action-confirm").press("Enter");',
      ],
    ];

    for (const [name, line] of lines) expect(writesIn(line), line).toContain(name);
    expect(writesIn('cluster.kubectl(["get", "namespaces", "--output", "name"]);')).toEqual([]);
    expect(writesIn('cluster.kubectl([\n  "get",\n  "namespaces",\n]);')).toEqual([]);
    expect(writesIn("// removeObjects(cluster, namespace) in a comment")).toEqual([]);
  });

  it("finds the writes of the session of the plants, which it does not read", () => {
    expect(writesIn(readFileSync(join(REPOSITORY, PLANTS), "utf8"))).toEqual(
      expect.arrayContaining(["a call of a method that writes", "a request of its own"]),
    );
  });
});

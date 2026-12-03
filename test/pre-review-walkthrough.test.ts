// TRY-IT.md against the catalog of the walk and the scripts (SPEC-0007, "Tests", "Unit",
// `pre-review-walkthrough.test.ts`; P15): a mark names an entry of the catalog, every entry of the demo is marked by a
// step, every numbered step of a walk is marked, every `pnpm` command is a script of `package.json` or `pnpm install`,
// and every flag of `clusterctl` that the document passes is one that the sessions of the real tier pass, or the
// kubeconfig that the wrapper of the scripts adds. The test reads no other sentence of the document.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CATALOG } from "../e2e/scripts/pre-review-catalog.mts";
import { TREE_FLAGS } from "../integration/__tests__/real-project-checks";

import type { Entry } from "../e2e/scripts/pre-review-catalog.mts";

const DOCUMENT = readFileSync("docs/development/TRY-IT.md", "utf8");
// The entries of the cluster of the definitions, for the documents made for the test, which mark no entry of the demo.
const DEFINITIONS = CATALOG.filter((entry) => entry.cluster === "definitions");
const SCRIPTS = Object.keys((JSON.parse(readFileSync("package.json", "utf8")) as { scripts: object }).scripts);

// The flag of the kubeconfig of the demo cluster, which the wrapper of the scripts adds to every call of clusterctl.
const WRAPPER_FLAGS = ["--kubeconfig"];

const MARK = /^\s*<!-- pre-review: (.+?) -->\s*$/;

// The numbered steps of the sections "Walk through ...", each with the marks on the lines right before it.
function stepsOf(document: string): { section: string; step: string; marks: string[] }[] {
  const lines = document.split("\n");
  const steps: { section: string; step: string; marks: string[] }[] = [];
  let section = "";

  for (const [index, line] of lines.entries()) {
    if (line.startsWith("## ")) section = line.slice(3).trim();
    if (!section.startsWith("Walk through") || !/^\d+\. /.test(line)) continue;

    const marks: string[] = [];

    for (let before = index - 1; before >= 0 && MARK.test(lines[before]); before--) {
      marks.unshift(MARK.exec(lines[before])?.[1] ?? "");
    }
    steps.push({ section, step: line.split(".")[0], marks });
  }
  return steps;
}

// What the document says that the walk opens, against the catalog and the scripts (P15).
function walkthroughProblems(document: string, catalog: readonly Entry[], scripts: readonly string[]): string[] {
  const problems: string[] = [];
  const marks = document.split("\n").flatMap((line) => (MARK.test(line) ? [MARK.exec(line)?.[1] ?? ""] : []));
  const named = (mark: string) => catalog.some((entry) => `${entry.place} ${entry.state}` === mark);

  for (const mark of marks) {
    if (!mark.startsWith("none, ") && !named(mark)) problems.push(`The mark "${mark}" names no entry of the catalog`);
  }
  for (const entry of catalog.filter((each) => each.cluster === "demo")) {
    if (!marks.includes(`${entry.place} ${entry.state}`)) {
      problems.push(`The entry ${entry.place} ${entry.state} of the demo is marked by no step`);
    }
  }
  for (const step of stepsOf(document)) {
    if (step.marks.length === 0) problems.push(`Step ${step.step} of "${step.section}" has no mark`);
  }
  for (const match of document.matchAll(/\bpnpm ([a-z][a-z0-9:-]*)/g)) {
    if (match[1] !== "install" && !scripts.includes(match[1])) {
      problems.push(`pnpm ${match[1]} is not a script of package.json`);
    }
  }

  // Every flag of a call of clusterctl, on its line and on the lines that continue it.
  const lines = document.split("\n");

  for (const [index, line] of lines.entries()) {
    if (!/clusterctl\S* describe cluster/.test(line)) continue;

    const call = [line];

    for (let next = index; lines[next]?.trimEnd().endsWith("\\"); next++) call.push(lines[next + 1] ?? "");
    for (const flag of call.join(" ").match(/--[a-z-]+(?:=\S+)?/g) ?? []) {
      if (!TREE_FLAGS.includes(flag) && !WRAPPER_FLAGS.includes(flag)) {
        problems.push(`The flag ${flag} of clusterctl is not one that the sessions of the real tier pass`);
      }
    }
  }
  return problems;
}

// A document made for the test: a walk of two steps, the first marked.
const COPY = [
  "# Try it",
  "",
  "## Walk through the Clusters",
  "",
  "<!-- pre-review: clusters every-state -->",
  "1. **The page.** Open it.",
  "<!-- pre-review: none, clusterctl -->",
  "2. **The tool.**",
  "",
  "   ```sh",
  '   "$state"/clusterctl-linux-amd64 describe cluster freelens-capi-md \\',
  "     --show-templates --echo \\",
  '     --kubeconfig "$state"/freelens-capi-management/kubeconfig',
  "   ```",
  "",
  "Run `pnpm install` and `pnpm demo:up`.",
].join("\n");

describe("the walkthrough against the catalog and the scripts (P15)", () => {
  it("hold on a document whose steps are marked by entries of the catalog, whose commands are scripts and whose flags are those of the sessions", () => {
    expect(walkthroughProblems(COPY, DEFINITIONS, SCRIPTS)).toEqual([]);
  });

  it("fail on a mark that names no entry, and on a step of a walk with no mark", () => {
    expect(
      walkthroughProblems(COPY.replace("clusters every-state", "clusters every-sate"), DEFINITIONS, SCRIPTS),
    ).toEqual(['The mark "clusters every-sate" names no entry of the catalog']);
    expect(
      walkthroughProblems(COPY.replace("<!-- pre-review: clusters every-state -->\n", ""), DEFINITIONS, SCRIPTS),
    ).toEqual(['Step 1 of "Walk through the Clusters" has no mark']);
  });

  it("fail on an entry of the demo that no step marks", () => {
    const demo: Entry = { ...DEFINITIONS[0], cluster: "demo", state: "demo-md" };

    expect(walkthroughProblems(COPY, [...DEFINITIONS, demo], SCRIPTS)).toEqual([
      `The entry ${demo.place} demo-md of the demo is marked by no step`,
    ]);
  });

  it("fail on a pnpm command that is neither a script nor pnpm install, and on a flag of clusterctl that the sessions do not pass", () => {
    expect(walkthroughProblems(`${COPY}\nThen \`pnpm demo:start\`.`, DEFINITIONS, SCRIPTS)).toEqual([
      "pnpm demo:start is not a script of package.json",
    ]);
    expect(walkthroughProblems(COPY.replace("--echo", "--echo --show-conditions=all"), DEFINITIONS, SCRIPTS)).toEqual([
      "The flag --show-conditions=all of clusterctl is not one that the sessions of the real tier pass",
    ]);
  });

  it("hold on TRY-IT.md as it is: every step of a walk marked, every entry of the demo marked by a step, every mark an entry, its commands scripts or pnpm install, and its flags of clusterctl those of the sessions", () => {
    expect(DOCUMENT).toContain("pnpm install");
    expect(stepsOf(DOCUMENT).length).toBeGreaterThan(10);
    expect(walkthroughProblems(DOCUMENT, CATALOG, SCRIPTS)).toEqual([]);
  });
});

// The catalog of the walk of the pass before a milestone review as data (SPEC-0007, "Tests", "Unit",
// `pre-review-catalog.test.ts`; P5, P7, P12): every entry with its view, its place, its state, its cluster, its way in,
// a part and a name for each screenshot; the names unique, of lower case letters, digits and hyphens, and the same at
// each call; every state of the fixtures opened by each place that the catalog lists as opened on every state; and
// every proof of the states that no walk opens a case that its file holds, or pending while its file is not there.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CATALOG,
  clusterAddressOf,
  EVERY_STATE_PLACES,
  everyStateProblems,
  NOT_OPENED,
  PENDING_VIEWS,
  proofProblems,
  RULES,
  shotName,
  shotNames,
  statesOpenedBy,
  viewName,
} from "../e2e/scripts/pre-review-catalog.mts";
import { SET_STATES } from "../e2e/scripts/sets.mts";

import type { Entry, NotOpened } from "../e2e/scripts/pre-review-catalog.mts";

const repository = join(import.meta.dirname, "..");

function readOf(file: string): string | undefined {
  const at = join(repository, file);

  return existsSync(at) ? readFileSync(at, "utf8") : undefined;
}

// Each entry without what P5 asks of it, by its place and its state.
function incomplete(entries: readonly Entry[]): string[] {
  return entries.flatMap((entry) => {
    const name = `${entry.place} ${entry.state}`;

    return [
      ...(viewName(entry.view).length === 0 ? [`${name}: no view`] : []),
      ...(entry.state.length === 0 ? [`${name}: no state`] : []),
      ...(entry.cluster === "demo" || entry.cluster === "definitions" ? [] : [`${name}: no cluster`]),
      ...("page" in entry.way || "hostList" in entry.way ? [] : [`${name}: no way in`]),
      ...(entry.parts.length === 0 ? [`${name}: no part`] : []),
      ...(entry.shots.length === 0 || entry.shots.some((shot) => shot.widths.length === 0)
        ? [`${name}: a screenshot with no name`]
        : []),
      ...entry.rules.filter((rule) => !RULES.includes(rule)).map((rule) => `${name}: the rule ${rule} is no rule`),
    ];
  });
}

describe("the catalog of the walk (SPEC-0007, P5)", () => {
  it("gives every entry its view, its place, its state, its cluster, its way in, a part and a name for each screenshot", () => {
    expect(CATALOG.length).toBeGreaterThan(0);
    expect(incomplete(CATALOG)).toEqual([]);

    const [entry] = CATALOG;

    expect(incomplete([{ ...entry, parts: [] }])).toEqual([`${entry.place} ${entry.state}: no part`]);
    expect(incomplete([{ ...entry, shots: [{ widths: [] }] }])).toEqual([
      `${entry.place} ${entry.state}: a screenshot with no name`,
    ]);
  });

  it("holds the entries of M1 on the cluster of the definitions alone, in this first part, none of them a view that is pending", () => {
    expect(new Set(CATALOG.map((entry) => entry.cluster))).toEqual(new Set(["definitions"]));
    expect(CATALOG.filter((entry) => viewName(entry.view) in PENDING_VIEWS)).toEqual([]);
  });

  it("names every screenshot with lower case letters, digits and hyphens, uniquely, the same at each call (P12)", () => {
    const names = shotNames();

    expect(names.length).toBeGreaterThan(0);
    expect(names.filter((name) => !/^[a-z0-9]+(?:-[a-z0-9]+)*\.png$/.test(name))).toEqual([]);
    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([]);
    expect(shotNames()).toEqual(names);
    expect(names).toContain("clusters-every-state.png");
    expect(names).toContain("clusters-every-state-1024.png");
    expect(names).toContain("clusters-every-state-1920.png");
    expect(names).toContain("cluster-tree-deleting-expanded.png");
    expect(names).toContain("node-details-rolling-out-machine.png");

    const [entry] = CATALOG;

    expect(shotNames([entry, entry]).filter((name, index, all) => all.indexOf(name) !== index)).not.toEqual([]);
    expect(shotName(entry, { part: "expanded", widths: [1024] }, 1024)).toBe(
      `${entry.place}-${entry.state}-expanded-1024.png`,
    );
  });

  it("takes every screenshot that the session of the tree takes today, under its name of the catalog (P7, P12)", () => {
    const names = shotNames();

    for (const name of [
      "cluster-tree-rolling-out-expanded.png",
      "cluster-tree-deleting-expanded.png",
      "cluster-tree-no-status-expanded.png",
      "cluster-tree-deleting.png",
      "cluster-tree-no-cluster-named.png",
      "cluster-tree-address-with-no-cluster.png",
      "cluster-tree-not-found.png",
      "node-details-not-in-tree.png",
      "node-details-rolling-out-machine.png",
    ]) {
      expect(names).toContain(name);
    }
  });

  it("opens every state of the fixtures in every place that it lists as opened on every state", () => {
    expect(EVERY_STATE_PLACES).toEqual(["clusters", "cluster-details", "cluster-tree"]);
    expect(everyStateProblems()).toEqual([]);
    expect(statesOpenedBy(CATALOG.find((entry) => entry.state === "every-state") as Entry).sort()).toEqual(
      SET_STATES.map((state) => state.name).sort(),
    );

    const without = CATALOG.filter((entry) => !(entry.place === "cluster-tree" && entry.state === "kamaji-sleeping"));

    expect(everyStateProblems(without)).toEqual(["The place cluster-tree does not open the state kamaji-sleeping"]);
  });

  it("opens each Cluster of the fixtures by its address, the namespace of its state and its name, which is the same", () => {
    expect(clusterAddressOf("healthy")).toBe("freelens-capi-healthy/freelens-capi-healthy");
    expect(clusterAddressOf("machine-pool-without-machines")).toBe(
      "freelens-capi-pool-without-machines/freelens-capi-pool-without-machines",
    );
    expect(() => clusterAddressOf("nothing")).toThrow("nothing is not a state of the fixtures");
  });

  it("follows the references on healthy and deleting alone, and opens the panel on healthy, deleting and kamaji-healthy (P7, P10)", () => {
    const withReferences = CATALOG.filter((entry) => entry.rules.includes("references")).map(
      (entry) => `${entry.place} ${entry.state}`,
    );

    expect(withReferences.sort()).toEqual(
      ["cluster-details deleting", "cluster-details healthy", "host-details deleting", "host-details healthy"].sort(),
    );
    expect(CATALOG.filter((entry) => entry.place === "host-details").map((entry) => entry.state)).toEqual([
      "healthy",
      "deleting",
      "kamaji-healthy",
    ]);
    // The resize of a column on one entry of the page of the Clusters alone (P10).
    expect(CATALOG.filter((entry) => entry.rules.includes("resize")).map((entry) => entry.state)).toEqual([
      "every-state",
    ]);
  });
});

describe("the states that no walk opens (SPEC-0007, P7)", () => {
  it("prove each by a case that its file holds", () => {
    expect(NOT_OPENED.map((item) => item.state)).toEqual([
      "Restricted and Partial, on the page of the Clusters and on the tree",
      "The row Tenant as a link, with the details of the host of the tenant",
      "Checking",
      "Loading",
      "Not installed, and an older Cluster API",
      "Failed, a refresh that failed, Stale, Not followed",
      "A render error",
    ]);
    expect(proofProblems(NOT_OPENED, readOf)).toEqual([]);
  });

  it("fail on a file that is not there, on a case that the file does not hold, and on a pending proof whose file is there", () => {
    const list: NotOpened[] = [
      { state: "A", why: "", proofs: [{ file: "test/nothing.test.ts", test: "a case" }] },
      { state: "B", why: "", proofs: [{ file: "src/renderer/index.test.tsx", test: "a case that is nowhere" }] },
      {
        state: "C",
        why: "",
        proofs: [{ pending: "a session", file: "src/renderer/index.test.tsx", rule: "SPEC-0099 brings it" }],
      },
      { state: "D", why: "", proofs: [{ pending: "a session", file: "test/nothing.test.ts", rule: "SPEC-0099" }] },
      { state: "E", why: "", proofs: [] },
    ];

    expect(proofProblems(list, readOf)).toEqual([
      "A: the proof test/nothing.test.ts is not there",
      'B: src/renderer/index.test.tsx holds no case "a case that is nowhere"',
      "C: the pending proof src/renderer/index.test.tsx is there: SPEC-0099 brings it",
      "E: no proof",
    ]);
  });
});

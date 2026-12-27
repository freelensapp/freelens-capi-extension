// The checks of the session of the providers (SPEC-0016, "Tests", "In Freelens"), with no app: each passes on what the
// page must show and fails on each difference planted in it.

import { describe, expect, it } from "vitest";
import { expectedProviders } from "../integration/__tests__/provider-expectations";
import {
  keptProvidersProblems,
  notRecordedProblems,
  providerDetailsProblems,
  providerListProblems,
  providerRowProblems,
  providerSortProblems,
  sameInBothViewsProblems,
} from "../integration/__tests__/providers-checks";

import type { ReadProviderDetails, ReadProviderRow } from "../integration/__tests__/providers-page";

const EXPECTED = expectedProviders([]);

function expectedOf(name: string) {
  const found = EXPECTED.find((each) => each.name === name);

  if (found === undefined) throw new Error(`No provider ${name}`);
  return found;
}

const rowOf = (name: string, changes: Partial<ReadProviderRow> = {}): ReadProviderRow => ({
  ...expectedOf(name),
  ...changes,
});

const GAMMA = expectedOf("infrastructure-gamma");

describe("the checks of the list of the providers", () => {
  it("find nothing in the rows expected, in their order", () => {
    expect(providerListProblems(EXPECTED, EXPECTED)).toEqual([]);
  });

  it.each([
    ["version", "v0.0.0"],
    ["namespace", "default"],
    ["recordedBy", "clusterctl"],
    ["clusters", "7"],
    ["controller", "Not available"],
    ["health", "Healthy"],
    ["stale", false],
    ["status", "N/A"],
  ] as const)("name the cell %s that differs", (cell, value) => {
    expect(providerRowProblems(rowOf(GAMMA.name, { [cell]: value }), GAMMA)).toEqual([
      `${GAMMA.name}: the ${cell} reads ${JSON.stringify(value)}, expected ${JSON.stringify(GAMMA[cell])}`,
    ]);
  });

  it("name an activity with another state, and a row read for another provider", () => {
    expect(providerRowProblems(rowOf(GAMMA.name, { activities: ["Upgrading"] }), GAMMA)).toEqual([
      `${GAMMA.name}: the activities read "Upgrading", expected "Upgrading Blocked"`,
    ]);
    expect(providerRowProblems(rowOf(GAMMA.name, { name: "other" }), GAMMA)).toEqual([
      `the row other is read for ${GAMMA.name}`,
    ]);
  });

  it("name a row that is missing, one more, one twice and two out of their order", () => {
    const [first, second, ...rest] = EXPECTED;

    if (first === undefined || second === undefined) throw new Error("The page expects two rows at least");
    expect(providerListProblems([second, ...rest], EXPECTED).join("; ")).toContain(first.name);
    expect(providerListProblems([...EXPECTED, rowOf(GAMMA.name, { name: "other" })], EXPECTED).join("; ")).toContain(
      "other",
    );
    expect(providerListProblems([first, ...EXPECTED], EXPECTED)).toContain(`${first.name} is listed more than once`);
    expect(providerListProblems([second, first, ...rest], EXPECTED)).not.toEqual([]);
  });

  it("keep the names of a search in whatever order, and name one that is missing or that is one more", () => {
    expect(keptProvidersProblems(["b", "a"], ["a", "b"])).toEqual([]);
    expect(keptProvidersProblems(["a"], ["a", "b"]).join("; ")).toContain("b");
    expect(keptProvidersProblems(["a", "b", "c"], ["a", "b"]).join("; ")).toContain("c");
  });
});

describe("the check of the first sort of a column", () => {
  const conditions = ["Unhealthy", "Degraded", "Unknown", "Healthy", "Healthy", "N/A"].map((health) =>
    rowOf("odd", { health }),
  );
  const controllers = ["Not available", "Not known", "Available"].map((controller) => rowOf("odd", { controller }));

  it("finds nothing in the worst first, a cell with no value last", () => {
    expect(providerSortProblems("Condition", conditions)).toEqual([]);
    expect(providerSortProblems("Controller", controllers)).toEqual([]);
  });

  it("names each row that stands after a better one, and a word that has no place", () => {
    expect(providerSortProblems("Condition", [...conditions].reverse())).toHaveLength(4);
    expect(providerSortProblems("Controller", [...controllers].reverse())).toHaveLength(2);
    expect(providerSortProblems("Controller", [rowOf("odd", { controller: "" })])).toEqual([
      'odd: the Controller reads "", which has no place in the sort',
    ]);
  });
});

describe("the checks of the details and of the two views", () => {
  const details: ReadProviderDetails = {
    title: GAMMA.name,
    summary: {
      version: GAMMA.version,
      namespace: GAMMA.namespace,
      "recorded-by": GAMMA.recordedBy,
      controller: GAMMA.controller,
    },
    sections: GAMMA.sections,
    texts: Object.fromEntries(Object.entries(GAMMA.says).map(([section, words]) => [section, words.join(" ")])),
  };

  it("find nothing in the details expected", () => {
    expect(Object.keys(GAMMA.says).length).toBeGreaterThan(1);
    expect(providerDetailsProblems(details, GAMMA)).toEqual([]);
  });

  it.each([
    ["another title", { title: "other" }, /the title reads "other"$/],
    ["a section less", { sections: GAMMA.sections.slice(1) }, /the sections are /],
    ["a section twice", { sections: [...GAMMA.sections, "Clusters"] }, /the sections are /],
    ["another version", { summary: { ...details.summary, version: "v0.0.0" } }, /the line version of the Summary/],
    ["no line of the controller", { summary: { ...details.summary, controller: undefined } }, /the line controller/],
    [
      "a section that does not say a word",
      { texts: { ...details.texts, "Install and upgrade": "" } },
      /the section Install and upgrade does not say /,
    ],
    [
      "a section of words that the drawer lacks",
      { texts: { ...details.texts, "Install and upgrade": undefined } },
      /the section Install and upgrade does not say /,
    ],
  ])("name %s", (_case, change, error) => {
    const problems = providerDetailsProblems({ ...details, ...change } as ReadProviderDetails, GAMMA);

    expect(problems.length).toBeGreaterThan(0);
    expect(problems.join("; ")).toMatch(error);
  });

  it("name each cell that the overview says otherwise, and a provider of one view alone", () => {
    expect(sameInBothViewsProblems(EXPECTED, EXPECTED)).toEqual([]);
    for (const cell of ["version", "namespace", "controller"] as const) {
      const overview = EXPECTED.map((row) => (row.name === GAMMA.name ? { ...row, [cell]: "other" } : row));

      expect(sameInBothViewsProblems(overview, EXPECTED)).toEqual([
        `${GAMMA.name}: the ${cell} reads "other" in the overview, ${JSON.stringify(GAMMA[cell])} here`,
      ]);
    }
    expect(sameInBothViewsProblems(EXPECTED.slice(1), EXPECTED).join("; ")).toContain(EXPECTED[0]?.name);
  });

  it("name each row that reads Not recorded where a source was not read whole (P11)", () => {
    expect(notRecordedProblems([rowOf("odd"), rowOf(GAMMA.name, { recordedBy: "Not known" })])).toEqual([]);
    expect(notRecordedProblems([rowOf("cluster-api"), rowOf("odd")])).toEqual([
      "cluster-api reads Not recorded, and a source that could record it was not read whole",
    ]);
  });
});

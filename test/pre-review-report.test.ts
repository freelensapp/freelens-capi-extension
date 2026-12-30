// The writer of the report of the pass before a milestone review (SPEC-0007, "Tests", "Unit", `pre-review-report.test.ts`;
// P14, P16), on records made for it and on the specs of the repository as they are.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CATALOG, entryName, shotName } from "../e2e/scripts/pre-review-catalog.mts";
import { parseArguments, reportRunOf, sessionsClosing, sessionsOf } from "../e2e/scripts/pre-review-command.mts";
import {
  admitsFreelens,
  checkRows,
  cleanLine,
  closingRecord,
  decisionsOf,
  delegationSection,
  FREELENS_RELEASE,
  factsOfRuns,
  RULE_SENTENCES,
  SAME_PICTURE_SENTENCE,
  sessionEndProblems,
  sessionRows,
  writeReport,
} from "../e2e/scripts/pre-review-report.mts";

import type { Entry } from "../e2e/scripts/pre-review-catalog.mts";
import type { RunFacts, Screenshot, Walk, WalkRecord, WalkRun } from "../e2e/scripts/pre-review-report.mts";

const PATHS = { checkout: "/work/capi", home: "/home/someone", temporary: "/tmp" };

// Two entries of the page of the Clusters on the cluster of the definitions, with the rule of the empty cells.
const ENTRY = CATALOG.find((entry) => entry.place === "clusters" && entry.rules.includes("empty-cells")) as Entry;
const SMALL: readonly Entry[] = [
  { ...ENTRY, state: "every-state", rules: ["empty-cells"] },
  { ...ENTRY, state: "no-match", rules: ["empty-cells"] },
];

const FACTS: RunFacts = {
  milestone: "M1",
  extension: { version: "0.1.0", commit: "0123456789abcdef0123456789abcdef01234567", clean: true },
  built: "built",
  freelens: { version: "2.2.0", tag: "v2.2.0", commit: "29ebe74", atRelease: true },
  themes: ["freelens-dark", "freelens-light"],
  sizes: { "freelens-dark definitions": "all", "freelens-light definitions": "base" },
  asked: ["freelens-dark definitions", "freelens-light definitions"],
  narrowed: [],
};

const end: WalkRecord = { type: "end", how: "ended", started: "2026-12-02T10:00:00Z", ended: "2026-12-02T10:20:00Z" };

function check(state: string, rule: string, problems: string[] = [], read = 10): WalkRecord {
  return { type: "check", entry: `clusters ${state}`, place: "clusters", rule, read, problems };
}

function walk(theme: string, records: readonly WalkRecord[], overrides: Partial<Walk> = {}): Walk {
  return {
    theme,
    cluster: "definitions",
    commit: FACTS.extension.commit,
    records,
    sessions: [],
    expectedSessions: [],
    started: "2026-12-02T10:00:00Z",
    ...overrides,
  };
}

// Every check of P9 and the rule of the empty cells, held, on both entries.
function held(theme: string): Walk {
  return walk(theme, [
    ...["every-state", "no-match"].flatMap((state) =>
      ["errors", "requests", "parts", "theme", "writes", "empty-cells"].map((rule) => check(state, rule)),
    ),
    end,
  ]);
}

describe("the rows of the checks (P14)", () => {
  it("write a row that passed with its counts and what was read", () => {
    const rows = checkRows([held("freelens-dark"), held("freelens-light")], FACTS.asked, SMALL);
    const cells = rows.find(
      (row) => row.sentence === "The page of the Clusters: no cell of a column of the list is empty",
    );

    expect(rows).toHaveLength(6);
    expect(cells).toEqual({
      sentence: "The page of the Clusters: no cell of a column of the list is empty",
      outcome: "passed",
      lines: ["2 themes, 4 checks of entries, 40 elements read"],
    });
  });

  it("write a row that failed in two entries, each on a line with what was expected and what was found", () => {
    const failing = walk("freelens-dark", [
      check("every-state", "empty-cells", ["clusters every-state: the cell version of healthy is empty"]),
      check("no-match", "empty-cells", ["clusters no-match: the cell age of paused is empty"]),
      end,
    ]);
    const row = checkRows([failing, held("freelens-light")], FACTS.asked, SMALL).find((each) =>
      each.sentence.endsWith("no cell of a column of the list is empty"),
    );

    expect(row?.outcome).toBe("FAILED");
    expect(row?.lines).toEqual([
      "freelens-dark: clusters every-state: the cell version of healthy is empty",
      "freelens-dark: clusters no-match: the cell age of paused is empty",
    ]);
  });

  it("write a row that held in one theme and did not run in the other as not run, and one that failed in a theme and did not run in another as FAILED with both", () => {
    const cut = walk("freelens-light", [check("every-state", "empty-cells")]);
    const notRun = checkRows([held("freelens-dark"), cut], FACTS.asked, SMALL).find((each) =>
      each.sentence.endsWith("no cell of a column of the list is empty"),
    );

    expect(notRun?.outcome).toBe("not run");
    expect(notRun?.lines).toEqual([
      "freelens-light, clusters no-match: the walk was cut: its records have no closing line",
      "held in 2 of 2 themes",
    ]);

    const failing = walk("freelens-dark", [check("every-state", "empty-cells", ["clusters every-state: empty"]), end]);
    const both = checkRows([failing], FACTS.asked, SMALL).find((each) =>
      each.sentence.endsWith("no cell of a column of the list is empty"),
    );

    expect(both?.outcome).toBe("FAILED");
    expect(both?.lines).toContain("freelens-dark: clusters every-state: empty");
    expect(both?.lines).toContain("not run: freelens-light, clusters every-state: no folder holds the walk");
  });

  it("give every row of the catalog with no record at all, each not run with its reason", () => {
    const rows = checkRows([], ["freelens-dark definitions"]);

    expect(rows.length).toBeGreaterThan(30);
    expect(rows.every((row) => row.outcome === "not run")).toBe(true);
    expect(rows[0].lines[0]).toMatch(/no folder holds the walk$/);
  });
});

describe("the records of one entry (P14)", () => {
  // Two entries of one place and one state, told apart by the part of their screenshots, as the trees of the demo as
  // they open and expanded, or the first node of two kinds.
  const tree = CATALOG.find((entry) => entry.place === "cluster-tree" && entry.state === "demo-md") as Entry;
  const TWO: readonly Entry[] = [
    { ...tree, rules: ["empty-cells"], shots: [{ widths: [1280] }] },
    { ...tree, rules: ["empty-cells"], shots: [{ part: "expanded", widths: [1280] }] },
  ];
  const record = (entry: string, rule: string, problems: string[] = []): WalkRecord => ({
    type: "check",
    entry,
    place: "cluster-tree",
    rule,
    read: 10,
    problems,
  });
  const asked = ["freelens-dark demo"];
  const demo = (records: readonly WalkRecord[]) => [walk("freelens-dark", [...records, end], { cluster: "demo" })];

  it("take the records of its own entry alone, never those of another entry of its place and its state", () => {
    const rows = checkRows(
      demo(
        ["errors", "requests", "parts", "theme", "writes", "empty-cells"].map((rule) =>
          record("cluster-tree demo-md expanded", rule),
        ),
      ),
      asked,
      TWO,
    );
    const cells = rows.find((row) => row.sentence.endsWith("no cell of a column of the list is empty"));

    expect(cells?.outcome).toBe("not run");
    expect(cells?.lines[0]).toBe("freelens-dark, cluster-tree demo-md: the walk recorded no check of it");
  });

  it("count a failure once, in the entry that recorded it", () => {
    const rows = checkRows(
      demo([
        record("cluster-tree demo-md", "empty-cells"),
        record("cluster-tree demo-md expanded", "empty-cells", ["cluster-tree demo-md expanded: an empty cell"]),
      ]),
      asked,
      TWO,
    );
    const cells = rows.find((row) => row.sentence.endsWith("no cell of a column of the list is empty"));

    expect(cells).toEqual({
      sentence: "The page of the tree: no cell of a column of the list is empty",
      outcome: "FAILED",
      lines: ["freelens-dark: cluster-tree demo-md expanded: an empty cell"],
    });
  });

  it("count once, under its place and its rule, a record of an entry that the catalog does not list, as the case of every node writes", () => {
    const rows = checkRows(
      demo([
        record("cluster-tree demo-md", "empty-cells"),
        record("cluster-tree demo-md expanded", "empty-cells"),
        record("cluster-tree demo-md cluster.x-k8s.io/Machine/m", "empty-cells", [
          "cluster-tree demo-md m: an empty cell",
        ]),
      ]),
      asked,
      TWO,
    );
    const cells = rows.find((row) => row.sentence.endsWith("no cell of a column of the list is empty"));

    expect(cells?.outcome).toBe("FAILED");
    expect(cells?.lines).toEqual(["freelens-dark: cluster-tree demo-md m: an empty cell"]);
  });

  it("give an entry with no record the reason of its own record of a check not run, never that of another", () => {
    const rows = checkRows(
      demo([
        {
          type: "not-run",
          entry: "cluster-tree demo-md expanded",
          place: "cluster-tree",
          rule: "empty-cells",
          reason: "the place reached its limit",
        },
      ]),
      asked,
      TWO,
    );
    const cells = rows.find((row) => row.sentence.endsWith("no cell of a column of the list is empty"));

    expect(cells?.lines).toEqual([
      "freelens-dark, cluster-tree demo-md: the walk recorded no check of it",
      "freelens-dark, cluster-tree demo-md expanded: the place reached its limit",
      "held in 0 of 1 themes",
    ]);
  });
});

describe("the rows of the sessions of P8 (P14, P16)", () => {
  it("write a case from its line, a skipped case as not run and a failure of the environment, and a session with no line or a file with no closing line as failures of the environment", () => {
    const file = "integration/__tests__/clusters-restricted.tests.ts";
    const lines = [
      { file, name: "case 1", state: "passed" as const, errors: [], outcome: "passed" as const },
      { file, name: "case 2", state: "skipped" as const, errors: [], outcome: "skipped" as const },
      { file, name: "case 3", state: "failed" as const, errors: ["AssertionError"], outcome: "failed" as const },
    ];
    const { rows, environment } = sessionRows([
      walk("freelens-dark", [end], {
        sessions: lines,
        expectedSessions: [file, "integration/__tests__/clusters-kamaji.tests.ts"],
      }),
    ]);

    expect(rows.map((row) => row.outcome)).toEqual(["passed", "not run", "FAILED"]);
    expect(environment).toEqual([
      "freelens-dark definitions: the file of the sessions has no closing line",
      `freelens-dark, ${file}: case 2: skipped`,
      "freelens-dark definitions: integration/__tests__/clusters-kamaji.tests.ts left no line",
    ]);
  });
});

describe("a session that failed in its environment or in a hook (P16)", () => {
  const file = "integration/__tests__/clusters-restricted.tests.ts";
  const one = (line: object) =>
    sessionRows([
      walk("freelens-dark", [end], {
        sessions: [{ file, name: "case 1", ...line } as never],
        expectedSessions: [file],
        sessionsEnd: { type: "end", sessions: [file] },
      }),
    ]);

  it("write a case that failed in its environment as not run, with the environment that failed, and never as a failed check", () => {
    const { rows, environment } = one({ state: "failed", errors: ["EnvironmentFailure"], outcome: "environment" });

    expect(rows).toEqual([
      {
        sentence: `freelens-dark, ${file}: case 1`,
        outcome: "not run",
        lines: ["the environment failed: EnvironmentFailure"],
      },
    ]);
    expect(environment).toEqual([`freelens-dark, ${file}: case 1: EnvironmentFailure`]);
  });

  it("write a case that a hook kept from running as not run, a failure of the environment only when the errors of the hook say so", () => {
    const failed = one({ state: "skipped", errors: ["AssertionError"], outcome: "skipped" });
    const environmental = one({ state: "skipped", errors: ["EnvironmentFailure"], outcome: "skipped" });
    const unreached = one({ state: "skipped", errors: [], outcome: "skipped" });

    expect(failed.rows[0]?.outcome).toBe("not run");
    expect(failed.environment).toEqual([]);
    expect(environmental.environment).toEqual([
      `freelens-dark, ${file}: case 1: skipped, the environment failed: EnvironmentFailure`,
    ]);
    expect(unreached.environment).toEqual([`freelens-dark, ${file}: case 1: skipped`]);
  });
});

describe("how each session of P8 ended (P2, P16)", () => {
  const file = "integration/__tests__/clusters-restricted.tests.ts";
  const passed = { file, name: "case 1", state: "passed" as const, errors: [], outcome: "passed" as const };
  const failed = { ...passed, state: "failed" as const, errors: ["AssertionError"], outcome: "failed" as const };

  it("take a session cut by its limit, or ended by a signal, for a failure of the environment, whatever its lines", () => {
    expect(sessionEndProblems({ file, status: 143, signal: null, limit: true }, [passed])).toEqual([
      `${file} reached the limit of the walk`,
    ]);
    expect(sessionEndProblems({ file, status: null, signal: "SIGTERM", limit: false }, [passed])).toEqual([
      `${file} was ended by the signal SIGTERM`,
    ]);
  });

  it("take a status that is not 0 for a failure of the environment, but the 1 of the failed cases that its lines count", () => {
    expect(sessionEndProblems({ file, status: 0, signal: null, limit: false }, [passed])).toEqual([]);
    expect(sessionEndProblems({ file, status: 1, signal: null, limit: false }, [passed])).toEqual([
      `${file} ended with the status 1`,
    ]);
    expect(sessionEndProblems({ file, status: 1, signal: null, limit: false }, [passed, failed])).toEqual([]);
    expect(sessionEndProblems({ file, status: 2, signal: null, limit: false }, [failed])).toEqual([
      `${file} ended with the status 2`,
    ]);
  });

  it("judge the end of the walk's own Vitest against the records of the walk, with --walk-only too, so that a walk that failed after its closing line never ends a run where every check passed", () => {
    const own = "integration/__tests__/pre-review.tests.ts";
    const ofRun = (
      walkOnly: boolean,
      status: number,
      records: readonly WalkRecord[] = held("freelens-dark").records,
    ) => {
      const sessions = sessionsOf("definitions", walkOnly);

      return walk("freelens-dark", records, {
        sessions: sessions.slice(1).map((each) => ({ ...passed, file: each })),
        sessionsEnd: sessionsClosing(
          sessions,
          sessions.map((each, index) => ({ file: each, status: index === 0 ? status : 0, signal: null, limit: false })),
        ),
        expectedSessions: sessions.slice(1),
      });
    };

    for (const walkOnly of [false, true]) {
      expect(sessionRows([ofRun(walkOnly, 1)]).environment).toEqual([
        `freelens-dark definitions: ${own} ended with the status 1`,
      ]);
      expect(sessionRows([ofRun(walkOnly, 0)]).environment).toEqual([]);
    }
    // The 1 of a failed check of the walk, or of a closing line that says that its environment failed, which the report
    // counts already.
    expect(sessionRows([ofRun(false, 1, [check("every-state", "errors", ["an error"]), end])]).environment).toEqual([]);
    expect(
      sessionRows([ofRun(false, 1, [closingRecord("s", "e", ["The end of the walk failed: the close timed out"])])])
        .environment,
    ).toEqual([]);

    const { text, exit } = writeReport(
      { ...FACTS, asked: ["freelens-dark definitions"] },
      [ofRun(false, 1)],
      [],
      PATHS,
      SMALL,
    );

    expect(exit).toBe(2);
    expect(text.split("\n")[2]).toMatch(/^\*\*The environment failed: .*pre-review\.tests\.ts ended with the status 1/);
  });

  it("close the records of a walk whose end failed as a failure of the environment, each failure on one line, and one with no failure as ended", () => {
    expect(closingRecord("s", "e", [])).toEqual({ type: "end", how: "ended", started: "s", ended: "e" });
    expect(
      closingRecord("s", "e", [
        "The app logged errors:\nError: one\nError: two",
        "The end of the walk failed: the close timed out",
      ]),
    ).toEqual({
      type: "end",
      how: "environment",
      failure: "The app logged errors: Error: one Error: two; The end of the walk failed: the close timed out",
      started: "s",
      ended: "e",
    });

    const records = [
      ...held("freelens-dark").records.filter((record) => record.type !== "end"),
      closingRecord("s", "e", ["The end of the walk failed: the close timed out"]),
    ];
    const { text, exit } = writeReport(
      { ...FACTS, asked: ["freelens-dark definitions"] },
      [walk("freelens-dark", records)],
      [],
      PATHS,
      SMALL,
    );

    expect(exit).toBe(2);
    expect(text.split("\n")[2]).toMatch(/^\*\*The environment failed: .*the close timed out/);
  });

  it("never end a run whose session was cut with every line passed as one where every check passed", () => {
    const sessions = walk("freelens-dark", held("freelens-dark").records, {
      sessions: [passed],
      sessionsEnd: { type: "end", sessions: [file], ended: [{ file, status: 143, signal: null, limit: true }] },
      expectedSessions: [file],
    });
    const { text, exit } = writeReport(
      { ...FACTS, asked: ["freelens-dark definitions"] },
      [sessions],
      [],
      PATHS,
      SMALL,
    );

    expect(exit).toBe(2);
    expect(text.split("\n")[2]).toMatch(/^\*\*The environment failed: .*reached the limit of the walk/);
  });
});

describe("the facts that the walks recorded of their runs (P13, P14)", () => {
  const head = FACTS.extension.commit;
  const run = {
    walk: "freelens-dark definitions",
    commit: head,
    clean: true,
    built: "found" as const,
    started: "2026-12-02T10:00:00Z",
  };

  it("carry to the head Freelens and the endpoint of an application that the command did not start, as each walk recorded them", () => {
    const facts = factsOfRuns(
      [
        { ...run, freelens: FACTS.freelens, attached: "http://127.0.0.1:9333" },
        { ...run, walk: "freelens-light definitions", attached: "http://127.0.0.1:9333" },
      ],
      head,
    );

    expect(facts).toEqual({
      problems: [],
      clean: true,
      built: "found",
      freelens: FACTS.freelens,
      attached: "http://127.0.0.1:9333",
    });
    expect(factsOfRuns([{ ...run, built: "built" }], head).built).toBe("built");
    expect(factsOfRuns([run, { ...run, clean: false }], head).clean).toBe(false);
    expect(factsOfRuns([run], head).freelens).toEqual({ version: "unknown", commit: "unknown", atRelease: false });
  });

  it("refuse walks of a commit that is not the one of the checkout, whose specs and catalog the report reads", () => {
    expect(factsOfRuns([run, { ...run, commit: "fedcba9" }], head).problems).toEqual([
      `The folders hold walks of the commit fedcba9, not of ${head}, the commit of the checkout`,
    ]);
  });
});

describe("the third form, given the walks that a run asked (P4, P16)", () => {
  // The page of the Clusters on the cluster of the definitions, and the sidebar, which the walk opens on the demo
  // cluster alone, so that a run that leaves out the demo cluster holds rows that no walk that it asked opens.
  const SIDEBAR = CATALOG.find((entry) => entry.place === "sidebar") as Entry;
  const BOTH: readonly Entry[] = [
    { ...ENTRY, state: "every-state", rules: ["empty-cells"] },
    { ...SIDEBAR, rules: [] },
  ];
  const whole = (theme: string) =>
    walk(theme, [
      ...["errors", "requests", "parts", "theme", "writes", "empty-cells"].map((rule) => check("every-state", rule)),
      end,
    ]);
  const dispatched = (args: readonly string[]) => {
    const parsed = parseArguments(["report", "/a", ...args]);

    if (parsed.form !== "report") throw new Error("not the third form");
    return reportRunOf(parsed);
  };
  const report = (walks: readonly Walk[], facts: Partial<RunFacts>) =>
    writeReport({ ...FACTS, ...facts }, walks, [], PATHS, BOTH);

  it("give a walk that the inputs asked and that no folder holds 2", () => {
    const run = dispatched(["--theme", "freelens:dark", "--theme", "freelens:light", "--cluster", "definitions"]);
    const written = report([whole("freelens-dark")], run);

    expect(written.exit).toBe(2);
    expect(written.text.split("\n")[2]).toMatch(
      /^\*\*The environment failed: freelens-light definitions: no folder holds the walk/,
    );
  });

  it("say Incomplete by request when the inputs left out every row that was not run, and Incomplete with one more not run for another reason", () => {
    const run = dispatched(["--theme", "freelens:dark", "--cluster", "definitions", "--walk-only"]);
    const byRequest = report([whole("freelens-dark")], run);
    const rows = checkRows([whole("freelens-dark")], run.asked, BOTH);

    expect(rows.filter((row) => row.unasked === true).map((row) => [row.sentence, ...row.lines])).toEqual(
      ["errors", "requests", "parts", "theme", "writes"].map((rule) => [
        `The entry of the sidebar: ${RULE_SENTENCES[rule]}`,
        "no walk that the run asked holds its entries",
      ]),
    );
    expect(rows.filter((row) => row.unasked !== true).every((row) => row.outcome === "passed")).toBe(true);
    expect(byRequest.exit).toBe(3);
    expect(byRequest.text.split("\n")[2]).toBe(
      "**Incomplete by request: the theme freelens-light was not asked; the theme high-contrast-dark was not asked; the theme high-contrast-light was not asked; the cluster demo was not asked; --walk-only left out the sessions of the views**",
    );

    const window = report(
      [
        walk("freelens-dark", [
          ...["errors", "requests", "parts", "theme", "writes"].map((rule) => check("every-state", rule)),
          {
            type: "not-run",
            entry: "clusters every-state",
            place: "clusters",
            rule: "empty-cells",
            reason: "the fixtures are past their window",
          },
          end,
        ]),
      ],
      run,
    );

    expect(window.exit).toBe(3);
    expect(window.text.split("\n")[2]).toMatch(/^\*\*Incomplete: 1 rows were not run; the theme freelens-light/);
  });

  it("judge one walk on its theme and its cluster alone, so that it ends with 0 when it is whole and with 3 and Incomplete with --walk-only", () => {
    const one = { asked: ["freelens-dark definitions"], narrowed: [] };
    const sidebar = checkRows([whole("freelens-dark")], one.asked, BOTH).filter((row) =>
      row.sentence.startsWith("The entry of the sidebar: "),
    );

    expect(sidebar).toHaveLength(5);
    expect(sidebar.every((row) => row.outcome === "not run" && row.unasked === true)).toBe(true);
    expect(report([whole("freelens-dark")], one).exit).toBe(0);
    expect(report([whole("freelens-dark")], one).text.split("\n")[2]).toBe("**Every automated check passed**");

    const walkOnly = report([whole("freelens-dark")], {
      ...one,
      narrowed: ["--walk-only left out the sessions of the views"],
    });

    expect(walkOnly.exit).toBe(3);
    expect(walkOnly.text.split("\n")[2]).toBe("**Incomplete: --walk-only left out the sessions of the views**");
  });

  // The screenshots of a theme as the third form reads them from its folders, each with the digest of its bytes.
  const shot = (file: string, digest: string): Screenshot => ({
    theme: "freelens-dark",
    file,
    size: { width: 1280, height: 900 },
    digest,
  });

  it("read a file that the third form reads twice, its folder given twice, as no same picture of itself (R74, 5)", () => {
    const one = { asked: ["freelens-dark definitions"], narrowed: [] };
    const files = [shot("overview-every-state.png", "a"), shot("overview-no-match.png", "b")];
    const twice = report([whole("freelens-dark")], { ...one, screenshots: [...files, ...files] });

    expect(twice.text).not.toContain("is the same picture as");
    expect(twice.exit).toBe(0);
  });

  it("end with 1 on the row of the same picture alone, every other check held (R74, 5)", () => {
    const one = { asked: ["freelens-dark definitions"], narrowed: [] };
    const same = report([whole("freelens-dark")], {
      ...one,
      screenshots: [shot("overview-every-state.png", "a"), shot("overview-no-match.png", "a")],
    });

    expect(same.text).toContain(
      `- ${SAME_PICTURE_SENTENCE}: FAILED: freelens-dark: overview-no-match.png is the same picture as overview-every-state.png`,
    );
    expect(same.text.split("\n")[2]).toContain("1 checks failed");
    expect(same.exit).toBe(1);
  });
});

describe("the sizes that a run asked of each walk (P4, P12, P16)", () => {
  const SIDEBAR = CATALOG.find((entry) => entry.place === "sidebar") as Entry;
  const BOTH: readonly Entry[] = [
    { ...ENTRY, state: "every-state", rules: ["empty-cells"] },
    { ...SIDEBAR, rules: [] },
  ];
  // A walk of the run whole, every check of its entry held, with the screenshots of its entry at the widths given.
  const whole = (name: string, widths: readonly number[]): Walk => {
    const [theme, cluster] = name.split(" ");
    const entry = (cluster === "definitions" ? BOTH[0] : BOTH[1]) as Entry;

    return walk(
      theme,
      [
        ...["errors", "requests", "parts", "theme", "writes", ...entry.rules].map(
          (rule): WalkRecord => ({
            type: "check",
            entry: entryName(entry),
            place: entry.place,
            rule,
            read: 10,
            problems: [],
          }),
        ),
        ...entry.shots.flatMap((shot) =>
          shot.widths
            .filter((width) => widths.includes(width))
            .map(
              (width): WalkRecord => ({
                type: "shot",
                file: shotName(entry, shot, width),
                width,
                height: width === 1920 ? 1080 : 900,
              }),
            ),
        ),
        end,
      ],
      { cluster: cluster as Walk["cluster"] },
    );
  };

  it("end a full pass whose walks hold no screenshot at 1024 or at 1920 with 3, the entries of the first walk of each cluster not run for them, and with 0 once that walk holds them", () => {
    const parsed = parseArguments(["report", "/a", "/b", "--output", "/c"]);

    if (parsed.form !== "report") throw new Error("not the third form");

    const run = reportRunOf(parsed);
    const facts: RunFacts = {
      ...FACTS,
      themes: [...new Set(run.asked.map((name) => name.split(" ")[0]))],
      sizes: run.sizes,
      sizesAsked: run.sizes,
      asked: run.asked,
      narrowed: run.narrowed,
    };
    const small = BOTH[0] as Entry;
    const base = writeReport(
      facts,
      run.asked.map((name) => whole(name, [1280])),
      [],
      PATHS,
      BOTH,
    );
    const sized = writeReport(
      facts,
      run.asked.map((name) => whole(name, run.sizes[name] === "all" ? [1280, 1024, 1920] : [1280])),
      [],
      PATHS,
      BOTH,
    );

    expect(run.sizes).toEqual({
      "freelens-dark definitions": "all",
      "freelens-dark demo": "all",
      "freelens-light definitions": "base",
      "freelens-light demo": "base",
      "high-contrast-dark definitions": "base",
      "high-contrast-dark demo": "base",
      "high-contrast-light definitions": "base",
      "high-contrast-light demo": "base",
    });
    expect(base.exit).toBe(3);
    expect(base.text.split("\n")[2]).toMatch(/^\*\*Incomplete: \d+ rows were not run\*\*$/);
    expect(base.text).toContain(
      `freelens-dark, ${entryName(small)}: no screenshot ${small.shots
        .flatMap((shot) => shot.widths.filter((width) => width !== 1280).map((width) => shotName(small, shot, width)))
        .join(", ")}, at the sizes that the run asked of the walk`,
    );
    expect(sized.exit).toBe(0);
    expect(sized.text.split("\n")[2]).toBe("**Every automated check passed**");
  });
});

describe("the rows of a cluster that a first form asked and could not bring up (P16)", () => {
  it("say why its walks were not run, and not that the run did not ask them", () => {
    const SIDEBAR = CATALOG.find((entry) => entry.place === "sidebar") as Entry;
    const both: readonly Entry[] = [
      { ...ENTRY, state: "every-state", rules: ["empty-cells"] },
      { ...SIDEBAR, rules: [] },
    ];
    const definitions = walk("freelens-dark", [
      ...["errors", "requests", "parts", "theme", "writes", "empty-cells"].map((rule) => check("every-state", rule)),
      end,
    ]);
    const why = "the cluster freelens-capi-management does not answer";
    const sidebar = (notUp?: Record<string, string>) =>
      checkRows([definitions], ["freelens-dark definitions"], both, {}, notUp).filter((row) =>
        row.sentence.startsWith("The entry of the sidebar"),
      );

    expect(sidebar({ demo: why }).map((row) => [row.outcome, row.lines])).toEqual(
      sidebar().map((row) => [row.outcome, [`the walks of demo were not run: ${why}`]]),
    );
    expect(sidebar().every((row) => row.lines.join() === "no walk that the run asked holds its entries")).toBe(true);
    expect(sidebar().length).toBeGreaterThan(0);
  });
});

describe("the release of Freelens of the pass (P14, P17)", () => {
  // `engines.freelens` is `^2.2.0`, of which Freelens reads the major and the minor: 2.2 and every later 2.x.
  it.each([
    ["2.1.0", false],
    ["2.1.9", false],
    ["2.2.0", true],
    ["2.2.1", true],
    ["2.3.0-0", true],
    ["2.3.1", true],
    ["2.10.0", true],
    ["1.9.0", false],
    ["3.0.0", false],
    ["3.2.0", false],
    ["", false],
    ["unknown", false],
  ])("has engines.freelens admit %j: %j", (version, admitted) => {
    expect(admitsFreelens(version)).toBe(admitted);
  });

  it("is named in the head with a commit that is that of its tag", () => {
    const { text } = writeReport(FACTS, [held("freelens-dark"), held("freelens-light")], [], PATHS, SMALL);

    expect(FREELENS_RELEASE).toBe(FACTS.freelens.tag);
    expect(text).toContain("- Freelens: 2.2.0, v2.2.0 at 29ebe74, the commit of the tag v2.2.0; Freelens dev");
  });
});

describe("the report (P14, P16)", () => {
  it("write the head from the facts of a run, with a tree that was not clean, a walk that attached, dist/ found built and a commit that is not that of the release", () => {
    const { text } = writeReport(
      {
        ...FACTS,
        extension: { ...FACTS.extension, clean: false },
        built: "found",
        attached: "http://127.0.0.1:9223",
        freelens: { version: "2.2.0", tag: undefined, commit: "abcdef0", atRelease: false },
      },
      [held("freelens-dark"), held("freelens-light")],
      [],
      PATHS,
      SMALL,
    );

    expect(text).toContain("with changes that are in no commit");
    expect(text).toContain("found built, and not checked");
    expect(text).toContain("attached at http://127.0.0.1:9223, an application that the command did not start");
    expect(text).toContain("- Freelens: 2.2.0, no tag at abcdef0, not the commit of the tag v2.2.0; Freelens dev");
    expect(text).toContain("- Themes walked: 2, freelens-dark, freelens-light");
  });

  it("name in the head the official package of Freelens, by the version that it says, and the package that the sessions installed (SPEC-0027, P10)", () => {
    const run = (name: string, packaged?: string): WalkRun => ({
      walk: `${name} definitions`,
      commit: FACTS.extension.commit,
      clean: true,
      built: "found",
      attached: "http://127.0.0.1:9223",
      started: "2026-12-30T10:00:00Z",
      ...(packaged === undefined ? {} : { packaged }),
    });
    const headOf = (walkRuns: WalkRun[], version = "2.2.0") =>
      writeReport(
        {
          ...FACTS,
          built: "found",
          freelens: { version, commit: "unknown", atRelease: version === "2.2.0", official: true },
          walkRuns,
        },
        [held("freelens-dark"), held("freelens-light")],
        [],
        PATHS,
        SMALL,
      ).text;
    const both = headOf([run("freelens-dark", "capi-extension@next"), run("freelens-light", "capi-extension@next")]);

    expect(both).toContain(
      `- Extension: 0.1.0 at ${FACTS.extension.commit}; the sessions installed capi-extension@next\n`,
    );
    expect(both).toContain("- Freelens: 2.2.0, the official package, the release v2.2.0, attached at http://127.0.0.1");
    expect(
      both.split("\n").filter((line) => /^- (Extension|Freelens): .*(Freelens dev|dist\/|unknown)/.test(line)),
    ).toEqual([]);
    expect(headOf([run("freelens-dark", "capi-extension@next"), run("freelens-light")], "2.3.0")).toMatch(
      /the sessions installed capi-extension@next, but those of freelens-light definitions\n- Freelens: 2\.3\.0, the official package, not the release v2\.2\.0/,
    );
  });

  it("give the four verdicts of P16 in the first lines, and every one that holds", () => {
    const verdict = (walks: readonly Walk[], facts: RunFacts = FACTS) =>
      writeReport(facts, walks, [], PATHS, SMALL).text.split("\n")[2];

    expect(verdict([held("freelens-dark"), held("freelens-light")])).toBe("**Every automated check passed**");
    expect(
      verdict([walk("freelens-dark", [check("every-state", "empty-cells", ["empty"]), end]), held("freelens-light")]),
    ).toMatch(/^\*\*FAILED: 1 checks failed\*\*$/);
    expect(verdict([held("freelens-dark")])).toMatch(
      /^\*\*The environment failed: freelens-light definitions: no folder holds the walk/,
    );
    expect(verdict([held("freelens-dark"), held("freelens-light")], { ...FACTS, narrowed: ["--walk-only"] })).toMatch(
      /^\*\*Incomplete: --walk-only\*\*$/,
    );
    expect(
      verdict([held("freelens-dark"), held("freelens-light")], {
        ...FACTS,
        narrowed: ["--walk-only"],
        byRequest: true,
      }),
    ).toMatch(/^\*\*Incomplete by request/);

    const both = writeReport(
      FACTS,
      [walk("freelens-dark", [check("every-state", "empty-cells", ["empty"])]), held("freelens-light")],
      [],
      PATHS,
      SMALL,
    );

    expect(both.exit).toBe(2);
    expect(both.text.split("\n").slice(2, 5)).toEqual([
      expect.stringMatching(/^\*\*The environment failed: freelens-dark definitions: the walk was cut/),
      "**FAILED: 1 checks failed**",
      expect.stringMatching(/^\*\*Incomplete: /),
    ]);
  });

  it("write Not opened and For human judgment from the catalog with no record at all, and Measured from the records alone", () => {
    const empty = writeReport(FACTS, [], [], PATHS).text;

    expect(empty).toContain("## Not opened\n\n- Restricted and Partial");
    expect(empty).toMatch(/## For human judgment\n\n- The page of the Clusters: /);
    expect(empty).toContain("## Measured\n\nNothing.");

    const measured = writeReport(
      FACTS,
      [
        walk("freelens-dark", [
          { type: "measured", text: "the control of the host input Search: Tab stops on it, its focus a line" },
          end,
        ]),
      ],
      [],
      PATHS,
      SMALL,
    ).text;

    expect(measured).toContain(
      "- freelens-dark, definitions: the control of the host input Search: Tab stops on it, its focus a line",
    );
  });

  it("give the screenshots by theme with their sizes", () => {
    const { text } = writeReport(
      FACTS,
      [walk("freelens-dark", [{ type: "shot", file: "clusters-every-state.png", width: 1280, height: 900 }, end])],
      [],
      PATHS,
      SMALL,
    );

    expect(text).toContain("- freelens-dark/clusters-every-state.png: 1280 by 900");
  });

  it("hold no path of the checkout, of the home, of the temporary directory, or under /@fs/", () => {
    const quoted = "an error: /@fs/work/capi/src/x.ts, /home/someone/.kube/config and /tmp/pass-1/main.log";
    const { text } = writeReport(
      FACTS,
      [walk("freelens-dark", [check("every-state", "errors", [quoted]), end])],
      [],
      PATHS,
      SMALL,
    );

    expect(text).not.toMatch(/\/work\/capi|\/home\/someone|\/tmp\//);
    expect(text).toContain("/@fs<checkout>/src/x.ts, <home>/.kube/config and <temporary>/pass-1/main.log");
    expect(cleanLine("/home/someone/work", { ...PATHS, checkout: "/home/someone/work/capi" })).toBe("<home>/work");
  });

  it("clean a path inside another with its own word, whatever their order, a checkout of Freelens anywhere and a path as an address writes it", () => {
    const inside = { checkout: "/home/someone/work/capi", home: "/home/someone", temporary: "/home/someone/tmp" };

    expect(cleanLine("/home/someone/work/capi/x and /home/someone/tmp/y", inside)).toBe(
      "<checkout>/x and <temporary>/y",
    );
    expect(cleanLine("/@fs/opt/src/freelens/node_modules/a.js", { ...PATHS, freelens: "/opt/src/freelens" })).toBe(
      "/@fs<freelens>/node_modules/a.js",
    );
    expect(cleanLine("/@fs/Users/some%20one/x.ts", { ...PATHS, home: "/Users/some one" })).toBe("/@fs<home>/x.ts");
    // A folder that the file system reaches through a link, as the temporary directory of macOS under /private.
    expect(cleanLine("/private/tmp/pass-1/main.log", { ...PATHS, links: { "/private/tmp": "<temporary>" } })).toBe(
      "<temporary>/pass-1/main.log",
    );
  });

  it("give a failure of the environment outside a walk, a process that the end of the application left, in the first lines with 2", () => {
    const { text, exit } = writeReport(
      { ...FACTS, environment: ["The end of the application left the processes 4321"] },
      [held("freelens-dark"), held("freelens-light")],
      [],
      PATHS,
      SMALL,
    );

    expect(exit).toBe(2);
    expect(text.split("\n")[2]).toBe("**The environment failed: The end of the application left the processes 4321**");
  });

  it("refuse records of two commits", () => {
    const { refused, exit } = writeReport(
      FACTS,
      [held("freelens-dark"), { ...held("freelens-light"), commit: "fedcba" }],
      [],
      PATHS,
      SMALL,
    );

    expect(exit).toBe(2);
    expect(refused).toMatch(/2 commits/);
  });
});

describe("the decisions under the delegation (P14)", () => {
  const specs = readdirSync("docs/specs")
    .filter((file) => /^SPEC-\d{4}-.*\.md$/.test(file))
    .sort()
    .map((file) => ({ file: `docs/specs/${file}`, text: readFileSync(`docs/specs/${file}`, "utf8") }));

  it("list each spec of M1 approved under the delegation, with the line of its approval and its marked rules, each with the link to its spec at the commit; SPEC-0001 left out", () => {
    const section = delegationSection(specs, "abc1234", "M1").join("\n");

    for (const spec of ["SPEC-0002", "SPEC-0003", "SPEC-0004", "SPEC-0005", "SPEC-0006", "SPEC-0007", "SPEC-0028"]) {
      expect(section).toMatch(
        new RegExp(
          `### \\[${spec}-[a-z0-9-]+\\]\\(https://github.com/freelensapp/freelens-capi-extension/blob/abc1234/docs/specs/${spec}-`,
        ),
      );
    }
    expect(section).not.toMatch(/### \[SPEC-0001/);
    // SPEC-0002 marks no rule, so it is listed as a whole.
    expect(section).toMatch(/SPEC-0002-test-environment\.md\)\n\n[^\n]+\n\nNo rule is marked: the spec as a whole\./);
    expect(section).toContain("Approved on 2026-11-22 under the maintainer's delegation");
    expect(section).toMatch(/\n- P1: Proposed: the pass has three parts, each a file of the kind that its job needs\./);
    // The section of another milestone lists none of the specs of M1, only its own; a milestone with no approved
    // spec lists none.
    const m2 = delegationSection(specs, "abc1234", "M2").join("\n");
    for (const spec of ["SPEC-0002", "SPEC-0003", "SPEC-0004", "SPEC-0005", "SPEC-0006", "SPEC-0007", "SPEC-0028"]) {
      expect(m2).not.toMatch(new RegExp(`### \\[${spec}-`));
    }
    expect(m2).toMatch(
      /### \[SPEC-0008-machines\]\(https:\/\/github\.com\/freelensapp\/freelens-capi-extension\/blob\/abc1234\/docs\/specs\/SPEC-0008-/,
    );
    expect(delegationSection(specs, "abc1234", "M9").join("\n")).not.toMatch(/### \[SPEC-/);
    expect(writeReport({ ...FACTS, milestone: "M2" }, [], specs, PATHS, SMALL).text).not.toMatch(/### \[SPEC-0007/);
  });

  it("list a spec whose approval names the delegation and one that marks no rule as a whole, leave out one whose approval no longer names it, and tell a mark from a mention", () => {
    const spec = (approval: string, body: string) => ({
      file: "docs/specs/SPEC-0099-test.md",
      text: `# SPEC-0099: A test\n\n- **Milestone:** \`M1\`\n- **Approval:** ${approval}\n\n## Design\n\n${body}\n`,
    });
    const delegated = "Approved on 2026-12-02 under the maintainer's delegation for the work inside M1";

    expect(delegationSection([spec(delegated, "Nothing is marked here.")], "c", "M1").join("\n")).toContain(
      "No rule is marked: the spec as a whole.",
    );
    expect(
      delegationSection([spec("Approved by the maintainer on 2026-12-02", "Proposed: a rule.")], "c", "M1"),
    ).toEqual(["## Decisions under the delegation", ""]);
    expect(
      decisionsOf(
        '## Design\n\nA rule is marked with the word "Proposed:" where it starts.\n\n| Proposed: in a cell |\n\nProposed: a mark with no number. It has two sentences.\n\n**P3.** Decided: a numbered one. More.\n\n- An item. Proposed: a mark inside an item. After it.\n',
      ),
    ).toEqual([
      "Design: Proposed: a mark with no number.",
      "P3: Decided: a numbered one.",
      "Design: Proposed: a mark inside an item.",
    ]);
  });
});

// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CLUSTER_CLASS_WORDS } from "../../common/views/words";
import { DatedText, HealthLines, MarkLine, MarkNote, MarkSpinner, MarkView } from "./marks";
import styles from "./marks.module.scss";

import type { HealthCell, Tone } from "../../common/views/cluster-cells";

// The cases of SPEC-0004, "Tests", "Unit", `marks.test.tsx` (P21): each tone of SPEC-0003, P31, gives its token, a
// background mixed from it and a border of it, and Unknown keeps the background of the badge of the host.

const STYLESHEET = readFileSync(join(process.cwd(), "src", "renderer", "components", "marks.module.scss"), "utf8");

// The token of each tone (SPEC-0003, P31; DESIGN.md, "Tones and their tokens").
const TOKENS: Record<Tone, string> = {
  ok: "--colorOk",
  info: "--colorInfo",
  warning: "--colorWarning",
  error: "--colorError",
  terminated: "--colorTerminated",
  vague: "--colorVague",
};

// The declarations of the rule of a selector in the stylesheet.
function ruleOf(selector: string): string {
  const start = STYLESHEET.indexOf(`${selector} {`);

  if (start === -1) return "";
  return STYLESHEET.slice(start + selector.length + 2, STYLESHEET.indexOf("}", start))
    .replace(/\s+/g, " ")
    .trim();
}

afterEach(() => {
  cleanup();
});

describe("a mark of state (P21)", () => {
  it.each(Object.entries(TOKENS))("of the tone %s takes the token %s", (tone, token) => {
    expect(ruleOf(`.${tone}`)).toBe(`--markToken: var(${token});`);
  });

  it("has a background mixed from the token of its tone, and a border of it, and the color of the text of the theme", () => {
    const rule = ruleOf(".mark.mark[data-tone]");

    expect(rule).toMatch(/border: 1px solid var\(--markToken\);/);
    expect(rule).toMatch(/background: color-mix\(in srgb, var\(--markToken\) \d+%, transparent\);/);
    expect(rule).not.toMatch(/(^|[^-])color:/);
  });

  it("of the tone of Unknown keeps the background that the host gives every badge", () => {
    expect(ruleOf('.mark.mark[data-tone="vague"]')).toBe("background: var(--colorVague);");
  });

  it("stands with the other parts of a cell a quarter of an em after the part before it, a mark or a note, in whichever order they follow each other", () => {
    const rule = /((?:\.(?:mark|note) \+ \.(?:mark|note),\s*)*\.(?:mark|note) \+ \.(?:mark|note)) \{\s*([^}]*)\}/.exec(
      STYLESHEET,
    );

    expect(
      rule?.[1]
        .split(",")
        .map((selector) => selector.trim())
        .sort(),
    ).toEqual([".mark + .mark", ".mark + .note", ".note + .mark", ".note + .note"]);
    expect(rule?.[2].trim()).toBe("margin-left: 0.25em;");
  });

  it("in a cell, the spinner of a part that waits for its inputs is a note of the cell", () => {
    render(<MarkSpinner data-testid="spinner" />);

    expect(screen.getByTestId("spinner").className.split(" ")).toEqual([styles.note]);
  });

  it.each(Object.keys(TOKENS) as Tone[])("of the tone %s has its word, the class of its tone and its tone", (tone) => {
    render(<MarkView mark={{ word: `word of ${tone}`, tone }} data-testid="mark" />);

    const mark = screen.getByTestId("mark");

    expect(mark.textContent).toBe(`word of ${tone}`);
    expect(mark.className.split(" ")).toEqual(expect.arrayContaining([styles.mark, styles[tone]]));
    expect(mark.getAttribute("data-tone")).toBe(tone);
  });

  it("says the state of an activity that is not Progressing, and its duration from the time it started", () => {
    render(
      <MarkView
        mark={{
          word: "Rolling out",
          tone: "warning",
          state: "Blocked",
          since: { state: "written", text: "2025-12-31T23:50:00Z" },
        }}
        data-testid="mark"
      />,
    );

    expect(screen.getByTestId("mark").textContent).toBe("Rolling out Blocked 2025-12-31T23:50:00Z");
    expect(screen.getByTestId("host-duration").textContent).toBe("2025-12-31T23:50:00Z");
  });

  it("says in its line of a tooltip why an activity is Unknown, after its word, and nothing more for a mark with no why (SPEC-0028, P9)", () => {
    const why =
      "Its control plane, KamajiControlPlane freelens-capi-kamaji-healthy, has none of the conditions RollingOut, ScalingUp and ScalingDown, so whether it rolls out or scales cannot be read.";
    const { container } = render(
      <>
        <MarkLine mark={{ word: "Unknown", tone: "vague", why }} />
        <MarkLine mark={{ word: "Unknown", tone: "vague" }} />
      </>,
    );

    expect([...container.children].map((line) => line.textContent)).toEqual([`Unknown: ${why}`, "Unknown"]);
  });

  it("has its note in the class of a note, and in that of the view beside it when it gives one", () => {
    const { container } = render(
      <>
        <MarkNote>one</MarkNote>
        <MarkNote className="text">two</MarkNote>
      </>,
    );

    expect([...container.children].map((note) => note.className)).toEqual([styles.note, `${styles.note} text`]);
  });
});

describe("the health in a tooltip (SPEC-0004, P12)", () => {
  const health = (fields: Partial<HealthCell>): HealthCell => ({
    mark: { word: "Healthy", tone: "ok" },
    none: undefined,
    stale: [],
    poolsUnknown: 0,
    sort: 0,
    ...fields,
  });
  const linesOf = (cell: HealthCell) =>
    [...render(<HealthLines cell={cell} />).container.children].map((line) => line.textContent);

  it("is a line for the mark, then one for each cause of stale with its detail, when it began and the time of a read that is not followed", () => {
    expect(linesOf(health({}))).toEqual(["Healthy"]);
    cleanup();
    expect(
      linesOf(
        health({
          stale: [
            { cause: "Not reconciled", detail: undefined, since: undefined },
            {
              cause: "Controller not available",
              detail: "capi-controller-manager",
              since: { state: "written", text: "2025-12-31T23:50:00Z" },
              readOnce: Date.parse("2026-01-01T00:00:00Z"),
            },
          ],
        }),
      ),
    ).toEqual([
      "Healthy",
      "Stale: Not reconciled",
      expect.stringMatching(
        /^Stale: Controller not available, capi-controller-manager, since 2025-12-31T23:50:00Z, read once at .+, not followed$/,
      ),
    ]);
  });

  it("says of a class whose stale status holds the topology of its Clusters that it does, after the cause", () => {
    expect(
      linesOf(
        health({
          stale: [
            { cause: "Older generation", detail: "generation 2, observed 1", since: undefined, topologiesHeld: true },
            { cause: "Paused", detail: undefined, since: undefined },
          ],
        }),
      ),
    ).toEqual([
      "Healthy",
      `Stale: Older generation, generation 2, observed 1. ${CLUSTER_CLASS_WORDS.topologiesHeld}`,
      "Stale: Paused",
    ]);
  });

  it("is nothing for an object with no health", () => {
    expect(linesOf(health({ mark: undefined, none: "deleting" }))).toEqual([]);
  });
});

describe("a sentence with the dates of an object (SPEC-0020)", () => {
  it.each([
    ["none", "There is no Machine to replace.", []],
    ["one in the middle", "it is now 2026-12-28T15:20:31Z, so", ["2026-12-28T15:20:31Z"]],
    ["one before a full stop", "set to start at 2026-12-28T15:20:31Z.", ["2026-12-28T15:20:31Z"]],
    [
      "two, with an offset and a fraction",
      "2026-12-28T15:20:31+01:00 -> 2026-12-28T15:20:31.5Z",
      ["2026-12-28T15:20:31+01:00", "2026-12-28T15:20:31.5Z"],
    ],
    ["one that is not in the calendar", "at 2026-02-30T15:20:31Z.", []],
    ["a day alone", "on 2026-12-28", []],
  ])("draws in the time of the host %s, and leaves every other word", (_what, text, dates) => {
    const { container } = render(<DatedText text={text} />);

    expect(container.textContent).toBe(text);
    expect([...container.querySelectorAll("time")].map((time) => time.textContent)).toEqual(dates);
  });
});

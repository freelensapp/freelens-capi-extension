// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { host } from "../../../test/freelens-extensions";
import styles from "./cluster-details.module.scss";
import { RESTART_BUTTON } from "./restart-button";
import { RolloutAfterItem } from "./rollout-after";

import type { Restart, RolloutAfterRow } from "../../common/views/restarting";

// Each shape of the row Rollout after (SPEC-0020, P1, P7, "The row"). What each object gives is of `restarting.test.ts`.

const DATE = "2026-12-28T15:20:31Z";
const NOT_SET: RolloutAfterRow = {
  date: undefined,
  count: undefined,
  asked: undefined,
  tooltip: ["The Machines created before this instant are replaced once it has passed."],
  at: undefined,
};
const AHEAD: RolloutAfterRow = { ...NOT_SET, date: { time: { state: "written", text: DATE }, passed: false } };
const PASSED: RolloutAfterRow = { ...NOT_SET, date: { time: { state: "written", text: DATE }, passed: true } };
const OFF: Restart = {
  state: "off",
  object: { kind: "MachineDeployment", namespace: "default", name: "md-0", cluster: "md" },
  why: "It is being deleted.",
  gone: false,
};

function show(row: RolloutAfterRow, restart: Restart = { state: "none", object: OFF.object }) {
  render(<RolloutAfterItem row={row} restarting={restart} testIds="capi-md" />);
}

const row = () => screen.getByTestId("capi-md-rollout-after");
const value = () => screen.getByTestId("capi-md-rollout-after-value");

beforeEach(() => {
  host.reset();
});

afterEach(() => {
  cleanup();
});

describe("the row Rollout after (SPEC-0020, P7)", () => {
  it.each([
    ["no date", NOT_SET, "not set", null],
    ["a date ahead", AHEAD, DATE, DATE],
    ["a date that passed, with no count", PASSED, `${DATE}, passed`, DATE],
    [
      "a date that passed, with the count",
      { ...PASSED, count: "2 of 3 Machines created since" },
      `${DATE}, passed: 2 of 3 Machines created since`,
      DATE,
    ],
    [
      "a date that is no time",
      { ...PASSED, date: { time: { state: "unavailable" }, passed: false } } satisfies RolloutAfterRow,
      "N/A: the project wrote a time that is not valid",
      null,
    ],
  ])("reads with %s", (_what, shape, words, time) => {
    show(shape);
    expect(value().textContent).toBe(words);
    expect(value().querySelector("time")?.textContent ?? null).toBe(time);
    expect(row().querySelector(".name")?.textContent).toBe("Rollout after");
    expect(screen.queryByTestId("capi-md-rollout-after-asked")).toBeNull();
  });

  it("says what the date does in its tooltip, on lines that wrap, the instant on one", () => {
    show({ ...PASSED, tooltip: ["One.", "Two."] });
    expect(
      [...screen.getByTestId("capi-md-rollout-after-value-tooltip").children].map(({ textContent }) => textContent),
    ).toEqual(["One.", "Two."]);
    expect(value().parentElement?.className).toBe(styles.whole);
    expect(value().querySelector("time")?.parentElement?.className).toBe(styles.instant);
  });

  it("has one line more for another date of the topology", () => {
    show({
      ...PASSED,
      asked: {
        before: "The topology of its Cluster asks for ",
        time: { state: "written", text: "2026-12-28T16:00:00Z" },
        after: ", which this MachineDeployment does not have yet.",
      },
    });

    const asked = screen.getByTestId("capi-md-rollout-after-asked");

    expect(asked.textContent).toBe(
      "The topology of its Cluster asks for 2026-12-28T16:00:00Z, which this MachineDeployment does not have yet.",
    );
    expect(asked.querySelector("time")?.textContent).toBe("2026-12-28T16:00:00Z");
    expect(value().textContent).toBe(`${DATE}, passed`);
  });

  it("ends in the button, outside its words, and has none where the topology sets the date", () => {
    show({ ...PASSED, asked: { before: "a", time: { state: "written", text: DATE }, after: "b" } }, OFF);

    const button = within(row()).getByTestId(RESTART_BUTTON);

    expect(value().contains(button)).toBe(false);
    for (const before of [value(), screen.getByTestId("capi-md-rollout-after-asked")]) {
      expect(before.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    }
    cleanup();
    show(PASSED);
    expect(within(row()).queryByRole("button")).toBeNull();
  });
});

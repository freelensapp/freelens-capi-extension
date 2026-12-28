import { describe, expect, it } from "vitest";
import { upgradePlanOf, upgradeTargetsOf } from "./upgrade-plan";

import type { PlanSource, UpgradePlan } from "./upgrade-plan";

// The cases of SPEC-0025, "Tests", U1: the versions that an upgrade goes through. Each expected plan is written by hand
// from F7, one text for each step in the order of F9.

const ONE_STEP: PlanSource = { state: "one-step" };
const NO_STEP = "refused: no step";

const listOf = (...versions: string[]): PlanSource => ({ state: "list", versions });

function textsOf(plan: UpgradePlan): string[] | string {
  switch (plan.state) {
    case "steps":
      return plan.steps.map((step) => `${step.of} ${step.version}`);
    case "not-known":
      return `not known: ${plan.because}`;
    case "refused":
      return plan.because === "no-step" ? NO_STEP : `refused: ${plan.missing} is missing`;
  }
}

const planOf = (now: string, to: string, source: PlanSource, workers = true) =>
  textsOf(upgradePlanOf({ now, to, source, workers }));

// One version for each minor, and several.
const ONE_EACH = listOf("v1.30.0", "v1.31.0", "v1.32.0", "v1.33.0", "v1.34.0", "v1.35.0", "v1.36.0", "v1.37.0");
const SEVERAL = listOf(
  "v1.30.0",
  "v1.30.5",
  "v1.31.0",
  "v1.31.2",
  "v1.32.1",
  "v1.32.4",
  "v1.33.0",
  "v1.33.3",
  "v1.34.0",
  "v1.34.1",
  "v1.35.0",
  "v1.35.2",
  "v1.36.0",
  "v1.36.4",
  "v1.37.0",
  "v1.37.1",
);

describe("the versions of a list that come after the one of now (P3)", () => {
  it("are in the order of the list, as written, and none that is no version", () => {
    expect(
      upgradeTargetsOf("v1.36.4", ["v1.35.2", "v1.36.4", "v1.38.0", "latest", "v1.37", "v1.37.0", "v1.36.5"]),
    ).toEqual(["v1.38.0", "v1.37.0", "v1.36.5"]);
  });

  it("leave out one that differs by its build metadata alone, by a number or by a word (F8)", () => {
    expect(
      upgradeTargetsOf("v1.36.4+1", ["v1.36.4", "v1.36.4+2", "v1.36.4+vendor", "v1.36.5+1", "v1.37.0+vendor.2"]),
    ).toEqual(["v1.36.5+1", "v1.37.0+vendor.2"]);
  });

  it("leave out a pre-release of the version of now, and hold its release for a pre-release", () => {
    expect(upgradeTargetsOf("v1.37.0", ["v1.37.0-rc.1", "v1.37.0"])).toEqual([]);
    expect(upgradeTargetsOf("v1.37.0-rc.1", ["v1.37.0-rc.0", "v1.37.0-rc.1", "v1.37.0-rc.2", "v1.37.0"])).toEqual([
      "v1.37.0-rc.2",
      "v1.37.0",
    ]);
  });

  it("are none after a text that is no version, and none of an empty list", () => {
    expect(upgradeTargetsOf("latest", ["v1.36.4"])).toEqual([]);
    expect(upgradeTargetsOf("v1.36.4", [])).toEqual([]);
  });
});

describe("the plan from the list of a class (P5, F7)", () => {
  it("takes a patch in one step, whatever is between", () => {
    expect(planOf("v1.30.0", "v1.30.5", SEVERAL)).toEqual(["control-plane v1.30.5", "workers v1.30.5"]);
    expect(planOf("v1.36.1", "v1.36.4", listOf("v1.36.2", "v1.36.3", "v1.36.4", "v1.37.0"))).toEqual([
      "control-plane v1.36.4",
      "workers v1.36.4",
    ]);
  });

  it.each([
    ["one minor", "v1.31.0", ["control-plane v1.31.0", "workers v1.31.0"]],
    ["two minors", "v1.32.0", ["control-plane v1.31.0", "control-plane v1.32.0", "workers v1.32.0"]],
    [
      "three minors, with no stop of the workers",
      "v1.33.0",
      ["control-plane v1.31.0", "control-plane v1.32.0", "control-plane v1.33.0", "workers v1.33.0"],
    ],
    [
      "four minors, with a stop of the workers at the third",
      "v1.34.0",
      [
        "control-plane v1.31.0",
        "control-plane v1.32.0",
        "control-plane v1.33.0",
        "workers v1.33.0",
        "control-plane v1.34.0",
        "workers v1.34.0",
      ],
    ],
    [
      "seven minors, with a stop at the third and at the sixth",
      "v1.37.0",
      [
        "control-plane v1.31.0",
        "control-plane v1.32.0",
        "control-plane v1.33.0",
        "workers v1.33.0",
        "control-plane v1.34.0",
        "control-plane v1.35.0",
        "control-plane v1.36.0",
        "workers v1.36.0",
        "control-plane v1.37.0",
        "workers v1.37.0",
      ],
    ],
  ])("takes %s", (_, to, steps) => {
    expect(planOf("v1.30.0", to, ONE_EACH)).toEqual(steps);
  });

  it.each([
    ["one minor", "v1.31.2", ["control-plane v1.31.2", "workers v1.31.2"]],
    ["one minor, at the first of its versions", "v1.31.0", ["control-plane v1.31.0", "workers v1.31.0"]],
    ["two minors", "v1.32.1", ["control-plane v1.31.2", "control-plane v1.32.1", "workers v1.32.1"]],
    [
      "three minors",
      "v1.33.3",
      ["control-plane v1.31.2", "control-plane v1.32.4", "control-plane v1.33.3", "workers v1.33.3"],
    ],
    [
      "four minors",
      "v1.34.0",
      [
        "control-plane v1.31.2",
        "control-plane v1.32.4",
        "control-plane v1.33.3",
        "workers v1.33.3",
        "control-plane v1.34.0",
        "workers v1.34.0",
      ],
    ],
    [
      "seven minors",
      "v1.37.0",
      [
        "control-plane v1.31.2",
        "control-plane v1.32.4",
        "control-plane v1.33.3",
        "workers v1.33.3",
        "control-plane v1.34.1",
        "control-plane v1.35.2",
        "control-plane v1.36.4",
        "workers v1.36.4",
        "control-plane v1.37.0",
        "workers v1.37.0",
      ],
    ],
  ])("takes the last version of each minor over %s, and skips a higher patch of the one of now", (_, to, steps) => {
    expect(planOf("v1.30.0", to, SEVERAL)).toEqual(steps);
  });

  it("has the steps of the control plane alone with no workers", () => {
    expect(planOf("v1.30.0", "v1.34.0", ONE_EACH, false)).toEqual([
      "control-plane v1.31.0",
      "control-plane v1.32.0",
      "control-plane v1.33.0",
      "control-plane v1.34.0",
    ]);
  });

  it("refuses a gap, and names the first minor that lacks", () => {
    expect(planOf("v1.35.2", "v1.37.0", listOf("v1.35.2", "v1.37.0"))).toBe("refused: v1.36 is missing");
    expect(planOf("v1.35.2", "v1.40.0", listOf("v1.36.0", "v1.38.0", "v1.40.0"))).toBe("refused: v1.37 is missing");
    expect(planOf("v1.35.2", "v2.0.0", listOf("v2.0.0"))).toBe("refused: v1.36 is missing");
  });

  it("gives no step to a version that differs by its build metadata alone (F8)", () => {
    expect(planOf("v1.36.4+1", "v1.36.4+2", listOf("v1.36.4+1", "v1.36.4+2"))).toBe(NO_STEP);
    expect(planOf("v1.36.4+a", "v1.36.4+b", listOf("v1.36.4+a", "v1.36.4+b"))).toBe(NO_STEP);
  });

  it("ends at the version asked, and not at one of the same numbers with another build metadata", () => {
    const byNumber = listOf("v1.36.4", "v1.37.0+1", "v1.37.0+2");
    const byWord = listOf("v1.36.4", "v1.37.0+a", "v1.37.0+b");

    expect(planOf("v1.36.4", "v1.37.0+1", byNumber)).toEqual(["control-plane v1.37.0+1", "workers v1.37.0+1"]);
    expect(planOf("v1.36.4", "v1.37.0+2", byNumber)).toEqual(["control-plane v1.37.0+2", "workers v1.37.0+2"]);
    expect(planOf("v1.36.4", "v1.37.0+a", byWord)).toEqual(["control-plane v1.37.0+a", "workers v1.37.0+a"]);
    expect(planOf("v1.36.4", "v1.37.0+b", byWord)).toEqual(["control-plane v1.37.0+b", "workers v1.37.0+b"]);
  });

  it("orders a pre-release before its release, on each side and between", () => {
    const list = listOf("v1.36.0-rc.1", "v1.36.0", "v1.37.0-rc.0", "v1.37.0-rc.1");

    expect(planOf("v1.36.0-rc.1", "v1.36.0", list)).toEqual(["control-plane v1.36.0", "workers v1.36.0"]);
    expect(planOf("v1.35.0", "v1.37.0-rc.0", list)).toEqual([
      "control-plane v1.36.0",
      "control-plane v1.37.0-rc.0",
      "workers v1.37.0-rc.0",
    ]);
    expect(planOf("v1.36.0", "v1.36.0-rc.1", list)).toBe(NO_STEP);
  });

  it("leaves out a text that is no version, and refuses a version that the list does not hold", () => {
    expect(planOf("v1.36.4", "v1.37.0", listOf("latest", "v1.37", "v1.37.0"))).toEqual([
      "control-plane v1.37.0",
      "workers v1.37.0",
    ]);
    expect(planOf("v1.36.4", "v1.37.1", listOf("v1.37.0", "v1.38.0"))).toBe(NO_STEP);
    expect(planOf("latest", "v1.37.0", listOf("v1.37.0"))).toBe(NO_STEP);
  });
});

describe("the plan with no list (P5, F5, F6)", () => {
  it("is the version asked in one step, for a patch and for the next minor", () => {
    expect(planOf("v1.36.1", "v1.36.4", ONE_STEP)).toEqual(["control-plane v1.36.4", "workers v1.36.4"]);
    expect(planOf("v1.36.4", "v1.37.0", ONE_STEP)).toEqual(["control-plane v1.37.0", "workers v1.37.0"]);
    expect(planOf("v1.36.4", "v1.37.0", ONE_STEP, false)).toEqual(["control-plane v1.37.0"]);
  });

  it("refuses more than one minor, and another major", () => {
    expect(planOf("v1.36.4", "v1.38.0", ONE_STEP)).toBe("refused: v1.37 is missing");
    expect(planOf("v1.36.4", "v2.0.0", ONE_STEP)).toBe("refused: v1.37 is missing");
  });

  it("takes a change of the build metadata alone, by a number and by a word (F8)", () => {
    expect(planOf("v1.36.4+1", "v1.36.4+2", ONE_STEP)).toEqual(["control-plane v1.36.4+2", "workers v1.36.4+2"]);
    expect(planOf("v1.36.4+a", "v1.36.4+b", ONE_STEP)).toEqual(["control-plane v1.36.4+b", "workers v1.36.4+b"]);
  });

  it("gives no step to a version that comes before, or that is the one of now, or that is none", () => {
    for (const to of ["v1.36.3", "v1.36.4-rc.1", "v1.36.4", "latest"]) {
      expect(planOf("v1.36.4", to, ONE_STEP), to).toBe(NO_STEP);
    }
    expect(planOf("latest", "v1.36.4", ONE_STEP)).toBe(NO_STEP);
    expect(planOf("v1.36.4-rc.1", "v1.36.4", ONE_STEP)).toEqual(["control-plane v1.36.4", "workers v1.36.4"]);
  });

  it("is not known when an extension makes it, or the class was not read, and says which", () => {
    expect(planOf("v1.36.4", "v1.39.0", { state: "extension" })).toBe("not known: extension");
    expect(planOf("v1.36.4", "v1.39.0", { state: "not-read" })).toBe("not known: not-read");
  });
});

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { describe, expect, it } from "vitest";
import { triggerOf } from "../status/index";
import { conditionCheckText, conditionForms, startupTimeoutText, triggerText } from "./health-check-forms";

// The cases of SPEC-0013, "Tests", "Unit", of the forms of P7 (F10): each value shown in its form, and "not shown" out of
// it.

const duration = (milliseconds: number) => `${milliseconds / 1000}s`;

describe("the startup timeout of a Node (P6, 7)", () => {
  it("is a duration, off at 0, and 10 minutes when unset", () => {
    expect([90, 0, 600, undefined].map((seconds) => startupTimeoutText(seconds, duration))).toEqual([
      "90s",
      "off",
      "600s",
      "600s",
    ]);
  });
});

describe("a condition to check (P7)", () => {
  const text = (type: string, status: string) => conditionCheckText({ type, status, seconds: 300 }, duration);

  it("is its type, its status and its timeout", () => {
    expect(text("Ready", "False")).toBe("Ready False for more than 300s");
    expect(text("example.com/disk_ok.v1", "Unknown")).toBe("example.com/disk_ok.v1 Unknown for more than 300s");
    expect(conditionCheckText({ type: "Ready", status: "True", seconds: 0 }, duration)).toBe(
      "Ready True for more than 0s",
    );
  });

  it("does not show a type or a status of another form, each on its own", () => {
    expect(text("never shown", "False")).toBe("not shown: not a condition type False for more than 300s");
    expect(text("Ready", "false")).toBe("Ready not shown: not a condition status for more than 300s");
    expect(text("a type:", "a status")).toBe(
      "not shown: not a condition type not shown: not a condition status for more than 300s",
    );
  });

  it.each([
    ["empty", ""],
    ["of two prefixes", "a/b/Ready"],
    ["with a prefix in capitals", "Example.com/Ready"],
    ["with a dash at its end", "Ready-"],
    ["of more than one line", "Ready\nnever-shown"],
    ["longer than the schema lets it be", "R".repeat(317)],
  ])("does not show a type that is %s", (_, type) => {
    expect(conditionForms({ type, status: "True" })).toEqual({
      type: "not shown: not a condition type",
      status: "True",
    });
  });

  it("shows a type as long as the schema lets it be", () => {
    expect(conditionForms({ type: "R".repeat(316), status: "True" }).type).toBe("R".repeat(316));
  });
});

describe("the trigger (P7; F6)", () => {
  it.each([
    ["a range", { unhealthyInRange: "[1-3]" }, "from 1 to 3 not healthy"],
    [
      "a range that ends before it begins, which is of the form",
      { unhealthyInRange: "[5-2]" },
      "from 5 to 2 not healthy",
    ],
    [
      "a range whose end the project does not read",
      { unhealthyInRange: "[1-4294967296]" },
      "from 1 to 4294967296 not healthy",
    ],
    ["a range of another form", { unhealthyInRange: "never-shown" }, "not shown: not a range [a-b]"],
    ["a number", { unhealthyLessThanOrEqualTo: 2 }, "at most 2 not healthy"],
    ["a number of 0", { unhealthyLessThanOrEqualTo: 0 }, "at most 0 not healthy"],
    ["a percentage, with its count", { unhealthyLessThanOrEqualTo: "40%" }, "at most 40%, 2 of 5, not healthy"],
    ["a percentage of 100, which is set", { unhealthyLessThanOrEqualTo: "100%" }, "at most 100%, 5 of 5, not healthy"],
    ["no limit", {}, "no limit (100%)"],
    ["a text", { unhealthyLessThanOrEqualTo: "never-shown" }, "not shown: not a number or a percentage"],
    ["the text of a number", { unhealthyLessThanOrEqualTo: "2" }, "not shown: not a number or a percentage"],
  ])("shows %s", (_, triggerIf, text) => {
    expect(triggerText(triggerOf(triggerIf, 5), 5)).toBe(text);
  });

  it("shows a percentage alone where there is no count of targets", () => {
    expect(triggerText(triggerOf({ unhealthyLessThanOrEqualTo: "40%" }, undefined), undefined)).toBe(
      "at most 40% not healthy",
    );
  });
});

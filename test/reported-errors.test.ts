// The errors of a session, each given to one check alone, with no app (SPEC-0008, "Notes and deviations"): an error
// that a case reported does not fail the cases after it, and one that no case had is still there for the next check.

import { describe, expect, it } from "vitest";
import { ReportedOnce } from "../integration/__tests__/reported-errors";

describe("ReportedOnce", () => {
  it("gives an entry to the first check that asks after it arrived, and to no check after that one", () => {
    const reported = new ReportedOnce();
    const errors = ["refused"];

    expect(reported.take("errors", errors)).toEqual(["refused"]);
    expect(reported.take("errors", errors)).toEqual([]);
  });

  it("gives the entries that arrive after a check to the next one, also one with the words of an entry given before", () => {
    const reported = new ReportedOnce();
    const errors = ["refused"];

    reported.take("errors", errors);
    errors.push("thrown", "refused");

    expect(reported.take("errors", errors)).toEqual(["thrown", "refused"]);
    expect(reported.take("errors", errors)).toEqual([]);
  });

  it("keeps each list apart", () => {
    const reported = new ReportedOnce();

    expect(reported.take("errors", ["one"])).toEqual(["one"]);
    expect(reported.take("gateways", ["two"])).toEqual(["two"]);
  });

  it("never gives the first entries that the session leaves out, and gives the ones after them once", () => {
    const reported = new ReportedOnce();
    const refused = ["first load", "first load", "after the frame rendered"];

    expect(reported.take("refused", refused, 2)).toEqual(["after the frame rendered"]);
    expect(reported.take("refused", refused, 2)).toEqual([]);
  });

  it("does not give again an entry that it gave, when fewer entries are left out than it gave", () => {
    const reported = new ReportedOnce();
    const refused = ["one", "two"];

    expect(reported.take("refused", refused, 0)).toEqual(["one", "two"]);
    refused.push("three");

    expect(reported.take("refused", refused, 1)).toEqual(["three"]);
  });

  it("counts as given the entries that were left out when it was asked, so that leaving out fewer later gives none of them", () => {
    const reported = new ReportedOnce();
    const refused = ["one", "two"];

    expect(reported.take("refused", refused, 2)).toEqual([]);
    expect(reported.take("refused", refused, 0)).toEqual([]);
  });
});

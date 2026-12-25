// The errors of a session, each given to one check alone, with no app (SPEC-0008, "Notes and deviations"): an error
// that a case reported does not fail the cases after it, and one that no case had is still there for the next check.

import { describe, expect, it } from "vitest";
import { errorsOf, ReportedOnce } from "../integration/__tests__/reported-errors";

import type { ErrorLists } from "../integration/__tests__/reported-errors";

// The four lists of a session, of four lengths, so that a list counted by the name of another gives a wrong number of
// its entries: a repeated key of the host among the errors logged, and two 502s, of two requests.
function sessionLists() {
  return {
    logs: ["logged", undefined, "thrown", "logged"] as (string | undefined)[],
    badGateways: [
      { path: "/@fs/monaco.js", text: "502 of the dev file route" },
      { path: "/api-kube/version", text: "502 of the API" },
    ],
    refusedModuleLoads: ["refused in the first load", "refused in the wait", "refused after the frame rendered"],
    workerLoads: ["thrown Event"],
  } satisfies ErrorLists;
}

const NOTHING_LEFT_OUT = { failedPaths: [], refusedModuleLoads: 0 };

describe("errorsOf", () => {
  it("gives every entry of the four lists, but the repeated key that was found to be the host's", () => {
    expect(errorsOf(sessionLists(), NOTHING_LEFT_OUT)).toEqual([
      "logged",
      "thrown",
      "logged",
      "502 of the dev file route",
      "502 of the API",
      "refused in the first load",
      "refused in the wait",
      "refused after the frame rendered",
      "thrown Event",
    ]);
  });

  it("leaves out the 502 of a request that the dev file route failed, that one alone, and then every thrown Event", () => {
    const { badGateways, workerLoads } = sessionLists();
    const lists = { logs: [], badGateways, refusedModuleLoads: [], workerLoads };

    expect(errorsOf(lists, { failedPaths: ["/@fs/monaco.js"], refusedModuleLoads: 0 })).toEqual(["502 of the API"]);
    expect(errorsOf(lists, { failedPaths: ["/@fs/another.js"], refusedModuleLoads: 0 })).toEqual([
      "502 of the dev file route",
      "502 of the API",
    ]);
  });

  it("leaves out as many of the first refused modules as it is told, and no other", () => {
    const { refusedModuleLoads } = sessionLists();
    const lists = { logs: [], badGateways: [], refusedModuleLoads, workerLoads: [] };

    expect(errorsOf(lists, { failedPaths: [], refusedModuleLoads: 2 })).toEqual(["refused after the frame rendered"]);
    expect(errorsOf(lists, { failedPaths: [], refusedModuleLoads: 3 })).toEqual([]);
  });
});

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

  it("gives each error of the four lists to one check, and to the next one those that arrived since, from every list", () => {
    const reported = new ReportedOnce();
    const lists = sessionLists();

    expect(reported.newErrorsOf(lists, NOTHING_LEFT_OUT)).toEqual(errorsOf(sessionLists(), NOTHING_LEFT_OUT));
    expect(reported.newErrorsOf(lists, NOTHING_LEFT_OUT)).toEqual([]);

    lists.logs.push("logged later");
    lists.badGateways.push({ path: "/api-kube/version", text: "502 later" });
    lists.refusedModuleLoads.push("refused later");
    lists.workerLoads.push("thrown Event later");

    expect(reported.newErrorsOf(lists, NOTHING_LEFT_OUT)).toEqual([
      "logged later",
      "502 later",
      "refused later",
      "thrown Event later",
    ]);
  });

  it("gives the refused modules after those that the session leaves out, once, and none of what a failed request of the dev file route explains", () => {
    const reported = new ReportedOnce();
    const lists = { ...sessionLists(), logs: [] };
    const leftOut = { failedPaths: ["/@fs/monaco.js"], refusedModuleLoads: 2 };

    expect(reported.newErrorsOf(lists, leftOut)).toEqual(["502 of the API", "refused after the frame rendered"]);
    lists.refusedModuleLoads.push("refused in another load", "refused after it rendered");
    expect(reported.newErrorsOf(lists, { ...leftOut, refusedModuleLoads: 4 })).toEqual(["refused after it rendered"]);
    expect(reported.newErrorsOf(lists, { ...leftOut, refusedModuleLoads: 4 })).toEqual([]);
  });
});

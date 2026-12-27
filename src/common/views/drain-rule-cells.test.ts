import { describe, expect, it } from "vitest";
import { CAPTURE } from "../../../test/fixture-sets";
import { withMetadata, withSpec } from "../../../test/status-objects";
import { objectsOfStates, sourceOf } from "../../../test/view-sources";
import { drainRuleRowOf, StatusMemo } from "./context";
import { drainRuleCells } from "./drain-rule-cells";
import { machinesOfDrainRule } from "./drain-rule-machines";
import { nameOf } from "./objects";

import type { SourceOptions } from "../../../test/view-sources";
import type { KubeObjectData } from "../status/index";
import type { DrainRuleRowCells } from "./drain-rule-cells";

// The cases of SPEC-0013, "Tests", "Unit", of the cells of the list of the drain rules (P9): each rule of
// `health-check-states`, written by hand, then a rule that a case changes for what no set holds.

const OBJECTS = objectsOfStates(["health-check-states"]);
const RULES = OBJECTS.filter((object) => object.kind === "MachineDrainRule") as unknown as KubeObjectData[];
const FORBIDDEN = { refused: true, message: "forbidden" };
const LAST = Number.POSITIVE_INFINITY;

function ruleOf(name: string): KubeObjectData {
  const rule = RULES.find((each) => nameOf(each) === name);

  if (rule === undefined) throw new Error(`No rule ${name}`);
  return rule;
}

function cellsOf(rule: KubeObjectData, options: SourceOptions = {}): DrainRuleRowCells {
  const index = sourceOf(OBJECTS, options).index();

  return drainRuleCells(drainRuleRowOf(index, rule, CAPTURE, new StatusMemo()), machinesOfDrainRule(index, rule));
}

// A rule of the namespace of the set with this spec.
const ruleWith = (spec: Record<string, unknown>): KubeObjectData => ({
  ...ruleOf("40-drain-rest"),
  spec: { drain: { behavior: "Drain" }, ...spec },
});
const withDrain = (drain: unknown) => ruleWith({ drain });
const deleting = (rule: KubeObjectData) =>
  withMetadata(rule, { deletionTimestamp: new Date(CAPTURE - 60_000).toISOString() });
const oneMachine = [
  { selector: { matchExpressions: [{ key: "health-check", operator: "In", values: ["no-owner"] }] } },
];

describe("the cells of each rule of health-check-states (P9)", () => {
  it.each([
    ["10-logging-first", "Drain", "-10", [], "All of the namespace", "1 selector"],
    ["20-skip-monitoring", "Skip", "N/A", ["its Pods are not waited for"], /^\d+ Machines$/, "1 selector"],
    ["30-wait-jobs", "WaitCompleted", "0", ["fixed by the project"], /^\d+ Machines$/, "1 selector"],
    ["40-drain-rest", "Drain", "0", ["not set: 0"], "All of the namespace", "All"],
  ] as const)(
    "say of %s what it does, in which order, to which Machines and Pods",
    (name, behavior, order, why, machines, pods) => {
      const cells = cellsOf(ruleOf(name));

      expect(cells.behavior).toEqual({ text: behavior, tooltip: [], sort: behavior, deleting: undefined });
      expect([cells.order.text, cells.order.tooltip]).toEqual([order, why]);
      expect(cells.machines.text).toMatch(machines);
      expect(cells.machines.door).toBe(true);
      expect(cells.pods.text).toBe(pods);
      expect(cells.search).toEqual([behavior]);
    },
  );
});

describe("the Behavior (P9)", () => {
  it.each([
    ["not set", {}],
    ["not set", { behavior: "" }],
    ["not one of Drain, Skip, WaitCompleted", { behavior: "Evict" }],
    ["not one of Drain, Skip, WaitCompleted", { behavior: 3 }],
  ])("is N/A, %s, with no order and no word of the search, after every word", (why, drain) => {
    const { behavior, order, search } = cellsOf(withDrain(drain));

    expect(behavior).toMatchObject({ text: "N/A", tooltip: [why] });
    expect(["Drain", "Skip", "WaitCompleted"].every((word) => word < String(behavior.sort))).toBe(true);
    expect(order).toEqual({ text: "N/A", tooltip: [], sort: LAST });
    expect(search).toEqual([]);
  });

  it("has the mark Deleting of the model after it, which the search finds", () => {
    const { behavior, search } = cellsOf(deleting(ruleOf("40-drain-rest")));

    expect(behavior.text).toBe("Drain");
    expect(behavior.deleting?.marks.map((mark) => mark.word)).toEqual(["Deleting"]);
    expect(search).toEqual(["Drain", "Deleting"]);
  });
});

describe("the Order (P9)", () => {
  it.each([
    [undefined, "0", ["not set: 0"], 0],
    [null, "0", ["not set: 0"], 0],
    [-10, "-10", [], -10],
    [0, "0", [], 0],
    [5, "5", [], 5],
    [1.5, "N/A", ["not a whole number"], LAST],
    ["5", "N/A", ["not a whole number"], LAST],
  ])("is, for %s of a rule that drains, %s", (order, text, tooltip, sort) => {
    expect(cellsOf(withDrain({ behavior: "Drain", order })).order).toEqual({ text, tooltip, sort });
  });

  it("is that of the project for a rule that waits, and none for one that skips, whatever is written", () => {
    expect(cellsOf(withDrain({ behavior: "WaitCompleted", order: 7 })).order).toMatchObject({ text: "0", sort: 0 });
    expect(cellsOf(withDrain({ behavior: "Skip", order: 7 })).order).toMatchObject({ text: "N/A", sort: LAST });
  });
});

describe("the Machines (P9)", () => {
  const none = [{ selector: { matchLabels: { tier: "none" } } }];

  it("are counted, one in the singular and none as 0, each a door", () => {
    expect(cellsOf(ruleWith({ machines: oneMachine })).machines).toEqual({
      text: "1 Machine",
      tooltip: [],
      sort: -1,
      door: true,
    });
    expect(cellsOf(ruleWith({ machines: none })).machines).toEqual({
      text: "0 Machines",
      tooltip: [],
      sort: 0,
      door: true,
    });
  });

  it("are counted for an entry that selects every one, and not all of the namespace", () => {
    expect(cellsOf(ruleWith({ machines: [{ selector: {} }] })).machines.text).toMatch(/^\d+ Machines$/);
  });

  it.each<[string, SourceOptions, string[]]>([
    ["load", { pending: ["machines"] }, []],
    ["wait for their Clusters", { pending: ["clusters"] }, []],
    ["were refused", { failures: { machines: [FORBIDDEN] } }, ["the Machines were not read"]],
    ["went without their Clusters", { failures: { clusters: [FORBIDDEN] } }, ["the Clusters were not read"]],
  ])(
    "have no number, last and still a door, while they %s, but a rule of every Machine reads the same",
    (_what, options, tooltip) => {
      expect(cellsOf(ruleWith({ machines: oneMachine }), options).machines).toEqual({
        text: "Machines",
        tooltip,
        sort: LAST,
        door: true,
      });
      expect(cellsOf(ruleWith({}), options).machines.text).toBe("All of the namespace");
    },
  );

  it("are the words of a selector that is not valid, of the Pods too, with no door, which the search finds", () => {
    for (const spec of [
      { machines: [{ selector: { matchLabels: { "a b": "c" } } }] },
      { pods: [{ selector: { matchLabels: { "a b": "c" } } }] },
    ]) {
      const { machines, search } = cellsOf(ruleWith(spec));

      expect(machines).toMatchObject({ text: "Selector not valid", door: false });
      expect(search).toEqual(["Drain", "Selector not valid"]);
    }
  });

  it("sort with a selector not valid first, then all, then the number, the highest first, then no number", () => {
    const sortOf = (spec: Record<string, unknown>, options?: SourceOptions) =>
      cellsOf(ruleWith(spec), options).machines.sort;
    const sorts = [
      sortOf({ machines: [{ selector: 3 }] }),
      sortOf({}),
      sortOf({ machines: [{}] }),
      sortOf({ machines: oneMachine }),
      sortOf({ machines: none }),
      sortOf({ machines: oneMachine }, { pending: ["machines"] }),
    ].map(Number);

    expect([...sorts].sort((one, other) => one - other)).toEqual(sorts);
    expect(new Set(sorts).size).toBe(sorts.length);
  });
});

describe("the Pods (P9)", () => {
  it("are all, first, or how many selectors, one in the singular, the most first", () => {
    const [all, two, one] = [[], [{}, {}], [{}]].map((pods) => cellsOf(withSpec(ruleWith({}), { pods })).pods);

    expect([all.text, two.text, one.text]).toEqual(["All", "2 selectors", "1 selector"]);
    expect(Number(all.sort)).toBeLessThan(Number(two.sort));
    expect(Number(two.sort)).toBeLessThan(Number(one.sort));
  });
});

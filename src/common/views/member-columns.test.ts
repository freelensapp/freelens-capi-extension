import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, STATES } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { treeSourceOf } from "../../../test/tree-sources";
import { controlPlaneRowOf, indexContext, listedControlPlanesOf, StatusMemo } from "./context";
import { controlPlaneMembersOf, MEMBER_CONDITIONS, memberResultsOf } from "./control-plane-members";
import { MEMBER_STEPS, memberLayoutOf, namePartsOf } from "./member-columns";

import type { KubeObjectData, WeightedCondition } from "../status/index";
import type { Mark } from "./cluster-cells";
import type { ControlPlaneMember, MemberConditionType } from "./control-plane-members";
import type { MemberLayout } from "./member-columns";

// What gives way in the table of the Members of a control plane as its box gets narrower, and its floor (SPEC-0011, P10,
// "Tests"), as data: the four steps in their order, the columns that each one narrows, that a column holds the widest of
// what is never cut, with the words as wide as they were measured in Freelens, and that no control plane of the fixtures
// asks for more than the drawer as it opens. That the words fit in a cell is a measure of the sessions, which have a
// layout.

const NOT_MEASURED = Number.POSITIVE_INFINITY;
const THREE = MEMBER_CONDITIONS.slice(0, 3);
const HEALTHY: Mark = { word: "Healthy", tone: "ok" };
const PROVISIONING: Mark = {
  word: "Provisioning",
  tone: "info",
  since: { state: "written", text: "2025-12-31T23:50:00Z" },
};

interface Shown {
  readonly name?: string;
  readonly weights?: Partial<Record<MemberConditionType, WeightedCondition["weight"]>>;
  readonly reason?: string | undefined;
  readonly mark?: string;
  readonly activities?: readonly Mark[];
  readonly health?: Mark | undefined;
  readonly stale?: boolean;
  readonly pending?: boolean;
}

function memberOf(shown: Shown = {}): ControlPlaneMember {
  const { name = "one-abcde", weights = {}, mark, activities = [], stale = false, pending = false } = shown;
  const reason = "reason" in shown ? shown.reason : "Running";

  return {
    namespace: "one",
    name,
    node: `cluster.x-k8s.io/Machine/${name}`,
    revision: `${name}@1`,
    nodeName: undefined,
    version: {
      text: "v1.37.0",
      wanted: "v1.37.0",
      reported: "v1.37.0",
      mark: mark === undefined ? undefined : { word: mark, tone: "warning" },
      tooltip: [],
    },
    pending,
    activity: { marks: activities, sort: 0 },
    health: {
      mark: "health" in shown ? shown.health : HEALTHY,
      none: undefined,
      stale: stale ? [{ cause: "Not reported", detail: undefined, since: undefined }] : [],
      poolsUnknown: 0,
      sort: 0,
      deletingStage: undefined,
    },
    conditions: new Map(
      MEMBER_CONDITIONS.map((type) => [
        type,
        {
          condition: { type, status: "True", reason, weight: weights[type] ?? "Ok" } as WeightedCondition,
          since: undefined,
          lines: [],
        },
      ]),
    ),
  };
}

const widthsOf = ({ widths }: MemberLayout) => [widths.machine, widths.version, widths.state, ...widths.conditions];
const total = (layout: MemberLayout) => widthsOf(layout).reduce((sum, width) => sum + width, 0);

// The layouts that the table takes as its box shrinks from a wide one to nothing, one for each set of steps, with the
// widest box of each.
function layoutsOf(
  members: readonly ControlPlaneMember[],
  columns: readonly MemberConditionType[] = MEMBER_CONDITIONS,
) {
  const layouts: { width: number; layout: MemberLayout }[] = [];

  for (let width = 2000; width >= 0; width -= 1) {
    const layout = memberLayoutOf(width, members, columns);
    const last = layouts.at(-1);

    if (last === undefined || last.layout.steps.length !== layout.steps.length) layouts.push({ width, layout });
  }
  return layouts;
}

const ROLLING = [
  memberOf({ mark: "Not up to date" }),
  memberOf({ activities: [PROVISIONING], health: { word: "Unhealthy", tone: "warning" } }),
];

describe("what gives way in the table of the Members (SPEC-0011, P10)", () => {
  it.each([
    ["five columns of conditions", MEMBER_CONDITIONS],
    ["three", THREE],
  ])(
    "is taken in its order as the box gets narrower, with %s: the reasons, the version, the name, the health",
    (_, columns) => {
      expect(MEMBER_STEPS).toEqual(["reasons", "version", "name", "health"]);
      expect(layoutsOf(ROLLING, columns).map(({ layout }) => layout.steps)).toEqual([
        [],
        ["reasons"],
        ["reasons", "version"],
        ["reasons", "version", "name"],
        ["reasons", "version", "name", "health"],
      ]);
    },
  );

  it("narrows its own columns alone at each step, those of the conditions all at once", () => {
    const [none, reasons, version, name, health] = layoutsOf(ROLLING).map(({ layout }) => layout.widths);

    expect(reasons.conditions.every((width, index) => width < none.conditions[index])).toBe(true);
    expect({ ...reasons, conditions: none.conditions }).toEqual(none);
    expect(version.version).toBeLessThan(reasons.version);
    expect({ ...version, version: reasons.version }).toEqual(reasons);
    expect(name.machine).toBeLessThan(version.machine);
    expect({ ...name, machine: version.machine }).toEqual(version);
    expect(health.state).toBeLessThan(name.state);
    expect({ ...health, state: name.state }).toEqual(name);
  });

  it("is taken only when the table does not fit without it, and leaves it in the box down to the floor", () => {
    const layouts = layoutsOf(ROLLING);

    for (const [index, { width, layout }] of layouts.entries()) {
      // The widest box of a step is one pixel narrower than what the table asked for before it.
      if (index > 0) expect(total(layouts[index - 1].layout)).toBe(width + 1);
      if (width >= layout.floor) expect(total(layout)).toBeLessThanOrEqual(width);
    }
  });

  it("is nothing in a box that was not measured", () => {
    expect(memberLayoutOf(NOT_MEASURED, ROLLING, MEMBER_CONDITIONS)).toMatchObject({ steps: [], scrolls: false });
  });
});

describe("the floor of the table (SPEC-0011, P10)", () => {
  // The box of the table in the drawer as it opens: 725 px less 65 px, its padding and its scrollbar.
  const BOX = 660;

  // The members of the KubeadmControlPlanes of a set that have one at least.
  function membersOf(state: string) {
    const read = treeSourceOf(fixtureSet(state) as unknown as KubeObjectData[], { providers: READ_NO_DEPLOYMENT });
    const index = indexContext({ ...read.objects, clusters: read.clusters });

    return listedControlPlanesOf(index)
      .filter(({ kind }) => kind === "KubeadmControlPlane")
      .map((listed) => {
        const memo = new StatusMemo();
        const row = controlPlaneRowOf(index, listed, CAPTURE, memo);

        return controlPlaneMembersOf(row, memberResultsOf({ index, row, now: CAPTURE, memo }));
      })
      .filter(({ members }) => members.length > 0);
  }

  const ALL = STATES.flatMap((state) => membersOf(state).map((section) => [state, section] as const));

  it("is over that of the members of many control planes of the fixtures", () => {
    expect(ALL.length).toBeGreaterThanOrEqual(25);
  });

  it.each(ALL)("fits the drawer as it opens for the control plane of %s, whose table does not scroll", (_, section) => {
    const { floor, scrolls } = memberLayoutOf(BOX, section.members, section.columns);

    expect(floor).toBeLessThanOrEqual(BOX);
    expect(scrolls).toBe(false);
  });

  it("takes no step in the drawer as it opens for a control plane whose one member is healthy, whose reasons all show", () => {
    const [{ members, columns }] = membersOf("healthy");

    expect(members).toHaveLength(1);
    expect(columns).toHaveLength(5);
    expect(memberLayoutOf(BOX, members, columns).steps).toEqual([]);
  });

  it("is what the columns take with every step taken, under which they keep their widths and the box scrolls", () => {
    const { floor } = memberLayoutOf(NOT_MEASURED, ROLLING, MEMBER_CONDITIONS);
    const at = memberLayoutOf(floor, ROLLING, MEMBER_CONDITIONS);
    const under = memberLayoutOf(floor - 1, ROLLING, MEMBER_CONDITIONS);

    expect(total(at)).toBe(floor);
    expect(at.scrolls).toBe(false);
    expect(under).toEqual({ ...at, scrolls: true });
    expect(memberLayoutOf(1, ROLLING, MEMBER_CONDITIONS)).toEqual(under);
  });

  it("is lower with no column of etcd, by the width of the two", () => {
    const five = memberLayoutOf(0, ROLLING, MEMBER_CONDITIONS);
    const three = memberLayoutOf(0, ROLLING, THREE);

    expect(five.widths.conditions).toHaveLength(5);
    expect(three.widths.conditions).toEqual(five.widths.conditions.slice(0, 3));
    expect(five.floor - three.floor).toBe(five.widths.conditions[3] + five.widths.conditions[4]);
  });

  it("makes room for one activity more, whole, and for its state, in the column State alone", () => {
    const blocked: Mark = { word: "Remediating", tone: "error", state: "Blocked" };
    const [one, two, stated] = [
      [PROVISIONING],
      [PROVISIONING, { ...blocked, state: undefined }],
      [PROVISIONING, blocked],
    ].map((activities) => memberLayoutOf(0, [memberOf(), memberOf({ activities })], MEMBER_CONDITIONS));

    expect(two.widths.state).toBeGreaterThan(one.widths.state);
    expect(stated.widths.state).toBeGreaterThan(two.widths.state);
    expect({ ...stated.widths, state: one.widths.state }).toEqual(one.widths);
    expect(stated.floor - one.floor).toBe(stated.widths.state - one.widths.state);
  });

  it("gives an activity the room of the longest time, so that the columns stand still as time passes", () => {
    const since = (text: string): Mark => ({ ...PROVISIONING, since: { state: "written", text } });
    const [early, late, none] = [
      since("2025-12-31T23:59:59Z"),
      since("2024-01-01T00:00:00Z"),
      { ...PROVISIONING, since: undefined },
    ].map((mark) => memberLayoutOf(0, [memberOf({ activities: [mark] })], MEMBER_CONDITIONS).widths.state);

    expect(early).toBe(late);
    expect(none).toBeLessThan(early);
  });

  it("keeps the health of a member with no activity, whose cell has the room, and lets go of its mark of what is stale", () => {
    const at = (shown: Shown) => memberLayoutOf(0, [memberOf(shown)], MEMBER_CONDITIONS).widths.state;

    expect(at({ stale: true })).toBe(at({}));
    expect(at({ health: { word: "Unhealthy", tone: "error" } })).toBeGreaterThan(at({}));
    // With an activity the health gives way whole.
    expect(at({ activities: [PROVISIONING], health: { word: "Unhealthy", tone: "error" } })).toBe(
      at({ activities: [PROVISIONING] }),
    );
    expect(memberLayoutOf(NOT_MEASURED, [memberOf({ stale: true })], MEMBER_CONDITIONS).widths.state).toBeGreaterThan(
      at({ stale: true }),
    );
  });
});

describe("the width of a column (SPEC-0011, P10)", () => {
  // What a cell takes for a mark whose text was measured in Freelens, in the font of the table: the text, the padding and
  // the border of the mark, and the padding of the cell.
  const roomOf = (measured: number) => measured + 14.8 + 7.2;
  const givenOf = (shown: Shown) => memberLayoutOf(0, [memberOf(shown)], MEMBER_CONDITIONS).widths;
  const weighing = (weight: WeightedCondition["weight"]) => givenOf({ weights: { SchedulerPodHealthy: weight } });

  it.each([
    ["Unknown", 49.6, weighing("Unknown").conditions[2]],
    ["Issue", 28.6, weighing("Issue").conditions[2]],
    ["Ok", 14.3, weighing("Ok").conditions[2]],
    ["Not up to date", 75.8, givenOf({ mark: "Not up to date" }).version],
    ["Healthy", 40.6, givenOf({}).state],
    ["Unhealthy", 53, givenOf({ health: { word: "Unhealthy", tone: "error" } }).state],
  ])("is that of the mark %s as it was measured, never less and hardly more", (_, measured, width) => {
    expect(width).toBeGreaterThanOrEqual(roomOf(measured));
    // Half a pixel more at most, and then rounded up.
    expect(width).toBeLessThan(roomOf(measured) + 1.5);
  });

  it.each([
    ["Paused 4m28s", 79.9],
    ["Provisioning 5m33s", 105.7],
    ["Provisioning 5m1s", 99],
    ["Remediating 2m53s", 106.9],
    ["Remediating Blocked 2m46s", 152.5],
  ])("holds the activity %s as it was measured, whose time may grow to the longest", (text, measured) => {
    const [word, state] = text.split(" ").slice(0, -1) as [string, Mark["state"]];
    const width = givenOf({ activities: [{ ...PROVISIONING, word, state }] }).state;

    expect(width).toBeGreaterThanOrEqual(roomOf(measured));
    // The longest time is wider than each of these by 8 px at most, and the column is then rounded up.
    expect(width).toBeLessThan(roomOf(measured) + 9);
  });

  it("holds the ellipsis and the end of the name of each member, whatever comes before it", () => {
    const machine = (...names: string[]) =>
      memberLayoutOf(
        0,
        names.map((name) => memberOf({ name })),
        MEMBER_CONDITIONS,
      ).widths.machine;

    expect(machine("a-2xtlv")).toBe(machine("freelens-capi-upgrading-52g8b-2xtlv"));
    // 2.11 em of letters, 0.67 of the ellipsis and 0.6 of the padding of the cell, at 12 px.
    expect(machine("a-2xtlv")).toBe(41);
    expect(machine("a-2xtlv", "a-wwwww")).toBe(machine("a-wwwww"));
    expect(machine("a-wwwww")).toBeGreaterThan(machine("a-2xtlv"));
    // A name with nothing before its end takes no ellipsis.
    expect(machine("2xtlv")).toBeLessThan(machine("a-2xtlv"));
  });

  it("holds the widest mark of its cells, whichever member has it, and each column of a condition its own", () => {
    const unknown = memberOf({ weights: { SchedulerPodHealthy: "Unknown" } });
    const both = [memberOf(), unknown].map((member) => memberLayoutOf(0, [memberOf(), member], MEMBER_CONDITIONS));
    const [[api, , scheduler], [apiOfBoth, , schedulerOfBoth]] = both.map(({ widths }) => widths.conditions);

    expect(apiOfBoth).toBe(api);
    expect(schedulerOfBoth).toBeGreaterThan(scheduler);
    expect(memberLayoutOf(0, [unknown, memberOf()], MEMBER_CONDITIONS)).toEqual(both[1]);
  });

  it("holds the mark of the Version once its text gave way", () => {
    const version = (mark?: string) => memberLayoutOf(0, [memberOf({ mark })], MEMBER_CONDITIONS).widths.version;

    expect(version("Updating")).toBeGreaterThan(version());
    expect(version("Not up to date")).toBeGreaterThan(version("Updating"));
  });

  it("asks for no room for a reason that no member has", () => {
    const without = memberLayoutOf(NOT_MEASURED, [memberOf({ reason: undefined })], MEMBER_CONDITIONS);

    expect(without.widths.conditions).toEqual(memberLayoutOf(0, [memberOf()], MEMBER_CONDITIONS).widths.conditions);
  });

  it("holds N/A in the column of a condition that no member reports", () => {
    const member = memberOf({ health: undefined });
    const conditions = new Map([...member.conditions, ["SchedulerPodHealthy", undefined] as const]);
    const { widths } = memberLayoutOf(0, [{ ...member, conditions }], MEMBER_CONDITIONS);

    // The State of a member with no activity and no health holds N/A alone too.
    expect(widths.conditions[MEMBER_CONDITIONS.indexOf("SchedulerPodHealthy")]).toBe(widths.state);
  });

  it("holds the spinner of a member whose inputs load, and nothing of the marks that it does not show yet", () => {
    const pending = memberLayoutOf(0, [memberOf({ pending: true, activities: [PROVISIONING] })], MEMBER_CONDITIONS);

    // The 24 px of the spinner of the host and the padding of the cell.
    expect(pending.widths.state).toBe(32);
    expect(pending.widths.state).toBeLessThan(memberLayoutOf(0, [memberOf()], MEMBER_CONDITIONS).widths.state);
  });
});

describe("the name of a Machine, which gives way from its middle (SPEC-0011, P10)", () => {
  it.each([
    ["what follows its last hyphen", "freelens-capi-upgrading-52g8b-2xtlv", "2xtlv"],
    ["one letter after it", "control-plane-0", "0"],
    ["ten letters after it", "one-abcdefghij", "abcdefghij"],
    ["the last ten of more letters after it", "one-abcdefghijkl", "cdefghijkl"],
    ["the last ten letters of a name with no hyphen", "controlplane2xtlv", "plane2xtlv"],
    ["the whole of a short name with no hyphen", "one", "one"],
  ])("keeps %s", (_, name, end) => {
    const parts = namePartsOf(name);

    expect(parts.end).toBe(end);
    expect(`${parts.start}${parts.end}`).toBe(name);
  });
});

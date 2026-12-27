import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import {
  withCondition,
  withMetadata,
  withoutCondition,
  withoutStatus,
  withSpec,
  withStatus,
} from "../../../test/status-objects";
import { healthCheckRowOf, indexContext, StatusMemo } from "./context";
import { remediationCell, rowCells, targetsBasisText, targetsCell, unhealthyCell } from "./health-check-cells";
import { NO_READS, reduceReads } from "./read-state";
import { HEALTH_CHECK_WORDS, REPLICA_WORDS } from "./words";

import type { KubeObjectData, MachineHealthCheckObject } from "../status/index";
import type { HealthCheckRow } from "./context";
import type { HealthCheckRowCells } from "./health-check-cells";
import type { ReadEvent } from "./read-state";

// The cases of SPEC-0013, "Tests", "Unit", of the cells of the list of the health checks (P2, P5): each cell of the nine
// checks of `health-check-states`, written by hand from the README of the set, then of checks that a case changes for
// what no set holds.

const SET = "health-check-states";
const KINDS = ["Cluster", "Machine", "MachineHealthCheck"];

type Change = (object: KubeObjectData) => KubeObjectData;

interface RowOptions {
  // The kinds whose load has not ended.
  readonly pending?: readonly string[];
  // The kinds refused in every namespace of their load, held back (SPEC-0004, P25).
  readonly held?: readonly string[];
  // The kinds that have no object.
  readonly without?: readonly string[];
  // The namespaces of the filter, which the loads hold: those of the objects by default.
  readonly namespaces?: readonly string[];
  // A change of the check.
  readonly change?: Change;
  // Objects beside those of the set.
  readonly added?: readonly KubeObjectData[];
}

// The row of a check of a set as its page gives it: the Clusters, the Machines and the health checks read in the
// namespaces of the objects, the other kinds not served.
function rowOf(name: string, options: RowOptions = {}, state = SET): HealthCheckRow {
  const objects = [...(fixtureSet(state) as KubeObjectData[]), ...(options.added ?? [])]
    .filter((object) => options.without?.includes(object.kind) !== true)
    .map((object) =>
      object.kind === "MachineHealthCheck" && object.metadata.name === name && options.change !== undefined
        ? options.change(object)
        : object,
    );
  const namespaces = [...(options.namespaces ?? new Set(objects.map((object) => object.metadata.namespace ?? "")))];
  const events: ReadEvent[] = [{ type: "filter-changed", namespaces, selectedAll: false }];

  KINDS.forEach((kind, id) => {
    events.push({ type: "load-started", kind, id, namespaces });
    if (options.pending?.includes(kind)) return;
    if (options.held?.includes(kind)) {
      for (const _ of namespaces) {
        events.push({ type: "load-failed", kind, id, failure: { refused: true, message: "forbidden" } });
      }
    }
    events.push({ type: "load-ended", kind, id, overWholeCluster: false, followed: true, at: CAPTURE });
  });

  const read = (kind: string) => ({ key: kind, items: objects.filter((object) => object.kind === kind) as never[] });
  const notServed = { key: undefined, items: [] };
  const index = indexContext({
    reads: events.reduce(reduceReads, NO_READS),
    clusters: read("Cluster"),
    machines: read("Machine"),
    machineSets: notServed,
    machineDeployments: notServed,
    machinePools: notServed,
    healthChecks: read("MachineHealthCheck"),
    clusterClasses: notServed,
    providers: READ_NO_DEPLOYMENT,
    controlPlanes: new Map(),
  });
  const check = objects.find((object) => object.kind === "MachineHealthCheck" && object.metadata.name === name);

  if (check === undefined) throw new Error(`no MachineHealthCheck ${name} in ${state}`);
  return healthCheckRowOf(index, check as MachineHealthCheckObject, CAPTURE, new StatusMemo());
}

const cellsOf = (name: string, options: RowOptions = {}): HealthCheckRowCells => rowCells(rowOf(name, options));

const NAMES = ofKind(fixtureSet(SET), "MachineHealthCheck").map((check) => check.metadata.name ?? "");

// The name of a Machine of the set, of its MachineSet or alone.
const machineOf = (end: string) => `freelens-capi-${SET}-${end}`;

// A check with this trigger.
const triggeredBy =
  (triggerIf: object): Change =>
  (check) =>
    withSpec(check, { remediation: { triggerIf } });

describe("the cells of each check of health-check-states (P2)", () => {
  interface Expected {
    readonly targets: string;
    // The names, or why it is not known.
    readonly unhealthy: readonly string[] | string;
    readonly remediation: string;
    readonly tone?: string;
    // The first line of the tooltip of Remediation, which has none when it is not given.
    readonly why?: string;
    readonly activity: string;
    readonly condition: string;
  }

  const EXPECTED: Readonly<Record<string, Expected>> = {
    "above-the-limit": {
      targets: "1 of 4 healthy",
      unhealthy: ["workers-l6tkd", "workers-m9xhs"],
      remediation: "Not allowed",
      tone: "error",
      why: "3 of 4 targets are not healthy, above the limit",
      activity: "Idle",
      condition: "Degraded",
    },
    // A target inside a timeout counts as not healthy in this set, by the release that wrote it (F14).
    "at-the-bound": {
      targets: "1 of 3 healthy",
      unhealthy: ["workers-c7fpx"],
      remediation: "Allowed, 0 more",
      tone: "ok",
      activity: "Idle",
      condition: "Degraded",
    },
    "below-the-range": {
      targets: "1 of 1 healthy",
      unhealthy: [],
      remediation: "Not allowed",
      tone: "error",
      why: "0 of 1 targets are not healthy, below the range",
      activity: "Idle",
      condition: "Healthy",
    },
    external: {
      targets: "1 of 3 healthy",
      unhealthy: ["workers-c7fpx"],
      remediation: "Allowed",
      tone: "ok",
      activity: "Idle",
      condition: "Degraded",
    },
    "no-owner": {
      targets: "0 of 1 healthy",
      unhealthy: ["alone"],
      remediation: "Allowed",
      tone: "ok",
      activity: "Idle",
      condition: "Degraded",
    },
    "no-targets": {
      targets: "No targets",
      unhealthy: [],
      remediation: "Allowed",
      tone: "ok",
      activity: "Idle",
      condition: "Healthy",
    },
    "not-shown": {
      targets: "1 of 1 healthy",
      unhealthy: [],
      remediation: "N/A",
      why: "The limit is not valid: remediation never starts",
      activity: "Idle",
      condition: "Unknown",
    },
    "own-pause": {
      targets: "1 of 1 healthy",
      unhealthy: [],
      remediation: "Allowed",
      tone: "ok",
      activity: "Paused",
      condition: "Healthy stale",
    },
    "range-reversed": {
      targets: "0 of 1 healthy",
      unhealthy: "the check fails before it writes a verdict",
      remediation: "N/A",
      why: "The range ends before it begins: remediation never starts",
      activity: "Idle",
      condition: "Unknown",
    },
  };

  it("has a line for each check of the set", () => {
    expect(NAMES.toSorted()).toEqual(Object.keys(EXPECTED).toSorted());
  });

  it.each(Object.entries(EXPECTED))("%s", (name, expected) => {
    const cells = cellsOf(name);
    const { mark, more, tooltip } = cells.remediation;

    expect(cells.targets.text).toBe(expected.targets);
    expect(cells.unhealthy).toMatchObject(
      typeof expected.unhealthy === "string"
        ? { text: "N/A", tooltip: [expected.unhealthy] }
        : { text: String(expected.unhealthy.length), tooltip: expected.unhealthy.map(machineOf) },
    );
    expect([mark?.word ?? "N/A", ...(more === undefined ? [] : [more])].join(", ")).toBe(expected.remediation);
    expect(mark?.tone).toBe(expected.tone);
    expect(tooltip[0]).toBe(expected.why);
    expect(cells.activity.marks.map((each) => each.word).join(", ")).toBe(expected.activity);
    expect([cells.condition.mark?.word, ...(cells.condition.stale.length > 0 ? ["stale"] : [])].join(" ")).toBe(
      expected.condition,
    );
    expect(cells.cluster).toEqual({
      text: `freelens-capi-${SET}`,
      link: true,
      tooltip: undefined,
      sort: [`freelens-capi-${SET}`, name],
    });
    expect(cells.pending).toBe(false);
  });

  it("shows no text that a limit or a condition of a Node holds", () => {
    expect(JSON.stringify(cellsOf("not-shown"))).not.toContain("never-shown");
  });

  it("gives a row to each check of every set that holds the kind, with no error", () => {
    const states = STATES.filter((state) => ofKind(fixtureSet(state), "MachineHealthCheck").length > 0);

    expect(states.length).toBeGreaterThan(1);
    for (const state of states) {
      for (const check of ofKind(fixtureSet(state), "MachineHealthCheck")) {
        const { status } = check as unknown as MachineHealthCheckObject;
        const cells = rowCells(rowOf(check.metadata.name ?? "", {}, state));

        expect(cells.targets.text).toBe(
          status?.expectedMachines === undefined
            ? "N/A"
            : status.expectedMachines === 0
              ? "No targets"
              : `${status.currentHealthy} of ${status.expectedMachines} healthy`,
        );
        expect(cells.condition.mark).toBeDefined();
      }
    }
  });
});

describe("Targets (P2; F5)", () => {
  it("reads N/A, not written yet, with no status or while either count is missing or is no count", () => {
    const missing = { text: "N/A", tooltip: ["not written yet"], sort: Number.POSITIVE_INFINITY };

    for (const change of [
      (check: KubeObjectData) => withoutStatus(check),
      (check: KubeObjectData) => withStatus(check, { currentHealthy: undefined }),
      (check: KubeObjectData) => withStatus(check, { expectedMachines: undefined }),
      (check: KubeObjectData) => withStatus(check, { expectedMachines: "3" }),
    ]) {
      expect(targetsCell(rowOf("at-the-bound", { change }))).toEqual(missing);
    }
  });

  it("says why there are no targets", () => {
    expect(targetsCell(rowOf("no-targets"))).toEqual({
      text: "No targets",
      tooltip: ["no Machine matches its selector, or each is skipped"],
      sort: -0.5,
    });
  });

  it("shows the counts of a check that is deleting, which has no health", () => {
    const change: Change = (check) => withMetadata(check, { deletionTimestamp: "2025-12-31T23:59:30Z" });

    expect(targetsCell(rowOf("at-the-bound", { change })).text).toBe("1 of 3 healthy");
  });

  it("sorts by how many are not healthy, the most first, No targets before a count of 0, a missing count last", () => {
    const sorts = {
      "above-the-limit": -3,
      "at-the-bound": -2,
      "no-owner": -1,
      "no-targets": -0.5,
      "below-the-range": 0,
    };

    for (const [name, sort] of Object.entries(sorts)) expect(targetsCell(rowOf(name)).sort).toBe(sort);
    // More healthy than expected is a count of 0, as for the limit.
    expect(
      targetsCell(rowOf("at-the-bound", { change: (check) => withStatus(check, { currentHealthy: 5 }) })).sort,
    ).toBe(0);
  });
});

describe("Unhealthy (P2, P5)", () => {
  // `at-the-bound` with this many targets, copies of one that is unhealthy.
  function withUnhealthy(count: number): RowOptions {
    const machine = (fixtureSet(SET) as KubeObjectData[]).find(
      (object) => object.kind === "Machine" && object.metadata.name === machineOf("workers-c7fpx"),
    ) as KubeObjectData;
    const names = Array.from({ length: count }, (_, index) => `copy-${String(index + 1).padStart(2, "0")}`);

    return {
      added: names.map((name) => withMetadata(machine, { name })),
      change: (check) => withStatus(check, { targets: names, expectedMachines: count, currentHealthy: 0 }),
    };
  }

  it("names ten of them at most, in their order, and how many more there are", () => {
    const ten = unhealthyCell(rowOf("at-the-bound", withUnhealthy(10)));
    const more = unhealthyCell(rowOf("at-the-bound", withUnhealthy(13)));

    expect(ten).toMatchObject({ text: "10", sort: -10 });
    expect(ten.tooltip).toHaveLength(10);
    expect(ten.tooltip.at(-1)).toBe("copy-10");
    expect(more).toMatchObject({ text: "13", sort: -13 });
    expect(more.tooltip).toEqual([...ten.tooltip, "and 3 more"]);
  });

  it("reads 0 with none, and when the status names no target and counts none", () => {
    const none = { text: "0", tooltip: [], sort: 0 };

    expect(unhealthyCell(rowOf("below-the-range"))).toEqual(none);
    expect(
      unhealthyCell(rowOf("no-targets", { change: (check) => withStatus(check, { targets: undefined }) })),
    ).toEqual(none);
  });

  it("reads N/A, not written yet, last, while the status holds neither the targets nor their number, and never 0 (SPEC-0003)", () => {
    const missing = { text: "N/A", tooltip: ["not written yet"], sort: Number.POSITIVE_INFINITY };
    const neither: Change = (check) => withStatus(check, { targets: undefined, expectedMachines: undefined });

    expect(unhealthyCell(rowOf("at-the-bound", { change: withoutStatus }))).toEqual(missing);
    // As that of a check that was created paused, which has its conditions alone.
    expect(unhealthyCell(rowOf("at-the-bound", { change: neither }))).toEqual(missing);
    // The targets alone are enough to count.
    expect(
      unhealthyCell(rowOf("at-the-bound", { change: (check) => withStatus(check, { expectedMachines: undefined }) })),
    ).toMatchObject({ text: "1" });
  });

  it("reads N/A, last, while the trigger is not valid and a target may be unhealthy, and counts the verdicts that are there (F6)", () => {
    const missing = {
      text: "N/A",
      tooltip: ["the check fails before it writes a verdict"],
      sort: Number.POSITIVE_INFINITY,
    };
    const reversed = (check: KubeObjectData) =>
      withSpec(check, { remediation: { triggerIf: { unhealthyInRange: "[5-2]" } } });
    const status = (name: string, change: Record<string, unknown>) =>
      unhealthyCell(rowOf(name, { change: (check) => withStatus(reversed(check), change) }));

    expect(unhealthyCell(rowOf("range-reversed"))).toEqual(missing);
    expect(status("range-reversed", { currentHealthy: undefined })).toEqual(missing);
    // Every target is healthy, and there is none.
    expect(status("below-the-range", {}).text).toBe("0");
    expect(status("no-targets", {}).text).toBe("0");
    // A pass that ends judged the target that waits.
    expect(
      unhealthyCell(rowOf("range-reversed", { change: (check) => withSpec(check, { remediation: undefined }) })).text,
    ).toBe("0");
    // One of the three has a verdict of an earlier pass.
    expect(status("at-the-bound", {}).text).toBe("1");
  });

  it("reads N/A, last, when the Machines were not read, and waits for them with Activity and Condition", () => {
    const missing = { text: "N/A", tooltip: ["the Machines were not read"], sort: Number.POSITIVE_INFINITY };
    const refused = cellsOf("at-the-bound", { held: ["Machine"] });
    const loading = cellsOf("at-the-bound", { pending: ["Machine"] });

    expect(refused.unhealthy).toEqual(missing);
    expect(refused.condition.mark?.word).toBe("Unknown");
    expect(refused.pending).toBe(false);
    expect(loading.unhealthy).toEqual(missing);
    expect(loading.pending).toBe(true);
    // What rests on the check alone does not change.
    for (const cells of [refused, loading]) {
      expect(cells.targets.text).toBe("1 of 3 healthy");
      expect(cells.remediation.more).toBe("0 more");
    }
  });
});

describe("Remediation (P2, P5; SPEC-0003, P11, P31; F6)", () => {
  const of = (name: string, change?: Change) => remediationCell(rowOf(name, { change }));

  it("says how many more are allowed when the bound is under the targets alone", () => {
    const allowed = (remediationsAllowed: unknown) => (check: KubeObjectData) =>
      withStatus(check, { remediationsAllowed });

    // The set writes 0, which is shown.
    expect(of("at-the-bound")).toMatchObject({ more: "0 more", sort: [1, 0] });
    expect(of("at-the-bound", allowed(1))).toMatchObject({ more: "1 more", sort: [1, 1] });
    expect(of("at-the-bound", allowed(undefined))).toMatchObject({ more: undefined, sort: [2, 0] });
    // A number at the targets, of which there are 3, and the 100% of no trigger can stop nothing.
    expect(of("at-the-bound", triggeredBy({ unhealthyLessThanOrEqualTo: 3 }))).toMatchObject({
      more: undefined,
      sort: [2, 0],
    });
    expect(of("external")).toMatchObject({ mark: { word: "Allowed" }, more: undefined, sort: [2, 0] });
  });

  it("reads the bound of a range, and of a percentage of the targets, rounded down", () => {
    expect(of("at-the-bound", triggeredBy({ unhealthyInRange: "[1-2]" })).more).toBe("0 more");
    expect(of("at-the-bound", triggeredBy({ unhealthyInRange: "[1-3]" })).more).toBeUndefined();
    expect(of("at-the-bound", triggeredBy({ unhealthyLessThanOrEqualTo: "99%" })).more).toBe("0 more");
    expect(of("at-the-bound", triggeredBy({ unhealthyLessThanOrEqualTo: "100%" })).more).toBeUndefined();
  });

  it("gives no number while the targets are not written, and the mark all the same", () => {
    const cell = of("at-the-bound", (check) => withStatus(check, { expectedMachines: undefined }));

    expect(cell).toMatchObject({ mark: { word: "Allowed", tone: "ok" }, more: undefined, sort: [2, 0] });
  });

  it("says why it is not allowed, then the condition with its message", () => {
    expect(of("above-the-limit").tooltip).toEqual([
      "3 of 4 targets are not healthy, above the limit",
      "RemediationAllowed: False, TooManyUnhealthy",
      "Remediation is not allowed, the number of not started or unhealthy machines exceeds maxUnhealthy (total: 4, unhealthy: 2, maxUnhealthy: 40%)",
    ]);
    // Allowed, with no message: there is nothing to say.
    expect(of("at-the-bound").tooltip).toEqual([]);
  });

  it("says of one target in the singular that it is not healthy", () => {
    const { tooltip } = remediationCell(
      rowOf("above-the-limit", { change: (check) => withStatus(check, { currentHealthy: 1, expectedMachines: 2 }) }),
    );

    expect(tooltip[0]).toBe("1 of 2 targets is not healthy, above the limit");
  });

  it("says that it is not allowed, with no side, when the count is on neither, or is not written", () => {
    const newer = of("above-the-limit", triggeredBy({ unhealthyLessThanOrEqualTo: 4 }));
    const uncounted = of("above-the-limit", (check) => withStatus(check, { currentHealthy: undefined }));

    for (const cell of [newer, uncounted]) {
      expect(cell.tooltip[0]).toBe("Remediation is not allowed");
      expect(cell.sort).toEqual([0, 0]);
    }
  });

  it("keeps the mark of an earlier pass beside a trigger that is not valid, whose words come first", () => {
    const limit = of("at-the-bound", triggeredBy({ unhealthyLessThanOrEqualTo: "a few" }));
    const range = of("above-the-limit", triggeredBy({ unhealthyInRange: "[5-2]" }));

    expect(limit).toMatchObject({ mark: { word: "Allowed" }, more: undefined, sort: [2, 0] });
    expect(limit.tooltip).toEqual([HEALTH_CHECK_WORDS.limitNotValid]);
    expect(range).toMatchObject({ mark: { word: "Not allowed" }, sort: [0, 0] });
    expect(range.tooltip.slice(0, 2)).toEqual([HEALTH_CHECK_WORDS.rangeReversed, "Remediation is not allowed"]);
  });

  it("reads N/A, not written yet, with no condition, and what the condition says when it says neither", () => {
    const missing = { mark: undefined, more: undefined, tooltip: [REPLICA_WORDS.notWritten], sort: [4, 0] };

    expect(of("at-the-bound", withoutStatus)).toEqual(missing);
    expect(of("at-the-bound", (check) => withoutCondition(check, "RemediationAllowed"))).toEqual(missing);
    expect(
      of("at-the-bound", (check) =>
        withCondition(check, "RemediationAllowed", { status: "Unknown", reason: "InternalError" }),
      ),
    ).toEqual({ ...missing, tooltip: ["RemediationAllowed: Unknown, InternalError"] });
  });

  it("sorts Not allowed first, then Allowed with a number, the lowest first, Allowed, one below the range, and N/A", () => {
    const rows: [string, readonly [number, number]][] = [
      ["above-the-limit", of("above-the-limit").sort],
      ["0 more", of("at-the-bound").sort],
      ["1 more", of("at-the-bound", (check) => withStatus(check, { remediationsAllowed: 1 })).sort],
      ["external", of("external").sort],
      ["below-the-range", of("below-the-range").sort],
      ["range-reversed", of("range-reversed").sort],
    ];
    const sorted = rows.toReversed().sort(([, one], [, other]) => one[0] - other[0] || one[1] - other[1]);

    expect(sorted.map(([name]) => name)).toEqual(rows.map(([name]) => name));
    expect(new Set(rows.map(([, sort]) => sort.join())).size).toBe(rows.length);
  });
});

describe("the Cluster, the Condition and the search (P2)", () => {
  const CLUSTER = `freelens-capi-${SET}`;

  it("shows the Cluster as text, with why, when it was refused, is gone, is outside the filter or still loads", () => {
    const cells = [
      cellsOf("at-the-bound", { held: ["Cluster"] }),
      cellsOf("at-the-bound", { without: ["Cluster"] }),
      cellsOf("at-the-bound", { namespaces: ["elsewhere"] }),
    ];

    for (const { cluster } of cells) {
      expect(cluster).toMatchObject({ text: CLUSTER, link: false, sort: [CLUSTER, "at-the-bound"] });
      expect(cluster.tooltip).toBeTruthy();
    }
    expect(new Set(cells.map(({ cluster }) => cluster.tooltip)).size).toBe(cells.length);
    expect(cellsOf("at-the-bound", { pending: ["Cluster"] })).toMatchObject({
      cluster: { text: CLUSTER, link: false },
      pending: true,
    });
  });

  it("gives a check that is deleting no health, and says that it is deleting", () => {
    const { condition, activity } = cellsOf("at-the-bound", {
      change: (check) => withMetadata(check, { deletionTimestamp: "2025-12-31T23:59:30Z" }),
    });

    expect(condition).toMatchObject({
      mark: undefined,
      none: "deleting",
      lines: [REPLICA_WORDS.deleting("MachineHealthCheck")],
    });
    expect(activity.marks.map((mark) => mark.word)).toEqual(["Deleting"]);
  });

  it("matches the Cluster, the names of the targets, and the words of the state", () => {
    expect(cellsOf("at-the-bound").search).toEqual([
      CLUSTER,
      ...["bk4zt", "c7fpx", "g5rnd"].map((end) => machineOf(`workers-${end}`)),
      "Degraded",
      "Idle",
    ]);
    expect(cellsOf("own-pause").search).toEqual([CLUSTER, machineOf("workers-p7ldz"), "Healthy", "stale", "Paused"]);
  });

  it("matches No targets and Not allowed, and never Allowed, which is a part of the other", () => {
    expect(cellsOf("no-targets").search).toContain("No targets");
    expect(cellsOf("above-the-limit").search).toContain("Not allowed");
    for (const name of NAMES) {
      expect(cellsOf(name).search).not.toContain("Allowed");
      expect(cellsOf(name).search.includes("Not allowed")).toBe(["above-the-limit", "below-the-range"].includes(name));
      expect(cellsOf(name).search.includes("No targets")).toBe(name === "no-targets");
    }
  });

  it("matches no word of state while an input still loads, and no N/A", () => {
    expect(cellsOf("above-the-limit", { pending: ["Machine"] }).search).toEqual([
      CLUSTER,
      ...["j2vmc", "l6tkd", "m9xhs", "n4bgw"].map((end) => machineOf(`workers-${end}`)),
      "Not allowed",
    ]);
    expect(
      cellsOf("range-reversed", { change: (check) => withSpec(check, { clusterName: undefined }) }).search,
    ).not.toContain("N/A");
  });
});

describe("what the health of a check rests on (P6, 2)", () => {
  it("is how many targets are healthy, N/A in the place of a count that is not written", () => {
    expect(targetsBasisText({ form: "targets", currentHealthy: 2, expectedMachines: 3 })).toBe(
      "2 of 3 targets healthy",
    );
    expect(targetsBasisText({ form: "targets", currentHealthy: undefined, expectedMachines: 3 })).toBe(
      "N/A of 3 targets healthy",
    );
    expect(targetsBasisText({ form: "targets", currentHealthy: 2, expectedMachines: undefined })).toBe(
      "2 of N/A targets healthy",
    );
  });
});

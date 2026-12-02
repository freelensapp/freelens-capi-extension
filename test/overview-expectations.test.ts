// What the session of the overview expects with the namespaces of several states selected (SPEC-0006, "In Freelens"),
// added up from the expectations of each state, with no cluster.

import { describe, expect, it } from "vitest";
import {
  EXPECTED_PANELS,
  EXPECTED_REASONS,
  GROUP_ORDER,
  groupLabel,
  mergedReasons,
  parsedGroup,
  summedPanel,
  whereOfReasons,
} from "../integration/__tests__/overview-expectations";
import { OVERVIEW_GROUPS } from "../src/common/views/overview-counts";
import { COUNT_ORDER } from "../src/common/views/tree-rows";

describe("the expectations of the session of the overview", () => {
  it("write the counts of a kind in the cell Where in the order of the counts of the page, worst first", () => {
    // Every word of the counts on the Machines of one Cluster, given in the reverse of the order of the page.
    const words = [...COUNT_ORDER].reverse();
    const rows = words.map(
      (word, index) =>
        `Machine | ${word === "with no health" || word === "not read" || word === "not found" ? word.charAt(0).toUpperCase() + word.slice(1) : word} | rests on ${index} | ${index + 1} | 1`,
    );
    const expected = [...COUNT_ORDER].map((word) => `${words.indexOf(word) + 1} ${word}`);

    expect(whereOfReasons(rows)).toBe(`Machines: ${expected.join(", ")}`);
  });

  it("write the groups of P4 in the order and with the tokens of the panels", () => {
    expect(GROUP_ORDER.map(([words, token]) => [words, token === "transparent" ? token : `var(--${token})`])).toEqual(
      OVERVIEW_GROUPS.map((group) => [group.words, group.token]),
    );
  });

  it("read a group of a panel with its stale objects, and write its label back", () => {
    expect(parsedGroup("Unhealthy (2 stale) 5")).toEqual({ words: "Unhealthy", stale: 2, count: 5 });
    expect(parsedGroup("Healthy, stale 1")).toEqual({ words: "Healthy, stale", stale: 0, count: 1 });
    expect(groupLabel({ words: "Unhealthy", stale: 2, count: 5 })).toBe("Unhealthy (2 stale)");
    expect(() => parsedGroup("Healthy")).toThrow("Not a group of a panel");
  });

  it("add up the groups of a panel over several states, in the order of P4", () => {
    expect(summedPanel("Machine", ["deleting", "machine-without-node"])).toEqual([
      { words: "Healthy", stale: 0, count: 3 },
      { words: "With no health", stale: 0, count: 1 },
      { words: "Unknown", stale: 0, count: 1 },
    ]);
    expect(summedPanel("MachinePool", ["deleting"])).toEqual([]);
    // The stale objects of a group added up with its count: the control planes of the two Kamaji sets whose worker
    // no longer reports.
    expect(summedPanel("ControlPlane", ["kamaji-sleeping", "kamaji-not-ready"])).toEqual([
      { words: "Unhealthy", stale: 2, count: 2 },
    ]);
    expect(() => summedPanel("Machine", ["no-such-state"])).toThrow("No panels expected");
  });

  it("add up every state into panels whose counts are those of the states one by one", () => {
    const states = Object.keys(EXPECTED_PANELS);

    for (const kind of ["Cluster", "ControlPlane", "MachineDeployment", "MachinePool", "Machine", "ClusterClass"]) {
      const total = (groups: readonly { count: number }[]) => groups.reduce((sum, group) => sum + group.count, 0);

      expect(total(summedPanel(kind, states)), kind).toBe(
        states.reduce((sum, state) => sum + total((EXPECTED_PANELS[state]?.[kind] ?? []).map(parsedGroup)), 0),
      );
    }
  });

  it("merge the groups of Why of the same kind, group and rest over several states", () => {
    expect(mergedReasons(["kamaji-sleeping", "kamaji-not-ready"])).toEqual([
      "Cluster | Unhealthy, in progress | Available False NotAvailable | 2 | 2",
      "KamajiControlPlane | Unhealthy | Available False NotAvailable | 2 | 2",
      "Machine | Unknown | Ready Unknown ReadyUnknown | 2 | 2",
      "MachineDeployment | Unhealthy, in progress | Available False NotAvailable | 2 | 2",
      "MachineSet | Unhealthy, in progress | Machines available of the replicas | 2 | 2",
    ]);
    expect(mergedReasons(["healthy"])).toEqual([]);
    expect(mergedReasons(Object.keys(EXPECTED_REASONS)).length).toBeGreaterThan(0);
  });
});

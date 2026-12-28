import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSetWithClass } from "../../../test/fixture-sets";
import { hostObjects, sourceOf } from "../../../test/view-sources";
import {
  classClustersCountOf,
  clustersNotReadLines,
  countedInEvery,
  countedWhere,
  countOfNoun,
  firstNames,
  healthCounts,
} from "./class-clusters";
import { clusterClassRowOf, StatusMemo } from "./context";
import { countReadOf, NO_READS, reduceReads } from "./read-state";

import type { ClusterClassRow } from "./context";
import type { CountRead, ReadEvent, ReadFailure } from "./read-state";

// The words that count the Clusters of a class, one function for the list and for the details (SPEC-0012, P4): the
// cells of the list, which take them, have their cases over the fixtures in `cluster-class-cells.test.ts`.

const READ: CountRead = {
  state: "read",
  everyNamespace: false,
  namespaces: ["team-a"],
  held: [],
  waiting: [],
  failures: [],
};
const REFUSED = { refused: true, message: "clusters.cluster.x-k8s.io is forbidden" };
const FAILED = { refused: false, message: "the server is away" };
const PERMISSION =
  "Reading them takes get, list and watch on clusters of cluster.x-k8s.io, in those namespaces or over the whole cluster.";
const HELD_WORDS = (which: string) =>
  `The Clusters of the ${which} could not be read, and are held back until a load of them ends well.`;

// The class of `healthy` with the one Cluster of it, read as a case says.
function rowWith(read: Partial<CountRead>, change: Partial<ClusterClassRow> = {}): ClusterClassRow {
  const index = sourceOf(hostObjects(fixtureSetWithClass("healthy"))).index();
  const [clusterClass] = index.objects.clusterClasses.items;
  const row = clusterClassRowOf(index, clusterClass, CAPTURE, new StatusMemo());

  return { ...row, clustersRead: { ...READ, ...read }, ...change };
}

describe("a count and the first names of a list (SPEC-0012, P4)", () => {
  it("say the noun in the plural but at one", () => {
    expect([0, 1, 2].map((count) => countOfNoun(count, "class", "classes"))).toEqual([
      "0 classes",
      "1 class",
      "2 classes",
    ]);
  });

  it.each([
    [[], ""],
    [["a"], "a"],
    [["a", "b"], "a and b"],
    [["a", "b", "c"], "a, b and c"],
    [["a", "b", "c", "d"], "a, b, c and 1 more"],
    [["a", "b", "c", "d", "e"], "a, b, c and 2 more"],
  ])("say %j as %j", (names, text) => {
    expect(firstNames(names)).toBe(text);
  });
});

describe("where the Clusters were counted, and why they were not (SPEC-0012, P4)", () => {
  it.each([
    [{ everyNamespace: true, namespaces: ["a", "b"] }, ["counted in every namespace"]],
    [{ namespaces: ["a"] }, ["counted in the namespace a alone"]],
    [{ namespaces: ["a", "b"] }, ["counted in the namespaces a and b"]],
    [{ namespaces: ["a", "b", "c", "d", "e"] }, ["counted in the namespaces a, b, c and 2 more"]],
    [{ namespaces: [] }, []],
  ])("is, of %j, %j", (read, lines) => {
    expect(countedWhere({ ...READ, ...read })).toEqual(lines);
  });

  it.each([
    [{ namespaces: ["a", "b", "c", "d", "e"] }, "a, b, c, d, e"],
    [{ namespaces: ["a", "b", "c"] }, undefined],
    [{ everyNamespace: true, namespaces: ["a", "b", "c", "d", "e"] }, undefined],
  ])(
    "is every namespace by name, for a tooltip, of %j only where the line names the first three alone: %j",
    (read, names) => {
      expect(countedInEvery({ ...READ, ...read })).toBe(names);
    },
  );

  it("is the namespaces held back, the message of each answer, and the permission of a refusal alone", () => {
    expect(clustersNotReadLines({ ...READ, held: ["a"], failures: [REFUSED] })).toEqual([
      HELD_WORDS("namespace a"),
      REFUSED.message,
      PERMISSION,
    ]);
    expect(clustersNotReadLines({ ...READ, held: ["a", "b"], failures: [FAILED] })).toEqual([
      HELD_WORDS("namespaces a and b"),
      FAILED.message,
    ]);
    expect(clustersNotReadLines(READ)).toEqual([]);
  });
});

describe("the count of the Clusters of a class (SPEC-0012, P4)", () => {
  const none = { clusters: [] };

  it("waits while the Clusters load, in one namespace of the filter too", () => {
    expect(classClustersCountOf(rowWith({ state: "loading" }))).toEqual({ state: "pending" });
    expect(classClustersCountOf(rowWith({ waiting: ["b"] }))).toEqual({ state: "pending" });
  });

  it("stands, or says why it is not read, when a namespace is created while every one is selected, with no wait that never ends", () => {
    const every = (namespaces: string[]): ReadEvent => ({ type: "filter-changed", namespaces, selectedAll: true });
    // The Clusters read once over the whole cluster, which the host does not follow, or refused there; then a namespace
    // more, for which the host starts no load (SPEC-0004, P19, P25).
    const after = (failures: readonly ReadFailure[]) => {
      const events: ReadEvent[] = [
        every(["a", "b"]),
        { type: "load-started", kind: "clusters", id: 1, namespaces: ["a", "b"] },
        ...failures.map((failure): ReadEvent => ({ type: "load-failed", kind: "clusters", id: 1, failure })),
        { type: "load-ended", kind: "clusters", id: 1, overWholeCluster: true, followed: false, at: 1 },
        every(["a", "b", "c"]),
      ];

      return classClustersCountOf(rowWith(countReadOf(events.reduce(reduceReads, NO_READS), "clusters")));
    };

    expect(after([])).toMatchObject({ state: "counted", atLeast: false });
    expect(after([REFUSED])).toEqual({
      state: "not-read",
      why: [HELD_WORDS("namespaces a, b and c"), REFUSED.message, PERMISSION],
    });
  });

  it("is not read, with why, for a kind that is not served, a read that failed, and none in a read in part", () => {
    expect(classClustersCountOf(rowWith({ state: "not-served" }))).toEqual({
      state: "not-read",
      why: ["This cluster serves no Clusters at cluster.x-k8s.io/v1beta2."],
    });
    expect(classClustersCountOf(rowWith({ state: "not-counted", held: ["a"], failures: [REFUSED] }))).toEqual({
      state: "not-read",
      why: [HELD_WORDS("namespace a"), REFUSED.message, PERMISSION],
    });
    expect(classClustersCountOf(rowWith({ state: "in-part", held: ["a"], failures: [FAILED] }, none))).toEqual({
      state: "not-read",
      why: [
        "No Cluster of the namespaces read uses this class",
        "counted in the namespace team-a alone",
        HELD_WORDS("namespace a"),
        FAILED.message,
      ],
    });
  });

  it("is none, with where it was counted, in a read that is whole", () => {
    expect(classClustersCountOf(rowWith({}, none))).toEqual({
      state: "none",
      where: ["counted in the namespace team-a alone"],
    });
  });

  it("is a number with the words of its button, where it was counted and what it leaves out, a least one in a read in part", () => {
    const { clusters } = rowWith({});
    const where = ["counted in the namespace team-a alone"];
    const withoutPools = "Their health leaves out their MachinePools, which this page does not read.";

    expect(classClustersCountOf(rowWith({}))).toEqual({
      state: "counted",
      atLeast: false,
      label: "Open the 1 Cluster of the ClusterClass quick-start",
      where: [...where, withoutPools],
    });
    expect(
      classClustersCountOf(
        rowWith({ state: "in-part", held: ["a"], failures: [FAILED] }, { clusters: [...clusters, ...clusters] }),
      ),
    ).toEqual({
      state: "counted",
      atLeast: true,
      label: "Open the Clusters of the ClusterClass quick-start, at least 2",
      where: [...where, HELD_WORDS("namespace a"), FAILED.message, withoutPools],
    });
  });

  it("says their health, and nothing while an input of it still loads", () => {
    expect(healthCounts(rowWith({}))).toBe("1 Healthy");
    expect(healthCounts(rowWith({}, { pending: true }))).toBeUndefined();
  });
});

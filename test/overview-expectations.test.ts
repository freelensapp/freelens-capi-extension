// What the session of the overview expects with the namespaces of several states selected (SPEC-0006, "In Freelens"),
// added up from the expectations of each state, with no cluster; the order and the starts of the rows of "What is
// changing" that are Blocked, from the objects that a cluster holds, against the rows of the page on the same objects;
// and what it reads of each state after an apply, whose moment the API server writes in the times of creation, held
// against what the model gives the files of the sets.

import { describe, expect, it } from "vitest";
import { CAPTURE_TIME, shiftTimes } from "../e2e/scripts/fixtures.mts";
import { statesOf } from "../e2e/scripts/sets.mts";
import {
  AFTER_APPLY,
  blockedChanges,
  EXPECTED_LOOKS,
  EXPECTED_PANELS,
  EXPECTED_REASONS,
  GROUP_ORDER,
  groupLabel,
  mergedReasons,
  panelsAfterApply,
  parsedGroup,
  reasonsAfterApply,
  summedPanel,
  whereOfReasons,
} from "../integration/__tests__/overview-expectations";
import { pausedByAnnotation } from "../src/common/views/cluster-tree";
import { changeRowsOf } from "../src/common/views/overview-changes";
import {
  classReferencesOf,
  clusterIdOf,
  clustersThatNeedALook,
  controlPlaneReferencesOf,
  OVERVIEW_GROUPS,
  PANEL_KINDS,
  panelOf,
} from "../src/common/views/overview-counts";
import { reasonsOf } from "../src/common/views/overview-reasons";
import { COUNT_ORDER } from "../src/common/views/tree-rows";
import { CAPTURE, fixtureSet, STATES } from "./fixture-sets";
import { ObjectSet } from "./status-views";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { ChangingCluster } from "../integration/__tests__/overview-expectations";
import type { KubeObjectData } from "../src/common/status/index";
import type { OverviewObject } from "../src/common/views/overview-counts";

const MINUTE = 60 * 1000;

// The times of the session after the apply, before the deletions of the sets pass their 15 minutes.
const WINDOW = [1, 14].map((minutes) => CAPTURE + minutes * MINUTE);

// The kinds that the overview reads (SPEC-0006, P5).
const KINDS = [
  "Cluster",
  "KubeadmControlPlane",
  "KamajiControlPlane",
  "MachineDeployment",
  "MachinePool",
  "MachineSet",
  "Machine",
  "MachineHealthCheck",
  "DevCluster",
  "ClusterClass",
];

// The objects of the overview of a state as the session reads them on the cluster of the definitions: created, and
// deleted for those that are, at the apply, the capture here (SPEC-0002, "Notes and deviations"), each of the one
// Cluster of its set, a ClusterClass only when that Cluster names it.
function appliedObjects(state: string, now: number): { cluster: KubeObjectData; objects: OverviewObject[] } {
  const at = new Date(CAPTURE).toISOString().replace(".000Z", "Z");
  const objects = fixtureSet(state).map(
    (object): KubeObject => ({
      ...object,
      metadata: {
        ...object.metadata,
        creationTimestamp: at,
        ...(object.metadata.deletionTimestamp === undefined ? {} : { deletionTimestamp: at }),
      },
    }),
  );
  const set = new ObjectSet(state, objects);
  const [cluster] = set.ofKind("Cluster") as unknown as KubeObjectData[];
  const classes = classReferencesOf([cluster]);

  return {
    cluster,
    objects: objects
      .filter((object) => KINDS.includes(object.kind))
      .filter(
        (object) =>
          object.kind !== "ClusterClass" || classes.includes(clusterIdOf(object as unknown as KubeObjectData)),
      )
      .map((object) => ({
        kind: object.kind,
        name: object.metadata.name,
        namespace: object.metadata.namespace ?? "",
        cluster: clusterIdOf(cluster),
        read: {
          state: "read",
          status: set.statusOf(object, now),
          pausedByAnnotation: pausedByAnnotation(object as unknown as KubeObjectData),
        },
      })),
  };
}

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

describe("the rows that are Blocked on the cluster of a session", () => {
  const SINGLE = "freelens-capi-control-plane-single/freelens-capi-control-plane-single";
  const HOOK = "freelens-capi-topology-hook-blocked/freelens-capi-topology-hook-blocked";
  const DEFERRED = "freelens-capi-topology-deferred/freelens-capi-topology-deferred";
  const BLOCKED_STATES = ["topology-deferred", "topology-hook-blocked", "control-plane-single"];

  // A Cluster as the cluster holds it, with the time of its creation and that of the condition that its row names,
  // both of the evening of the run that showed the order, beside a condition that no row reads.
  const created = (creation: string, type: string, transition: string): ChangingCluster => ({
    metadata: { creationTimestamp: `2026-12-25T${creation}Z` },
    status: {
      conditions: [
        { type: "Available", lastTransitionTime: "2026-12-25T23:59:59Z" },
        { type, lastTransitionTime: `2026-12-25T${transition}Z` },
      ],
    },
  });
  // What a run in CI held of the three Clusters: created in the order of the apply, their conditions older, in the
  // reverse order.
  const RUN: Readonly<Record<string, ChangingCluster>> = {
    [SINGLE]: created("23:02:05", "Remediating", "23:01:35"),
    [HOOK]: created("23:02:19", "TopologyReconciled", "22:58:49"),
    [DEFERRED]: created("23:02:21", "TopologyReconciled", "22:54:21"),
  };

  it("start at the creation of their Cluster when their condition is older, and come by that start, never by the time of the condition alone", () => {
    expect(blockedChanges(BLOCKED_STATES, (id) => RUN[id])).toEqual([
      { cluster: SINGLE, activity: "Remediating Blocked", since: "2026-12-25T23:02:05.000Z" },
      { cluster: HOOK, activity: "Upgrading Blocked", since: "2026-12-25T23:02:19.000Z" },
      { cluster: DEFERRED, activity: "Upgrading Blocked", since: "2026-12-25T23:02:21.000Z" },
    ]);
  });

  it("start at the time of their condition when it came after the creation", () => {
    const later: typeof RUN = { ...RUN, [SINGLE]: created("23:02:05", "Remediating", "23:02:20") };

    expect(blockedChanges(BLOCKED_STATES, (id) => later[id]).map(({ cluster, since }) => [cluster, since])).toEqual([
      [HOOK, "2026-12-25T23:02:19.000Z"],
      [SINGLE, "2026-12-25T23:02:20.000Z"],
      [DEFERRED, "2026-12-25T23:02:21.000Z"],
    ]);
  });

  it("come by the namespace of their Cluster when they start in the same second", () => {
    const together = Object.fromEntries(
      Object.entries(RUN).map(([id, held]) => [
        id,
        { ...held, metadata: { creationTimestamp: "2026-12-25T23:02:30Z" } },
      ]),
    );

    expect(
      blockedChanges(["topology-hook-blocked", "topology-deferred", "control-plane-single"], (id) => together[id]).map(
        ({ cluster }) => cluster,
      ),
    ).toEqual([SINGLE, DEFERRED, HOOK]);
  });

  it("fail on a Cluster that holds no time for the condition of its row, or no creation", () => {
    const none = (id: string, held: ChangingCluster) => () =>
      blockedChanges(BLOCKED_STATES, (each) => (each === id ? held : RUN[each]));

    expect(none(HOOK, created("23:02:19", "Ready", "22:58:49"))).toThrow(
      `No start on the cluster for ${HOOK} | Upgrading Blocked | N/A From its condition TopologyReconciled`,
    );
    expect(none(SINGLE, { ...RUN[SINGLE], metadata: {} })).toThrow(`No start on the cluster for ${SINGLE}`);
    expect(() => blockedChanges(["no-such-state"], (id) => RUN[id])).toThrow("No changes expected");
  });

  // The Clusters of every set as the apply leaves them, one set after the other with so many seconds between two: every
  // time of a set moved to the moment of its apply, which is the creation of each of its objects.
  function appliedApart(seconds: number): { clusters: KubeObject[]; sets: ObjectSet[]; now: number } {
    const moments = statesOf(["all"]).map(({ name }, place) => ({ name, at: 3600 + place * seconds }));
    const sets = moments.map(({ name, at }) => {
      const creationTimestamp = shiftTimes(CAPTURE_TIME, at);

      return new ObjectSet(
        name,
        shiftTimes(fixtureSet(name), at).map((object) => ({
          ...object,
          metadata: { ...object.metadata, creationTimestamp },
        })),
      );
    });

    return {
      clusters: sets.flatMap((set) => set.ofKind("Cluster")),
      sets,
      now: Date.parse(CAPTURE_TIME) + (moments.at(-1)?.at ?? 0) * 1000,
    };
  }

  for (const [seconds, words] of [
    [2, "one after the other"],
    [0, "in the same second"],
  ] as const) {
    it(`are the first rows of the page, in its order and with its starts, with every set applied ${words} (SPEC-0003, P34; SPEC-0006, P9)`, () => {
      const { clusters, sets, now } = appliedApart(seconds);
      const rows = changeRowsOf(
        sets.flatMap((set) =>
          set.ofKind("Cluster").map((cluster) => ({
            cluster: cluster as unknown as KubeObjectData,
            status: set.statusOf(cluster, now),
          })),
        ),
      );
      const blocked = blockedChanges(
        sets.map((set) => set.label),
        (id) =>
          clusters.find(
            ({ metadata }) => `${metadata.namespace}/${metadata.name}` === id,
          ) as unknown as ChangingCluster,
      );

      expect(blocked).toHaveLength(3);
      expect(
        rows.slice(0, blocked.length + 1).map(({ cluster, activity, state, since }) => ({
          cluster: `${cluster.namespace}/${cluster.name}`,
          activity: state === "Blocked" ? `${activity} ${state}` : "another",
          since: since?.state === "written" ? new Date(since.text).toISOString() : "none",
        })),
      ).toEqual([...blocked, expect.objectContaining({ activity: "another" })]);
      expect(blocked.map(({ cluster }) => cluster)).toEqual(
        seconds === 0 ? [SINGLE, DEFERRED, HOOK] : [SINGLE, HOOK, DEFERRED],
      );
    });
  }
});

describe("what the session of the overview reads of a state after an apply", () => {
  it.each(STATES)(
    "is on %s the groups of Why, the six panels and the Clusters that need a look of the model",
    (state) => {
      for (const now of WINDOW) {
        const where = `${state}, ${(now - CAPTURE) / MINUTE} minutes after the apply`;
        const { cluster, objects } = appliedObjects(state, now);
        const [controlPlane] = controlPlaneReferencesOf([cluster]);

        expect(
          reasonsOf(objects).groups.map(
            (group) =>
              `${group.kind} | ${group.group.words} | ${group.restsOn} | ${group.objects} | ${group.clusters.length}`,
          ),
          where,
        ).toEqual(reasonsAfterApply(state));
        expect(clustersThatNeedALook(objects), where).toEqual({ pending: false, clusters: EXPECTED_LOOKS[state] });
        for (const kind of PANEL_KINDS) {
          const panel = panelOf(
            kind,
            objects.filter((object) =>
              kind === "ControlPlane"
                ? object.kind === controlPlane?.kind && object.name === controlPlane.name
                : object.kind === kind,
            ),
          );

          expect(
            panel.state === "counted" ? panel.groups.map((group) => `${group.label} ${group.count}`) : panel.state,
            `${where}: ${kind}`,
          ).toEqual(panelsAfterApply(state)?.[kind]);
        }
      }
    },
  );

  it("is written apart only for a state that gives something else at the capture, and is what the session adds up", () => {
    expect(Object.keys(AFTER_APPLY)).toEqual(["health-check-states"]);
    for (const [state, { reasons, panels }] of Object.entries(AFTER_APPLY)) {
      expect(reasons, state).not.toEqual(EXPECTED_REASONS[state]);
      expect(panels, state).not.toEqual(EXPECTED_PANELS[state]);
      expect(mergedReasons([state]), state).toEqual([...reasons].sort((one, other) => one.localeCompare(other)));
      expect(summedPanel("Machine", [state]), state).toEqual(panels.Machine.map(parsedGroup));
    }
  });
});

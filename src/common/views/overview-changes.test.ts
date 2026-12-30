// The cases of SPEC-0006, "Tests", "Unit", `overview-changes.test.ts` (P9): the rows of "What is changing" of the
// Cluster of every state of the fixtures of SPEC-0002 and of the sets of SPEC-0028, at the capture and past the
// thresholds, against the rows that `overview-expectations.ts` writes by hand; the cell Through where the model reads an
// activity on the Cluster with no condition; the tooltip of an activity with no threshold; the order of P9 across
// Clusters; a row that moves as its activity passes its threshold, at that instant and not before; and eight rows, then
// the count. Each Cluster is evaluated by the model with the context that a view builds from its set
// (`test/status-views.ts`), every provider available.

import { describe, expect, it } from "vitest";
import { CAPTURE_TIME } from "../../../e2e/scripts/fixtures.mts";
import { EXPECTED_CHANGES } from "../../../integration/__tests__/overview-expectations";
import { fixtureSet, STATES } from "../../../test/fixture-sets";
import { ObjectSet, offsetFrom } from "../../../test/status-views";
import { contextKeyOf, StatusMemo } from "./context";
import { CHANGE_ROWS_SHOWN, changeRows, changeRowsOf, changesNextAt } from "./overview-changes";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { KubeObjectData } from "../status/index";
import type { ChangeRow, EvaluatedCluster } from "./overview-changes";

const SECOND = 1000;
const CAPTURE = Date.parse(CAPTURE_TIME);
// Past every threshold of the sets: 30 minutes and one second after the capture.
const PAST = CAPTURE + 1801 * SECOND;

function setOf(state: string, change?: (cluster: KubeObject) => KubeObject): ObjectSet {
  const set = new ObjectSet(state, fixtureSet(state));
  const [cluster] = set.ofKind("Cluster");

  return change === undefined || cluster === undefined ? set : set.with(cluster, change(structuredClone(cluster)));
}

function clustersOf(set: ObjectSet, now: number): EvaluatedCluster[] {
  return set.ofKind("Cluster").map((cluster) => ({
    cluster: cluster as unknown as KubeObjectData,
    status: set.statusOf(cluster, now),
  }));
}

const MINUTE = 60 * 1000;

// A row as the expectations write it.
function rowText(row: ChangeRow): string {
  const since =
    row.since === undefined
      ? "no start"
      : row.since.state === "written"
        ? `since ${offsetFrom(CAPTURE, Date.parse(row.since.text))}`
        : "since N/A";
  const through =
    row.through.state === "part" ? `${row.through.part.kind} ${row.through.part.name}` : `N/A ${row.through.from}`;

  return `${row.cluster.namespace}/${row.cluster.name} | ${row.activity} ${row.state} | ${since} | ${row.tone} | ${through}`;
}

function conditionsWithout(object: KubeObject, type: string): KubeObject {
  const status = object.status as { conditions?: { type: string }[] } | undefined;

  if (status?.conditions !== undefined) status.conditions = status.conditions.filter((each) => each.type !== type);
  return object;
}

function withCondition(object: KubeObject, type: string, change: Record<string, unknown>): KubeObject {
  const status = object.status as { conditions?: Record<string, unknown>[] } | undefined;

  for (const condition of status?.conditions ?? []) if (condition.type === type) Object.assign(condition, change);
  return object;
}

describe("the rows of each state", () => {
  it("has an expectation for every state of the fixtures, and none for another", () => {
    expect(Object.keys(EXPECTED_CHANGES).sort()).toEqual([...STATES].sort());
  });

  for (const state of STATES) {
    it(`${state}: at the capture and past the thresholds, one row for each activity of its Cluster but Idle and Unknown, with its state, its start, its tone at that time and the cell Through`, () => {
      const set = setOf(state);
      const expected = EXPECTED_CHANGES[state];

      expect(changeRowsOf(clustersOf(set, CAPTURE)).map(rowText)).toEqual(expected.capture);
      expect(changeRowsOf(clustersOf(set, PAST)).map(rowText)).toEqual(expected.past);
    });
  }

  it("gives no row for healthy, which is Idle, nor for kamaji-healthy, whose activity is Unknown (SPEC-0028, P9)", () => {
    for (const state of ["healthy", "kamaji-healthy"]) {
      const clusters = clustersOf(setOf(state), CAPTURE);
      const [{ status }] = clusters;

      expect(status.activities).toMatchObject(
        state === "healthy" ? { activities: [], idle: true } : { activities: [], unknown: true },
      );
      expect(changeRowsOf(clusters)).toEqual([]);
    }
  });
});

describe("the cell Through of an activity that the model reads on the Cluster with no condition", () => {
  it("says the deletion timestamp for a Deleting with no condition Deleting", () => {
    const [row] = changeRowsOf(
      clustersOf(
        setOf("deleting", (cluster) => conditionsWithout(cluster, "Deleting")),
        CAPTURE,
      ),
    );

    expect(row).toMatchObject({
      activity: "Deleting",
      through: { state: "cluster", from: "From its deletion timestamp" },
    });
  });

  it("says the field or the annotation that pauses the Cluster for a pause read with no condition Paused", () => {
    const byField = changeRowsOf(
      clustersOf(
        setOf("paused", (cluster) => conditionsWithout(cluster, "Paused")),
        CAPTURE,
      ),
    );
    const byAnnotation = changeRowsOf(
      clustersOf(
        setOf("paused", (cluster) => {
          const changed = conditionsWithout(cluster, "Paused") as KubeObject & { spec: Record<string, unknown> };

          changed.spec.paused = false;
          changed.metadata.annotations = { ...changed.metadata.annotations, "cluster.x-k8s.io/paused": "" };
          return changed;
        }),
        CAPTURE,
      ),
    );

    expect(byField.map((row) => [row.activity, row.since, row.through])).toEqual([
      ["Paused", undefined, { state: "cluster", from: "From spec.paused" }],
    ]);
    const byBoth = changeRowsOf(
      clustersOf(
        setOf("paused", (cluster) => {
          const changed = conditionsWithout(cluster, "Paused");

          changed.metadata.annotations = { ...changed.metadata.annotations, "cluster.x-k8s.io/paused": "" };
          return changed;
        }),
        CAPTURE,
      ),
    );

    expect(byAnnotation.map((row) => [row.activity, row.through])).toEqual([
      ["Paused", { state: "cluster", from: "From the annotation cluster.x-k8s.io/paused" }],
    ]);
    expect(byBoth.map((row) => row.through)).toEqual([
      { state: "cluster", from: "From spec.paused and the annotation cluster.x-k8s.io/paused" },
    ]);
  });

  it("never has its own Provisioning with no ControlPlaneInitialized: the model reads it Unknown, and the row goes through the part that provisions", () => {
    const clusters = clustersOf(
      setOf("provisioning", (cluster) => conditionsWithout(cluster, "ControlPlaneInitialized")),
      CAPTURE,
    );

    expect(clusters[0].status.activities).toMatchObject({ unknown: true });
    expect(changeRowsOf(clusters).map((row) => [row.activity, row.through])).toEqual([
      [
        "Provisioning",
        {
          state: "part",
          part: {
            apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
            kind: "KubeadmControlPlane",
            name: "freelens-capi-provisioning-5cqww",
            namespace: "freelens-capi-provisioning",
          },
        },
      ],
    ]);
  });
});

describe("the tooltip of an activity", () => {
  it("gives the length of a threshold, which the page words as a duration of the host", () => {
    const [deleting] = changeRowsOf(clustersOf(setOf("deleting"), CAPTURE));

    expect(deleting.threshold).toEqual({ state: "threshold", seconds: 900 });
  });

  // SPEC-0003, P2: no activity of a Cluster outlasts its threshold in the first 30 minutes of the Cluster.
  it("gives the instant of the warning and no length while the first 30 minutes of its Cluster end after it", () => {
    const thresholdsAt = (created: number) => {
      const set = setOf("rolling-out", (cluster) => {
        cluster.metadata.creationTimestamp = new Date(created).toISOString();
        return cluster;
      });

      return changeRowsOf(clustersOf(set, CAPTURE)).map((row) => row.threshold);
    };
    const created = CAPTURE - 5 * MINUTE;
    const [young, old] = [thresholdsAt(created), thresholdsAt(CAPTURE - 60 * MINUTE)];

    expect(young.length).toBeGreaterThan(0);
    for (const threshold of young) expect(threshold).toEqual({ state: "moved", to: created + 30 * MINUTE });
    expect(old).toContainEqual({ state: "threshold", seconds: 600 });
    expect(old.map(({ state }) => state)).toEqual(young.map(() => "threshold"));
  });

  it("gives, for an activity with no threshold, Blocked, Unknown or Paused, its state and that it has none", () => {
    const [paused] = changeRowsOf(clustersOf(setOf("paused"), CAPTURE));
    const blocked = changeRowsOf(
      clustersOf(
        setOf("scaling-down", (cluster) => {
          (cluster.spec as Record<string, unknown>).paused = true;
          return cluster;
        }),
        CAPTURE,
      ),
    ).find((row) => row.activity === "Scaling down");
    const [unknown] = changeRowsOf(
      clustersOf(
        setOf("deleting", (cluster) => withCondition(cluster, "Deleting", { reason: "InternalError" })),
        CAPTURE,
      ),
    );

    expect([paused.activity, paused.state, paused.threshold]).toEqual([
      "Paused",
      "Progressing",
      { state: "none", words: "Paused: it has no threshold" },
    ]);
    expect([blocked?.state, blocked?.tone, blocked?.threshold]).toEqual([
      "Blocked",
      "warning",
      { state: "none", words: "Blocked: it has no threshold" },
    ]);
    expect([unknown.activity, unknown.state, unknown.tone, unknown.threshold]).toEqual([
      "Deleting",
      "Unknown",
      "vague",
      { state: "none", words: "Unknown: it has no threshold" },
    ]);
  });
});

describe("the order of P9", () => {
  it("is a warning first, Blocked before what is past its threshold, then progress, then Unknown, then Deleting within its threshold before Paused; the oldest start first within one, and no start last", () => {
    // 887.5 seconds after the capture: the Deleting of `deleting` has passed its 15 minutes, which that of
    // `kamaji-deleting` passes half a second later.
    const now = CAPTURE + 887.5 * SECOND;
    const clusters = [
      ...clustersOf(setOf("paused"), now),
      ...clustersOf(
        setOf("paused", (cluster) => conditionsWithout(cluster, "Paused")),
        now,
      ),
      ...clustersOf(setOf("kamaji-deleting"), now),
      ...clustersOf(
        setOf("deleting", (cluster) => withCondition(cluster, "Deleting", { reason: "InternalError" })),
        now,
      ),
      ...clustersOf(setOf("scaling-down"), now),
      ...clustersOf(setOf("deleting"), now),
      ...clustersOf(
        setOf("scaling-down", (cluster) => {
          (cluster.spec as Record<string, unknown>).paused = true;
          return cluster;
        }),
        now,
      ),
    ];

    expect(changeRowsOf(clusters).map((row) => `${row.cluster.name} ${row.activity} ${row.state} ${row.tone}`)).toEqual(
      [
        "freelens-capi-scaling-down Scaling down Blocked warning",
        "freelens-capi-deleting Deleting Progressing warning",
        "freelens-capi-scaling-down Scaling down Progressing progress",
        "freelens-capi-deleting Deleting Unknown vague",
        "freelens-capi-kamaji-deleting Deleting Progressing terminated",
        "freelens-capi-paused Paused Progressing terminated",
        "freelens-capi-paused Paused Progressing terminated",
        "freelens-capi-scaling-down Paused Progressing terminated",
      ],
    );
    expect(
      changeRowsOf(clusters)
        .slice(-3)
        .map((row) => row.since?.state ?? "no start"),
    ).toEqual(["written", "no start", "no start"]);
  });
});

describe("the start of a row", () => {
  it("is no start written for a time that the project left at zero, never N/A, which a time that is not valid gives", () => {
    const zero = changeRowsOf(
      clustersOf(
        setOf("paused", (cluster) => withCondition(cluster, "Paused", { lastTransitionTime: "" })),
        CAPTURE,
      ),
    );
    const invalid = changeRowsOf(
      clustersOf(
        setOf("paused", (cluster) => withCondition(cluster, "Paused", { lastTransitionTime: "yesterday" })),
        CAPTURE,
      ),
    );

    expect(zero.map((row) => [row.activity, row.since])).toEqual([["Paused", undefined]]);
    expect(zero.map(rowText)[0]).toContain("| no start |");
    expect(invalid.map((row) => [row.activity, row.since])).toEqual([["Paused", { state: "unavailable" }]]);
  });
});

describe("a row that passes its threshold", () => {
  it("moves at the instant that the results name, and not before, the model evaluated again then", () => {
    const sets = [setOf("scaling-down"), setOf("deleting")];
    const memo = new StatusMemo();
    // The results as the overview keeps them, evaluated again only once the time that one names has come.
    const evaluate = (now: number): EvaluatedCluster[] =>
      sets.flatMap((set) =>
        set.ofKind("Cluster").map((cluster) => {
          const data = cluster as unknown as KubeObjectData;
          const context = set.contextOf(cluster, now);

          return { cluster: data, status: memo.status(data, context, contextKeyOf(data, context, "controllers")) };
        }),
      );
    const order = (clusters: readonly EvaluatedCluster[]) =>
      changeRowsOf(clusters).map((row) => `${row.activity} ${row.tone}`);
    const first = evaluate(CAPTURE);
    const passes = changesNextAt(first);

    expect(passes).toBe(CAPTURE + 887 * SECOND);
    expect(order(first)).toEqual(["Scaling down progress", "Deleting terminated"]);
    expect(order(evaluate((passes ?? 0) - 1))).toEqual(["Scaling down progress", "Deleting terminated"]);
    expect(order(evaluate(passes ?? 0))).toEqual(["Deleting warning", "Scaling down progress"]);
  });

  it("gives each row the group of P4 of its Cluster at that time, which moves at the instant that the results name and not before", () => {
    // The groups that SPEC-0003 gives the Clusters ("The fixtures of SPEC-0002 give these results"): that of
    // `deleting` has no health while it deletes, its Deleting in the tone terminated within its 15 minutes and of a
    // warning past them; that of `scaling-down` is Degraded from `WorkerMachinesReady`, in the tone of progress at the
    // capture and of a warning past 15 minutes from the transition of `ScalingDown`.
    const groups = (state: string, now: number) => [
      ...new Set(changeRowsOf(clustersOf(setOf(state), now)).map((row) => row.group)),
    ];

    expect(groups("deleting", CAPTURE)).toEqual(["With no health"]);
    expect(groups("deleting", PAST)).toEqual(["With no health, past its threshold"]);
    expect(groups("scaling-down", CAPTURE)).toEqual(["Degraded, in progress"]);
    expect(groups("scaling-down", PAST)).toEqual(["Degraded, past its threshold"]);

    // The results as the overview keeps them, evaluated again only once the time that one names has come.
    const set = setOf("deleting");
    const memo = new StatusMemo();
    const groupAt = (now: number) =>
      changeRowsOf(
        set.ofKind("Cluster").map((cluster) => {
          const data = cluster as unknown as KubeObjectData;
          const context = set.contextOf(cluster, now);

          return { cluster: data, status: memo.status(data, context, contextKeyOf(data, context, "controllers")) };
        }),
      ).map((row) => row.group);
    const first = groupAt(CAPTURE);
    const passes = changesNextAt(clustersOf(set, CAPTURE)) ?? 0;

    expect(first).toEqual(["With no health"]);
    expect(groupAt(passes - 1)).toEqual(["With no health"]);
    expect(groupAt(passes)).toEqual(["With no health, past its threshold"]);
  });

  it("names no instant where no result depends on time", () => {
    expect(changesNextAt(clustersOf(setOf("healthy"), CAPTURE))).toBeUndefined();
  });
});

describe("eight rows, then the count", () => {
  it("shows the first eight rows of every state at the capture, in the order of P9, and counts the others", () => {
    const clusters = STATES.flatMap((state) => clustersOf(setOf(state), CAPTURE));
    const { rows, more } = changeRows(clusters);

    expect(CHANGE_ROWS_SHOWN).toBe(8);
    // The activities that are Blocked first, in the tone of a warning, the oldest of them first: the two Upgrading of
    // SPEC-0012, P15 and the Remediating of `control-plane-single` (SPEC-0011, P16); then every row in the tone of
    // progress at the capture, so by its start, the oldest first: the Scaling up and the
    // Provisioning of `machine-states`, whose control plane has scaled up since its first status and whose Machines
    // are the oldest of the sets, the Provisioning of `control-plane-single`, and the Rolling out and the Provisioning of
    // `control-plane-remediating`; its Remediating and that of `health-check-states`, the Upgrading of
    // `topology-states` and the rest are counted, the Provisioning of `bootstrap-content` (SPEC-0014) among them.
    expect(rows.map((row) => `${row.cluster.name} ${row.activity}`)).toEqual([
      "freelens-capi-topology-deferred Upgrading",
      "freelens-capi-topology-hook-blocked Upgrading",
      "freelens-capi-control-plane-single Remediating",
      "freelens-capi-machine-states Scaling up",
      "freelens-capi-control-plane-single Provisioning",
      "freelens-capi-machine-states Provisioning",
      "freelens-capi-control-plane-remediating Rolling out",
      "freelens-capi-control-plane-remediating Provisioning",
    ]);
    expect(rows.map((row) => row.state)).toEqual([...Array(3).fill("Blocked"), ...Array(5).fill("Progressing")]);
    expect(more).toBe(42);
  });

  it("counts none when the rows fit", () => {
    expect(changeRows(clustersOf(setOf("rolling-out"), CAPTURE)).more).toBe(0);
  });
});

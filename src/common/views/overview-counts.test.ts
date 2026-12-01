// Cases of SPEC-0006, "Tests", "Unit", `overview-counts.test.ts` (P4, P5, P12): the groups of P4, their words, colors
// and tones; the group of an object by its result, Deleting within and past its threshold apart, a stale Healthy in its
// own group out of the healthy share, the stale ones of another group after its words; a panel waiting while an object
// waits; the objects that the panels count, by the label of their Cluster, the reference of a Cluster and its class;
// what needs a look, never the pause of a Cluster alone nor another activity alone; and the slices and the passes of the
// evaluation of a large management cluster. Each object is evaluated by the model with the context of
// `test/status-views.ts`.

import { describe, expect, it } from "vitest";
import { EXPECTED_CLUSTER_PANELS, EXPECTED_LOOKS } from "../../../integration/__tests__/overview-expectations";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { ObjectSet } from "../../../test/status-views";
import { pausedByAnnotation } from "./cluster-tree";
import {
  classReferencesOf,
  clusterIdOf,
  clustersThatNeedALook,
  controlPlaneReferencesOf,
  groupOfStatus,
  NO_PASSES,
  needsLook,
  OVERVIEW_GROUPS,
  ofClustersRead,
  panelOf,
  passEnded,
  passesChanged,
  slicesOf,
} from "./overview-counts";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { FreshnessMark, KubeObjectData, ObjectStatus } from "../status/index";
import type { OverviewObject, Passes } from "./overview-counts";

function setOf(state: string): ObjectSet {
  return new ObjectSet(state, fixtureSet(state));
}

function only(set: ObjectSet, kind: string): KubeObject {
  const found = set.objects.find((object) => object.kind === kind);

  if (found === undefined) throw new Error(`no ${kind} in ${set.objects.length} objects`);
  return found;
}

function overviewObject(set: ObjectSet, object: KubeObject, now = CAPTURE): OverviewObject {
  const cluster = set.clusterOf(object) ?? object;

  return {
    kind: object.kind,
    name: object.metadata.name,
    namespace: object.metadata.namespace ?? "",
    cluster: `${cluster.metadata.namespace}/${cluster.metadata.name}`,
    read: {
      state: "read",
      status: set.statusOf(object, now),
      pausedByAnnotation: pausedByAnnotation(object as unknown as KubeObjectData),
    },
  };
}

// An object of a given result, built from a real one with some of its fields replaced.
function withStatus(object: OverviewObject, change: (status: ObjectStatus) => ObjectStatus): OverviewObject {
  if (object.read.state !== "read") throw new Error("not read");
  return { ...object, read: { ...object.read, status: change(object.read.status) } };
}

const STALE: FreshnessMark = { cause: "Older generation" } as FreshnessMark;

describe("the groups of P4", () => {
  it("are the thirteen of the table, in its order, with their colors and the tones of the card", () => {
    expect(OVERVIEW_GROUPS.map((group) => [group.words, group.token, group.tone])).toEqual([
      ["Healthy", "var(--colorOk)", "healthy"],
      ["Healthy, stale", "var(--colorVague)", "neutral"],
      ["With no health", "transparent", "neutral"],
      ["Not found", "var(--colorVague)", "neutral"],
      ["Not read", "var(--colorVague)", "neutral"],
      ["Unknown", "var(--colorVague)", "neutral"],
      ["Degraded, in progress", "var(--colorInfo)", "neutral"],
      ["Unhealthy, in progress", "var(--colorInfo)", "neutral"],
      ["Degraded", "var(--colorWarning)", "neutral"],
      ["With no health, past its threshold", "var(--colorWarning)", "neutral"],
      ["Degraded, past its threshold", "var(--colorWarning)", "neutral"],
      ["Unhealthy, past its threshold", "var(--colorWarning)", "failing"],
      ["Unhealthy", "var(--colorError)", "failing"],
    ]);
  });

  it("give every color as the variable of a token of SPEC-0003, P31, or transparent for the group with no health alone", () => {
    const tokens = [
      "var(--colorOk)",
      "var(--colorInfo)",
      "var(--colorWarning)",
      "var(--colorError)",
      "var(--colorVague)",
    ];

    for (const group of OVERVIEW_GROUPS) {
      if (group.words === "With no health") expect(group.token).toBe("transparent");
      else expect(tokens, group.words).toContain(group.token);
    }
    expect(OVERVIEW_GROUPS.filter((group) => group.tone === "healthy").map((group) => group.words)).toEqual([
      "Healthy",
    ]);
  });
});

describe("the group of an object", () => {
  it("is With no health for a deletion within its 15 minutes, and With no health, past its threshold after them", () => {
    const set = setOf("deleting");
    const cluster = only(set, "Cluster");
    const within = overviewObject(set, cluster);
    const past = overviewObject(set, cluster, CAPTURE + 16 * 60 * 1000);

    expect(within.read.state === "read" && groupOfStatus(within.read.status)).toBe("With no health");
    expect(past.read.state === "read" && groupOfStatus(past.read.status)).toBe("With no health, past its threshold");
    expect(panelOf("Cluster", [within])).toMatchObject({ groups: [{ words: "With no health", token: "transparent" }] });
    expect(panelOf("Cluster", [past])).toMatchObject({
      groups: [{ words: "With no health, past its threshold", token: "var(--colorWarning)" }],
    });
  });

  it("puts a stale Healthy in a group of its own, out of the share that the card calls healthy", () => {
    const set = setOf("healthy");
    const cluster = overviewObject(set, only(set, "Cluster"));
    const stale = withStatus(cluster, (status) => ({ ...status, freshness: [STALE] }));
    const panel = panelOf("Cluster", [cluster, stale]);

    expect(cluster.read.state === "read" && cluster.read.status.health.health).toBe("Healthy");
    expect(panel).toMatchObject({
      state: "counted",
      total: 2,
      healthy: 1,
      groups: [
        { words: "Healthy", count: 1 },
        { words: "Healthy, stale", count: 1, label: "Healthy, stale" },
      ],
    });
  });

  it("says the stale ones of a group other than Healthy after its words", () => {
    const set = setOf("healthy");
    const cluster = overviewObject(set, only(set, "Cluster"));
    const unhealthy = (stale: boolean) =>
      withStatus(cluster, (status) => ({
        ...status,
        health: { ...status.health, health: "Unhealthy" } as ObjectStatus["health"],
        freshness: stale ? [STALE] : [],
      }));
    const panel = panelOf("Cluster", [unhealthy(true), unhealthy(false)]);

    expect(panel).toMatchObject({ groups: [{ words: "Unhealthy", label: "Unhealthy (1 stale)", count: 2, stale: 1 }] });
  });

  it("is Not read or Not found for a reference that the overview cannot read or does not find", () => {
    const base = { kind: "KubeadmControlPlane", name: "cp", namespace: "ns", cluster: "ns/c" };
    const panel = panelOf("ControlPlane", [
      { ...base, read: { state: "not read", reason: "its definition could not be read" } },
      { ...base, name: "other", read: { state: "not found", reason: "not found" } },
    ]);

    expect(panel).toMatchObject({ groups: [{ words: "Not found" }, { words: "Not read" }], total: 2, healthy: 0 });
  });

  it("is in no group while its result waits for an input, and its panel waits", () => {
    const set = setOf("healthy");
    const cluster = overviewObject(set, only(set, "Cluster"));

    expect(panelOf("Cluster", [cluster, { ...cluster, name: "waiting", read: { state: "pending" } }])).toEqual({
      kind: "Cluster",
      state: "pending",
    });
  });
});

describe("the objects that the panels count", () => {
  it("are, of the Machines, those labelled with a Cluster that the overview read, the others counted nowhere", () => {
    const objects = fixtureSet("healthy").filter((object) => object.kind === "Machine") as unknown as KubeObjectData[];
    const clusters = fixtureSet("healthy").filter((object) => object.kind === "Cluster") as unknown as KubeObjectData[];

    expect(objects.length).toBeGreaterThan(0);
    expect(ofClustersRead(objects, new Set(clusters.map(clusterIdOf)))).toHaveLength(objects.length);
    expect(ofClustersRead(objects, new Set(["freelens-capi-healthy/another"]))).toEqual([]);
  });

  it("count the control plane that the reference of each Cluster names, a KubeadmControlPlane or a KamajiControlPlane, and none for a Cluster with no reference", () => {
    const of = (state: string) =>
      controlPlaneReferencesOf(fixtureSet(state).filter((object) => object.kind === "Cluster") as never);
    const [cluster] = fixtureSet("without-topology").filter((object) => object.kind === "Cluster");
    const unreferenced = structuredClone(cluster) as unknown as { spec: Record<string, unknown> };

    delete unreferenced.spec.controlPlaneRef;

    expect(of("healthy").map((each) => each.kind)).toEqual(["KubeadmControlPlane"]);
    expect(of("kamaji-healthy").map((each) => each.kind)).toEqual(["KamajiControlPlane"]);
    expect(controlPlaneReferencesOf([unreferenced as unknown as KubeObjectData])).toEqual([]);
  });

  it("count a ClusterClass that two Clusters name once, and one that no Cluster names nowhere", () => {
    const [cluster] = fixtureSet("healthy").filter(
      (object) => object.kind === "Cluster",
    ) as unknown as KubeObjectData[];
    const second = { ...cluster, metadata: { ...(cluster.metadata as object), name: "second" } };

    expect(classReferencesOf([cluster, second])).toEqual(["freelens-capi-healthy/quick-start"]);
    expect(classReferencesOf([])).toEqual([]);
  });
});

describe("what needs a look (P5)", () => {
  it("is never the pause of a Cluster alone, and is the pause of an object by its own annotation", () => {
    const set = setOf("paused");
    const cluster = overviewObject(set, only(set, "Cluster"));
    const healthy = setOf("healthy");
    const machine = overviewObject(healthy, only(healthy, "Machine"));

    expect(cluster.read.state === "read" && cluster.read.status.freshness.map((mark) => mark.cause)).toContain(
      "Paused",
    );
    expect(
      needsLook({
        ...cluster,
        read: { ...(cluster.read as { state: "read"; status: ObjectStatus }), pausedByAnnotation: false },
      }),
    ).toBe(
      needsLook(
        withStatus(
          {
            ...cluster,
            read: { ...(cluster.read as { state: "read"; status: ObjectStatus }), pausedByAnnotation: false },
          },
          (status) => ({
            ...status,
            freshness: status.freshness.filter((mark) => mark.cause !== "Paused"),
          }),
        ),
      ),
    );
    expect(needsLook(machine)).toBe(false);
    expect(
      needsLook({
        ...machine,
        read: { ...(machine.read as { state: "read"; status: ObjectStatus }), pausedByAnnotation: true },
      }),
    ).toBe(true);
  });

  it("is never another activity alone, as the Unknown of the Cluster of kamaji-healthy", () => {
    const set = setOf("kamaji-healthy");
    const cluster = overviewObject(set, only(set, "Cluster"));

    expect(cluster.read.state === "read" && cluster.read.status.health.health).toBe("Healthy");
    expect(
      cluster.read.state === "read" &&
        cluster.read.status.activities.state === "read" &&
        cluster.read.status.activities.unknown,
    ).toBe(true);
    expect(needsLook(cluster)).toBe(false);
  });

  it("gives the Clusters of the objects that need a look, and waits while one waits", () => {
    const base = { kind: "Machine", namespace: "ns", read: { state: "not read", reason: "r" } } as const;

    expect(
      clustersThatNeedALook([
        { ...base, name: "a", cluster: "ns/one" },
        { ...base, name: "b", cluster: "ns/one" },
        { ...base, name: "c", cluster: "ns/two" },
      ]),
    ).toEqual({ pending: false, clusters: ["ns/one", "ns/two"] });
    expect(clustersThatNeedALook([{ ...base, name: "d", cluster: "ns/x", read: { state: "pending" } }])).toEqual({
      pending: true,
      clusters: [],
    });
  });
});

// The kinds whose objects the overview reads and looks at (P5): the Clusters, their control planes, their parts, their
// MachineSets and Machines, their MachineHealthChecks, their infrastructure clusters and their ClusterClasses.
const LOOK_KINDS = [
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

describe("the states of the fixtures, against the expectations", () => {
  it("give the panel of the Clusters that the expectations write", () => {
    for (const [state, groups] of Object.entries(EXPECTED_CLUSTER_PANELS)) {
      const set = setOf(state);
      const panel = panelOf(
        "Cluster",
        set.objects.filter((object) => object.kind === "Cluster").map((object) => overviewObject(set, object)),
      );

      expect(
        panel.state === "counted" ? panel.groups.map((group) => `${group.label} ${group.count}`) : panel.state,
        state,
      ).toEqual(groups);
    }
  });

  it("give the Clusters that need a look that the expectations write", () => {
    for (const [state, clusters] of Object.entries(EXPECTED_LOOKS)) {
      const set = setOf(state);
      const objects = set.objects
        .filter((object) => LOOK_KINDS.includes(object.kind))
        .map((object) => overviewObject(set, object));

      expect(clustersThatNeedALook(objects), state).toEqual({ pending: false, clusters });
    }
  });
});

describe("the evaluation of a large management cluster (P12)", () => {
  it("makes eleven slices of whole Clusters, each of at least 200 Machines but the last, for 200 Clusters of 11 Machines", () => {
    const clusters = Array.from({ length: 200 }, (_, index) => ({ id: `ns/c${index}`, machines: 11 }));
    const slices = slicesOf(clusters);

    expect(slices).toHaveLength(11);
    expect(slices.flat()).toEqual(clusters.map((cluster) => cluster.id));
    for (const slice of slices.slice(0, -1)) expect(slice.length * 11).toBeGreaterThanOrEqual(200);
  });

  it("never restarts a pass for a change, folds every change during it into one more pass, at most one waiting", () => {
    let passes: Passes = passesChanged(NO_PASSES);

    expect(passes).toEqual({ running: true, waiting: false, ended: 0 });
    passes = passesChanged(passesChanged(passesChanged(passes)));
    expect(passes).toEqual({ running: true, waiting: true, ended: 0 });
    passes = passEnded(passes);
    expect(passes).toEqual({ running: true, waiting: false, ended: 1 });
    passes = passEnded(passes);
    expect(passes).toEqual({ running: false, waiting: false, ended: 2 });
  });
});

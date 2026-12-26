// Cases of SPEC-0006, "Tests", "Unit", `overview-counts.test.ts` (P4, P5, P12): the groups of P4, their words, colors
// and tones; the group of an object by its result, Deleting within and past its threshold apart, a stale Healthy in its
// own group out of the healthy share, the stale ones of another group after its words; a panel waiting while an object
// waits; the objects that the panels count, by the label of their Cluster, the reference of a Cluster and its class;
// what needs a look, never the pause of a Cluster alone nor another activity alone; and the slices and the passes of the
// evaluation of a large management cluster. Each object is evaluated by the model with the context of
// `test/status-views.ts`.

import { describe, expect, it } from "vitest";
import {
  EXPECTED_CLUSTER_PANELS,
  EXPECTED_LOOKS,
  EXPECTED_PANELS,
} from "../../../integration/__tests__/overview-expectations";
import { CAPTURE, fixtureSet, STATES } from "../../../test/fixture-sets";
import { ObjectSet } from "../../../test/status-views";
import { pausedByAnnotation } from "./cluster-tree";
import {
  classReferencesOf,
  clusterIdOf,
  clustersThatNeedALook,
  controlPlaneReferencesOf,
  emptyWordsOf,
  groupOfStatus,
  NO_PASSES,
  needsLook,
  OVERVIEW_GROUPS,
  ofClustersRead,
  panelOf,
  passEnded,
  passesChanged,
  referencedObjects,
  slicedEvaluation,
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

  it("says Not counted for a kind refused in every namespace of its load, never a zero, and read in part for one refused in some", () => {
    const set = setOf("healthy");
    const machines = set.objects
      .filter((object) => object.kind === "Machine")
      .map((object) => overviewObject(set, object));
    const refused = {
      state: "not-counted",
      reason: 'machines.cluster.x-k8s.io is forbidden: User "reader" cannot list resource "machines"',
      permission: "get, list and watch on machines of cluster.x-k8s.io",
    } as const;

    expect(panelOf("Machine", [], refused)).toEqual({
      kind: "Machine",
      state: "not-counted",
      reason: refused.reason,
      permission: refused.permission,
    });
    expect(panelOf("Machine", machines, { state: "in-part" })).toMatchObject({
      state: "counted",
      inPart: true,
      total: machines.length,
    });
    expect(panelOf("Machine", machines)).toMatchObject({ state: "counted", inPart: false });
    expect(panelOf("MachinePool", [], { state: "not-served" })).toEqual({ kind: "MachinePool", state: "not-served" });
    expect(panelOf("Machine", machines, { state: "loading" })).toEqual({ kind: "Machine", state: "pending" });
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
  it("are never a copy that a store still holds of a namespace that the filter left, the objects of the namespaces read alone (P3, H19)", () => {
    // The filter selects the namespace of `paused` alone: the rows are its Clusters, while the store of the Machines
    // still holds in its items, as they were, those of `healthy`, a namespace that the filter left.
    const read = fixtureSet("paused") as unknown as KubeObjectData[];
    const left = fixtureSet("healthy") as unknown as KubeObjectData[];
    const rows = read.filter((object) => object.kind === "Cluster");
    const items = [...read, ...left].filter((object) => object.kind === "Machine");
    const counted = ofClustersRead(items, new Set(rows.map(clusterIdOf)));

    expect(left.some((object) => object.kind === "Machine")).toBe(true);
    expect(counted).toHaveLength(read.filter((object) => object.kind === "Machine").length);
    expect(new Set(counted.map((object) => (object.metadata as { namespace?: string }).namespace))).toEqual(
      new Set(["freelens-capi-paused"]),
    );
    expect(controlPlaneReferencesOf(rows).map((reference) => reference.namespace)).toEqual(["freelens-capi-paused"]);
    expect(classReferencesOf(rows).every((name) => name.startsWith("freelens-capi-paused/"))).toBe(true);
  });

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

  it("count a ClusterClass in a namespace that the list does not read as Not read, and one missing from a namespace read as Not found", () => {
    const [cluster] = fixtureSet("healthy").filter(
      (object) => object.kind === "Cluster",
    ) as unknown as KubeObjectData[];
    const classes = fixtureSet("healthy").filter(
      (object) => object.kind === "ClusterClass",
    ) as unknown as KubeObjectData[];
    const elsewhere = {
      ...cluster,
      spec: { topology: { classRef: { name: "quick-start", namespace: "freelens-capi-classes" } } },
    };
    const missing = { ...cluster, spec: { topology: { classRef: { name: "absent" } } } };
    const read = (namespace: string) => namespace === "freelens-capi-healthy";

    expect(
      referencedObjects(classReferencesOf([cluster, elsewhere, missing]), classes, read).map((each) => [
        each.id,
        each.state,
      ]),
    ).toEqual([
      ["freelens-capi-healthy/quick-start", "read"],
      ["freelens-capi-classes/quick-start", "not read"],
      ["freelens-capi-healthy/absent", "not found"],
    ]);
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

  it("is for the Cluster of paused exactly what it is for the same Cluster with its pause removed by the case", () => {
    const objects = fixtureSet("paused");
    const original = objects.find((object) => object.kind === "Cluster") as KubeObject;
    // The pause removed, and what the controller then writes once it reconciles the Cluster again: the generation of the
    // object observed by its status and by each of its conditions, which the pause had held back.
    const unpaused = structuredClone(original) as unknown as {
      metadata: { generation?: number };
      spec?: Record<string, unknown>;
      status?: {
        observedGeneration?: number;
        conditions?: { type: string; status: string; observedGeneration?: number }[];
      };
    };
    const generation = unpaused.metadata.generation;

    delete unpaused.spec?.paused;
    if (unpaused.status !== undefined) unpaused.status.observedGeneration = generation;
    for (const condition of unpaused.status?.conditions ?? []) {
      if (condition.type === "Paused") condition.status = "False";
      condition.observedGeneration = generation;
    }

    const paused = setOf("paused");
    const without = new ObjectSet(
      "paused",
      objects.map((object) => (object === original ? (unpaused as unknown as KubeObject) : object)),
    );
    const pausedCluster = overviewObject(paused, only(paused, "Cluster"));
    const unpausedCluster = overviewObject(without, only(without, "Cluster"));

    expect(
      pausedCluster.read.state === "read" && pausedCluster.read.status.freshness.map((mark) => mark.cause),
    ).toEqual(["Paused"]);
    expect(unpausedCluster.read.state === "read" && unpausedCluster.read.status.freshness).toEqual([]);
    expect(needsLook(pausedCluster)).toBe(needsLook(unpausedCluster));
    expect(needsLook(pausedCluster)).toBe(false);
  });

  it("is never the activity Unknown of a MachinePool, Healthy once the case makes its Machine Ready, on machine-pools", () => {
    const objects = fixtureSet("machine-pools");
    const pool = objects.find((object) => object.kind === "MachinePool") as KubeObject;
    const machine = objects.find(
      (object) =>
        object.kind === "Machine" &&
        (object.metadata.ownerReferences ?? []).some((owner) => owner.kind === "MachinePool"),
    ) as KubeObject;
    const ready = structuredClone(machine) as unknown as { status?: { conditions?: { status: string }[] } };
    // The Machine made Ready, and the MachinePool counting it available, as its controller then writes: the health of a
    // MachinePool rests on its available replicas (SPEC-0003, P10).
    const counted = structuredClone(pool) as unknown as {
      spec?: { replicas?: number };
      status?: { availableReplicas?: number };
    };

    for (const condition of ready.status?.conditions ?? []) condition.status = "True";
    if (counted.status !== undefined) counted.status.availableReplicas = counted.spec?.replicas;

    const set = new ObjectSet(
      "machine-pools",
      objects.map((object) =>
        object === machine
          ? (ready as unknown as KubeObject)
          : object === pool
            ? (counted as unknown as KubeObject)
            : object,
      ),
    );
    const object = overviewObject(set, set.objects.find((each) => each.kind === "MachinePool") ?? pool);

    expect(object.read.state === "read" && object.read.status.health.health).toBe("Healthy");
    expect(
      object.read.state === "read" &&
        object.read.status.activities.state === "read" &&
        object.read.status.activities.unknown,
    ).toBe(true);
    expect(needsLook(object)).toBe(false);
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

  it("give the six panels that the expectations write, each object counted once, by the Clusters read", () => {
    for (const [state, panels] of Object.entries(EXPECTED_PANELS)) {
      const set = setOf(state);
      const ofKind = (kind: string) => set.objects.filter((object) => object.kind === kind);
      const clusters = ofKind("Cluster");
      const read = new Set(clusters.map((cluster) => clusterIdOf(cluster as unknown as KubeObjectData)));
      const labelled = (kind: string) =>
        ofClustersRead(ofKind(kind) as unknown as KubeObjectData[], read) as unknown as KubeObject[];
      const named = (references: readonly { readonly kind: string; readonly id: string }[]) =>
        references.flatMap(({ kind, id }) =>
          set.objects.filter(
            (object) => object.kind === kind && `${object.metadata.namespace}/${object.metadata.name}` === id,
          ),
        );
      const controlPlanes = named(
        controlPlaneReferencesOf(clusters as unknown as KubeObjectData[]).map((reference) => ({
          kind: reference.kind,
          id: `${reference.namespace}/${reference.name}`,
        })),
      );
      const classes = named(
        classReferencesOf(clusters as unknown as KubeObjectData[]).map((id) => ({ kind: "ClusterClass", id })),
      );
      const objects: Record<string, readonly KubeObject[]> = {
        Cluster: clusters,
        ControlPlane: controlPlanes,
        MachineDeployment: labelled("MachineDeployment"),
        MachinePool: labelled("MachinePool"),
        Machine: labelled("Machine"),
        ClusterClass: classes,
      };

      for (const [kind, groups] of Object.entries(panels)) {
        const panel = panelOf(
          kind as Parameters<typeof panelOf>[0],
          (objects[kind] ?? []).map((object) => overviewObject(set, object)),
        );

        expect(
          panel.state === "counted" ? panel.groups.map((group) => `${group.label} ${group.count}`) : panel.state,
          `${state} ${kind}`,
        ).toEqual(groups);
      }
    }
  });

  it("have the six panels written for every state, and for no other", () => {
    expect(Object.keys(EXPECTED_PANELS).sort()).toEqual([...STATES].sort());
  });

  it("have what needs a look written for every state, and for no other", () => {
    expect(Object.keys(EXPECTED_LOOKS).sort()).toEqual([...STATES].sort());
  });

  // A ClusterClass, which `overviewObject` gives as its own Cluster, counts for the one that names it (P5), here the
  // Cluster of its set; one that no Cluster names is no object of the overview (P4), as four of the five of
  // `topology-states` (SPEC-0012, P15).
  it("give the Clusters that need a look that the expectations write", () => {
    for (const [state, clusters] of Object.entries(EXPECTED_LOOKS)) {
      const set = setOf(state);
      const [cluster] = set.ofKind("Cluster") as unknown as KubeObjectData[];
      const classes = classReferencesOf([cluster]);
      const objects = set.objects
        .filter((object) => LOOK_KINDS.includes(object.kind))
        .map((object) => overviewObject(set, object))
        .flatMap((object) => {
          if (object.kind !== "ClusterClass") return [object];
          return classes.includes(object.cluster) ? [{ ...object, cluster: clusterIdOf(cluster) }] : [];
        });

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

  it("closes a slice as it holds exactly 200 Machines, the next Cluster starting the next slice", () => {
    const clusters = [
      { id: "ns/a", machines: 150 },
      { id: "ns/b", machines: 50 },
      { id: "ns/c", machines: 1 },
    ];

    expect(slicesOf(clusters)).toEqual([["ns/a", "ns/b"], ["ns/c"]]);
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

  it("evaluates the 2,200 Machines of 200 Clusters in slices queued through the function given, each once in each pass, in three passes for changes that keep coming during two", () => {
    const clusters = Array.from({ length: 200 }, (_, index) => ({ id: `ns/c${index}`, machines: 11 }));
    const machines = new Map(clusters.map((cluster) => [cluster.id, cluster.machines]));
    const tasks: (() => void)[] = [];
    const evaluatedInPass: number[] = [];
    let evaluated = 0;
    const evaluation = slicedEvaluation({
      slices: () => slicesOf(clusters),
      evaluate: (cluster) => {
        evaluated += machines.get(cluster) ?? 0;
      },
      queue: (task) => tasks.push(task),
      passEnded: () => {
        evaluatedInPass.push(evaluated);
        evaluated = 0;
      },
    });
    let ran = 0;

    evaluation.changed();
    expect(tasks).toHaveLength(1);
    // A change every three tasks during the first two passes, as in a rollout; none during the third.
    while (tasks.length > 0 && ran < 1000) {
      tasks.shift()?.();
      ran++;
      if (evaluatedInPass.length < 2 && ran % 3 === 0) evaluation.changed();
    }

    expect(evaluatedInPass).toEqual([2200, 2200, 2200]);
    expect(ran).toBe(33);
    expect(evaluation.passes).toEqual({ running: false, waiting: false, ended: 3 });
  });

  it("starts one pass alone for a change that comes from the end of a pass, never two at once", () => {
    const tasks: (() => void)[] = [];
    const evaluated: string[] = [];
    const ended: number[] = [];
    let mostQueued = 0;
    const evaluation = slicedEvaluation({
      slices: () => [["ns/a"], ["ns/b"]],
      evaluate: (cluster) => evaluated.push(cluster),
      queue: (task) => {
        tasks.push(task);
        mostQueued = Math.max(mostQueued, tasks.length);
      },
      passEnded: (count) => {
        ended.push(count);
        // The page shows the values of the pass that ended, and a change of an observable there comes back as a change
        // of the results.
        if (count === 1) evaluation.changed();
      },
    });

    evaluation.changed();
    for (let ran = 0; tasks.length > 0 && ran < 100; ran++) tasks.shift()?.();

    expect(mostQueued).toBe(1);
    expect(ended).toEqual([1, 2]);
    expect(evaluated).toEqual(["ns/a", "ns/b", "ns/a", "ns/b"]);
    expect(evaluation.passes).toEqual({ running: false, waiting: false, ended: 2 });
  });
});

describe("a panel with no object", () => {
  it("says the words of the host for every namespace, one, or several (H4)", () => {
    expect(emptyWordsOf({ count: 5, every: true })).toBe("None in any namespace");
    expect(emptyWordsOf({ count: 1, every: false })).toBe("None in this namespace");
    expect(emptyWordsOf({ count: 2, every: false })).toBe("None in these namespaces");
    expect(emptyWordsOf({ count: 1, every: true })).toBe("None in any namespace");
  });
});

describe("a control plane whose definition the overview cannot read", () => {
  it("is Not read, with the reason that the caller gives, in its namespace read or not, and counted so", () => {
    const set = setOf("healthy");
    const clusters = set.objects.filter((object) => object.kind === "Cluster") as unknown as KubeObjectData[];
    const ids = controlPlaneReferencesOf(clusters).map((reference) => `${reference.namespace}/${reference.name}`);
    const reason = "The definition of KubeadmControlPlane could not be read: it was refused.";
    const objects = set.objects.filter(
      (object) => object.kind === "KubeadmControlPlane",
    ) as unknown as KubeObjectData[];
    const referenced = referencedObjects(ids, objects, () => true, reason);

    expect(referenced).toEqual([{ id: ids[0], state: "not read", reason }]);
    expect(referencedObjects(ids, objects, () => true).map((each) => each.state)).toEqual(["read"]);

    const panel = panelOf("ControlPlane", [
      {
        kind: "KubeadmControlPlane",
        name: ids[0].slice(ids[0].indexOf("/") + 1),
        namespace: ids[0].slice(0, ids[0].indexOf("/")),
        cluster: clusterIdOf(clusters[0]),
        read: { state: "not read", reason },
      },
    ]);

    expect(panel.state === "counted" && panel.groups.map((group) => `${group.label} ${group.count}`)).toEqual([
      "Not read 1",
    ]);
  });
});

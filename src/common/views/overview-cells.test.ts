import { describe, expect, it, vi } from "vitest";
import { statesOf } from "../../../e2e/scripts/sets.mts";
import { EXPECTED_LOOKS, EXPECTED_REASONS } from "../../../integration/__tests__/overview-expectations";
import { CAPTURE, STATES } from "../../../test/fixture-sets";
import { hostObject } from "../../../test/host-stores";
import { objectsOfStates, RESOLVED, sourceOf } from "../../../test/view-sources";
import { statusOf } from "../status/index";
import { rowCells } from "./cluster-cells";
import { UNREAD_WORDS } from "./cluster-details";
import { clusterObjectsOf, clusterRowOf, indexContext, StatusMemo } from "./context";
import { NONE_TOOLTIP, NONE_WORDS, objectsOfCluster, overviewClusterOf, whereCell } from "./overview-cells";
import { OVERVIEW_GROUPS, panelOf } from "./overview-counts";
import { COUNT_ORDER } from "./tree-rows";

import type * as Status from "../status/index";
import type { ClusterObject, ObjectStatus } from "../status/index";
import type { ContextObjects } from "./context";
import type { OverviewCluster } from "./overview-cells";
import type { OverviewObject } from "./overview-counts";
import type { UnreadReason } from "./references";

// The model, counted where the context calls it.
vi.mock("../status/index", async (importOriginal) => {
  const actual = await importOriginal<typeof Status>();

  return { ...actual, statusOf: vi.fn(actual.statusOf) };
});

// Cases of SPEC-0006, "Tests", "Unit", `overview-cells.test.ts` (P6): the objects of each Cluster as the overview reads
// them, every Machine labelled with its name among them, and those that a reference names and that the overview cannot
// read, with the words of SPEC-0004, P18; the cell Where, its kinds in the order of P6, the counts in the words and the
// order of the counts of the tree, the word of the health for a kind of which a Cluster has one, "None" with its
// tooltip, the tooltip of twenty objects at most and then how many more, and the value by which the column sorts; and
// the cells Activity, Condition and Status those of `rowCells` of the page of the Clusters.

type Fields = Record<string, any>;

function clustersOf(
  states: string[],
  options: Parameters<typeof sourceOf>[1] = {},
  change?: (objects: Fields[]) => void,
) {
  const objects = objectsOfStates(states);

  change?.(objects as unknown as Fields[]);

  const source = sourceOf(objects, options);
  const index = indexContext(source.objects());
  const memo = new StatusMemo();
  const clusters = objects.filter((object) => object.kind === "Cluster") as unknown as ClusterObject[];

  return {
    index,
    memo,
    clusters: clusters.map((cluster) => overviewClusterOf(clusterObjectsOf(index, cluster, CAPTURE, memo))),
    rows: clusters.map((cluster) => clusterRowOf(index, cluster, CAPTURE, new StatusMemo())),
  };
}

function named(clusters: readonly OverviewCluster[], state: string): OverviewCluster {
  const found = clusters.find((cluster) => cluster.id === `freelens-capi-${state}/freelens-capi-${state}`);

  if (found === undefined) throw new Error(`no Cluster of ${state}`);
  return found;
}

function withStatus(object: OverviewObject, change: (status: ObjectStatus) => ObjectStatus): OverviewObject {
  if (object.read.state !== "read") throw new Error("not read");
  return { ...object, read: { ...object.read, status: change(object.read.status) } };
}

describe("the objects of a Cluster (P4, P6)", () => {
  it("are the Cluster, its control plane, its MachineDeployments, MachineSets and every Machine labelled with its name, its MachineHealthChecks, its infrastructure cluster and its class", () => {
    const healthy = named(clustersOf(["healthy"]).clusters, "healthy");
    const kinds = objectsOfCluster(healthy).map((object) => object.kind);

    expect(kinds[0]).toBe("Cluster");
    expect(healthy.roles.controlPlane.map((object) => object.kind)).toEqual(["KubeadmControlPlane"]);
    expect(healthy.roles.machineDeployments.length).toBe(1);
    expect(healthy.roles.machineSets.length).toBeGreaterThan(0);
    // The Machines of the control plane among them, as the panel of the Machines counts them (P4).
    expect(healthy.roles.machines.length).toBe(3);
    expect(healthy.roles.healthChecks.length).toBe(2);
    expect(healthy.roles.infrastructure.map((object) => object.kind)).toEqual(["DevCluster"]);
    expect(healthy.roles.clusterClass.map((object) => object.name)).toEqual(["quick-start"]);
    expect(objectsOfCluster(healthy).every((object) => object.read.state === "read")).toBe(true);
  });

  it("give an infrastructure cluster that its reference names and that is not found Not found, with the words of SPEC-0004, P18", () => {
    const { clusters } = clustersOf(["healthy"], {}, (objects) => {
      const cluster = objects.find((object) => object.kind === "Cluster") as Fields;

      cluster.spec.infrastructureRef = { ...cluster.spec.infrastructureRef, name: "gone" };
    });
    const healthy = named(clusters, "healthy");

    expect(healthy.roles.infrastructure).toEqual([
      expect.objectContaining({
        kind: "DevCluster",
        name: "gone",
        read: { state: "not found", reason: "No such object is in the namespace of the Cluster." },
      }),
    ]);
  });

  it("are evaluated, with machines false, with no Machine and no MachineSet, even those that a Cluster that names no control plane owns", () => {
    const objects = objectsOfStates(["healthy"]);
    const cluster = objects.find((object) => object.kind === "Cluster") as unknown as Fields;

    delete cluster.spec.controlPlaneRef;

    const index = indexContext(sourceOf(objects).objects());
    const evaluated = vi.mocked(statusOf);

    evaluated.mockClear();
    clusterObjectsOf(index, cluster as unknown as ClusterObject, CAPTURE, new StatusMemo(), { machines: false });

    const kinds = evaluated.mock.calls.map(([object]) => (object as { kind?: string }).kind);

    expect(kinds).toContain("Cluster");
    expect(
      kinds.filter((kind) => kind === "Machine" || kind === "MachineSet" || kind === "MachineHealthCheck"),
    ).toEqual([]);
  });

  it("give a MachineHealthCheck the Machines that its targets name in the order of its targets, as the tree gives them, so that it has one key", () => {
    const objects = objectsOfStates(["healthy"]);
    const checks = objects.filter((object) => object.kind === "MachineHealthCheck") as unknown as Fields[];
    const check = checks.find((each) => (each.status?.targets ?? []).length > 1) as Fields;
    const reversed = [...(check.status.targets as string[])].reverse();

    check.status.targets = reversed;

    const index = indexContext(sourceOf(objects).objects());
    const cluster = objects.find((object) => object.kind === "Cluster") as unknown as ClusterObject;
    const evaluated = vi.mocked(statusOf);

    evaluated.mockClear();
    clusterObjectsOf(index, cluster, CAPTURE, new StatusMemo());

    // A MachineDeployment may share the name of the MachineHealthCheck: the call is found by both.
    const calls = evaluated.mock.calls.filter(
      ([object]) =>
        (object as Fields).kind === "MachineHealthCheck" && (object as Fields).metadata?.name === check.metadata.name,
    );
    const call = calls[0];

    expect(calls).toHaveLength(1);
    const machines = (call?.[1] as { machines?: readonly Fields[] } | undefined)?.machines ?? [];

    expect(machines.map((machine) => machine.metadata?.name)).toEqual(reversed);
  });

  it("wait, a control plane whose Machines load and a class whose kind loads, so that the cell shows the spinner and the panel of the control planes waits", () => {
    const machines = named(clustersOf(["healthy"], { pending: ["machines"] }).clusters, "healthy");
    const classes = named(clustersOf(["healthy"], { pending: ["clusterClasses"] }).clusters, "healthy");

    expect(machines.roles.controlPlane.map((object) => object.read.state)).toEqual(["pending"]);
    expect(panelOf("ControlPlane", machines.roles.controlPlane)).toEqual({ kind: "ControlPlane", state: "pending" });
    expect(classes.roles.clusterClass.map((object) => object.read.state)).toEqual(["pending"]);
    expect(classes.roles.machines.every((object) => object.read.state === "read")).toBe(true);
    expect(whereCell(classes).pending).toBe(true);
  });

  it("give each of two Clusters of one namespace the MachineHealthChecks that name it in spec.clusterName alone", () => {
    const { clusters } = clustersOf(["healthy"], {}, (objects) => {
      const cluster = objects.find((object) => object.kind === "Cluster") as Fields;
      const check = objects.find((object) => object.kind === "MachineHealthCheck") as Fields;
      const copy = (object: Fields, name: string, spec: Fields) => {
        const data = JSON.parse(JSON.stringify(object)) as Fields;

        return hostObject({ ...data, metadata: { ...data.metadata, name, uid: `uid-${name}` }, spec }) as Fields;
      };

      objects.push(
        copy(cluster, "other", cluster.spec),
        copy(check, "other-check", { ...JSON.parse(JSON.stringify(check.spec)), clusterName: "other" }),
      );
    });
    const healthy = named(clusters, "healthy");
    const other = clusters.find((cluster) => cluster.id === "freelens-capi-healthy/other");

    expect(healthy.roles.healthChecks).toHaveLength(2);
    expect(healthy.roles.healthChecks.map((object) => object.name)).not.toContain("other-check");
    expect(other?.roles.healthChecks.map((object) => object.name)).toEqual(["other-check"]);
  });

  it("wait while the Machines of the namespace load, so that what counts them waits", () => {
    const healthy = named(clustersOf(["healthy"], { pending: ["machines"] }).clusters, "healthy");

    expect(healthy.roles.machines.map((object) => object.read.state)).toEqual(["pending"]);
    expect(whereCell(healthy).pending).toBe(true);
    expect(panelOf("Machine", healthy.roles.machines)).toEqual({ kind: "Machine", state: "pending" });
  });
});

// The Cluster of `healthy`, with the reads, the objects or the index of the context that a case changes.
function healthyWith(
  options: Parameters<typeof sourceOf>[1] = {},
  change?: (objects: Fields[]) => void,
  override?: (objects: ContextObjects) => Partial<ContextObjects>,
): OverviewCluster {
  const objects = objectsOfStates(["healthy"]);

  change?.(objects as unknown as Fields[]);

  const contextObjects = sourceOf(objects, options).objects();
  const index = indexContext({ ...contextObjects, ...override?.(contextObjects) });
  const cluster = objects.find((object) => object.kind === "Cluster") as unknown as ClusterObject;

  return overviewClusterOf(clusterObjectsOf(index, cluster, CAPTURE, new StatusMemo()));
}

function clusterOf(objects: Fields[]): Fields {
  return objects.find((object) => object.kind === "Cluster") as Fields;
}

const REFUSAL = { refused: true, message: "forbidden" };

describe("the objects that a reference of a Cluster names and that the overview cannot give (P4; SPEC-0004, P18)", () => {
  const classOf = (cluster: OverviewCluster) =>
    cluster.roles.clusterClass.map(({ name, namespace, read }) => ({ name, namespace, read }));

  it("give a ClusterClass in a namespace that the filter leaves out Not read, its namespace not among those read", () => {
    const cluster = healthyWith({}, (objects) => {
      const topology = clusterOf(objects).spec.topology;

      topology.classRef = { ...topology.classRef, namespace: "freelens-capi-elsewhere" };
    });

    expect(classOf(cluster)).toEqual([
      {
        name: "quick-start",
        namespace: "freelens-capi-elsewhere",
        read: { state: "not read", reason: "Its namespace is not among the namespaces that the overview reads." },
      },
    ]);
  });

  it.each<[string, () => OverviewCluster, string, { state: string; reason: string }]>([
    [
      "whose kind is held back in its namespace",
      () => healthyWith({ failures: { clusterClasses: [REFUSAL] } }),
      "quick-start",
      { state: "not read", reason: "Its kind could not be read in the namespace of the Cluster." },
    ],
    [
      "whose kind the cluster does not serve",
      () => healthyWith({}, undefined, () => ({ clusterClasses: { key: undefined, items: [] } })),
      "quick-start",
      { state: "not read", reason: "This cluster serves no such kind." },
    ],
    [
      "that is not found",
      () =>
        healthyWith({}, (objects) => {
          const topology = clusterOf(objects).spec.topology;

          topology.classRef = { ...topology.classRef, name: "gone" };
        }),
      "gone",
      { state: "not found", reason: "No such object is in the namespace of the Cluster." },
    ],
  ])("give a ClusterClass %s with its state and its words", (_way, cluster, name, read) => {
    expect(classOf(cluster())).toEqual([{ name, namespace: "freelens-capi-healthy", read }]);
  });

  const roles = [
    ["controlPlane", "kubeadmControlPlanes", "controlPlanes", "controlPlaneRef", "KubeadmControlPlane"],
    ["infrastructure", "devClusters", "infrastructures", "infrastructureRef", "DevCluster"],
  ] as const;
  const reasons: readonly UnreadReason[] = [
    "definition-refused",
    "definition-failed",
    "no-known-version",
    "not-served",
    "version-not-served",
    "kind-not-read",
    "not-found",
  ];

  it.each(roles.flatMap((role) => reasons.map((reason) => [role[0], reason, role] as const)))(
    "give the %s of a Cluster that the overview cannot give, for %s, its state and the words of SPEC-0004, P18",
    (role, reason, [, name, map, field, kind]) => {
      const options: Parameters<typeof sourceOf>[1] =
        reason === "kind-not-read"
          ? { failures: { [name]: [REFUSAL] } }
          : reason === "definition-refused" ||
              reason === "definition-failed" ||
              reason === "no-known-version" ||
              reason === "not-served"
            ? {
                resolutions: {
                  [name]: {
                    state: "unresolved",
                    reference: RESOLVED[name].reference,
                    reason,
                    failure: reason === "definition-refused" ? REFUSAL : undefined,
                  },
                },
              }
            : {};
      const cluster = healthyWith(
        options,
        reason === "not-found"
          ? (objects) => {
              const spec = clusterOf(objects).spec;

              spec[field] = { ...spec[field], name: "gone" };
            }
          : undefined,
        reason === "version-not-served"
          ? (objects) => ({
              [map]: new Map(
                [...(objects[map] ?? [])].map(([id, kindObjects]) => [
                  id,
                  { ...kindObjects, key: undefined, items: [] },
                ]),
              ),
            })
          : undefined,
      );

      expect(cluster.roles[role]).toEqual([
        expect.objectContaining({
          kind,
          read: { state: reason === "not-found" ? "not found" : "not read", reason: UNREAD_WORDS[reason] },
        }),
      ]);
    },
  );
});

describe("the cell Where (P6)", () => {
  it("says None, with its tooltip, for a Cluster none of whose objects needs a look", () => {
    const cell = whereCell(named(clustersOf(["healthy"]).clusters, "healthy"));

    expect(cell).toMatchObject({ pending: false, text: NONE_WORDS, tooltip: [] });
    // None sorts after every cell that names an object, whatever its health (P6).
    expect(cell.sort).toEqual([0, COUNT_ORDER.length]);
    expect(NONE_WORDS).toBe("None");
    expect(NONE_TOOLTIP).toBe("No object of the Cluster that the overview reads needs a look.");
  });

  it("says the objects that need a look kind by kind, in the order of P6, in the words and the order of the counts of the tree, joined by a semicolon", () => {
    const healthy = named(clustersOf(["healthy"]).clusters, "healthy");
    const [first, second, third] = healthy.roles.machines;
    const unhealthy = (object: OverviewObject) =>
      withStatus(object, (status) => ({ ...status, health: { ...status.health, health: "Unhealthy" } as never }));
    const unknownStale = (object: OverviewObject) =>
      withStatus(object, (status) => ({
        ...status,
        health: { ...status.health, health: "Unknown" } as never,
        freshness: [{ cause: "Older generation" } as never],
      }));
    const changed: OverviewCluster = {
      ...healthy,
      roles: {
        ...healthy.roles,
        machines: [unhealthy(first), unknownStale(second), unhealthy(third)],
        controlPlane: healthy.roles.controlPlane.map((object) =>
          withStatus(object, (status) => ({ ...status, health: { ...status.health, health: "Degraded" } as never })),
        ),
      },
    };
    const cell = whereCell(changed);

    expect(cell.text).toBe("Control plane: Degraded; Machines: 2 Unhealthy, 1 Unknown (1 stale)");
    expect(cell.tooltip.map((line) => line.object)).toEqual([
      expect.stringMatching(/^KubeadmControlPlane freelens-capi-healthy\//),
      expect.stringMatching(/^Machine freelens-capi-healthy\//),
      expect.stringMatching(/^Machine freelens-capi-healthy\//),
      expect.stringMatching(/^Machine freelens-capi-healthy\//),
    ]);
    // The whole words of the group of P4 of each object.
    expect(cell.tooltip.map((line) => line.group)).toEqual(["Degraded", "Unhealthy", "Unknown", "Unhealthy"]);
    // The column sorts by how many objects need a look, the most first, then the worst health first.
    expect(cell.sort).toEqual([-4, 0]);
  });

  it("follows the word of a kind of which a Cluster has one with (stale) when that object is stale", () => {
    const healthy = named(clustersOf(["healthy"]).clusters, "healthy");
    const cell = whereCell({
      ...healthy,
      roles: {
        ...healthy.roles,
        controlPlane: healthy.roles.controlPlane.map((object) =>
          withStatus(object, (status) => ({
            ...status,
            health: { ...status.health, health: "Degraded" } as never,
            freshness: [{ cause: "Older generation" } as never],
          })),
        ),
      },
    });

    expect(cell.text).toBe("Control plane: Degraded (stale)");
  });

  it("names twenty objects at most in its tooltip, then how many more, on a Cluster of thirty Machines that need a look", () => {
    const healthy = named(clustersOf(["healthy"]).clusters, "healthy");
    const [machine] = healthy.roles.machines;
    const unhealthy = withStatus(machine, (status) => ({
      ...status,
      health: { ...status.health, health: "Unhealthy" } as never,
    }));
    const thirty = Array.from({ length: 30 }, (_, index) => ({ ...unhealthy, name: `machine-${index}` }));
    const cell = whereCell({ ...healthy, roles: { ...healthy.roles, machines: thirty } });

    expect(cell.text).toBe("Machines: 30 Unhealthy");
    expect(cell.tooltip).toHaveLength(20);
    expect(cell.more).toBe(10);
  });

  it("uses the first words of the groups of P4 for the same objects, so that the page has one vocabulary", () => {
    const words = ["Healthy", "Unknown", "Degraded", "Unhealthy", "not read", "not found", "with no health"];

    for (const word of words) {
      expect(OVERVIEW_GROUPS.some((group) => group.words.toLowerCase().startsWith(word.toLowerCase()))).toBe(true);
    }
  });
});

describe("the cells of state of the list (P6)", () => {
  it("are those of rowCells of the page of the Clusters, for every Cluster of every state", () => {
    const states = ["healthy", "rolling-out", "deleting", "paused", "machine-pools", "kamaji-healthy"];
    const objects = objectsOfStates(states);
    const index = indexContext(sourceOf(objects).objects());
    const clusters = objects.filter((object) => object.kind === "Cluster") as unknown as ClusterObject[];

    expect(clusters).toHaveLength(states.length);
    for (const cluster of clusters) {
      const overview = clusterObjectsOf(index, cluster, CAPTURE, new StatusMemo(), { machines: false });
      const page = clusterRowOf(index, cluster, CAPTURE, new StatusMemo());

      expect(rowCells(overview.row)).toEqual(rowCells(page));
    }
  });
});

// The words of the cell Where that the groups of "Why" of a state give its one Cluster, from the expectations, which
// are written by hand (`EXPECTED_REASONS`): each object of a group is in the cell, by its kind, in the order of P6,
// counted under the first word of its group, in the order of the counts of the tree; the Cluster itself is in no cell.
// The stale ones, which the groups of "Why" do not count, are left out of both sides.
const WHERE_ORDER: readonly [string, readonly string[], boolean][] = [
  ["Control plane", ["KubeadmControlPlane", "KamajiControlPlane"], true],
  ["MachineDeployments", ["MachineDeployment"], false],
  ["MachinePools", ["MachinePool"], false],
  ["MachineSets", ["MachineSet"], false],
  ["Machines", ["Machine"], false],
  ["MachineHealthChecks", ["MachineHealthCheck"], false],
  ["Infrastructure cluster", ["DevCluster"], true],
  ["ClusterClass", ["ClusterClass"], true],
];
const COUNTS = ["Unhealthy", "Degraded", "Unknown", "not read", "not found", "Healthy", "with no health"];

function countWordOfGroup(group: string): string {
  const first = group.split(",")[0];

  return ["With no health", "Not read", "Not found"].includes(first) ? first.toLowerCase() : first;
}

function whereOfReasons(rows: readonly string[]): string {
  const parsed = rows.map((row) => {
    const [kind, group, , objects] = row.split(" | ");

    return { kind, word: countWordOfGroup(group), objects: Number(objects) };
  });
  const parts = WHERE_ORDER.flatMap(([words, kinds, single]) => {
    const counts = new Map<string, number>();

    for (const row of parsed.filter((each) => kinds.includes(each.kind))) {
      counts.set(row.word, (counts.get(row.word) ?? 0) + row.objects);
    }
    if (counts.size === 0) return [];
    return [
      `${words}: ${COUNTS.filter((word) => counts.has(word))
        .map((word) => (single ? word : `${counts.get(word)} ${word}`))
        .join(", ")}`,
    ];
  });

  return parts.length === 0 ? "None" : parts.join("; ");
}

describe("the cell Where of the Cluster of every state, from the expectations (P6)", () => {
  const objects = objectsOfStates(STATES);
  const index = indexContext(sourceOf(objects).objects());
  const memo = new StatusMemo();
  const clusters = new Map(
    (objects.filter((object) => object.kind === "Cluster") as unknown as ClusterObject[]).map((cluster) => {
      const overview = overviewClusterOf(clusterObjectsOf(index, cluster, CAPTURE, memo));

      return [overview.id, overview] as const;
    }),
  );

  it.each(Object.entries(EXPECTED_REASONS))("on %s", (state, rows) => {
    const looks = EXPECTED_LOOKS[state];
    const ids = [...clusters.keys()].filter((id) => id.startsWith(`${statesOf([state])[0].namespace}/`));

    expect(ids, state).toHaveLength(1);

    const [id] = ids;
    const cell = whereCell(clusters.get(id) as OverviewCluster);
    const unstale = cell.text.replace(/ \(\d+ stale\)| \(stale\)/g, "");

    expect(unstale).toBe(whereOfReasons(rows));
    // A Cluster that needs a look has objects in its cell, unless it needs one alone; one that needs none says None.
    if (!looks?.includes(id)) expect(cell.text).toBe(NONE_WORDS);
  });

  // Each line of the tooltip says the kind of its object, the whole words of its group of P4, which may differ from
  // the word of its count, as "Unhealthy, in progress", and what its health rests on, as the row of "Why" of that
  // object says them: as many lines as each row counts objects, the Cluster itself in no line.
  it.each(Object.entries(EXPECTED_REASONS))(
    "names in its tooltip each object with its group and what it rests on, on %s",
    (state, rows) => {
      const [id] = [...clusters.keys()].filter((each) => each.startsWith(`${statesOf([state])[0].namespace}/`));
      const cell = whereCell(clusters.get(id) as OverviewCluster);
      const said = new Map<string, number>();

      for (const line of cell.tooltip) {
        const key = `${line.object.split(" ")[0]} | ${line.group} | ${line.restsOn}`;

        said.set(key, (said.get(key) ?? 0) + 1);
      }

      const expected = rows
        .map((row) => row.split(" | "))
        .filter(([kind]) => kind !== "Cluster")
        .map(([kind, group, restsOn, objects]) => [`${kind} | ${group} | ${restsOn}`, Number(objects)] as const);

      expect(cell.more, state).toBe(0);
      expect(Object.fromEntries(said), state).toEqual(Object.fromEntries(expected));
    },
  );
});

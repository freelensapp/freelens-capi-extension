import { describe, expect, it } from "vitest";
import { CAPTURE } from "../../../test/fixture-sets";
import { objectsOfStates, sourceOf } from "../../../test/view-sources";
import { rowCells } from "./cluster-cells";
import { clusterObjectsOf, clusterRowOf, indexContext, StatusMemo } from "./context";
import { NONE_TOOLTIP, NONE_WORDS, objectsOfCluster, overviewClusterOf, whereCell } from "./overview-cells";
import { OVERVIEW_GROUPS, panelOf } from "./overview-counts";

import type { ClusterObject, ObjectStatus } from "../status/index";
import type { OverviewCluster } from "./overview-cells";
import type { OverviewObject } from "./overview-counts";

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

  it("wait while the Machines of the namespace load, so that what counts them waits", () => {
    const healthy = named(clustersOf(["healthy"], { pending: ["machines"] }).clusters, "healthy");

    expect(healthy.roles.machines.map((object) => object.read.state)).toEqual(["pending"]);
    expect(whereCell(healthy).pending).toBe(true);
    expect(panelOf("Machine", healthy.roles.machines)).toEqual({ kind: "Machine", state: "pending" });
  });
});

describe("the cell Where (P6)", () => {
  it("says None, with its tooltip, for a Cluster none of whose objects needs a look", () => {
    const cell = whereCell(named(clustersOf(["healthy"]).clusters, "healthy"));

    expect(cell).toMatchObject({ pending: false, text: NONE_WORDS, tooltip: [] });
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

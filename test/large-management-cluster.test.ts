// The large management cluster of the session of the overview (SPEC-0006, P17, "Tests", "A large management cluster"),
// with no cluster: generated from the objects of `healthy`, in a namespace of its own, every copy named apart, every
// owner reference naming an object of the set, the labels of each object naming its own Cluster, and the counters
// adding up to the Machines.

import { describe, expect, it } from "vitest";
import { ownNamespaceProblem } from "../e2e/scripts/commands.mts";
import {
  CLUSTER_WORKERS,
  clusterName,
  LARGE_CLUSTERS,
  largeManagementCluster,
  OVERVIEW_LARGE_NAMESPACE,
} from "../integration/__tests__/large-management-cluster";
import { fixtureSet } from "./fixture-sets";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";

type Fields = Record<string, any>;

const large = largeManagementCluster(fixtureSet("healthy"));

function ofKind(kind: string): KubeObject[] {
  return large.objects.filter((object) => object.kind === kind);
}

// The Cluster of an object of the set, by the name that starts its own: undefined for the ClusterClass and its
// templates, which every Cluster shares.
const NAMED = new Set(large.clusters);

function clusterOfObject(object: KubeObject): string | undefined {
  const match = /^(freelens-capi-overview-\d+)(?:-|$)/.exec(object.metadata.name);

  return match !== null && NAMED.has(match[1]) ? match[1] : undefined;
}

describe("the large management cluster of the session of the overview (SPEC-0006, P17)", () => {
  it("is 200 Clusters of 18 objects each, 2,200 Machines among them, and the ClusterClass of healthy with its templates once, in a namespace of its own", () => {
    expect(large.clusters).toHaveLength(LARGE_CLUSTERS);
    expect(ofKind("Cluster")).toHaveLength(LARGE_CLUSTERS);
    expect(ofKind("Machine")).toHaveLength(LARGE_CLUSTERS * (CLUSTER_WORKERS + 1));
    expect(ofKind("Machine")).toHaveLength(2200);
    expect(ofKind("MachineHealthCheck")).toHaveLength(LARGE_CLUSTERS * 2);
    expect(ofKind("ClusterClass").map((object) => object.metadata.name)).toEqual([large.clusterClass]);
    const perCluster = new Map<string, number>();

    for (const object of large.objects) {
      const own = clusterOfObject(object);

      if (own !== undefined) perCluster.set(own, (perCluster.get(own) ?? 0) + 1);
    }
    expect([...perCluster.keys()].sort()).toEqual([...large.clusters]);
    expect([...new Set(perCluster.values())]).toEqual([18]);
    // No infrastructure machine, no bootstrap config, and none of the templates that a topology cloned.
    expect(ofKind("DevMachine")).toEqual([]);
    expect(ofKind("KubeadmConfig")).toEqual([]);
    expect(
      large.objects.filter((object) => object.kind.endsWith("Template") && clusterOfObject(object) !== undefined),
    ).toEqual([]);
    expect(large.objects.every((object) => object.metadata.namespace === OVERVIEW_LARGE_NAMESPACE)).toBe(true);
    expect(ownNamespaceProblem(OVERVIEW_LARGE_NAMESPACE)).toBeUndefined();
    expect(large.objects.length).toBeLessThan(3700);
  });

  it("names every object apart, and every owner reference an object of the set", () => {
    const keys = large.objects.map((object) => `${object.kind}/${object.metadata.name}`);

    expect(new Set(keys).size).toBe(keys.length);
    for (const object of large.objects) {
      for (const owner of object.metadata.ownerReferences ?? []) {
        expect(keys, `${object.kind} ${object.metadata.name}`).toContain(`${owner.kind}/${owner.name}`);
      }
    }
  });

  it("labels each object with its own Cluster, and names its own objects in its references", () => {
    for (const object of large.objects) {
      const own = clusterOfObject(object);
      const label = object.metadata.labels?.["cluster.x-k8s.io/cluster-name"];

      if (own === undefined) continue;
      if (label !== undefined) expect(label, `${object.kind} ${object.metadata.name}`).toBe(own);
      for (const owner of object.metadata.ownerReferences ?? []) {
        if (owner.kind !== "ClusterClass")
          expect(owner.name.startsWith(own), `${object.kind} ${object.metadata.name}`).toBe(true);
      }
    }
    expect(clusterName(1)).toBe("freelens-capi-overview-001");
    expect(clusterName(LARGE_CLUSTERS)).toBe("freelens-capi-overview-200");
  });

  it("names its own objects in the references inside the spec and the status of each copy, never the Cluster of healthy", () => {
    const original = (fixtureSet("healthy") as Fields[]).find((object) => object.kind === "Cluster")?.metadata.name;

    expect(original).toBeDefined();
    for (const object of large.objects) {
      const own = clusterOfObject(object);
      const fields = object as Fields;

      if (own === undefined) continue;
      expect(JSON.stringify(fields.spec ?? {}), `${object.kind} ${object.metadata.name}`).not.toContain(original);
      expect(JSON.stringify(fields.status ?? {}), `${object.kind} ${object.metadata.name}`).not.toContain(original);
    }

    const [first] = large.clusters;
    const cluster = large.objects.find(
      (object) => object.kind === "Cluster" && object.metadata.name === first,
    ) as Fields;

    expect(cluster.spec.controlPlaneRef.name.startsWith(first)).toBe(true);
    expect(cluster.spec.infrastructureRef.name.startsWith(first)).toBe(true);
    for (const kind of ["MachineDeployment", "MachineSet", "Machine"]) {
      const named = large.objects.filter(
        (object) => object.kind === kind && clusterOfObject(object) === first,
      ) as Fields[];

      expect(named.length, kind).toBeGreaterThan(0);
      expect(
        named.every((object) => object.spec.clusterName === first),
        kind,
      ).toBe(true);
    }
  });

  it("gives the counters of each Cluster its Machines: ten workers and one control plane Machine", () => {
    for (const name of [large.clusters[0], large.clusters[LARGE_CLUSTERS - 1]]) {
      const cluster = large.objects.find((object) => object.kind === "Cluster" && object.metadata.name === name) as
        | Fields
        | undefined;
      const set = large.objects.find((object) => object.kind === "MachineSet" && clusterOfObject(object) === name) as
        | Fields
        | undefined;
      const machines = large.objects.filter((object) => object.kind === "Machine" && clusterOfObject(object) === name);
      const ofSet = machines.filter((machine) =>
        machine.metadata.ownerReferences?.some(
          (owner) => owner.kind === "MachineSet" && owner.name === set?.metadata.name,
        ),
      );

      expect(cluster?.status.workers.replicas, name).toBe(CLUSTER_WORKERS);
      expect(cluster?.status.workers.availableReplicas, name).toBe(CLUSTER_WORKERS);
      expect(set?.spec.replicas, name).toBe(CLUSTER_WORKERS);
      expect(set?.status.availableReplicas, name).toBe(CLUSTER_WORKERS);
      expect(ofSet, name).toHaveLength(CLUSTER_WORKERS);
      expect(machines, name).toHaveLength(CLUSTER_WORKERS + 1);
    }
  });
});

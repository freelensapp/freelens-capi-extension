// The kinds that a list of the Clusters reads, the page of the Clusters and the list of the overview alike, from one
// function (SPEC-0006, P3; SPEC-0004, P1 to P3, P19): the kinds of the context in the order of the page, no kind of the
// Cluster API Operator, which the read of the providers reads for every view (SPEC-0006, P20), and the kinds of a
// provider that the references of the rows name, each store once.

import { beforeEach, describe, expect, it } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { DEFINITIONS, DEV_CLUSTERS, serve } from "../../../test/host-stores";
import { DefinitionReads } from "./definitions";
import { pageKinds } from "./page-stores";

import type { PageStore } from "./page-stores";

type Stores = ReturnType<typeof serve>;

let stores: Stores;

// A Cluster whose references name a KubeadmControlPlane and a DevCluster, as those of the fixtures do.
const cluster = {
  spec: {
    controlPlaneRef: { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KubeadmControlPlane", name: "cp" },
    infrastructureRef: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevCluster", name: "infra" },
  },
};

beforeEach(() => {
  host.reset();
  stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);
});

function kindsOf(items: readonly { readonly spec?: unknown }[]) {
  return pageKinds(items, stores.clusters as unknown as PageStore, new DefinitionReads());
}

describe("the kinds of a list of the Clusters", () => {
  it("are the kinds of the context in the order of the page, and no kind of the operator, whose API the host registered", () => {
    const kinds = kindsOf([]);

    expect(kinds.readKinds.map((kind) => kind.kind)).toEqual([
      "Machine",
      "MachineSet",
      "MachineDeployment",
      "MachinePool",
      "KubeadmControlPlane",
      "MachineHealthCheck",
      "ClusterClass",
    ]);
    expect(kinds.stores).not.toContain(stores.coreProviders);
    expect(kinds.stores[0]).toBe(stores.clusters);
    expect(kinds.referenceIds).toEqual([]);
  });

  it("add the kinds of a provider that the references of the rows name, each store once", () => {
    const kinds = kindsOf([cluster, cluster]);

    expect(kinds.referenceIds).toEqual([
      "controlplane.cluster.x-k8s.io/KubeadmControlPlane",
      "infrastructure.cluster.x-k8s.io/DevCluster",
    ]);
    expect([...kinds.controlPlanes.keys()]).toEqual(["controlplane.cluster.x-k8s.io/KubeadmControlPlane"]);
    expect(kinds.controlPlanes.get("controlplane.cluster.x-k8s.io/KubeadmControlPlane")?.store).toBe(
      stores.kubeadmControlPlanes,
    );
    expect(kinds.infrastructures.get("infrastructure.cluster.x-k8s.io/DevCluster")?.store).toBe(stores.devClusters);
    expect(kinds.stores.filter((store) => store === (stores.kubeadmControlPlanes as unknown))).toHaveLength(1);
    expect(kinds.stores).toHaveLength(9);
  });
});

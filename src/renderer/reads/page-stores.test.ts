// The kinds that a list of the Clusters reads, the page of the Clusters and the list of the overview alike, from one
// function (SPEC-0006, P3; SPEC-0004, P1 to P3, P19): the kinds of the context in the order of the page, no kind of the
// Cluster API Operator, which the read of the providers reads for every view (SPEC-0006, P20), and the kinds of a
// provider that the references of the rows name, each store once.

import { beforeEach, describe, expect, it } from "vitest";
import { fixtureSet, ofKind } from "../../../test/fixture-sets";
import { host } from "../../../test/freelens-extensions";
import { DEFINITIONS, DEV_CLUSTERS, DEV_DEFINITIONS, FakeStore, serve, TREE_APIS } from "../../../test/host-stores";
import { DefinitionReads } from "./definitions";
import { machinePageKinds, pageKinds } from "./page-stores";

import type { KubeObjectData } from "../../common/status/index";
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

// The kinds that the page of the Machines reads beside its rows (SPEC-0008, "The reads", P8; SPEC-0004, P3): the
// Clusters, the MachineHealthChecks and the kinds of bootstrap object and of infrastructure machine that the listed
// Machines name, each store once, no owner kind in the first pull request.
describe("the kinds of the list of the Machines", () => {
  it("are the Clusters, the MachineHealthChecks and the kinds of P8 that the rows name, each store once, the referenceIds sorted, none for a kind the host did not register", () => {
    const machines = ofKind<KubeObjectData>(fixtureSet("healthy"), "Machine");
    const kubeadmConfigs = new FakeStore(TREE_APIS.kubeadmConfigs);
    const devMachines = new FakeStore(TREE_APIS.devMachines);

    host.reset();
    stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS]);
    host.registerApi(TREE_APIS.kubeadmConfigs, kubeadmConfigs);
    host.registerApi(TREE_APIS.devMachines, devMachines);

    const kinds = machinePageKinds(machines, stores.machines as unknown as PageStore, new DefinitionReads());

    expect(kinds.referenceIds).toEqual([
      "bootstrap.cluster.x-k8s.io/KubeadmConfig",
      "infrastructure.cluster.x-k8s.io/DevMachine",
    ]);
    expect(kinds.readKinds.map((kind) => kind.kind)).toEqual([
      "Cluster",
      "MachineHealthCheck",
      "DevMachine",
      "KubeadmConfig",
    ]);
    expect(kinds.clusters.feeds).toBe("clusters");
    expect(kinds.clusters.store).toBe(stores.clusters);
    expect(kinds.healthChecks.store).toBe(stores.healthChecks);
    // The DevMachine resolves through the definition of the development provider; the KubeadmConfig has none in the
    // store of definitions of the stub, so its store waits for the GET of its definition (SPEC-0004, P3).
    expect(kinds.objects.get("infrastructure.cluster.x-k8s.io/DevMachine")?.store).toBe(devMachines);
    expect(kinds.objects.get("bootstrap.cluster.x-k8s.io/KubeadmConfig")?.store).toBeUndefined();
    expect(kinds.stores[0]).toBe(stores.machines);
    expect(kinds.stores).toEqual([stores.machines, stores.clusters, stores.healthChecks, devMachines]);
    expect(kinds.stores).not.toContain(stores.machineSets);
    expect(kinds.stores).not.toContain(stores.kubeadmControlPlanes);
  });
});

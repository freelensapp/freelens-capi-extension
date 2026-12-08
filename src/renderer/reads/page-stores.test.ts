// The kinds that a list of the Clusters reads, the page of the Clusters and the list of the overview alike, from one
// function (SPEC-0006, P3; SPEC-0004, P1 to P3, P19): the kinds of the context in the order of the page, no kind of the
// Cluster API Operator, which the read of the providers reads for every view (SPEC-0006, P20), and the kinds of a
// provider that the references of the rows name, each store once.

import { beforeEach, describe, expect, it } from "vitest";
import { fixtureSet, ofKind } from "../../../test/fixture-sets";
import { host } from "../../../test/freelens-extensions";
import {
  DEFINITIONS,
  DEV_CLUSTERS,
  DEV_DEFINITIONS,
  FakeStore,
  KAMAJI_CONTROL_PLANES,
  serve,
  TREE_APIS,
} from "../../../test/host-stores";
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

// The kinds that the page of the Machines reads beside its rows (SPEC-0008, "What the view reads", "The reads", P8;
// SPEC-0004, P3, P19): the Clusters, the MachineHealthChecks, the three owner kinds, the kinds of control plane that the
// Clusters read name, and the kinds of bootstrap object and of infrastructure machine that the listed Machines name,
// each store once.
describe("the kinds of the list of the Machines", () => {
  const KUBEADM = "controlplane.cluster.x-k8s.io/KubeadmControlPlane";
  const KAMAJI = "controlplane.cluster.x-k8s.io/KamajiControlPlane";
  const DEV_MACHINE = "infrastructure.cluster.x-k8s.io/DevMachine";
  const KUBEADM_CONFIG = "bootstrap.cluster.x-k8s.io/KubeadmConfig";

  // The host of a cluster that serves the kinds of the development provider and the KamajiControlPlanes too, with their
  // definitions; the definition of the KubeadmConfigs is not in its store of definitions.
  function serveMachines() {
    const provider = {
      kubeadmConfigs: new FakeStore(TREE_APIS.kubeadmConfigs),
      devMachines: new FakeStore(TREE_APIS.devMachines),
      kamajiControlPlanes: new FakeStore(TREE_APIS.kamajiControlPlanes),
    };

    host.reset();
    stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS, KAMAJI_CONTROL_PLANES]);
    host.registerApi(TREE_APIS.kubeadmConfigs, provider.kubeadmConfigs);
    host.registerApi(TREE_APIS.devMachines, provider.devMachines);
    host.registerApi(TREE_APIS.kamajiControlPlanes, provider.kamajiControlPlanes);
    return provider;
  }

  function ofSets(kind: string, states: readonly string[]): KubeObjectData[] {
    return states.flatMap((state) => ofKind<KubeObjectData>(fixtureSet(state), kind));
  }

  it("are the Clusters, the MachineHealthChecks, the three owner kinds, the control planes that the Clusters read name and the kinds of P8 that the rows name, each store once, the referenceIds sorted, none for a kind the host did not register", () => {
    const provider = serveMachines();
    const states = ["healthy", "kamaji-healthy"];
    const kinds = machinePageKinds(
      ofSets("Machine", states),
      ofSets("Cluster", states),
      stores.machines as unknown as PageStore,
      new DefinitionReads(),
    );

    expect(kinds.referenceIds).toEqual([KUBEADM_CONFIG, KAMAJI, KUBEADM, DEV_MACHINE]);
    expect(kinds.readKinds.map((kind) => kind.kind)).toEqual([
      "Cluster",
      "MachineHealthCheck",
      "MachineSet",
      "MachineDeployment",
      "MachinePool",
      "KubeadmControlPlane",
      "KamajiControlPlane",
      "DevMachine",
      "KubeadmConfig",
    ]);
    expect(kinds.clusters.feeds).toBe("clusters");
    expect(kinds.clusters.store).toBe(stores.clusters);
    expect(kinds.healthChecks.store).toBe(stores.healthChecks);
    // The owner kinds, through their models, with what they feed on this page: the section Place, and no model.
    expect(kinds.owners.machineSets).toMatchObject({
      kind: "MachineSet",
      noun: "MachineSets",
      feeds: "machine-owners",
    });
    expect(kinds.owners.machineSets.store).toBe(stores.machineSets);
    // No Machine is owned by a MachineDeployment, so the kind feeds no section of the details.
    expect(kinds.owners.machineDeployments).toMatchObject({ kind: "MachineDeployment", feeds: "machine-no-section" });
    expect(kinds.owners.machineDeployments.store).toBe(stores.machineDeployments);
    expect(kinds.owners.machinePools).toMatchObject({ kind: "MachinePool", feeds: "machine-owners" });
    expect(kinds.owners.machinePools.store).toBe(stores.machinePools);
    // The control planes that the Clusters read name, each at the version of its contract: the KubeadmControlPlane of
    // `healthy` at v1beta2, the store of the host for it, and the KamajiControlPlane of `kamaji-healthy` at v1alpha2.
    expect([...kinds.controlPlanes.keys()]).toEqual([KUBEADM, KAMAJI]);
    expect(kinds.controlPlanes.get(KUBEADM)).toMatchObject({ feeds: "machine-control-planes" });
    expect(kinds.controlPlanes.get(KUBEADM)?.store).toBe(stores.kubeadmControlPlanes);
    expect(kinds.controlPlanes.get(KUBEADM)?.resolution).toMatchObject({
      state: "resolved",
      apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
    });
    expect(kinds.controlPlanes.get(KAMAJI)).toMatchObject({ feeds: "machine-control-planes" });
    expect(kinds.controlPlanes.get(KAMAJI)?.store).toBe(provider.kamajiControlPlanes);
    expect(kinds.controlPlanes.get(KAMAJI)?.resolution).toMatchObject({
      state: "resolved",
      apiVersion: "controlplane.cluster.x-k8s.io/v1alpha2",
    });
    // The DevMachine resolves through the definition of the development provider; the KubeadmConfig has none in the
    // store of definitions of the stub, so it has no store: the cluster serves no such kind (SPEC-0004, P3).
    expect(kinds.objects.get(DEV_MACHINE)?.store).toBe(provider.devMachines);
    expect(kinds.objects.get(DEV_MACHINE)?.feeds).toBe("machine-objects");
    expect(kinds.objects.get(KUBEADM_CONFIG)?.store).toBeUndefined();
    // Each store once, in the order of the page: the rows, then the kinds in the order in which the page names them.
    expect(kinds.stores).toEqual([
      stores.machines,
      stores.clusters,
      stores.healthChecks,
      stores.machineSets,
      stores.machineDeployments,
      stores.machinePools,
      stores.kubeadmControlPlanes,
      provider.kamajiControlPlanes,
      provider.devMachines,
    ]);
    expect(new Set(kinds.stores).size).toBe(kinds.stores.length);
    // No kind of the list of the Clusters that no section of a Machine reads, and no kind of the operator.
    expect(kinds.stores).not.toContain(stores.clusterClasses);
    expect(kinds.stores).not.toContain(stores.coreProviders);
    expect(kinds.stores).not.toContain(stores.devClusters);
  });

  it("read no kind of control plane while no Cluster is read, and none for an owner kind that the cluster does not serve", () => {
    // A cluster that serves the Machines and the Clusters alone.
    host.reset();
    stores = serve(["clusters", "machines"], [...DEFINITIONS, ...DEV_DEFINITIONS]);

    const kinds = machinePageKinds(
      ofSets("Machine", ["healthy"]),
      [],
      stores.machines as unknown as PageStore,
      new DefinitionReads(),
    );

    expect([...kinds.controlPlanes.keys()]).toEqual([]);
    expect(kinds.referenceIds).toEqual([KUBEADM_CONFIG, DEV_MACHINE]);
    expect(kinds.owners.machineSets.store).toBeUndefined();
    expect(kinds.owners.machineDeployments.store).toBeUndefined();
    expect(kinds.owners.machinePools.store).toBeUndefined();
    expect(kinds.healthChecks.store).toBeUndefined();
    // The kinds are still named, so that the context says them as not served, and the stores are those that exist.
    expect(kinds.readKinds.map((kind) => kind.kind)).toEqual([
      "Cluster",
      "MachineHealthCheck",
      "MachineSet",
      "MachineDeployment",
      "MachinePool",
      "DevMachine",
      "KubeadmConfig",
    ]);
    expect(kinds.stores).toEqual([stores.machines, stores.clusters]);
  });
});

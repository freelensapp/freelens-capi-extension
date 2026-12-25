// The kinds that a list of the Clusters reads, the page of the Clusters and the list of the overview alike, from one
// function (SPEC-0006, P3; SPEC-0004, P1 to P3, P19): the kinds of the context in the order of the page, no kind of the
// Cluster API Operator, which the read of the providers reads for every view (SPEC-0006, P20), and the kinds of a
// provider that the references of the rows name, each store once.

import { runInAction } from "mobx";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { host } from "../../../test/freelens-extensions";
import {
  APIS,
  DEFINITIONS,
  DEV_CLUSTERS,
  DEV_DEFINITIONS,
  definition,
  FakeStore,
  KAMAJI_CONTROL_PLANES,
  OLDER_KUBEADM_CONTROL_PLANES_API,
  OTHER_BOOTSTRAP_API,
  OTHER_BOOTSTRAP_DEFINITION,
  OTHER_CONTROL_PLANE_API,
  OTHER_CONTROL_PLANE_DEFINITION,
  serve,
  TREE_APIS,
} from "../../../test/host-stores";
import { resolveReference } from "../../common/views/references";
import { DefinitionReads } from "./definitions";
import {
  controlPlanePageKinds,
  machinePageKinds,
  machinePoolPageKinds,
  machinePoolsKind,
  pageKinds,
} from "./page-stores";

import type { ApiName } from "../../../test/host-stores";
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
// each store once, but the KubeadmConfig, which the details open in the tree with no read of it (decided by the
// maintainer on 2026-12-08).
describe("the kinds of the list of the Machines", () => {
  const KUBEADM = "controlplane.cluster.x-k8s.io/KubeadmControlPlane";
  const KAMAJI = "controlplane.cluster.x-k8s.io/KamajiControlPlane";
  const DEV_MACHINE = "infrastructure.cluster.x-k8s.io/DevMachine";
  const KUBEADM_CONFIG = "bootstrap.cluster.x-k8s.io/KubeadmConfig";

  // The definition of the KubeadmConfigs, with the labels of the release, so that the kind resolves and has a store:
  // the page reads it all the same for no Machine (decided by the maintainer on 2026-12-08).
  const KUBEADM_CONFIGS = definition(
    "kubeadmconfigs.bootstrap.cluster.x-k8s.io",
    "bootstrap.cluster.x-k8s.io",
    "KubeadmConfig",
    {
      "cluster.x-k8s.io/v1beta1": "v1beta1",
      "cluster.x-k8s.io/v1beta2": "v1beta2",
      "cluster.x-k8s.io/provider": "bootstrap-kubeadm",
    },
  );

  // The host of a cluster that serves the kinds of the development provider, the KamajiControlPlanes and the
  // KubeadmConfigs too, with their definitions.
  function serveMachines() {
    const provider = {
      kubeadmConfigs: new FakeStore(TREE_APIS.kubeadmConfigs),
      devMachines: new FakeStore(TREE_APIS.devMachines),
      kamajiControlPlanes: new FakeStore(TREE_APIS.kamajiControlPlanes),
    };

    host.reset();
    stores = serve(undefined, [
      ...DEFINITIONS,
      DEV_CLUSTERS,
      ...DEV_DEFINITIONS,
      KAMAJI_CONTROL_PLANES,
      KUBEADM_CONFIGS,
    ]);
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

    // No KubeadmConfig, whose definition the cluster holds: no definition read, no list and no watch of the kind.
    expect(kinds.referenceIds).toEqual([KAMAJI, KUBEADM, DEV_MACHINE]);
    expect(kinds.readKinds.map((kind) => kind.kind)).toEqual([
      "Cluster",
      "MachineHealthCheck",
      "MachineSet",
      "MachineDeployment",
      "MachinePool",
      "KubeadmControlPlane",
      "KamajiControlPlane",
      "DevMachine",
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
    // The DevMachine resolves through the definition of the development provider; the KubeadmConfig is no kind of the
    // page, though its definition resolves and the host has its store.
    expect(kinds.objects.get(DEV_MACHINE)?.store).toBe(provider.devMachines);
    expect(kinds.objects.get(DEV_MACHINE)?.feeds).toBe("machine-objects");
    expect([...kinds.objects.keys()]).toEqual([DEV_MACHINE]);
    expect(kinds.stores).not.toContain(provider.kubeadmConfigs);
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

  it("read the bootstrap object of another provider that a Machine names, through its definition read by its name, as every kind of P8 but the KubeadmConfig", () => {
    const DEV_CONFIG = "bootstrap.dev.example/DevConfig";

    serveMachines();
    stores = serve(undefined, [
      ...DEFINITIONS,
      DEV_CLUSTERS,
      ...DEV_DEFINITIONS,
      KAMAJI_CONTROL_PLANES,
      KUBEADM_CONFIGS,
      definition("devconfigs.bootstrap.dev.example", "bootstrap.dev.example", "DevConfig", {
        "cluster.x-k8s.io/v1beta2": "v1beta2",
      }),
    ]);

    const machines = ofSets("Machine", ["healthy"]).map((machine, index) =>
      index === 0
        ? {
            ...machine,
            spec: {
              ...(machine.spec as object),
              bootstrap: { configRef: { apiGroup: "bootstrap.dev.example", kind: "DevConfig", name: "m" } },
            },
          }
        : machine,
    );
    const definitions = new DefinitionReads();
    const kinds = machinePageKinds(machines, [], stores.machines as unknown as PageStore, definitions);

    expect(kinds.referenceIds).toEqual([DEV_CONFIG, DEV_MACHINE]);
    expect([...kinds.objects.keys()]).toEqual([DEV_MACHINE, DEV_CONFIG]);
    expect(kinds.objects.get(DEV_CONFIG)?.feeds).toBe("machine-objects");
    expect(kinds.objects.get(DEV_CONFIG)?.resolution).toMatchObject({
      state: "resolved",
      apiVersion: "bootstrap.dev.example/v1beta2",
    });
    expect(kinds.readKinds.map((kind) => kind.kind)).toContain("DevConfig");
    expect(kinds.readKinds.map((kind) => kind.kind)).not.toContain("KubeadmConfig");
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
    expect(kinds.referenceIds).toEqual([DEV_MACHINE]);
    expect(kinds.objects.has(KUBEADM_CONFIG)).toBe(false);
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
    ]);
    expect(kinds.stores).toEqual([stores.machines, stores.clusters]);
  });
});

describe("the kinds of the list of the MachinePools (SPEC-0010, What the view reads, The reads, P11)", () => {
  const DEV_POOL = "infrastructure.cluster.x-k8s.io/DevMachinePool";
  const KUBEADM_CONFIG = "bootstrap.cluster.x-k8s.io/KubeadmConfig";
  const OTHER_CONFIG = "bootstrap.cluster.x-k8s.io/ExampleConfig";

  // The definition of the KubeadmConfigs, with the labels of the release, so that the kind resolves and has a store:
  // the page reads it all the same for no pool (P11; decided by the maintainer on 2026-12-08).
  const KUBEADM_CONFIGS = definition(
    "kubeadmconfigs.bootstrap.cluster.x-k8s.io",
    "bootstrap.cluster.x-k8s.io",
    "KubeadmConfig",
    {
      "cluster.x-k8s.io/v1beta1": "v1beta1",
      "cluster.x-k8s.io/v1beta2": "v1beta2",
      "cluster.x-k8s.io/provider": "bootstrap-kubeadm",
    },
  );

  // The host of a cluster that serves the infrastructure pools of the development provider, the KubeadmConfigs and a
  // bootstrap config of another provider too, with their definitions.
  function servePools(definitions = [...DEFINITIONS, ...DEV_DEFINITIONS, KUBEADM_CONFIGS, OTHER_BOOTSTRAP_DEFINITION]) {
    const provider = {
      kubeadmConfigs: new FakeStore(TREE_APIS.kubeadmConfigs),
      devMachinePools: new FakeStore(TREE_APIS.devMachinePools),
      others: new FakeStore(OTHER_BOOTSTRAP_API),
    };

    host.reset();
    stores = serve(undefined, definitions);
    host.registerApi(TREE_APIS.kubeadmConfigs, provider.kubeadmConfigs);
    host.registerApi(TREE_APIS.devMachinePools, provider.devMachinePools);
    host.registerApi(OTHER_BOOTSTRAP_API, provider.others);
    return provider;
  }

  function pools(): KubeObjectData[] {
    return ["machine-pools", "machine-pool-without-machines"].flatMap((state) =>
      ofKind<KubeObjectData>(fixtureSet(state), "MachinePool"),
    );
  }

  it("are the Clusters, the Machines, the MachineHealthChecks and the infrastructure pools that the pools name, at the version of their contract, each store once, with what each feeds, and no kind and no store of the KubeadmConfig that each pool names", () => {
    const provider = servePools();
    const kinds = machinePoolPageKinds(pools(), stores.machinePools as unknown as PageStore, new DefinitionReads());

    expect(kinds.readKinds.map((kind) => [kind.kind, kind.feeds])).toEqual([
      ["Cluster", "pool-clusters"],
      ["Machine", "pool-machines"],
      ["MachineHealthCheck", "health-checks"],
      ["DevMachinePool", "pool-objects"],
    ]);
    expect(kinds.clusters.store).toBe(stores.clusters);
    expect(kinds.machines.store).toBe(stores.machines);
    expect(kinds.healthChecks.store).toBe(stores.healthChecks);
    expect(kinds.referenceIds).toEqual([DEV_POOL]);
    expect([...kinds.objects.keys()]).toEqual([DEV_POOL]);
    expect(kinds.objects.get(DEV_POOL)?.store).toBe(provider.devMachinePools);
    expect(kinds.objects.get(DEV_POOL)?.resolution).toMatchObject({
      state: "resolved",
      apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
    });
    // The two pools each name a KubeadmConfig, whose definition resolves and whose store the host has: no kind of the
    // page all the same (P11).
    expect(kinds.objects.has(KUBEADM_CONFIG)).toBe(false);
    expect(kinds.stores).not.toContain(provider.kubeadmConfigs);
    // Each store once, in the order of the page: the rows, then the kinds in the order in which the page names them.
    expect(kinds.stores).toEqual([
      stores.machinePools,
      stores.clusters,
      stores.machines,
      stores.healthChecks,
      provider.devMachinePools,
    ]);
    // No kind that no rule of the model of a pool reads, and no kind of the operator.
    expect(kinds.stores).not.toContain(stores.machineSets);
    expect(kinds.stores).not.toContain(stores.machineDeployments);
    expect(kinds.stores).not.toContain(stores.kubeadmControlPlanes);
    expect(kinds.stores).not.toContain(stores.clusterClasses);
    expect(kinds.stores).not.toContain(stores.coreProviders);
    expect(machinePoolsKind(stores.machinePools as unknown as PageStore)).toMatchObject({
      kind: "MachinePool",
      noun: "MachinePools",
      feeds: "rows",
      group: "cluster.x-k8s.io",
      resource: "machinepools",
    });
  });

  it("make no kind and no store of the bootstrap config of another provider that a pool names, whose definition resolves and whose store the host has, and ask for no definition of it (SPEC-0010, Pull requests, 1)", () => {
    const provider = servePools();
    const items = pools().map((pool, index) => {
      if (index !== 0) return pool;

      const copy = structuredClone(pool) as unknown as {
        spec: { template: { spec: { bootstrap: { configRef: object } } } };
      };

      copy.spec.template.spec.bootstrap.configRef = {
        apiGroup: "bootstrap.cluster.x-k8s.io",
        kind: "ExampleConfig",
        name: "example",
      };
      return copy as unknown as KubeObjectData;
    });
    const kinds = machinePoolPageKinds(items, stores.machinePools as unknown as PageStore, new DefinitionReads());

    // No cell of the list reads a bootstrap config: the page lists and watches none, and its notices name none.
    expect(kinds.referenceIds).toEqual([DEV_POOL]);
    expect([...kinds.objects.keys()]).toEqual([DEV_POOL]);
    expect(kinds.objects.has(OTHER_CONFIG)).toBe(false);
    expect(kinds.readKinds.map((kind) => kind.kind)).toEqual([
      "Cluster",
      "Machine",
      "MachineHealthCheck",
      "DevMachinePool",
    ]);
    expect(kinds.stores).not.toContain(provider.others);
    expect(kinds.stores).not.toContain(provider.kubeadmConfigs);
  });

  it("give a kind whose definition is pending, or names no version of the contract, no store, and keep its resolution", () => {
    // The store of definitions has not answered yet: the kind is pending.
    servePools();
    runInAction(() => {
      host.crdStore.isLoaded = false;
      host.crdStore.items = [];
    });

    const pending = machinePoolPageKinds(pools(), stores.machinePools as unknown as PageStore, new DefinitionReads());

    expect(pending.objects.get(DEV_POOL)?.store).toBeUndefined();
    expect(pending.objects.get(DEV_POOL)?.resolution).toMatchObject({ state: "pending" });
    expect(pending.stores).toEqual([stores.machinePools, stores.clusters, stores.machines, stores.healthChecks]);

    // A definition with no contract label names no version that the extension knows.
    servePools([
      ...DEFINITIONS,
      definition(
        "devmachinepools.infrastructure.cluster.x-k8s.io",
        "infrastructure.cluster.x-k8s.io",
        "DevMachinePool",
      ),
    ]);

    const unknown = machinePoolPageKinds(pools(), stores.machinePools as unknown as PageStore, new DefinitionReads());

    expect(unknown.objects.get(DEV_POOL)?.store).toBeUndefined();
    expect(unknown.objects.get(DEV_POOL)?.resolution).toMatchObject({ state: "unresolved" });
    expect(unknown.referenceIds).toEqual([DEV_POOL]);
  });
});

// The kinds that the page of the control planes reads (SPEC-0011, P1, "What the view reads", "The reads"): the Clusters,
// whose store is that of the layout, the KubeadmControlPlanes through their model, the control planes of the other
// providers that the Clusters name, each at the version of its contract, the Machines and the MachineHealthChecks.
describe("the kinds of the list of the control planes (SPEC-0011, What the view reads, The reads, P1)", () => {
  const KUBEADM = "controlplane.cluster.x-k8s.io/KubeadmControlPlane";
  const KAMAJI = "controlplane.cluster.x-k8s.io/KamajiControlPlane";
  const OTHER = "controlplane.dev.example/ExampleControlPlane";
  const NAMES = Object.keys(APIS) as ApiName[];

  // The host of a cluster that serves two more kinds of control plane, that of Kamaji and one at the contract
  // `v1beta1`, with their definitions, and, to see that the page reads none of them, the KubeadmConfigs, their
  // templates and the KubeadmControlPlaneTemplates.
  function serveControlPlanes(names: readonly ApiName[] = NAMES) {
    const templatesApi = {
      ...APIS.kubeadmControlPlanes,
      kind: "KubeadmControlPlaneTemplate",
      apiBase: `${APIS.kubeadmControlPlanes.apiBase.replace("kubeadmcontrolplanes", "kubeadmcontrolplanetemplates")}`,
    };
    const provider = {
      kamajiControlPlanes: new FakeStore(TREE_APIS.kamajiControlPlanes),
      others: new FakeStore(OTHER_CONTROL_PLANE_API),
      kubeadmConfigs: new FakeStore(TREE_APIS.kubeadmConfigs),
      kubeadmConfigTemplates: new FakeStore(TREE_APIS.kubeadmConfigTemplates),
      controlPlaneTemplates: new FakeStore(templatesApi),
    };

    host.reset();
    stores = serve(names, [...DEFINITIONS, DEV_CLUSTERS, KAMAJI_CONTROL_PLANES, OTHER_CONTROL_PLANE_DEFINITION]);
    for (const store of Object.values(provider)) host.registerApi(store.api, store);
    return provider;
  }

  // A Cluster that names a control plane.
  function naming(apiGroup: string, kind: string, name: string): KubeObjectData {
    return {
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Cluster",
      metadata: { name, namespace: "default" },
      spec: { controlPlaneRef: { apiGroup, kind, name } },
    } as KubeObjectData;
  }

  function kindsFor(clusterItems: readonly KubeObjectData[], definitions = new DefinitionReads()) {
    return controlPlanePageKinds(clusterItems, stores.clusters as unknown as PageStore, definitions);
  }

  function clustersOf(...states: readonly string[]): KubeObjectData[] {
    return states.flatMap((state) => ofKind<KubeObjectData>(fixtureSet(state), "Cluster"));
  }

  it("are the Clusters, the KubeadmControlPlanes, the control planes of the other providers that the Clusters name, the Machines and the MachineHealthChecks, with what each feeds, the store of the Clusters first and each store once", () => {
    const provider = serveControlPlanes();
    // Two Clusters name a KubeadmControlPlane, and two a KamajiControlPlane: each kind once.
    const kinds = kindsFor(clustersOf("healthy", "paused", "kamaji-healthy", "kamaji-upgrading"));

    expect(kinds.readKinds.map((kind) => [kind.kind, kind.noun, kind.feeds])).toEqual([
      ["Cluster", "Clusters", "control-plane-clusters"],
      ["KubeadmControlPlane", "KubeadmControlPlanes", "kubeadm-control-planes"],
      ["KamajiControlPlane", "KamajiControlPlane objects", "provider-control-planes"],
      ["Machine", "Machines", "machines"],
      ["MachineHealthCheck", "MachineHealthChecks", "health-checks"],
    ]);
    expect([kinds.clusters.store, kinds.machines.store, kinds.healthChecks.store]).toEqual([
      stores.clusters,
      stores.machines,
      stores.healthChecks,
    ]);
    expect(kinds.stores).toEqual([
      stores.clusters,
      stores.kubeadmControlPlanes,
      provider.kamajiControlPlanes,
      stores.machines,
      stores.healthChecks,
    ]);
    // The kind of another provider at the version of its contract, `v1alpha2` for a KamajiControlPlane (SPEC-0028, K2).
    expect([...kinds.controlPlanes.keys()]).toEqual([KUBEADM, KAMAJI]);
    expect(kinds.controlPlanes.get(KAMAJI)?.store).toBe(provider.kamajiControlPlanes);
    expect(kinds.controlPlanes.get(KAMAJI)?.resolution).toMatchObject({
      state: "resolved",
      apiVersion: "controlplane.cluster.x-k8s.io/v1alpha2",
      contract: "v1beta2",
      provider: "control-plane-kamaji",
    });
  });

  it("hold the KubeadmControlPlanes with no Cluster that names one, first of the control planes, resolved with no read of their definition", () => {
    serveControlPlanes();

    const definitions = new DefinitionReads();
    const asked = vi.spyOn(definitions, "readOf");
    const none = kindsFor([], definitions);

    expect([...none.controlPlanes.keys()]).toEqual([KUBEADM]);
    expect(none.controlPlanes.get(KUBEADM)?.store).toBe(stores.kubeadmControlPlanes);
    expect(none.referenceIds).toEqual([]);

    // Named after another kind, it stays first, and no definition of it is asked for: neither from the store of
    // definitions nor, by `referenceIds`, with a GET.
    const named = kindsFor([...clustersOf("kamaji-healthy"), ...clustersOf("healthy")], definitions);

    expect([...named.controlPlanes.keys()]).toEqual([KUBEADM, KAMAJI]);
    expect(named.referenceIds).toEqual([KAMAJI]);
    expect(asked.mock.calls).toEqual([["controlplane.cluster.x-k8s.io", "KamajiControlPlane"]]);
    // What the page knows of the kind is what its definition says, with the labels of the release, so that a Cluster of
    // its page and this page give the status model the same context.
    expect(named.controlPlanes.get(KUBEADM)?.resolution).toEqual({
      ...resolveReference(
        { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KubeadmControlPlane", name: "" },
        new DefinitionReads().readOf("controlplane.cluster.x-k8s.io", "KubeadmControlPlane"),
      ),
      state: "resolved",
    });
  });

  it("read a kind at the contract v1beta1 at the version that its label gives, and sort the kinds whose definitions the page asks for", () => {
    const provider = serveControlPlanes();
    const clusters = [
      naming("controlplane.dev.example", "ExampleControlPlane", "one"),
      naming("controlplane.dev.example", "ExampleControlPlane", "two"),
      naming("controlplane.cluster.x-k8s.io", "KamajiControlPlane", "three"),
    ];
    const kinds = kindsFor(clusters);

    expect([...kinds.controlPlanes.keys()]).toEqual([KUBEADM, OTHER, KAMAJI]);
    expect(kinds.controlPlanes.get(OTHER)?.store).toBe(provider.others);
    expect(kinds.controlPlanes.get(OTHER)).toMatchObject({
      group: "controlplane.dev.example",
      resource: "examplecontrolplanes",
      resolution: {
        state: "resolved",
        apiVersion: "controlplane.dev.example/v1alpha3",
        contract: "v1beta1",
        provider: "control-plane-example",
      },
    });
    expect(kinds.referenceIds).toEqual([KAMAJI, OTHER]);
    expect(kinds.stores.filter((store) => store === (provider.others as unknown))).toHaveLength(1);
  });

  it("keep a kind whose definition is pending, or that the cluster does not serve, with its resolution and no store", () => {
    serveControlPlanes();
    runInAction(() => {
      host.crdStore.isLoaded = false;
      host.crdStore.items = [];
    });

    const pending = kindsFor(clustersOf("kamaji-healthy"));

    expect(pending.controlPlanes.get(KAMAJI)?.store).toBeUndefined();
    expect(pending.controlPlanes.get(KAMAJI)?.resolution).toMatchObject({ state: "pending" });
    // The KubeadmControlPlanes wait for no definition.
    expect(pending.controlPlanes.get(KUBEADM)?.resolution).toMatchObject({ state: "resolved" });
    expect(pending.stores).toEqual([
      stores.clusters,
      stores.kubeadmControlPlanes,
      stores.machines,
      stores.healthChecks,
    ]);

    serveControlPlanes();

    const unknown = kindsFor([naming("controlplane.dev.example", "AbsentControlPlane", "one")]);

    expect(unknown.controlPlanes.get("controlplane.dev.example/AbsentControlPlane")).toMatchObject({
      store: undefined,
      resolution: { state: "unresolved", reason: "not-served" },
    });
  });

  it("have no store of the KubeadmControlPlanes that the cluster serves at v1beta1 alone, whose store the host has", () => {
    const older = new FakeStore(OLDER_KUBEADM_CONTROL_PLANES_API);

    serveControlPlanes(NAMES.filter((name) => name !== "kubeadmControlPlanes"));
    host.registerApi(OLDER_KUBEADM_CONTROL_PLANES_API, older);

    const kinds = kindsFor(clustersOf("healthy"));

    expect(kinds.controlPlanes.get(KUBEADM)?.store).toBeUndefined();
    expect(kinds.stores).toEqual([stores.clusters, stores.machines, stores.healthChecks]);
    expect(kinds.stores).not.toContain(older);
    expect(kinds.referenceIds).toEqual([]);
  });

  it("name no KubeadmConfig, no KubeadmConfigTemplate and no KubeadmControlPlaneTemplate, and no kind that no rule of a control plane reads, with every set of the fixtures", () => {
    const provider = serveControlPlanes();
    const kinds = kindsFor(clustersOf(...STATES));

    expect(kinds.readKinds.map((kind) => kind.kind)).toEqual([
      "Cluster",
      "KubeadmControlPlane",
      "KamajiControlPlane",
      "Machine",
      "MachineHealthCheck",
    ]);
    for (const store of [
      provider.kubeadmConfigs,
      provider.kubeadmConfigTemplates,
      provider.controlPlaneTemplates,
      stores.machineSets,
      stores.machineDeployments,
      stores.machinePools,
      stores.clusterClasses,
      stores.coreProviders,
      stores.devClusters,
    ]) {
      expect(store).toBeDefined();
      expect(kinds.stores).not.toContain(store);
    }
  });

  // The API server takes a Cluster that names either, since nothing of it checks the kind of the reference.
  it.each([
    { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KubeadmControlPlaneTemplate" },
    { apiGroup: "bootstrap.cluster.x-k8s.io", kind: "KubeadmConfig" },
  ])(
    "leave out the $kind that a Cluster names as its control plane, with no store and no read of its definition",
    ({ apiGroup, kind }) => {
      const provider = serveControlPlanes();
      const definitions = new DefinitionReads();
      const asked = vi.spyOn(definitions, "readOf");
      const kinds = kindsFor([naming(apiGroup, kind, "one"), ...clustersOf("kamaji-healthy")], definitions);

      expect([...kinds.controlPlanes.keys()]).toEqual([KUBEADM, KAMAJI]);
      expect(kinds.referenceIds).toEqual([KAMAJI]);
      expect(kinds.stores).toEqual([
        stores.clusters,
        stores.kubeadmControlPlanes,
        provider.kamajiControlPlanes,
        stores.machines,
        stores.healthChecks,
      ]);
      expect(asked.mock.calls).toEqual([["controlplane.cluster.x-k8s.io", "KamajiControlPlane"]]);
    },
  );
});

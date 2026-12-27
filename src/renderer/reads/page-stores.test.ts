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
  hostObject,
  KAMAJI_CONTROL_PLANES,
  KAMAJI_EXTENSION_NAME,
  OLDER_KUBEADM_CONTROL_PLANES_API,
  OTHER_BOOTSTRAP_API,
  OTHER_BOOTSTRAP_DEFINITION,
  OTHER_CONTROL_PLANE_API,
  OTHER_CONTROL_PLANE_DEFINITION,
  serve,
  TENANT_API,
  TENANT_CONTROL_PLANES,
  TREE_APIS,
} from "../../../test/host-stores";
import { POOL_DEFINITIONS, POOL_GROUP } from "../../../test/view-sources";
import { resolveReference } from "../../common/views/references";
import { DefinitionReads } from "./definitions";
import {
  clusterClassesKind,
  clusterClassPageKinds,
  clusterResourceSetPageKinds,
  clusterResourceSetsKind,
  clustersPageKinds,
  controlPlanePageKinds,
  extensionConfigPageKinds,
  extensionConfigsKind,
  ipAddressClaimsKind,
  ipAddressPageKinds,
  machineDeploymentPageKinds,
  machineDeploymentsKind,
  machineDrainRulePageKinds,
  machineDrainRulesKind,
  machineHealthCheckPageKinds,
  machineHealthChecksKind,
  machinePageKinds,
  machinePoolPageKinds,
  machinePoolsKind,
  machineSetPageKinds,
  machineSetsKind,
  pageKinds,
} from "./page-stores";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { StubApi } from "../../../test/freelens-extensions";
import type { ApiName, HostObject } from "../../../test/host-stores";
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

  it.each(["controlPlaneRef", "infrastructureRef"])(
    "have no store of a kind that holds the configuration of kubeadm, though the %s of a Cluster names it and the cluster serves it (SPEC-0004, Safety)",
    (field) => {
      const templates = {
        ...APIS.kubeadmControlPlanes,
        kind: "KubeadmControlPlaneTemplate",
        apiBase: APIS.kubeadmControlPlanes.apiBase.replace("kubeadmcontrolplanes", "kubeadmcontrolplanetemplates"),
        apiResource: "kubeadmcontrolplanetemplates",
      };
      const apis = [TREE_APIS.kubeadmConfigs, TREE_APIS.kubeadmConfigTemplates, templates] as const;
      const labels = { "cluster.x-k8s.io/v1beta2": "v1beta2" };
      const served = apis.map((api) => {
        const [apiGroup] = api.apiVersionWithGroup.split("/") as [string];

        return { api, apiGroup, definition: definition(`${api.apiResource}.${apiGroup}`, apiGroup, api.kind, labels) };
      });

      host.reset();
      stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...served.map((each) => each.definition)]);

      const forbidden = served.map(({ api }) => new FakeStore(api));

      for (const store of forbidden) host.registerApi(store.api, store);

      const kinds = kindsOf(
        served.map(({ api, apiGroup }) => ({ spec: { [field]: { apiGroup, kind: api.kind, name: "one" } } })),
      );
      const named = [...(field === "controlPlaneRef" ? kinds.controlPlanes : kinds.infrastructures).values()];

      expect(named.map(({ kind, store, resolution }) => [kind, store, resolution.state])).toEqual(
        served.map(({ api }) => [api.kind, undefined, "unresolved"]),
      );
      for (const store of forbidden) expect(kinds.stores).not.toContain(store);
      expect(kinds.stores).toHaveLength(8);
    },
  );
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

  it("are the Clusters, the MachineHealthChecks, the MachineDrainRules, the three owner kinds, the control planes that the Clusters read name and the kinds of P8 that the rows name, each store once, the referenceIds sorted, none for a kind the host did not register", () => {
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
      "MachineDrainRule",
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
    // The drain rules, whatever the filters, for the row of the details and for the filter by one (SPEC-0013, P13).
    expect(kinds.drainRules).toMatchObject({
      kind: "MachineDrainRule",
      noun: "MachineDrainRules",
      feeds: "drain-rules",
      group: "cluster.x-k8s.io",
      resource: "machinedrainrules",
    });
    expect(kinds.drainRules.store).toBe(stores.drainRules);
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
      stores.drainRules,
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
    expect(kinds.drainRules.store).toBeUndefined();
    // The kinds are still named, so that the context says them as not served, and the stores are those that exist.
    expect(kinds.readKinds.map((kind) => kind.kind)).toEqual([
      "Cluster",
      "MachineHealthCheck",
      "MachineDrainRule",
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
  const EXAMPLE_CONFIG = { apiGroup: "bootstrap.cluster.x-k8s.io", kind: "ExampleConfig", name: "example" };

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
    return ["machine-pools", "machine-pool-without-machines", "machine-pool-states"].flatMap((state) =>
      ofKind<KubeObjectData>(fixtureSet(state), "MachinePool"),
    );
  }

  // The same pools, the first of them with these references in the spec of its template.
  function poolsNaming(references: Record<string, unknown>): KubeObjectData[] {
    const [first, ...others] = pools();
    const copy = structuredClone(first) as unknown as { spec: { template: { spec: Record<string, unknown> } } };

    Object.assign(copy.spec.template.spec, references);
    return [copy as unknown as KubeObjectData, ...others];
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
    // The pools but one, whose bootstrap data the user gave, each name a KubeadmConfig, whose definition resolves and
    // whose store the host has: no kind of the page all the same (P11).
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

  it("add the bootstrap config of a provider that a pool names after the infrastructure pools, at the version of its contract, with what it feeds and its store once, and no KubeadmConfig of the pool beside it (SPEC-0010, P11, P15)", () => {
    const provider = servePools();
    const items = poolsNaming({ bootstrap: { configRef: EXAMPLE_CONFIG } });
    // Two pools name the same kind: it comes once.
    const kinds = machinePoolPageKinds(
      [...items, items[0]],
      stores.machinePools as unknown as PageStore,
      new DefinitionReads(),
    );

    expect(kinds.readKinds.map((kind) => [kind.kind, kind.feeds])).toEqual([
      ["Cluster", "pool-clusters"],
      ["Machine", "pool-machines"],
      ["MachineHealthCheck", "health-checks"],
      ["DevMachinePool", "pool-objects"],
      ["ExampleConfig", "pool-configs"],
    ]);
    // Its definition is asked for with that of the infrastructure pool.
    expect(kinds.referenceIds).toEqual([OTHER_CONFIG, DEV_POOL]);
    expect([...kinds.objects.keys()]).toEqual([DEV_POOL, OTHER_CONFIG]);
    expect(kinds.objects.get(OTHER_CONFIG)).toMatchObject({
      noun: "ExampleConfig objects",
      group: "bootstrap.cluster.x-k8s.io",
      resource: "exampleconfigs",
      resolution: { state: "resolved", apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2" },
    });
    expect(kinds.objects.get(OTHER_CONFIG)?.store).toBe(provider.others);
    expect(kinds.stores).toEqual([
      stores.machinePools,
      stores.clusters,
      stores.machines,
      stores.healthChecks,
      provider.devMachinePools,
      provider.others,
    ]);
    // The other pool names its KubeadmConfig still: no kind and no store of it (P11).
    expect(kinds.objects.has(KUBEADM_CONFIG)).toBe(false);
    expect(kinds.stores).not.toContain(provider.kubeadmConfigs);
  });

  it("feed a kind that pools name by both fields once, as their infrastructure pool, whichever of them comes first (SPEC-0010, P6, P11)", () => {
    const provider = servePools();
    const [asConfig] = poolsNaming({ bootstrap: { configRef: EXAMPLE_CONFIG } });
    const [asInfrastructure] = poolsNaming({ infrastructureRef: EXAMPLE_CONFIG });

    for (const items of [
      [asConfig, asInfrastructure],
      [asInfrastructure, asConfig],
    ]) {
      const kinds = machinePoolPageKinds(items, stores.machinePools as unknown as PageStore, new DefinitionReads());

      expect(
        kinds.readKinds.filter(({ kind }) => kind === "ExampleConfig").map(({ feeds, store }) => [feeds, store]),
      ).toEqual([["pool-objects", provider.others]]);
      expect(kinds.stores.filter((store) => (store as unknown) === provider.others)).toHaveLength(1);
      expect(kinds.referenceIds).toEqual([OTHER_CONFIG, DEV_POOL]);
    }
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

// The templates that the MachineDeployments and the MachineSets of their pages name (SPEC-0009, "The reads", P12).
const DEV_TEMPLATE = "infrastructure.cluster.x-k8s.io/DevMachineTemplate";
const KUBEADM_TEMPLATE = "bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate";
const OTHER_TEMPLATE = "bootstrap.cluster.x-k8s.io/ExampleConfigTemplate";

// The definition of the KubeadmConfigTemplates, with the labels of the release, so that the kind resolves and has a
// store: neither page reads it all the same (P12).
const KUBEADM_TEMPLATES = definition(
  "kubeadmconfigtemplates.bootstrap.cluster.x-k8s.io",
  "bootstrap.cluster.x-k8s.io",
  "KubeadmConfigTemplate",
  {
    "cluster.x-k8s.io/v1beta1": "v1beta1",
    "cluster.x-k8s.io/v1beta2": "v1beta2",
    "cluster.x-k8s.io/provider": "bootstrap-kubeadm",
  },
);

// The template of the bootstrap config of a provider other than kubeadm, a kind made for the tests as that config is.
const OTHER_TEMPLATE_API = {
  ...OTHER_BOOTSTRAP_API,
  kind: "ExampleConfigTemplate",
  apiBase: "/apis/bootstrap.cluster.x-k8s.io/v1beta2/exampleconfigtemplates",
};
const OTHER_TEMPLATES = definition(
  "exampleconfigtemplates.bootstrap.cluster.x-k8s.io",
  "bootstrap.cluster.x-k8s.io",
  "ExampleConfigTemplate",
  { "cluster.x-k8s.io/v1beta2": "v1beta2" },
);

// The host of a cluster that serves the templates of the development provider, the KubeadmConfigTemplates and a
// bootstrap template of another provider too, with their definitions.
function serveTemplates(definitions = [...DEFINITIONS, ...DEV_DEFINITIONS, KUBEADM_TEMPLATES, OTHER_TEMPLATES]) {
  const provider = {
    kubeadmConfigTemplates: new FakeStore(TREE_APIS.kubeadmConfigTemplates),
    devMachineTemplates: new FakeStore(TREE_APIS.devMachineTemplates),
    others: new FakeStore(OTHER_TEMPLATE_API),
  };

  host.reset();
  stores = serve(undefined, definitions);
  host.registerApi(TREE_APIS.kubeadmConfigTemplates, provider.kubeadmConfigTemplates);
  host.registerApi(TREE_APIS.devMachineTemplates, provider.devMachineTemplates);
  host.registerApi(OTHER_TEMPLATE_API, provider.others);
  return provider;
}

// The kinds that the page of the MachineDeployments reads beside its rows (SPEC-0009, "What the view reads", "The
// reads", P12; SPEC-0004, P3, P19): the Clusters, the MachineSets, the Machines and the MachineHealthChecks, for the
// status model, and the kinds of template of a provider that the MachineDeployments read name, each store once, but the
// KubeadmConfigTemplate, which the tree alone lists.
describe("the kinds of the list of the MachineDeployments (SPEC-0009, What the view reads, The reads, P12)", () => {
  function deployments(): KubeObjectData[] {
    return ["healthy", "rolling-out"].flatMap((state) =>
      ofKind<KubeObjectData>(fixtureSet(state), "MachineDeployment"),
    );
  }

  function deploymentKindsOf(items: readonly KubeObjectData[]) {
    return machineDeploymentPageKinds(items, stores.machineDeployments as unknown as PageStore, new DefinitionReads());
  }

  it("are the Clusters, the MachineSets, the Machines, the MachineHealthChecks and the infrastructure machine templates that the MachineDeployments name, at the version of their contract, each store once, with what each feeds, and no kind and no store of the KubeadmConfigTemplate that each names", () => {
    const provider = serveTemplates();
    const kinds = deploymentKindsOf(deployments());

    expect(kinds.readKinds.map((kind) => [kind.kind, kind.feeds])).toEqual([
      ["Cluster", "deployment-clusters"],
      ["MachineSet", "deployment-sets"],
      ["Machine", "machines"],
      ["MachineHealthCheck", "health-checks"],
      ["DevMachineTemplate", "deployment-templates"],
    ]);
    expect(kinds.clusters.store).toBe(stores.clusters);
    expect(kinds.machineSets.store).toBe(stores.machineSets);
    expect(kinds.machines.store).toBe(stores.machines);
    expect(kinds.healthChecks.store).toBe(stores.healthChecks);
    expect(kinds.referenceIds).toEqual([DEV_TEMPLATE]);
    expect([...kinds.templates.keys()]).toEqual([DEV_TEMPLATE]);
    expect(kinds.templates.get(DEV_TEMPLATE)?.store).toBe(provider.devMachineTemplates);
    expect(kinds.templates.get(DEV_TEMPLATE)?.resolution).toMatchObject({
      state: "resolved",
      apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
    });
    // The two MachineDeployments each name a KubeadmConfigTemplate, whose definition resolves and whose store the host
    // has: no kind of the page all the same (P12).
    expect(kinds.templates.has(KUBEADM_TEMPLATE)).toBe(false);
    expect(kinds.stores).not.toContain(provider.kubeadmConfigTemplates);
    // Each store once, in the order of the page: the rows, then the kinds in the order in which the page names them.
    expect(kinds.stores).toEqual([
      stores.machineDeployments,
      stores.clusters,
      stores.machineSets,
      stores.machines,
      stores.healthChecks,
      provider.devMachineTemplates,
    ]);
    // No kind that no rule of the model of a MachineDeployment reads, and no kind of the operator.
    expect(kinds.stores).not.toContain(stores.machinePools);
    expect(kinds.stores).not.toContain(stores.kubeadmControlPlanes);
    expect(kinds.stores).not.toContain(stores.clusterClasses);
    expect(kinds.stores).not.toContain(stores.coreProviders);
  });

  it("are the MachineDeployments themselves as the rows, under their group and their resource, for the words of the page and for the permission of a refusal", () => {
    expect(machineDeploymentsKind(stores.machineDeployments as unknown as PageStore)).toEqual({
      store: stores.machineDeployments,
      kind: "MachineDeployment",
      noun: "MachineDeployments",
      feeds: "rows",
      group: "cluster.x-k8s.io",
      resource: "machinedeployments",
    });
  });

  it("add the bootstrap template of another provider that a MachineDeployment names, at the version of its contract, and sort the names that ask for a definition", () => {
    const provider = serveTemplates();
    const [first, ...others] = deployments();
    const named = structuredClone(first) as unknown as {
      spec: { template: { spec: { bootstrap: { configRef: object } } } };
    };

    named.spec.template.spec.bootstrap.configRef = {
      apiGroup: "bootstrap.cluster.x-k8s.io",
      kind: "ExampleConfigTemplate",
      name: "example",
    };

    const kinds = deploymentKindsOf([named as unknown as KubeObjectData, ...others]);

    expect(kinds.referenceIds).toEqual([OTHER_TEMPLATE, DEV_TEMPLATE]);
    expect([...kinds.templates.keys()]).toEqual([DEV_TEMPLATE, OTHER_TEMPLATE]);
    expect(kinds.templates.get(OTHER_TEMPLATE)).toMatchObject({
      feeds: "deployment-templates",
      resolution: { state: "resolved", apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2" },
    });
    expect(kinds.templates.get(OTHER_TEMPLATE)?.store).toBe(provider.others);
    expect(kinds.stores).not.toContain(provider.kubeadmConfigTemplates);
  });

  it("name no template while no MachineDeployment is read", () => {
    serveTemplates();

    const kinds = deploymentKindsOf([]);

    expect(kinds.referenceIds).toEqual([]);
    expect(kinds.templates.size).toBe(0);
    expect(kinds.stores).toEqual([
      stores.machineDeployments,
      stores.clusters,
      stores.machineSets,
      stores.machines,
      stores.healthChecks,
    ]);
  });

  it("give a kind that the cluster does not serve no store, and keep it among the kinds, so that the context says it as not served", () => {
    // A cluster that serves the MachineDeployments alone, with the definition of the templates that they name.
    host.reset();
    stores = serve(["machineDeployments"], [...DEFINITIONS, ...DEV_DEFINITIONS]);

    const kinds = deploymentKindsOf(deployments());

    expect(kinds.readKinds.map((kind) => [kind.kind, kind.store])).toEqual([
      ["Cluster", undefined],
      ["MachineSet", undefined],
      ["Machine", undefined],
      ["MachineHealthCheck", undefined],
      ["DevMachineTemplate", undefined],
    ]);
    expect(kinds.clusters).toMatchObject({
      noun: "Clusters",
      feeds: "deployment-clusters",
      group: "cluster.x-k8s.io",
      resource: "clusters",
    });
    expect(kinds.stores).toEqual([stores.machineDeployments]);
  });

  it("give a template whose definition is pending, or names no version of the contract, no store, and keep its resolution", () => {
    // The store of definitions has not answered yet: the kind is pending.
    serveTemplates();
    runInAction(() => {
      host.crdStore.isLoaded = false;
      host.crdStore.items = [];
    });

    const pending = deploymentKindsOf(deployments());

    expect(pending.templates.get(DEV_TEMPLATE)?.store).toBeUndefined();
    expect(pending.templates.get(DEV_TEMPLATE)?.resolution).toMatchObject({ state: "pending" });
    expect(pending.stores).toEqual([
      stores.machineDeployments,
      stores.clusters,
      stores.machineSets,
      stores.machines,
      stores.healthChecks,
    ]);

    // A definition with no contract label names no version that the extension knows.
    serveTemplates([
      ...DEFINITIONS,
      definition(
        "devmachinetemplates.infrastructure.cluster.x-k8s.io",
        "infrastructure.cluster.x-k8s.io",
        "DevMachineTemplate",
      ),
    ]);

    const unknown = deploymentKindsOf(deployments());

    expect(unknown.templates.get(DEV_TEMPLATE)?.store).toBeUndefined();
    expect(unknown.templates.get(DEV_TEMPLATE)?.resolution).toMatchObject({ state: "unresolved" });
    expect(unknown.referenceIds).toEqual([DEV_TEMPLATE]);
  });
});

// The kinds that the page of the control planes reads (SPEC-0011, P1, "What the view reads", "The reads"): the Clusters,
// whose store is that of the layout, the KubeadmControlPlanes through their model, the control planes of the other
// providers that the Clusters name, each at the version of its contract, the Machines and the MachineHealthChecks, and
// the templates of the infrastructure machines that the KubeadmControlPlanes name.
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

  // The kinds of the page over these Clusters and over the KubeadmControlPlanes given, those of its store by default, with
  // the objects of a kind of another provider that the page read, every one of its store by default.
  function kindsFor(
    clusterItems: readonly KubeObjectData[],
    definitions = new DefinitionReads(),
    kubeadmItems = (stores.kubeadmControlPlanes?.items ?? []) as unknown as readonly KubeObjectData[],
    loadedOf = (store: PageStore) => store.items as unknown as readonly KubeObjectData[],
  ) {
    return controlPlanePageKinds(
      clusterItems,
      kubeadmItems,
      stores.clusters as unknown as PageStore,
      definitions,
      loadedOf,
    );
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
      ["TenantControlPlane", "TenantControlPlanes", "tenant"],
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
      "TenantControlPlane",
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

  // The templates of the infrastructure machines (SPEC-0011, "The reads"), from the KubeadmControlPlanes that the page
  // read, those of its store but where a case gives others.
  describe("the templates of the infrastructure machines that the control planes name", () => {
    const DEV_TEMPLATE = "infrastructure.cluster.x-k8s.io/DevMachineTemplate";
    const EXAMPLE_TEMPLATE = "bootstrap.dev.example/ExampleMachineTemplate";

    // The host of the cases above, that serves the templates of the development provider too, and whose store of the
    // KubeadmControlPlanes holds these.
    function serveTemplates(controlPlanes: readonly object[], definitions = [...DEFINITIONS, ...DEV_DEFINITIONS]) {
      const provider = serveControlPlanes();
      const devMachineTemplates = new FakeStore(TREE_APIS.devMachineTemplates);

      host.registerApi(TREE_APIS.devMachineTemplates, devMachineTemplates);
      runInAction(() => {
        host.crdStore.items = [...definitions, KAMAJI_CONTROL_PLANES];
        stores.kubeadmControlPlanes?.items.replace(controlPlanes as HostObject[]);
      });
      return { ...provider, devMachineTemplates };
    }

    function controlPlanesOf(...states: readonly string[]): KubeObjectData[] {
      return states.flatMap((state) => ofKind<KubeObjectData>(fixtureSet(state), "KubeadmControlPlane"));
    }

    // A KubeadmControlPlane that names a template, by the field of its contract.
    function template(apiGroup: string, kind: string) {
      return { spec: { machineTemplate: { spec: { infrastructureRef: { apiGroup, kind, name: "one" } } } } };
    }

    it("are kinds of the page, each once and last but the tenants, at the version of their contract, with their store and with their definition among those asked", () => {
      const provider = serveTemplates(controlPlanesOf("healthy", "upgrading"));
      const kinds = kindsFor(clustersOf("healthy", "kamaji-healthy"));

      expect(stores.kubeadmControlPlanes?.items).toHaveLength(2);
      expect(kinds.readKinds.map((kind) => [kind.kind, kind.noun, kind.feeds])).toEqual([
        ["Cluster", "Clusters", "control-plane-clusters"],
        ["KubeadmControlPlane", "KubeadmControlPlanes", "kubeadm-control-planes"],
        ["KamajiControlPlane", "KamajiControlPlane objects", "provider-control-planes"],
        ["Machine", "Machines", "machines"],
        ["MachineHealthCheck", "MachineHealthChecks", "health-checks"],
        ["DevMachineTemplate", "DevMachineTemplate objects", "control-plane-templates"],
        ["TenantControlPlane", "TenantControlPlanes", "tenant"],
      ]);
      expect([...kinds.templates.keys()]).toEqual([DEV_TEMPLATE]);
      expect(kinds.templates.get(DEV_TEMPLATE)).toMatchObject({
        resource: "devmachinetemplates",
        resolution: { state: "resolved", apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2" },
      });
      expect(kinds.stores).toEqual([
        stores.clusters,
        stores.kubeadmControlPlanes,
        provider.kamajiControlPlanes,
        stores.machines,
        stores.healthChecks,
        provider.devMachineTemplates,
      ]);
      // Sorted, those of the control planes of the other providers among them.
      expect(kinds.referenceIds).toEqual([KAMAJI, DEV_TEMPLATE]);
    });

    it("leave out a kind of Cluster API and a kind that is no template, with no read of their definitions", () => {
      serveTemplates([
        template("bootstrap.cluster.x-k8s.io", "KubeadmConfigTemplate"),
        template("controlplane.cluster.x-k8s.io", "KubeadmControlPlaneTemplate"),
        template("infrastructure.cluster.x-k8s.io", "DevMachine"),
      ]);

      const definitions = new DefinitionReads();
      const asked = vi.spyOn(definitions, "readOf");
      const kinds = kindsFor([], definitions);

      expect(kinds.templates.size).toBe(0);
      expect(kinds.referenceIds).toEqual([]);
      expect(kinds.stores).toEqual([
        stores.clusters,
        stores.kubeadmControlPlanes,
        stores.machines,
        stores.healthChecks,
      ]);
      expect(asked).not.toHaveBeenCalled();
    });

    it("ask for a definition that the store of definitions does not hold, and keep the kind with no store", () => {
      serveTemplates([
        template("infrastructure.cluster.x-k8s.io", "DevMachineTemplate"),
        template("bootstrap.dev.example", "ExampleMachineTemplate"),
      ]);

      const kinds = kindsFor([]);

      expect(kinds.referenceIds).toEqual([EXAMPLE_TEMPLATE, DEV_TEMPLATE]);
      expect(kinds.templates.get(EXAMPLE_TEMPLATE)).toMatchObject({
        store: undefined,
        resolution: { state: "unresolved", reason: "not-served" },
      });
      expect(kinds.readKinds.map(({ kind }) => kind).slice(-2)).toEqual([
        "DevMachineTemplate",
        "ExampleMachineTemplate",
      ]);
    });

    // Past the budget of the watches of a page its stores hold the objects of the whole cluster (SPEC-0004, P19).
    it("come from the KubeadmControlPlanes that the page read alone, whatever others their store holds", () => {
      const read = template("infrastructure.cluster.x-k8s.io", "DevMachineTemplate");
      const { devMachineTemplates } = serveTemplates([
        read,
        template("bootstrap.dev.example", "ExampleMachineTemplate"),
      ]);
      const kinds = kindsFor([], new DefinitionReads(), [read as unknown as KubeObjectData]);

      expect(stores.kubeadmControlPlanes?.items).toHaveLength(2);
      expect([...kinds.templates.keys()]).toEqual([DEV_TEMPLATE]);
      expect(kinds.referenceIds).toEqual([DEV_TEMPLATE]);
      expect(kinds.stores).toContain(devMachineTemplates);

      const none = kindsFor([], new DefinitionReads(), []);

      expect(none.referenceIds).toEqual([]);
      expect(none.stores).not.toContain(devMachineTemplates);
    });

    // A control plane of another provider with a template of its Machines, which no fixture holds (SPEC-0011, P14), by the
    // field of its contract: a reference of the contract at `v1beta2`, an object reference at `v1beta1`.
    function another(name: string, apiGroup: string, kind: string, namespace = "default") {
      return hostObject({
        ...template(apiGroup, kind),
        metadata: { name, namespace },
      } as unknown as Parameters<typeof hostObject>[0]);
    }

    function older(name: string, apiVersion: string, kind: string) {
      return hostObject({
        metadata: { name, namespace: "default" },
        spec: { machineTemplate: { infrastructureRef: { apiVersion, kind, name: "one" } } },
      } as unknown as Parameters<typeof hostObject>[0]);
    }

    it("are those of a control plane of another provider that a Cluster names, by its group, kind, namespace and name, after those of the KubeadmControlPlanes (P14)", () => {
      const provider = serveTemplates([template("infrastructure.cluster.x-k8s.io", "DevMachineTemplate")]);
      const kamaji = (name: string) => naming("controlplane.cluster.x-k8s.io", "KamajiControlPlane", name);

      runInAction(() =>
        provider.kamajiControlPlanes.items.replace([another("one", "bootstrap.dev.example", "ExampleMachineTemplate")]),
      );

      const kinds = kindsFor([kamaji("one")]);

      expect([...kinds.templates.keys()]).toEqual([DEV_TEMPLATE, EXAMPLE_TEMPLATE]);
      expect(kinds.referenceIds).toEqual([EXAMPLE_TEMPLATE, KAMAJI, DEV_TEMPLATE]);
      // Another name, another namespace, and an object that the page has not loaded, are no rows of the page.
      expect([...kindsFor([kamaji("two")]).templates.keys()]).toEqual([DEV_TEMPLATE]);
      runInAction(() =>
        provider.kamajiControlPlanes.items.replace([
          another("one", "bootstrap.dev.example", "ExampleMachineTemplate", "elsewhere"),
        ]),
      );
      expect([...kindsFor([kamaji("one")]).templates.keys()]).toEqual([DEV_TEMPLATE]);
      runInAction(() =>
        provider.kamajiControlPlanes.items.replace([another("one", "bootstrap.dev.example", "ExampleMachineTemplate")]),
      );
      expect([...kindsFor([kamaji("one")], undefined, undefined, () => []).templates.keys()]).toEqual([DEV_TEMPLATE]);
    });

    it("are read by the field of the contract v1beta1 of a control plane that follows it, and by no other (P8)", () => {
      const provider = serveTemplates([], [...DEFINITIONS, ...DEV_DEFINITIONS, OTHER_CONTROL_PLANE_DEFINITION]);
      const clusters = [naming("controlplane.dev.example", "ExampleControlPlane", "one")];

      runInAction(() =>
        provider.others.items.replace([older("one", "infrastructure.cluster.x-k8s.io/v1beta1", "DevMachineTemplate")]),
      );
      expect([...kindsFor(clusters).templates.keys()]).toEqual([DEV_TEMPLATE]);
      expect(kindsFor(clusters).stores).toContain(provider.devMachineTemplates);

      runInAction(() =>
        provider.others.items.replace([another("one", "infrastructure.cluster.x-k8s.io", "DevMachineTemplate")]),
      );
      expect(kindsFor(clusters).templates.size).toBe(0);
    });

    it("are never a kind of Cluster API that a control plane of another provider names, with no read of its definition (Safety)", () => {
      const provider = serveTemplates([]);
      const definitions = new DefinitionReads();
      const asked = vi.spyOn(definitions, "readOf");

      runInAction(() =>
        provider.kamajiControlPlanes.items.replace([
          another("one", "bootstrap.cluster.x-k8s.io", "KubeadmConfigTemplate"),
          another("two", "controlplane.cluster.x-k8s.io", "KubeadmControlPlaneTemplate"),
        ]),
      );

      const kinds = kindsFor(
        ["one", "two"].map((name) => naming("controlplane.cluster.x-k8s.io", "KamajiControlPlane", name)),
        definitions,
      );

      expect(kinds.templates.size).toBe(0);
      expect(asked.mock.calls).toEqual([["controlplane.cluster.x-k8s.io", "KamajiControlPlane"]]);
    });

    it("are none of a store of the KubeadmControlPlanes that the cluster does not serve", () => {
      serveControlPlanes(NAMES.filter((name) => name !== "kubeadmControlPlanes"));
      expect(kindsFor(clustersOf("healthy")).templates.size).toBe(0);
    });
  });

  // SPEC-0028, P15, P16, under whose conditions alone the page reads them.
  describe("the TenantControlPlanes", () => {
    // The host of a cluster that serves the kind too, with the store of the host for it.
    function serveTenants(
      definitions = [...DEFINITIONS, ...DEV_DEFINITIONS, KAMAJI_CONTROL_PLANES, TENANT_CONTROL_PLANES],
    ) {
      const provider = serveControlPlanes();
      const devMachineTemplates = new FakeStore(TREE_APIS.devMachineTemplates);
      const tenants = new FakeStore(TENANT_API);

      host.registerApi(TREE_APIS.devMachineTemplates, devMachineTemplates);
      host.registerApi(TENANT_API, tenants);
      runInAction(() => {
        host.crdStore.items = definitions;
        stores.kubeadmControlPlanes?.items.replace(
          ofKind<KubeObjectData>(fixtureSet("healthy"), "KubeadmControlPlane") as unknown as HostObject[],
        );
      });
      return { ...provider, devMachineTemplates, tenants };
    }

    it("join last, after the templates, once a Cluster names a KamajiControlPlane while the Kamaji extension is enabled, by no definition of theirs that the page asks for, and leave when it is disabled", () => {
      const { devMachineTemplates, tenants } = serveTenants();

      expect(kindsFor(clustersOf("kamaji-healthy")).tenants).toMatchObject({ gate: "not-enabled", store: undefined });
      expect(kindsFor(clustersOf("kamaji-healthy")).stores).not.toContain(tenants);

      host.enableExtension(KAMAJI_EXTENSION_NAME);

      const kinds = kindsFor(clustersOf("healthy", "kamaji-healthy"));

      expect(kinds.tenants).toMatchObject({ gate: "served", store: tenants, feeds: "tenant" });
      expect(kinds.stores.slice(-2)).toEqual([devMachineTemplates, tenants]);
      expect(kinds.readKinds.at(-1)).toBe(kinds.tenants);
      expect(kinds.referenceIds).toEqual([KAMAJI, "infrastructure.cluster.x-k8s.io/DevMachineTemplate"]);

      host.disableExtension(KAMAJI_EXTENSION_NAME);
      expect(kindsFor(clustersOf("kamaji-healthy")).stores).not.toContain(tenants);
    });

    it("are no kind of the page while no Cluster names a KamajiControlPlane, nor for a kind of that name in another group", () => {
      const { tenants } = serveTenants();

      host.enableExtension(KAMAJI_EXTENSION_NAME);
      for (const clusters of [
        [],
        clustersOf("healthy"),
        [naming("controlplane.dev.example", "KamajiControlPlane", "one")],
      ]) {
        const kinds = kindsFor(clusters);

        expect(kinds.tenants).toBeUndefined();
        expect(kinds.readKinds.map(({ kind }) => kind)).not.toContain("TenantControlPlane");
        expect(kinds.stores).not.toContain(tenants);
      }
    });

    it("have no store in a cluster that does not serve the kind, and their gate says so", () => {
      const { tenants } = serveTenants([...DEFINITIONS, KAMAJI_CONTROL_PLANES]);

      host.enableExtension(KAMAJI_EXTENSION_NAME);

      const kinds = kindsFor(clustersOf("kamaji-healthy"));

      expect(kinds.tenants).toMatchObject({ gate: "not-served", store: undefined });
      expect(kinds.stores).not.toContain(tenants);
    });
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

// The kinds that the page of the MachineSets reads beside its rows (SPEC-0009, "What the view reads", "The reads", P4,
// P12): the Clusters, the Machines and the MachineHealthChecks, for the status model, the MachineDeployments, for the
// two columns of the rollout, and the kinds of template of a provider that the MachineSets read name, each store once,
// but the KubeadmConfigTemplate, which the tree alone lists.
describe("the kinds of the list of the MachineSets (SPEC-0009, What the view reads, The reads, P12)", () => {
  function sets(): KubeObjectData[] {
    return ["healthy", "rolling-out"].flatMap((state) => ofKind<KubeObjectData>(fixtureSet(state), "MachineSet"));
  }

  function setKindsOf(items: readonly KubeObjectData[]) {
    return machineSetPageKinds(items, stores.machineSets as unknown as PageStore, new DefinitionReads());
  }

  // The stores of the page while no template is read, in its order.
  const withoutTemplates = () => [
    stores.machineSets,
    stores.clusters,
    stores.machineDeployments,
    stores.machines,
    stores.healthChecks,
  ];

  it("are the Clusters, the MachineDeployments, the Machines, the MachineHealthChecks and the infrastructure machine templates that the MachineSets name, at the version of their contract, each store once, with what each feeds, and no KubeadmConfigTemplate", () => {
    const provider = serveTemplates();
    const kinds = setKindsOf(sets());

    expect(kinds.readKinds.map((kind) => [kind.kind, kind.feeds])).toEqual([
      ["Cluster", "set-clusters"],
      ["MachineDeployment", "set-owners"],
      ["Machine", "machines"],
      ["MachineHealthCheck", "health-checks"],
      ["DevMachineTemplate", "deployment-templates"],
    ]);
    expect(kinds.clusters.store).toBe(stores.clusters);
    expect(kinds.machineDeployments.store).toBe(stores.machineDeployments);
    expect(kinds.machines.store).toBe(stores.machines);
    expect(kinds.healthChecks.store).toBe(stores.healthChecks);
    expect(kinds.referenceIds).toEqual([DEV_TEMPLATE]);
    expect([...kinds.templates.keys()]).toEqual([DEV_TEMPLATE]);
    expect(kinds.templates.get(DEV_TEMPLATE)?.store).toBe(provider.devMachineTemplates);
    expect(kinds.templates.get(DEV_TEMPLATE)?.resolution).toMatchObject({
      state: "resolved",
      apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
    });
    // Each MachineSet names a KubeadmConfigTemplate, whose definition resolves and whose store the host has: no kind of
    // the page all the same (P12).
    expect(kinds.templates.has(KUBEADM_TEMPLATE)).toBe(false);
    // The rows first, then the kinds in the order in which the page names them, and no kind that no rule of the model
    // of a MachineSet reads.
    expect(kinds.stores).toEqual([...withoutTemplates(), provider.devMachineTemplates]);
  });

  it("are the MachineSets themselves as the rows, under their group and their resource", () => {
    expect(machineSetsKind(stores.machineSets as unknown as PageStore)).toEqual({
      store: stores.machineSets,
      kind: "MachineSet",
      noun: "MachineSets",
      feeds: "rows",
      group: "cluster.x-k8s.io",
      resource: "machinesets",
    });
  });

  it("add the bootstrap template of another provider that a MachineSet names, and sort the names that ask for a definition", () => {
    const provider = serveTemplates();
    const [first, ...others] = sets();
    const named = structuredClone(first) as unknown as {
      spec: { template: { spec: { bootstrap: { configRef: object } } } };
    };

    named.spec.template.spec.bootstrap.configRef = {
      apiGroup: "bootstrap.cluster.x-k8s.io",
      kind: "ExampleConfigTemplate",
      name: "example",
    };

    const kinds = setKindsOf([named as unknown as KubeObjectData, ...others]);

    expect(kinds.referenceIds).toEqual([OTHER_TEMPLATE, DEV_TEMPLATE]);
    expect(kinds.templates.get(OTHER_TEMPLATE)).toMatchObject({
      feeds: "deployment-templates",
      resolution: { state: "resolved", apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2" },
    });
    expect(kinds.templates.get(OTHER_TEMPLATE)?.store).toBe(provider.others);
    expect(kinds.stores).not.toContain(provider.kubeadmConfigTemplates);
  });

  it("name no template while no MachineSet is read", () => {
    serveTemplates();

    const kinds = setKindsOf([]);

    expect(kinds.referenceIds).toEqual([]);
    expect(kinds.templates.size).toBe(0);
    expect(kinds.stores).toEqual(withoutTemplates());
  });

  it("give a kind that the cluster does not serve no store, and keep it among the kinds, so that the context says it as not served", () => {
    host.reset();
    stores = serve(["machineSets"], [...DEFINITIONS, ...DEV_DEFINITIONS]);

    const kinds = setKindsOf(sets());

    expect(kinds.readKinds.map((kind) => [kind.kind, kind.store])).toEqual([
      ["Cluster", undefined],
      ["MachineDeployment", undefined],
      ["Machine", undefined],
      ["MachineHealthCheck", undefined],
      ["DevMachineTemplate", undefined],
    ]);
    expect(kinds.stores).toEqual([stores.machineSets]);
  });

  it("give a template whose definition is pending no store, and keep its resolution", () => {
    serveTemplates();
    runInAction(() => {
      host.crdStore.isLoaded = false;
      host.crdStore.items = [];
    });

    const pending = setKindsOf(sets());

    expect(pending.templates.get(DEV_TEMPLATE)?.store).toBeUndefined();
    expect(pending.templates.get(DEV_TEMPLATE)?.resolution).toMatchObject({ state: "pending" });
    expect(pending.stores).toEqual(withoutTemplates());
  });
});

describe("the kinds of the list of the ClusterClasses (SPEC-0012, What the view reads, The reads, P4, P8, P13)", () => {
  const INFRASTRUCTURE = "infrastructure.cluster.x-k8s.io";
  const DEV_CLUSTER = `${INFRASTRUCTURE}/v1beta2/DevClusterTemplate`;
  const DEV_MACHINE = `${INFRASTRUCTURE}/v1beta2/DevMachineTemplate`;
  const DEV_POOL = `${INFRASTRUCTURE}/v1beta2/DevMachinePoolTemplate`;
  const REMEDIATION = "remediation.example.com/v1/RebootRemediationTemplate";

  // The API of a kind of template at one version, with the plural that the host takes from its base.
  const templateApi = (group: string, version: string, kind: string, plural: string): StubApi => ({
    kind,
    apiVersionWithGroup: `${group}/${version}`,
    apiBase: `/apis/${group}/${version}/${plural}`,
    apiResource: plural,
    isNamespaced: true,
  });
  const served = (api: StubApi) => {
    const store = new FakeStore(api);

    host.registerApi(api, store);
    return store;
  };

  // The stores of every kind of template that the classes of the fixtures name, those of the kubeadm providers too.
  const serveTemplates = () => ({
    devClusters: served(templateApi(INFRASTRUCTURE, "v1beta2", "DevClusterTemplate", "devclustertemplates")),
    devMachines: served(TREE_APIS.devMachineTemplates),
    devPools: served(templateApi(INFRASTRUCTURE, "v1beta2", "DevMachinePoolTemplate", "devmachinepooltemplates")),
    kubeadmConfigs: served(TREE_APIS.kubeadmConfigTemplates),
    kubeadmControlPlanes: served(
      templateApi(
        "controlplane.cluster.x-k8s.io",
        "v1beta2",
        "KubeadmControlPlaneTemplate",
        "kubeadmcontrolplanetemplates",
      ),
    ),
  });

  const classesOf = (state: string, name?: string) =>
    ofKind<KubeObject>(fixtureSet(state), "ClusterClass").filter(
      ({ metadata }) => name === undefined || metadata.name === name,
    ) as unknown as KubeObjectData[];

  // A class with this version, or this kind, in the reference of its infrastructure.
  const classNaming = (reference: { apiVersion?: string; kind?: string }, name = "another"): KubeObjectData => {
    const copy = structuredClone(classesOf("healthy")[0]) as unknown as {
      metadata: { name: string };
      spec: { infrastructure: { templateRef: object } };
    };

    copy.metadata.name = name;
    Object.assign(copy.spec.infrastructure.templateRef, reference);
    return copy as unknown as KubeObjectData;
  };

  const kindsOf = (classes: readonly KubeObjectData[]) =>
    clusterClassPageKinds(stores.clusterClasses as unknown as PageStore, classes);

  it("are the Clusters alone, counted by class, while no class is read", () => {
    serveTemplates();

    const kinds = kindsOf([]);

    expect(kinds.readKinds).toEqual([kinds.clusters]);
    expect(kinds.clusters).toMatchObject({
      kind: "Cluster",
      noun: "Clusters",
      feeds: "class-clusters",
      group: "cluster.x-k8s.io",
      resource: "clusters",
    });
    expect(kinds.clusters.store).toBe(stores.clusters);
    expect(kinds.templates.size).toBe(0);
    expect(kinds.stores).toEqual([stores.clusterClasses, stores.clusters]);
  });

  it("add each kind of template of a provider that the classes name, once, at the version of its reference, with the store of the host for its API, and none of the kubeadm providers, whose stores are there to be read", () => {
    const templates = serveTemplates();
    const kinds = kindsOf([...classesOf("healthy"), ...classesOf("topology-states", "topology-call-failed")]);

    expect([...kinds.templates.keys()].sort()).toEqual([DEV_CLUSTER, DEV_POOL, DEV_MACHINE].sort());
    expect(kinds.templates.get(DEV_CLUSTER)).toEqual({
      kind: "DevClusterTemplate",
      noun: "DevClusterTemplate objects",
      feeds: "class-templates",
      group: INFRASTRUCTURE,
      resource: "devclustertemplates",
      apiVersion: `${INFRASTRUCTURE}/v1beta2`,
      store: templates.devClusters,
    });
    expect(kinds.templates.get(DEV_MACHINE)?.store).toBe(templates.devMachines);
    expect(kinds.templates.get(DEV_POOL)?.store).toBe(templates.devPools);
    expect(kinds.readKinds).toEqual([kinds.clusters, ...kinds.templates.values()]);
    // Each store once, the rows and the Clusters first.
    expect(kinds.stores.slice(0, 2)).toEqual([stores.clusterClasses, stores.clusters]);
    expect(kinds.stores).toHaveLength(5);
    expect(new Set(kinds.stores)).toEqual(
      new Set([
        stores.clusterClasses,
        stores.clusters,
        templates.devClusters,
        templates.devMachines,
        templates.devPools,
      ]),
    );
    expect(kinds.stores).not.toContain(templates.kubeadmConfigs);
    expect(kinds.stores).not.toContain(templates.kubeadmControlPlanes);
  });

  it("take the resource of the permission from the API that the host registered, for the remediation template of another group too", () => {
    // A plural that no rule makes from the kind.
    const store = served(templateApi("remediation.example.com", "v1", "RebootRemediationTemplate", "reboots"));
    const kinds = kindsOf(classesOf("topology-states", "topology-full"));

    expect(kinds.templates.get(REMEDIATION)).toMatchObject({ group: "remediation.example.com", resource: "reboots" });
    expect(kinds.templates.get(REMEDIATION)?.store).toBe(store);
  });

  it("key a kind that two classes name at two versions by its version too, each with the store of its own version", () => {
    const newer = served(templateApi(INFRASTRUCTURE, "v1beta2", "DevClusterTemplate", "devclustertemplates"));
    const older = served(templateApi(INFRASTRUCTURE, "v1beta1", "DevClusterTemplate", "devclustertemplates"));
    const kinds = kindsOf([...classesOf("healthy"), classNaming({ apiVersion: `${INFRASTRUCTURE}/v1beta1` })]);

    expect(kinds.templates.get(DEV_CLUSTER)?.store).toBe(newer);
    expect(kinds.templates.get(`${INFRASTRUCTURE}/v1beta1/DevClusterTemplate`)?.store).toBe(older);
    expect(kinds.stores).toContain(newer);
    expect(kinds.stores).toContain(older);
  });

  it("keep a kind that the host has no API for at the version of its reference, with no store, whatever version it has another for", () => {
    served(templateApi(INFRASTRUCTURE, "v1beta1", "DevClusterTemplate", "devclustertemplates"));

    const kinds = kindsOf(classesOf("healthy"));

    // Nothing says the plural of the kind: its name in lower case stands for it.
    expect(kinds.templates.get(DEV_CLUSTER)).toMatchObject({ store: undefined, resource: "devclustertemplate" });
    expect(kinds.stores).toEqual([stores.clusterClasses, stores.clusters]);
  });

  it("find the same kinds with the list of the definitions refused, from the APIs that the host registers, and ask for no definition (P13)", () => {
    const templates = serveTemplates();

    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.isLoaded = false;
      host.crdStore.failedLoading = true;
    });

    expect(kindsOf(classesOf("healthy")).templates.get(DEV_CLUSTER)?.store).toBe(templates.devClusters);
    expect(host.crdGet).not.toHaveBeenCalled();
  });

  it("give the Clusters no store on a cluster that serves none, and keep the kind, so that the page says it", () => {
    host.reset();
    stores = serve(["clusterClasses"]);

    const kinds = kindsOf([]);

    expect(kinds.clusters).toMatchObject({ kind: "Cluster", store: undefined, feeds: "class-clusters" });
    expect(kinds.stores).toEqual([stores.clusterClasses]);
  });

  it("describe the rows by the ClusterClasses of cluster.x-k8s.io", () => {
    expect(clusterClassesKind(stores.clusterClasses as unknown as PageStore)).toEqual({
      store: stores.clusterClasses,
      kind: "ClusterClass",
      noun: "ClusterClasses",
      feeds: "rows",
      group: "cluster.x-k8s.io",
      resource: "clusterclasses",
    });
  });
});

describe("the kinds of the page of the IP addresses (SPEC-0015, What the views read, P4)", () => {
  const ADDRESS_POOL = `${POOL_GROUP}/AddressPool`;
  const PREFIX_POOL = `${POOL_GROUP}/PrefixPool`;
  const poolApi = (kind: string, version = "v1alpha1") => ({
    kind,
    apiVersionWithGroup: `${POOL_GROUP}/${version}`,
    apiBase: `/apis/${POOL_GROUP}/${version}/${kind.toLowerCase()}s`,
    isNamespaced: true,
  });
  // A kind of pool with no namespace, whose definition carries no contract label.
  const GLOBAL_POOLS = hostObject({
    ...POOL_DEFINITIONS.AddressPool,
    metadata: { name: `globalpools.${POOL_GROUP}`, namespace: undefined, labels: {} },
    spec: {
      group: POOL_GROUP,
      names: { kind: "GlobalPool", plural: "globalpools" },
      scope: "Cluster",
      versions: [{ name: "v1alpha1", served: true, storage: true }],
    },
  });

  // The host of a cluster that serves the kinds of the page and three kinds of pool, with, to see that the page reads
  // none of them, the KubeadmConfigs and the Secrets.
  function serveIpam() {
    const added = {
      claims: new FakeStore(TREE_APIS.ipAddressClaims),
      addresses: new FakeStore(TREE_APIS.ipAddresses),
      addressPools: new FakeStore(poolApi("AddressPool")),
      prefixPools: new FakeStore(poolApi("PrefixPool")),
      globalPools: new FakeStore(poolApi("GlobalPool")),
      kubeadmConfigs: new FakeStore(TREE_APIS.kubeadmConfigs),
      secrets: new FakeStore({
        kind: "Secret",
        apiVersionWithGroup: "v1",
        apiBase: "/api/v1/secrets",
        isNamespaced: true,
      }),
    };

    host.reset();
    stores = serve(undefined, [
      ...DEFINITIONS,
      ...DEV_DEFINITIONS,
      hostObject(POOL_DEFINITIONS.AddressPool as unknown as Record<string, unknown>),
      hostObject(POOL_DEFINITIONS.PrefixPool as unknown as Record<string, unknown>),
      GLOBAL_POOLS,
    ]);
    for (const store of Object.values(added)) host.registerApi(store.api, store);
    return added;
  }

  function claiming(apiGroup: string, kind: string, name = "blue"): KubeObjectData {
    return {
      kind: "IPAddressClaim",
      metadata: { name },
      spec: { poolRef: { apiGroup, kind, name } },
    } as KubeObjectData;
  }

  // The kind of the controller owner of the claims of the set, whose definition alone the page reads (P7).
  const OWNER = "infrastructure.cluster.x-k8s.io/DevMachine";

  function kindsFor(
    claims: readonly KubeObjectData[],
    added: ReturnType<typeof serveIpam>,
    addresses?: readonly KubeObjectData[],
  ) {
    return ipAddressPageKinds(claims, added.claims as unknown as PageStore, new DefinitionReads(), addresses);
  }

  const claimsOfSet = () => ofKind<KubeObjectData>(fixtureSet("ip-addresses"), "IPAddressClaim");

  it("are the Clusters, the IPAddresses, the Machines and the kinds of pool that the claims name, with what each feeds, the store of the claims first and each store once", () => {
    const added = serveIpam();
    const kinds = kindsFor(claimsOfSet(), added);

    expect(ipAddressClaimsKind(added.claims as unknown as PageStore)).toMatchObject({
      kind: "IPAddressClaim",
      noun: "IPAddressClaims",
      feeds: "rows",
      group: "ipam.cluster.x-k8s.io",
      resource: "ipaddressclaims",
    });
    expect(kinds.readKinds.map((kind) => [kind.kind, kind.noun, kind.feeds, kind.group, kind.resource])).toEqual([
      ["Cluster", "Clusters", "claim-clusters", "cluster.x-k8s.io", "clusters"],
      ["IPAddress", "IPAddresses", "claim-addresses", "ipam.cluster.x-k8s.io", "ipaddresses"],
      ["Machine", "Machines", "claim-machines", "cluster.x-k8s.io", "machines"],
      ["AddressPool", "AddressPool objects", "claim-pools", POOL_GROUP, "addresspools"],
      ["PrefixPool", "PrefixPool objects", "claim-pools", POOL_GROUP, "prefixpools"],
      ["RetiredPool", "RetiredPool objects", "claim-pools", POOL_GROUP, "retiredpool"],
    ]);
    expect(kinds.stores).toEqual([
      added.claims,
      stores.clusters,
      added.addresses,
      stores.machines,
      added.addressPools,
      added.prefixPools,
    ]);
    expect(kinds.referenceIds).toEqual([OWNER, ADDRESS_POOL, PREFIX_POOL, `${POOL_GROUP}/RetiredPool`]);
    // By its contract label, and by its storage version, with no contract.
    expect([kinds.pools.get(ADDRESS_POOL)?.resolution, kinds.pools.get(PREFIX_POOL)?.resolution]).toMatchObject([
      { state: "resolved", apiVersion: `${POOL_GROUP}/v1alpha1`, contract: "v1beta2" },
      { state: "resolved", apiVersion: `${POOL_GROUP}/v1alpha1`, contract: undefined },
    ]);
    expect(kinds.pools.get(`${POOL_GROUP}/RetiredPool`)).toMatchObject({
      store: undefined,
      resolution: { state: "unresolved", reason: "not-served" },
    });
  });

  it("have no pool with no claim, and none for a claim whose reference has an empty group", () => {
    const added = serveIpam();

    for (const claims of [[], [claiming("", "AddressPool")]]) {
      const kinds = kindsFor(claims, added);

      expect([kinds.pools.size, kinds.referenceIds]).toEqual([0, []]);
      expect(kinds.stores).toEqual([added.claims, stores.clusters, added.addresses, stores.machines]);
    }
  });

  it("read no pool of a kind with no namespace, which is resolved by its definition alone", () => {
    const added = serveIpam();
    const kinds = kindsFor([claiming(POOL_GROUP, "GlobalPool")], added);

    expect(kinds.pools.get(`${POOL_GROUP}/GlobalPool`)).toMatchObject({
      store: undefined,
      resolution: { state: "resolved", apiVersion: `${POOL_GROUP}/v1alpha1`, plural: "globalpools", namespaced: false },
    });
    expect(kinds.stores).not.toContain(added.globalPools);
  });

  it("never read a MachineHealthCheck, a Secret, a KubeadmConfig or another kind of Cluster API, whatever a claim names (Safety)", () => {
    const added = serveIpam();
    const kinds = kindsFor(
      [
        ...claimsOfSet(),
        claiming("bootstrap.cluster.x-k8s.io", "KubeadmConfig"),
        claiming("cluster.x-k8s.io", "MachineHealthCheck"),
        claiming("", "Secret"),
      ],
      added,
    );

    for (const store of [added.kubeadmConfigs, added.secrets, stores.healthChecks, stores.machineSets]) {
      expect(kinds.stores).not.toContain(store);
    }
    expect([...kinds.pools.keys()]).toEqual([ADDRESS_POOL, PREFIX_POOL, `${POOL_GROUP}/RetiredPool`]);
    expect(kinds.referenceIds).toEqual([OWNER, ADDRESS_POOL, PREFIX_POOL, `${POOL_GROUP}/RetiredPool`]);
  });

  it("hold the kinds of pool that the addresses name beside those of the claims, each once, and none of Cluster API (P7)", () => {
    const added = serveIpam();
    const kinds = kindsFor([claiming(POOL_GROUP, "AddressPool")], added, [
      claiming(POOL_GROUP, "AddressPool", "green"),
      claiming(POOL_GROUP, "PrefixPool"),
      claiming("bootstrap.cluster.x-k8s.io", "KubeadmConfig"),
    ]);

    expect([...kinds.pools.keys()]).toEqual([ADDRESS_POOL, PREFIX_POOL]);
    expect(kinds.referenceIds).toEqual([ADDRESS_POOL, PREFIX_POOL]);
    expect(kinds.stores).toEqual([
      added.claims,
      stores.clusters,
      added.addresses,
      stores.machines,
      added.addressPools,
      added.prefixPools,
    ]);
  });

  it("hold the definition of the kind of each controller owner of a claim, with no store of it, and none of a kind of Cluster API or of the core group (P7)", () => {
    const added = serveIpam();
    const owned = (apiVersion: string, kind: string, controller = true) =>
      ({
        ...claiming(POOL_GROUP, "AddressPool"),
        metadata: { name: kind, ownerReferences: [{ apiVersion, kind, name: "owner", controller }] },
      }) as KubeObjectData;
    const kinds = kindsFor(
      [
        owned("infrastructure.cluster.x-k8s.io/v1beta2", "DevMachine"),
        owned(`${POOL_GROUP}/v1alpha1`, "GlobalPool"),
        owned("cluster.x-k8s.io/v1beta2", "Machine"),
        owned("bootstrap.cluster.x-k8s.io/v1beta2", "KubeadmConfig"),
        owned("v1", "Secret"),
        owned(`${POOL_GROUP}/v1alpha1`, "PrefixPool", false),
      ],
      added,
    );

    expect([...kinds.owners.keys()]).toEqual([OWNER, `${POOL_GROUP}/GlobalPool`]);
    expect(kinds.owners.get(OWNER)).toMatchObject({
      state: "resolved",
      apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
      plural: "devmachines",
      namespaced: true,
    });
    expect(kinds.owners.get(`${POOL_GROUP}/GlobalPool`)).toMatchObject({ state: "resolved", namespaced: false });
    expect(kinds.referenceIds).toEqual([OWNER, ADDRESS_POOL, `${POOL_GROUP}/GlobalPool`]);
    expect([...kinds.pools.keys()]).toEqual([ADDRESS_POOL]);
    expect(kinds.stores).toEqual([added.claims, stores.clusters, added.addresses, stores.machines, added.addressPools]);
  });

  it("keep a kind of pool whose definition loads, with no store, and a kind of Cluster API that is not served", () => {
    const added = serveIpam();

    runInAction(() => {
      host.crdStore.isLoaded = false;
      host.crdStore.items = [];
    });
    expect(kindsFor(claimsOfSet(), added).pools.get(ADDRESS_POOL)).toMatchObject({
      store: undefined,
      resolution: { state: "pending" },
    });

    host.reset();
    stores = serve(["clusters"]);

    const without = kindsFor([], added);

    expect([without.addresses.store, without.machines.store]).toEqual([undefined, undefined]);
    expect(without.stores).toEqual([added.claims, stores.clusters]);
  });
});

// The kinds of the page of the health checks (SPEC-0013, P13; SPEC-0004, P19): the Clusters and the Machines, which the
// status model of a check takes, and nothing of what a check, a Machine or a Cluster names.
describe("the kinds of a page of the health checks (SPEC-0013, P13)", () => {
  const kindsFor = () => machineHealthCheckPageKinds(stores.healthChecks as unknown as PageStore);

  it("are the Clusters and the Machines, with what each feeds, the store of the checks first and each store once, and no other kind that the cluster serves", () => {
    const kinds = kindsFor();

    expect(machineHealthChecksKind(stores.healthChecks as unknown as PageStore)).toMatchObject({
      kind: "MachineHealthCheck",
      noun: "MachineHealthChecks",
      feeds: "rows",
      group: "cluster.x-k8s.io",
      resource: "machinehealthchecks",
    });
    expect(kinds.readKinds.map((kind) => [kind.kind, kind.noun, kind.feeds, kind.group, kind.resource])).toEqual([
      ["Cluster", "Clusters", "check-clusters", "cluster.x-k8s.io", "clusters"],
      ["Machine", "Machines", "check-machines", "cluster.x-k8s.io", "machines"],
    ]);
    expect(kinds.readKinds).toEqual([kinds.clusters, kinds.machines]);
    expect(kinds.stores).toEqual([stores.healthChecks, stores.clusters, stores.machines]);
  });

  it("keep a kind that the cluster does not serve, with no store, and name no store of it", () => {
    host.reset();
    stores = serve(["healthChecks", "machines"]);

    const kinds = kindsFor();

    expect([kinds.clusters.store, kinds.machines.store]).toEqual([undefined, stores.machines]);
    expect(kinds.clusters).toMatchObject({ kind: "Cluster", noun: "Clusters", feeds: "check-clusters" });
    expect(kinds.stores).toEqual([stores.healthChecks, stores.machines]);
  });
});

describe("the kinds of the page of the drain rules (SPEC-0013, P13)", () => {
  const kindsFor = () => machineDrainRulePageKinds(stores.drainRules as unknown as PageStore);

  it("are the Clusters and the Machines, with what each feeds, the store of the rules first and each store once, and no other kind that the cluster serves", () => {
    const kinds = kindsFor();

    expect(machineDrainRulesKind(stores.drainRules as unknown as PageStore)).toMatchObject({
      kind: "MachineDrainRule",
      noun: "MachineDrainRules",
      feeds: "rows",
      group: "cluster.x-k8s.io",
      resource: "machinedrainrules",
    });
    expect(kinds.readKinds.map((kind) => [kind.kind, kind.noun, kind.feeds, kind.group, kind.resource])).toEqual([
      ["Cluster", "Clusters", "rule-clusters", "cluster.x-k8s.io", "clusters"],
      ["Machine", "Machines", "rule-machines", "cluster.x-k8s.io", "machines"],
    ]);
    expect(kinds.readKinds).toEqual([kinds.clusters, kinds.machines]);
    expect(kinds.stores).toEqual([stores.drainRules, stores.clusters, stores.machines]);
  });

  it("keep a kind that the cluster does not serve, with no store, and name no store of it", () => {
    host.reset();
    stores = serve(["drainRules", "clusters"]);

    const kinds = kindsFor();

    expect([kinds.clusters.store, kinds.machines.store]).toEqual([stores.clusters, undefined]);
    expect(kinds.machines).toMatchObject({ kind: "Machine", noun: "Machines", feeds: "rule-machines" });
    expect(kinds.stores).toEqual([stores.drainRules, stores.clusters]);
  });
});

describe("the kinds of the page of the ClusterResourceSets (SPEC-0014, What the views read)", () => {
  // The host of a cluster that serves the kinds of the page, with, to see that the page reads none of them, the
  // KubeadmConfigs and what a set names, the Secrets and the ConfigMaps.
  function serveAddOns() {
    const core = (kind: string, plural: string) => ({
      kind,
      apiVersionWithGroup: "v1",
      apiBase: `/api/v1/${plural}`,
      isNamespaced: true,
    });
    const added = {
      sets: new FakeStore(TREE_APIS.clusterResourceSets),
      bindings: new FakeStore(TREE_APIS.clusterResourceSetBindings),
      kubeadmConfigs: new FakeStore(TREE_APIS.kubeadmConfigs),
      secrets: new FakeStore(core("Secret", "secrets")),
      configMaps: new FakeStore(core("ConfigMap", "configmaps")),
    };

    host.reset();
    stores = serve();
    for (const store of Object.values(added)) host.registerApi(store.api, store);
    return added;
  }

  it("are the Clusters and the ClusterResourceSetBindings, with what each feeds, the store of the sets first and each store once", () => {
    const added = serveAddOns();
    const kinds = clusterResourceSetPageKinds(added.sets as unknown as PageStore);

    expect(clusterResourceSetsKind(added.sets as unknown as PageStore)).toEqual({
      store: added.sets,
      kind: "ClusterResourceSet",
      noun: "ClusterResourceSets",
      feeds: "rows",
      group: "addons.cluster.x-k8s.io",
      resource: "clusterresourcesets",
    });
    expect(kinds.readKinds.map((kind) => [kind.kind, kind.noun, kind.feeds, kind.group, kind.resource])).toEqual([
      ["Cluster", "Clusters", "add-on-clusters", "cluster.x-k8s.io", "clusters"],
      [
        "ClusterResourceSetBinding",
        "ClusterResourceSetBindings",
        "add-on-bindings",
        "addons.cluster.x-k8s.io",
        "clusterresourcesetbindings",
      ],
    ]);
    expect([kinds.clusters.store, kinds.bindings.store]).toEqual([stores.clusters, added.bindings]);
    expect(kinds.stores).toEqual([added.sets, stores.clusters, added.bindings]);
  });

  it("never read a Secret, a ConfigMap, a KubeadmConfig or another kind that the cluster serves (Safety)", () => {
    const added = serveAddOns();
    const { stores: read } = clusterResourceSetPageKinds(added.sets as unknown as PageStore);

    for (const store of [added.secrets, added.configMaps, added.kubeadmConfigs, stores.healthChecks, stores.machines]) {
      expect(store).toBeDefined();
      expect(read).not.toContain(store);
    }
  });

  it("keep a kind that the cluster does not serve, with no store", () => {
    const added = serveAddOns();

    host.reset();
    stores = serve(["clusters"]);

    const kinds = clusterResourceSetPageKinds(added.sets as unknown as PageStore);

    expect(kinds.bindings).toMatchObject({ kind: "ClusterResourceSetBinding", store: undefined });
    expect(kinds.stores).toEqual([added.sets, stores.clusters]);
  });
});

describe("the kinds of the page of the runtime extensions (SPEC-0015, What the views read)", () => {
  // The host of a cluster that serves the kinds of the page, with, to see that the page reads none of them, what an
  // ExtensionConfig names: the Secret of its CA, the Service of its endpoint, and the namespaces that it selects.
  function serveRuntime(names?: readonly ApiName[]) {
    const core = (kind: string, plural: string, isNamespaced = true) => ({
      kind,
      apiVersionWithGroup: "v1",
      apiBase: `/api/v1/${plural}`,
      isNamespaced,
    });
    const added = {
      extensions: new FakeStore({
        kind: "ExtensionConfig",
        apiVersionWithGroup: "runtime.cluster.x-k8s.io/v1beta2",
        apiBase: "/apis/runtime.cluster.x-k8s.io/v1beta2/extensionconfigs",
        isNamespaced: false,
      }),
      secrets: new FakeStore(core("Secret", "secrets")),
      services: new FakeStore(core("Service", "services")),
      namespaces: new FakeStore(core("Namespace", "namespaces", false)),
    };

    host.reset();
    stores = serve(names);
    for (const store of Object.values(added)) host.registerApi(store.api, store);
    return added;
  }

  it("are the ExtensionConfigs, a kind of the cluster scope, and the ClusterClasses, for Used by alone", () => {
    const added = serveRuntime();
    const kinds = extensionConfigPageKinds(added.extensions as unknown as PageStore);

    expect(extensionConfigsKind(added.extensions as unknown as PageStore)).toEqual({
      store: added.extensions,
      kind: "ExtensionConfig",
      noun: "ExtensionConfigs",
      feeds: "rows",
      group: "runtime.cluster.x-k8s.io",
      resource: "extensionconfigs",
      scope: "cluster",
    });
    expect(kinds.classes).toEqual({
      store: stores.clusterClasses,
      kind: "ClusterClass",
      noun: "ClusterClasses",
      feeds: "extension-classes",
      group: "cluster.x-k8s.io",
      resource: "clusterclasses",
    });
    expect(kinds.readKinds).toEqual([kinds.classes]);
    expect(kinds.stores).toEqual([added.extensions, stores.clusterClasses]);
  });

  it("never read a Secret, a Service, a Namespace or another kind that the cluster serves (Safety)", () => {
    const added = serveRuntime();
    const { stores: read } = extensionConfigPageKinds(added.extensions as unknown as PageStore);

    for (const store of [added.secrets, added.services, added.namespaces, stores.clusters, stores.machines]) {
      expect(store).toBeDefined();
      expect(read).not.toContain(store);
    }
  });

  it("keep the ClusterClasses that the cluster does not serve, with no store", () => {
    const added = serveRuntime(["clusters"]);
    const kinds = extensionConfigPageKinds(added.extensions as unknown as PageStore);

    expect(kinds.classes).toMatchObject({ kind: "ClusterClass", store: undefined });
    expect(kinds.stores).toEqual([added.extensions]);
  });
});

// What the page of the Clusters reads for the section Add-ons of its details (SPEC-0014, P3, "What the views read").
describe("the kinds of the page of the Clusters", () => {
  function served() {
    const sets = new FakeStore(TREE_APIS.clusterResourceSets);
    const bindings = new FakeStore(TREE_APIS.clusterResourceSetBindings);

    for (const store of [sets, bindings]) host.registerApi(store.api, store);
    return { sets, bindings };
  }

  const clusterStore = () => stores.clusters as unknown as PageStore;

  it("are those of a list of the Clusters, then the ClusterResourceSets and their bindings, each once, for the details alone", () => {
    const { sets, bindings } = served();
    const definitions = new DefinitionReads();
    const kinds = clustersPageKinds([cluster, cluster], clusterStore(), definitions);
    const ofList = pageKinds([cluster, cluster], clusterStore(), definitions);

    expect(kinds.stores).toEqual([...ofList.stores, sets, bindings]);
    expect(kinds.readKinds.slice(0, -2)).toEqual(ofList.readKinds);
    expect(kinds.readKinds.slice(-2).map((kind) => [kind.kind, kind.feeds, kind.resource])).toEqual([
      ["ClusterResourceSet", "cluster-add-ons", "clusterresourcesets"],
      ["ClusterResourceSetBinding", "cluster-add-ons", "clusterresourcesetbindings"],
    ]);
    expect([kinds.addOns?.sets.store, kinds.addOns?.bindings.store]).toEqual([sets, bindings]);
    // The list of the overview takes none of the two (SPEC-0006, P3).
    expect(ofList.addOns).toBeUndefined();
    expect(ofList.stores).not.toContain(sets);
  });

  it("keep the two with no store on a cluster that does not serve them", () => {
    const kinds = clustersPageKinds([], clusterStore(), new DefinitionReads());

    expect(kinds.addOns?.sets).toMatchObject({ kind: "ClusterResourceSet", store: undefined });
    expect(kinds.stores).toEqual(kindsOf([]).stores);
  });
});

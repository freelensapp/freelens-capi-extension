// Stores of the host for the unit tests of the views, with the APIs that the host registers for the kinds of Cluster
// API, on the stub of the SDK (`test/freelens-extensions.ts`). A store holds the objects that a test gives it, in every
// namespace, as a store of the host holds those of every namespace it has read; its loads and its subscriptions are
// recorded, and a load ends when the test says.

import { observable, runInAction } from "mobx";
import { vi } from "vitest";
import { host, Renderer, WatchedStore } from "./freelens-extensions";

import type { StubApi, StubLoadOptions } from "./freelens-extensions";

type Fields = Record<string, unknown>;

// An object as the store of the host holds it: an instance of its `KubeObject`, with an id and a link of its own.
export type HostObject = InstanceType<typeof Renderer.K8sApi.LensExtensionKubeObject>;

let uids = 0;

export function hostObject(data: Fields): HostObject {
  const metadata = (data.metadata ?? {}) as Fields;
  const uid = (metadata.uid as string | undefined) ?? `uid-${++uids}`;

  return new Renderer.K8sApi.LensExtensionKubeObject({
    ...data,
    metadata: {
      resourceVersion: "1",
      selfLink: `/apis/test/${String(data.kind)}/${String(metadata.namespace)}/${String(metadata.name)}`,
      ...metadata,
      uid,
    },
  });
}

function api(kind: string, group: string, version: string, plural: string): StubApi {
  return {
    kind,
    apiVersionWithGroup: `${group}/${version}`,
    apiBase: `/apis/${group}/${version}/${plural}`,
    apiResource: plural,
    isNamespaced: true,
  };
}

export const APIS = {
  clusters: api("Cluster", "cluster.x-k8s.io", "v1beta2", "clusters"),
  machines: api("Machine", "cluster.x-k8s.io", "v1beta2", "machines"),
  machineSets: api("MachineSet", "cluster.x-k8s.io", "v1beta2", "machinesets"),
  machineDeployments: api("MachineDeployment", "cluster.x-k8s.io", "v1beta2", "machinedeployments"),
  machinePools: api("MachinePool", "cluster.x-k8s.io", "v1beta2", "machinepools"),
  kubeadmControlPlanes: api("KubeadmControlPlane", "controlplane.cluster.x-k8s.io", "v1beta2", "kubeadmcontrolplanes"),
  healthChecks: api("MachineHealthCheck", "cluster.x-k8s.io", "v1beta2", "machinehealthchecks"),
  drainRules: api("MachineDrainRule", "cluster.x-k8s.io", "v1beta2", "machinedrainrules"),
  clusterClasses: api("ClusterClass", "cluster.x-k8s.io", "v1beta2", "clusterclasses"),
  coreProviders: api("CoreProvider", "operator.cluster.x-k8s.io", "v1alpha2", "coreproviders"),
  devClusters: api("DevCluster", "infrastructure.cluster.x-k8s.io", "v1beta2", "devclusters"),
} as const;

export type ApiName = keyof typeof APIS;

// The APIs of the kinds that the tree of a Cluster reads beside those of the page (SPEC-0005, P6): the kinds that it
// adds, and the kinds of the development provider that the references of the fixtures name.
export const TREE_APIS = {
  kubeadmConfigs: api("KubeadmConfig", "bootstrap.cluster.x-k8s.io", "v1beta2", "kubeadmconfigs"),
  kubeadmConfigTemplates: api(
    "KubeadmConfigTemplate",
    "bootstrap.cluster.x-k8s.io",
    "v1beta2",
    "kubeadmconfigtemplates",
  ),
  clusterResourceSets: api("ClusterResourceSet", "addons.cluster.x-k8s.io", "v1beta2", "clusterresourcesets"),
  clusterResourceSetBindings: api(
    "ClusterResourceSetBinding",
    "addons.cluster.x-k8s.io",
    "v1beta2",
    "clusterresourcesetbindings",
  ),
  ipAddressClaims: api("IPAddressClaim", "ipam.cluster.x-k8s.io", "v1beta2", "ipaddressclaims"),
  ipAddresses: api("IPAddress", "ipam.cluster.x-k8s.io", "v1beta2", "ipaddresses"),
  devMachines: api("DevMachine", "infrastructure.cluster.x-k8s.io", "v1beta2", "devmachines"),
  devMachineTemplates: api("DevMachineTemplate", "infrastructure.cluster.x-k8s.io", "v1beta2", "devmachinetemplates"),
  devMachinePools: api("DevMachinePool", "infrastructure.cluster.x-k8s.io", "v1beta2", "devmachinepools"),
  // The control plane of the Kamaji sets of SPEC-0028, a kind of a provider at `v1alpha2` (K1, K2).
  kamajiControlPlanes: api("KamajiControlPlane", "controlplane.cluster.x-k8s.io", "v1alpha2", "kamajicontrolplanes"),
} as const;

// A store of the host for one API, with the errors of its reads and its subscription (`WatchedStore`): a load that
// waits has taken the errors out already, and `failReload`, `failReloadAgain` and `recoverReload` are the read that a
// watch makes on its own.
export class FakeStore extends WatchedStore {
  readonly api: StubApi;
  readonly items = observable.array<HostObject>([], { deep: false });
  readonly #state = observable({ isLoaded: false, failedLoading: false });
  readonly #pending: (() => void)[] = [];
  holdLoads = false;
  // The failures that the next load reports, one for each namespace that fails, as the store of the host reports
  // them through `onLoadFailure`.
  failures: unknown[] = [];

  readonly loadAll = vi.fn(async (opts?: StubLoadOptions) => {
    const load = this.startLoad(opts);

    if (this.holdLoads) await new Promise<void>((resolve) => this.#pending.push(resolve));
    for (const failure of this.failures.splice(0)) load.fail(failure);
    runInAction(() => {
      this.#state.isLoaded = true;
    });
    load.end();
    return [];
  });

  constructor(api: StubApi) {
    super();
    this.api = api;
  }

  get isLoaded() {
    return this.#state.isLoaded;
  }

  get failedLoading() {
    return this.#state.failedLoading;
  }

  get contextItems() {
    return this.items.filter(
      (item) => item.getNs() === undefined || host.context.contextNamespaces.includes(item.getNs() ?? ""),
    );
  }

  getByPath(path: string) {
    return this.items.find((item) => item.metadata?.selfLink === path);
  }

  set(items: HostObject[]) {
    runInAction(() => this.items.replace(items));
  }

  // Ends the loads that wait.
  finishLoads() {
    for (const resolve of this.#pending.splice(0)) resolve();
  }

  markLoaded() {
    runInAction(() => {
      this.#state.isLoaded = true;
    });
  }
}

// A definition of the store of definitions of the host, with the labels of its contract.
export function definition(name: string, group: string, kind: string, labels: Record<string, string> = {}): HostObject {
  return hostObject({
    apiVersion: "apiextensions.k8s.io/v1",
    kind: "CustomResourceDefinition",
    metadata: { name, namespace: undefined, labels },
    spec: { group, names: { kind, plural: name.slice(0, name.indexOf(".")) }, scope: "Namespaced" },
  });
}

// The definitions of Clusters and of KubeadmControlPlanes, with the labels of the release
// (controlplane/kubeadm/config/crd/kustomization.yaml:1-6; controlplane/kubeadm/config/default/kustomization.yaml:8).
export const DEFINITIONS = [
  definition("clusters.cluster.x-k8s.io", "cluster.x-k8s.io", "Cluster"),
  definition(
    "kubeadmcontrolplanes.controlplane.cluster.x-k8s.io",
    "controlplane.cluster.x-k8s.io",
    "KubeadmControlPlane",
    {
      "cluster.x-k8s.io/v1beta1": "v1beta1",
      "cluster.x-k8s.io/v1beta2": "v1beta2",
      "cluster.x-k8s.io/provider": "control-plane-kubeadm",
    },
  ),
];

// The definition of the infrastructure cluster of the development provider, with the labels of the release
// (test/infrastructure/docker/config/crd/kustomization.yaml:1-6; test/infrastructure/docker/config/default/kustomization.yaml:8).
export const DEV_CLUSTERS = definition(
  "devclusters.infrastructure.cluster.x-k8s.io",
  "infrastructure.cluster.x-k8s.io",
  "DevCluster",
  {
    "cluster.x-k8s.io/v1beta1": "v1beta1",
    "cluster.x-k8s.io/v1beta2": "v1beta2",
    "cluster.x-k8s.io/provider": "infrastructure-docker",
  },
);

// The definitions of the kinds of the development provider that the tree reads beside its infrastructure cluster, with
// the same labels.
export const DEV_DEFINITIONS = [
  ["devmachines", "DevMachine"],
  ["devmachinetemplates", "DevMachineTemplate"],
  ["devmachinepools", "DevMachinePool"],
].map(([plural, kind]) =>
  definition(`${plural}.infrastructure.cluster.x-k8s.io`, "infrastructure.cluster.x-k8s.io", kind, {
    "cluster.x-k8s.io/v1beta1": "v1beta1",
    "cluster.x-k8s.io/v1beta2": "v1beta2",
    "cluster.x-k8s.io/provider": "infrastructure-docker",
  }),
);

// A bootstrap config of a provider other than kubeadm, which a MachinePool of a case names (SPEC-0010, "The reads"): a
// kind made for the tests, with its API at the version of its contract and its definition with the contract label.
export const OTHER_BOOTSTRAP_API = api("ExampleConfig", "bootstrap.cluster.x-k8s.io", "v1beta2", "exampleconfigs");

export const OTHER_BOOTSTRAP_DEFINITION = definition(
  "exampleconfigs.bootstrap.cluster.x-k8s.io",
  "bootstrap.cluster.x-k8s.io",
  "ExampleConfig",
  { "cluster.x-k8s.io/v1beta2": "v1beta2" },
);

// The definition of the KamajiControlPlane on the first tier: the contract label of the release of the provider, and
// the label of the provider that clusterctl gives its components, which the scripts give it there (SPEC-0028, K2, P8).
export const KAMAJI_CONTROL_PLANES = definition(
  "kamajicontrolplanes.controlplane.cluster.x-k8s.io",
  "controlplane.cluster.x-k8s.io",
  "KamajiControlPlane",
  { "cluster.x-k8s.io/v1beta2": "v1alpha2", "cluster.x-k8s.io/provider": "control-plane-kamaji" },
);

// The API of the KubeadmControlPlanes of a cluster that serves them at `v1beta1` alone, those of an older Cluster API,
// which a view tells and never reads (SPEC-0001, A2; SPEC-0011, P1): a case registers it in the place of the one of
// `APIS`, with a store or without.
export const OLDER_KUBEADM_CONTROL_PLANES_API = api(
  "KubeadmControlPlane",
  "controlplane.cluster.x-k8s.io",
  "v1beta1",
  "kubeadmcontrolplanes",
);

// A control plane at the contract `v1beta1`, which no fixture holds (SPEC-0011, fact 15, P8): a kind made for the tests,
// in a group of its own, with its API at the version that its contract label gives, and its definition with that label
// alone and the label of its provider.
export const OTHER_CONTROL_PLANE_API = api(
  "ExampleControlPlane",
  "controlplane.dev.example",
  "v1alpha3",
  "examplecontrolplanes",
);

export const OTHER_CONTROL_PLANE_DEFINITION = definition(
  "examplecontrolplanes.controlplane.dev.example",
  "controlplane.dev.example",
  "ExampleControlPlane",
  { "cluster.x-k8s.io/v1beta1": "v1alpha3", "cluster.x-k8s.io/provider": "control-plane-example" },
);

// The API that the host registers for the TenantControlPlanes of Kamaji, at their one version (SPEC-0028, K10, P16), and
// their definition as the chart of Kamaji has it: no label of a contract, and `v1alpha1` served and stored.
export const TENANT_API = api("TenantControlPlane", "kamaji.clastix.io", "v1alpha1", "tenantcontrolplanes");

// The API of the `Provider` of `clusterctl`, the inventory, which the read of the providers reads for the overview and
// for the page of the providers (SPEC-0006, P3, P20; SPEC-0016, P13); registered by a case that needs it, so that no
// other case builds its store.
export const INVENTORY_API = api("Provider", "clusterctl.cluster.x-k8s.io", "v1alpha3", "providers");

export function tenantDefinition(versions: readonly { name: string; served: boolean; storage: boolean }[]): HostObject {
  return hostObject({
    apiVersion: "apiextensions.k8s.io/v1",
    kind: "CustomResourceDefinition",
    metadata: { name: "tenantcontrolplanes.kamaji.clastix.io", namespace: undefined },
    spec: {
      group: "kamaji.clastix.io",
      names: { kind: "TenantControlPlane", plural: "tenantcontrolplanes" },
      scope: "Namespaced",
      versions,
    },
  });
}

export const TENANT_CONTROL_PLANES = tenantDefinition([{ name: "v1alpha1", served: true, storage: true }]);

// The name of the package of the Kamaji extension, as the host lists the enabled extensions (SPEC-0028, K19, P15).
export const KAMAJI_EXTENSION_NAME = "@freelensapp/kamaji-extension";

// The host of a cluster that serves Cluster API: the APIs and the stores of the kinds named, and the store of
// definitions loaded with the definitions given.
export function serve(names: readonly ApiName[] = Object.keys(APIS) as ApiName[], definitions = DEFINITIONS) {
  const stores = Object.fromEntries(
    names.map((name) => {
      const store = new FakeStore(APIS[name]);

      host.registerApi(APIS[name], store);
      return [name, store];
    }),
  ) as Partial<Record<ApiName, FakeStore>>;

  runInAction(() => {
    host.crdStore.items = definitions;
    host.crdStore.isLoaded = true;
  });
  return stores;
}

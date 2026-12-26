// The reads of a view of one Cluster for the unit tests of the details (SPEC-0004, "Tests", "Unit"): a source that
// holds the objects of the fixtures of SPEC-0002 as the stores of the host hold them, with the state of the reads of
// every kind in the namespaces given, as a page or a view of one Cluster would have read them.

import { classTemplateKey, providerTemplatesOf } from "../src/common/views/cluster-class-details";
import { indexContext } from "../src/common/views/context";
import { NO_READS, reduceReads } from "../src/common/views/read-state";
import { DefinitionReads } from "../src/renderer/reads/definitions";
import { CAPTURE, fixtureSet } from "./fixture-sets";
import { hostObject } from "./host-stores";
import { READ_NO_DEPLOYMENT } from "./provider-sources";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { ClusterObject, KubeObjectData } from "../src/common/status/index";
import type { ClassTemplateObjects } from "../src/common/views/cluster-class-details";
import type { ContextObjects, KindObjects, ProviderKindObjects } from "../src/common/views/context";
import type { ProvidersObjects } from "../src/common/views/providers";
import type { KindDescriptor, KindFeeds, ReadEvent, ReadFailure, ReadsState } from "../src/common/views/read-state";
import type { ResolvedReference } from "../src/common/views/references";
import type { TenantGate } from "../src/common/views/tenant";
import type { ClusterClassSource } from "../src/renderer/details/cluster-class-details";
import type { ClusterSource } from "../src/renderer/reads/cluster-source";
import type { HostObject } from "./host-stores";

// The kinds that a view reads, by the key of their store, which is the base of their API.
export const KINDS = {
  clusters: ["Cluster", "Clusters", "clusters", "cluster.x-k8s.io", "rows"],
  machines: ["Machine", "Machines", "machines", "cluster.x-k8s.io", "machines"],
  machineSets: ["MachineSet", "MachineSets", "machinesets", "cluster.x-k8s.io", "machine-sets"],
  machineDeployments: ["MachineDeployment", "MachineDeployments", "machinedeployments", "cluster.x-k8s.io", "parts"],
  machinePools: ["MachinePool", "MachinePools", "machinepools", "cluster.x-k8s.io", "machine-pools"],
  healthChecks: [
    "MachineHealthCheck",
    "MachineHealthChecks",
    "machinehealthchecks",
    "cluster.x-k8s.io",
    "health-checks",
  ],
  clusterClasses: ["ClusterClass", "ClusterClasses", "clusterclasses", "cluster.x-k8s.io", "cluster-class"],
  kubeadmControlPlanes: [
    "KubeadmControlPlane",
    "KubeadmControlPlanes",
    "kubeadmcontrolplanes",
    "controlplane.cluster.x-k8s.io",
    "parts",
  ],
  // The control plane of the Kamaji sets, a kind of a provider at `v1alpha2` (SPEC-0028, K1, K2).
  kamajiControlPlanes: [
    "KamajiControlPlane",
    "KamajiControlPlanes",
    "kamajicontrolplanes",
    "controlplane.cluster.x-k8s.io",
    "parts",
  ],
  devClusters: ["DevCluster", "DevCluster objects", "devclusters", "infrastructure.cluster.x-k8s.io", "infrastructure"],
  // The tenants of the Kamaji sets, which a view reads for the row Tenant alone (SPEC-0028, P16).
  tenantControlPlanes: [
    "TenantControlPlane",
    "TenantControlPlanes",
    "tenantcontrolplanes",
    "kamaji.clastix.io",
    "tenant",
  ],
} as const satisfies Record<string, readonly [string, string, string, string, KindFeeds]>;

export type KindName = keyof typeof KINDS;

export function keyOf(name: KindName): string {
  const [, , resource, group] = KINDS[name];

  const version = name === "kamajiControlPlanes" ? "v1alpha2" : name === "tenantControlPlanes" ? "v1alpha1" : "v1beta2";

  return `/apis/${group}/${version}/${resource}`;
}

export function descriptorOf(name: KindName): KindDescriptor & { readonly key: string } {
  const [kind, noun, resource, group, feeds] = KINDS[name];

  return { key: keyOf(name), kind, noun, resource, group, feeds };
}

// The kinds of a provider that a reference of the fixtures names.
type ProviderKindName = "kubeadmControlPlanes" | "kamajiControlPlanes" | "devClusters";

// The resolution of the references to a KubeadmControlPlane and to a DevCluster, from the labels of their definitions
// in the release (controlplane/kubeadm/config/crd/kustomization.yaml:1-6; test/infrastructure/docker/config/crd/kustomization.yaml:1-6),
// and to a KamajiControlPlane, from the labels of its definitions on the first tier (SPEC-0028, K2, P8).
export const RESOLVED: Record<ProviderKindName, ResolvedReference> = {
  kubeadmControlPlanes: {
    state: "resolved",
    reference: { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KubeadmControlPlane", name: "" },
    apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
    plural: "kubeadmcontrolplanes",
    contract: "v1beta2",
    provider: "control-plane-kubeadm",
  },
  kamajiControlPlanes: {
    state: "resolved",
    reference: { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KamajiControlPlane", name: "" },
    apiVersion: "controlplane.cluster.x-k8s.io/v1alpha2",
    plural: "kamajicontrolplanes",
    contract: "v1beta2",
    provider: "control-plane-kamaji",
  },
  devClusters: {
    state: "resolved",
    reference: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevCluster", name: "" },
    apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
    plural: "devclusters",
    contract: "v1beta2",
    provider: "infrastructure-docker",
  },
};

export interface SourceOptions {
  // The namespaces that the view read; every namespace of the objects by default.
  readonly loaded?: readonly string[];
  // The namespaces that the filter selects; those loaded by default.
  readonly filter?: readonly string[];
  // The kinds whose load has not ended yet.
  readonly pending?: readonly KindName[];
  // The failures of the load of a kind, one for each namespace that fails.
  readonly failures?: Partial<Record<KindName, readonly ReadFailure[]>>;
  // A refresh of a kind that failed after its load, with its failure.
  readonly refreshes?: Partial<Record<KindName, ReadFailure>>;
  // The resolution of the references to a kind of a provider, resolved by default.
  readonly resolutions?: Partial<Record<ProviderKindName, ResolvedReference>>;
  // The gate of the read of the TenantControlPlanes (SPEC-0028, P15 to P17): with none, the view reads none and gives
  // none, as a view of a Cluster that names no KamajiControlPlane; served, their store holds those of the objects,
  // unless the view has built none yet.
  readonly tenants?: TenantGate;
  readonly tenantStore?: "not-built";
  // What the read of the providers holds (SPEC-0006, P20): its Deployments read with none not available by default.
  readonly providers?: ProvidersObjects;
}

// The objects of fixture sets as the stores of the host hold them, with a self link of their own.
export function hostObjects(objects: readonly KubeObject[]): HostObject[] {
  return objects.map((object) => hostObject(object as unknown as Record<string, unknown>));
}

export function objectsOfStates(states: readonly string[]): HostObject[] {
  return hostObjects(states.flatMap((state) => fixtureSet(state)));
}

function namespacesOf(objects: readonly HostObject[]): string[] {
  return [...new Set(objects.map((object) => object.getNs() ?? ""))].sort();
}

export function readsOf(objects: readonly HostObject[], options: SourceOptions = {}): ReadsState {
  const loaded = options.loaded ?? namespacesOf(objects);
  const events: ReadEvent[] = [
    { type: "filter-changed", namespaces: [...(options.filter ?? loaded)], selectedAll: false },
  ];
  let id = 0;

  for (const name of Object.keys(KINDS) as KindName[]) {
    const key = keyOf(name);

    id++;
    events.push({ type: "load-started", kind: key, id, namespaces: [...loaded] });
    if (options.pending?.includes(name)) continue;
    for (const failure of options.failures?.[name] ?? []) events.push({ type: "load-failed", kind: key, id, failure });
    events.push({ type: "load-ended", kind: key, id, overWholeCluster: false, followed: true, at: CAPTURE });

    const refresh = options.refreshes?.[name];

    if (refresh !== undefined)
      events.push({ type: "refresh-failed", kind: key, failure: refresh, at: CAPTURE + 60_000 });
  }
  return events.reduce(reduceReads, NO_READS);
}

function kindObjects(objects: readonly HostObject[], name: KindName): KindObjects<never> {
  return { key: keyOf(name), items: objects.filter((object) => object.kind === KINDS[name][0]) as never[] };
}

// A source of the reads of a view, from host objects.
export function sourceOf(objects: readonly HostObject[], options: SourceOptions = {}): ClusterSource {
  const reads = readsOf(objects, options);
  const provider = (name: ProviderKindName): [string, ProviderKindObjects] => {
    const [kind, , , group] = KINDS[name];

    return [
      `${group}/${kind}`,
      { ...kindObjects(objects, name), resolution: options.resolutions?.[name] ?? RESOLVED[name] },
    ];
  };
  const contextObjects: ContextObjects = {
    reads,
    // The Clusters, which the Machines of the source take as their Cluster (SPEC-0008, "The reads"); the views of a
    // Cluster read none of them from here.
    clusters: kindObjects(objects, "clusters"),
    machines: kindObjects(objects, "machines"),
    machineSets: kindObjects(objects, "machineSets"),
    machineDeployments: kindObjects(objects, "machineDeployments"),
    machinePools: kindObjects(objects, "machinePools"),
    healthChecks: kindObjects(objects, "healthChecks"),
    clusterClasses: kindObjects(objects, "clusterClasses"),
    providers: options.providers ?? READ_NO_DEPLOYMENT,
    controlPlanes: new Map([provider("kubeadmControlPlanes"), provider("kamajiControlPlanes")]),
    infrastructures: new Map([provider("devClusters")]),
    ...(options.tenants === undefined
      ? {}
      : {
          tenants: {
            gate: options.tenants,
            ...(options.tenants === "served" && options.tenantStore === undefined
              ? kindObjects(objects, "tenantControlPlanes")
              : { key: undefined, items: [] }),
          },
        }),
  };
  const index = indexContext(contextObjects);

  return {
    reads,
    definitions: new DefinitionReads({
      store: () => ({ isLoaded: true, failedLoading: false, items: [] }),
      findApi: () => undefined,
      get: async () => null,
    }),
    clusters: () => kindObjects(objects, "clusters") as KindObjects<ClusterObject>,
    objects: () => contextObjects,
    index: () => index,
    kinds: () => (Object.keys(KINDS) as KindName[]).map(descriptorOf),
  };
}

// How the templates of a provider that the ClusterClasses name were read, each by its `classTemplateKey`; a kind with
// no option was read in the namespaces that the view read (SPEC-0012, P13).
export interface ClassSourceOptions extends SourceOptions {
  readonly templates?: Readonly<Record<string, "not-served" | "pending" | ReadFailure>>;
}

// A source of the reads of a view of one ClusterClass, from host objects: what `sourceOf` gives, with the
// ClusterClasses and the templates of the providers that they name, each at the version of its reference, of which it
// holds the objects given at that version (SPEC-0012, P13, P14).
export function classSourceOf(objects: readonly HostObject[], options: ClassSourceOptions = {}): ClusterClassSource {
  const loaded = options.loaded ?? namespacesOf(objects);
  const source = sourceOf(objects, options);
  const classes = kindObjects(objects, "clusterClasses");
  const templates = new Map<string, ClassTemplateObjects>();
  const kinds: (KindDescriptor & { readonly key: string })[] = [];
  let reads = source.reads;
  // After every load of `readsOf`.
  let id = 1000;

  for (const { kind, apiVersion } of (classes.items as readonly KubeObjectData[]).flatMap(providerTemplatesOf)) {
    const key = classTemplateKey(apiVersion, kind);

    if (templates.has(key)) continue;

    const how = options.templates?.[key];
    const resource = `${kind.toLowerCase()}s`;
    const store = `/apis/${apiVersion}/${resource}`;

    templates.set(key, {
      kind,
      apiVersion,
      served: how !== "not-served",
      resource,
      objects:
        how === "not-served"
          ? { key: undefined, items: [] }
          : {
              key: store,
              items: objects.filter(
                (object) => object.kind === kind && object.apiVersion === apiVersion,
              ) as unknown as readonly KubeObjectData[],
            },
    });
    if (how === "not-served") continue;
    kinds.push({
      key: store,
      kind,
      noun: `${kind} objects`,
      resource,
      group: apiVersion.split("/")[0],
      feeds: "class-templates",
    });
    id++;
    reads = reduceReads(reads, { type: "load-started", kind: store, id, namespaces: [...loaded] });
    if (how === "pending") continue;
    if (how !== undefined) reads = reduceReads(reads, { type: "load-failed", kind: store, id, failure: how });
    reads = reduceReads(reads, {
      type: "load-ended",
      kind: store,
      id,
      overWholeCluster: false,
      followed: true,
      at: CAPTURE,
    });
  }

  const contextObjects: ContextObjects = { ...source.objects(), reads };
  const index = indexContext(contextObjects);

  return {
    ...source,
    reads,
    objects: () => contextObjects,
    index: () => index,
    clusterClasses: () => classes,
    classTemplates: () => templates,
    kinds: () => [
      { ...descriptorOf("clusterClasses"), feeds: "rows" },
      { ...descriptorOf("clusters"), feeds: "class-clusters" },
      ...kinds,
    ],
  };
}

// The reads of a view of one Cluster for the unit tests of the details (SPEC-0004, "Tests", "Unit"): a source that
// holds the objects of the fixtures of SPEC-0002 as the stores of the host hold them, with the state of the reads of
// every kind in the namespaces given, as a page or a view of one Cluster would have read them.

import { join } from "node:path";
import { readExtensionConfigs } from "../e2e/scripts/fixtures.mts";
import { classTemplateKey, providerTemplatesOf } from "../src/common/views/cluster-class-details";
import { indexContext } from "../src/common/views/context";
import { controllerOwnerOf } from "../src/common/views/ip-addresses";
import { NO_READS, reduceReads, WHOLE_CLUSTER } from "../src/common/views/read-state";
import { definitionOf, isClusterApiKind, resolvePool } from "../src/common/views/references";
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
import type { DefinitionRead, ResolvedPool, ResolvedReference } from "../src/common/views/references";
import type { TenantGate } from "../src/common/views/tenant";
import type { ClusterClassSource } from "../src/renderer/details/cluster-class-details";
import type { ExtensionConfigSource } from "../src/renderer/details/extension-config-details";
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
  // The drain rules, which a view of one Machine and one of one rule read, and no view of a Cluster (SPEC-0013, P13).
  drainRules: ["MachineDrainRule", "MachineDrainRules", "machinedrainrules", "cluster.x-k8s.io", "drain-rules"],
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
    drainRules: kindObjects(objects, "drainRules"),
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

// The ExtensionConfigs of the fixtures (SPEC-0015, P15), a file beside the folders of the sets, from the root of the
// repository, where Vitest runs.
export function extensionConfigFixtures(): KubeObject[] {
  return readExtensionConfigs(join(process.cwd(), "integration", "fixtures"));
}

// The two kinds that the page of the runtime extensions reads (SPEC-0015, "What the views read"), with their keys.
export const EXTENSION_KINDS = {
  extensions: {
    key: "/apis/runtime.cluster.x-k8s.io/v1beta2/extensionconfigs",
    kind: "ExtensionConfig",
    noun: "ExtensionConfigs",
    resource: "extensionconfigs",
    group: "runtime.cluster.x-k8s.io",
    feeds: "rows",
    scope: "cluster",
  },
  classes: { ...descriptorOf("clusterClasses"), feeds: "extension-classes" },
} as const satisfies Record<string, KindDescriptor & { readonly key: string }>;

// How each of the two was read: read by default, still loading, failed, or, for the ClusterClasses, not served.
export interface ExtensionSourceOptions {
  readonly extensions?: "pending" | ReadFailure;
  readonly classes?: "pending" | "not-served" | ReadFailure;
  // The namespaces that the filter selects, in which the ClusterClasses were read.
  readonly filter?: readonly string[];
  readonly providers?: ProvidersObjects;
}

const EXTENSION_FILTER = ["freelens-capi-healthy", "freelens-capi-ip-addresses"];

export function extensionReadsOf({
  extensions,
  classes,
  filter = EXTENSION_FILTER,
}: ExtensionSourceOptions = {}): ReadsState {
  const loadOf = (
    kind: string,
    id: number,
    namespaces: readonly string[],
    how: "pending" | ReadFailure | undefined,
  ) => [
    { type: "load-started", kind, id, namespaces: [...namespaces] } as const,
    ...(how === "pending" || how === undefined ? [] : [{ type: "load-failed", kind, id, failure: how } as const]),
    ...(how === "pending"
      ? []
      : [{ type: "load-ended", kind, id, overWholeCluster: false, followed: true, at: CAPTURE } as const]),
  ];
  const events: ReadEvent[] = [
    { type: "filter-changed", namespaces: [...filter], selectedAll: false },
    ...loadOf(EXTENSION_KINDS.extensions.key, 1, [WHOLE_CLUSTER], extensions),
    ...(classes === "not-served" ? [] : loadOf(EXTENSION_KINDS.classes.key, 2, filter, classes)),
  ];

  return events.reduce(reduceReads, NO_READS);
}

// A source of the reads of a view of one ExtensionConfig, from host objects, as its page gives it: no kind but the two.
export function extensionSourceOf(
  objects: readonly HostObject[],
  options: ExtensionSourceOptions = {},
): ExtensionConfigSource {
  const reads = extensionReadsOf(options);
  const none = { key: undefined, items: [] };
  const of = ({ key, kind }: { readonly key: string; readonly kind: string }): KindObjects => ({
    key,
    items: objects.filter((object) => object.kind === kind) as unknown as readonly KubeObjectData[],
  });
  const contextObjects: ContextObjects = {
    reads,
    machines: none,
    machineSets: none,
    machineDeployments: none,
    machinePools: none,
    healthChecks: none,
    clusterClasses: none,
    providers: options.providers ?? READ_NO_DEPLOYMENT,
    controlPlanes: new Map(),
  };
  const index = indexContext(contextObjects);

  return {
    reads,
    definitions: new DefinitionReads({
      store: () => ({ isLoaded: true, failedLoading: false, items: [] }),
      findApi: () => undefined,
      get: () => Promise.reject(new Error("The view of an ExtensionConfig reads no definition")),
    }),
    clusters: () => none,
    extensionConfigs: () => of(EXTENSION_KINDS.extensions),
    extensionClasses: () => (options.classes === "not-served" ? none : of(EXTENSION_KINDS.classes)),
    objects: () => contextObjects,
    index: () => index,
    kinds: () => [EXTENSION_KINDS.extensions, ...(options.classes === "not-served" ? [] : [EXTENSION_KINDS.classes])],
  };
}

// The kinds that the page of the IP addresses reads (SPEC-0015, "What the views read"), by the key of their store, with
// the two kinds of pool of the set `ip-addresses`.
export const POOL_GROUP = "ipam.test-environment.freelens.app";

export const IPAM_KEYS = {
  clusters: "/apis/cluster.x-k8s.io/v1beta2/clusters",
  machines: "/apis/cluster.x-k8s.io/v1beta2/machines",
  claims: "/apis/ipam.cluster.x-k8s.io/v1beta2/ipaddressclaims",
  addresses: "/apis/ipam.cluster.x-k8s.io/v1beta2/ipaddresses",
  addressPools: `/apis/${POOL_GROUP}/v1alpha1/addresspools`,
  prefixPools: `/apis/${POOL_GROUP}/v1alpha1/prefixpools`,
} as const;

export type IpamKind = keyof typeof IPAM_KEYS;

// The definitions of the two kinds of pool, as the cluster of the definitions has them (`ipamPoolDefinitions` of
// `e2e/scripts/manifests.mts`, which the cases of P4 read): AddressPool with a contract label, PrefixPool with none and
// a storage version that is not the served one of the highest priority.
function poolDefinition(
  kind: string,
  labels: Record<string, string>,
  versions: readonly string[],
  group = POOL_GROUP,
): KubeObjectData {
  const plural = `${kind.toLowerCase()}s`;

  return {
    apiVersion: "apiextensions.k8s.io/v1",
    kind: "CustomResourceDefinition",
    metadata: { name: `${plural}.${group}`, labels },
    spec: {
      group,
      names: { kind, plural },
      scope: "Namespaced",
      versions: versions.map((name, index) => ({ name, served: true, storage: index === 0 })),
    },
  };
}

export const POOL_DEFINITIONS = {
  AddressPool: poolDefinition("AddressPool", { "cluster.x-k8s.io/v1beta2": "v1alpha1" }, ["v1alpha1"]),
  PrefixPool: poolDefinition("PrefixPool", {}, ["v1alpha1", "v1beta1"]),
} as const;

// The definition of the kind of the controller owner of the claims of that set, the infrastructure machine of its Machine,
// as the release writes it.
export const OWNER_DEFINITIONS = {
  DevMachine: poolDefinition(
    "DevMachine",
    { "cluster.x-k8s.io/v1beta2": "v1beta2", "cluster.x-k8s.io/provider": "infrastructure-docker" },
    ["v1beta2"],
    "infrastructure.cluster.x-k8s.io",
  ),
} as const;

function definitionReadsOf(definitions: Readonly<Record<string, KubeObjectData>>): Record<string, DefinitionRead> {
  return Object.fromEntries(
    Object.entries(definitions).map(([kind, object]) => {
      const definition = definitionOf(object);

      return [kind, definition === undefined ? { state: "pending" } : { state: "read", definition }];
    }),
  );
}

export interface IpamOptions {
  // The kinds whose load has not ended, those refused in every namespace of their load, and those with no store.
  readonly pending?: readonly IpamKind[];
  readonly held?: readonly IpamKind[];
  readonly notServed?: readonly IpamKind[];
  // The namespaces that the page read, those of the objects by default, and those that the filter selects.
  readonly loaded?: readonly string[];
  readonly filter?: readonly string[];
  // What the read of the providers holds, its Deployments read with none not available by default.
  readonly providers?: ProvidersObjects;
  // The read of the definition of a kind of pool, by its kind, in the place of `POOL_DEFINITIONS`; `not-served` for any
  // kind that neither names.
  readonly definitions?: Readonly<Record<string, DefinitionRead>>;
  // The read of the definition of a kind of controller owner of a claim, by its kind, in the place of
  // `OWNER_DEFINITIONS`; `not-served` for any kind that neither names.
  readonly owners?: Readonly<Record<string, DefinitionRead>>;
}

// What the page of the IP addresses gives the context for these objects: the kinds that it reads, the pools by the kinds
// that the claims and the addresses name and the definitions of those of the controller owners of the claims, each
// resolved by its definition, and no other kind of the context.
export function ipamObjectsOf(objects: readonly KubeObjectData[], options: IpamOptions = {}): ContextObjects {
  const loaded = options.loaded ?? [...new Set(objects.map((object) => object.metadata.namespace ?? ""))].sort();
  const events: ReadEvent[] = [
    { type: "filter-changed", namespaces: [...(options.filter ?? loaded)], selectedAll: false },
  ];

  for (const [id, name] of (Object.keys(IPAM_KEYS) as IpamKind[]).entries()) {
    const kind = IPAM_KEYS[name];

    events.push({ type: "load-started", kind, id, namespaces: [...loaded] });
    if (options.pending?.includes(name)) continue;
    if (options.held?.includes(name)) {
      events.push({ type: "load-failed", kind, id, failure: { refused: true, message: `${name} is forbidden` } });
    }
    events.push({ type: "load-ended", kind, id, overWholeCluster: false, followed: true, at: CAPTURE });
  }

  const of = (name: IpamKind, kind: string): KindObjects<never> => ({
    key: options.notServed?.includes(name) ? undefined : IPAM_KEYS[name],
    items: objects.filter((object) => object.kind === kind) as never[],
  });
  const none = { key: undefined, items: [] };
  const definitions = { ...definitionReadsOf(POOL_DEFINITIONS), ...options.definitions };
  const ownerDefinitions = { ...definitionReadsOf(OWNER_DEFINITIONS), ...options.owners };
  const pools = new Map<string, KindObjects & { readonly resolution: ResolvedPool }>();

  for (const object of objects.filter(({ kind }) => kind === "IPAddressClaim" || kind === "IPAddress")) {
    const { apiGroup, kind, name } = (object.spec as { poolRef: { apiGroup: string; kind: string; name: string } })
      .poolRef;

    if (apiGroup === "" || isClusterApiKind(apiGroup, kind)) continue;

    const resolution = resolvePool({ apiGroup, kind, name }, definitions[kind] ?? { state: "not-served" });
    const read = resolution.state === "resolved" && resolution.namespaced;
    const objectsOfKind =
      kind === "AddressPool" ? of("addressPools", kind) : kind === "PrefixPool" ? of("prefixPools", kind) : none;

    pools.set(`${apiGroup}/${kind}`, { ...(read ? objectsOfKind : none), resolution });
  }

  const owners = new Map<string, ResolvedPool>();

  for (const claim of objects.filter((object) => object.kind === "IPAddressClaim")) {
    const owner = controllerOwnerOf(claim);

    if (owner === undefined || owner.group === "" || isClusterApiKind(owner.group, owner.kind)) continue;

    const { group: apiGroup, kind, name } = owner;

    owners.set(
      `${apiGroup}/${kind}`,
      resolvePool({ apiGroup, kind, name }, ownerDefinitions[kind] ?? { state: "not-served" }),
    );
  }

  return {
    reads: events.reduce(reduceReads, NO_READS),
    clusters: of("clusters", "Cluster"),
    machines: of("machines", "Machine"),
    machineSets: none,
    machineDeployments: none,
    machinePools: none,
    healthChecks: none,
    clusterClasses: none,
    providers: options.providers ?? READ_NO_DEPLOYMENT,
    controlPlanes: new Map(),
    ipam: { claims: of("claims", "IPAddressClaim"), addresses: of("addresses", "IPAddress"), pools, owners },
  };
}

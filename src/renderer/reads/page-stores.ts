/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The stores that the page of the Clusters reads (SPEC-0004, "What the view reads", P1 to P3, P19), and the list of
// the overview with them, named by one function, `pageKinds`, so that the two lists never read different kinds of
// Cluster API (SPEC-0006, P3): the store of the host for the Clusters, those of the kinds of the context that the cluster serves, each reached through its model,
// but the seven kinds of the operator, which the read of the providers reads for every view of the frame (SPEC-0006,
// P3, P20), and those of the kinds of control plane and of infrastructure cluster that the
// references of the Clusters name, at the version that the contract of their definition gives (P3), found by kind and
// version among the APIs that the host registers; the details show the infrastructure cluster. A kind that the
// cluster does not serve has no API, which the page tells with no request. Each store of the host comes once, however
// many kinds or references name it.

import { Renderer } from "@freelensapp/extensions";
import { contractReferenceOf, machineReferencesOf, resolveReference } from "../../common/views/references";
import { isKamajiControlPlane, TENANT_GROUP, TENANT_KIND, TENANT_RESOURCE } from "../../common/views/tenant";
import { Cluster } from "../api/cluster/cluster-v1beta2";
import {
  ClusterClass,
  KubeadmControlPlane,
  MachineDeployment,
  MachineHealthCheck,
  MachinePool,
  MachineSet,
} from "../api/context/context-models";
import { Machine } from "../api/machine/machine-v1beta2";
import { tenantApi, tenantGate } from "./tenant-reads";

import type { KubeObjectData } from "../../common/status/index";
import type { KindDescriptor, KindFeeds } from "../../common/views/read-state";
import type { ContractReference, ResolvedReference } from "../../common/views/references";
import type { TenantGate } from "../../common/views/tenant";
import type { ContextModel } from "../api/context/context-models";
import type { DefinitionReads } from "./definitions";
import type { HostStore } from "./store-adapter";

type HostObject = Renderer.K8sApi.KubeObject;

// A store of the host as the page reads it: through its adapter, and its items for the context of the model.
export type PageStore = HostStore<HostObject> & { readonly items: readonly HostObject[] };

type AnyStore = PageStore;

// A kind that the page reads, with its store when the cluster serves it.
export interface ReadKind extends KindDescriptor {
  readonly store: AnyStore | undefined;
}

// The kinds of the context, by model, with what the status model takes from each and the plural of its sentences.
const CONTEXT_KINDS: readonly (readonly [ContextModel, string, KindFeeds])[] = [
  [Machine, "Machines", "machines"],
  [MachineSet, "MachineSets", "machine-sets"],
  [MachineDeployment, "MachineDeployments", "parts"],
  [MachinePool, "MachinePools", "machine-pools"],
  [KubeadmControlPlane, "KubeadmControlPlanes", "parts"],
  [MachineHealthCheck, "MachineHealthChecks", "health-checks"],
  [ClusterClass, "ClusterClasses", "cluster-class"],
];

// The store of the host for a model, when the host registered its API: `getStore()` throws for a kind that the
// cluster does not serve, as the page of a kind of the template expects.
export function storeOfModel(model: { getStore(): unknown }): AnyStore | undefined {
  try {
    return (model.getStore() as AnyStore | undefined) ?? undefined;
  } catch {
    return undefined;
  }
}

function descriptorOf(
  store: AnyStore | undefined,
  kind: string,
  noun: string,
  feeds: KindFeeds,
  group: string,
  resource: string,
): ReadKind {
  return { store, kind, noun, feeds, group, resource };
}

// The Clusters as the rows of their page, or as the context of the Machines of theirs (SPEC-0008, "The reads").
export function clustersKind(store: AnyStore, feeds: KindFeeds = "rows"): ReadKind & { readonly store: AnyStore } {
  return {
    store,
    kind: Cluster.kind,
    noun: "Clusters",
    feeds,
    group: "cluster.x-k8s.io",
    resource: Cluster.crd.plural,
  };
}

// The Machines as the rows of their page (SPEC-0008, "The list").
export function machinesKind(store: AnyStore): ReadKind & { readonly store: AnyStore } {
  return {
    store,
    kind: Machine.kind,
    noun: "Machines",
    feeds: "rows",
    group: "cluster.x-k8s.io",
    resource: Machine.crd.plural,
  };
}

export interface ContextKinds {
  readonly machines: ReadKind;
  readonly machineSets: ReadKind;
  readonly machineDeployments: ReadKind;
  readonly machinePools: ReadKind;
  readonly kubeadmControlPlanes: ReadKind;
  readonly healthChecks: ReadKind;
  readonly clusterClasses: ReadKind;
}

export function contextKinds(): ContextKinds {
  const [machines, machineSets, machineDeployments, machinePools, kubeadmControlPlanes, healthChecks, clusterClasses] =
    CONTEXT_KINDS.map(([model, noun, feeds]) =>
      descriptorOf(
        storeOfModel(model),
        model.kind,
        noun,
        feeds,
        model.crd.apiVersions[0].split("/")[0],
        model.crd.plural,
      ),
    );

  return {
    machines,
    machineSets,
    machineDeployments,
    machinePools,
    kubeadmControlPlanes,
    healthChecks,
    clusterClasses,
  };
}

// A kind of a provider that the references of the Clusters name, resolved through its definition: a kind of control
// plane, or of infrastructure cluster.
export interface ProviderKind extends ReadKind {
  readonly resolution: ResolvedReference;
}

// The kinds of control plane that the Clusters name, by `group/kind`, each with its store at the version of its
// contract when the host registered an API for it.
export function controlPlaneKinds(
  references: readonly ContractReference[],
  definitions: DefinitionReads,
): Map<string, ProviderKind> {
  return providerKinds(references, definitions, "parts");
}

// The kinds of infrastructure cluster that the Clusters name, which their details show (SPEC-0004, "What the view
// reads"), found as those of control plane are.
export function infrastructureKinds(
  references: readonly ContractReference[],
  definitions: DefinitionReads,
): Map<string, ProviderKind> {
  return providerKinds(references, definitions, "infrastructure");
}

// The kinds of bootstrap object and of infrastructure machine that the Machines of their page name, by `group/kind`,
// each with its store at the version of its contract (SPEC-0008, P8), found as those of control plane are.
export function machineObjectKinds(
  references: readonly ContractReference[],
  definitions: DefinitionReads,
): Map<string, ProviderKind> {
  return providerKinds(references, definitions, "machine-objects");
}

function providerKinds(
  references: readonly ContractReference[],
  definitions: DefinitionReads,
  feeds: KindFeeds,
): Map<string, ProviderKind> {
  const kinds = new Map<string, ProviderKind>();

  for (const reference of references) {
    const id = `${reference.apiGroup}/${reference.kind}`;

    if (kinds.has(id)) continue;

    const resolution = resolveReference(reference, definitions.readOf(reference.apiGroup, reference.kind));
    let store: AnyStore | undefined;

    if (resolution.state === "resolved") {
      const api = Renderer.K8sApi.apiManager.getApiByKind(reference.kind, resolution.apiVersion);

      store = api === undefined ? undefined : (Renderer.K8sApi.apiManager.getStore(api) as AnyStore | undefined);
    }
    kinds.set(id, {
      ...descriptorOf(
        store,
        reference.kind,
        `${reference.kind} objects`,
        feeds,
        reference.apiGroup,
        resolution.state === "resolved" ? resolution.plural : reference.kind.toLowerCase(),
      ),
      resolution,
    });
  }
  return kinds;
}

// The TenantControlPlanes of Kamaji, a dependent store of the list (SPEC-0028, P16): the store of the host for the
// kind at `v1alpha1`, which joins once a Cluster of the namespaces read names a KamajiControlPlane, while the Kamaji
// extension is enabled and the cluster serves the kind, and leaves when the extension is disabled or uninstalled. None
// while no Cluster names such a control plane; with no store, its gate says why.
export interface TenantKind extends ReadKind {
  readonly gate: TenantGate;
}

export function tenantKind(
  references: readonly ContractReference[],
  definitions: DefinitionReads,
): TenantKind | undefined {
  if (!references.some((reference) => isKamajiControlPlane(reference.apiGroup, reference.kind))) return undefined;

  const gate = tenantGate(definitions);
  const api = gate === "served" ? tenantApi() : undefined;
  const store = api === undefined ? undefined : (Renderer.K8sApi.apiManager.getStore(api) as AnyStore | undefined);

  return { ...descriptorOf(store, TENANT_KIND, "TenantControlPlanes", "tenant", TENANT_GROUP, TENANT_RESOURCE), gate };
}

// What a list of the Clusters reads, the page of the Clusters and the list of the overview alike (SPEC-0006, P3): the
// kinds of the context, and those of control plane and of infrastructure cluster that the references of the rows name,
// the store of each once, in the order of the page (SPEC-0004, P1 to P3, P19); the details show the infrastructure
// cluster. They are read in the render: the host makes the store of a kind of a definition when it is first asked for
// it, which a derivation of mobx may not do.
export interface PageKinds {
  readonly referenceIds: readonly string[];
  readonly context: ContextKinds;
  readonly controlPlanes: ReadonlyMap<string, ProviderKind>;
  readonly infrastructures: ReadonlyMap<string, ProviderKind>;
  // The TenantControlPlanes of Kamaji, when a listed Cluster names a KamajiControlPlane (SPEC-0028, P16).
  readonly tenants: TenantKind | undefined;
  readonly readKinds: readonly ReadKind[];
  readonly stores: readonly PageStore[];
}

export function pageKinds(
  items: readonly { readonly spec?: unknown }[],
  clusterStore: PageStore,
  definitions: DefinitionReads,
): PageKinds {
  // The kinds of a provider that the references of the listed Clusters name (SPEC-0004, P3).
  const controlPlaneReferences = referencesOf(items, "controlPlaneRef");
  const infrastructureReferences = referencesOf(items, "infrastructureRef");
  const context = contextKinds();
  const controlPlanes = controlPlaneKinds([...controlPlaneReferences.values()], definitions);
  const infrastructures = infrastructureKinds([...infrastructureReferences.values()], definitions);
  const tenants = tenantKind([...controlPlaneReferences.values()], definitions);
  const readKinds = [
    context.machines,
    context.machineSets,
    context.machineDeployments,
    context.machinePools,
    context.kubeadmControlPlanes,
    context.healthChecks,
    context.clusterClasses,
    ...controlPlanes.values(),
    ...infrastructures.values(),
    ...(tenants === undefined ? [] : [tenants]),
  ];

  return {
    referenceIds: [...new Set([...controlPlaneReferences.keys(), ...infrastructureReferences.keys()])].sort(),
    context,
    controlPlanes,
    infrastructures,
    tenants,
    readKinds,
    stores: uniqueStores([clustersKind(clusterStore), ...readKinds]),
  };
}

// Each store of the host once, in the order in which the page names them.
export function uniqueStores(kinds: readonly ReadKind[]): AnyStore[] {
  return [...new Set(kinds.map((kind) => kind.store).filter((store): store is AnyStore => store !== undefined))];
}

// The references of a field of the spec of the Clusters, each kind once, by `group/kind`.
export function referencesOf(
  clusters: readonly { readonly spec?: unknown }[],
  field: "controlPlaneRef" | "infrastructureRef",
): Map<string, ContractReference> {
  const references = new Map<string, ContractReference>();

  for (const cluster of clusters) {
    const fields = cluster.spec as Readonly<Record<string, unknown>> | undefined;
    const reference = contractReferenceOf(fields?.[field]);

    if (reference !== undefined) references.set(`${reference.apiGroup}/${reference.kind}`, reference);
  }
  return references;
}

// What the page of the Machines reads beside its rows (SPEC-0008, "The reads", P8; decided while implementing, under
// the delegation for M2): the Clusters, as the context of the model of a Machine and for the link of the Cluster
// column, the MachineHealthChecks, for the threshold of its tone, and the kinds of bootstrap object and of
// infrastructure machine that the listed Machines name, each at the version of its contract; the owner kinds join with
// the sections of the details that read them. The store of each once, in the order of the page (SPEC-0004, P19).
export interface MachinePageKinds {
  readonly referenceIds: readonly string[];
  readonly clusters: ReadKind;
  readonly healthChecks: ReadKind;
  readonly objects: ReadonlyMap<string, ProviderKind>;
  readonly readKinds: readonly ReadKind[];
  readonly stores: readonly PageStore[];
}

export function machinePageKinds(
  items: readonly KubeObjectData[],
  machineStore: PageStore,
  definitions: DefinitionReads,
): MachinePageKinds {
  // The kinds that the references of the listed Machines name, each once, by `group/kind` (P8).
  const references = new Map<string, ContractReference>();

  for (const machine of items) {
    for (const { reference } of machineReferencesOf(machine)) {
      references.set(`${reference.apiGroup}/${reference.kind}`, reference);
    }
  }

  const clusterStore = storeOfModel(Cluster);
  const clusters =
    clusterStore === undefined
      ? descriptorOf(undefined, Cluster.kind, "Clusters", "clusters", "cluster.x-k8s.io", Cluster.crd.plural)
      : clustersKind(clusterStore, "clusters");
  const healthChecks = descriptorOf(
    storeOfModel(MachineHealthCheck),
    MachineHealthCheck.kind,
    "MachineHealthChecks",
    "health-checks",
    MachineHealthCheck.crd.apiVersions[0].split("/")[0],
    MachineHealthCheck.crd.plural,
  );
  const objects = machineObjectKinds([...references.values()], definitions);
  const readKinds = [clusters, healthChecks, ...objects.values()];

  return {
    referenceIds: [...references.keys()].sort(),
    clusters,
    healthChecks,
    objects,
    readKinds,
    stores: uniqueStores([machinesKind(machineStore), ...readKinds]),
  };
}

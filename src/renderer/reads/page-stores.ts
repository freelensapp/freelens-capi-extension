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
import { classTemplateKey, providerTemplatesOf } from "../../common/views/cluster-class-details";
import { controllerOwnerOf } from "../../common/views/ip-addresses";
import { fieldsOf, nameOf, namespaceOf } from "../../common/views/objects";
import {
  contractReferenceOf,
  isClusterApiKind,
  kubeadmTemplateReferencesOf,
  machineObjectReferencesOf,
  machinePoolObjectReferencesOf,
  poolReferenceOf,
  providerTemplateOfControlPlane,
  providerTemplateReferencesOf,
  resolvePool,
  resolveReference,
} from "../../common/views/references";
import { isKamajiControlPlane, TENANT_GROUP, TENANT_KIND, TENANT_RESOURCE } from "../../common/views/tenant";
import { Cluster } from "../api/cluster/cluster-v1beta2";
import { ClusterClass } from "../api/cluster-class/cluster-class-v1beta2";
import { ClusterResourceSet } from "../api/cluster-resource-set/cluster-resource-set-v1beta2";
import { ClusterResourceSetBinding } from "../api/context/context-models";
import { ExtensionConfig } from "../api/extension-config/extension-config-v1beta2";
import { IPAddress } from "../api/ip-address/ip-address-v1beta2";
import { IPAddressClaim } from "../api/ip-address-claim/ip-address-claim-v1beta2";
import { KubeadmControlPlane } from "../api/kubeadm-control-plane/kubeadm-control-plane-v1beta2";
import { Machine } from "../api/machine/machine-v1beta2";
import { MachineDeployment } from "../api/machine-deployment/machine-deployment-v1beta2";
import { MachineDrainRule } from "../api/machine-drain-rule/machine-drain-rule-v1beta2";
import { MachineHealthCheck } from "../api/machine-health-check/machine-health-check-v1beta2";
import { MachinePool } from "../api/machine-pool/machine-pool-v1beta2";
import { MachineSet } from "../api/machine-set/machine-set-v1beta2";
import { tenantApi, tenantGate } from "./tenant-reads";

import type { KubeObjectData } from "../../common/status/index";
import type { KindDescriptor, KindFeeds } from "../../common/views/read-state";
import type { ContractReference, ResolvedPool, ResolvedReference } from "../../common/views/references";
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

// The MachineDeployments as the rows of their page (SPEC-0009, "The lists").
export function machineDeploymentsKind(store: AnyStore): ReadKind & { readonly store: AnyStore } {
  return {
    store,
    kind: MachineDeployment.kind,
    noun: "MachineDeployments",
    feeds: "rows",
    group: "cluster.x-k8s.io",
    resource: MachineDeployment.crd.plural,
  };
}

// The MachineSets as the rows of their page (SPEC-0009, "The lists").
export function machineSetsKind(store: AnyStore): ReadKind & { readonly store: AnyStore } {
  return {
    store,
    kind: MachineSet.kind,
    noun: "MachineSets",
    feeds: "rows",
    group: "cluster.x-k8s.io",
    resource: MachineSet.crd.plural,
  };
}

// The MachinePools as the rows of their page (SPEC-0010, "The list").
export function machinePoolsKind(store: AnyStore): ReadKind & { readonly store: AnyStore } {
  return {
    store,
    kind: MachinePool.kind,
    noun: "MachinePools",
    feeds: "rows",
    group: "cluster.x-k8s.io",
    resource: MachinePool.crd.plural,
  };
}

// The ClusterClasses as the rows of their page (SPEC-0012, "The list").
export function clusterClassesKind(store: AnyStore): ReadKind & { readonly store: AnyStore } {
  return {
    store,
    kind: ClusterClass.kind,
    noun: "ClusterClasses",
    feeds: "rows",
    group: "cluster.x-k8s.io",
    resource: ClusterClass.crd.plural,
  };
}

// The MachineHealthChecks as the rows of their page (SPEC-0013, P1).
export function machineHealthChecksKind(store: AnyStore): ReadKind & { readonly store: AnyStore } {
  return {
    store,
    kind: MachineHealthCheck.kind,
    noun: "MachineHealthChecks",
    feeds: "rows",
    group: "cluster.x-k8s.io",
    resource: MachineHealthCheck.crd.plural,
  };
}

// The MachineDrainRules as the rows of their page (SPEC-0013, P1).
export function machineDrainRulesKind(store: AnyStore): ReadKind & { readonly store: AnyStore } {
  return {
    store,
    kind: MachineDrainRule.kind,
    noun: "MachineDrainRules",
    feeds: "rows",
    group: "cluster.x-k8s.io",
    resource: MachineDrainRule.crd.plural,
  };
}

// The IPAddressClaims as the rows of their page (SPEC-0015, P1).
export function ipAddressClaimsKind(store: AnyStore): ReadKind & { readonly store: AnyStore } {
  return {
    store,
    kind: IPAddressClaim.kind,
    noun: "IPAddressClaims",
    feeds: "rows",
    group: "ipam.cluster.x-k8s.io",
    resource: IPAddressClaim.crd.plural,
  };
}

// The ClusterResourceSets as the rows of their page (SPEC-0014, P1).
export function clusterResourceSetsKind(store: AnyStore): ReadKind & { readonly store: AnyStore } {
  return {
    store,
    kind: ClusterResourceSet.kind,
    noun: "ClusterResourceSets",
    feeds: "rows",
    group: "addons.cluster.x-k8s.io",
    resource: ClusterResourceSet.crd.plural,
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
// contract when the host registered an API for it. They feed the parts of the model of a Cluster on the lists of the
// Clusters, and on the page of the Machines the sections of the details of a Machine that read a control plane, with no
// model of a Machine (SPEC-0008, "What the view reads").
export function controlPlaneKinds(
  references: readonly ContractReference[],
  definitions: DefinitionReads,
  feeds: Extract<KindFeeds, "parts" | "machine-control-planes"> = "parts",
): Map<string, ProviderKind> {
  return providerKinds(references, definitions, feeds);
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

// The store of the host for a kind of a provider at a version, when the host registered an API for it.
function storeOfKind(kind: string, apiVersion: string): AnyStore | undefined {
  const api = Renderer.K8sApi.apiManager.getApiByKind(kind, apiVersion);

  return api === undefined ? undefined : (Renderer.K8sApi.apiManager.getStore(api) as AnyStore | undefined);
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
    const store = resolution.state === "resolved" ? storeOfKind(reference.kind, resolution.apiVersion) : undefined;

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
  // The ClusterResourceSets and their bindings, for the section Add-ons of the details of a Cluster (SPEC-0014, P3), of
  // the page of the Clusters alone: the overview does not take them (SPEC-0006, P3).
  readonly addOns?: { readonly sets: ReadKind; readonly bindings: ReadKind };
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

// What the page of the Clusters reads: the kinds of the list, and after them the ClusterResourceSets and their bindings
// (SPEC-0014, "What the views read"), which one row of the details takes and no cell of the list. They come last, so that
// past the budget of the watches of a page they are the first that are not followed (SPEC-0004, P19).
export function clustersPageKinds(
  items: readonly { readonly spec?: unknown }[],
  clusterStore: PageStore,
  definitions: DefinitionReads,
): PageKinds {
  const kinds = pageKinds(items, clusterStore, definitions);
  const sets = modelKind(ClusterResourceSet, "ClusterResourceSets", "cluster-add-ons");
  const bindings = modelKind(ClusterResourceSetBinding, "ClusterResourceSetBindings", "cluster-add-ons");
  const readKinds = [...kinds.readKinds, sets, bindings];

  return {
    ...kinds,
    addOns: { sets, bindings },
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

// What the page of the Machines reads beside its rows (SPEC-0008, "What the view reads", "The reads", P8), the store of
// each once, in the order of the page (SPEC-0004, P19):
//
// - the Clusters, as the context of the model of a Machine, for the link of the Cluster column, and for the control
//   plane that each names;
// - the MachineHealthChecks, for the threshold of the tone of a Machine, for the row Health checks of its details, and
//   for the filter by one, which takes them with no read of its own (SPEC-0013, P8, P12);
// - the MachineDrainRules, for the row Drain rules of its details and for the filter by one, whatever the filters: a
//   store that came with a chip would mount the list again (SPEC-0013, P8, P12, P13);
// - the owner kinds, the MachineSets, the MachineDeployments and the MachinePools, of which the section Place of the
//   details names and links the owner of a Machine, and which the filter by owner takes with no read of its own: each
//   says whether an owner of its kind is there, and the MachineSets which Machines are of a MachineDeployment
//   (SPEC-0009, P10; SPEC-0010, P3);
// - the kinds of control plane that the Clusters read name, each at the version of its contract (SPEC-0004, P3), a
//   KubeadmControlPlane among them, with no store of the page for its model: the owner of a control plane Machine, the
//   threshold of its certificates (P5), and whether the control plane is deleting or externally managed, which the
//   section Deletion reads (P6);
// - the kinds of bootstrap object and of infrastructure machine that the listed Machines name, each at the version of
//   its contract (P8), but the KubeadmConfig, which the sections open in the tree with no read of it (decided by the
//   maintainer on 2026-12-08).
//
// The owner kinds and the control planes feed no model of a Machine (SPEC-0003, "What it takes and returns"): the
// notice of one that the page holds back says the sections that read it, by the value of `KindFeeds` that it takes
// here.
export interface MachinePageKinds {
  // The kinds of a provider that the references of the Clusters and of the Machines name, by `group/kind`, sorted, for
  // the GET of the definitions that the store of definitions does not give (SPEC-0004, P3).
  readonly referenceIds: readonly string[];
  readonly clusters: ReadKind;
  readonly healthChecks: ReadKind;
  readonly drainRules: ReadKind;
  readonly owners: {
    readonly machineSets: ReadKind;
    readonly machineDeployments: ReadKind;
    readonly machinePools: ReadKind;
  };
  readonly controlPlanes: ReadonlyMap<string, ProviderKind>;
  readonly objects: ReadonlyMap<string, ProviderKind>;
  readonly readKinds: readonly ReadKind[];
  readonly stores: readonly PageStore[];
}

// The model of a kind of Cluster API that a page reads, by its shape: a MachineDrainRule is of neither the models of the
// context nor those of the tree, which no drain rule feeds (SPEC-0013, P13).
interface PageModel {
  readonly kind: string;
  readonly crd: { readonly apiVersions: readonly string[]; readonly plural: string };
  getStore(): unknown;
}

// A kind of Cluster API that a page reads through its model, with what it feeds there.
function modelKind(model: PageModel, noun: string, feeds: KindFeeds): ReadKind {
  return descriptorOf(
    storeOfModel(model),
    model.kind,
    noun,
    feeds,
    model.crd.apiVersions[0].split("/")[0],
    model.crd.plural,
  );
}

// The Clusters as the context of the objects of a page of another kind, with what they feed there: the store of the
// host, or none for a cluster that does not serve them.
function contextClustersKind(feeds: KindFeeds): ReadKind {
  const store = storeOfModel(Cluster);

  return store === undefined
    ? descriptorOf(undefined, Cluster.kind, "Clusters", feeds, "cluster.x-k8s.io", Cluster.crd.plural)
    : clustersKind(store, feeds);
}

// The Clusters are those that the page read, in the namespaces that it has loaded: their control plane references
// name the kinds of control plane.
export function machinePageKinds(
  items: readonly KubeObjectData[],
  clusterItems: readonly KubeObjectData[],
  machineStore: PageStore,
  definitions: DefinitionReads,
): MachinePageKinds {
  // The kinds that the references of the listed Machines name, each once, by `group/kind` (P8), the KubeadmConfig left
  // out: the sections open it in the tree, and the page reads none (decided by the maintainer on 2026-12-08).
  const references = new Map<string, ContractReference>();

  for (const machine of items) {
    for (const { reference } of machineObjectReferencesOf(machine)) {
      references.set(`${reference.apiGroup}/${reference.kind}`, reference);
    }
  }

  // The kinds of control plane that the Clusters read name (SPEC-0004, P3).
  const controlPlaneReferences = referencesOf(clusterItems, "controlPlaneRef");
  const clusters = contextClustersKind("clusters");
  const healthChecks = modelKind(MachineHealthCheck, "MachineHealthChecks", "health-checks");
  const drainRules = modelKind(MachineDrainRule, "MachineDrainRules", "drain-rules");
  const owners = {
    machineSets: modelKind(MachineSet, "MachineSets", "machine-owners"),
    // No Machine is owned by a MachineDeployment: the kind is in the table "What the view reads", and feeds no section.
    machineDeployments: modelKind(MachineDeployment, "MachineDeployments", "machine-no-section"),
    machinePools: modelKind(MachinePool, "MachinePools", "machine-owners"),
  };
  const controlPlanes = controlPlaneKinds([...controlPlaneReferences.values()], definitions, "machine-control-planes");
  const objects = machineObjectKinds([...references.values()], definitions);
  const readKinds = [
    clusters,
    healthChecks,
    drainRules,
    owners.machineSets,
    owners.machineDeployments,
    owners.machinePools,
    ...controlPlanes.values(),
    ...objects.values(),
  ];

  return {
    referenceIds: [...new Set([...controlPlaneReferences.keys(), ...references.keys()])].sort(),
    clusters,
    healthChecks,
    drainRules,
    owners,
    controlPlanes,
    objects,
    readKinds,
    stores: uniqueStores([machinesKind(machineStore), ...readKinds]),
  };
}

// What the page of the MachinePools reads beside its rows (SPEC-0010, "What the view reads", "The reads"), the store of
// each once, in the order of the page (SPEC-0004, P19):
//
// - the Clusters, as the context of the model of a pool, for its pause, for the link of the Cluster column and for the
//   item of the topology that sets the replicas of the pool (SPEC-0010, P7);
// - the Machines, of which the model of a pool takes those that the pool controls (SPEC-0003, P10);
// - the MachineHealthChecks, for the threshold of the tone of those Machines;
// - the kinds of a provider that the pools read name, each at the version of its contract (SPEC-0004, P3): the
//   infrastructure pool of each, whose one field of SPEC-0010, P6 gives the word of the counters, and the bootstrap
//   config of a provider that one names, which its details link with its mark and its issues (SPEC-0010, P11, P15),
//   never a KubeadmConfig, which the tree alone lists (decided by the maintainer on 2026-12-08).
//
// No cell of the list and no model of a pool takes a bootstrap config: the notice of one that the page holds back says
// what the details leave out, by the value of `KindFeeds` that it takes here.
//
// It names no MachineSet, no MachineDeployment, no control plane and no ClusterClass, which no rule of the model of a
// pool reads (SPEC-0003, "What it takes and returns").
export interface MachinePoolPageKinds {
  // The kinds of a provider that the references of the pools name, by `group/kind`, sorted, for the GET of the
  // definitions that the store of definitions does not give (SPEC-0004, P3).
  readonly referenceIds: readonly string[];
  readonly clusters: ReadKind;
  readonly machines: ReadKind;
  readonly healthChecks: ReadKind;
  // The infrastructure pools, then the bootstrap configs, by `group/kind`.
  readonly objects: ReadonlyMap<string, ProviderKind>;
  readonly readKinds: readonly ReadKind[];
  readonly stores: readonly PageStore[];
}

// The pools are those that the page read, in the namespaces that it has loaded, whatever a filter of the list shows of
// them, so that a filter changes no store.
export function machinePoolPageKinds(
  items: readonly KubeObjectData[],
  poolStore: PageStore,
  definitions: DefinitionReads,
): MachinePoolPageKinds {
  // The kinds that the references of the pools name, each once, by `group/kind`, apart by what they feed: the
  // infrastructure pools, and the bootstrap configs of a provider, the KubeadmConfig left out (SPEC-0010, P11).
  const infrastructures = new Map<string, ContractReference>();
  const configs = new Map<string, ContractReference>();

  for (const pool of items) {
    for (const { reference, role } of machinePoolObjectReferencesOf(pool)) {
      const named = role === "bootstrap-config" ? configs : infrastructures;

      named.set(`${reference.apiGroup}/${reference.kind}`, reference);
    }
  }

  const clusters = contextClustersKind("pool-clusters");
  const machines = modelKind(Machine, "Machines", "pool-machines");
  const healthChecks = modelKind(MachineHealthCheck, "MachineHealthChecks", "health-checks");
  // A kind that the pools name by both fields is read once, as an infrastructure pool, whose field gives the word of
  // the counters (SPEC-0010, P6).
  const configsAlone = [...configs].flatMap(([id, reference]) => (infrastructures.has(id) ? [] : [reference]));
  const objects = new Map([
    ...providerKinds([...infrastructures.values()], definitions, "pool-objects"),
    ...providerKinds(configsAlone, definitions, "pool-configs"),
  ]);
  const readKinds = [clusters, machines, healthChecks, ...objects.values()];

  return {
    referenceIds: [...objects.keys()].sort(),
    clusters,
    machines,
    healthChecks,
    objects,
    readKinds,
    stores: uniqueStores([machinePoolsKind(poolStore), ...readKinds]),
  };
}

// What the page of the MachineDeployments reads beside its rows (SPEC-0009, "What the view reads", "The reads"), the
// store of each once, in the order of the page (SPEC-0004, P19):
//
// - the Clusters, as the context of the model of a MachineDeployment, for its pause, for the link of the Cluster column
//   and for the entry of the topology that sets its replicas (SPEC-0009, P8);
// - the MachineSets, through which the model of a MachineDeployment finds its Machines, with the revision that tells the
//   current one (SPEC-0003, "What it takes and returns"; SPEC-0009, P2);
// - the Machines, of which the model of a MachineDeployment takes those of the MachineSets that it controls;
// - the MachineHealthChecks, for the threshold of the tone of those Machines;
// - the templates of a provider that the MachineDeployments read name, each kind at the version of its contract
//   (SPEC-0004, P3), for the links of their details (SPEC-0009, P12).
//
// No KubeadmConfigTemplate is among them, which the tree alone lists (SPEC-0009, P12), and no MachinePool, no control
// plane and no ClusterClass, which no rule of the model of a MachineDeployment reads (SPEC-0003, "What it takes and
// returns").
export interface MachineDeploymentPageKinds {
  // The kinds of a provider that the references of the MachineDeployments name, by `group/kind`, sorted, for the GET of
  // the definitions that the store of definitions does not give (SPEC-0004, P3).
  readonly referenceIds: readonly string[];
  readonly clusters: ReadKind;
  readonly machineSets: ReadKind;
  readonly machines: ReadKind;
  readonly healthChecks: ReadKind;
  readonly templates: ReadonlyMap<string, ProviderKind>;
  readonly readKinds: readonly ReadKind[];
  readonly stores: readonly PageStore[];
}

// The kinds of a template of a provider that the references of the rows of a page name, each once, by `group/kind`:
// each page takes the references itself, from the function that leaves out a template of Cluster API (SPEC-0009, P12).
function templateKindsOf(
  references: readonly { readonly reference: ContractReference }[],
): Map<string, ContractReference> {
  return new Map(references.map(({ reference }) => [`${reference.apiGroup}/${reference.kind}`, reference]));
}

// The MachineDeployments are those that the page read, in the namespaces that it has loaded, whatever a filter of the
// list shows of them, so that a filter changes no store.
export function machineDeploymentPageKinds(
  items: readonly KubeObjectData[],
  machineDeploymentStore: PageStore,
  definitions: DefinitionReads,
): MachineDeploymentPageKinds {
  const references = templateKindsOf(items.flatMap((deployment) => providerTemplateReferencesOf(deployment)));
  const clusters = contextClustersKind("deployment-clusters");
  const machineSets = modelKind(MachineSet, "MachineSets", "deployment-sets");
  const machines = modelKind(Machine, "Machines", "machines");
  const healthChecks = modelKind(MachineHealthCheck, "MachineHealthChecks", "health-checks");
  const templates = providerKinds([...references.values()], definitions, "deployment-templates");
  const readKinds = [clusters, machineSets, machines, healthChecks, ...templates.values()];

  return {
    referenceIds: [...references.keys()].sort(),
    clusters,
    machineSets,
    machines,
    healthChecks,
    templates,
    readKinds,
    stores: uniqueStores([machineDeploymentsKind(machineDeploymentStore), ...readKinds]),
  };
}

// What the page of the MachineSets reads beside its rows (SPEC-0009, "What the view reads", "The reads"), the store of
// each once, in the order of the page (SPEC-0004, P19):
//
// - the Clusters, as the context of the model of a MachineSet, for its pause, and for the link of the Cluster column;
// - the MachineDeployments, for the column MachineDeployment and its link, and for the revision that tells the current
//   MachineSet of each from the old ones (SPEC-0009, P4); no model of a MachineSet takes one (SPEC-0003, "What it takes
//   and returns");
// - the Machines, of which the model of a MachineSet takes those that it controls;
// - the MachineHealthChecks, for the threshold of the tone of those Machines;
// - the templates of a provider that the MachineSets read name, each kind at the version of its contract (SPEC-0004,
//   P3), for the links of their details (SPEC-0009, P12).
//
// No KubeadmConfigTemplate is among them, which the tree alone lists (SPEC-0009, P12), and no MachinePool, no control
// plane and no ClusterClass, which no rule of the model of a MachineSet reads (SPEC-0003, "What it takes and returns").
export interface MachineSetPageKinds {
  // The kinds of a provider that the references of the MachineSets name, by `group/kind`, sorted, for the GET of the
  // definitions that the store of definitions does not give (SPEC-0004, P3).
  readonly referenceIds: readonly string[];
  readonly clusters: ReadKind;
  readonly machineDeployments: ReadKind;
  readonly machines: ReadKind;
  readonly healthChecks: ReadKind;
  readonly templates: ReadonlyMap<string, ProviderKind>;
  readonly readKinds: readonly ReadKind[];
  readonly stores: readonly PageStore[];
}

// The MachineSets are those that the page read, in the namespaces that it has loaded, whatever a filter of the list
// shows of them, so that a filter changes no store.
export function machineSetPageKinds(
  items: readonly KubeObjectData[],
  machineSetStore: PageStore,
  definitions: DefinitionReads,
): MachineSetPageKinds {
  const references = templateKindsOf(items.flatMap((set) => providerTemplateReferencesOf(set)));
  const clusters = contextClustersKind("set-clusters");
  const machineDeployments = modelKind(MachineDeployment, "MachineDeployments", "set-owners");
  const machines = modelKind(Machine, "Machines", "machines");
  const healthChecks = modelKind(MachineHealthCheck, "MachineHealthChecks", "health-checks");
  const templates = providerKinds([...references.values()], definitions, "deployment-templates");
  const readKinds = [clusters, machineDeployments, machines, healthChecks, ...templates.values()];

  return {
    referenceIds: [...references.keys()].sort(),
    clusters,
    machineDeployments,
    machines,
    healthChecks,
    templates,
    readKinds,
    stores: uniqueStores([machineSetsKind(machineSetStore), ...readKinds]),
  };
}

// What the page of the control planes reads (SPEC-0011, "What the view reads", "The reads", P1), the store of each once,
// in the order of the page (SPEC-0004, P19):
//
// - the Clusters, whose store is that of the layout, the one store that the page always has: they name the control
//   planes of the other providers, which are rows for that alone (P1), and are the `cluster` of the model of every
//   control plane, the target of the Cluster column (P2) and the topology that sets the replicas (P8);
// - the KubeadmControlPlanes, each a row, whether a Cluster names it or not (P1), through their model, so with no read
//   of their definition;
// - the kinds of control plane of the other providers that the Clusters read name, each at the version of its contract,
//   through its definition (SPEC-0004, P3);
// - the Machines, of which the model of a control plane takes those that it controls (SPEC-0003, D3, P21), and the
//   MachineHealthChecks, for the threshold of the tone of those Machines (SPEC-0003, D2);
// - the kinds of template of the infrastructure machines that the control planes read name, the KubeadmControlPlanes and
//   those of the other providers that a Cluster names, by the field of the contract of each (P8), each kind at the version
//   of its contract, as the page of the MachineDeployments reads those of its rows (SPEC-0009, P12): the section Template
//   of the details of the first links one, and the section Machines of those of the others (P14);
// - the TenantControlPlanes of Kamaji, under the conditions of SPEC-0028, P15 and P16 alone, for the row Tenant of the
//   details of a KamajiControlPlane, by no definition of its own.
//
// It names no MachineSet, no MachineDeployment, no MachinePool and no ClusterClass, which no rule of the model of a
// control plane reads (SPEC-0003, "What it takes and returns"); no KubeadmConfig and no KubeadmConfigTemplate, which the
// tree alone lists (decided by the maintainer on 2026-12-08), and no KubeadmControlPlaneTemplate, which no page lists
// (P13, "Safety"), also when a Cluster names one of them as its control plane, which the API server takes: of the kinds
// of Cluster API the KubeadmControlPlane alone is a control plane.
export interface ControlPlanePageKinds {
  // The kinds of control plane of the other providers that the Clusters name, and those of the templates below, by
  // `group/kind`, sorted, for the GET of the definitions that the store of definitions does not give (SPEC-0004, P3);
  // never a kind of Cluster API.
  readonly referenceIds: readonly string[];
  readonly clusters: ReadKind;
  // By `group/kind`, the KubeadmControlPlane always there and first, with no store where the cluster does not serve it
  // at `v1beta2`.
  readonly controlPlanes: ReadonlyMap<string, ProviderKind>;
  readonly machines: ReadKind;
  readonly healthChecks: ReadKind;
  // The templates of the infrastructure machines that the control planes name, by `group/kind` (SPEC-0011, "The reads");
  // never a kind of Cluster API.
  readonly templates: ReadonlyMap<string, ProviderKind>;
  // The TenantControlPlanes of Kamaji, when a Cluster read names a KamajiControlPlane (SPEC-0028, P16; SPEC-0011, P14).
  readonly tenants: TenantKind | undefined;
  readonly readKinds: readonly ReadKind[];
  readonly stores: readonly PageStore[];
}

// How a reference to a KubeadmControlPlane resolves on that page: the extension knows the kind by its model, reads it at
// `v1beta2` alone, the version of the contract of its release (SPEC-0001, A2), and asks for no definition of it, so that
// its rows and the row of a Cluster that names one give the status model the same context. The reference is that of the
// kind, whatever object a Cluster names; the provider is the one that serves the kind (SPEC-0003, P24).
export const KUBEADM_CONTROL_PLANE: ResolvedReference = {
  state: "resolved",
  reference: { apiGroup: "controlplane.cluster.x-k8s.io", kind: KubeadmControlPlane.kind, name: "" },
  apiVersion: KubeadmControlPlane.crd.apiVersions[0],
  plural: KubeadmControlPlane.crd.plural,
  contract: "v1beta2",
  provider: "control-plane-kubeadm",
};

// The Clusters, and the control planes, which name the templates, are those that the page read, in the namespaces
// that it has loaded, whatever a filter of the list shows, so that a filter changes no store: never every one that a
// store holds, which past the budget of the watches of a page are those of the whole cluster. The order of the kinds is
// the one in which they are followed past that budget (SPEC-0004, P19): the Clusters, which name some of the rows, and
// the rows, before what the model of a row takes, and last the templates, then the tenants, which no cell of the list
// shows.
export function controlPlanePageKinds(
  clusterItems: readonly KubeObjectData[],
  kubeadmItems: readonly KubeObjectData[],
  clusterStore: PageStore,
  definitions: DefinitionReads,
  // The objects of a kind of another provider that the page read, in the namespaces that it has loaded, from its store:
  // those that a Cluster names name templates too (SPEC-0011, P14).
  loadedOf: (store: PageStore) => readonly KubeObjectData[] = () => [],
): ControlPlanePageKinds {
  const kubeadm = modelKind(KubeadmControlPlane, "KubeadmControlPlanes", "kubeadm-control-planes");
  const kubeadmId = `${kubeadm.group}/${kubeadm.kind}`;
  // The kinds of the other providers alone: the KubeadmControlPlane has its model, and any other kind of Cluster API is
  // no control plane, whatever a Cluster names ("Safety").
  const others = [...referencesOf(clusterItems, "controlPlaneRef")].filter(
    ([, reference]) => !isClusterApiKind(reference.apiGroup, reference.kind),
  );
  const clusters = clustersKind(clusterStore, "control-plane-clusters");
  const controlPlanes = new Map<string, ProviderKind>([
    [kubeadmId, { ...kubeadm, resolution: KUBEADM_CONTROL_PLANE }],
    ...providerKinds(
      others.map(([, reference]) => reference),
      definitions,
      "provider-control-planes",
    ),
  ]);
  const machines = modelKind(Machine, "Machines", "machines");
  const healthChecks = modelKind(MachineHealthCheck, "MachineHealthChecks", "health-checks");
  // The kinds of template that the control planes name, each once, by `group/kind`, by the field of the contract at which
  // the extension reads them: every KubeadmControlPlane, and of the other kinds the objects that are rows, those that a
  // Cluster names (P1).
  const templateReferences = new Map<string, ContractReference>();

  for (const controlPlane of kubeadmItems) {
    for (const { reference } of kubeadmTemplateReferencesOf(controlPlane)) {
      templateReferences.set(`${reference.apiGroup}/${reference.kind}`, reference);
    }
  }

  const named = new Set(
    clusterItems.flatMap((cluster) => {
      const reference = contractReferenceOf(fieldsOf(cluster.spec)?.controlPlaneRef);

      return reference === undefined
        ? []
        : [`${reference.apiGroup}/${reference.kind}/${namespaceOf(cluster) ?? ""}/${reference.name}`];
    }),
  );

  for (const [id] of others) {
    const { store, resolution } = controlPlanes.get(id) ?? {};

    if (store === undefined || resolution?.state !== "resolved") continue;
    for (const controlPlane of loadedOf(store)) {
      if (!named.has(`${id}/${namespaceOf(controlPlane) ?? ""}/${nameOf(controlPlane) ?? ""}`)) continue;
      for (const { reference } of providerTemplateOfControlPlane(controlPlane, resolution.contract)) {
        templateReferences.set(`${reference.apiGroup}/${reference.kind}`, reference);
      }
    }
  }

  const templates = providerKinds([...templateReferences.values()], definitions, "control-plane-templates");
  const tenants = tenantKind(
    others.map(([, reference]) => reference),
    definitions,
  );
  const readKinds = [
    clusters,
    ...controlPlanes.values(),
    machines,
    healthChecks,
    ...templates.values(),
    ...(tenants === undefined ? [] : [tenants]),
  ];

  return {
    referenceIds: [...new Set([...others.map(([id]) => id), ...templateReferences.keys()])].sort(),
    clusters,
    controlPlanes,
    machines,
    healthChecks,
    templates,
    tenants,
    readKinds,
    stores: uniqueStores(readKinds),
  };
}

// A kind of template of a provider at the version that the references of the ClusterClasses name, with the API that the
// host registered for the kind at that version (SPEC-0012, P13); none for a version that the host has no API for.
export interface ClassTemplateKind extends KindDescriptor {
  readonly apiVersion: string;
  readonly api: ReturnType<typeof Renderer.K8sApi.apiManager.getApiByKind>;
}

// The kinds of the templates of the providers that some ClusterClasses name, by `classTemplateKey`, for the page of the
// ClusterClasses and for the reads of the details of one class alone (SPEC-0012, P13, P14): one for each version that a
// reference names of a kind, since the reference of a class carries its version, so that each link takes its object from
// the version that its own reference names, and no definition is asked for. The templates of the kubeadm providers are
// never among them (P8; `providerTemplatesOf`). The resource, for the permission of a refusal, is that of the API; with
// no API nothing is read, and the kind in lower case stands for it.
export function classTemplateKindsOf(classes: readonly KubeObjectData[]): Map<string, ClassTemplateKind> {
  const kinds = new Map<string, ClassTemplateKind>();

  for (const { kind, apiVersion } of classes.flatMap(providerTemplatesOf)) {
    const key = classTemplateKey(apiVersion, kind);

    if (kinds.has(key)) continue;

    const api = Renderer.K8sApi.apiManager.getApiByKind(kind, apiVersion);

    kinds.set(key, {
      kind,
      noun: `${kind} objects`,
      feeds: "class-templates",
      group: apiVersion.split("/")[0],
      resource: api?.apiResource ?? kind.toLowerCase(),
      apiVersion,
      api,
    });
  }
  return kinds;
}

// What the page of the ClusterClasses reads beside its rows (SPEC-0012, "What the view reads", "The reads"), the store
// of each once, in the order of the page (SPEC-0004, P19):
//
// - the Clusters, which it counts by the class that their topology names (P4), and which no model of a class takes;
// - the templates of the providers that the classes read name, each kind at the version of its reference (P13), for the
//   links of their details.
//
// The ClusterClasses, its rows, come before both. The order is the one in which the kinds are followed past the budget
// of the watches of a page (SPEC-0004, P19): the Clusters, which the rows count, before the templates, which the
// details alone take.
//
// No MachinePool, no Machine and no control plane is among them, so the health of a Cluster is that of its own
// conditions, which the count says; and no template of the kubeadm providers, which this page never reads (P8).
export interface ClusterClassPageKinds {
  readonly clusters: ReadKind;
  // The templates of the providers that the classes name, by `classTemplateKey`; a kind that the host has no API for has
  // no store (P13).
  readonly templates: ReadonlyMap<string, ReadKind & { readonly apiVersion: string }>;
  readonly readKinds: readonly ReadKind[];
  readonly stores: readonly PageStore[];
}

// The classes are those that the page read, in the namespaces that it has loaded.
export function clusterClassPageKinds(
  classStore: PageStore,
  classes: readonly KubeObjectData[],
): ClusterClassPageKinds {
  const clusters = contextClustersKind("class-clusters");
  const templates = new Map(
    [...classTemplateKindsOf(classes)].map(([key, { api, ...kind }]) => [
      key,
      {
        ...kind,
        store:
          api === undefined ? undefined : (Renderer.K8sApi.apiManager.getStore(api) as unknown as AnyStore | undefined),
      },
    ]),
  );
  const readKinds = [clusters, ...templates.values()];

  return { clusters, templates, readKinds, stores: uniqueStores([clusterClassesKind(classStore), ...readKinds]) };
}

// What the page of the health checks reads (SPEC-0013, P13), the store of each once, in the order of the page (SPEC-0004,
// P19): the Clusters, for the pause and for the link of the Cluster column, and the Machines, of which the model of a
// check takes those that its targets name (SPEC-0003, P11). It names no kind of a provider, so it asks for no definition,
// and no Secret, no KubeadmConfig, no Node and no template or request of a remediation ("The reads").
export interface MachineHealthCheckPageKinds {
  readonly clusters: ReadKind;
  readonly machines: ReadKind;
  readonly readKinds: readonly ReadKind[];
  readonly stores: readonly PageStore[];
}

export function machineHealthCheckPageKinds(checkStore: PageStore): MachineHealthCheckPageKinds {
  const clusters = contextClustersKind("check-clusters");
  const machines = modelKind(Machine, "Machines", "check-machines");
  const readKinds = [clusters, machines];

  return { clusters, machines, readKinds, stores: uniqueStores([machineHealthChecksKind(checkStore), ...readKinds]) };
}

// What the page of the drain rules reads (SPEC-0013, P13), the store of each once, in the order of the page (SPEC-0004,
// P19): the Clusters and the Machines, whose labels tell which Machines a rule applies to (P10). It names no kind of a
// provider, so it asks for no definition, and reads no Secret, no Node and no Pod ("The reads").
export interface MachineDrainRulePageKinds {
  readonly clusters: ReadKind;
  readonly machines: ReadKind;
  readonly readKinds: readonly ReadKind[];
  readonly stores: readonly PageStore[];
}

export function machineDrainRulePageKinds(ruleStore: PageStore): MachineDrainRulePageKinds {
  const clusters = contextClustersKind("rule-clusters");
  const machines = modelKind(Machine, "Machines", "rule-machines");
  const readKinds = [clusters, machines];

  return { clusters, machines, readKinds, stores: uniqueStores([machineDrainRulesKind(ruleStore), ...readKinds]) };
}

// A kind of pool that the claims of their page name, resolved by the rule of a pool (SPEC-0015, P4). It has no store
// while its definition is not read, and none for a kind with no namespace, which the page does not read ("Notes and
// deviations").
export interface PoolKind extends ReadKind {
  readonly resolution: ResolvedPool;
}

// What the page of the IP addresses reads beside its rows (SPEC-0015, "What the views read"), the store of each once, in
// the order of the page (SPEC-0004, P19):
//
// - the Clusters, as the context of the model of a claim, for its pause and the floor of its wait, and for the link of
//   the Cluster column (P5);
// - the IPAddresses, joined in the rows and held by the notice (P8, P9);
// - the Machines, one of which names the owner of a claim (P5), and which no model of a claim takes;
// - the kinds of pool that the claims read name, each through its definition (P4).
//
// Of the kinds of the controller owners of the claims it reads the definitions alone, for a link of the details (P7).
//
// It names no MachineHealthCheck and no other kind of the context, which no rule of the model of a claim reads
// (SPEC-0003, "What it takes and returns"), no Secret and no KubeadmConfig ("Safety").
export interface IPAddressPageKinds {
  // The kinds of pool that the claims and the addresses name and those of the controller owners of the claims, by
  // `group/kind`, sorted, each once, for the GET of the definitions that the store of definitions does not give
  // (SPEC-0004, P3).
  readonly referenceIds: readonly string[];
  readonly clusters: ReadKind;
  readonly addresses: ReadKind;
  readonly machines: ReadKind;
  readonly pools: ReadonlyMap<string, PoolKind>;
  // The definitions of the kinds of the controller owners of the claims, by `group/kind`, for the link of an owner in the
  // details (P7): no store is read for them.
  readonly owners: ReadonlyMap<string, ResolvedPool>;
  readonly readKinds: readonly ReadKind[];
  readonly stores: readonly PageStore[];
}

// The claims are those that the page read, in the namespaces that it has loaded, whatever a filter of the list shows of
// them, so that a filter changes no store.
export function ipAddressPageKinds(
  items: readonly KubeObjectData[],
  claimStore: PageStore,
  definitions: DefinitionReads,
  // The IPAddresses that the page read, in the namespaces that it has loaded: their details show their own pool (P7).
  addressItems: readonly KubeObjectData[] = [],
): IPAddressPageKinds {
  const references = new Map<string, ContractReference>();

  for (const object of [...items, ...addressItems]) {
    const reference = poolReferenceOf(object);

    // No kind of Cluster API is a pool, whatever a claim names, so none is read for one ("Safety").
    if (reference === undefined || isClusterApiKind(reference.apiGroup, reference.kind)) continue;
    references.set(`${reference.apiGroup}/${reference.kind}`, reference);
  }

  const clusters = contextClustersKind("claim-clusters");
  const addresses = modelKind(IPAddress, "IPAddresses", "claim-addresses");
  const machines = modelKind(Machine, "Machines", "claim-machines");
  const pools = new Map([...references].map(([id, reference]) => [id, poolKind(reference, definitions)]));
  const owners = claimOwnerKindsOf(items, definitions);
  const readKinds = [clusters, addresses, machines, ...pools.values()];

  return {
    referenceIds: [...new Set([...references.keys(), ...owners.keys()])].sort(),
    clusters,
    addresses,
    machines,
    pools,
    owners,
    readKinds,
    stores: uniqueStores([ipAddressClaimsKind(claimStore), ...readKinds]),
  };
}

// The definitions of the kinds of the controller owners of these claims, by `group/kind`, for the link of an owner to the
// details of the host (SPEC-0015, P7), resolved by the rule of a pool, since the contract asks no label of the kind of an
// owner either: an infrastructure machine, or an object between it and the claim (fact 3). No object of these kinds is
// read. A kind of Cluster API is left out, whose link the details do not give, and so is one of the core group, which no
// definition defines.
export function claimOwnerKindsOf(
  claims: readonly KubeObjectData[],
  definitions: DefinitionReads,
): ReadonlyMap<string, ResolvedPool> {
  const owners = new Map<string, ResolvedPool>();

  for (const claim of claims) {
    const owner = controllerOwnerOf(claim);

    if (owner === undefined || owner.group === "" || isClusterApiKind(owner.group, owner.kind)) continue;

    const { group: apiGroup, kind, name } = owner;
    const id = `${apiGroup}/${kind}`;

    if (!owners.has(id)) owners.set(id, resolvePool({ apiGroup, kind, name }, definitions.readOf(apiGroup, kind)));
  }
  return owners;
}

// The kind of a pool, through its definition, with the store that the host has for it at the version of P4.
function poolKind(reference: ContractReference, definitions: DefinitionReads): PoolKind {
  const { apiGroup, kind } = reference;
  const resolution = resolvePool(reference, definitions.readOf(apiGroup, kind));
  const resolved = resolution.state === "resolved" ? resolution : undefined;
  const store = resolved?.namespaced === true ? storeOfKind(kind, resolved.apiVersion) : undefined;

  return {
    ...descriptorOf(store, kind, `${kind} objects`, "claim-pools", apiGroup, resolved?.plural ?? kind.toLowerCase()),
    resolution,
  };
}

// What the page of the ClusterResourceSets reads beside its rows (SPEC-0014, "What the views read"), the store of each
// once: the Clusters and the ClusterResourceSetBindings, which say what a set reaches and what it applied (P5). It names
// no Secret and no ConfigMap, which a set does ("Safety"), and no other kind of the context, which no rule of the model
// of a set reads (SPEC-0003, "What it takes and returns").
export interface ClusterResourceSetPageKinds {
  readonly clusters: ReadKind;
  readonly bindings: ReadKind;
  readonly readKinds: readonly ReadKind[];
  readonly stores: readonly PageStore[];
}

export function clusterResourceSetPageKinds(setStore: PageStore): ClusterResourceSetPageKinds {
  const clusters = contextClustersKind("add-on-clusters");
  const bindings = modelKind(ClusterResourceSetBinding, "ClusterResourceSetBindings", "add-on-bindings");
  const readKinds = [clusters, bindings];

  return { clusters, bindings, readKinds, stores: uniqueStores([clusterResourceSetsKind(setStore), ...readKinds]) };
}

// The ExtensionConfigs as the rows of their page (SPEC-0015, P10), a kind with no namespace, and as what the panel of one
// reads through a store of its own (`extension-configs-read.ts`).
export const EXTENSION_CONFIGS: KindDescriptor = {
  kind: ExtensionConfig.kind,
  noun: "ExtensionConfigs",
  feeds: "rows",
  group: "runtime.cluster.x-k8s.io",
  resource: ExtensionConfig.crd.plural,
  scope: "cluster",
};

export function extensionConfigsKind(store: AnyStore): ReadKind & { readonly store: AnyStore } {
  return { store, ...EXTENSION_CONFIGS };
}

// The ClusterClasses that both read, for "Used by" alone (SPEC-0015, P11).
export const EXTENSION_CLASSES: KindDescriptor = {
  kind: ClusterClass.kind,
  noun: "ClusterClasses",
  feeds: "extension-classes",
  group: "cluster.x-k8s.io",
  resource: ClusterClass.crd.plural,
};

// What the page of the runtime extensions reads beside its rows (SPEC-0015, "What the views read"), the store of each
// once: the ClusterClasses, for "Used by" alone. It names no Secret, which the annotation of the CA does (P14).
export interface ExtensionConfigPageKinds {
  readonly classes: ReadKind;
  readonly readKinds: readonly ReadKind[];
  readonly stores: readonly PageStore[];
}

export function extensionConfigPageKinds(extensionStore: PageStore): ExtensionConfigPageKinds {
  const classes: ReadKind = { store: storeOfModel(ClusterClass), ...EXTENSION_CLASSES };
  const readKinds = [classes];

  return { classes, readKinds, stores: uniqueStores([extensionConfigsKind(extensionStore), ...readKinds]) };
}

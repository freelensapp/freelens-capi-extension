/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The reads of a view of one Cluster whose namespace the page does not read (SPEC-0004, P31): the details of the
// extension opened by their address on a namespace that the filter leaves out, or the panel in the details of the
// host, which can open with no page of the extension mounted; and the tree of a Cluster, which reads through nothing
// else (SPEC-0005, P6). It reads its Cluster and the objects of its Cluster in that namespace through stores of its
// own, whatever namespaces the filter selects (SPEC-0001, A13):
//
// - one instance of the `KubeObjectStore` subclass of the model of each kind that it reads, the Cluster included,
//   built with the API that the host registered for that kind, and never registered, so that the store that the host
//   returns for that API stays its own;
// - for a kind of a provider that a reference of what it read names, one `ProviderObjectStore`, built with the API
//   that the host registered for that kind at the version of its contract;
// - in the effect that the view opens: for each store, one `loadAll` of its namespace, then, once it has ended, its
//   `subscribe`, under one `AbortController` that the effect creates, as the host does for its own subscriptions.
//   Each store reads under a controller of its own, which that one aborts, so that a store that the view no longer
//   needs stops alone: a store that the view needs later, as a reference names a kind of a provider, starts as it is
//   built, and when the host registers the APIs again, as it does after its store of definitions failed, the stores
//   built on the old ones stop as those of the new ones start. When the view closes, every subscription ends.
//
// The kinds of a view are its parameter (SPEC-0005, P6): the details of a Cluster and the panel in the details of the
// host read the kinds of SPEC-0004, and follow the references of their Cluster alone; the tree reads more kinds,
// follows every reference that it places an object by, through the two functions of `references.ts` that the tree
// uses too, which say which objects of the Cluster it follows and what each of them names, and reads the
// ClusterClasses in the namespace that the class reference of its Cluster names, and no other, once the Cluster is
// read. When that is another namespace than that of the Cluster, the filter of the reads holds both, and every other
// store keeps the namespace of the Cluster alone; when the reference names another namespace, the store of
// ClusterClasses stops, the view forgets it, and a new one reads the namespace now named.
//
// The stores are built in the effect, once for each API and namespace, so that the second run of an effect that
// Freelens dev renders in `React.StrictMode` builds nothing more, and a view that never mounts builds nothing. Each
// store keeps its own loaded namespaces and its own items, so the read touches nothing that the page, or a list of the
// host, reads, and its failures give the state of the view alone (P25). The view takes its context from the items of
// its stores, which hold its namespaces alone, and not from their `contextItems`, which follow the filter, and builds
// the indexes of that context again only when what they read changes, as the list does.
//
// A refresh of the view (SPEC-0005, P23) ends the read of every store, its load, its watch and its reload, and starts
// it again on the same store, which keeps its objects meanwhile; each load that it starts is a refresh, which the
// state of the reads tells from a first load. It forgets the definitions whose read was refused or failed, and asks
// for those again.
//
// It reads no kind of the operator and no Deployment itself: `start` holds the read of the providers of the frame,
// which every view of the frame shares and from which the context takes `controllers` (SPEC-0006, P20), and its first
// loads count the first read of that read, so that the tree computes its expansion once `controllers` is given. The
// details read no ClusterClass in another namespace than that of their Cluster (SPEC-0001, R3.12): the model notes
// it.
//
// The details of a Machine outside the namespaces of the filter, and the panel of the Machines in the details of the
// host, read the same way, under the same rules (SPEC-0008, P7): the name of the view is then that of a Machine, and its
// Cluster the one that `spec.clusterName` of that Machine names in its namespace, found once the Machines of the
// namespace are read. Such a view reads, through the models, the Machines of the namespace, the control plane Machines
// of its Cluster among them, the Clusters, the owner kinds, the KubeadmControlPlanes and the MachineHealthChecks; the
// kind of control plane that its Cluster names, at the version of its contract; and the kinds of bootstrap object and
// of infrastructure machine that its Machine names (P8), which it gives apart from the context of the model, since no
// model takes them, but a KubeadmConfig, which its details open in the tree with no read of it. It reads nothing else:
// no KubeadmConfig, no ClusterClass, no infrastructure cluster and no TenantControlPlane. The
// stores of the kinds that the Machine and its Cluster name start a step after those of the models, as those that the
// references of the tree name do, and stop when the Machine is not there any more.
//
// The details of a MachinePool outside the namespaces of the filter, and the panel of the MachinePools in the details
// of the host, read the same way too (SPEC-0010, "The reads"): the name of the view is then that of a MachinePool, and
// its Cluster the one that `spec.clusterName` of that pool names in its namespace, found once the MachinePools of the
// namespace are read. Such a view reads, through the models, the MachinePools, the Clusters, the Machines and the
// MachineHealthChecks of the namespace; and the kinds of infrastructure pool and of bootstrap config that its pool
// names, each at the version of its contract, which it gives apart from the context of the model too, but a
// KubeadmConfig, which its details open in the tree with no read of it (P11). It reads nothing else: no KubeadmConfig,
// no MachineSet, no MachineDeployment, no control plane, no ClusterClass, no infrastructure cluster and no
// TenantControlPlane. The stores of the kinds that the pool names start a step after those of the models, and stop when
// the pool is not there any more.
//
// The details of a ClusterClass outside the namespaces of the filter, and the panel of the ClusterClasses in the details
// of the host, read the same way too (SPEC-0012, P14): the name of the view is then that of a ClusterClass, and the view
// has no Cluster of its own, whatever Cluster of the namespace has the name of the class. Such a view reads, through the
// models, the ClusterClasses of the namespace and the Clusters, which it counts; and the templates of the providers that
// its class names, each kind at the version that its reference carries (P13), so it asks for no definition. It reads
// nothing else: no template of the kubeadm providers (P8), no Machine, no MachinePool and no control plane. The stores of
// the templates start a step after those of the models, and stop when the class is not there any more.
//
// The details of a MachineDeployment outside the namespaces of the filter, and the panel of the MachineDeployments in
// the details of the host, read the same way too (SPEC-0009, P13): the name of the view is then that of a
// MachineDeployment, and its Cluster the one that `spec.clusterName` of that object names in its namespace, found once
// the MachineDeployments of the namespace are read. Such a view reads, through the models, the MachineDeployments, the
// MachineSets, the Machines, the Clusters and the MachineHealthChecks of the namespace; and the kinds of template of a
// provider that its MachineDeployment names (P12), each at the version of its contract, which it gives apart from the
// context of the model too, but a KubeadmConfigTemplate, which its details open in the tree with no read of it. It
// reads nothing else: no KubeadmConfigTemplate, no KubeadmConfig, no MachinePool, no control plane, no ClusterClass, no
// infrastructure cluster and no TenantControlPlane. The stores of the kinds that the object names start a step after
// those of the models, and stop when the object is not there any more.
//
// The details of a MachineSet outside the namespaces of the filter, and the panel of the MachineSets in the details of
// the host, read the same kinds the same way (SPEC-0009, P13): the name of the view is then that of a MachineSet, its
// Cluster the one that `spec.clusterName` of that object names, and the templates those that its own spec names; the
// MachineDeployments are read for the one that controls it.
//
// The details of a MachineHealthCheck outside the namespaces of the filter, and the panel of the MachineHealthChecks in
// the details of the host, read the same way too (SPEC-0013, P13): the name of the view is then that of a
// MachineHealthCheck, and its Cluster the one that `spec.clusterName` of that check names in its namespace, found once
// the checks of the namespace are read. Such a view reads, through the models, the MachineHealthChecks, the Clusters
// and the Machines of the namespace, and nothing else: it follows no reference, that of the template of its remediation
// requests among them, so it asks for no definition.
//
// The details of a KubeadmControlPlane outside the namespaces of the filter, or in a namespace that the page of the
// control planes reads with a kind that it does not follow, and the panel of the KubeadmControlPlanes in the details of
// the host, read the same way too (SPEC-0011, P15): the name of the view is then that of a KubeadmControlPlane, and the
// view has no Cluster of its own, whatever Cluster of the namespace has that name: the one whose reference names the
// control plane is found among the Clusters of the namespace, as on the page (P2). Such a view reads, through the
// models, the KubeadmControlPlanes, the Clusters, the Machines and the MachineHealthChecks of the namespace; and the
// kind of template of the infrastructure machines that its control plane names, at the version of its contract, which
// it gives apart from the context of the model too. It reads nothing else: no KubeadmConfig, no KubeadmConfigTemplate,
// no KubeadmControlPlaneTemplate (P13), no MachineSet, no MachineDeployment, no MachinePool, no control plane of
// another provider, no ClusterClass, no infrastructure cluster and no TenantControlPlane. The store of the template
// starts a step after those of the models, and stops when the control plane is not there any more.
//
// The details of an IPAddressClaim or of an IPAddress outside the namespaces of the filter, and the panels of the two
// kinds in the details of the host, read the same way too (SPEC-0015, P7, "What the views read"): the name of the view
// is then that of a claim or of an address, and the view has no Cluster of its own, whatever Cluster of the namespace
// has that name: the one of a claim is found among the Clusters of the namespace, by its field or by its label, as on
// the page (P5). Such a view reads, through the models, the IPAddressClaims, the IPAddresses, the Clusters and the
// Machines of the namespace; the kinds of pool that these claims and these addresses name, each at the version of P4,
// but a kind of Cluster API, which is no pool, and one with no namespace, which is a link by its definition alone; and,
// of the kinds of the controller owners of the claims, the definitions and no object. It reads nothing else: no
// MachineHealthCheck, no MachineSet, no control plane, no KubeadmConfig, no Secret and no infrastructure cluster or
// machine. The stores of the pools start a step after those of the models.
//
// The tree of a Cluster reads the definitions of the kinds of pool that the claims and the addresses of its namespace
// name, for the link of the pool and the provider of a claim (SPEC-0015, P7), and never a pool: it builds no store for
// one, and its first loads do not wait for these definitions.
//
// The details of a control plane of another provider, outside the namespaces of the filter or in a namespace that the page
// reads with a kind that it does not follow, read the same way too (SPEC-0011, P14, P15): the name of the view is then
// that of the control plane, whose group and kind the kinds of the view hold, and the view has no Cluster of its own
// either. The reference of a Cluster alone tells such a kind as that of a control plane (P1), so the view reads the
// Clusters of the namespace first, and nothing more while none of them names that group, that kind and that name: no
// definition, no Machine and no MachineHealthCheck; nor does it ever read a kind of Cluster API, whatever a Cluster
// names. Once one names it, the view reads that kind, through its definition at the version of its contract, the
// Machines, the MachineHealthChecks, and the kind of template of the infrastructure machines that this control plane
// names; and, of a KamajiControlPlane, the TenantControlPlanes, as below. It reads nothing else, and every store but that
// of the Clusters stops when no Cluster names the control plane any more.
//
// For a Cluster whose control plane reference names a KamajiControlPlane, and for a view of one KamajiControlPlane,
// while the Kamaji extension is enabled and the cluster serves the kind, it reads the TenantControlPlanes of Kamaji in
// the namespace of the Cluster, for the row Tenant alone (SPEC-0028, P16): through one more store of its own, a
// `ProviderObjectStore` built with the API that the host registered for the kind at `v1alpha1`, never registered,
// beside the models and the references of its kinds. It builds that store once its first loads have ended, so that its
// load is never one of them: the tree, which waits for the first load of every store that the read has built
// (SPEC-0005, P13), never waits for it. The store stops, and the view forgets it, when the Kamaji extension is disabled
// or uninstalled.
//
// For the tree alone, it reads the Warning events of the namespace of the Cluster, for the column Events (SPEC-0017, P8
// to P13), whatever the number of nodes through one list and one watch: those of a store that `events-read.ts` makes,
// once for the life of the read, held as that of the tenants, built once the first loads have ended, refreshed and
// ended with the others. A list of the events that is refused or that fails starts no watch, and a watch that the
// cluster refuses is ended by that module and told here (P2, P12). The events are no part of `objects`, so that an
// event that comes or goes builds no index and no tree again (P13), nor of `kinds`.

import { Renderer } from "@freelensapp/extensions";
import { compareStructural, computed, observable, reaction, runInAction } from "mobx";
import { contextVersions, indexContext } from "../../common/views/context";
import { warningsByUid } from "../../common/views/events";
import { fieldsOf, nameOf, textOf } from "../../common/views/objects";
import {
  failureOf,
  firstLoadsEnded,
  heldFailures,
  NO_READS,
  namespaceRead,
  reduceReads,
} from "../../common/views/read-state";
import {
  classReferenceOf,
  contractReferenceOf,
  followedObjectsOf,
  followedReferencesOf,
  isClusterApiKind,
  isKubeadmControlPlane,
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
import { Cluster, ClusterStore } from "../api/cluster/cluster-v1beta2";
import { ClusterClass, ClusterClassStore } from "../api/cluster-class/cluster-class-v1beta2";
import { ClusterResourceSet, ClusterResourceSetStore } from "../api/cluster-resource-set/cluster-resource-set-v1beta2";
import {
  ClusterResourceSetBinding,
  ClusterResourceSetBindingStore,
  KubeadmConfig,
  KubeadmConfigStore,
  KubeadmConfigTemplate,
  KubeadmConfigTemplateStore,
} from "../api/context/context-models";
import { IPAddress, IPAddressStore } from "../api/ip-address/ip-address-v1beta2";
import { IPAddressClaim, IPAddressClaimStore } from "../api/ip-address-claim/ip-address-claim-v1beta2";
import {
  KubeadmControlPlane,
  KubeadmControlPlaneStore,
} from "../api/kubeadm-control-plane/kubeadm-control-plane-v1beta2";
import { Machine, MachineStore } from "../api/machine/machine-v1beta2";
import { MachineDeployment, MachineDeploymentStore } from "../api/machine-deployment/machine-deployment-v1beta2";
import { MachineDrainRule, MachineDrainRuleStore } from "../api/machine-drain-rule/machine-drain-rule-v1beta2";
import { MachineHealthCheck, MachineHealthCheckStore } from "../api/machine-health-check/machine-health-check-v1beta2";
import { MachinePool, MachinePoolStore } from "../api/machine-pool/machine-pool-v1beta2";
import { MachineSet, MachineSetStore } from "../api/machine-set/machine-set-v1beta2";
import { DefinitionReads } from "./definitions";
import { EVENT_KIND, eventsStoreOf } from "./events-read";
import { storeKey } from "./page-reads";
import { claimOwnerKindsOf, classTemplateKindsOf, KUBEADM_CONTROL_PLANE } from "./page-stores";
import { ProviderObjectStore } from "./provider-object-store";
import { holdProvidersRead, providersFirstReadEnded, providersObjects, readProvidersAnew } from "./providers-read";
import { StoreAdapter } from "./store-adapter";
import { tenantApi, tenantGate } from "./tenant-reads";

import type {
  ClusterObject,
  ClusterResourceSetObject,
  IPAddressClaimObject,
  KubeObjectData,
  MachineDeploymentObject,
  MachineHealthCheckObject,
  MachineObject,
  MachinePoolObject,
  MachineSetObject,
} from "../../common/status/index";
import type { ClassTemplateObjects } from "../../common/views/cluster-class-details";
import type { ContextIndex, ContextObjects, KindObjects, ProviderKindObjects } from "../../common/views/context";
import type { KindDescriptor, KindFeeds, ReadEvent, ReadFailure, ReadsState } from "../../common/views/read-state";
import type {
  ContractReference,
  FollowedReference,
  ResolvedPool,
  ResolvedReference,
} from "../../common/views/references";
import type { TenantObjects } from "../../common/views/tenant";
import type { EventsRead } from "../../common/views/tree-events";
import type { ClusterSource } from "./cluster-source";
import type { ClassTemplateKind } from "./page-stores";
import type { HostStore, Load, ReadStore, ReadsListener } from "./store-adapter";

type HostObject = Renderer.K8sApi.KubeObject;

// The API that the host registered for a kind, as the stores of the view take it.
type HostApi = ConstructorParameters<typeof ProviderObjectStore>[0];

// A store of the view's own, as it reads it: through an adapter, which tells the view its loads and their failures,
// and its items, which hold the namespace of the store alone.
type OwnStore = HostStore<HostObject> & { readonly items: readonly HostObject[] };

// A kind of Cluster API that a view reads, with the store class of its model, its noun, what the status model takes
// from it, and where it reads it: in the namespace of its Cluster, or, for the ClusterClasses of the tree, in the one
// that the class reference of the Cluster names (SPEC-0005, P6).
export interface ModelKind {
  readonly model: { readonly kind: string; readonly crd: { readonly apiVersions: readonly string[]; plural: string } };
  readonly Store: new (api: never) => unknown;
  readonly noun: string;
  readonly feeds: KindFeeds;
  readonly where: "cluster" | "class";
}

// The kind that every view of the namespace reads, the Clusters, the others that the context of a Cluster takes, and
// those that the tree adds.
type EveryViewKind = "clusters";
type ContextKind =
  | EveryViewKind
  | "machines"
  | "machinePools"
  | "healthChecks"
  | "machineSets"
  | "machineDeployments"
  | "kubeadmControlPlanes"
  | "clusterClasses";
type TreeKind =
  | "kubeadmConfigs"
  | "kubeadmConfigTemplates"
  | "clusterResourceSets"
  | "clusterResourceSetBindings"
  | "ipAddressClaims"
  | "ipAddresses";
// The kind that a view of one Machine and a view of one MachineDrainRule read, and no view of a Cluster (SPEC-0013, P12,
// P13).
type DrainRuleKind = "drainRules";

// The kinds of a view of one Cluster (SPEC-0005, P6), of one Machine (SPEC-0008, P7), of one MachinePool (SPEC-0010,
// "The reads"), of one MachineDeployment or of one MachineSet (SPEC-0009, P13), of one MachineHealthCheck (SPEC-0013,
// P13), of one control plane, a KubeadmControlPlane or one of another provider (SPEC-0011, P15), or of one ClusterClass
// (SPEC-0012, P14): the models that it reads, and the references that it follows to the kinds of a provider, those of
// its Cluster alone, every one that the tree places an object by, those of its Machine with the control plane reference
// of the Cluster of that Machine, those of its MachinePool alone, those of the two templates of its MachineDeployment
// or of its MachineSet alone, that of its control plane to the template of its infrastructure machines, with that of
// the Cluster that names a control plane of another provider, those of the templates of its ClusterClass, or, for a
// view of one IPAddressClaim or of one IPAddress (SPEC-0015, P7), those of the claims and of the addresses of the
// namespace to their pools, and none for a MachineHealthCheck, a MachineDrainRule or a ClusterResourceSet (SPEC-0014,
// P4). A view of one Machine reads no ClusterClass, a view of one MachinePool no MachineSet, no MachineDeployment and no
// KubeadmControlPlane either, a view of one MachineDeployment or of one MachineSet no MachinePool, no
// KubeadmControlPlane and no ClusterClass, a view of one KubeadmControlPlane no MachineSet, no MachineDeployment, no
// MachinePool and no ClusterClass, a view of one MachineHealthCheck nothing but the checks, the Clusters and the
// Machines, a view of one MachineDrainRule nothing but the rules, the Clusters and the Machines, a view of one
// IPAddressClaim or of one IPAddress nothing but the two kinds, the Clusters and the Machines, a view of one
// ClusterResourceSet nothing but the sets, their bindings and the Clusters, and a view of one ClusterClass nothing but
// the ClusterClasses and the Clusters, so the models of every other kind are ones that a view may leave out.
export interface ViewKinds {
  readonly models: Readonly<Record<EveryViewKind, ModelKind>> &
    Readonly<Partial<Record<Exclude<ContextKind, EveryViewKind> | TreeKind | DrainRuleKind, ModelKind>>>;
  readonly references:
    | "cluster"
    | "tree"
    | "machine"
    | "machine-pool"
    | "machine-deployment"
    | "machine-set"
    | "machine-health-check"
    | "machine-drain-rule"
    | "ip-address"
    | "cluster-resource-set"
    | "kubeadm-control-plane"
    | "other-control-plane"
    | "cluster-class";
  // Of a view of one control plane of another provider alone, "other-control-plane": its kind, which no model reads
  // (SPEC-0011, P14, P15).
  readonly controlPlane?: { readonly group: string; readonly kind: string };
}

const CONTEXT_KINDS: Readonly<Record<ContextKind, ModelKind>> = {
  clusters: { model: Cluster, Store: ClusterStore, noun: "Clusters", feeds: "rows", where: "cluster" },
  machines: { model: Machine, Store: MachineStore, noun: "Machines", feeds: "machines", where: "cluster" },
  machineSets: {
    model: MachineSet,
    Store: MachineSetStore,
    noun: "MachineSets",
    feeds: "machine-sets",
    where: "cluster",
  },
  machineDeployments: {
    model: MachineDeployment,
    Store: MachineDeploymentStore,
    noun: "MachineDeployments",
    feeds: "parts",
    where: "cluster",
  },
  machinePools: {
    model: MachinePool,
    Store: MachinePoolStore,
    noun: "MachinePools",
    feeds: "machine-pools",
    where: "cluster",
  },
  kubeadmControlPlanes: {
    model: KubeadmControlPlane,
    Store: KubeadmControlPlaneStore,
    noun: "KubeadmControlPlanes",
    feeds: "parts",
    where: "cluster",
  },
  healthChecks: {
    model: MachineHealthCheck,
    Store: MachineHealthCheckStore,
    noun: "MachineHealthChecks",
    feeds: "health-checks",
    where: "cluster",
  },
  clusterClasses: {
    model: ClusterClass,
    Store: ClusterClassStore,
    noun: "ClusterClasses",
    feeds: "cluster-class",
    where: "cluster",
  },
};

// The IPAddressClaims and the IPAddresses, as the tree reads them; a view of one of them says what they feed in it.
const IPAM_KINDS: Readonly<Record<"ipAddressClaims" | "ipAddresses", ModelKind>> = {
  ipAddressClaims: {
    model: IPAddressClaim,
    Store: IPAddressClaimStore,
    noun: "IPAddressClaims",
    feeds: "nodes",
    where: "cluster",
  },
  ipAddresses: { model: IPAddress, Store: IPAddressStore, noun: "IPAddresses", feeds: "nodes", where: "cluster" },
};

// The ClusterResourceSets and their bindings, as the tree reads them; a view of a set, or of a Cluster, says what they
// feed in it (SPEC-0014, "What the views read").
const ADD_ON_KINDS: Readonly<Record<"clusterResourceSets" | "clusterResourceSetBindings", ModelKind>> = {
  clusterResourceSets: {
    model: ClusterResourceSet,
    Store: ClusterResourceSetStore,
    noun: "ClusterResourceSets",
    feeds: "nodes",
    where: "cluster",
  },
  clusterResourceSetBindings: {
    model: ClusterResourceSetBinding,
    Store: ClusterResourceSetBindingStore,
    noun: "ClusterResourceSetBindings",
    feeds: "bindings",
    where: "cluster",
  },
};

// The kinds that the details of a Cluster and the panel in the details of the host read (SPEC-0004, "What the view
// reads", P31), the ClusterResourceSets and their bindings among them, for the section Add-ons (SPEC-0014, P3).
export const CLUSTER_VIEW_KINDS: ViewKinds = {
  models: {
    ...CONTEXT_KINDS,
    clusterResourceSets: { ...ADD_ON_KINDS.clusterResourceSets, feeds: "cluster-add-ons" },
    clusterResourceSetBindings: { ...ADD_ON_KINDS.clusterResourceSetBindings, feeds: "cluster-add-ons" },
  },
  references: "cluster",
};

// The kinds that the tree of a Cluster reads (SPEC-0005, "What the tree reads", P6).
export const TREE_VIEW_KINDS: ViewKinds = {
  models: {
    ...CONTEXT_KINDS,
    clusterClasses: { ...CONTEXT_KINDS.clusterClasses, where: "class" },
    kubeadmConfigs: {
      model: KubeadmConfig,
      Store: KubeadmConfigStore,
      noun: "KubeadmConfigs",
      feeds: "nodes",
      where: "cluster",
    },
    kubeadmConfigTemplates: {
      model: KubeadmConfigTemplate,
      Store: KubeadmConfigTemplateStore,
      noun: "KubeadmConfigTemplates",
      feeds: "nodes",
      where: "cluster",
    },
    ...ADD_ON_KINDS,
    ...IPAM_KINDS,
  },
  references: "tree",
};

// The MachineDrainRules, which no view of a Cluster and no tree reads (SPEC-0013, P13), for the two views that do, each
// with what they feed there.
const DRAIN_RULES_KIND: Omit<ModelKind, "feeds"> = {
  model: MachineDrainRule,
  Store: MachineDrainRuleStore,
  noun: "MachineDrainRules",
  where: "cluster",
};

// The kinds that the details of a Machine read outside the namespaces of the filter, and the panel of the Machines in
// the details of the host (SPEC-0008, "What the view reads", P7): the Machines, the rows of such a view, of which it
// shows one and reads the control plane Machines of its Cluster for the stages of a deletion (P6); the Clusters, as the
// context of the model of a Machine; the owner kinds, of which the section Place names the owner of the Machine; the
// KubeadmControlPlanes, the owner of a control plane Machine, with the threshold of its certificates (P5) and what the
// section Deletion reads of a control plane; the MachineHealthChecks, for the threshold of the tone of the Machine; and
// the MachineDrainRules, for the row Drain rules of the section Place (SPEC-0013, P12, P13); each with what the view of a
// Machine takes from it, as the page of the Machines names it (`machinePageKinds`). It
// reads no ClusterClass, which no section of a Machine reads, and no KubeadmConfig, which the section Bootstrap opens
// in the tree with no read of it (decided by the maintainer on 2026-12-08). The name of such a view is that of its
// Machine.
export const MACHINE_VIEW_KINDS: ViewKinds = {
  models: {
    clusters: { ...CONTEXT_KINDS.clusters, feeds: "clusters" },
    machines: { ...CONTEXT_KINDS.machines, feeds: "rows" },
    machineSets: { ...CONTEXT_KINDS.machineSets, feeds: "machine-owners" },
    machineDeployments: { ...CONTEXT_KINDS.machineDeployments, feeds: "machine-no-section" },
    machinePools: { ...CONTEXT_KINDS.machinePools, feeds: "machine-owners" },
    kubeadmControlPlanes: { ...CONTEXT_KINDS.kubeadmControlPlanes, feeds: "machine-control-planes" },
    healthChecks: CONTEXT_KINDS.healthChecks,
    drainRules: { ...DRAIN_RULES_KIND, feeds: "drain-rules" },
  },
  references: "machine",
};

// The kinds that the details of a MachinePool read outside the namespaces of the filter, and the panel of the
// MachinePools in the details of the host (SPEC-0010, "The reads"): the MachinePools, the rows of such a view, of which
// it shows one; the Clusters, as the context of the model of a pool; the Machines, of which the model takes those that
// the pool controls (SPEC-0003, P10); and the MachineHealthChecks, for the threshold of the tone of those Machines;
// each with what the view of a pool takes from it, as the page of the MachinePools names it (`machinePoolPageKinds`).
// It reads no MachineSet, no MachineDeployment, no control plane and no ClusterClass, which no rule of the model of a
// pool reads, and no KubeadmConfig, which the section Bootstrap opens in the tree with no read of it (SPEC-0010, P11).
// The name of such a view is that of its MachinePool.
export const MACHINE_POOL_VIEW_KINDS: ViewKinds = {
  models: {
    clusters: { ...CONTEXT_KINDS.clusters, feeds: "pool-clusters" },
    machines: { ...CONTEXT_KINDS.machines, feeds: "pool-machines" },
    machinePools: { ...CONTEXT_KINDS.machinePools, feeds: "rows" },
    healthChecks: CONTEXT_KINDS.healthChecks,
  },
  references: "machine-pool",
};

// The kinds that the details of a MachineDeployment read outside the namespaces of the filter, and the panel of the
// MachineDeployments in the details of the host (SPEC-0009, P13): the MachineDeployments, the rows of such a view, of
// which it shows one, the MachineSets, the Machines, the Clusters and the MachineHealthChecks, each with what the page
// of the MachineDeployments takes from it (`machineDeploymentPageKinds`). It reads no MachinePool, no control plane and
// no ClusterClass, which no rule of the model of a MachineDeployment reads, and no KubeadmConfigTemplate, which the
// section Template opens in the tree with no read of it (P12). The name of such a view is that of its
// MachineDeployment.
export const MACHINE_DEPLOYMENT_VIEW_KINDS: ViewKinds = {
  models: {
    clusters: { ...CONTEXT_KINDS.clusters, feeds: "deployment-clusters" },
    machines: { ...CONTEXT_KINDS.machines, feeds: "machines" },
    machineSets: { ...CONTEXT_KINDS.machineSets, feeds: "deployment-sets" },
    machineDeployments: { ...CONTEXT_KINDS.machineDeployments, feeds: "rows" },
    healthChecks: CONTEXT_KINDS.healthChecks,
  },
  references: "machine-deployment",
};

// The kinds that the details of a MachineSet read outside the namespaces of the filter, and the panel of the MachineSets
// in the details of the host (SPEC-0009, P13): the MachineSets, the rows of such a view, of which it shows one, the
// MachineDeployments, the Machines, the Clusters and the MachineHealthChecks, each with what the page of the MachineSets
// takes from it (`machineSetPageKinds`), and no other kind, by the rule of `MACHINE_DEPLOYMENT_VIEW_KINDS`. The name of
// such a view is that of its MachineSet.
export const MACHINE_SET_VIEW_KINDS: ViewKinds = {
  models: {
    clusters: { ...CONTEXT_KINDS.clusters, feeds: "set-clusters" },
    machines: { ...CONTEXT_KINDS.machines, feeds: "machines" },
    machineSets: { ...CONTEXT_KINDS.machineSets, feeds: "rows" },
    machineDeployments: { ...CONTEXT_KINDS.machineDeployments, feeds: "set-owners" },
    healthChecks: CONTEXT_KINDS.healthChecks,
  },
  references: "machine-set",
};

// The kinds that the details of a MachineHealthCheck read outside the namespaces of the filter, and the panel of the
// MachineHealthChecks in the details of the host (SPEC-0013, P13): the MachineHealthChecks, the rows of such a view, of
// which it shows one and finds the others that watch its targets, the Clusters and the Machines, each with what the
// page of the health checks takes from it (`machineHealthCheckPageKinds`), and no other kind. The name of such a view
// is that of its MachineHealthCheck.
export const MACHINE_HEALTH_CHECK_VIEW_KINDS: ViewKinds = {
  models: {
    clusters: { ...CONTEXT_KINDS.clusters, feeds: "check-clusters" },
    machines: { ...CONTEXT_KINDS.machines, feeds: "check-machines" },
    healthChecks: { ...CONTEXT_KINDS.healthChecks, feeds: "rows" },
  },
  references: "machine-health-check",
};

// The kinds that the details of a MachineDrainRule read outside the namespaces of the filter, and the panel of the
// MachineDrainRules in the details of the host (SPEC-0013, P13): the MachineDrainRules, the rows of such a view, of which
// it shows one and finds those tried before it, the Clusters and the Machines, each with what the page of the drain rules
// takes from it (`machineDrainRulePageKinds`), and no other kind. The name of such a view is that of its
// MachineDrainRule.
export const MACHINE_DRAIN_RULE_VIEW_KINDS: ViewKinds = {
  models: {
    clusters: { ...CONTEXT_KINDS.clusters, feeds: "rule-clusters" },
    machines: { ...CONTEXT_KINDS.machines, feeds: "rule-machines" },
    drainRules: { ...DRAIN_RULES_KIND, feeds: "rows" },
  },
  references: "machine-drain-rule",
};

// The kinds that the details of a KubeadmControlPlane read outside the namespaces of the filter, and the panel of the
// KubeadmControlPlanes in the details of the host (SPEC-0011, P15): the KubeadmControlPlanes, the rows of such a view, of
// which it shows one; the Clusters, among which it finds the one that names it (P2); the Machines, of which the model and
// the Members take those that it controls (P10); and the MachineHealthChecks, for the threshold of their tone; each with
// what the page of the control planes takes from it (`controlPlanePageKinds`). It reads no MachineSet, no
// MachineDeployment, no MachinePool and no ClusterClass, which no rule of the model of a control plane reads, and no
// KubeadmConfig, no KubeadmConfigTemplate and no KubeadmControlPlaneTemplate (P13, "Safety"). The name of such a view is
// that of its KubeadmControlPlane.
export const KUBEADM_CONTROL_PLANE_VIEW_KINDS: ViewKinds = {
  models: {
    clusters: { ...CONTEXT_KINDS.clusters, feeds: "control-plane-clusters" },
    kubeadmControlPlanes: { ...CONTEXT_KINDS.kubeadmControlPlanes, feeds: "rows" },
    machines: CONTEXT_KINDS.machines,
    healthChecks: CONTEXT_KINDS.healthChecks,
  },
  references: "kubeadm-control-plane",
};

// The kinds that the details of a control plane of another provider read outside the namespaces of the filter
// (SPEC-0011, P14, P15): the Clusters first, and the others only once one of them names it, with its own kind, which no
// model reads.
export function otherControlPlaneViewKinds(group: string, kind: string): ViewKinds {
  return {
    models: {
      clusters: { ...CONTEXT_KINDS.clusters, feeds: "control-plane-clusters" },
      machines: CONTEXT_KINDS.machines,
      healthChecks: CONTEXT_KINDS.healthChecks,
    },
    references: "other-control-plane",
    controlPlane: { group, kind },
  };
}

// The kinds that the details of a control plane read through stores of their own, by its group and its kind (SPEC-0011,
// P15): those of a KubeadmControlPlane, or those of a control plane of another provider.
export function controlPlaneViewKindsOf(group: string, kind: string): ViewKinds {
  return isKubeadmControlPlane(group, kind)
    ? KUBEADM_CONTROL_PLANE_VIEW_KINDS
    : otherControlPlaneViewKinds(group, kind);
}

// The kinds that the details of a ClusterClass read outside the namespaces of the filter, and the panel of the
// ClusterClasses in the details of the host (SPEC-0012, P14): the ClusterClasses, the rows of such a view, of which it
// shows one, and the Clusters, which it counts. The name of such a view is that of its ClusterClass.
export const CLUSTER_CLASS_VIEW_KINDS: ViewKinds = {
  models: {
    clusters: { ...CONTEXT_KINDS.clusters, feeds: "class-clusters" },
    clusterClasses: { ...CONTEXT_KINDS.clusterClasses, feeds: "rows" },
  },
  references: "cluster-class",
};

// The kinds that the details of an IPAddressClaim and of an IPAddress read outside the namespaces of the filter, and the
// panels of the two kinds in the details of the host (SPEC-0015, P7, "What the views read"): the IPAddressClaims, the
// IPAddresses, the Clusters and the Machines, each with what the page of the IP addresses takes from it
// (`ipAddressPageKinds`), and the kinds of pool that the claims and the addresses of the namespace name. The name of
// such a view is that of its claim or of its address.
export const IP_ADDRESS_VIEW_KINDS: ViewKinds = {
  models: {
    clusters: { ...CONTEXT_KINDS.clusters, feeds: "claim-clusters" },
    machines: { ...CONTEXT_KINDS.machines, feeds: "claim-machines" },
    ipAddressClaims: { ...IPAM_KINDS.ipAddressClaims, feeds: "rows" },
    ipAddresses: { ...IPAM_KINDS.ipAddresses, feeds: "claim-addresses" },
  },
  references: "ip-address",
};

// The kinds that the details of a ClusterResourceSet read outside the namespaces of the filter, and its panel in the
// details of the host (SPEC-0014, P4): the sets, their bindings and the Clusters of its namespace, each with what the
// page of the ClusterResourceSets takes from it (`clusterResourceSetPageKinds`), and no kind of a provider. The name of
// such a view is that of its set.
export const CLUSTER_RESOURCE_SET_VIEW_KINDS: ViewKinds = {
  models: {
    clusters: { ...CONTEXT_KINDS.clusters, feeds: "add-on-clusters" },
    clusterResourceSets: { ...ADD_ON_KINDS.clusterResourceSets, feeds: "rows" },
    clusterResourceSetBindings: { ...ADD_ON_KINDS.clusterResourceSetBindings, feeds: "add-on-bindings" },
  },
  references: "cluster-resource-set",
};

// The group of a model, from the first of its versions.
function groupOfModel(model: ModelKind["model"]): string {
  return model.crd.apiVersions[0].split("/")[0];
}

// The API that the host registered for a model, from its registry, which sends no request; undefined for a kind that
// the cluster does not serve.
function apiOfModel(model: ModelKind["model"]): HostApi | undefined {
  for (const apiVersion of model.crd.apiVersions) {
    const api = Renderer.K8sApi.apiManager.getApiByKind(model.kind, apiVersion);

    if (api !== undefined) return api as unknown as HostApi;
  }
  return undefined;
}

// A kind of a provider that a reference names, with the resolution of the reference, its API, and what the view
// takes from it.
interface ProviderRead {
  readonly reference: ContractReference;
  readonly resolution: ResolvedReference;
  readonly api: HostApi | undefined;
  readonly feeds: KindFeeds;
}

// The same of a kind of pool, whose definition may give no contract (SPEC-0015, P4).
type PoolRead = Omit<ProviderRead, "resolution"> & { readonly resolution: ResolvedPool };

// A store of the view: its API, the namespace that it reads, and the store.
interface Built {
  readonly api: HostApi;
  readonly namespace: string;
  readonly store: OwnStore;
}

// A store that the view needs, before it is built.
interface Needed {
  readonly api: HostApi;
  readonly namespace: string;
  readonly Store: new (api: HostApi) => OwnStore;
}

// The kind of a KubeadmControlPlane among the control planes of a view, as `group/kind`, the key that the page of the
// control planes gives it.
const KUBEADM_CONTROL_PLANE_ID = `${groupOfModel(KubeadmControlPlane)}/${KubeadmControlPlane.kind}`;

const NOT_READ: KindObjects<never> = { key: undefined, items: [] };

export class ClusterNamespaceRead implements ReadsListener, ClusterSource {
  readonly namespace: string;
  readonly name: string;
  readonly viewKinds: ViewKinds;
  readonly definitions: DefinitionReads;
  readonly #state: { get(): ReadsState; set(state: ReadsState): void };
  // The stores of the view, one for each API and namespace, however many kinds or references name it. Built in the
  // effect.
  readonly #stores = observable.array<Built>([], { deep: false });
  // The key of the store of the view behind each adapter, which keys the state of its reads.
  readonly #keys = new WeakMap<ReadStore, string>();
  // The adapters whose load a refresh starts: each adapter reads one load and its subscription.
  readonly #refreshing = new WeakSet<ReadStore>();
  // The store of the Warning events of the tree, made once, and what of the read rests on it (SPEC-0017, P8, P12): the
  // refusal of its watch, and its warnings by their object, computed again only when an event changes, never at a
  // render.
  #eventsStore: Built | undefined;
  readonly #eventsRefusal = observable.box<ReadFailure | undefined>(undefined, { deep: false });
  readonly #warnings = computed(() =>
    warningsByUid((this.#builtEvents()?.store.items ?? []) as unknown as readonly KubeObjectData[]),
  );
  readonly #now: () => number;
  #nextLoad = 0;
  #index: { readonly reads: ReadsState; readonly versions: string; readonly index: ContextIndex } | undefined;
  // What a refresh does while the effect runs.
  #restart: (() => void) | undefined;
  // The first loads of the view have all ended once, its store of Clusters among them, which they stay for the life of
  // the read (SPEC-0005, P13).
  #firstLoadsEnded = false;

  constructor(
    namespace: string,
    name: string,
    kinds: ViewKinds,
    definitions = new DefinitionReads(),
    now: () => number = Date.now,
  ) {
    this.namespace = namespace;
    this.name = name;
    this.viewKinds = kinds;
    this.definitions = definitions;
    this.#now = now;
    this.#state = observable.box<ReadsState>(
      reduceReads(NO_READS, { type: "filter-changed", namespaces: [namespace], selectedAll: false }),
      { deep: false },
    );
  }

  get reads(): ReadsState {
    return this.#state.get();
  }

  // The stores that the view has built, which the tests read.
  get stores(): readonly OwnStore[] {
    return this.#stores.map((built) => built.store);
  }

  #builtOf(api: HostApi | undefined, namespace: string | undefined): Built | undefined {
    return api === undefined || namespace === undefined
      ? undefined
      : this.#stores.find((built) => built.api === api && built.namespace === namespace);
  }

  // The key of a store and its items, which the model takes as the plain data of its kind.
  #objectsOf(
    api: HostApi | undefined,
    namespace: string | undefined,
  ): { readonly key: string | undefined; readonly items: never[] } {
    const built = this.#builtOf(api, namespace);

    return {
      key: built === undefined ? undefined : storeKey(built.store),
      items: (built?.store.items ?? []) as never[],
    };
  }

  // The Clusters of the namespace, from the view's own store of Clusters.
  clusters(): KindObjects<ClusterObject> {
    return this.#objectsOf(apiOfModel(Cluster), this.namespace);
  }

  // The Machines of the namespace, from the view's own store of Machines: for a view of one Machine, its Machine and
  // the control plane Machines of its Cluster (SPEC-0008, P7); for a view of one MachinePool, those that the pool
  // controls among them (SPEC-0010, "The reads"); for a view of one MachineDeployment, those of its MachineSets, and
  // for a view of one MachineSet, those that it controls, among them (SPEC-0009, P13); for a view of one control plane,
  // its members among them (SPEC-0011, P15).
  machines(): KindObjects<MachineObject> {
    return this.#modelObjects(this.viewKinds.models.machines);
  }

  // The MachinePools of the namespace, from the view's own store of MachinePools: for a view of one MachinePool, its
  // pool among them (SPEC-0010, "The reads").
  machinePools(): KindObjects<MachinePoolObject> {
    return this.#modelObjects(this.viewKinds.models.machinePools);
  }

  // The MachineDeployments of the namespace, from the view's own store of MachineDeployments: for a view of one
  // MachineDeployment, its object among them (SPEC-0009, P13).
  machineDeployments(): KindObjects<MachineDeploymentObject> {
    return this.#modelObjects(this.viewKinds.models.machineDeployments);
  }

  // The MachineSets of the namespace, from the view's own store of MachineSets: for a view of one MachineSet, its object
  // among them (SPEC-0009, P13).
  machineSets(): KindObjects<MachineSetObject> {
    return this.#modelObjects(this.viewKinds.models.machineSets);
  }

  // The MachineHealthChecks of the namespace, from the view's own store of MachineHealthChecks: for a view of one
  // MachineHealthCheck, its object among them (SPEC-0013, P13).
  healthChecks(): KindObjects<MachineHealthCheckObject> {
    return this.#modelObjects(this.viewKinds.models.healthChecks);
  }

  // The ClusterResourceSets of the namespace, for the details of one of them (SPEC-0014, P4).
  clusterResourceSets(): KindObjects<ClusterResourceSetObject> {
    return this.#modelObjects(this.viewKinds.models.clusterResourceSets);
  }

  // The kinds of control plane that the view reads, by `group/kind`, each with its resolution, as the page of the control
  // planes gives them: for a view of one KubeadmControlPlane, its kind, with no definition asked for it, also while its
  // store is not built, and then with no key; for a view of one control plane of another provider, its kind once a Cluster
  // names it, and none before (SPEC-0011, P15); empty for another view.
  controlPlanes(): ReadonlyMap<string, ProviderKindObjects> {
    if (!this.#isOfControlPlane()) return new Map();
    if (this.#isOfOtherControlPlane()) return this.#providerObjects(this.#otherControlPlane());

    const objects = this.#modelObjects(this.viewKinds.models.kubeadmControlPlanes);

    return new Map([[KUBEADM_CONTROL_PLANE_ID, { ...objects, resolution: KUBEADM_CONTROL_PLANE }]]);
  }

  // The ClusterClasses of the namespace: for a view of one ClusterClass, its class among them (SPEC-0012, P14).
  clusterClasses(): KindObjects<KubeObjectData> {
    return this.#modelObjects(this.viewKinds.models.clusterClasses);
  }

  // The templates of the providers that the ClusterClass of the view names, by `classTemplateKey` (SPEC-0012, P13).
  classTemplates(): ReadonlyMap<string, ClassTemplateObjects> {
    return new Map(
      [...this.#classTemplateKinds()].map(([key, { kind, apiVersion, resource, api }]) => [
        key,
        {
          kind,
          apiVersion,
          served: api !== undefined,
          resource,
          objects: this.#objectsOf(api as unknown as HostApi | undefined, this.namespace),
        },
      ]),
    );
  }

  // The kinds of the templates that the ClusterClass of the view names, by the function by which the page of the
  // ClusterClasses finds them (SPEC-0012, P13); none for another view, and none until the store of the ClusterClasses
  // holds the class, or once it holds it no more.
  #classTemplateKinds(): ReadonlyMap<string, ClassTemplateKind> {
    const clusterClass = this.#isOfClass()
      ? this.clusterClasses().items.find((item) => item.metadata?.name === this.name)
      : undefined;

    return classTemplateKindsOf(clusterClass === undefined ? [] : [clusterClass]);
  }

  // Whether the name of the view is that of a ClusterClass (SPEC-0012, P14), which is of no Cluster.
  #isOfClass(): boolean {
    return this.viewKinds.references === "cluster-class";
  }

  // Whether the name of the view is that of a control plane (SPEC-0011, P15), which names no Cluster: the index of the
  // view finds the one that names it (P2).
  #isOfControlPlane(): boolean {
    return this.viewKinds.references === "kubeadm-control-plane" || this.#isOfOtherControlPlane();
  }

  // Whether that control plane is of another provider (SPEC-0011, P14).
  #isOfOtherControlPlane(): boolean {
    return this.viewKinds.references === "other-control-plane";
  }

  // The reference by which a Cluster of the namespace names the control plane of another provider of the view, by its
  // group, its kind and its name, which alone tells that kind as that of a control plane (SPEC-0011, P1, P15); undefined
  // while none does, for a kind of Cluster API, which is none and is never read ("Safety"), and for another view.
  #controlPlaneReference(): ContractReference | undefined {
    const { controlPlane } = this.viewKinds;

    if (controlPlane === undefined || isClusterApiKind(controlPlane.group, controlPlane.kind)) return undefined;
    return this.clusters()
      .items.map((cluster) => contractReferenceOf(cluster.spec?.controlPlaneRef))
      .find(
        (reference) =>
          reference?.apiGroup === controlPlane.group &&
          reference.kind === controlPlane.kind &&
          reference.name === this.name,
      );
  }

  // The kind of the control plane of another provider of the view, once a Cluster names it; none for another view.
  #otherControlPlane(): ProviderRead[] {
    const reference = this.#controlPlaneReference();

    return reference === undefined ? [] : [this.#providerRead(reference, "rows")];
  }

  // The Machine of a view of one Machine, once its store holds it; none for another view.
  #machine(): MachineObject | undefined {
    return this.viewKinds.references === "machine"
      ? this.machines().items.find((machine) => machine.metadata?.name === this.name)
      : undefined;
  }

  // The MachinePool of a view of one MachinePool, once its store holds it; none for another view.
  #machinePool(): MachinePoolObject | undefined {
    return this.viewKinds.references === "machine-pool"
      ? this.machinePools().items.find((pool) => pool.metadata?.name === this.name)
      : undefined;
  }

  // The object of a view of one MachineDeployment or of one MachineSet, whose own spec holds the template of its
  // Machines, once its store holds it; none for another view.
  #templateOwner(): KubeObjectData | undefined {
    const { references } = this.viewKinds;

    return references === "machine-deployment" || references === "machine-set"
      ? this.#named().items.find((item) => item.metadata?.name === this.name)
      : undefined;
  }

  // What the control plane of a view of one control plane names of a template of the infrastructure machines, by the field
  // of its contract, once its store holds it (SPEC-0011, P8, P15); none for another view.
  #controlPlaneTemplates(): readonly FollowedReference[] {
    return [...this.controlPlanes().values()].flatMap(({ items, resolution }) => {
      const controlPlane = items.find((item) => nameOf(item) === this.name);

      if (controlPlane === undefined || resolution.state !== "resolved") return [];
      return this.#isOfOtherControlPlane()
        ? providerTemplateOfControlPlane(controlPlane, resolution.contract)
        : kubeadmTemplateReferencesOf(controlPlane);
    });
  }

  // Whether the name of the view is that of a Machine (SPEC-0008, P7), of a MachinePool (SPEC-0010, "The reads"), of a
  // MachineDeployment or of a MachineSet (SPEC-0009, P13), of a MachineHealthCheck or of a MachineDrainRule (SPEC-0013,
  // P13), and not that of a Cluster: its Cluster is then the one that the object names, and a MachineDrainRule names none.
  #isOfObject(): boolean {
    const { references } = this.viewKinds;

    return (
      references === "machine" ||
      references === "machine-pool" ||
      references === "machine-deployment" ||
      references === "machine-set" ||
      references === "machine-health-check" ||
      references === "machine-drain-rule"
    );
  }

  // The objects among which `clusterNameOf` finds the one that it is asked for: the MachinePools for a view of one
  // MachinePool, the MachineDeployments for a view of one MachineDeployment, the MachineSets for a view of one
  // MachineSet, the MachineHealthChecks for a view of one MachineHealthCheck, the MachineDrainRules for a view of one
  // MachineDrainRule, and the Machines for the others.
  #named(): KindObjects {
    const { references } = this.viewKinds;

    if (references === "machine-pool") return this.machinePools();
    if (references === "machine-set") return this.machineSets();
    if (references === "machine-health-check") return this.healthChecks();
    if (references === "machine-drain-rule") return this.drainRules();
    return references === "machine-deployment" ? this.machineDeployments() : this.machines();
  }

  // The IPAddressClaims and the IPAddresses of the namespace, for the details of one of them (SPEC-0015, P7).
  ipAddressClaims(): KindObjects<IPAddressClaimObject> {
    return this.#modelObjects(this.viewKinds.models.ipAddressClaims);
  }

  ipAddresses(): KindObjects {
    return this.#modelObjects(this.viewKinds.models.ipAddresses);
  }

  // The MachineDrainRules of the namespace, for a view of one of them and for one of one Machine (SPEC-0013, P12, P13).
  drainRules(): KindObjects {
    return this.#modelObjects(this.viewKinds.models.drainRules);
  }

  // Whether the name of the view is that of an IPAddressClaim or of an IPAddress (SPEC-0015, P7), whose Cluster the row
  // finds by the field or the label of the claim (P5).
  #isOfIPAddress(): boolean {
    return this.viewKinds.references === "ip-address";
  }

  // Whether the name of the view is that of a ClusterResourceSet (SPEC-0014, P4), which is of no single Cluster.
  #isOfClusterResourceSet(): boolean {
    return this.viewKinds.references === "cluster-resource-set";
  }

  // The references to a kind of pool of the claims and of the addresses of the namespace, for the details of one of them
  // and for the tree: the first to each kind, by `group/kind`, none to a kind of Cluster API, which is no pool, whatever
  // a claim names ("Safety"), as on the page (`ipAddressPageKinds`). None for another view.
  #poolReferences(): ReadonlyMap<string, ContractReference> {
    const { references } = this.viewKinds;
    const found = new Map<string, ContractReference>();

    if (references !== "ip-address" && references !== "tree") return found;

    for (const object of [...this.ipAddressClaims().items, ...this.ipAddresses().items]) {
      const reference = poolReferenceOf(object);

      if (reference === undefined || isClusterApiKind(reference.apiGroup, reference.kind)) continue;

      const id = `${reference.apiGroup}/${reference.kind}`;

      if (!found.has(id)) found.set(id, reference);
    }
    return found;
  }

  // Those kinds, each resolved by the rule of a pool (SPEC-0015, P4), for the tree, which reads their definitions and no
  // pool.
  #poolDefinitions(): ReadonlyMap<string, ResolvedPool> {
    return new Map(
      [...this.#poolReferences()].map(([id, reference]) => [
        id,
        resolvePool(reference, this.definitions.readOf(reference.apiGroup, reference.kind)),
      ]),
    );
  }

  // Those kinds for the details of a claim or of an address, with the API that the host registered for each at the
  // version of its definition: none for a kind with no namespace, which the view does not read.
  #poolProviders(): PoolRead[] {
    if (!this.#isOfIPAddress()) return [];

    const definitions = this.#poolDefinitions();

    return [...this.#poolReferences()].flatMap(([id, reference]): PoolRead[] => {
      const resolution = definitions.get(id);

      if (resolution === undefined) return [];

      const api =
        resolution.state === "resolved" && resolution.namespaced
          ? (Renderer.K8sApi.apiManager.getApiByKind(reference.kind, resolution.apiVersion) as HostApi | undefined)
          : undefined;

      return [{ reference, resolution, api, feeds: "claim-pools" }];
    });
  }

  // The definitions of the kinds of the controller owners of the claims, for the details of a claim or of an address, by
  // the function by which the page finds them (SPEC-0015, P7).
  #ownerDefinitions(): ReadonlyMap<string, ResolvedPool> {
    return this.#isOfIPAddress() ? claimOwnerKindsOf(this.ipAddressClaims().items, this.definitions) : new Map();
  }

  // The name of the Cluster that an object of the namespace of the view names, `spec.clusterName`, which never changes,
  // a MachinePool for a view of one MachinePool (SPEC-0010, fact 3), a MachineDeployment for a view of one
  // MachineDeployment, a MachineSet for a view of one MachineSet (SPEC-0009, P13), a MachineHealthCheck for a view of
  // one MachineHealthCheck (SPEC-0013, P13) and a Machine for the others (SPEC-0008, fact 2), from the objects that the
  // view read; undefined until its store holds that object, and for one that is not there, or not any more.
  clusterNameOf(namespace: string, name: string): string | undefined {
    if (namespace !== this.namespace) return undefined;

    const object = this.#named().items.find((item) => item.metadata?.name === name);
    const named = object === undefined ? undefined : textOf(fieldsOf(object.spec)?.clusterName);

    return named === "" ? undefined : named;
  }

  // The Cluster of the view, once its store holds it: the one that the view names, or, for a view of one Machine, of
  // one MachinePool, of one MachineDeployment, of one MachineSet or of one MachineHealthCheck, the one that its object
  // names, once the objects of that kind of the namespace are read (SPEC-0008, P7; SPEC-0010, "The reads"; SPEC-0009,
  // P13); none for a view of one ClusterClass (SPEC-0012, P14), for a view of one control plane (SPEC-0011, P2, P15),
  // for a view of one IPAddressClaim or of one IPAddress (SPEC-0015, P5) and for a view of one ClusterResourceSet
  // (SPEC-0014, P4), whose name a Cluster of the namespace may have too, and for a view of one MachineDrainRule, which
  // names no Cluster (SPEC-0013, P13).
  #own(): ClusterObject | undefined {
    if (this.#isOfClass() || this.#isOfControlPlane() || this.#isOfIPAddress() || this.#isOfClusterResourceSet()) {
      return undefined;
    }

    const name = this.#isOfObject() ? this.clusterNameOf(this.namespace, this.name) : this.name;

    return name === undefined ? undefined : this.clusters().items.find((cluster) => cluster.metadata?.name === name);
  }

  // The namespace in which the view reads the ClusterClasses of the tree: the one that the class reference of its
  // Cluster names, that of the Cluster when it names none; undefined until the Cluster is read, and for a Cluster with
  // no class (SPEC-0005, P6).
  #classNamespace(): string | undefined {
    const cluster = this.#own();

    return cluster === undefined ? undefined : classReferenceOf(cluster)?.namespace;
  }

  #namespaceOf(kind: ModelKind): string | undefined {
    return kind.where === "cluster" ? this.namespace : this.#classNamespace();
  }

  #modelObjects(kind: ModelKind | undefined): KindObjects<never> {
    return kind === undefined ? NOT_READ : this.#objectsOf(apiOfModel(kind.model), this.#namespaceOf(kind));
  }

  // The kind of a provider that a reference names, resolved through its definition (SPEC-0004, P3).
  #providerRead(reference: ContractReference, feeds: KindFeeds): ProviderRead {
    const resolution = resolveReference(reference, this.definitions.readOf(reference.apiGroup, reference.kind));
    const api =
      resolution.state === "resolved"
        ? (Renderer.K8sApi.apiManager.getApiByKind(reference.kind, resolution.apiVersion) as HostApi | undefined)
        : undefined;

    return { reference, resolution, api, feeds };
  }

  // The kinds of a provider that the Cluster of the view names, its control plane and its infrastructure cluster. A
  // view of one Machine follows the control plane reference of the Cluster of its Machine, for the owner of a control
  // plane Machine, the threshold of its certificates and the stages of a deletion, and reads no infrastructure cluster
  // (SPEC-0008, P7). A view of one MachinePool, of one MachineDeployment or of one MachineSet reads neither: no section
  // of its details and no rule of its model takes one (SPEC-0010, "The reads"; SPEC-0009, P13). Nor does a view of one
  // MachineHealthCheck or of one MachineDrainRule, which follow no reference (SPEC-0013, P13), nor one of one
  // ClusterResourceSet (SPEC-0014, P4), nor one of one control plane, which has no Cluster of its own (SPEC-0011, P15):
  // that of another provider finds its own kind by `#controlPlaneReference`.
  #providers(field: "controlPlaneRef" | "infrastructureRef"): ProviderRead[] {
    const ofMachine = this.viewKinds.references === "machine";

    if ((this.#isOfObject() && !ofMachine) || (ofMachine && field === "infrastructureRef")) return [];

    const cluster = this.#own();
    const reference = cluster === undefined ? undefined : contractReferenceOf(cluster.spec?.[field]);
    const feeds = field === "infrastructureRef" ? "infrastructure" : ofMachine ? "machine-control-planes" : "parts";

    return reference === undefined ? [] : [this.#providerRead(reference, feeds)];
  }

  // The kinds of a provider that these references name, each once, by `group/kind`, for what the first reference to the
  // kind feeds.
  #eachKindOnce(
    named: readonly { readonly reference: ContractReference; readonly feeds: KindFeeds }[],
  ): ProviderRead[] {
    const seen = new Map<string, ProviderRead>();

    for (const { reference, feeds } of named) {
      const id = `${reference.apiGroup}/${reference.kind}`;

      if (!seen.has(id)) seen.set(id, this.#providerRead(reference, feeds));
    }
    return [...seen.values()];
  }

  // The kinds of bootstrap object and of infrastructure machine that the Machine of the view names, each once, by what
  // `machineObjectReferencesOf` says that a Machine names, the function by which the page of the Machines finds them
  // (SPEC-0008, P7, P8): no KubeadmConfig, which the sections open in the tree with no read of it, so no store and no
  // definition of the kind (decided by the maintainer on 2026-12-08); none for another view, and none until the store
  // of the Machines holds the Machine, or once it holds it no more.
  #machineProviders(): ProviderRead[] {
    const machine = this.#machine();
    const references = machine === undefined ? [] : machineObjectReferencesOf(machine);

    return this.#eachKindOnce(references.map(({ reference }) => ({ reference, feeds: "machine-objects" })));
  }

  // The kinds of infrastructure pool and of bootstrap config that the MachinePool of the view names, each once, by what
  // `machinePoolObjectReferencesOf` says that a pool names, the function by which the page of the MachinePools finds
  // them (SPEC-0010, "The reads"): no KubeadmConfig, which the section Bootstrap opens in the tree with no read of it,
  // so no store and no definition of the kind (P11; decided by the maintainer on 2026-12-08); none for another view,
  // and none until the store of the MachinePools holds the pool, or once it holds it no more. A kind that the pool
  // names by both fields is an infrastructure pool, as on the page, since that reference comes first: its field gives
  // the word of the counters (P6).
  #machinePoolProviders(): ProviderRead[] {
    const pool = this.#machinePool();
    const references = pool === undefined ? [] : machinePoolObjectReferencesOf(pool);

    return this.#eachKindOnce(
      references.map(({ reference, role }) => ({
        reference,
        feeds: role === "bootstrap-config" ? "pool-configs" : "pool-objects",
      })),
    );
  }

  // The kinds of template of a provider that the MachineDeployment or the MachineSet of the view names, each once, by
  // what `providerTemplateReferencesOf` says that a template names, the function by which the pages of the two kinds
  // find them (SPEC-0009, P12, P13): no KubeadmConfigTemplate, which the section Template opens in the tree with no
  // read of it, so no store and no definition of the kind; none for another view, and none until the store of the kind
  // holds the object, or once it holds it no more.
  #templateOwnerProviders(): ProviderRead[] {
    const owner = this.#templateOwner();
    const references = owner === undefined ? [] : providerTemplateReferencesOf(owner);

    return this.#eachKindOnce(references.map(({ reference }) => ({ reference, feeds: "deployment-templates" })));
  }

  // The kind of template of the infrastructure machines that the control plane of the view names, by what
  // `kubeadmTemplateReferencesOf` or, at the contract of another provider, `providerTemplateOfControlPlane` says that it
  // names, the functions by which the page of the control planes finds it (SPEC-0011, P15): never a kind of Cluster API,
  // a template of its kubeadm providers among them, whatever the reference names (P13, "Safety"); none for another view,
  // and none until the store of its kind holds the object, or once it holds it no more.
  #controlPlaneProviders(): ProviderRead[] {
    return this.#eachKindOnce(
      this.#controlPlaneTemplates().map(({ reference }) => ({ reference, feeds: "control-plane-templates" })),
    );
  }

  // The objects of the kinds of a provider that the Machine of the view names (SPEC-0008, P8), its MachinePool
  // (SPEC-0010, "The reads"), its MachineDeployment or its MachineSet (SPEC-0009, P12), or its control plane
  // (SPEC-0011, P15), by `group/kind`, each with the resolution of its reference to the version of its contract: the
  // targets of the links of the sections Bootstrap and Infrastructure of its details, or of the section Template, so
  // that a link opens an object that is there and a reference to one that is not stays text with why (SPEC-0008, "The
  // details", 8, P7, P8; SPEC-0010, P11; SPEC-0004, P18), and, of the infrastructure pool, the object whose one field
  // gives the word of the counters of the pool (SPEC-0010, P6). The models of the five kinds take none of them, so they
  // are no part of `objects`. Empty for a view of one Cluster.
  providerObjects(): ReadonlyMap<string, ProviderKindObjects> {
    return this.#providerObjects([
      ...this.#machineProviders(),
      ...this.#machinePoolProviders(),
      ...this.#templateOwnerProviders(),
      ...this.#controlPlaneProviders(),
    ]);
  }

  #providerObjects(reads: readonly ProviderRead[]): Map<string, ProviderKindObjects> {
    return new Map(
      reads.map(({ reference, resolution, api }) => [
        `${reference.apiGroup}/${reference.kind}`,
        { ...this.#objectsOf(api, this.namespace), resolution },
      ]),
    );
  }

  // Whether a model of the view reads the kind that a reference names: its objects are then in the store of that
  // model, and the view reads no definition for it.
  #isModel(reference: ContractReference): boolean {
    return Object.values(this.viewKinds.models).some(
      (kind) =>
        kind !== undefined && kind.model.kind === reference.kind && groupOfModel(kind.model) === reference.apiGroup,
    );
  }

  // The references that the tree follows beside those of its Cluster (SPEC-0005, P6), those by which it places what
  // they name: of the Machines, the MachineDeployments, the MachineSets and the MachinePools of its Cluster, and of its
  // control planes, the KubeadmControlPlanes at `v1beta2` with no definition and the objects of the kind of a provider
  // that the Cluster names as its control plane once its definition resolves (`followedObjectsOf`), each by what
  // `followedReferencesOf` says that it names; none for a view that follows those of its Cluster alone.
  #treeReferences(): FollowedReference[] {
    const cluster = this.#own();

    if (this.viewKinds.references !== "tree" || cluster === undefined) return [];

    const { models } = this.viewKinds;
    const itemsOf = (kind: ModelKind | undefined) => this.#modelObjects(kind).items as readonly KubeObjectData[];
    const [controlPlane] = this.#providers("controlPlaneRef");
    const resolution = controlPlane?.resolution;
    const ofProvider =
      controlPlane === undefined || resolution?.state !== "resolved" || this.#isModel(controlPlane.reference)
        ? undefined
        : {
            objects: this.#objectsOf(controlPlane.api, this.namespace).items as readonly KubeObjectData[],
            contract: resolution.contract,
          };

    return followedObjectsOf(cluster, {
      machines: itemsOf(models.machines),
      machineDeployments: itemsOf(models.machineDeployments),
      machineSets: itemsOf(models.machineSets),
      machinePools: itemsOf(models.machinePools),
      kubeadmControlPlanes: itemsOf(models.kubeadmControlPlanes),
      ...(ofProvider === undefined ? {} : { controlPlanes: ofProvider }),
    }).flatMap(({ object, controlPlane: contract }) => followedReferencesOf(object, contract));
  }

  // The kinds of a provider that the references of the tree name, each once, but those that a model of the view reads.
  #treeProviders(): ProviderRead[] {
    const seen = new Map<string, ProviderRead>();

    for (const { reference } of this.#treeReferences()) {
      const id = `${reference.apiGroup}/${reference.kind}`;

      if (!seen.has(id) && !this.#isModel(reference)) seen.set(id, this.#providerRead(reference, "nodes"));
    }
    return [...seen.values()];
  }

  // What the status model takes, from the items of the stores of the view, in their namespaces alone.
  objects(): ContextObjects {
    const { models } = this.viewKinds;
    const ofControlPlane = this.#isOfControlPlane();

    return {
      reads: this.reads,
      // The Clusters, which the models of a Machine, of a MachinePool and of a MachineDeployment take as their
      // `cluster`, as that of a MachineSet does (SPEC-0003, "What it takes and returns"), among which the index finds
      // the one that names a control plane (SPEC-0011, P2), which the model of a MachineHealthCheck takes for the
      // pause (SPEC-0003, P11), which the row of a ClusterClass counts (SPEC-0012, P4), which the model of an
      // IPAddressClaim takes too (SPEC-0015, P5), and which a ClusterResourceSet reaches (SPEC-0014, P5): a view of one
      // object of these kinds gives them, as the pages of these kinds do; a view of one Cluster, whose Cluster is its
      // row, gives none.
      ...(this.#isOfObject() ||
      ofControlPlane ||
      this.#isOfClass() ||
      this.#isOfIPAddress() ||
      this.#isOfClusterResourceSet()
        ? { clusters: this.clusters() }
        : {}),
      machines: this.#modelObjects(models.machines),
      machineSets: this.#modelObjects(models.machineSets),
      machineDeployments: this.#modelObjects(models.machineDeployments),
      machinePools: this.#modelObjects(models.machinePools),
      healthChecks: this.#modelObjects(models.healthChecks),
      // Those of a view of one Machine and of a view of one MachineDrainRule alone (SPEC-0013, P12, P13).
      ...(models.drainRules === undefined ? {} : { drainRules: this.drainRules() }),
      clusterClasses: this.#modelObjects(models.clusterClasses),
      // The read of the providers, which `start` holds, as every view of the frame does (SPEC-0006, P20).
      providers: providersObjects(),
      // The rows of a view of one control plane (SPEC-0011, P15), and, for the others, the control plane that the Cluster
      // of the view names.
      controlPlanes: ofControlPlane ? this.controlPlanes() : this.#providerObjects(this.#providers("controlPlaneRef")),
      infrastructures: this.#providerObjects(this.#providers("infrastructureRef")),
      ...(this.viewKinds.references === "tree"
        ? {
            tree: {
              kubeadmControlPlanes: this.#modelObjects(models.kubeadmControlPlanes),
              kubeadmConfigs: this.#modelObjects(models.kubeadmConfigs),
              kubeadmConfigTemplates: this.#modelObjects(models.kubeadmConfigTemplates),
              clusterResourceSets: this.#modelObjects(models.clusterResourceSets),
              clusterResourceSetBindings: this.#modelObjects(models.clusterResourceSetBindings),
              ipAddressClaims: this.#modelObjects(models.ipAddressClaims),
              ipAddresses: this.#modelObjects(models.ipAddresses),
              pools: this.#poolDefinitions(),
              providers: this.#providerObjects(this.#treeProviders()),
            },
          }
        : {}),
      // The rows of a view of one ClusterResourceSet, and what the section Add-ons of a Cluster counts (SPEC-0014, P3,
      // P4); the tree has its own, above.
      ...(this.#isOfClusterResourceSet() || this.viewKinds.references === "cluster"
        ? {
            addOns: {
              sets: this.clusterResourceSets(),
              bindings: this.#modelObjects(models.clusterResourceSetBindings),
            },
          }
        : {}),
      ...(this.#isOfIPAddress()
        ? {
            ipam: {
              claims: this.ipAddressClaims(),
              addresses: this.ipAddresses(),
              pools: new Map(
                this.#poolProviders().map(({ reference, resolution, api }) => [
                  `${reference.apiGroup}/${reference.kind}`,
                  { ...this.#objectsOf(api, this.namespace), resolution },
                ]),
              ),
              owners: this.#ownerDefinitions(),
            },
          }
        : {}),
      ...(this.#namesKamajiControlPlane() ? { tenants: this.#tenants() } : {}),
    };
  }

  // Whether the control plane reference of the Cluster of the view names a KamajiControlPlane (SPEC-0028, P16), or, for a
  // view of one control plane of another provider, whether that is one, once a Cluster names it (SPEC-0011, P15); never
  // for a view of one Machine, of one MachinePool, of one MachineDeployment, of one MachineSet, of one
  // MachineHealthCheck or of one MachineDrainRule, which shows no row Tenant and reads no TenantControlPlane
  // (SPEC-0008, P7; SPEC-0010, "The reads"; SPEC-0009, P13), nor for a view of one KubeadmControlPlane or of one
  // ClusterResourceSet, which has no Cluster of its own (SPEC-0011, P15; SPEC-0014, P4).
  #namesKamajiControlPlane(): boolean {
    if (this.#isOfObject()) return false;

    const reference = this.#isOfOtherControlPlane()
      ? this.#controlPlaneReference()
      : contractReferenceOf(this.#own()?.spec?.controlPlaneRef);

    return reference !== undefined && isKamajiControlPlane(reference.apiGroup, reference.kind);
  }

  // The API of the TenantControlPlanes that the view reads (SPEC-0028, P16): the one that the host registered for the
  // kind at `v1alpha1`, once the first loads of the view have ended, while a Cluster names its KamajiControlPlane, the
  // Kamaji extension is enabled and the cluster serves the kind; undefined otherwise, and then no store is built.
  #tenantApi(): HostApi | undefined {
    if (!this.firstLoadsEnded() || !this.#namesKamajiControlPlane()) return undefined;
    return tenantGate(this.definitions) === "served" ? (tenantApi() as HostApi | undefined) : undefined;
  }

  // The TenantControlPlanes of the namespace of the Cluster, from the view's own store of them, with the gate of their
  // read; no key while the view has built no store.
  #tenants(): TenantObjects {
    return { gate: tenantGate(this.definitions), ...this.#objectsOf(this.#tenantApi(), this.namespace) };
  }

  // The Warning events of the namespace of the Cluster, for the column Events of the tree (SPEC-0017, P8, P12), by the
  // `uid` of their object; pending until the list that follows the first loads has ended, and for another view.
  events(): EventsRead {
    const built = this.#builtEvents();

    if (built === undefined) return { state: "pending" };

    const key = storeKey(built.store);

    switch (namespaceRead(this.reads, key, this.namespace).state) {
      case "held": {
        const messages = heldFailures(this.reads.kinds[key]).map((failure) => failure.message);

        return { state: "held", messages: [...new Set(messages)] };
      }
      case "read":
        return { state: "read", byUid: this.#warnings.get() };
      default:
        return { state: "pending" };
    }
  }

  // The store of the Warning events that the tree needs, once the first loads of the view have ended (SPEC-0017, P8);
  // undefined before, and for another view. It is the same store at each call, since each has an API of its own.
  #neededEvents(): Built | undefined {
    if (this.viewKinds.references !== "tree" || !this.firstLoadsEnded()) return undefined;
    if (this.#eventsStore === undefined) {
      const store = eventsStoreOf({
        fieldSelector: "type=Warning",
        onWatchRefused: (refusal) => runInAction(() => this.#eventsRefusal.set(refusal)),
      }) as unknown as OwnStore;

      this.#eventsStore = { api: store.api as unknown as HostApi, namespace: this.namespace, store };
    }
    return this.#eventsStore;
  }

  // That store once the view has built it, found among those of the view, so that what reads it follows them.
  #builtEvents(): Built | undefined {
    return this.#stores.find((built) => built === this.#eventsStore);
  }

  // The kind of those events with the key of their store, for the notice over the tree (SPEC-0017, P12); undefined
  // until that store is built. It is none of `kinds()`, which the details of the Cluster read too for what they leave
  // out: no section of theirs rests on these events, and the one that shows events reads its own (P2).
  eventsKind(): (KindDescriptor & { readonly key: string }) | undefined {
    const built = this.#builtEvents();

    return built === undefined
      ? undefined
      : {
          key: storeKey(built.store),
          kind: EVENT_KIND,
          noun: "events",
          feeds: "events",
          group: "",
          resource: "events",
        };
  }

  // The refusal of the watch of those events, until a refresh reads them again; undefined while they are followed
  // (SPEC-0017, P12).
  eventsRefusal(): ReadFailure | undefined {
    return this.#eventsRefusal.get();
  }

  // The indexes of the context, built again only when what they read changes: the state of the reads, and the key, the
  // identity and the version of every object of every store of the view, and how each reference resolves; never at a
  // render or a tick of a timer that changes none of them (AGENTS.md, "Rules That Fail Silently").
  index(): ContextIndex {
    const objects = this.objects();
    const versions = contextVersions(objects);

    if (this.#index === undefined || this.#index.reads !== objects.reads || this.#index.versions !== versions) {
      this.#index = { reads: objects.reads, versions, index: indexContext(objects) };
    }
    return this.#index.index;
  }

  // The kinds of a provider of which the view reads the objects, those of pool among them; the definitions that the view
  // reads for a link alone are none of them, so that no load of the view and no row waits for one.
  #allProviders(): (ProviderRead | PoolRead)[] {
    return [
      ...this.#providers("controlPlaneRef"),
      ...this.#providers("infrastructureRef"),
      ...this.#treeProviders(),
      ...this.#machineProviders(),
      ...this.#machinePoolProviders(),
      ...this.#templateOwnerProviders(),
      ...this.#otherControlPlane(),
      ...this.#controlPlaneProviders(),
      ...this.#poolProviders(),
    ];
  }

  // The kinds that the view reads, by the key of their store, for what it says of a read that failed.
  kinds(): (KindDescriptor & { readonly key: string })[] {
    const models = Object.values(this.viewKinds.models).flatMap((kind) => {
      if (kind === undefined) return [];

      const { model, noun, feeds } = kind;
      const built = this.#builtOf(apiOfModel(model), this.#namespaceOf(kind));

      return built === undefined
        ? []
        : [
            {
              key: storeKey(built.store),
              kind: model.kind,
              noun,
              feeds,
              group: groupOfModel(model),
              resource: model.crd.plural,
            },
          ];
    });
    const providers = this.#allProviders().flatMap(({ reference, resolution, api, feeds }) => {
      const built = this.#builtOf(api, this.namespace);

      return built === undefined || resolution.state !== "resolved"
        ? []
        : [
            {
              key: storeKey(built.store),
              kind: reference.kind,
              noun: `${reference.kind} objects`,
              feeds,
              group: reference.apiGroup,
              resource: resolution.plural,
            },
          ];
    });
    // The templates of the class of the view, each kind at the version of its reference (SPEC-0012, P13).
    const templates = [...this.#classTemplateKinds().values()].flatMap(({ api, apiVersion: _version, ...kind }) => {
      const built = this.#builtOf(api as unknown as HostApi | undefined, this.namespace);

      return built === undefined ? [] : [{ ...kind, key: storeKey(built.store) }];
    });
    const tenantStore = this.#builtOf(this.#tenantApi(), this.namespace);
    const tenants =
      tenantStore === undefined
        ? []
        : [
            {
              key: storeKey(tenantStore.store),
              kind: TENANT_KIND,
              noun: "TenantControlPlanes",
              feeds: "tenant" as const,
              group: TENANT_GROUP,
              resource: TENANT_RESOURCE,
            },
          ];
    const seen = new Set<string>();

    return [...models, ...providers, ...templates, ...tenants].filter(
      (kind) => !seen.has(kind.key) && Boolean(seen.add(kind.key)),
    );
  }

  // Whether the first loads of the view have ended (SPEC-0005, P13, as amended by SPEC-0006): the first load of its
  // store of Clusters has ended, loaded or failed, and so has the first load of every other store that the view reads,
  // every reference to a kind of a provider has been resolved, or cannot be, and the first read of every source of the
  // read of the providers that tells the controllers has ended, loaded, refused or failed, the load of the namespaces
  // of the filter that follows a refusal over the whole cluster among it (SPEC-0006, P20); the tree shows no row
  // before. The view builds its store of Clusters in `start`, once the host has registered the API of the Clusters,
  // so they have not ended before the read starts, nor while the host has registered no API, as while it checks (P19)
  // and the view has no store yet. Once they have all ended, they stay so for the life of the read: a load that starts
  // later, of a kind that a reference names later, of the namespace that the class reference names now, or of a
  // definition that a refresh asks again, is no first load of the tree, which stays shown, and its nodes show their own
  // loading (P6, P19, P23). Those of a view of one control plane of another provider, which reads the Clusters first, have
  // not ended while no Cluster names it, nor while a store that its reference needs is not built: the loads of what
  // follows the Clusters are first loads too, and the store of the TenantControlPlanes comes after them (SPEC-0011, P15).
  firstLoadsEnded(): boolean {
    this.#firstLoadsEnded ||=
      this.clusters().key !== undefined &&
      this.#allProviders().every(({ resolution }) => resolution.state !== "pending") &&
      (!this.#isOfOtherControlPlane() ||
        (this.#controlPlaneReference() !== undefined &&
          this.#neededFirst().every(({ api, namespace }) => this.#builtOf(api, namespace) !== undefined))) &&
      firstLoadsEnded(
        this.reads,
        this.#stores.map((built) => storeKey(built.store)),
      ) &&
      providersFirstReadEnded();
    return this.#firstLoadsEnded;
  }

  // Whether a first read of a kind runs now (SPEC-0005, P23): before the first loads of the view have ended, and, once
  // they have, while the first load of a store runs that the view built later, of a kind that a reference names later
  // or of the namespace that the class reference names now, or while the definition of a kind of a provider that a
  // reference names is still being read. Unlike `firstLoadsEnded`, it does not stay false once it is: it turns true
  // again whenever such a read starts, and false once it has ended. The refresh of the tree is disabled while it holds,
  // since a refresh would end such a load, and a load of a refresh that fails leaves the kind with no load that ended.
  firstLoadsRun(): boolean {
    return (
      !this.firstLoadsEnded() ||
      this.#allProviders().some(({ resolution }) => resolution.state === "pending") ||
      !firstLoadsEnded(
        this.reads,
        this.#stores.map((built) => storeKey(built.store)),
      )
    );
  }

  // The stores of the models of the view, each on its namespace, then those of the kinds of a provider that the references
  // that it follows name, once what names them is read and their definitions are. For a view of one control plane of
  // another provider that no Cluster names, or not yet, the store of the Clusters alone (SPEC-0011, P15).
  #neededFirst(): Needed[] {
    const { models: kinds } = this.viewKinds;
    const clustersAlone = this.#isOfOtherControlPlane() && this.#controlPlaneReference() === undefined;
    const models = Object.values(clustersAlone ? { clusters: kinds.clusters } : kinds).flatMap((kind): Needed[] => {
      const api = kind === undefined ? undefined : apiOfModel(kind.model);
      const namespace = kind === undefined ? undefined : this.#namespaceOf(kind);

      return kind === undefined || api === undefined || namespace === undefined
        ? []
        : [{ api, namespace, Store: kind.Store as unknown as Needed["Store"] }];
    });
    const providers = this.#allProviders().flatMap(({ api }): Needed[] =>
      api === undefined
        ? []
        : [
            {
              api,
              namespace: this.namespace,
              Store: (Object.values(kinds).find((kind) => kind !== undefined && apiOfModel(kind.model) === api)
                ?.Store ?? ProviderObjectStore) as unknown as Needed["Store"],
            },
          ],
    );

    return [...models, ...providers];
  }

  // The stores that the view needs: those above; those of the templates of a ClusterClass, whose references carry their
  // version, with no definition (SPEC-0012, P13); and, once its first loads have ended, that of the tenants and that of
  // the events of the tree, which comes made.
  #neededStores(): (Needed | Built)[] {
    const templates = [...this.#classTemplateKinds().values()].flatMap(({ api }): Needed[] =>
      api === undefined
        ? []
        : [
            {
              api: api as unknown as HostApi,
              namespace: this.namespace,
              Store: ProviderObjectStore as unknown as Needed["Store"],
            },
          ],
    );
    // The store of the TenantControlPlanes, last, and only once the first loads of the view have ended (SPEC-0028, P16).
    const tenantApiOf = this.#tenantApi();
    const tenants: Needed[] =
      tenantApiOf === undefined
        ? []
        : [{ api: tenantApiOf, namespace: this.namespace, Store: ProviderObjectStore as unknown as Needed["Store"] }];
    // The store of the Warning events of the tree, once the first loads of the view have ended too (SPEC-0017, P8).
    const events = this.#neededEvents();
    const unique: (Needed | Built)[] = [];

    for (const needed of [
      ...this.#neededFirst(),
      ...templates,
      ...tenants,
      ...(events === undefined ? [] : [events]),
    ]) {
      if (!unique.some((each) => each.api === needed.api && each.namespace === needed.namespace)) unique.push(needed);
    }
    return unique;
  }

  // A store of the view for an API and a namespace, built once: of the model's class for a kind of Cluster API, else of
  // the generic class for a kind of a provider; or the store that comes made, with its own API.
  #build(need: Needed | Built): Built {
    const { api, namespace } = need;
    let built = this.#builtOf(api, namespace);

    if (built === undefined) {
      built = "store" in need ? need : { api, namespace, store: new need.Store(api) };
      runInAction(() => this.#stores.push(built as Built));
    }
    return built;
  }

  // The namespaces of the filter of the reads: that of the Cluster, and that of its class when the tree reads one
  // elsewhere.
  #filterNamespaces(): string[] {
    const classNamespace = Object.values(this.viewKinds.models).some((kind) => kind?.where === "class")
      ? this.#classNamespace()
      : undefined;

    return [...new Set([this.namespace, ...(classNamespace === undefined ? [] : [classNamespace])])];
  }

  // The definitions of the kinds of a provider that the references name, by a GET when the host cannot list them (P3),
  // with those that a link alone rests on: of the pools in the tree, and of the owners of the claims (SPEC-0015, P7).
  #definitionKinds(): { group: string; kind: string }[] {
    return [...this.#allProviders(), ...this.#poolDefinitions().values(), ...this.#ownerDefinitions().values()].map(
      ({ reference }) => ({ group: reference.apiGroup, kind: reference.kind }),
    );
  }

  // Reads the view again, for the refresh of the tree (SPEC-0005, P23), while its effect runs; nothing otherwise.
  refresh(): void {
    this.#restart?.();
  }

  // The reads of the view, for an effect of the view, which ends them on its cleanup, with the read of the providers,
  // which it holds meanwhile (SPEC-0006, P20).
  start(): () => void {
    const releaseProviders = holdProvidersRead();

    runInAction(() => this.#eventsRefusal.set(undefined));

    // The filter follows the namespace of the class that the tree reads (SPEC-0005, P6). It is followed before the
    // stores start, since a load can end within the call that starts it.
    const stopFilter = reaction(
      () => this.#filterNamespaces(),
      (namespaces) => {
        if (!compareStructural(namespaces, this.reads.filter?.namespaces)) {
          this.#dispatch({ type: "filter-changed", namespaces, selectedAll: false });
        }
      },
      { fireImmediately: true, equals: compareStructural },
    );
    const controller = new AbortController();
    // The reads that run, by store, each with what stops it.
    let running = new Map<Built, () => void>();
    const read = (built: Built, refresh: boolean): (() => void) => {
      const own = new AbortController();
      const abortOwn = () => own.abort();
      const adapter = new StoreAdapter(built.store, this, () => 0);
      let unsubscribe: (() => void) | undefined;

      controller.signal.addEventListener("abort", abortOwn);
      this.#keys.set(adapter, storeKey(built.store));
      if (refresh) this.#refreshing.add(adapter);
      void adapter
        .loadAll({
          namespaces: [built.namespace],
          reqInit: { signal: own.signal },
          onLoadFailure: () => undefined,
        })
        .then(() => {
          // A list of the events that was refused or that failed starts no watch (SPEC-0017, P2, P8).
          if (own.signal.aborted || (built === this.#eventsStore && this.events().state === "held")) return;
          unsubscribe = adapter.subscribe({ onLoadFailure: () => undefined, abortController: own });
        });
      return () => {
        controller.signal.removeEventListener("abort", abortOwn);
        own.abort();
        unsubscribe?.();
      };
    };
    const stopStores = reaction(
      () => this.#neededStores(),
      (needs) => {
        const needed = new Set(needs.map((need) => this.#build(need)));

        // A store that the view no longer needs, as one built on an API that the host replaced, or the store of the
        // ClusterClasses of a namespace that the class reference no longer names, stops, and the view forgets it, as
        // the stores of the new APIs start.
        for (const [built, stop] of running) {
          if (needed.has(built)) continue;
          stop();
          this.#forget(built);
        }
        running = new Map([...running].filter(([built]) => needed.has(built)));
        for (const built of needed) if (!running.has(built)) running.set(built, read(built, false));
      },
      { fireImmediately: true },
    );
    // The definitions of the kinds that the references name, by a GET when the host cannot list them (P3), also when its
    // store of definitions fails after the start and when it registers the API of a kind later.
    const stopDefinitions = reaction(
      () => {
        const kinds = this.#definitionKinds();

        return { kinds, key: this.definitions.requestKeyOf(kinds) };
      },
      ({ kinds }) => this.definitions.request(kinds),
      { fireImmediately: true, equals: compareStructural },
    );

    this.#restart = () => {
      // A source of the read of the providers held back, or not followed, is read again with the view (SPEC-0006, P20).
      readProvidersAnew();
      this.definitions.forgetFailures();
      runInAction(() => this.#eventsRefusal.set(undefined));
      running = new Map(
        [...running].map(([built, stop]) => {
          stop();
          return [built, read(built, true)] as const;
        }),
      );
      this.definitions.request(this.#definitionKinds());
    };

    return () => {
      this.#restart = undefined;
      stopStores();
      stopFilter();
      stopDefinitions();
      controller.abort();
      for (const stop of running.values()) stop();
      running.clear();
      releaseProviders();
    };
  }

  // A store of the view that it no longer needs, which it forgets.
  #forget(built: Built): void {
    runInAction(() => this.#stores.replace(this.#stores.filter((each) => each !== built)));
  }

  #dispatch(event: ReadEvent): void {
    runInAction(() => this.#state.set(reduceReads(this.#state.get(), event)));
  }

  #keyOf(store: ReadStore): string {
    return this.#keys.get(store) ?? storeKey(store);
  }

  loadStarted(store: ReadStore, namespaces: readonly string[]): Load {
    const load: Load = { id: ++this.#nextLoad, namespaces, overWholeCluster: false };
    const refresh = this.#refreshing.has(store);

    this.#dispatch({
      type: "load-started",
      kind: this.#keyOf(store),
      id: load.id,
      namespaces,
      ...(refresh ? { refresh } : {}),
    });
    return load;
  }

  loadFailed(store: ReadStore, load: Load, error: unknown): void {
    this.#dispatch({ type: "load-failed", kind: this.#keyOf(store), id: load.id, failure: failureOf(error) });
  }

  // A view of one namespace never reads it over the whole cluster (P34 does not concern it).
  loadEnded(store: ReadStore, load: Load): void {
    this.#dispatch({
      type: "load-ended",
      kind: this.#keyOf(store),
      id: load.id,
      overWholeCluster: false,
      followed: true,
      at: this.#now(),
    });
  }

  loadAborted(store: ReadStore, load: Load): void {
    this.#dispatch({ type: "load-aborted", kind: this.#keyOf(store), id: load.id });
  }

  refreshFailed(store: ReadStore, error: unknown): void {
    this.#dispatch({ type: "refresh-failed", kind: this.#keyOf(store), failure: failureOf(error), at: this.#now() });
  }

  refreshRecovered(store: ReadStore): void {
    this.#dispatch({ type: "refresh-recovered", kind: this.#keyOf(store) });
  }
}

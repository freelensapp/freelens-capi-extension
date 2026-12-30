/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The context of the status model for each Cluster of a list or of a view of one Cluster (SPEC-0003, "What it takes and
// returns"; SPEC-0004, "What the view reads", P2, P17, P19, P31), built from the objects of the stores that the view
// reads, through indexes made once for each change of the stores and never row by row (kit, `docs/design.md`,
// "Interaction and performance"):
//
// - `machines`: the Machines labelled with the name of the Cluster, in its namespace;
// - `parts`: the result of `statusOf` for its control plane, found by its reference at the version that the contract
//   of its definition gives (P3), and for each of its MachineDeployments, found by the label
//   `cluster.x-k8s.io/cluster-name` in its namespace (SPEC-0001, A13);
// - `machinePools`: the result of `statusOf` for each of its MachinePools, by the same label;
// - `clusterClass`: its class, by `spec.topology.classRef`, in the namespace of the Cluster when the reference names
//   none (SPEC-0001, R3.12), when the Cluster declares no gates of its own;
// - `healthChecks`: the MachineHealthChecks of its namespace;
// - `controllers`: the availability of the controller of each provider, from what the read of the providers holds,
//   which every view of the frame shares (SPEC-0006, P3, P20): the Deployments that carry the label of a provider
//   first, else the `Ready` of the objects of the Cluster API Operator (SPEC-0003, P24, as amended by SPEC-0006;
//   SPEC-0006, P10);
// - `bindings`, for a ClusterResourceSet alone: the ClusterResourceSetBindings of its namespace, each with whether the
//   set reaches its Cluster now (SPEC-0014, P5, P6).
//
// The Machines of a part are those it controls, found by the owner reference and never by a label whose value can
// be a hash (SPEC-0001, R3.6): those of the MachineSets that a MachineDeployment controls, for a MachineDeployment.
//
// The details of a Cluster show its parts, each with what the model computes for it (P17): its control plane, or the
// control plane Machines of its own when it names none (SPEC-0001, R3.7); its MachineDeployments and MachinePools; the
// MachineSets and the worker Machines that it owns, which it counts as the project does, by the label of its name and
// an owner reference to it (core/reconcilers/cluster/cluster_controller.go:584-622;
// core/reconcilers/cluster/cluster_controller_status.go:259-300); and its infrastructure cluster, found by its
// reference at the version of its contract, with the role that the reference gives it (SPEC-0003, "Objects of a
// provider").
//
// A store gives the objects of the namespaces that it has loaded alone (P19): an object that it still holds in a
// namespace that the filter no longer selects, or in one that it has not loaded yet, is not in the context. An input
// whose namespace is not loaded yet is not given, and the marks that need it show the spinner; one that the page holds
// back after a failure (P25), one in a namespace that the filter does not select (P2), and one that the view cannot
// resolve, are not given either, and the model notes them. An input is never given empty in place of one not read.

import {
  CLUSTER_NAME_LABEL,
  CONTROL_PLANE_LABEL,
  claimAddress,
  claimClusterName,
  conditionsOf,
  healthCheckOf,
  statusOf,
} from "../status/index";
import { bindingInputsOf, clustersOfSet } from "./add-on-reach";
import { targetNamesOf } from "./health-check-targets";
import {
  addressIndexOf,
  addressOfClaim,
  claimNameOf,
  controllerOwnerOf,
  machineOfOwner,
  machinesByInfrastructure,
} from "./ip-addresses";
import { countOf, fieldsOf, labelOf, listOf, nameOf, namespaceOf, ownersOf, textOf, versionOf } from "./objects";
import { PROVIDER_LABEL, providersReadEnded, providersVersion } from "./providers";
import { countReadOf, holdsOf, isLoaded, namespaceRead, readOnceAt } from "./read-state";
import {
  classReferenceOf,
  contractReferenceOf,
  isClusterApiKind,
  isKubeadmControlPlane,
  poolReferenceOf,
  scaleOf,
  targetReadOf,
} from "./references";
import { byRevision, isCurrent } from "./revisions";

import type { ContractVersion } from "../parsers/contract-label";
import type {
  ClusterClassObject,
  ClusterObject,
  ClusterResourceSetBindingObject,
  ClusterResourceSetObject,
  ConditionsResult,
  ContextInput,
  ControllerAvailability,
  ExtensionConfigObject,
  HealthCheckStatus,
  IPAddressClaimObject,
  KubeadmConfigObject,
  KubeadmControlPlaneObject,
  KubeObjectData,
  MachineDeploymentObject,
  MachineHealthCheckObject,
  MachineObject,
  MachinePoolObject,
  MachineSetObject,
  ObjectStatus,
  OperatorProviderObject,
  StatusContext,
} from "../status/index";
import type { AddOnCluster } from "./add-on-reach";
import type { AddressIndex, AddressOfClaim } from "./ip-addresses";
import type { Owner } from "./objects";
import type { ProvidersObjects } from "./providers";
import type { CountRead, NamespaceRead, ReadFailure, ReadsState } from "./read-state";
import type { ResolvedPool, ResolvedReference, UnreadReason } from "./references";
import type { TenantObjects } from "./tenant";

// The objects of a kind that the page reads: the key under which the reads of the page follow its store, undefined
// when the cluster does not serve the kind, and the items of the store, in every namespace that it holds.
export interface KindObjects<T extends KubeObjectData = KubeObjectData> {
  readonly key: string | undefined;
  readonly items: readonly T[];
}

// The objects of a kind of a provider that the references of the Clusters name, a control plane or an infrastructure
// cluster, with the resolution of those references to the version of their contract (P3).
export interface ProviderKindObjects extends KindObjects {
  readonly resolution: ResolvedReference;
}

export type ControlPlaneObjects = ProviderKindObjects;

// The objects of the kinds that the tree of a Cluster reads beside those of the context (SPEC-0005, P6), which no other
// view reads.
export interface TreeKindObjects {
  // The KubeadmControlPlanes of the namespace, which the context takes from the reference of each Cluster alone.
  readonly kubeadmControlPlanes: KindObjects<KubeadmControlPlaneObject>;
  readonly kubeadmConfigs: KindObjects<KubeadmConfigObject>;
  readonly kubeadmConfigTemplates: KindObjects;
  readonly clusterResourceSets: KindObjects<ClusterResourceSetObject>;
  readonly clusterResourceSetBindings: KindObjects<ClusterResourceSetBindingObject>;
  readonly ipAddressClaims: KindObjects<IPAddressClaimObject>;
  readonly ipAddresses: KindObjects;
  // The definitions of the kinds of pool that its claims and its addresses name, by `group/kind`, for the link of a pool
  // (SPEC-0015, P7): the tree reads no pool.
  readonly pools?: ReadonlyMap<string, ResolvedPool>;
  // The kinds of a provider that the references that the tree follows name, beside those of the Cluster, by
  // `group/kind`: its infrastructure machines and machine pools, the bootstrap configs of a provider and the templates.
  readonly providers: ReadonlyMap<string, ProviderKindObjects>;
}

// The objects of the kinds that the page of the IP addresses adds (SPEC-0015, "What the views read"), which no other view
// gives: the claims, which are its rows, the IPAddresses, and the pools that the claims name, by `group/kind`, each at
// the version of P4.
export interface IpamObjects {
  readonly claims: KindObjects<IPAddressClaimObject>;
  readonly addresses: KindObjects;
  readonly pools: ReadonlyMap<string, PoolKindObjects>;
  // The definitions of the kinds of the controller owners of the claims and of the addresses, by `group/kind`, for the
  // link of an owner to the details of the host (P7): the objects of those kinds are not read.
  readonly owners?: ReadonlyMap<string, ResolvedPool>;
}

// The objects of the kinds that the page of the ClusterResourceSets adds (SPEC-0014, "What the views read"): the sets,
// which are its rows, and their bindings. Its Clusters are those of `clusters`.
export interface AddOnObjects {
  readonly sets: KindObjects<ClusterResourceSetObject>;
  readonly bindings: KindObjects<ClusterResourceSetBindingObject>;
}

export interface PoolKindObjects extends KindObjects {
  readonly resolution: ResolvedPool;
}

export interface ContextObjects {
  readonly reads: ReadsState;
  // The Clusters, which the model of a Machine, of a MachineDeployment, of a MachineSet and of a MachinePool, among
  // others, takes as its `cluster` (SPEC-0003, "What it takes and returns"; SPEC-0008, "The reads"): the page of each
  // kind of a Cluster gives them, the page of the Clusters, which is their list, none.
  readonly clusters?: KindObjects<ClusterObject>;
  readonly machines: KindObjects<MachineObject>;
  readonly machineSets: KindObjects<MachineSetObject>;
  readonly machineDeployments: KindObjects<MachineDeploymentObject>;
  readonly machinePools: KindObjects<MachinePoolObject>;
  readonly healthChecks: KindObjects<MachineHealthCheckObject>;
  readonly clusterClasses: KindObjects<ClusterClassObject>;
  // What the read of the providers holds, the Deployments of the providers and the objects of the operator, with the
  // state of its loads, which every view of the frame gives alike (SPEC-0006, P20). A context with none, as one that a
  // case builds without it, gives the model no `controllers`, which it notes as not read.
  readonly providers?: ProvidersObjects;
  // The kinds of control plane that the references of the Clusters name, by `group/kind`.
  readonly controlPlanes: ReadonlyMap<string, ControlPlaneObjects>;
  // The kinds of infrastructure cluster that the references of the Clusters name, by `group/kind`, which the details
  // read (SPEC-0004, "What the view reads").
  readonly infrastructures?: ReadonlyMap<string, ProviderKindObjects>;
  // The kinds that the tree adds, for a view of the tree alone (SPEC-0005, P6).
  readonly tree?: TreeKindObjects;
  // The TenantControlPlanes of Kamaji, which the details of a control plane read for their row Tenant alone
  // (SPEC-0028, P16): no index holds them, no model takes them and the tree makes no node of them (P13). A view that
  // gives none reads none, as while the Kamaji extension is not enabled.
  readonly tenants?: TenantObjects;
  // The kinds of the page of the IP addresses (SPEC-0015).
  readonly ipam?: IpamObjects;
  // The kinds of the page of the ClusterResourceSets (SPEC-0014).
  readonly addOns?: AddOnObjects;
  // The MachineDrainRules, for the page of the Machines, a view of one Machine and the page of the drain rules
  // (SPEC-0013, P13): no model takes them, and no index holds them.
  readonly drainRules?: KindObjects<KubeObjectData>;
}

// How an input of the context of a Cluster was given.
export type InputState =
  | "given"
  // Its namespace is not loaded yet: the marks that need it show the spinner.
  | "pending"
  // The page holds it back after a failure (P25).
  | "held"
  // The page does not read it: its namespace is not selected (P2), the reference that names it cannot be resolved,
  // or its object does not exist.
  | "not-read";

type IndexedInput = Exclude<ContextInput, "now" | "cluster" | "bindings" | "role" | "contract" | "provider">;

export interface ClusterContext {
  readonly context: StatusContext;
  readonly inputs: Readonly<Partial<Record<IndexedInput, InputState>>>;
  // An input is not loaded yet: the marks that need it show the spinner, never a mark computed without it.
  readonly pending: boolean;
  // The `uid` and `resourceVersion` of the Cluster and of every object of its context, the version of
  // `controllers`, and how each input was given (SPEC-0003, "How a view uses it").
  readonly key: string;
  // The parts behind `parts` and `machinePools`, with their objects, or how they are not given (P17).
  readonly parts: {
    readonly controlPlane: Part | InputState | undefined;
    readonly machineDeployments: readonly Part[] | InputState;
    readonly machinePools: readonly Part[] | InputState;
  };
}

interface Controllers {
  readonly state: "given" | "pending" | "held" | "not-read";
  readonly record: Readonly<Record<string, ControllerAvailability>>;
  readonly version: string;
  // The time of a read of the providers that is not followed, which the views say beside the mark
  // (SPEC-0006, P20); undefined while every source of the read is followed.
  readonly readOnceAt: number | undefined;
}

export interface ContextIndex {
  readonly objects: ContextObjects;
  // The Clusters by `<namespace>/<name>`, which `spec.clusterName` of a Machine names in its namespace (SPEC-0008,
  // fact 2); empty for a view that gives none.
  readonly clusters: ReadonlyMap<string, ClusterObject>;
  // The Clusters that name a control plane in `spec.controlPlaneRef`, by the `group/kind` of the control plane and by
  // its `<namespace>/<name>`, which make its row and give it its Cluster (SPEC-0011, P1, P2): those of the namespaces
  // that the page has loaded, also where it holds the Clusters back, where they make the rows and no row takes its
  // Cluster from them; empty for a view that gives no Clusters.
  readonly clustersByControlPlane: ReadonlyMap<string, ReadonlyMap<string, readonly ClusterObject[]>>;
  readonly machinesByCluster: ReadonlyMap<string, readonly MachineObject[]>;
  readonly machinesByController: ReadonlyMap<string, readonly MachineObject[]>;
  readonly machineSetsByController: ReadonlyMap<string, readonly MachineSetObject[]>;
  readonly machineSetsByCluster: ReadonlyMap<string, readonly MachineSetObject[]>;
  // The MachineDeployments by `<namespace>/<name>`, which the controller reference of a MachineSet names in its
  // namespace (SPEC-0009, fact 3).
  readonly deployments: ReadonlyMap<string, MachineDeploymentObject>;
  readonly deploymentsByCluster: ReadonlyMap<string, readonly MachineDeploymentObject[]>;
  readonly poolsByCluster: ReadonlyMap<string, readonly MachinePoolObject[]>;
  readonly checksByNamespace: ReadonlyMap<string, readonly MachineHealthCheckObject[]>;
  readonly classes: ReadonlyMap<string, ClusterClassObject>;
  // The Clusters of each ClusterClass, by `<namespace>/<name>` of the class that their topology names, its own namespace
  // or that of the Cluster, whether or not the view read the class (SPEC-0012, P4); empty for a view that gives no
  // Clusters.
  readonly clustersByClass: ReadonlyMap<string, readonly ClusterObject[]>;
  readonly controlPlanes: ReadonlyMap<string, ReadonlyMap<string, KubeObjectData>>;
  readonly infrastructures: ReadonlyMap<string, ReadonlyMap<string, KubeObjectData>>;
  readonly controllers: Controllers;
  // What the rows of the page of the IP addresses and its notice find, undefined for a view that gives no `ipam`
  // (SPEC-0015, P5, P8, P9).
  readonly ipam: IpamIndex | undefined;
  // What the rows of the page of the ClusterResourceSets and its chip find, undefined for a view that gives no `addOns`
  // (SPEC-0014, P3, P5).
  readonly addOns: AddOnIndex | undefined;
}

// The Clusters and the ClusterResourceSetBindings of the namespaces whose read is done, by namespace.
export interface AddOnIndex {
  readonly clusters: ReadonlyMap<string, readonly ClusterObject[]>;
  readonly bindings: ReadonlyMap<string, readonly ClusterResourceSetBindingObject[]>;
}

// The IPAddressClaims and the IPAddresses of the namespaces whose read is done, the addresses by name and by claim, the
// Machines by their infrastructure machine, and the pools, by `group/kind` and by `<namespace>/<name>`.
export interface IpamIndex {
  readonly claims: readonly IPAddressClaimObject[];
  // The claims by `<namespace>/<name>`, which `spec.claimRef` of an address names in its namespace (fact 4, P7).
  readonly claimsByName: ReadonlyMap<string, IPAddressClaimObject>;
  readonly addresses: readonly KubeObjectData[];
  readonly addressIndex: AddressIndex;
  readonly machines: ReadonlyMap<string, MachineObject>;
  readonly pools: ReadonlyMap<string, ReadonlyMap<string, KubeObjectData>>;
}

function push<T>(map: Map<string, T[]>, key: string, value: T): void {
  const list = map.get(key);

  if (list === undefined) map.set(key, [value]);
  else list.push(value);
}

function byNamespace<T extends KubeObjectData>(objects: readonly T[]): Map<string, T[]> {
  const index = new Map<string, T[]>();

  for (const object of objects) push(index, namespaceOf(object) ?? "", object);
  return index;
}

function scoped(namespace: string | undefined, ...parts: string[]): string {
  return [namespace ?? "", ...parts].join("/");
}

// The objects of a kind in the namespaces whose read is done, the others left out (P19).
function readItems<T extends KubeObjectData>(reads: ReadsState, objects: KindObjects<T>): T[] {
  const { key } = objects;

  if (key === undefined) return [];

  const states = new Map<string, NamespaceRead["state"]>();

  return objects.items.filter((item) => {
    const namespace = namespaceOf(item) ?? "";
    let state = states.get(namespace);

    if (state === undefined) {
      state = namespaceRead(reads, key, namespace).state;
      states.set(namespace, state);
    }
    return state === "read";
  });
}

// The objects of a kind in the namespaces that the page has loaded, as the list of the kind shows them (SPEC-0004,
// P19), those where the page holds the kind back among them: a load that fails in one namespace holds it back in every
// namespace of the load, and a refresh that fails in every one of the last load, while the load empties exactly the
// namespaces whose list failed and the refresh none, so an object in the store proves that its namespace was read, and
// after a refresh that failed is as it was last read (SPEC-0004, P25, P26, "Notes and deviations", a Cluster that its
// store holds while its kind is held back, and the move to Freelens 2.2).
function loadedItems<T extends KubeObjectData>(reads: ReadsState, { key, items }: KindObjects<T>): T[] {
  return key === undefined ? [] : items.filter((item) => isLoaded(reads, key, namespaceOf(item) ?? ""));
}

// The objects that an owner controls, by the owner reference with `controller` set.
function byController<T extends KubeObjectData>(items: readonly T[]): Map<string, T[]> {
  const index = new Map<string, T[]>();

  for (const item of items) {
    for (const owner of ownersOf(item)) {
      if (owner.controller) push(index, scoped(namespaceOf(item), owner.group, owner.kind, owner.name), item);
    }
  }
  return index;
}

function byClusterLabel<T extends KubeObjectData>(items: readonly T[]): Map<string, T[]> {
  const index = new Map<string, T[]>();

  for (const item of items) {
    const cluster = labelOf(item, CLUSTER_NAME_LABEL);

    if (cluster !== undefined) push(index, scoped(namespaceOf(item), cluster), item);
  }
  return index;
}

// The Clusters by the control plane that each names in `spec.controlPlaneRef`, which names one of its own namespace,
// the link by which the project finds the control plane of a Cluster (SPEC-0011, fact 2, P2): several that name one
// stand in the order of their names, compared as text, so that the first of them is the same at every read.
function byControlPlane(clusters: readonly ClusterObject[]): Map<string, Map<string, ClusterObject[]>> {
  const index = new Map<string, Map<string, ClusterObject[]>>();

  for (const cluster of clusters) {
    const reference = contractReferenceOf(fieldsOf(cluster.spec)?.controlPlaneRef);

    if (reference === undefined) continue;

    const id = `${reference.apiGroup}/${reference.kind}`;
    const ofKind = index.get(id) ?? new Map<string, ClusterObject[]>();

    push(ofKind, scoped(namespaceOf(cluster), reference.name), cluster);
    index.set(id, ofKind);
  }
  for (const named of [...index.values()].flatMap((ofKind) => [...ofKind.values()])) {
    named.sort((one, other) => ((nameOf(one) ?? "") < (nameOf(other) ?? "") ? -1 : 1));
  }
  return index;
}

// The manifest label of the provider of an object of the operator: its name, with the prefix of the type that its
// kind gives (SPEC-0003, P24; cmd/clusterctl/api/v1alpha3/labels.go:45-62).
const MANIFEST_PREFIXES: Readonly<Record<string, string>> = {
  CoreProvider: "",
  BootstrapProvider: "bootstrap-",
  ControlPlaneProvider: "control-plane-",
  InfrastructureProvider: "infrastructure-",
  IPAMProvider: "ipam-",
  RuntimeExtensionProvider: "runtime-extension-",
  AddonProvider: "addon-",
};

// The availability that the `Ready` of an object of the operator gives, with the reason that the operator wrote while
// it is `False` (SPEC-0003, P24; SPEC-0006, P10).
function operatorAvailabilityOf(object: OperatorProviderObject): ControllerAvailability {
  const ready = listOf(fieldsOf(object.status)?.conditions)
    .map((entry) => fieldsOf(entry))
    .find((condition) => condition?.type === "Ready");
  const status = textOf(ready?.status);
  const since = textOf(ready?.lastTransitionTime);
  const reason = textOf(ready?.reason);

  if (status === "True") return { available: true, since };
  if (status === "False") return { available: false, since, ...(reason === undefined ? {} : { reason }) };
  return { available: "unknown", since };
}

// The reason of a Deployment that writes `Available` `True` with no available replica (SPEC-0006, P10).
export const NO_REPLICA_RUNS = "no replica runs";

interface DeploymentAvailability {
  readonly name: string;
  readonly available: boolean | "unknown";
  // The transition of its `Available`; none for one that writes `True` with no available replica, whose status holds
  // no time for that (H20).
  readonly since: string | undefined;
  readonly reason: string | undefined;
}

// The availability of a Deployment of a provider, as decided under the delegation for M1 on 2026-11-30 (SPEC-0006,
// P10): available while it writes `Available` `True` and at least one available replica; not available while it
// writes `Available` `False`, with the reason that the cluster wrote, or `True` with no available replica, an absent
// count being none, since no replica runs; not known while it writes no `Available`, or another status of it.
function deploymentAvailabilityOf(object: KubeObjectData): DeploymentAvailability {
  const status = fieldsOf(object.status);
  const condition = listOf(status?.conditions)
    .map((entry) => fieldsOf(entry))
    .find((entry) => entry?.type === "Available");
  const value = textOf(condition?.status);
  const since = textOf(condition?.lastTransitionTime);
  const name = nameOf(object) ?? "";

  if (value === "True") {
    return (countOf(status?.availableReplicas) ?? 0) > 0
      ? { name, available: true, since, reason: undefined }
      : { name, available: false, since: undefined, reason: NO_REPLICA_RUNS };
  }
  if (value === "False") return { name, available: false, since, reason: textOf(condition?.reason) };
  return { name, available: "unknown", since: undefined, reason: undefined };
}

// The availability of a provider from its Deployments (SPEC-0006, P10): available while every one is, since the latest
// of their transitions; not available while one is not, since the earliest transition of those that write
// `Available` `False`, with no time where none does, and the reason of each that is not available, in the order of
// their names, each reason once; not known while none is not available and one is not known.
function providerAvailabilityOf(deployments: readonly DeploymentAvailability[]): ControllerAvailability {
  const notAvailable = deployments
    .filter((each) => each.available === false)
    .sort((one, other) => one.name.localeCompare(other.name));

  if (notAvailable.length > 0) {
    const times = notAvailable.flatMap((each) => (each.since === undefined ? [] : [each.since])).sort();
    const reasons = [...new Set(notAvailable.flatMap((each) => (each.reason === undefined ? [] : [each.reason])))];

    return {
      available: false,
      ...(times.length === 0 ? {} : { since: times[0] }),
      ...(reasons.length === 0 ? {} : { reason: reasons.join("; ") }),
    };
  }
  if (deployments.some((each) => each.available === "unknown")) return { available: "unknown" };

  const times = deployments.flatMap((each) => (each.since === undefined ? [] : [each.since])).sort();

  return { available: true, ...(times.length === 0 ? {} : { since: times[times.length - 1] }) };
}

// The availability of each controller, from what the read of the providers holds (SPEC-0006, P3, P10, P20): from the
// Deployments of a provider first, else from the `Ready` of its objects of the operator, two of which that disagree
// leave its availability unknown. Until the first read of every source has ended, `controllers` is not given yet, and
// the marks that need it show the spinner; a source held back after a refusal or a failure gives nothing, alone, and
// the others still give theirs, in the state `held`, so that the model notes each controller that it does not know and
// marks nothing for it. A read that is not followed gives what it read, and its time. A context with no read
// of the providers gives no `controllers`, which the model notes as not read.
export function controllersOf({ providers }: Pick<ContextObjects, "providers">): Controllers {
  const record: Record<string, ControllerAvailability> = {};

  if (providers === undefined) return { state: "not-read", record, version: "not-read", readOnceAt: undefined };
  if (!providersReadEnded(providers)) return { state: "pending", record, version: "", readOnceAt: undefined };

  const read = providers.sources.filter((source) => source.state === "read");
  const byProvider = new Map<string, DeploymentAvailability[]>();

  for (const source of read.filter((each) => each.feeds === "deployments")) {
    for (const item of source.items) {
      const provider = labelOf(item, PROVIDER_LABEL);

      if (provider !== undefined)
        byProvider.set(provider, [...(byProvider.get(provider) ?? []), deploymentAvailabilityOf(item)]);
    }
  }
  for (const [provider, deployments] of byProvider) record[provider] = providerAvailabilityOf(deployments);

  const fromOperator: Record<string, ControllerAvailability> = {};

  for (const source of read.filter((each) => each.feeds === "controllers")) {
    for (const item of source.items as readonly OperatorProviderObject[]) {
      const name = nameOf(item);
      const prefix = MANIFEST_PREFIXES[textOf(item.kind) ?? ""];

      if (name === undefined || prefix === undefined) continue;

      const provider = `${prefix}${name}`;
      const availability = operatorAvailabilityOf(item);
      const earlier = fromOperator[provider];

      fromOperator[provider] =
        earlier === undefined || earlier.available === availability.available
          ? (earlier ?? availability)
          : { available: "unknown" };
    }
  }
  // The Deployment wins over the operator, which copies its `Available` and keeps it while it is stopped (P10).
  for (const [provider, availability] of Object.entries(fromOperator)) {
    if (!byProvider.has(provider)) record[provider] = availability;
  }

  return {
    state: providers.sources.some((source) => source.state === "held") ? "held" : "given",
    record,
    version: providersVersion(providers),
    readOnceAt: readOnceAt(providers),
  };
}

// The objects of the kinds of a provider that the references name, by kind and by their namespace and name.
function byKindAndName(
  reads: ReadsState,
  kinds: ReadonlyMap<string, KindObjects>,
): Map<string, Map<string, KubeObjectData>> {
  const index = new Map<string, Map<string, KubeObjectData>>();

  for (const [kind, objects] of kinds) {
    const byName = new Map<string, KubeObjectData>();

    for (const item of readItems(reads, objects)) byName.set(scoped(namespaceOf(item), nameOf(item) ?? ""), item);
    index.set(kind, byName);
  }
  return index;
}

// The indexes of the page of the IP addresses (SPEC-0015, P5, P8, P9).
function ipamIndexOf(reads: ReadsState, ipam: IpamObjects, machines: readonly MachineObject[]): IpamIndex {
  const claims = readItems(reads, ipam.claims);
  const addresses = readItems(reads, ipam.addresses);

  return {
    claims,
    claimsByName: new Map(claims.map((claim) => [scoped(namespaceOf(claim), nameOf(claim) ?? ""), claim])),
    addresses,
    addressIndex: addressIndexOf(addresses),
    machines: machinesByInfrastructure(machines),
    pools: byKindAndName(reads, ipam.pools),
  };
}

// The indexes of the context, built once for each change of the stores that the page reads.
export function indexContext(objects: ContextObjects): ContextIndex {
  const { reads } = objects;
  const machines = readItems(reads, objects.machines);
  const machineSets = readItems(reads, objects.machineSets);
  const machineDeployments = readItems(reads, objects.machineDeployments);
  const controlPlanes = byKindAndName(reads, objects.controlPlanes);

  const checksByNamespace = new Map<string, MachineHealthCheckObject[]>();

  for (const check of readItems(reads, objects.healthChecks)) push(checksByNamespace, namespaceOf(check) ?? "", check);

  const classes = new Map<string, ClusterClassObject>();

  for (const item of readItems(reads, objects.clusterClasses)) {
    classes.set(scoped(namespaceOf(item), nameOf(item) ?? ""), item);
  }

  const givenClusters: KindObjects<ClusterObject> = objects.clusters ?? { key: undefined, items: [] };
  const clusters = new Map<string, ClusterObject>();
  const clustersByClass = new Map<string, ClusterObject[]>();

  for (const item of readItems(reads, givenClusters)) {
    clusters.set(scoped(namespaceOf(item), nameOf(item) ?? ""), item);

    const reference = classReferenceOf(item);

    if (reference !== undefined) push(clustersByClass, scoped(reference.namespace, reference.name), item);
  }

  const deployments = new Map<string, MachineDeploymentObject>();

  for (const item of machineDeployments) deployments.set(scoped(namespaceOf(item), nameOf(item) ?? ""), item);

  return {
    objects,
    clusters,
    clustersByControlPlane: byControlPlane(loadedItems(reads, givenClusters)),
    machinesByCluster: byClusterLabel(machines),
    machinesByController: byController(machines),
    machineSetsByController: byController(machineSets),
    machineSetsByCluster: byClusterLabel(machineSets),
    deployments,
    deploymentsByCluster: byClusterLabel(machineDeployments),
    poolsByCluster: byClusterLabel(readItems(reads, objects.machinePools)),
    checksByNamespace,
    classes,
    clustersByClass,
    controlPlanes,
    infrastructures: byKindAndName(reads, objects.infrastructures ?? new Map()),
    controllers: controllersOf(objects),
    ipam: objects.ipam === undefined ? undefined : ipamIndexOf(reads, objects.ipam, machines),
    addOns:
      objects.addOns === undefined
        ? undefined
        : {
            clusters: byNamespace(readItems(reads, givenClusters)),
            bindings: byNamespace(readItems(reads, objects.addOns.bindings)),
          },
  };
}

// What the indexes of the context read of the stores, as one text: the key, the identity and the version of every
// object of each kind, and how each reference of a control plane, an infrastructure cluster or a pool resolves. A view
// builds the indexes again when this text or the state of the reads changes, and for nothing else; the arrays of the
// stores are no key, since the host changes them in place (AGENTS.md, "Rules That Fail Silently").
export function contextVersions(objects: ContextObjects): string {
  const infrastructures = objects.infrastructures ?? new Map<string, ProviderKindObjects>();
  const { tree, ipam, addOns } = objects;
  const providers = tree?.providers ?? new Map<string, ProviderKindObjects>();
  const pools = ipam?.pools ?? new Map<string, PoolKindObjects>();
  // The Clusters count only for a view that gives them: the text of a view that gives none does not change.
  const kinds: readonly KindObjects[] = [
    ...(objects.clusters === undefined ? [] : [objects.clusters]),
    objects.machines,
    objects.machineSets,
    objects.machineDeployments,
    objects.machinePools,
    objects.healthChecks,
    objects.clusterClasses,
    ...objects.controlPlanes.values(),
    ...infrastructures.values(),
    ...(tree === undefined
      ? []
      : [
          tree.kubeadmControlPlanes,
          tree.kubeadmConfigs,
          tree.kubeadmConfigTemplates,
          tree.clusterResourceSets,
          tree.clusterResourceSetBindings,
          tree.ipAddressClaims,
          tree.ipAddresses,
          ...providers.values(),
        ]),
    ...(ipam === undefined ? [] : [ipam.claims, ipam.addresses, ...pools.values()]),
    ...(addOns === undefined ? [] : [addOns.sets, addOns.bindings]),
    // No index holds them, and the views read them from the objects of the index (SPEC-0013, P12, P13).
    ...(objects.drainRules === undefined ? [] : [objects.drainRules]),
  ];
  const resolutions = [...objects.controlPlanes, ...infrastructures, ...providers, ...pools].map(
    ([id, kind]) => `${id}=${JSON.stringify(kind.resolution)}`,
  );
  // The definitions of the kinds that no store of the view holds, on which a link alone rests (SPEC-0015, P7): those of
  // the owners of the claims, and of the pools that the claims and the addresses of the tree name.
  const definitions = [
    ...[...(ipam?.owners ?? [])].map(([id, resolution]) => `owner:${id}=${JSON.stringify(resolution)}`),
    ...[...(tree?.pools ?? [])].map(([id, resolution]) => `pool:${id}=${JSON.stringify(resolution)}`),
  ];

  // The TenantControlPlanes: the gate of their read and the key of their store, which a view reads from the objects
  // of the index, and not their objects, which no index holds. A view that shows a row Tenant reads the items of their
  // store while it renders, and follows them there; a change of a TenantControlPlane builds no index again.
  const { tenants } = objects;
  const tenant = tenants === undefined ? [] : [`tenants=${tenants.gate}:${tenants.key ?? "-"}`];

  // What the read of the providers holds, which `controllers` is computed from.
  const read = objects.providers === undefined ? "providers=-" : `providers=${providersVersion(objects.providers)}`;

  return [
    ...kinds.map((kind) => `${kind.key ?? "-"}:${kind.items.map(versionOf).join(",")}`),
    ...resolutions,
    ...definitions,
    ...tenant,
    read,
  ].join("|");
}

// The results of the model for the objects of a list, kept while the key of each and the time that it names hold: a
// result is computed again when the `uid` or the `resourceVersion` of the object or of an object of its context
// changes, when the version of `controllers` changes, or once the time that the result names has come (SPEC-0003,
// "How a view uses it"), and for nothing else.
export class StatusMemo {
  #entries = new Map<
    string,
    {
      key: string;
      status: ObjectStatus;
      conditions?: ConditionsResult;
      healthCheck?: { readonly outputs: HealthCheckStatus | undefined };
    }
  >();
  #used = new Set<string>();

  // The number of results computed, which the tests count.
  computed = 0;

  #idOf(object: KubeObjectData): string {
    const id = versionOf(object);

    return id.slice(0, id.lastIndexOf("@"));
  }

  #valid(id: string, key: string, now: number) {
    const entry = this.#entries.get(id);

    this.#used.add(id);
    if (entry === undefined || entry.key !== key) return undefined;
    return entry.status.changesAt === undefined || now < entry.status.changesAt ? entry : undefined;
  }

  status(object: KubeObjectData, context: StatusContext, key: string): ObjectStatus {
    const id = this.#idOf(object);
    const entry = this.#valid(id, key, context.now);

    if (entry !== undefined) return entry.status;

    const status = statusOf(object, context);

    this.computed++;
    this.#entries.set(id, { key, status });
    return status;
  }

  // The conditions of an object, with the status of the same key.
  conditions(object: KubeObjectData, context: StatusContext, key: string): ConditionsResult {
    const id = this.#idOf(object);
    const entry = this.#valid(id, key, context.now) ?? { key, status: this.status(object, context, key) };

    if (entry.conditions !== undefined) return entry.conditions;

    const conditions = conditionsOf(object, context);

    this.#entries.set(id, { ...entry, conditions });
    return conditions;
  }

  // What a MachineHealthCheck says beside its health (SPEC-0013, P5), with the status of the same key, computed again
  // once the time that it names itself has come too; undefined for any other object.
  healthCheck(object: KubeObjectData, context: StatusContext, key: string): HealthCheckStatus | undefined {
    const id = this.#idOf(object);
    const entry = this.#valid(id, key, context.now) ?? { key, status: this.status(object, context, key) };
    const kept = entry.healthCheck;
    const changesAt = kept?.outputs?.changesAt;

    if (kept !== undefined && (changesAt === undefined || context.now < changesAt)) return kept.outputs;

    const outputs = healthCheckOf(object, context);

    this.#entries.set(id, { ...entry, healthCheck: { outputs } });
    return outputs;
  }

  // Leaves out the results of the objects that no evaluation used since the last sweep: those that the list no longer
  // shows.
  sweep(): void {
    this.#entries = new Map([...this.#entries].filter(([id]) => this.#used.has(id)));
    this.#used = new Set();
  }
}

// The key of the result of an object of a Cluster other than the Cluster (SPEC-0003, "How a view uses it"): the `uid`
// and the `resourceVersion` of the object and of every object of its context, its Cluster, its Machines, the
// MachineHealthChecks of its namespace and the bindings, each with its Cluster and whether the ClusterResourceSet
// reaches it as `reachOf` (`add-on-reach.ts`) says it, which inputs were not given, the version of `controllers`, and
// the role, the contract and the provider of an object of a provider. The parts of the details and the nodes of the
// tree share it, so that one object evaluated with one context has one result.
export function contextKeyOf(object: KubeObjectData, context: StatusContext, controllers: string): string {
  return [
    versionOf(object),
    context.cluster === undefined ? "cluster:-" : versionOf(context.cluster),
    ...(context.machines ?? []).map(versionOf),
    ...(context.healthChecks ?? []).map(versionOf),
    context.machines === undefined ? "machines:-" : "",
    context.healthChecks === undefined ? "healthChecks:-" : "",
    ...(context.bindings ?? []).map(
      ({ binding, cluster, reached }) =>
        `${versionOf(binding)}>${cluster === undefined ? "-" : versionOf(cluster)}>${reached ?? "-"}`,
    ),
    context.bindings === undefined ? "bindings:-" : "",
    controllers,
    context.role ?? "",
    context.contract ?? "",
    context.provider ?? "",
  ].join("|");
}

// What a Cluster takes from a kind in its namespace: its objects when the read is done, else how it is not given.
export function inputStateOf(reads: ReadsState, key: string | undefined, namespace: string): InputState | "not-served" {
  if (key === undefined) return "not-served";

  const read = namespaceRead(reads, key, namespace).state;

  return read === "read" ? "given" : read === "outside" ? "not-read" : read;
}

// The Machines that an owner controls in its namespace, by the owner reference with `controller` set and never by a
// label, whose value can be a hash of a name longer than 63 characters (SPEC-0001, R3.6), or how they are not given;
// none for a cluster that serves no Machines. The parts of a Cluster, the row of a MachinePool, of a MachineSet, or of a
// control plane, of its own list and the Machines section of the details of a MachinePool find them here, so that one
// object has the same Machines in each (SPEC-0009, SPEC-0010, SPEC-0011, "What the view reads"; SPEC-0010, P9).
export function controlledMachinesOf(
  index: ContextIndex,
  owner: KubeObjectData,
  group: string,
  namespace: string,
): readonly MachineObject[] | InputState {
  const state = inputStateOf(index.objects.reads, index.objects.machines.key, namespace);

  if (state === "not-served") return [];
  if (state !== "given") return state;
  return index.machinesByController.get(scoped(namespace, group, textOf(owner.kind) ?? "", nameOf(owner) ?? "")) ?? [];
}

// The MachineSets that a MachineDeployment controls in its namespace, by the same reference, and the Machines that those
// control, each or how they are not given: with the MachineSets not read, no Machine of it is known, and neither is
// given empty. The parts of a Cluster and the row of a MachineDeployment of its own list find them here, so that one
// object has the same Machines in both (SPEC-0009, "What the view reads").
export function controlledSetsOf(
  index: ContextIndex,
  deployment: KubeObjectData,
  namespace: string,
): Required<CountedMachines> {
  const state = inputStateOf(index.objects.reads, index.objects.machineSets.key, namespace);

  if (state === "not-served") return { machineSets: [], machines: [] };
  if (state !== "given") return { machineSets: state, machines: state };

  const machineSets =
    index.machineSetsByController.get(
      scoped(namespace, "cluster.x-k8s.io", "MachineDeployment", nameOf(deployment) ?? ""),
    ) ?? [];
  const owned = machineSets.map((set) => controlledMachinesOf(index, set, "cluster.x-k8s.io", namespace));
  const unread = owned.find((entry) => typeof entry === "string");

  return {
    machineSets,
    machines: typeof unread === "string" ? unread : owned.flatMap((entry) => (typeof entry === "string" ? [] : entry)),
  };
}

class ContextBuilder {
  readonly inputs: Partial<Record<IndexedInput, InputState>> = {};
  readonly versions: string[] = [];
  pending = false;

  constructor(
    readonly index: ContextIndex,
    readonly cluster: ClusterObject,
    readonly now: number,
    readonly memo: StatusMemo,
  ) {
    this.versions.push(versionOf(cluster));
  }

  get namespace(): string {
    return namespaceOf(this.cluster) ?? "";
  }

  mark(input: IndexedInput, state: InputState): void {
    const earlier = this.inputs[input];

    // An input given from several kinds takes the state of the one that gives least.
    if (earlier === undefined || earlier === "given" || state === "pending") this.inputs[input] = state;
    if (state === "pending") this.pending = true;
  }

  record(objects: readonly KubeObjectData[]): void {
    for (const object of objects) this.versions.push(versionOf(object));
  }

  // The Machines that an owner controls, or how they are not given.
  machinesOf(owner: KubeObjectData, group: string): readonly MachineObject[] | InputState {
    const machines = controlledMachinesOf(this.index, owner, group, this.namespace);

    if (typeof machines !== "string") this.record(machines);
    return machines;
  }

  // The context of a part of the Cluster: its Cluster, its Machines and what the Cluster has.
  partContext(machines: readonly MachineObject[] | InputState, base: StatusContext): StatusContext {
    return {
      ...base,
      cluster: this.cluster,
      ...(typeof machines === "string" ? {} : { machines }),
    };
  }

  // The key of the result of a part: the versions of the part and of every object of its context.
  partKey(object: KubeObjectData, context: StatusContext): string {
    return contextKeyOf(object, context, this.index.controllers.version);
  }

  partStatus(object: KubeObjectData, context: StatusContext): ObjectStatus {
    return this.memo.status(object, context, this.partKey(object, context));
  }

  // A part of the Cluster: the object, what the model computes for it, and whether its Machines are still loading.
  part(object: KubeObjectData, context: StatusContext, machines?: readonly MachineObject[] | InputState): Part {
    return { object, status: this.partStatus(object, context), pending: machines === "pending" };
  }
}

// A part of a Cluster, as its details show it (P17): the object, what the model computes for it, and whether an input
// of its model is not loaded yet, which shows the spinner in the place of its marks.
export interface Part {
  readonly object: KubeObjectData;
  readonly status: ObjectStatus;
  readonly pending: boolean;
}

function controlPlaneOf(builder: ContextBuilder, base: StatusContext): Part | InputState | undefined {
  const { index, cluster, namespace } = builder;
  const reference = contractReferenceOf(fieldsOf(cluster.spec)?.controlPlaneRef);

  // A Cluster with no control plane of a provider has control plane Machines of its own (SPEC-0001, R3.7).
  if (reference === undefined) return undefined;

  const objects = index.objects.controlPlanes.get(`${reference.apiGroup}/${reference.kind}`);
  const resolution = objects?.resolution;

  if (objects === undefined || resolution === undefined || resolution.state === "pending") return "pending";
  if (resolution.state === "unresolved") return "not-read";

  const state = inputStateOf(index.objects.reads, objects.key, namespace);

  if (state === "not-served") return "not-read";
  if (state !== "given") return state;

  const object = index.controlPlanes
    .get(`${reference.apiGroup}/${reference.kind}`)
    ?.get(scoped(namespace, reference.name));

  // A control plane that the Cluster names and that does not exist is not given: the Cluster has one, and the model
  // reads its activities from it, so an empty place would read as one that does nothing.
  if (object === undefined) return "not-read";

  const machines = builder.machinesOf(object, reference.apiGroup);

  if (machines === "pending") builder.pending = true;
  builder.record([object]);

  return builder.part(
    object,
    builder.partContext(machines, {
      ...base,
      role: "control-plane",
      contract: resolution.contract,
      ...(resolution.provider === undefined ? {} : { provider: resolution.provider }),
    }),
    machines,
  );
}

function deploymentsOf(builder: ContextBuilder, base: StatusContext): Part[] | InputState {
  const { index, cluster, namespace } = builder;
  const state = inputStateOf(index.objects.reads, index.objects.machineDeployments.key, namespace);

  if (state === "not-served") return [];
  if (state !== "given") return state;

  const deployments = index.deploymentsByCluster.get(scoped(namespace, nameOf(cluster) ?? "")) ?? [];

  builder.record(deployments);
  return deployments.map((deployment) => {
    const { machineSets, machines } = controlledSetsOf(index, deployment, namespace);

    if (typeof machineSets === "string") builder.mark("parts", machineSets);
    else builder.record(machineSets);
    if (typeof machines !== "string") builder.record(machines);
    if (machines === "pending") builder.pending = true;
    return builder.part(deployment, builder.partContext(machines, base), machines);
  });
}

function poolsOf(builder: ContextBuilder, base: StatusContext): Part[] | InputState {
  const { index, cluster, namespace } = builder;
  const state = inputStateOf(index.objects.reads, index.objects.machinePools.key, namespace);

  if (state === "not-served") return [];
  if (state !== "given") return state;

  const pools = index.poolsByCluster.get(scoped(namespace, nameOf(cluster) ?? "")) ?? [];

  builder.record(pools);
  return pools.map((pool) => {
    const machines = builder.machinesOf(pool, "cluster.x-k8s.io");

    if (machines === "pending") builder.pending = true;
    return builder.part(pool, builder.partContext(machines, base), machines);
  });
}

// The class of a Cluster whose gates it reads: one with a managed topology and no gates of its own (SPEC-0001, R2.21).
function classOf(builder: ContextBuilder): ClusterClassObject | InputState | undefined {
  const { index, cluster } = builder;
  const reference = classReferenceOf(cluster);

  if (reference === undefined || listOf(fieldsOf(cluster.spec)?.availabilityGates).length > 0) return undefined;

  const state = inputStateOf(index.objects.reads, index.objects.clusterClasses.key, reference.namespace ?? "");

  if (state === "not-served") return "not-read";
  if (state !== "given") return state;

  const found = index.classes.get(scoped(reference.namespace, reference.name));

  if (found === undefined) return "not-read";
  builder.record([found]);
  return found;
}

// The context of the status model for one Cluster of the list.
export function clusterContextOf(
  index: ContextIndex,
  cluster: ClusterObject,
  now: number,
  memo: StatusMemo,
): ClusterContext {
  const builder = new ContextBuilder(index, cluster, now, memo);
  const { reads } = index.objects;
  const namespace = builder.namespace;
  const context: { -readonly [Key in keyof StatusContext]: StatusContext[Key] } = { now };

  const controllers = index.controllers;

  builder.mark("controllers", controllers.state);
  if (controllers.state === "given" || controllers.state === "held") context.controllers = controllers.record;

  const checksState = inputStateOf(reads, index.objects.healthChecks.key, namespace);

  if (checksState === "not-served" || checksState === "given") {
    const checks = checksState === "given" ? (index.checksByNamespace.get(namespace) ?? []) : [];

    builder.record(checks);
    context.healthChecks = checks;
    builder.mark("healthChecks", "given");
  } else {
    builder.mark("healthChecks", checksState);
  }

  // What the parts of the Cluster take from it.
  const base: StatusContext = {
    now,
    ...(context.healthChecks === undefined ? {} : { healthChecks: context.healthChecks }),
    ...(context.controllers === undefined ? {} : { controllers: context.controllers }),
  };

  const machinesState = inputStateOf(reads, index.objects.machines.key, namespace);

  if (machinesState === "not-served" || machinesState === "given") {
    const machines =
      machinesState === "given" ? (index.machinesByCluster.get(scoped(namespace, nameOf(cluster) ?? "")) ?? []) : [];

    builder.record(machines);
    context.machines = machines;
    builder.mark("machines", "given");
  } else {
    builder.mark("machines", machinesState);
  }

  const controlPlane = controlPlaneOf(builder, base);
  const deployments = deploymentsOf(builder, base);

  if (typeof controlPlane === "string") builder.mark("parts", controlPlane);
  if (typeof deployments === "string") builder.mark("parts", deployments);
  if (typeof controlPlane !== "string" && typeof deployments !== "string") {
    context.parts = {
      ...(controlPlane === undefined ? {} : { controlPlane: controlPlane.status }),
      machineDeployments: deployments.map((part) => part.status),
    };
    builder.mark("parts", "given");
  }

  const pools = poolsOf(builder, base);

  if (typeof pools === "string") {
    builder.mark("machinePools", pools);
  } else {
    context.machinePools = pools.map((part) => part.status);
    builder.mark("machinePools", "given");
  }

  const clusterClass = classOf(builder);

  if (typeof clusterClass === "string") {
    builder.mark("clusterClass", clusterClass);
  } else if (clusterClass !== undefined) {
    context.clusterClass = clusterClass;
    builder.mark("clusterClass", "given");
  }

  const inputs = Object.entries(builder.inputs)
    .map(([input, state]) => `${input}=${state}`)
    .sort();

  return {
    context,
    inputs: builder.inputs,
    pending: builder.pending,
    key: [...builder.versions.sort(), `controllers=${controllers.version}`, ...inputs].join("|"),
    parts: { controlPlane, machineDeployments: deployments, machinePools: pools },
  };
}

// The result of the model for a Cluster of the list, and its conditions, with the context of the Cluster.
export interface ClusterRow {
  readonly cluster: ClusterObject;
  readonly status: ObjectStatus;
  readonly conditions: ConditionsResult;
  readonly pending: boolean;
  readonly inputs: ClusterContext["inputs"];
  // How many MachinePools of the Cluster have no Machine to stand for their instances (SPEC-0003, P10).
  readonly poolsWithoutMachines: number;
  // The control plane that its reference names, or how it is not given; undefined with no reference: the unit of its
  // counters and its versions come from it (SPEC-0028, P10, P11).
  readonly controlPlane: Part | InputState | undefined;
  // The time of a read of the providers that is not followed, which the tooltip of the mark Controller not
  // available says (SPEC-0006, P20); undefined while the read is followed.
  readonly controllersReadOnce: number | undefined;
}

// How many MachinePools of a Cluster have no Machine to stand for their instances, from the results of its MachinePools
// in its context (SPEC-0003, P10): the counters of its workers count their instances, which the list and the tree say.
export function poolsWithoutMachinesOf(context: StatusContext | undefined): number {
  return (context?.machinePools ?? []).filter((pool) => pool.notes.some((note) => note.code === "no-machine")).length;
}

function rowOf(
  cluster: ClusterObject,
  clusterContext: ClusterContext,
  memo: StatusMemo,
  controllers: Controllers,
): ClusterRow {
  const { context, inputs, pending, key } = clusterContext;

  return {
    cluster,
    status: memo.status(cluster, context, key),
    conditions: memo.conditions(cluster, context, key),
    pending,
    inputs,
    poolsWithoutMachines: poolsWithoutMachinesOf(context),
    controlPlane: clusterContext.parts.controlPlane,
    controllersReadOnce: controllers.readOnceAt,
  };
}

export function clusterRowOf(index: ContextIndex, cluster: ClusterObject, now: number, memo: StatusMemo): ClusterRow {
  return rowOf(cluster, clusterContextOf(index, cluster, now, memo), memo, index.controllers);
}

// The Cluster of a Machine of the list, as the context gives it (SPEC-0008, "The list", Cluster): the object read, or
// how it is not given, its Clusters still loading, held back (P25), not read in its namespace (P19), not served by the
// cluster, or no Cluster of that name in its namespace, which was read. A kind not served is told apart from one not
// read, so that the tooltip of the cell says which (decided while implementing, under the delegation for M2). A
// Cluster given is the object itself, never the state "given".
export type MachineClusterInput =
  { readonly object: ClusterObject } | Exclude<InputState, "given"> | "not-served" | "not-found";

// A Machine of the list with what the model computes for it (SPEC-0008, "The list"; SPEC-0003, "What it takes and
// returns": a Machine takes its Cluster, the MachineHealthChecks of its namespace and the controllers).
export interface MachineRow {
  readonly machine: MachineObject;
  readonly status: ObjectStatus;
  readonly conditions: ConditionsResult;
  // An input of the model is not loaded yet: the marks of state show the spinner, never a mark computed without it.
  readonly pending: boolean;
  readonly cluster: MachineClusterInput;
  readonly inputs: Readonly<Partial<Record<"cluster" | "healthChecks" | "controllers", InputState>>>;
  // The time of a read of the providers that is not followed (SPEC-0006, P20); undefined while followed.
  readonly controllersReadOnce: number | undefined;
}

// The Cluster that an object names in its namespace, from the index: by `spec.clusterName`, a Machine (SPEC-0008, fact
// 2), a MachinePool (SPEC-0010, "The list", Cluster), a MachineDeployment or a MachineSet (SPEC-0009, fact 2), or by the
// name given, that of an IPAddressClaim (SPEC-0015, P5).
function clusterOfNamed(
  index: ContextIndex,
  object: KubeObjectData,
  namespace: string,
  name = textOf(fieldsOf(object.spec)?.clusterName) ?? "",
): MachineClusterInput {
  const state = inputStateOf(index.objects.reads, index.objects.clusters?.key, namespace);

  if (state !== "given") return state;

  const found = index.clusters.get(scoped(namespace, name));

  return found === undefined ? "not-found" : { object: found };
}

// What the row of an object of a list holds beside the object, for every kind but the Clusters: the result of the model
// and the conditions, whether an input of the model still loads, its Cluster, how each input was given, and the time of
// a read of the providers that is not followed.
interface RowResult extends Pick<MachineRow, "status" | "conditions" | "pending" | "cluster" | "controllersReadOnce"> {
  readonly inputs: Readonly<
    Partial<Record<"cluster" | "machineSets" | "machines" | "healthChecks" | "controllers", InputState>>
  >;
}

// The Machines that the model of an object with replicas or of a MachineHealthCheck takes, or how they are not given, and,
// for a MachineDeployment, the MachineSets through which they are found.
interface CountedMachines {
  readonly machineSets?: readonly MachineSetObject[] | InputState;
  readonly machines: readonly MachineObject[] | InputState;
}

function givenStateOf(objects: readonly KubeObjectData[] | InputState): InputState {
  return typeof objects === "string" ? objects : "given";
}

// What a control plane of a list has in the place of what `rowContextOf` finds by itself: its Cluster, which its spec
// does not name, and what the reference of that Cluster and the definition of its kind say of it, its role, the
// contract and the provider (SPEC-0003, P15; SPEC-0011, P1, P2). So has an IPAddressClaim, whose Cluster is that of its
// field or of its label, and whose provider is that of the definition of its pool (SPEC-0015, P5; SPEC-0003, P24);
// and a ClusterResourceSet, which is of no single Cluster and takes its bindings (SPEC-0014, P6).
interface GivenByReference {
  readonly cluster: MachineClusterInput;
  readonly of: Pick<StatusContext, "role" | "contract" | "provider" | "bindings">;
}

// The context of the model for one object of a list and the key of its result, with what its row says of them.
interface RowContext extends Omit<RowResult, "status" | "conditions"> {
  readonly context: StatusContext;
  readonly key: string;
}

// The context of the status model for one object of a list, a Machine, a MachineSet, a MachineDeployment, a MachinePool,
// a control plane, a MachineHealthCheck, a ClusterResourceSet or an IPAddressClaim (SPEC-0003, "What it takes and
// returns"): `now`, its Cluster, or what `reference` gives in its place, the MachineHealthChecks of its namespace and
// the controllers, and the Machines that a kind with replicas counts or that the targets of a check name, each given
// when read, else marked and never given empty, so that the model notes what it was not given. The key is that of
// `contextKeyOf` with the inputs appended, as the Clusters are keyed (SPEC-0003, "How a view uses it"). The row is
// pending while one of its inputs is still loading (SPEC-0004, P19).
function rowContextOf(
  index: ContextIndex,
  object: KubeObjectData,
  now: number,
  counted?: CountedMachines,
  reference?: GivenByReference,
): RowContext {
  const { reads } = index.objects;
  const namespace = namespaceOf(object) ?? "";
  const context: { -readonly [Key in keyof StatusContext]: StatusContext[Key] } = { now, ...reference?.of };
  const { controllers } = index;

  if (controllers.state === "given" || controllers.state === "held") context.controllers = controllers.record;

  const checksState = inputStateOf(reads, index.objects.healthChecks.key, namespace);

  if (checksState === "not-served" || checksState === "given") {
    context.healthChecks = checksState === "given" ? (index.checksByNamespace.get(namespace) ?? []) : [];
  }
  const cluster = reference?.cluster ?? clusterOfNamed(index, object, namespace);

  if (typeof cluster === "object") context.cluster = cluster.object;
  if (counted !== undefined && typeof counted.machines !== "string") context.machines = counted.machines;

  const inputs: RowResult["inputs"] = {
    controllers: controllers.state,
    healthChecks: checksState === "not-served" ? "given" : checksState,
    cluster:
      typeof cluster === "object"
        ? "given"
        : cluster === "not-found" || cluster === "not-served"
          ? "not-read"
          : cluster,
    ...(counted === undefined ? {} : { machines: givenStateOf(counted.machines) }),
    ...(counted?.machineSets === undefined ? {} : { machineSets: givenStateOf(counted.machineSets) }),
  };
  const key = [
    contextKeyOf(object, context, controllers.version),
    ...Object.entries(inputs)
      .map(([input, state]) => `${input}=${state}`)
      .sort(),
  ].join("|");

  return {
    context,
    key,
    pending: Object.values(inputs).some((state) => state === "pending"),
    cluster,
    inputs,
    controllersReadOnce: controllers.readOnceAt,
  };
}

// The result and the conditions of an object of a list in the context of its row, through the memo.
function rowResultOf(
  index: ContextIndex,
  object: KubeObjectData,
  now: number,
  memo: StatusMemo,
  counted?: CountedMachines,
  reference?: GivenByReference,
): RowResult {
  const { context, key, ...row } = rowContextOf(index, object, now, counted, reference);

  return { status: memo.status(object, context, key), conditions: memo.conditions(object, context, key), ...row };
}

// The row of one Machine of the list (SPEC-0008, "The list"): a Machine takes its Cluster, the MachineHealthChecks of
// its namespace and the controllers, and no Machine.
export function machineRowOf(index: ContextIndex, machine: MachineObject, now: number, memo: StatusMemo): MachineRow {
  return { machine, ...rowResultOf(index, machine, now, memo) };
}

// A MachinePool of the list with what the model computes for it (SPEC-0010, "The list", "What the view reads";
// SPEC-0003, "What it takes and returns": a MachinePool takes its Cluster, the Machines that it controls, the
// MachineHealthChecks of its namespace and the controllers).
export interface MachinePoolRow {
  readonly pool: MachinePoolObject;
  readonly status: ObjectStatus;
  readonly conditions: ConditionsResult;
  // An input of the model is not loaded yet: the marks of state show the spinner, never a mark computed without it.
  readonly pending: boolean;
  readonly cluster: MachineClusterInput;
  readonly inputs: Readonly<Partial<Record<"cluster" | "machines" | "healthChecks" | "controllers", InputState>>>;
  // The time of a read of the providers that is not followed (SPEC-0006, P20); undefined while followed.
  readonly controllersReadOnce: number | undefined;
}

// The row of one MachinePool of the list (SPEC-0003, "What it takes and returns", P10): beside what every row takes, the
// Machines that it controls, not given while they are not read, so that the model says so in a note and never takes the
// pool for one with no Machines. It is the context that the row of its Cluster gives the pool as a part (`poolsOf`): the
// same Machines, by the same lookup, the same health checks and controllers, so that a pool reads on its page as it
// reads in the row and in the details of its Cluster, whenever the page read that Cluster.
export function machinePoolRowOf(
  index: ContextIndex,
  pool: MachinePoolObject,
  now: number,
  memo: StatusMemo,
): MachinePoolRow {
  const machines = controlledMachinesOf(index, pool, "cluster.x-k8s.io", namespaceOf(pool) ?? "");

  return { pool, ...rowResultOf(index, pool, now, memo, { machines }) };
}

// The MachineDeployment that controls a MachineSet of the list, as the view read it (SPEC-0009, P4, P11): none for a
// MachineSet that no MachineDeployment controls, the object read, or how it is not given, with its name, which the
// owner reference holds: the MachineDeployments still loading, held back (SPEC-0004, P25), not read in its namespace
// (P19), not served by the cluster, or none of that name in the namespace, which was read.
export type MachineSetOwner =
  | { readonly state: "stand-alone" }
  | { readonly state: "given"; readonly name: string; readonly object: MachineDeploymentObject }
  | { readonly state: Exclude<InputState, "given"> | "not-served" | "not-found"; readonly name: string };

// A MachineDeployment of a namespace by its name, as the view read it: the object, or how it is not given. The name comes
// from the owner reference of a MachineSet, or, for its remediation, from its label (SPEC-0009, "The details").
export function machineDeploymentNamed(
  index: ContextIndex,
  namespace: string,
  name: string,
): Exclude<MachineSetOwner, { readonly state: "stand-alone" }> {
  const { reads, machineDeployments } = index.objects;
  const state = inputStateOf(reads, machineDeployments.key, namespace);

  if (state !== "given") return { state, name };

  const object = index.deployments.get(scoped(namespace, name));

  return object === undefined ? { state: "not-found", name } : { state, name, object };
}

// The rows of the page take it, and the details of the node of a MachineSet in the tree (SPEC-0009, P7).
export function machineSetOwnerOf(index: ContextIndex, set: MachineSetObject, namespace: string): MachineSetOwner {
  const controller = ownersOf(set).find(
    (owner) => owner.controller && owner.group === "cluster.x-k8s.io" && owner.kind === "MachineDeployment",
  );

  return controller === undefined
    ? { state: "stand-alone" }
    : machineDeploymentNamed(index, namespace, controller.name);
}

// A MachineSet of the list with what the model computes for it (SPEC-0009, "What the view reads", "The lists";
// SPEC-0003, "What it takes and returns": a MachineSet takes its Cluster, the Machines that it controls, the
// MachineHealthChecks of its namespace and the controllers).
export interface MachineSetRow {
  readonly set: MachineSetObject;
  readonly status: ObjectStatus;
  readonly conditions: ConditionsResult;
  // An input of the model is not loaded yet: the marks of state show the spinner, never a mark computed without it.
  readonly pending: boolean;
  readonly cluster: MachineClusterInput;
  readonly inputs: Readonly<Partial<Record<"cluster" | "machines" | "healthChecks" | "controllers", InputState>>>;
  // The time of a read of the providers that is not followed (SPEC-0006, P20); undefined while followed.
  readonly controllersReadOnce: number | undefined;
  // The MachineDeployment that controls it, for the columns MachineDeployment and Revision (SPEC-0009, P4). It is no
  // input of the model, which takes none for a MachineSet, so the row does not wait for it.
  readonly owner: MachineSetOwner;
}

// The row of one MachineSet of the list, and what the row of its MachineDeployment says of the current one: beside what
// every row takes, the Machines that it controls, not given while they are not read, never given empty, so that its
// activity reads Unknown and never Idle (SPEC-0009, "The states that are not the happy one", Restricted; SPEC-0003,
// P1). It is the context that the details of its Cluster give a MachineSet that the Cluster owns (`ownedSetsOf`), and
// that the tree gives every one, so that a MachineSet reads on its page as it reads there.
export function machineSetRowOf(
  index: ContextIndex,
  set: MachineSetObject,
  now: number,
  memo: StatusMemo,
): MachineSetRow {
  const namespace = namespaceOf(set) ?? "";
  const machines = controlledMachinesOf(index, set, "cluster.x-k8s.io", namespace);

  return { set, ...rowResultOf(index, set, now, memo, { machines }), owner: machineSetOwnerOf(index, set, namespace) };
}

// A MachineDeployment of the list with what the model computes for it (SPEC-0009, "What the view reads", "The lists";
// SPEC-0003, "What it takes and returns": a MachineDeployment takes its Cluster, the Machines of the MachineSets that it
// controls, the MachineHealthChecks of its namespace and the controllers).
export interface MachineDeploymentRow {
  readonly deployment: MachineDeploymentObject;
  readonly status: ObjectStatus;
  readonly conditions: ConditionsResult;
  // An input of the model is not loaded yet: the marks of state show the spinner, never a mark computed without it.
  readonly pending: boolean;
  readonly cluster: MachineClusterInput;
  readonly inputs: Readonly<
    Partial<Record<"cluster" | "machineSets" | "machines" | "healthChecks" | "controllers", InputState>>
  >;
  // The time of a read of the providers that is not followed (SPEC-0006, P20); undefined while followed.
  readonly controllersReadOnce: number | undefined;
  // What the model computes for the current MachineSet, the first in the order of the revisions that reads Current
  // (SPEC-0009, P2, P9), while the model gives the MachineDeployment the activity Rolling out; undefined otherwise. The
  // preflight checks that hold a rollout are written on that MachineSet alone (fact 7).
  readonly current: ObjectStatus | undefined;
}

// The row of one MachineDeployment of the list: beside what every row takes, the Machines of the MachineSets that it
// controls, as the row of its Cluster gives them to it as a part (`deploymentsOf`), so that it reads on its page as it
// reads in the row and in the details of its Cluster, whenever the page read that Cluster. With its MachineSets or its
// Machines not read, the Machines are not given, never given empty, so that its activity reads Unknown and never Idle
// (SPEC-0009, "The states that are not the happy one", Restricted; SPEC-0003, P1).
export function machineDeploymentRowOf(
  index: ContextIndex,
  deployment: MachineDeploymentObject,
  now: number,
  memo: StatusMemo,
): MachineDeploymentRow {
  const namespace = namespaceOf(deployment) ?? "";
  const counted = controlledSetsOf(index, deployment, namespace);
  const result = rowResultOf(index, deployment, now, memo, counted);
  const { machineSets } = counted;
  const { activities } = result.status;
  // The current MachineSet is evaluated under Rolling out alone, the one case that shows it (P2): a page of many objects
  // at rest computes no result that nothing reads.
  const rolling =
    activities.state === "read" && activities.activities.some((activity) => activity.name === "Rolling out");
  const current =
    rolling && typeof machineSets !== "string"
      ? byRevision(machineSets).find((set) => isCurrent(set, deployment))
      : undefined;

  return {
    deployment,
    ...result,
    current: current === undefined ? undefined : machineSetRowOf(index, current, now, memo).status,
  };
}

// A Cluster of a ClusterClass, with the result of the model for it (SPEC-0012, P4).
export interface ClusterOfClass {
  readonly cluster: ClusterObject;
  readonly status: ObjectStatus;
}

// A ClusterClass of the list with what the model computes for it, and the Clusters that use it (SPEC-0012, "The list",
// P4).
export interface ClusterClassRow {
  readonly clusterClass: ClusterClassObject;
  readonly status: ObjectStatus;
  readonly conditions: ConditionsResult;
  // The read of the providers still loads: the marks of state show the spinner, never a mark computed without it.
  readonly pending: boolean;
  // By name, then namespace, those of the namespaces that the page read alone.
  readonly clusters: readonly ClusterOfClass[];
  readonly clustersRead: CountRead;
  // The time of a read of the providers that the host does not follow (SPEC-0006, P20); undefined while followed.
  readonly controllersReadOnce: number | undefined;
}

// The row of one ClusterClass of the list. Its model takes the controllers alone (SPEC-0003, "What it takes and
// returns").
//
// Its Clusters are not evaluated with `clusterContextOf`: the page of the classes reads no MachinePool, no Machine and
// no control plane, and that function takes a kind with no key for one that the cluster does not serve, which it gives
// empty, so that a Cluster would read as one with no MachinePool, with no word of it. Each takes the controllers and
// this class, for the gates of its availability, and nothing else: the model then leaves its MachinePools out of its
// health and notes that they were not given, which the tooltip says (decided while implementing, under the delegation
// for M2).
export function clusterClassRowOf(
  index: ContextIndex,
  clusterClass: ClusterClassObject,
  now: number,
  memo: StatusMemo,
  // How the Clusters were read, the same for every class of a page, which may compute it once.
  clustersRead: CountRead = countReadOf(index.objects.reads, index.objects.clusters?.key),
): ClusterClassRow {
  const { controllers } = index;
  const context: StatusContext = {
    now,
    ...(controllers.state === "given" || controllers.state === "held" ? { controllers: controllers.record } : {}),
  };
  const versions = `${controllers.version}|controllers=${controllers.state}`;
  const key = contextKeyOf(clusterClass, context, versions);
  const ofCluster: StatusContext = { ...context, clusterClass };
  const clusters = [...(index.clustersByClass.get(scoped(namespaceOf(clusterClass), nameOf(clusterClass) ?? "")) ?? [])]
    .sort(
      (one, other) =>
        (nameOf(one) ?? "").localeCompare(nameOf(other) ?? "") ||
        (namespaceOf(one) ?? "").localeCompare(namespaceOf(other) ?? ""),
    )
    .map((cluster) => ({
      cluster,
      status: memo.status(
        cluster,
        ofCluster,
        `${contextKeyOf(cluster, ofCluster, versions)}|class=${versionOf(clusterClass)}`,
      ),
    }));

  return {
    clusterClass,
    status: memo.status(clusterClass, context, key),
    conditions: memo.conditions(clusterClass, context, key),
    pending: controllers.state === "pending",
    clusters,
    clustersRead,
    controllersReadOnce: controllers.readOnceAt,
  };
}

// An ExtensionConfig of the list with what the model computes for it (SPEC-0015, P10).
export interface ExtensionConfigRow {
  readonly extension: ExtensionConfigObject;
  readonly status: ObjectStatus;
  readonly conditions: ConditionsResult;
  // The read of the providers still loads: the marks of state show the spinner, never a mark computed without it.
  readonly pending: boolean;
  // The time of a read of the providers that the host does not follow (SPEC-0006, P20); undefined while followed.
  readonly controllersReadOnce: number | undefined;
}

// The row of one ExtensionConfig of the list. Its model takes the controllers alone (SPEC-0003, "What it takes and
// returns").
export function extensionConfigRowOf(
  index: ContextIndex,
  extension: ExtensionConfigObject,
  now: number,
  memo: StatusMemo,
): ExtensionConfigRow {
  const { controllers } = index;
  const context: StatusContext = {
    now,
    ...(controllers.state === "given" || controllers.state === "held" ? { controllers: controllers.record } : {}),
  };
  const key = contextKeyOf(extension, context, `${controllers.version}|controllers=${controllers.state}`);

  return {
    extension,
    status: memo.status(extension, context, key),
    conditions: memo.conditions(extension, context, key),
    pending: controllers.state === "pending",
    controllersReadOnce: controllers.readOnceAt,
  };
}

// A MachineSet that a MachineDeployment controls, as its row of the list of the MachineSets, with the Machines that it
// controls, for the Rollout section of the details of the MachineDeployment (SPEC-0009, P9): one row for a MachineSet on
// its page, in that section, and as the current one of a row of the list of the MachineDeployments, so that it reads
// alike in the three.
export interface DeploymentSetRow extends MachineSetRow {
  // The Machines that it controls, or how they are not given.
  readonly machines: readonly MachineObject[] | InputState;
}

// Every MachineSet that a MachineDeployment controls, the highest revision first, or how they are not given.
export function deploymentSetsOf(
  index: ContextIndex,
  deployment: MachineDeploymentObject,
  now: number,
  memo: StatusMemo,
): readonly DeploymentSetRow[] | InputState {
  const namespace = namespaceOf(deployment) ?? "";
  const { machineSets } = controlledSetsOf(index, deployment, namespace);

  return typeof machineSets === "string"
    ? machineSets
    : byRevision(machineSets).map((set) => ({
        ...machineSetRowOf(index, set, now, memo),
        machines: controlledMachinesOf(index, set, "cluster.x-k8s.io", namespace),
      }));
}

// An object of a provider that a MachinePool names, its infrastructure pool or its bootstrap config, with what the
// model computes for it, for the mark and the issues of its reference in the details of the pool (SPEC-0010, P15;
// SPEC-0003, "Objects of a provider"). Its context is the one that the tree of the Cluster gives the same object, so
// that it reads alike in both: its role, the contract and the provider of its definition, the Cluster of the pool, the
// MachineHealthChecks of the namespace and the controllers, each given when read; and, for a bootstrap config, whose
// model takes the Machine that owns it, none, since a pool owns this one: given as none once the Machines are read, as
// the tree gives them. It is pending while an input that it takes is not loaded yet.
export function poolObjectPartOf(
  index: ContextIndex,
  row: MachinePoolRow,
  object: KubeObjectData,
  resolution: Extract<ResolvedReference, { readonly state: "resolved" }>,
  role: "infrastructure-machine-pool" | "bootstrap-config",
  now: number,
  memo: StatusMemo,
): Part {
  const { controllers } = index;
  const { inputs } = row;
  const namespace = namespaceOf(row.pool) ?? "";
  const checksGiven = inputs.healthChecks === "given";
  const context: StatusContext = {
    now,
    ...(checksGiven ? { healthChecks: index.checksByNamespace.get(namespace) ?? [] } : {}),
    ...(controllers.state === "given" || controllers.state === "held" ? { controllers: controllers.record } : {}),
    ...(typeof row.cluster === "object" ? { cluster: row.cluster.object } : {}),
    ...(role === "bootstrap-config" && inputs.machines === "given" ? { machines: [] } : {}),
    role,
    contract: resolution.contract,
    ...(resolution.provider === undefined ? {} : { provider: resolution.provider }),
  };
  const taken = [
    inputs.controllers,
    inputs.healthChecks,
    inputs.cluster,
    ...(role === "bootstrap-config" ? [inputs.machines] : []),
  ];

  return {
    object,
    status: memo.status(object, context, contextKeyOf(object, context, controllers.version)),
    pending: taken.includes("pending"),
  };
}

// A row of the list of the control planes (SPEC-0011, P1): the object, its group and its kind, and the `group/kind` of
// both, the key of its kind among the control planes of the context, which is no identity of the row.
export interface ListedControlPlane {
  readonly id: string;
  readonly group: string;
  readonly kind: string;
  readonly object: KubeObjectData;
}

// The rows of the list of the control planes (SPEC-0011, P1), each object once: every KubeadmControlPlane, which its
// kind tells whether a Cluster names it or not, and, of the kinds of the other providers, the objects that a Cluster of
// their namespace names in `spec.controlPlaneRef`, since the reference alone gives such an object its role (SPEC-0003,
// P15). The objects, and the Clusters that name them, are those of the namespaces that the page has loaded, those of a
// kind whose load failed in part among them, so that the list shows what could be read (SPEC-0004, P25), as the page
// takes the kinds of the other providers from the same Clusters. A kind with no store, which the cluster does not serve
// or whose definition the view could not read, has no row here.
export function listedControlPlanesOf(index: ContextIndex): readonly ListedControlPlane[] {
  const { reads, controlPlanes } = index.objects;

  return [...controlPlanes].flatMap(([id, { key, items, resolution }]) => {
    if (key === undefined || resolution.state !== "resolved") return [];

    const slash = id.lastIndexOf("/");
    const group = id.slice(0, slash);
    const kind = id.slice(slash + 1);
    const named = index.clustersByControlPlane.get(id);
    const isRow = (object: KubeObjectData) =>
      isKubeadmControlPlane(group, kind) || named?.has(scoped(namespaceOf(object), nameOf(object) ?? "")) === true;

    return loadedItems(reads, { key, items })
      .filter(isRow)
      .map((object) => ({ id, group, kind, object }));
  });
}

// The Cluster of a control plane (SPEC-0011, P2): the Cluster of its namespace that names it in `spec.controlPlaneRef`,
// the first by name of those that do, with the names of the others; or why the view has none, with the value of the
// label of the name of its Cluster, which the views then show as text: no Cluster of its namespace, which was read,
// names it, or the Clusters of its namespace are still loading, held back (SPEC-0004, P25), not read, or not served.
export type ControlPlaneClusterInput =
  | { readonly state: "named"; readonly object: ClusterObject; readonly others: readonly string[] }
  | { readonly state: "unnamed" | "not-served" | Exclude<InputState, "given">; readonly label: string | undefined };

// A control plane of the list with what the model computes for it (SPEC-0011, "The list", "What the view reads";
// SPEC-0003, "What it takes and returns"), and the contract by whose fields the view reads it (P8).
export interface ControlPlaneRow extends ListedControlPlane {
  readonly contract: ContractVersion;
  // The definition of its kind gives its version a scale on `spec.replicas` (SPEC-0018, F16).
  readonly scalesReplicas?: true;
  readonly status: ObjectStatus;
  readonly conditions: ConditionsResult;
  // An input of the model is not loaded yet: the marks of state show the spinner, never a mark computed without it.
  readonly pending: boolean;
  readonly cluster: ControlPlaneClusterInput;
  readonly inputs: Readonly<Partial<Record<"cluster" | "machines" | "healthChecks" | "controllers", InputState>>>;
  // The time of a read of the providers that is not followed (SPEC-0006, P20); undefined while followed.
  readonly controllersReadOnce: number | undefined;
}

// The name in the label of the name of the Cluster of an object, which a view shows as text where no Cluster that it read
// names the object (SPEC-0011, P2); none for a label that is not there, or that is empty.
export function clusterLabelOf(object: KubeObjectData): string | undefined {
  return labelOf(object, CLUSTER_NAME_LABEL) || undefined;
}

function clusterOfControlPlane(
  index: ContextIndex,
  { id, object }: ListedControlPlane,
  namespace: string,
): ControlPlaneClusterInput {
  const label = clusterLabelOf(object);
  const state = inputStateOf(index.objects.reads, index.objects.clusters?.key, namespace);

  if (state !== "given") return { state, label };

  const [first, ...others] = index.clustersByControlPlane.get(id)?.get(scoped(namespace, nameOf(object) ?? "")) ?? [];

  if (first === undefined) return { state: "unnamed", label };
  return { state: "named", object: first, others: others.map((cluster) => nameOf(cluster) ?? "") };
}

// The row of one control plane of the list: the context that the row of its Cluster gives it as a part
// (`controlPlaneOf`), its role, the contract and the provider of the definition of its kind, its Cluster, the Machines
// that it controls, by the same lookup, the MachineHealthChecks of its namespace and the controllers, so that a control
// plane reads on its page as it reads in the row, in the details and in the tree of its Cluster. The Cluster of one that
// no Cluster names is not given, as that of one whose Clusters were not read, and the model notes it.
export function controlPlaneRowOf(
  index: ContextIndex,
  listed: ListedControlPlane,
  now: number,
  memo: StatusMemo,
): ControlPlaneRow {
  const { group, object } = listed;
  const namespace = namespaceOf(object) ?? "";
  const resolution = index.objects.controlPlanes.get(listed.id)?.resolution;
  const resolved = resolution?.state === "resolved" ? resolution : undefined;
  // A row is of a kind that resolved, so its contract is that of its definition.
  const contract = resolved?.contract ?? "v1beta2";
  const cluster = clusterOfControlPlane(index, listed, namespace);
  const machines = controlledMachinesOf(index, object, group, namespace);
  const result = rowResultOf(
    index,
    object,
    now,
    memo,
    { machines },
    {
      cluster:
        cluster.state === "named"
          ? { object: cluster.object }
          : cluster.state === "unnamed"
            ? "not-found"
            : cluster.state,
      of: {
        role: "control-plane",
        contract,
        ...(resolved?.provider === undefined ? {} : { provider: resolved.provider }),
      },
    },
  );

  return { ...listed, contract, ...scaleOf(resolved), ...result, cluster };
}

// A MachineHealthCheck of the list with what the model computes for it (SPEC-0013, P2, P13; SPEC-0003, "What it takes and
// returns": a check takes its Cluster and the Machines that its targets name).
export interface HealthCheckRow {
  readonly check: MachineHealthCheckObject;
  readonly status: ObjectStatus;
  readonly conditions: ConditionsResult;
  // What the check says beside its health (SPEC-0013, P5).
  readonly outputs: HealthCheckStatus;
  // An input of the model is not loaded yet: the marks of state show the spinner, never a mark computed without it.
  readonly pending: boolean;
  readonly cluster: MachineClusterInput;
  readonly inputs: Readonly<Partial<Record<"cluster" | "machines" | "healthChecks" | "controllers", InputState>>>;
  // The time of a read of the providers that is not followed (SPEC-0006, P20); undefined while followed.
  readonly controllersReadOnce: number | undefined;
}

// The Machines that the targets of a MachineHealthCheck name among those of its Cluster, each once, in the order of its
// targets, or how they are not given; none for a cluster that serves no Machines. The overview (`clusterObjectsOf`) and
// the row of the list find them here, so that one check has the same Machines in both (SPEC-0013, P13).
function targetMachinesOf(
  index: ContextIndex,
  check: MachineHealthCheckObject,
  namespace: string,
): readonly MachineObject[] | InputState {
  const { reads, machines } = index.objects;
  const state = inputStateOf(reads, machines.key, namespace);

  if (state === "not-served") return [];
  if (state !== "given") return state;

  const labelled =
    index.machinesByCluster.get(scoped(namespace, textOf(fieldsOf(check.spec)?.clusterName) ?? "")) ?? [];
  const byName = new Map(labelled.map((machine) => [nameOf(machine) ?? "", machine]));

  return targetNamesOf(check).flatMap((target) => byName.get(target) ?? []);
}

// The row of one MachineHealthCheck of the list: beside what every row takes, the Machines of its Cluster that its
// targets name, in the order of its targets, not given while they are not read. It is the context that the overview
// (`clusterObjectsOf`) and the tree give the check, so that it reads on its page as it reads there.
export function healthCheckRowOf(
  index: ContextIndex,
  check: MachineHealthCheckObject,
  now: number,
  memo: StatusMemo,
): HealthCheckRow {
  const machines = targetMachinesOf(index, check, namespaceOf(check) ?? "");
  const { context, key, ...row } = rowContextOf(index, check, now, { machines });
  const status = memo.status(check, context, key);
  const conditions = memo.conditions(check, context, key);
  const outputs = memo.healthCheck(check, context, key);

  // The model gives them to every MachineHealthCheck, and the store of the page holds no other kind.
  if (outputs === undefined) throw new Error("The status model does not know this object as a MachineHealthCheck.");
  return { check, status, conditions, outputs, ...row };
}

// A worker Machine, with its conditions, whose `Available` the Cluster counts (P17).
export interface MachinePart extends Part {
  readonly conditions: ConditionsResult;
}

// The Cluster of a claim (SPEC-0015, P5), as the lists give the Cluster of any object, or none, for a claim that names
// none.
export type ClaimClusterInput = MachineClusterInput | "none";

// The Machine of a claim (SPEC-0015, P5): the one that names its controller owner; no controller owner at all; or the
// owner alone, with no Machine that names it, or with how the Machines of its namespace were not read.
export type ClaimMachine =
  | { readonly state: "none" }
  | { readonly state: "found"; readonly owner: Owner; readonly object: MachineObject }
  | { readonly state: "not-found" | "not-served" | Exclude<InputState, "given">; readonly owner: Owner };

// The pool of a claim (SPEC-0015, P4), by the group, the kind and the name of its reference as written: read, with its
// conditions as the status model reads them; known by its definition alone, for a kind with no namespace, which the page
// does not read ("Notes and deviations"); still being read; or not read, with why.
export interface ClaimPool {
  readonly group: string;
  readonly kind: string;
  readonly name: string;
  readonly read:
    | {
        readonly state: "found";
        readonly object: KubeObjectData;
        // The health of the pool by the rule of its role (SPEC-0003, P15), for the details of a claim (P7).
        readonly status: ObjectStatus;
        readonly conditions: ConditionsResult;
      }
    | { readonly state: "by-definition"; readonly selfLink: string }
    | { readonly state: "pending" }
    | {
        readonly state: "unread";
        // `cluster-api-kind` for a kind of Cluster API, which is no pool and which the page never reads ("Safety").
        readonly reason: UnreadReason | "no-group" | "cluster-api-kind";
        readonly failures: readonly ReadFailure[];
      };
}

// The IPAddress of a claim (SPEC-0015, P8), or how the IPAddresses of its namespace were not read, with the name that
// the claim gives.
export type ClaimAddressInput =
  AddressOfClaim | { readonly state: "not-served" | Exclude<InputState, "given">; readonly name: string | undefined };

// An IPAddressClaim of the list with what the model computes for it (SPEC-0015, P1, "What the views read"; SPEC-0003,
// "What it takes and returns": a claim takes its Cluster, the controllers and the provider that the definition of its
// pool names), and with what the row joins to it.
export interface IPAddressClaimRow {
  readonly claim: IPAddressClaimObject;
  readonly status: ObjectStatus;
  readonly conditions: ConditionsResult;
  // An input of the model is not loaded yet, the definition of its pool, which names its provider, among them: the marks
  // of state show the spinner, never a mark computed without it.
  readonly pending: boolean;
  // The name of the Cluster by the field or the label of P5, and that Cluster.
  readonly clusterName: string | undefined;
  readonly cluster: ClaimClusterInput;
  readonly machine: ClaimMachine;
  readonly pool: ClaimPool;
  // The definition of its pool was read and names no provider, which is not a definition that was not read.
  readonly poolNamesNoProvider: boolean;
  readonly address: ClaimAddressInput;
  readonly inputs: Readonly<Partial<Record<"cluster" | "controllers" | "healthChecks", InputState>>>;
  // The time of a read of the providers that is not followed (SPEC-0006, P20); undefined while followed.
  readonly controllersReadOnce: number | undefined;
}

// The Machine of a claim (P5), from the Machines of its namespace.
function machineOfClaim(index: ContextIndex, claim: IPAddressClaimObject, namespace: string): ClaimMachine {
  const owner = controllerOwnerOf(claim);

  if (owner === undefined) return { state: "none" };

  const state = inputStateOf(index.objects.reads, index.objects.machines.key, namespace);

  if (state !== "given") return { state, owner };

  const machine = index.ipam === undefined ? undefined : machineOfOwner(owner, namespace, index.ipam.machines);

  return machine === undefined ? { state: "not-found", owner } : { state: "found", owner, object: machine };
}

// The IPAddress of a claim (P8), from the IPAddresses of its namespace, or how they were not read.
function addressInputOf(index: ContextIndex, claim: IPAddressClaimObject, namespace: string): ClaimAddressInput {
  const state = inputStateOf(index.objects.reads, index.objects.ipam?.addresses.key, namespace);

  if (state !== "given" || index.ipam === undefined) {
    return { state: state === "given" ? "not-read" : state, name: claimAddress(claim).name };
  }
  return addressOfClaim(claim, index.ipam.addressIndex);
}

// The pool that `spec.poolRef` of a claim or of an address names (P4, P7), with its status and its conditions as the
// model reads them for the role of a pool (SPEC-0003, P15), from the resolution of its kind and the read of that kind in
// the namespace of the object.
function poolOfObject(
  index: ContextIndex,
  claimOrAddress: KubeObjectData,
  namespace: string,
  now: number,
  memo: StatusMemo,
): ClaimPool {
  const written = fieldsOf(fieldsOf(claimOrAddress.spec)?.poolRef);
  const [group, kind, name] = [written?.apiGroup, written?.kind, written?.name].map((value) => textOf(value) ?? "");
  const pool = { group, kind, name };
  const unread = (reason: "no-group" | "cluster-api-kind") =>
    ({ ...pool, read: { state: "unread", reason, failures: [] } }) as const;

  if (poolReferenceOf(claimOrAddress) === undefined) return unread("no-group");
  if (isClusterApiKind(group, kind)) return unread("cluster-api-kind");

  const { reads } = index.objects;
  const id = `${group}/${kind}`;
  const objects = index.objects.ipam?.pools.get(id);
  const resolution = objects?.resolution;

  if (resolution?.state === "resolved" && !resolution.namespaced) {
    const selfLink = `/apis/${resolution.apiVersion}/${resolution.plural}/${name}`;

    return { ...pool, read: { state: "by-definition", selfLink } };
  }

  const object = index.ipam?.pools.get(id)?.get(scoped(namespace, name));

  if (object !== undefined && resolution?.state === "resolved") {
    const { controllers } = index;
    const context: StatusContext = {
      now,
      ...(controllers.state === "given" || controllers.state === "held" ? { controllers: controllers.record } : {}),
      role: "ipam-pool",
      ...(resolution.contract === undefined ? {} : { contract: resolution.contract }),
      ...(resolution.provider === undefined ? {} : { provider: resolution.provider }),
    };
    const key = contextKeyOf(object, context, controllers.version);

    return {
      ...pool,
      read: {
        state: "found",
        object,
        status: memo.status(object, context, key),
        conditions: memo.conditions(object, context, key),
      },
    };
  }

  const key = objects?.key;
  const holds = key === undefined ? { load: undefined, refresh: undefined } : holdsOf(reads, key, namespace);
  const read = targetReadOf(
    resolution,
    key === undefined ? "not-served" : namespaceRead(reads, key, namespace),
    [...(holds.load?.failures ?? []), ...(holds.refresh?.failures ?? [])],
    false,
  );

  return { ...pool, read: read.state === "found" ? { state: "pending" } : read };
}

// How the definition of the kind of a pool resolves, and the provider that it names, which the model takes (P4).
function definitionOfPool(
  index: ContextIndex,
  pool: ClaimPool,
): { readonly resolution: ResolvedPool | undefined; readonly provider: string | undefined } {
  const resolution = index.objects.ipam?.pools.get(`${pool.group}/${pool.kind}`)?.resolution;

  return { resolution, provider: resolution?.state === "resolved" ? resolution.provider : undefined };
}

// The row of one IPAddressClaim of the list (SPEC-0015, P1, P2): the context of the model is the Cluster of P5, which a
// claim that names none does not have, the controllers and the provider that the definition of its pool names, and no
// Machine; with it, what the row joins to the claim, each as it was read. The row is pending while an input of the model
// loads, the definition of the pool among them, and for no other read.
export function ipAddressClaimRowOf(
  index: ContextIndex,
  claim: IPAddressClaimObject,
  now: number,
  memo: StatusMemo,
): IPAddressClaimRow {
  const namespace = namespaceOf(claim) ?? "";
  const named = claimClusterName(claim);
  const clusterName = typeof named === "string" ? named : undefined;
  const cluster = clusterName === undefined ? "none" : clusterOfNamed(index, claim, namespace, clusterName);
  const pool = poolOfObject(index, claim, namespace, now, memo);
  const { resolution, provider } = definitionOfPool(index, pool);
  const result = rowResultOf(index, claim, now, memo, undefined, {
    // The input of a claim that names no Cluster is not read, with nothing that failed.
    cluster: cluster === "none" ? "not-found" : cluster,
    of: provider === undefined ? {} : { provider },
  });
  // The kind of a pool that is still being read says no more of the provider: only its definition holds the row back.
  const definitionPending =
    pool.read.state === "pending" && (resolution === undefined || resolution.state === "pending");

  return {
    claim,
    ...result,
    pending: result.pending || definitionPending,
    clusterName,
    cluster,
    machine: machineOfClaim(index, claim, namespace),
    pool,
    poolNamesNoProvider: resolution?.state === "resolved" && provider === undefined,
    address: addressInputOf(index, claim, namespace),
  };
}

// How a kind that the page of the ClusterResourceSets joins was read in the namespace of a row.
export type AddOnRead = InputState | "not-served";

// A ClusterResourceSet as its page shows it (SPEC-0014, P2, P5): what the status model returns for it, and the Clusters
// that it is of.
export interface ClusterResourceSetRow {
  readonly set: ClusterResourceSetObject;
  readonly status: ObjectStatus;
  readonly conditions: ConditionsResult;
  // The controllers, the Clusters or the bindings are not loaded yet: the marks of state show the spinner, since a
  // resource missing counts by whether its Cluster is reached (SPEC-0014, P6).
  readonly pending: boolean;
  // As `clustersOfSet` gives them, from the kinds that were read.
  readonly clusters: readonly AddOnCluster[];
  readonly clustersRead: AddOnRead;
  readonly bindingsRead: AddOnRead;
  readonly inputs: Readonly<Partial<Record<"cluster" | "controllers" | "healthChecks", InputState>>>;
  // The time of a read of the providers that is not followed (SPEC-0006, P20); undefined while followed.
  readonly controllersReadOnce: number | undefined;
}

// The row of one ClusterResourceSet of the list (SPEC-0014, P2): the context of the model is its bindings, each with
// whether the set reaches its Cluster now, and the controllers; a set is of no single Cluster, so none is given.
export function clusterResourceSetRowOf(
  index: ContextIndex,
  set: ClusterResourceSetObject,
  now: number,
  memo: StatusMemo,
): ClusterResourceSetRow {
  const { reads, clusters: givenClusters, addOns } = index.objects;
  const namespace = namespaceOf(set) ?? "";
  const clustersRead = inputStateOf(reads, givenClusters?.key, namespace);
  const bindingsRead = inputStateOf(reads, addOns?.bindings.key, namespace);
  // The index holds the namespaces whose read is done alone: none of a kind that is not given.
  const clusters = index.addOns?.clusters.get(namespace) ?? [];
  const bindings = index.addOns?.bindings.get(namespace) ?? [];
  const result = rowResultOf(index, set, now, memo, undefined, {
    // A ClusterResourceSet is of no single Cluster: the input is not read, with nothing that failed.
    cluster: "not-found",
    of:
      bindingsRead === "given" ? { bindings: bindingInputsOf(set, bindings, clusters, clustersRead === "given") } : {},
  });

  return {
    set,
    status: result.status,
    conditions: result.conditions,
    pending: result.pending || clustersRead === "pending" || bindingsRead === "pending",
    clusters: clustersOfSet(set, clusters, bindings, clustersRead === "given"),
    clustersRead,
    bindingsRead,
    inputs: result.inputs,
    controllersReadOnce: result.controllersReadOnce,
  };
}

// The claim that an IPAddress names (SPEC-0015, fact 4, P7): the row of that claim, or how the view did not find it, with
// the name that the address gives.
export type ClaimOfAddress =
  | { readonly state: "found"; readonly name: string; readonly row: IPAddressClaimRow }
  | { readonly state: "not-found" | "not-served" | Exclude<InputState, "given">; readonly name: string };

// An IPAddress with what its details show of it (SPEC-0015, P7): what the model says of an object with no status, the
// claim that it names, through which its Cluster and its Machine come, and its own pool by P4.
export interface IPAddressRow {
  readonly address: KubeObjectData;
  readonly status: ObjectStatus;
  // An input of the model is not loaded yet.
  readonly pending: boolean;
  readonly claim: ClaimOfAddress;
  readonly pool: ClaimPool;
  readonly inputs: Readonly<Partial<Record<"cluster" | "controllers" | "healthChecks", InputState>>>;
  readonly controllersReadOnce: number | undefined;
}

// The claim that an address names, by its name in the namespace of the address (fact 4), with the row that its own details
// have: the same one, by the same memo.
function claimOfAddressOf(
  index: ContextIndex,
  address: KubeObjectData,
  namespace: string,
  now: number,
  memo: StatusMemo,
): ClaimOfAddress {
  const name = claimNameOf(address) ?? "N/A";
  const state = inputStateOf(index.objects.reads, index.objects.ipam?.claims.key, namespace);

  if (state !== "given") return { state, name };

  const claim = index.ipam?.claimsByName.get(scoped(namespace, name));

  return claim === undefined
    ? { state: "not-found", name }
    : { state: "found", name, row: ipAddressClaimRowOf(index, claim, now, memo) };
}

// The row of one IPAddress, for its details (P7). Its Cluster is that of its claim, and none while that claim is not
// given: the model of an address, a kind with no status, reads neither a Cluster nor a provider (SPEC-0003, P16), so the
// row waits for no claim.
export function ipAddressRowOf(
  index: ContextIndex,
  address: KubeObjectData,
  now: number,
  memo: StatusMemo,
): IPAddressRow {
  const namespace = namespaceOf(address) ?? "";
  const claim = claimOfAddressOf(index, address, namespace, now, memo);
  const cluster = claim.state === "found" ? claim.row.cluster : "none";
  const pool = poolOfObject(index, address, namespace, now, memo);
  const { provider } = definitionOfPool(index, pool);
  const { status, pending, inputs, controllersReadOnce } = rowResultOf(index, address, now, memo, undefined, {
    cluster: cluster === "none" ? "not-found" : cluster,
    of: provider === undefined ? {} : { provider },
  });

  return { address, status, pending, claim, pool, inputs, controllersReadOnce };
}

// What a row of the drain rules shows (SPEC-0013, P9): the rule with what the model computes for it, a kind with no
// status (SPEC-0003, P16), whose activity alone says something, Deleting.
export interface DrainRuleRow {
  readonly rule: KubeObjectData;
  readonly status: ObjectStatus;
}

// The row of one MachineDrainRule, for its list and for its details. It is of no Cluster, so none is given to the model.
export function drainRuleRowOf(index: ContextIndex, rule: KubeObjectData, now: number, memo: StatusMemo): DrainRuleRow {
  return { rule, status: rowResultOf(index, rule, now, memo, undefined, { cluster: "not-found", of: {} }).status };
}

// The details of a Cluster (P17): its row, and each of its parts with what the model computes for it, or how it is not
// given. A part that the Cluster does not name, or that it names and the view cannot read, is told apart by the
// details, from the references and the reads.
export interface ClusterParts {
  readonly row: ClusterRow;
  // The control plane that its reference names; undefined with no reference.
  readonly controlPlane: Part | InputState | undefined;
  // With no reference, the control plane Machines of its own (SPEC-0001, R3.7); undefined with one.
  readonly controlPlaneMachines: readonly MachinePart[] | InputState | undefined;
  readonly machineDeployments: readonly Part[] | InputState;
  readonly machinePools: readonly Part[] | InputState;
  // The MachineSets and the worker Machines that it owns, which it counts with its workers.
  readonly machineSets: readonly Part[] | InputState;
  readonly workerMachines: readonly MachinePart[] | InputState;
  // The infrastructure cluster that its reference names; undefined with no reference.
  readonly infrastructure: Part | InputState | undefined;
  // The ClusterClass that its topology names, as the overview reads it, or why it is not given; undefined with none
  // (SPEC-0012, P11).
  readonly clusterClass: Referenced | undefined;
}

// The label of the Machines of a MachinePool (SPEC-0001, R3.7; api/core/v1beta2/machine_types.go:48).
const POOL_NAME_LABEL = "cluster.x-k8s.io/pool-name";

// Whether an object has an owner reference to the Cluster, by group, kind and name, as the project matches it
// (util/util.go:363-404).
function ownedBy(object: KubeObjectData, cluster: ClusterObject): boolean {
  const name = nameOf(cluster);

  return ownersOf(object).some(
    (owner) => owner.group === "cluster.x-k8s.io" && owner.kind === "Cluster" && owner.name === name,
  );
}

function hasLabel(object: KubeObjectData, key: string): boolean {
  return Object.hasOwn(fieldsOf(fieldsOf(object.metadata)?.labels) ?? {}, key);
}

// The Machines labelled with the name of the Cluster that the view shows as parts: those of its control plane, or
// the worker Machines that it owns, which the project counts apart from those of a MachinePool.
function clusterMachinesOf(
  builder: ContextBuilder,
  base: StatusContext,
  which: "control-plane" | "workers",
): MachinePart[] | InputState {
  const { index, cluster, namespace } = builder;
  const state = inputStateOf(index.objects.reads, index.objects.machines.key, namespace);

  if (state === "not-served") return [];
  if (state !== "given") return state;

  const labelled = index.machinesByCluster.get(scoped(namespace, nameOf(cluster) ?? "")) ?? [];
  const machines =
    which === "control-plane"
      ? labelled.filter((machine) => hasLabel(machine, CONTROL_PLANE_LABEL))
      : labelled.filter(
          (machine) =>
            !hasLabel(machine, CONTROL_PLANE_LABEL) && !hasLabel(machine, POOL_NAME_LABEL) && ownedBy(machine, cluster),
        );

  return machines.map((machine) => {
    const context: StatusContext = { ...base, cluster };
    const key = builder.partKey(machine, context);

    return {
      object: machine,
      status: builder.memo.status(machine, context, key),
      conditions: builder.memo.conditions(machine, context, key),
      pending: false,
    };
  });
}

// The MachineSets that the Cluster owns, apart from those of its MachineDeployments.
function ownedSetsOf(builder: ContextBuilder, base: StatusContext): Part[] | InputState {
  const { index, cluster, namespace } = builder;
  const state = inputStateOf(index.objects.reads, index.objects.machineSets.key, namespace);

  if (state === "not-served") return [];
  if (state !== "given") return state;

  const sets = (index.machineSetsByCluster.get(scoped(namespace, nameOf(cluster) ?? "")) ?? []).filter((set) =>
    ownedBy(set, cluster),
  );

  return sets.map((set) => {
    const machines = builder.machinesOf(set, "cluster.x-k8s.io");

    return builder.part(set, builder.partContext(machines, base), machines);
  });
}

// The infrastructure cluster that the reference names, at the version of its contract, with its role (SPEC-0003,
// "Objects of a provider"). One that the view cannot resolve or that does not exist is not read.
function infrastructureOf(builder: ContextBuilder, base: StatusContext): Part | InputState | undefined {
  const { index, cluster, namespace } = builder;
  const reference = contractReferenceOf(fieldsOf(cluster.spec)?.infrastructureRef);

  if (reference === undefined) return undefined;

  const id = `${reference.apiGroup}/${reference.kind}`;
  const objects = index.objects.infrastructures?.get(id);
  const resolution = objects?.resolution;

  if (objects === undefined || resolution === undefined || resolution.state === "pending") return "pending";
  if (resolution.state === "unresolved") return "not-read";

  const state = inputStateOf(index.objects.reads, objects.key, namespace);

  if (state === "not-served") return "not-read";
  if (state !== "given") return state;

  const object = index.infrastructures.get(id)?.get(scoped(namespace, reference.name));

  if (object === undefined) return "not-read";
  return builder.part(object, {
    ...base,
    cluster,
    role: "infrastructure-cluster",
    contract: resolution.contract,
    ...(resolution.provider === undefined ? {} : { provider: resolution.provider }),
  });
}

// With `owned` false, the Machines and the MachineSets that the Cluster owns are not evaluated, and are given as
// pending: the overview reads every Machine and MachineSet by its label, in slices (SPEC-0006, P12). A caller that has
// the context of the Cluster passes it, so that it is computed once.
export function clusterPartsOf(
  index: ContextIndex,
  cluster: ClusterObject,
  now: number,
  memo: StatusMemo,
  options: { readonly owned?: boolean; readonly clusterContext?: ClusterContext } = {},
): ClusterParts {
  const clusterContext = options.clusterContext ?? clusterContextOf(index, cluster, now, memo);
  const owned = options.owned !== false;
  const { context, parts } = clusterContext;
  const builder = new ContextBuilder(index, cluster, now, memo);
  const base: StatusContext = {
    now,
    ...(context.healthChecks === undefined ? {} : { healthChecks: context.healthChecks }),
    ...(context.controllers === undefined ? {} : { controllers: context.controllers }),
  };
  const named = contractReferenceOf(fieldsOf(cluster.spec)?.controlPlaneRef) !== undefined;
  // Every part takes the MachineHealthChecks and the controllers that the Cluster takes: while they load, the marks of
  // every part show the spinner.
  const { inputs } = clusterContext;
  const shared = inputs.healthChecks === "pending" || inputs.controllers === "pending";
  const one = <T extends Part>(part: T): T => (shared && !part.pending ? { ...part, pending: true } : part);
  const each = <T extends Part>(found: readonly T[] | InputState) =>
    typeof found === "string" ? found : found.map(one);
  const single = <T extends Part>(found: T | InputState | undefined) =>
    found === undefined || typeof found === "string" ? found : one(found);

  return {
    row: rowOf(cluster, clusterContext, memo, index.controllers),
    controlPlane: single(parts.controlPlane),
    controlPlaneMachines: named
      ? undefined
      : owned
        ? each(clusterMachinesOf(builder, base, "control-plane"))
        : "pending",
    machineDeployments: each(parts.machineDeployments),
    machinePools: each(parts.machinePools),
    machineSets: owned ? each(ownedSetsOf(builder, base)) : "pending",
    workerMachines: owned ? each(clusterMachinesOf(builder, base, "workers")) : "pending",
    infrastructure: single(infrastructureOf(builder, base)),
    clusterClass: classPartOf(index, cluster, builder, base),
  };
}

// Why the object that a reference of a Cluster names is not given, in the closed set of SPEC-0004, P18: its definition
// refused or failed, or naming no version that the extension knows, its kind not served, or not at that version, its
// kind not read in the namespace, or no such object there, which was read.
export interface Unread {
  readonly unread: UnreadReason;
}

// The object that a reference of a Cluster names: the object, its input still loading, a class in a namespace that the
// view does not read, or why it is not given; never held back or given without its object, which `Unread` says.
export type Referenced = Part | "pending" | "not-read" | Unread;

// Every object of a Cluster that the overview reads, each with what the model computes for it, or how it is not
// given (SPEC-0006, P4 to P6): its control plane, its MachineDeployments, its MachinePools, its MachineSets and its
// Machines, every one labelled with its name, those of its control plane and of its MachinePools among them, its
// MachineHealthChecks, those of its namespace that name it in `spec.clusterName`, each with the Machines that its
// targets name, its infrastructure cluster and its ClusterClass. Each takes the context that the details and the tree
// give it, under the same key, so that one object evaluated with one context has one result. An object that a
// reference names and that the view cannot read, or does not find, says why (SPEC-0004, P18).
export interface ClusterObjects {
  readonly row: ClusterRow;
  readonly controlPlane: Referenced | undefined;
  readonly machineDeployments: readonly Part[] | InputState;
  readonly machinePools: readonly Part[] | InputState;
  readonly machineSets: readonly Part[] | InputState;
  readonly machines: readonly Part[] | InputState;
  readonly healthChecks: readonly Part[] | InputState;
  readonly infrastructure: Referenced | undefined;
  // Its class, by the class reference of its topology; undefined with none.
  readonly clusterClass: Referenced | undefined;
}

// The object of a reference of a Cluster, its control plane or its infrastructure cluster, or why it is not given.
function referencedPart(
  index: ContextIndex,
  cluster: ClusterObject,
  field: "controlPlaneRef" | "infrastructureRef",
  kinds: ReadonlyMap<string, ProviderKindObjects> | undefined,
  found: Part | InputState | undefined,
): Referenced | undefined {
  if (found === undefined || typeof found !== "string" || found === "pending") return found;

  const reference = contractReferenceOf(fieldsOf(cluster.spec)?.[field]);

  // A reference that names no kind of a group gives nothing, as a Cluster that names none.
  if (reference === undefined) return undefined;

  const objects = kinds?.get(`${reference.apiGroup}/${reference.kind}`);
  const namespace = namespaceOf(cluster) ?? "";
  const kindRead =
    objects?.key === undefined ? "not-served" : namespaceRead(index.objects.reads, objects.key, namespace);
  // With no object found, the target is still being read or not given, with why.
  const read = targetReadOf(objects?.resolution, kindRead, [], false);

  return read.state === "unread" ? { unread: read.reason } : "pending";
}

// With `machines` false, its Machines, its MachineSets and its MachineHealthChecks are not evaluated, and are given as
// pending: the overview evaluates them in slices, and the rest of the Cluster at once (SPEC-0006, P12).
export function clusterObjectsOf(
  index: ContextIndex,
  cluster: ClusterObject,
  now: number,
  memo: StatusMemo,
  options: { readonly machines?: boolean } = {},
): ClusterObjects {
  // The context of the Cluster, computed once; the overview reads no part that the Cluster owns, its Machines and
  // MachineSets being read by their label below, in the slices alone.
  const clusterContext = clusterContextOf(index, cluster, now, memo);
  const parts = clusterPartsOf(index, cluster, now, memo, { owned: false, clusterContext });
  const builder = new ContextBuilder(index, cluster, now, memo);
  const { namespace } = builder;
  const name = nameOf(cluster) ?? "";
  const { context } = clusterContext;
  const base: StatusContext = {
    now,
    ...(context.healthChecks === undefined ? {} : { healthChecks: context.healthChecks }),
    ...(context.controllers === undefined ? {} : { controllers: context.controllers }),
  };
  const references = {
    row: parts.row,
    controlPlane: referencedPart(index, cluster, "controlPlaneRef", index.objects.controlPlanes, parts.controlPlane),
    machineDeployments: parts.machineDeployments,
    machinePools: parts.machinePools,
    infrastructure: referencedPart(
      index,
      cluster,
      "infrastructureRef",
      index.objects.infrastructures,
      parts.infrastructure,
    ),
    clusterClass: parts.clusterClass,
  };

  if (options.machines === false) {
    return { ...references, machineSets: "pending", machines: "pending", healthChecks: "pending" };
  }

  const { reads } = index.objects;
  const machinesState = inputStateOf(reads, index.objects.machines.key, namespace);
  const labelled = index.machinesByCluster.get(scoped(namespace, name)) ?? [];
  const machines: readonly Part[] | InputState =
    machinesState === "not-served"
      ? []
      : machinesState !== "given"
        ? machinesState
        : labelled.map((machine) => builder.part(machine, { ...base, cluster }));
  const setsState = inputStateOf(reads, index.objects.machineSets.key, namespace);
  const machineSets: readonly Part[] | InputState =
    setsState === "not-served"
      ? []
      : setsState !== "given"
        ? setsState
        : (index.machineSetsByCluster.get(scoped(namespace, name)) ?? []).map((set) => {
            const owned = builder.machinesOf(set, "cluster.x-k8s.io");

            return builder.part(set, builder.partContext(owned, base), owned);
          });
  const checksState = inputStateOf(reads, index.objects.healthChecks.key, namespace);
  const healthChecks: readonly Part[] | InputState =
    checksState === "not-served"
      ? []
      : checksState !== "given"
        ? checksState
        : (index.checksByNamespace.get(namespace) ?? [])
            .filter((check) => textOf(fieldsOf(check.spec)?.clusterName) === name)
            .map((check) => {
              // As the tree gives them, so that one object evaluated with one context has one key.
              const named = targetMachinesOf(index, check, namespace);

              return builder.part(check, builder.partContext(named, base), named);
            });

  return { ...references, machineSets, machines, healthChecks };
}

// The ClusterClass that the class reference of a Cluster names, or why it is not given: its kind not served, its
// namespace not read, its kind held back there, or no such class there, which was read (SPEC-0004, P18).
function classPartOf(
  index: ContextIndex,
  cluster: ClusterObject,
  builder: ContextBuilder,
  base: StatusContext,
): Referenced | undefined {
  const reference = classReferenceOf(cluster);

  if (reference === undefined) return undefined;

  const { key } = index.objects.clusterClasses;

  if (key === undefined) return { unread: "not-served" };

  const read = namespaceRead(index.objects.reads, key, reference.namespace ?? "").state;

  if (read === "outside") return "not-read";
  if (read === "held") return { unread: "kind-not-read" };
  if (read !== "read") return "pending";

  const found = index.classes.get(scoped(reference.namespace, reference.name));

  return found === undefined ? { unread: "not-found" } : builder.part(found, base);
}

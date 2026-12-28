/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The state of the reads of a page (SPEC-0004, P19, P25, P26, P34), as pure functions of what the adapters of its
// stores tell it: the start of each load, with its namespaces and whether a refresh of the view started it (SPEC-0005,
// P23), each failure of a load and of the reload after a 410, the end of each load, with whether it read its
// namespaces over the whole cluster and whether the host follows it, a load that the host aborts, and the end of the
// failures of a reload, once the store has read again what it could not. From these, the page knows which namespaces of
// each kind are loaded, which kinds it holds back and where, and what it says: Restricted, Partial, Failed, a refresh
// that failed, a list that the host reads once and does not follow, and the kinds that the page itself reads once and
// does not follow, since their watches would pass what a page may hold open (P19).
//
// A failure is told from the code of its answer, never from a text: the client of the host throws the `Status` of
// Kubernetes itself for a refused read, whose `code` is 403, and the store hands it on as the cause of its failure.
// Any other failure is a failure, its text shown as its reason and never read. The store names no namespace in a
// failure: the message of each answer, shown as the cluster wrote it, says where, and the page counts the failures of
// a load against its namespaces.

import type { ProviderSource, ProvidersObjects } from "./providers";

// How many watches one page may hold open (P19). The browser holds 256 streams open on the one session over which the
// frame talks to its cluster, and what is sent past them, a watch, a list or a GET, waits with no answer and no error
// until another ends, which a watch does not. Of the 256, the frame holds about 11 itself, a view of one Cluster over
// the page up to about 12, the events of the object that the details show one (SPEC-0017, P2), and the read of the
// providers its share, the 25 below; the few left serve the lists and the GETs. Measured in Freelens at v2.2.0 on
// 2026-12-25: with 200 watches of a page none waits, with 260 the last 15 get no answer. The page of the tree of a
// Cluster has no budget and needs none: each of its stores, that of its Warning events among them (SPEC-0017, P8),
// reads one namespace, with one watch.
export const WATCH_BUDGET = 200;

// The share of the read of the providers, which every view holds beside the reads of its page (SPEC-0006, P3, P20).
export const PROVIDERS_WATCH_BUDGET = 25;

// Whether some stores, each with one watch for each namespace of its load, stay within a budget of watches (P19).
export function withinBudget(stores: number, namespaces: number, budget = WATCH_BUDGET): boolean {
  return stores * namespaces <= budget;
}

// Which loads are followed within a budget of watches, each with the watches that it takes, in the order in which they
// are given, that of the layout for a page, whose first store is that of its rows, or of the Clusters that name some of
// them on the page of the control planes (P19; SPEC-0011, P1): every load of one watch, over the whole cluster or of a
// kind of the cluster scope; then each load namespace by namespace while the sum stays within the budget, as far as the
// first that does not fit, so that a kind is followed in every namespace of its load or in none.
export function followedLoads(
  loads: readonly { readonly id: number; readonly watches: number }[],
  budget = WATCH_BUDGET,
): ReadonlySet<number> {
  const followed = new Set(loads.filter((load) => load.watches <= 1).map((load) => load.id));
  let sum = followed.size;

  for (const { id, watches } of loads) {
    if (watches <= 1) continue;
    sum += watches;
    if (sum > budget) break;
    followed.add(id);
  }
  return followed;
}

// A failure, as the page shows it.
export interface ReadFailure {
  // The answer was a refusal: the `Status` of Kubernetes with the code 403.
  readonly refused: boolean;
  // The message of the answer as the cluster wrote it, or the text of the failure; shown, never read.
  readonly message: string;
}

// A kind that the page reads, as its notices name it.
export interface KindDescriptor {
  // The kind, as the project names it, and its plural for a sentence, such as `Machines`.
  readonly kind: string;
  readonly noun: string;
  // The resource and the group of the permission that a read of it takes.
  readonly resource: string;
  readonly group: string;
  // What the status model takes from the kind (SPEC-0003, "What it takes and returns"); `rows` for the Clusters.
  readonly feeds: KindFeeds;
  // Set for a kind that has no namespace: it is read over the whole cluster, whatever the filter selects (SPEC-0015,
  // "What the views read").
  readonly scope?: "cluster";
}

// The namespace under which the state holds the read of a kind that has none, as the host gives it for such an object
// (SPEC-0015, "What the views read").
export const WHOLE_CLUSTER = "";

export type KindFeeds =
  | "rows"
  | "machines"
  | "machine-sets"
  | "parts"
  | "machine-pools"
  | "health-checks"
  | "cluster-class"
  // The kinds of the Cluster API Operator, which the read of the providers reads for `controllers` (SPEC-0006, P3, P20).
  | "controllers"
  // The Deployments that carry the label of a provider, which the read of the providers reads for `controllers`
  // (SPEC-0006, P3, P10).
  | "deployments"
  // The `Provider` objects of `clusterctl`, which the read of the providers reads for the overview and for the page of
  // the providers alone, for the versions, the types and the namespaces of the providers, and never for `controllers`
  // (SPEC-0006, P3, P10, P20; SPEC-0016, P13).
  | "inventory"
  // The infrastructure clusters, which the details of a Cluster show, and the model of the Cluster does not take.
  | "infrastructure"
  // A kind that gives the tree of a Cluster its nodes and no input of the model of another node: the bootstrap configs,
  // the infrastructure machines and machine pools, the templates, the ClusterResourceSets, the IPAddressClaims and the
  // IPAddresses (SPEC-0005, P6).
  | "nodes"
  // The ClusterResourceSetBindings, which the model of a ClusterResourceSet takes (SPEC-0003, "What it takes and
  // returns"; SPEC-0005, P6).
  | "bindings"
  // The TenantControlPlanes of Kamaji, which the details of a control plane read for their row Tenant, and no model
  // takes: no node of the tree, and no input of a health or of an activity (SPEC-0028, P13, P16).
  | "tenant"
  // The Clusters as the context of the Machines of their page (SPEC-0008, "The reads"): the `cluster` of the model of
  // a Machine, and the link of the Cluster column.
  | "clusters"
  // The bootstrap objects and the infrastructure machines that the Machines of their page name (SPEC-0008, P8), which
  // the links of the details open and no model takes.
  | "machine-objects"
  // The MachineSets, the MachineDeployments and the MachinePools as the owners of the Machines of their page, and of
  // the Machine of a view of one (SPEC-0008, "What the view reads", P7): the section Place of the details of a Machine
  // names its owner and links it, and the model of a Machine takes none of them (SPEC-0003, "What it takes and
  // returns").
  | "machine-owners"
  // The MachineDeployments among the kinds of the page of the Machines and of a view of one Machine (SPEC-0008, "What
  // the view reads"): no Machine is owned by one, whose owner is a MachineSet, a MachinePool, a Cluster or a control
  // plane, so no section of the details of a Machine reads one and no model of a Machine takes one. The notice of them
  // held back says nothing more than that.
  | "machine-no-section"
  // The control planes that the Clusters of those Machines name, a KubeadmControlPlane or the control plane of another
  // provider (SPEC-0008, "What the view reads", P5, P6): the owner of a control plane Machine in the section Place, the
  // threshold of the tone of the time left of its certificates, and whether the control plane is deleting or
  // externally managed, which the section Deletion reads. No model of a Machine takes them.
  | "machine-control-planes"
  // The Clusters as the context of the MachinePools of their page, and of the pool of a view of one (SPEC-0010, "What
  // the view reads", "The reads"): the `cluster` of the model of a pool, its pause, the link of the Cluster column, and
  // the item of the topology that sets the replicas of the pool (SPEC-0010, P7).
  | "pool-clusters"
  // The Machines as the context of the MachinePools of their page, and of the pool of a view of one: those that a pool
  // controls, which the model of the pool takes for its health and its activities (SPEC-0003, P10).
  | "pool-machines"
  // The infrastructure pools of a provider that the MachinePools of their page name, or the pool of a view of one
  // (SPEC-0010, "The reads"): no model of a pool takes them. The section Infrastructure of its details links one, with
  // its mark and its issues (SPEC-0010, P15), and the view reads of it the one field that says what the counters of its
  // pool count (SPEC-0010, P4, P6).
  | "pool-objects"
  // The bootstrap configs of a provider that those MachinePools name, never a KubeadmConfig (SPEC-0010, P11, "The
  // reads"): the section Bootstrap of the details of a pool links one, with its mark and its issues (SPEC-0010, P15);
  // no model of a pool and no cell of the list takes one.
  | "pool-configs"
  // The Clusters as the context of the MachineDeployments of their page (SPEC-0009, "What the view reads"): the
  // `cluster` of the model of a MachineDeployment, its pause, the link of the Cluster column, and the entry of the
  // topology that sets its replicas (SPEC-0009, P8).
  | "deployment-clusters"
  // The MachineSets as the context of the MachineDeployments of their page: the way from a MachineDeployment to the
  // Machines that its model takes, those of the MachineSets that it controls, with the revision of each, which tells
  // the current one (SPEC-0009, P2, P9).
  | "deployment-sets"
  // The templates of a provider that the MachineDeployments or the MachineSets of their page name (SPEC-0009, "The
  // reads", P12): no model takes them, and no cell of either list shows one.
  | "deployment-templates"
  // The Clusters as the context of the MachineSets of their page (SPEC-0009, "What the view reads"): the `cluster` of
  // the model of a MachineSet, its pause, and the link of the Cluster column. No topology sets its replicas, which its
  // MachineDeployment sets (SPEC-0009, P8).
  | "set-clusters"
  // The MachineDeployments as the owners of the MachineSets of their page (SPEC-0009, P4): the link of the column
  // MachineDeployment, and the word Current or Old after the revision. No model of a MachineSet takes one.
  | "set-owners"
  // The Clusters among the kinds of the page of the control planes (SPEC-0011, "What the view reads", P1, P2): they
  // name the control planes of the other providers, which are rows for that alone, and are the `cluster` of the model
  // of every row and the target of the link of the Cluster column.
  | "control-plane-clusters"
  // The templates of the infrastructure machines that the control planes of that page name, of every provider (SPEC-0011,
  // "The reads"): no model takes them, and no cell of the list shows one; the section Template of the details of a
  // KubeadmControlPlane links one, and the section Machines of those of another provider (P14).
  | "control-plane-templates"
  // The KubeadmControlPlanes of that page, each of which is a row, whether a Cluster names it or not (SPEC-0011, P1).
  | "kubeadm-control-planes"
  // The control planes of the other providers, which are the rows of that page that a Cluster names (SPEC-0011, P1).
  | "provider-control-planes"
  // The Clusters that use the ClusterClasses of their page, counted by class (SPEC-0012, P4): no model of a class takes
  // one.
  | "class-clusters"
  // The templates of the providers that the ClusterClasses name (SPEC-0012, P13): the links of the details open them,
  // and no model takes one.
  | "class-templates"
  // The Clusters among the kinds of the page of the IP addresses (SPEC-0015, "What the views read"): the `cluster` of
  // the model of a claim, its pause and the floor of its wait, and the target of the link of the Cluster column (P5).
  | "claim-clusters"
  // The Machines of that page, whose infrastructure machine is the owner of a claim (SPEC-0015, P5): no model of a claim
  // takes them.
  | "claim-machines"
  // The IPAddresses of that page, joined in the rows of their claims and held by the notice of those with no claim
  // (SPEC-0015, P8, P9).
  | "claim-addresses"
  // The pools that the claims of that page name (SPEC-0015, P4): the link of the Pool column, and the `Ready` that says
  // why a claim waits (P2).
  | "claim-pools"
  // The Clusters among the kinds of the page of the health checks (SPEC-0013, P13): the `cluster` of the model of a
  // check, its pause, and the target of the link of the Cluster column.
  | "check-clusters"
  // The Machines of that page: those that the targets of a check name, which its model takes for its health and for its
  // unhealthy targets (SPEC-0003, P11; SPEC-0013, P2).
  | "check-machines"
  // The MachineDrainRules of the namespaces of the Machines of their page, and of the Machine of a view of one
  // (SPEC-0013, P12, P13): the row Drain rules of the section Place and the filter by a rule. No model takes them.
  | "drain-rules"
  // The Clusters and the Machines of the page of the drain rules (SPEC-0013, P13): the Machines that each rule applies
  // to, by their labels and by those of their Clusters. No model of a rule takes them.
  | "rule-clusters"
  | "rule-machines"
  // The Clusters of the namespaces of the ClusterResourceSets of their page (SPEC-0014, "What the views read", P5):
  // which of them a set reaches, for its Clusters column, its health and its chip.
  | "add-on-clusters"
  // The ClusterResourceSetBindings as the context of the ClusterResourceSets of their page (SPEC-0014, P5, P6): what
  // each set applied, for its Clusters column, its health and its chip.
  | "add-on-bindings"
  // The ClusterResourceSets and their bindings as the details of a Cluster read them, on its page, in its panel and out
  // of the filter (SPEC-0014, P3): the door of the section Add-ons alone, no cell of the list and no model of a Cluster.
  | "cluster-add-ons"
  // The Clusters and the Machines of the page of the providers (SPEC-0016, P13): the Clusters that each provider serves,
  // the Machines for those of the bootstrap providers alone.
  | "provider-clusters"
  | "provider-machines"
  // The ClusterClasses of the page of the runtime extensions (SPEC-0015, "What the views read"), for "Used by" alone.
  | "extension-classes"
  // The Warning events of the namespace of the Cluster of a tree (SPEC-0017, P8, P12), which its column Events alone
  // shows: no node of the tree, and no input of a health, of an activity or of a count.
  | "events";

interface RunningLoad {
  readonly id: number;
  readonly namespaces: readonly string[];
  readonly failures: readonly ReadFailure[];
  // A load that a refresh of the view started (SPEC-0005, P23).
  readonly refresh: boolean;
}

// The last load of a kind that ended in this mount of the page.
export interface EndedLoad {
  readonly namespaces: readonly string[];
  // `isLoadingAll` of the context of the frame for its namespaces, read as it started (P34).
  readonly overWholeCluster: boolean;
  readonly failures: readonly ReadFailure[];
  readonly endedAt: number;
  // `isGlobalWatchEnabled()` of the context of the frame, read as it ended with no failure (P34).
  readonly followed: boolean;
  // The load read the whole cluster in the place of its namespaces, which the filter selects, since their watches would
  // pass the budget of the page (P19).
  readonly widened?: boolean;
  // The load read its namespaces one by one, and is not followed, since its watches do not fit in the budget (P19).
  readonly pastBudget?: boolean;
}

// A kind that the page gives to no object of some namespaces, after a load or a refresh that failed (P25).
export interface Hold {
  readonly namespaces: readonly string[];
  readonly failures: readonly ReadFailure[];
  readonly at: number;
}

export interface KindReads {
  readonly running: readonly RunningLoad[];
  // The namespaces that a load of the kind that included them has loaded, in this mount of the page, which the
  // filter still selects.
  readonly loaded: readonly string[];
  // The last load read every namespace of the cluster over the whole cluster, with no failure, whether the host follows
  // it or not (P19, P34).
  readonly readWholeCluster: boolean;
  readonly last: EndedLoad | undefined;
  // A load of the kind that failed holds it back in every namespace of the load, since the store names no namespace
  // in a failure, until a load of the kind ends with no failure (P25).
  readonly loadHold: Hold | undefined;
  // A refresh that failed, the reload of a watch after a 410, holds the kind back in the namespaces of its last load,
  // until a load of the kind ends, or the reload, which the store tries again on its own, works (P25, P26). The two
  // holds are apart: the reload of a watch, whether it fails or works, leaves the hold of a load as it is.
  readonly refreshHold: Hold | undefined;
}

export interface ReadsState {
  readonly kinds: Readonly<Record<string, KindReads>>;
  // The namespaces that the filter selects, and whether it selects every namespace of the cluster.
  readonly filter: { readonly namespaces: readonly string[]; readonly selectedAll: boolean } | undefined;
}

export type ReadEvent =
  | {
      readonly type: "load-started";
      readonly kind: string;
      readonly id: number;
      readonly namespaces: readonly string[];
      // True for a load that a refresh of the view starts, which ends as the reload after a 410 does (SPEC-0005, P23).
      readonly refresh?: boolean;
    }
  | { readonly type: "load-failed"; readonly kind: string; readonly id: number; readonly failure: ReadFailure }
  | {
      readonly type: "load-ended";
      readonly kind: string;
      readonly id: number;
      // `isLoadingAll` of the context of the frame for the namespaces of the load, as the page read it when the load
      // started, and `isGlobalWatchEnabled()`, as it read it when the load ended (P34).
      readonly overWholeCluster: boolean;
      readonly followed: boolean;
      // Whether the load read the whole cluster in the place of its namespaces, and whether it read them one by one and
      // is not followed, both past the budget of the watches of the page (P19).
      readonly widened?: boolean;
      readonly pastBudget?: boolean;
      readonly at: number;
    }
  | { readonly type: "load-aborted"; readonly kind: string; readonly id: number }
  // The read of the whole cluster in the place of the namespaces of a load failed, and the read of those namespaces, one
  // by one, follows it in the same load (P19).
  | { readonly type: "load-narrowed"; readonly kind: string }
  | { readonly type: "refresh-failed"; readonly kind: string; readonly failure: ReadFailure; readonly at: number }
  // The reload of a watch, which had failed, worked when the store tried it again (P25).
  | { readonly type: "refresh-recovered"; readonly kind: string }
  // The stores of the page, by their keys, when the set changes.
  | { readonly type: "stores-changed"; readonly kinds: readonly string[] }
  | { readonly type: "filter-changed"; readonly namespaces: readonly string[]; readonly selectedAll: boolean };

export const NO_READS: ReadsState = { kinds: {}, filter: undefined };

const NO_KIND_READS: KindReads = {
  running: [],
  loaded: [],
  readWholeCluster: false,
  last: undefined,
  loadHold: undefined,
  refreshHold: undefined,
};

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

// The `Status` of Kubernetes, which the client of the host throws for a refused read.
function isStatus(value: unknown): value is { readonly code: number; readonly message?: unknown } {
  return isRecord(value) && value.kind === "Status" && typeof value.code === "number";
}

// The text of a failure, as the list layout of the host writes it in its tooltip: the message of each error of the
// chain of causes.
function textOf(error: unknown): string {
  if (error instanceof Error) {
    return error.cause === undefined ? error.message : `${error.message}: ${textOf(error.cause)}`;
  }
  if (isRecord(error) && typeof error.message === "string") return error.message;
  return String(error);
}

// A failure that the host reports: a refusal when the failure, or a cause of it, is a `Status` with the code 403, with
// the message of that answer; any other failure with its text. Nothing is read from either text.
export function failureOf(error: unknown): ReadFailure {
  for (let cause: unknown = error, depth = 0; cause !== undefined && depth < 8; depth++) {
    if (isStatus(cause)) {
      const message = typeof cause.message === "string" && cause.message !== "" ? cause.message : textOf(error);

      return { refused: cause.code === 403, message };
    }
    cause = cause instanceof Error ? cause.cause : undefined;
  }
  return { refused: false, message: textOf(error) };
}

// Whether a failure is the answer that the object is not there, a 404: the client of the host gives it as an error of its
// own with the code of the answer, or as a `Status`, or as the cause of an error (SPEC-0011, P15). Told by the code
// alone, as a refusal.
export function isNotFound(error: unknown): boolean {
  for (let cause: unknown = error, depth = 0; cause !== undefined && depth < 8; depth++) {
    if (isRecord(cause) && cause.code === 404) return true;
    cause = cause instanceof Error ? cause.cause : undefined;
  }
  return false;
}

function kindOf(state: ReadsState, kind: string): KindReads {
  return state.kinds[kind] ?? NO_KIND_READS;
}

function withKind(state: ReadsState, kind: string, change: (reads: KindReads) => KindReads): ReadsState {
  return { ...state, kinds: { ...state.kinds, [kind]: change(kindOf(state, kind)) } };
}

// The namespaces that the filter keeps; all of them before the page knows the filter. It keeps the read of a kind that has
// no namespace whatever it selects (SPEC-0015, "What the views read").
function kept(state: ReadsState, namespaces: readonly string[]): string[] {
  const filter = state.filter;

  return filter === undefined
    ? [...namespaces]
    : namespaces.filter((namespace) => namespace === WHOLE_CLUSTER || filter.namespaces.includes(namespace));
}

function unique(namespaces: readonly string[]): string[] {
  return [...new Set(namespaces)];
}

// The failures of the hold of a refresh, which a refresh that fails, or the reload after a 410 that fails, adds to: an
// answer given again keeps one entry, the latest, and the hold the time of the latest (SPEC-0005, P23).
function withAnswers(held: readonly ReadFailure[], added: readonly ReadFailure[]): ReadFailure[] {
  const same = (one: ReadFailure, other: ReadFailure) => one.refused === other.refused && one.message === other.message;

  return [...held.filter((failure) => !added.some((each) => same(each, failure))), ...added];
}

function endLoad(state: ReadsState, event: Extract<ReadEvent, { type: "load-ended" }>): ReadsState {
  const { kind, id, overWholeCluster, followed, widened, pastBudget, at } = event;
  const reads = kindOf(state, kind);
  const load = reads.running.find((running) => running.id === id);

  if (load === undefined) return state;

  const failed = load.failures.length > 0;

  // A refresh that fails is no first load that failed: it holds the kind back in the namespaces of that load, as the
  // reload after a 410 that fails does, and leaves the last load and the hold of a load as they were, so that the
  // outcome of the list still reads the first load of the mount (SPEC-0005, P23).
  if (load.refresh && failed) {
    return withKind(state, kind, () => ({
      ...reads,
      running: reads.running.filter((running) => running.id !== id),
      refreshHold: {
        namespaces: unique([...(reads.refreshHold?.namespaces ?? []), ...load.namespaces]),
        failures: withAnswers(reads.refreshHold?.failures ?? [], load.failures),
        at,
      },
    }));
  }
  const last: EndedLoad = {
    namespaces: load.namespaces,
    overWholeCluster,
    failures: load.failures,
    endedAt: at,
    followed: !failed && followed,
    ...(widened === true ? { widened } : {}),
    ...(pastBudget === true ? { pastBudget } : {}),
  };

  return withKind(state, kind, () => ({
    ...reads,
    running: reads.running.filter((running) => running.id !== id),
    loaded: kept(state, unique([...reads.loaded, ...load.namespaces])),
    // A load that read the whole cluster in the place of the namespaces of the filter promises those alone: a namespace
    // that the filter adds waits for the load that the host starts for it, though the store holds its objects (P19).
    readWholeCluster: overWholeCluster && !failed && widened !== true,
    last,
    // A load that ends with no failure releases what an earlier one held back; one that fails holds the kind back in
    // every namespace of the load, since the store names none in a failure (P25). Either reads every namespace of the
    // load again, and ends the hold of a refresh that failed (P26).
    loadHold: failed ? { namespaces: load.namespaces, failures: load.failures, at } : undefined,
    refreshHold: undefined,
  }));
}

// A refresh that failed holds the kind back in the namespaces of its last load, next to the hold of a load that
// failed, which it leaves as it is.
function refreshFailed(state: ReadsState, kind: string, failure: ReadFailure, at: number): ReadsState {
  return withKind(state, kind, (reads) => ({
    ...reads,
    refreshHold: {
      namespaces: unique([...(reads.refreshHold?.namespaces ?? []), ...(reads.last?.namespaces ?? [])]),
      failures: withAnswers(reads.refreshHold?.failures ?? [], [failure]),
      at,
    },
  }));
}

// The state after an event that an adapter or the filter tells the page.
export function reduceReads(state: ReadsState, event: ReadEvent): ReadsState {
  switch (event.type) {
    case "load-started":
      return withKind(state, event.kind, (reads) => ({
        ...reads,
        running: [
          ...reads.running,
          { id: event.id, namespaces: event.namespaces, failures: [], refresh: event.refresh === true },
        ],
      }));
    case "load-failed":
      return withKind(state, event.kind, (reads) => ({
        ...reads,
        running: reads.running.map((running) =>
          running.id === event.id ? { ...running, failures: [...running.failures, event.failure] } : running,
        ),
      }));
    case "load-ended":
      return endLoad(state, event);
    case "load-aborted":
      return withKind(state, event.kind, (reads) => ({
        ...reads,
        running: reads.running.filter((running) => running.id !== event.id),
      }));
    case "load-narrowed":
      // The store of the host empties itself when a list over the whole cluster fails, of what an earlier load read too
      // (freelens:packages/core/src/common/k8s-api/kube-object.store.ts:323-329 at v2.2.0): nothing of the kind is
      // loaded until the read of the namespaces, one by one, has ended, and no view takes an empty store for a read.
      return withKind(state, event.kind, (reads) => ({ ...reads, loaded: [], readWholeCluster: false }));
    case "refresh-failed":
      return refreshFailed(state, event.kind, event.failure, event.at);
    case "refresh-recovered":
      // The reload read again what it could not: it releases the hold of that refresh and ends its notice (P25). It
      // does not release the hold of a load: the adapter follows only the errors of its own subscription, and that of
      // a load is none of them. So a namespace that the frame listed before, and whose list then failed in a load,
      // stays held back even after a reload of its watch has read it, until a load of the kind ends with no failure
      // (P25; SPEC-0004, "Notes and deviations").
      return kindOf(state, event.kind).refreshHold === undefined
        ? state
        : withKind(state, event.kind, (reads) => ({ ...reads, refreshHold: undefined }));
    case "stores-changed":
      // A store that leaves the set of the page loses what it loaded: when it comes back, the objects of its
      // namespaces, which nothing has watched meanwhile, wait for its next load (P19).
      return {
        ...state,
        kinds: Object.fromEntries(Object.entries(state.kinds).filter(([kind]) => event.kinds.includes(kind))),
      };
    case "filter-changed": {
      const next: ReadsState = { ...state, filter: { namespaces: event.namespaces, selectedAll: event.selectedAll } };

      return {
        ...next,
        kinds: Object.fromEntries(
          Object.entries(state.kinds).map(([kind, reads]) => [kind, { ...reads, loaded: kept(next, reads.loaded) }]),
        ),
      };
    }
  }
}

// Whether the filter keeps a namespace while it selects every one of the cluster. The host starts no load for a
// namespace that such a filter adds, one created while the page is open: what the last load over the whole cluster gave,
// or its failure, is all that the page has of it (P19, P25).
function isAmongEvery(state: ReadsState, namespace: string): boolean {
  return state.filter?.selectedAll === true && state.filter.namespaces.includes(namespace);
}

// Whether the objects of a kind in a namespace are loaded: a load of the kind that included the namespace has ended
// in this mount of the page, and the filter keeps it; or the last load read the whole cluster and the filter selects
// every namespace, so that the host starts no load for one that it adds: where it follows that load, its watch over the
// whole cluster brings the objects, and where it does not, the namespace is as the kind was read, once, as P34 says of
// every other (P19).
export function isLoaded(state: ReadsState, kind: string, namespace: string): boolean {
  const reads = kindOf(state, kind);

  return reads.loaded.includes(namespace) || (reads.readWholeCluster && isAmongEvery(state, namespace));
}

// The holds of a kind in a namespace (P25): after a load that failed there, and after a refresh that failed there, an
// event of the past with its time.
export interface Holds {
  readonly load: Hold | undefined;
  readonly refresh: Hold | undefined;
}

// The reads of a kind that failed and hold it back in a namespace: in those of that read, and, where it was over the
// whole cluster, in one that the filter adds while it selects every namespace, which that read would have given and for
// which the host starts no load (P25). The one rule of what is held back and of the failures that a view says for it.
export function holdsOf(state: ReadsState, kind: string, namespace: string): Holds {
  const { last, loadHold, refreshHold } = kindOf(state, kind);
  const ofEvery = last?.overWholeCluster === true && last.widened !== true && isAmongEvery(state, namespace);
  const covering = (hold: Hold | undefined) => (ofEvery || hold?.namespaces.includes(namespace) ? hold : undefined);

  return { load: covering(loadHold), refresh: covering(refreshHold) };
}

// What the page gives the status model of a kind in a namespace: nothing yet, until a load of it has ended; nothing,
// held back with the failures, after a load or a refresh that failed there; nothing, for a namespace that the filter
// does not select, which the page does not read (P2); or what the store holds. The whole cluster, under which a kind with
// no namespace is read, is outside no filter (SPEC-0015, "What the views read").
export type NamespaceRead =
  | { readonly state: "pending" }
  | { readonly state: "held" }
  | { readonly state: "outside" }
  | { readonly state: "read" };

export function namespaceRead(state: ReadsState, kind: string, namespace: string): NamespaceRead {
  const filter = state.filter;
  const { load, refresh } = holdsOf(state, kind, namespace);

  if (load !== undefined || refresh !== undefined) return { state: "held" };
  if (isLoaded(state, kind, namespace)) return { state: "read" };
  if (filter !== undefined && namespace !== WHOLE_CLUSTER && !filter.namespaces.includes(namespace)) {
    return { state: "outside" };
  }
  return { state: "pending" };
}

// Whether what the last load of a kind read is not followed: over the whole cluster, with no failure, where the host
// does not follow it (P34); or namespace by namespace, in one namespace at least, past the budget of the page (P19). A
// change reaches what that load read only when the filter changes or the page opens again.
export function isNotFollowed(state: ReadsState, kind: string): boolean {
  const last = kindOf(state, kind).last;

  if (last === undefined) return false;
  if (last.pastBudget === true) return last.failures.length < last.namespaces.length;
  return last.overWholeCluster && last.failures.length === 0 && !last.followed;
}

// Whether the first load of every kind of these keys has ended in this mount of the page, loaded or failed: a kind
// whose first load runs, or that has not started one, has not (SPEC-0005, P13, P23).
export function firstLoadsEnded(state: ReadsState, kinds: readonly string[]): boolean {
  return kinds.every((kind) => kindOf(state, kind).last !== undefined);
}

// Whether the list is ready to show its rows, or its empty list (P19): not before the first load of the Clusters in
// this mount of the page has ended, and not while a load of the Clusters runs and no row is listed.
export function isListReady(state: ReadsState, clusters: string, rows: number): boolean {
  return isListOfSourcesReady(state, [clusters], [], false, rows);
}

// The same for a list whose rows come from several kinds, as that of the control planes (SPEC-0011, P1): not before the
// first load of each kind that the page reads from its start, by the keys of `first`, has ended; then with a row, while
// the other kinds still load, whose rows join it; and with none only when nothing can still bring the first one, so that
// the list never says that it is empty before a load that may bring a row has ended: no kind of `first`, and none of
// those that join once the rows of another name them, by the keys of `joining`, runs a load or has yet to end its first,
// and no definition by which such a kind joins is still being read.
export function isListOfSourcesReady(
  state: ReadsState,
  first: readonly string[],
  joining: readonly string[],
  definitionsPending: boolean,
  rows: number,
): boolean {
  if (!firstLoadsEnded(state, first)) return false;
  if (rows > 0) return true;
  return (
    !definitionsPending &&
    firstLoadsEnded(state, joining) &&
    [...first, ...joining].every((kind) => kindOf(state, kind).running.length === 0)
  );
}

// The outcome of the last load of the Clusters, counted against its namespaces (P25).
export type ListOutcome =
  | { readonly state: "loading" }
  | { readonly state: "read" }
  | { readonly state: "restricted"; readonly failures: readonly ReadFailure[]; readonly overWholeCluster: boolean }
  | { readonly state: "failed"; readonly failures: readonly ReadFailure[] }
  | { readonly state: "partial"; readonly failures: readonly ReadFailure[] };

export function listOutcome(state: ReadsState, clusters: string): ListOutcome {
  const last = kindOf(state, clusters).last;

  if (last === undefined) return { state: "loading" };

  const { failures, namespaces, overWholeCluster } = last;

  if (failures.length === 0) return { state: "read" };

  // A load over the whole cluster reports one failure; a load of namespaces one by one, one for each namespace that
  // fails, so a load in which every namespace failed reports as many failures as it has namespaces.
  const everyNamespace = overWholeCluster || failures.length >= namespaces.length;

  if (!everyNamespace) return { state: "partial", failures };
  if (failures.every((failure) => failure.refused)) return { state: "restricted", failures, overWholeCluster };
  return { state: "failed", failures };
}

// How a kind was read that a view counts, for a count that never takes a failed read for zero (SPEC-0006, P4; SPEC-0012,
// P4): the panels of the overview, and the Clusters of a ClusterClass.
export interface CountRead {
  // Loading until its first load ends; not counted when every namespace of the filter is held back after a read that
  // failed (SPEC-0004, P25); in part when some are, or when some namespaces of its last load failed.
  readonly state: "loading" | "not-served" | "not-counted" | "in-part" | "read";
  // Whether the count is of every namespace of the cluster: the last load read them over the whole cluster, by
  // `isLoadingAll` of the context of the frame, the filter still selects each of them, and none is held back or still to
  // load. Never from the filter selecting every namespace, which for a user with a list of accessible namespaces are
  // those alone (SPEC-0012, P4; SPEC-0004, P34); and never from a load that read the whole cluster in the place of the
  // namespaces of the filter, past the budget of the watches of the page, which counts those alone (SPEC-0004, P19).
  readonly everyNamespace: boolean;
  // The namespaces of the filter, sorted: those read, those held back, and those still to load.
  readonly namespaces: readonly string[];
  readonly held: readonly string[];
  readonly waiting: readonly string[];
  // The answers of a load that failed, or, for a kind that its last load read, those of the refresh that failed after
  // it, which its notice gives too.
  readonly failures: readonly ReadFailure[];
}

// The key is that of the reads of the kind, undefined for a kind that the cluster does not serve.
export function countReadOf(state: ReadsState, kind: string | undefined): CountRead {
  const none = { everyNamespace: false, namespaces: [], held: [], waiting: [], failures: [] };

  if (kind === undefined) return { state: "not-served", ...none };

  const outcome = listOutcome(state, kind);

  if (outcome.state === "loading") return { state: "loading", ...none };

  const { last, refreshHold } = kindOf(state, kind);
  const selected = [...(state.filter?.namespaces ?? [])].sort();
  const states = new Map(selected.map((namespace) => [namespace, namespaceRead(state, kind, namespace).state]));
  const those = (wanted: NamespaceRead["state"]) => selected.filter((namespace) => states.get(namespace) === wanted);
  // The page holds a kind back in every namespace of a load that failed, since the store names no namespace in a
  // failure (SPEC-0004, P25): what a view counts is what the namespaces that are not held back gave.
  const [namespaces, held, waiting] = [those("read"), those("held"), those("pending")];

  return {
    state:
      selected.length > 0 && held.length === selected.length
        ? "not-counted"
        : held.length > 0 || outcome.state === "partial"
          ? "in-part"
          : "read",
    everyNamespace:
      last !== undefined &&
      last.overWholeCluster &&
      last.widened !== true &&
      held.length === 0 &&
      waiting.length === 0 &&
      last.namespaces.every((namespace) => states.get(namespace) === "read"),
    namespaces,
    held,
    waiting,
    failures: outcome.state === "read" ? (refreshHold?.failures ?? []) : outcome.failures,
  };
}

// The place of the time of a notice in its title, where the page puts the date component of the host.
export const TIME = "{time}";

// What a page says of its reads, in words, with the time of an event of the past.
export interface Notice {
  readonly id: string;
  readonly tone: "warning" | "info";
  // The title, with `TIME` where the time of the event goes, once, when the notice has one.
  readonly title: string;
  // The message of each answer, as the cluster wrote it.
  readonly messages: readonly string[];
  readonly lines: readonly string[];
  // The time of the event that the notice says, for the date component of the host.
  readonly at: number | undefined;
}

// What a user needs to read the events, which a refusal says under the message of the cluster, in the details of an
// object and over a tree (SPEC-0017, P6, P12, P14).
export const EVENTS_PERMISSION =
  "Reading them takes list and watch on events of the core group, in that namespace or over the whole cluster.";

// The words of the notices of the events over a tree (SPEC-0017, P12): what the column reads until they can be read;
// and the title and the last line of a list that was read and whose watch the cluster refused.
export const TREE_EVENTS_NOTICE = {
  heldBack:
    "Until they can be read, the column Events reads Not read. The health, the activity and the counts of the tree do not rest on events.",
  notFollowed: `The events were read once, at ${TIME}, and are not followed`,
  refresh: "Refresh the tree to read them again.",
} as const;

// The page of the providers lists and follows the Clusters and the Machines that it counts, and gets none by its name
// (SPEC-0016, "The reads").
const LISTED_ALONE: readonly KindFeeds[] = ["provider-clusters", "provider-machines"];

// What a permission says of a kind; what the kind feeds, where it is given, tells one that is listed alone, and its scope
// one that has no namespace.
type PermissionKind = Pick<KindDescriptor, "resource" | "group"> & Partial<Pick<KindDescriptor, "feeds" | "scope">>;

// The permission that reading a kind takes, as every notice and every tooltip of a value that was not read says it.
export function permissionOf({ resource, group, feeds }: PermissionKind): string {
  const verbs = feeds !== undefined && LISTED_ALONE.includes(feeds) ? "list and watch" : "get, list and watch";

  return `${verbs} on ${resource} of ${group}`;
}

// The permission that a kind that the page holds back takes, as its notice says it, for a cell that says why it has no
// value (SPEC-0016, P11); undefined where no answer that holds it back is a refusal.
export function refusedPermissionOf(
  state: ReadsState,
  descriptor: KindDescriptor & { readonly key: string },
): string | undefined {
  const { loadHold, refreshHold } = kindOf(state, descriptor.key);

  return [loadHold, refreshHold].some((hold) => hold?.failures.some((failure) => failure.refused))
    ? permissionOf(descriptor)
    : undefined;
}

// Where a user needs that permission: a kind that has no namespace is read over the whole cluster alone (SPEC-0015, "The
// states that are not the happy one").
function whereItIsTaken({ scope }: PermissionKind): string {
  return scope === "cluster" ? "over the whole cluster" : "in those namespaces or over the whole cluster";
}

// The permission that a refused read takes, or no line when none of its failures is a refusal. The events are of the core
// group, which has no name for the words of a kind, and take no `get` (SPEC-0017, P12).
export function refusalLine(descriptor: PermissionKind, failures: readonly ReadFailure[]): string[] {
  if (!failures.some((failure) => failure.refused)) return [];
  return descriptor.feeds === "events"
    ? [EVENTS_PERMISSION]
    : [`Reading them takes ${permissionOf(descriptor)}, ${whereItIsTaken(descriptor)}.`];
}

// What a kind with replicas is without its Clusters, a MachinePool (SPEC-0010) and a MachineDeployment (SPEC-0009, P8).
const REPLICAS_CLUSTERS_WORDS =
  "their pause is not read, the Cluster column is text, and who sets their replicas reads Not read where it needs the topology";

const FEEDS_WORDS: Record<
  Exclude<
    KindFeeds,
    | "rows"
    | "infrastructure"
    | "nodes"
    | "bindings"
    | "tenant"
    | "deployments"
    | "inventory"
    | "machine-objects"
    | "machine-owners"
    | "machine-no-section"
    | "machine-control-planes"
    | "pool-objects"
    | "pool-configs"
    | "deployment-templates"
    | "set-owners"
    | "control-plane-clusters"
    | "control-plane-templates"
    | "extension-classes"
    | "kubeadm-control-planes"
    | "provider-control-planes"
    | "class-clusters"
    | "class-templates"
    | "claim-machines"
    | "claim-addresses"
    | "claim-pools"
    | "drain-rules"
    | "rule-clusters"
    | "rule-machines"
    | "add-on-clusters"
    | "add-on-bindings"
    | "cluster-add-ons"
    | "provider-clusters"
    | "provider-machines"
    | "events"
  >,
  string
> = {
  clusters:
    "their pause, the first provisioning of their Cluster and its probe of the workload cluster are not read, and the Cluster column is text",
  machines: "their activities read Unknown where their Machines count, never Idle",
  "machine-sets": "the activities of their MachineDeployments, and so their own, read Unknown, never Idle",
  parts: "their activities read Unknown, never Idle",
  "machine-pools": "their health leaves out their MachinePools, and their activities read Unknown, never Idle",
  "health-checks": "the threshold of their Machines is the default of the project, 10 minutes",
  "cluster-class": "the availability gates of their ClusterClass are not read",
  controllers: "the availability of the controllers of their providers is not known",
  // SPEC-0010, "The states that are not the happy one", Restricted: with the Clusters refused, and with the Machines.
  "pool-clusters": REPLICAS_CLUSTERS_WORDS,
  "pool-machines": "their Condition and their Activity read Unknown, with the note that their Machines were not read",
  // SPEC-0009, "The states that are not the happy one", Restricted: with the Clusters refused, and with the MachineSets.
  "deployment-clusters": REPLICAS_CLUSTERS_WORDS,
  "deployment-sets":
    "their activities read Unknown where their Machines count, never Idle, since their Machines are found through their MachineSets",
  // The same, of the page of the MachineSets, with the Clusters refused.
  "set-clusters": "their pause is not read, and the Cluster column is text",
  // SPEC-0013, "The states that are not the happy one", Refused in part: with the Clusters refused, and the Machines.
  "check-clusters":
    "their pause, the first provisioning of their Cluster and its probe of the workload cluster are not read, and the Cluster column is text",
  "check-machines":
    "their Condition reads Unknown where their targets are not all healthy, and the Unhealthy column reads N/A",
  // SPEC-0015, "The states that are not the happy one", Partial: with the Clusters refused.
  "claim-clusters":
    "their pause and the first provisioning of their Cluster are not read, and the Cluster column is text",
};

// What a kind that cannot be read leaves out of a list and of the model, as its value of `KindFeeds` says (P25), for
// the rows named by their noun, the Clusters or the Machines (SPEC-0008, "The states that are not the happy one"):
// nothing more for the kind of the rows, whose notice says it, nothing for the kinds that the tree of a Cluster alone
// reads, whose notices are those of the tree (`treeNotices`), and nothing for the objects of P8 of the Machines, whose
// links the details show, for the MachineDeployments of the Machines, which no section of their details reads, and for
// the templates of a provider that the MachineDeployments or the MachineSets name, which no cell of their lists shows
// (SPEC-0009, P12). The MachineDeployments of the MachineSets feed no model of a MachineSet: their notice says what the
// two columns of the rollout show without them (SPEC-0009, P4).
// The owners of the Machines and the control planes of their Clusters feed no model of a
// Machine: their notice says which sections of the details of a Machine read them, Place for an owner, and Place, the
// certificates and Deletion for a control plane (SPEC-0008, "The details", 3, 6, 7; P5, P6). The objects of a provider
// that the MachinePools name feed no model of a pool: the notice of a kind of infrastructure pool says what the list
// shows of a pool that names one, its counters in replicas, the third case of SPEC-0010, P4 (SPEC-0010, "The states
// that are not the happy one", Restricted), and that of a kind of bootstrap config what the details of a pool that
// names one show, its text with why, as a reference to an object that was not read (SPEC-0010, P11; SPEC-0004, P18).
// The three kinds of the page of the control planes give it its rows: the notice of one says which rows the list goes
// without, and that of the Clusters what the Cluster column of the others is then (SPEC-0011, "The states that are not
// the happy one", Restricted; P2). The templates that its control planes name leave nothing out of it, since no cell of it
// shows one (SPEC-0011, "The reads"). The tenants are said of the KamajiControlPlanes themselves on that page, whose rows
// they are, and of the Clusters that name one on the page of the Clusters.
function whatItLeavesOut(feeds: KindFeeds, noun: string): string {
  switch (feeds) {
    case "rows":
    case "nodes":
    case "bindings":
    case "deployments":
    case "inventory":
    case "machine-objects":
    case "machine-no-section":
    case "deployment-templates":
    case "control-plane-templates":
    case "events":
      return "";
    case "infrastructure":
      return `Until they can be read, the details of the ${noun} of those namespaces show their infrastructure cluster as text, with no health.`;
    case "tenant":
      if (noun === "control planes") {
        return "Until they can be read, the details of a KamajiControlPlane of those namespaces show its tenant as text, with the reason.";
      }
      return `Until they can be read, the details of the ${noun} of those namespaces whose control plane is a KamajiControlPlane show its tenant as text, with the reason.`;
    case "machine-owners":
      return `Until they can be read, the details of the ${noun} of those namespaces show an owner of this kind as not read, in the section Place.`;
    case "machine-control-planes":
      return `Until they can be read, the details of the ${noun} of those namespaces show a control plane that owns them as not read, in the section Place, give the time left of their certificates no tone before its date, and cannot tell, in the section Deletion, whether their control plane is deleting or externally managed.`;
    case "set-owners":
      return `Until they can be read, for the ${noun} of those namespaces the MachineDeployment column is text, and their revision carries no word.`;
    case "pool-objects":
      return `Until they can be read, the counters of the ${noun} of those namespaces whose infrastructure pool is of this kind read in replicas, with Not read in their tooltip.`;
    case "pool-configs":
      return `Until they can be read, the details of the ${noun} of those namespaces show a bootstrap config of this kind as text, with the reason.`;
    case "control-plane-clusters":
      return `Until they can be read, the page cannot find the ${noun} of other providers, which only a Cluster names, in the namespaces that could not be read, and the Cluster of a control plane is the text of its label.`;
    case "kubeadm-control-planes":
    case "provider-control-planes":
      return "The list holds none of those that could not be read.";
    // SPEC-0012, "The states that are not the happy one", Restricted: the Clusters cell, and the names among the words of
    // the search (P4, P5).
    case "class-clusters":
      return `Until they can be read, the Clusters of those namespaces that use the ${noun} are not counted, and the search does not find a ClusterClass by them.`;
    // SPEC-0012, P13: the templates of the providers that the classes name.
    case "class-templates":
      return `Until they can be read, the details of the ${noun} of those namespaces show a template of this kind as text, with the reason.`;
    case "claim-machines":
      return `Until they can be read, the Machine column of the ${noun} of those namespaces shows their owner as text.`;
    case "claim-addresses":
      return `Until they can be read, the Address column of the ${noun} of those namespaces reads N/A, and the page cannot tell which addresses of those namespaces have no claim.`;
    case "claim-pools":
      return `Until they can be read, the pools of this kind that the ${noun} of those namespaces name are text, and the Status column does not say whether one is ready.`;
    // SPEC-0013, P12: the row Drain rules of the section Place, which the filter by a rule reads too.
    case "drain-rules":
      return `Until they can be read, the details of the ${noun} of those namespaces show their drain rules as not read, in the section Place.`;
    // SPEC-0013, "The states that are not the happy one", Refused in part.
    case "rule-clusters":
    case "rule-machines":
      return `Until they can be read, the Machines column of the ${noun} of those namespaces shows no number, and their details do not say which Machines they apply to.`;
    // SPEC-0014, "The states that are not the happy one", Restricted: the Clusters column, and the health of P6.
    case "add-on-clusters":
      return `Until they can be read, the Clusters column of the ${noun} of those namespaces reads N/A, and a resource missing or not applied counts in every Cluster that a binding names.`;
    case "add-on-bindings":
      return `Until they can be read, the Clusters column of the ${noun} of those namespaces reads N/A, and their health rests on ResourcesApplied alone.`;
    // SPEC-0014, P3: the section Add-ons of the details of a Cluster.
    case "cluster-add-ons":
      return `Until they can be read, the details of the ${noun} of those namespaces show their ClusterResourceSets with no number.`;
    case "provider-clusters":
      return "Until they can be read, the Clusters that each provider serves are not counted.";
    // SPEC-0015, "The states that are not the happy one", Partial: "Used by" alone reads them.
    case "extension-classes":
      return "Until they can be read, the details of an ExtensionConfig do not say which ClusterClasses of those namespaces name one of its handlers for their upgrade plan.";
    case "provider-machines":
      return "Until they can be read, the Clusters that a bootstrap provider serves, which their Machines name, are not counted.";
    default:
      return `Until they can be read, the ${noun} of those namespaces are evaluated without them, which the status model notes: ${FEEDS_WORDS[feeds]}.`;
  }
}

// What the tree of a Cluster says of a kind that it cannot read (SPEC-0005, P19, "Partial"): which nodes it leaves
// unread, as P12 reads them, the objects that only that kind names among them for a kind whose objects name the kinds
// of the providers, and the resources of the ClusterResourceSets for the bindings; then which inputs the model leaves
// out, for the Cluster of the tree, the one Cluster that it evaluates without its class whatever namespace its class
// reference names, and for the objects of the tree that take them, as the value of `KindFeeds` of the kind says.
const TREE_MODEL_WORDS: Readonly<Partial<Record<KindFeeds, string>>> = {
  machines:
    "Until then, the Cluster and the objects of the tree that count Machines are evaluated without them, which the status model notes: their activities read Unknown where their Machines count, never Idle.",
  "machine-sets":
    "Until then, the Cluster and its MachineDeployments are evaluated without them, which the status model notes: the activities of the MachineDeployments, and so those of the Cluster, read Unknown, never Idle.",
  parts:
    "Until then, the Cluster is evaluated without them, which the status model notes: its activities read Unknown, never Idle.",
  "machine-pools":
    "Until then, the Cluster is evaluated without them, which the status model notes: its health leaves out its MachinePools, and its activities read Unknown, never Idle.",
  "health-checks":
    "Until then, the Cluster and the objects of the tree are evaluated without them, which the status model notes: the threshold of their Machines is the default of the project, 10 minutes.",
  "cluster-class":
    "Until then, the Cluster of the tree is evaluated without its ClusterClass, which the status model notes: the availability gates of its ClusterClass are not read.",
  bindings:
    "Until then, the ClusterResourceSets of the tree rest on ResourcesApplied alone, which the status model notes.",
};

// The kinds whose objects name the kinds of the providers that the tree reads (SPEC-0005, P6, P12): the Machines,
// the MachineSets, the MachineDeployments, the MachinePools and the control planes, which take these values.
const NAMES_PROVIDER_KINDS: readonly KindFeeds[] = ["machines", "machine-sets", "parts", "machine-pools"];

function treeLines({ feeds }: KindDescriptor): string[] {
  // The TenantControlPlanes are no nodes of the tree (SPEC-0028, P13, P16): their notice names none.
  if (feeds === "tenant") {
    return [
      "Until they can be read, the details of the node of the control plane show its tenant as text, with the reason.",
    ];
  }
  // Nor are the events, which no health, no activity and no count of the tree takes (SPEC-0017, P12, P13).
  if (feeds === "events") return [TREE_EVENTS_NOTICE.heldBack];

  const unread = NAMES_PROVIDER_KINDS.includes(feeds)
    ? ", and so do the objects that only they name, since the tree learns their kinds from them"
    : feeds === "bindings"
      ? ", and so do the resources of the ClusterResourceSets of the Cluster"
      : "";
  const model = TREE_MODEL_WORDS[feeds];

  return [
    `Until they can be read, their nodes in the tree read as not read${unread}.`,
    ...(model === undefined ? [] : [model]),
  ];
}

// The failures that hold a kind back, those of its load, then those of its refresh; none for a kind that is not held
// back, or that no load named yet.
export function heldFailures(reads: KindReads | undefined): readonly ReadFailure[] {
  return [...(reads?.loadHold?.failures ?? []), ...(reads?.refreshHold?.failures ?? [])];
}

// The notice of a kind of the context that the page holds back (P25): after a load that failed, after a refresh that
// failed, or after both, with the failures of each, and the lines that the view of the page gives it.
function contextNotice(descriptor: KindDescriptor, reads: KindReads, lines: readonly string[]): Notice | undefined {
  const { loadHold, refreshHold } = reads;

  if (loadHold === undefined && refreshHold === undefined) return undefined;

  const failures = heldFailures(reads);
  const title =
    loadHold === undefined
      ? `The ${descriptor.noun} could not be read again, at ${TIME}`
      : refreshHold === undefined
        ? `The ${descriptor.noun} could not all be read`
        : `The ${descriptor.noun} could not all be read, and could not be read again at ${TIME}`;

  return {
    id: `kind:${descriptor.kind}`,
    tone: "warning",
    title,
    messages: failures.map((failure) => failure.message),
    lines: [...refusalLine(descriptor, failures), ...lines],
    at: refreshHold?.at,
  };
}

// The sources of the read of the providers that were read once and are not followed (SPEC-0006, P20), the Deployments
// and the kinds of the operator alike.
function sourcesReadOnce(providers: ProvidersObjects | undefined): ProviderSource[] {
  return (providers?.sources ?? []).filter((source) => source.state === "read" && source.notFollowed);
}

// The time of a read of the providers that is not followed (SPEC-0006, P20), the one function that computes it for the
// notices, the tooltips and the lines of the details: the earliest of its sources that were read once and are not
// followed; undefined while every source is followed.
export function readOnceAt(providers: ProvidersObjects | undefined): number | undefined {
  const times = sourcesReadOnce(providers).flatMap((source) => (source.readAt === undefined ? [] : [source.readAt]));

  return times.length === 0 ? undefined : Math.min(...times);
}

const FOLLOWS_WHOLE_CLUSTER =
  "Freelens follows a read over the whole cluster only for a user who may watch every resource of the core group over the whole cluster.";

// How a read of the providers that is not followed was made, and why nothing follows it, in the words that the notices,
// the lines of the details and the part of the providers of the overview share (SPEC-0006, P3, P20): the words after
// its time, ", over the whole cluster" where every source not followed was read so, and none where one of them was read
// namespace by namespace; then a reason for each of the two ways, which name what the user can do. The host does not
// follow a read over the whole cluster (P34). A source read namespace by namespace is not followed past the share of
// the providers in what the browser holds open: a source read so after a refusal over the whole cluster follows the
// filter, so that a narrower one has it followed again, and one read in the accessible namespaces does not. When a
// change reaches what was read once says it too: at a change of the filter only where every source not followed
// follows it, and otherwise as a view opens again.
export function readOnceWords(
  providers: ProvidersObjects,
  sources: readonly ProviderSource[] = sourcesReadOnce(providers),
): { readonly how: string; readonly when: string; readonly why: readonly string[] } {
  const byNamespace = sources.flatMap(({ cover }) => (cover?.over === "namespaces" ? [cover] : []));

  const opens = "when a view of this cluster opens again";

  if (byNamespace.length === 0) return { how: ", over the whole cluster", when: opens, why: [FOLLOWS_WHOLE_CLUSTER] };

  const kinds = providers.sources.length + (providers.inventory === undefined ? 0 : 1);
  const namespaces = Math.max(...byNamespace.map((cover) => cover.namespaces.length));
  const followFilter = byNamespace.every((cover) => cover.after.length > 0);
  const more =
    kinds === 1 ? `1 kind in ${namespaces} namespaces takes` : `${kinds} kinds in ${namespaces} namespaces take`;

  return {
    how: "",
    when:
      followFilter && byNamespace.length === sources.length
        ? "when the namespace filter changes or a view of this cluster opens again"
        : opens,
    why: [
      ...(byNamespace.length < sources.length ? [FOLLOWS_WHOLE_CLUSTER] : []),
      `Freelens watches each kind of the providers in each namespace that it reads, within ${PROVIDERS_WATCH_BUDGET} watches: ${more} more.`,
      ...(followFilter ? ["Select fewer namespaces to have them followed."] : []),
    ],
  };
}

// The notice of a read of the providers that is not followed, over a list or a tree (SPEC-0006, P20, as SPEC-0004, P34
// says it of a list): the marks Controller not available come from what was read, at its time. A refusal of that read
// gives no notice over a list or a tree: it takes no row, and the details say it.
function providersNotice(providers: ProvidersObjects, at: number): Notice {
  const { how, when, why } = readOnceWords(providers);

  return {
    id: "providers:not-followed",
    tone: "info",
    title: `The controllers of the providers were read once, at ${TIME}${how}, and are not followed`,
    messages: [],
    lines: [`The marks Controller not available come from that read: a change reaches them ${when}.`, ...why],
    at,
  };
}

// What the notice of the Clusters over a tree says of the Cluster under it: the store of the host keeps its objects when
// the reload of its watch fails (freelens:packages/core/src/common/k8s-api/kube-object.store.ts:813-847, at v2.2.0).
const CLUSTER_OF_THE_TREE_KEPT = "The tree shows its Cluster as it was last read.";

// The notice of the events of a tree that were read and are not followed, since the cluster refused their watch
// (SPEC-0017, P12); none before a list of them has ended.
function eventsNotFollowed({ last }: KindReads, refusal: ReadFailure | undefined): Notice | undefined {
  if (last === undefined || refusal === undefined) return undefined;
  return {
    id: "events:not-followed",
    tone: "info",
    title: TREE_EVENTS_NOTICE.notFollowed,
    messages: [refusal.message],
    lines: [EVENTS_PERMISSION, TREE_EVENTS_NOTICE.refresh],
    at: last.endedAt,
  };
}

// The notices that the tree of a Cluster shows above it (SPEC-0005, P19, "Partial", "A refresh that failed"): one for
// each kind that it reads and holds back, after a load or a refresh that failed, with the message of each answer, the
// permission it takes, the nodes it leaves unread and the inputs of the model it leaves out, and the one of a read of
// the providers that is not followed (SPEC-0006, P20). The Clusters are said in the place of the tree while the page
// shows none; a refresh of them that failed and left the tree there, `treeShown`, is said above it. The events that were
// read, and whose watch the cluster refused, have a notice of their own in the place of that of their kind,
// `eventsRefusal` (SPEC-0017, P12), since their store tells no reducer of it.
export function treeNotices(
  state: ReadsState,
  kinds: readonly (KindDescriptor & { readonly key: string })[],
  providers?: ProvidersObjects,
  treeShown = false,
  eventsRefusal?: ReadFailure,
): Notice[] {
  const once = readOnceAt(providers);
  const noticeOf = (descriptor: KindDescriptor & { readonly key: string }): Notice | undefined => {
    const reads = kindOf(state, descriptor.key);

    if (descriptor.feeds === "events") {
      return contextNotice(descriptor, reads, treeLines(descriptor)) ?? eventsNotFollowed(reads, eventsRefusal);
    }
    if (descriptor.feeds !== "rows") return contextNotice(descriptor, reads, treeLines(descriptor));
    if (!treeShown || reads.refreshHold === undefined) return undefined;
    return contextNotice(descriptor, reads, [CLUSTER_OF_THE_TREE_KEPT]);
  };

  return [
    ...kinds.flatMap((descriptor) => {
      const notice = noticeOf(descriptor);

      return notice === undefined ? [] : [notice];
    }),
    ...(providers === undefined || once === undefined ? [] : [providersNotice(providers, once)]),
  ];
}

// Nouns joined as a sentence that starts with them says them, each with its article, the last after "and".
function eachWithArticle(nouns: readonly string[]): string {
  const named = nouns.map((noun, index) => `${index === 0 ? "The" : "the"} ${noun}`);

  return named.length < 2 ? (named[0] ?? "") : `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}`;
}

// The notice of what a page reads once, namespace by namespace, and does not follow, since the watches of its kinds
// would pass its budget (P19, P34): of the list where its rows are among them, with the other kinds in a line of it,
// and else of each kind that it does not follow, by its noun, with the time of the earliest read; then why, with the
// numbers, and what the user can do, a change of the filter being what reads again. No kind stops being followed for
// that budget with no word: every function that builds the notices of a page calls this one with every kind of the
// page, those of the rows among them. `listNotices` does it for a page whose rows are of one kind, `rows`; for a page
// whose rows are of several kinds, `listNoticesOfSources` does it with no `rows`, and each is named as a kind. The
// numbers are those of the kinds that have a namespace, since one that has none takes one watch and no part of the budget
// (`PageReads`; SPEC-0015, "What the views read").
export function pastBudgetNotice(
  state: ReadsState,
  kinds: readonly (KindDescriptor & { readonly key: string })[],
  rows?: string,
): Notice | undefined {
  const page = new Map(kinds.map((kind) => [kind.key, kind]));
  const once = [...page.values()].flatMap(({ key, noun }) => {
    const { last } = kindOf(state, key);

    return last?.pastBudget === true && isNotFollowed(state, key) ? [{ key, noun, last }] : [];
  });
  const list = once.find(({ key }) => key === rows);
  const others = once.filter((kind) => kind !== list);

  if (once.length === 0) return undefined;

  const namespaces = Math.max(...once.map(({ last }) => last.namespaces.length));
  const watched = watchedByNamespace([...page.values()]);
  const take =
    watched === 1 ? `1 kind in ${namespaces} namespaces takes` : `${watched} kinds in ${namespaces} namespaces take`;
  const why = [
    `Freelens watches each kind in each namespace selected: ${take} more watches than one page may hold open.`,
    `Select ${mostNamespaces(watched)} namespaces or fewer to have every kind followed.`,
  ];

  if (list !== undefined) {
    return {
      id: "list:not-followed",
      tone: "info",
      title: `This list was read once, at ${TIME}, namespace by namespace, and is not followed`,
      messages: [],
      lines: [
        "A change reaches it when the namespace filter changes or the page opens again.",
        ...(others.length === 0
          ? []
          : [`${eachWithArticle(others.map(({ noun }) => noun))} were read once too, and are not followed either.`]),
        ...why,
      ],
      at: list.last.endedAt,
    };
  }
  return {
    id: "kinds:not-followed",
    tone: "info",
    title: `${eachWithArticle(once.map(({ noun }) => noun))} were read once, at ${TIME}, and are not followed`,
    messages: [],
    lines: ["A change of them reaches this page when the namespace filter changes or the page opens again.", ...why],
    at: Math.min(...once.map(({ last }) => last.endedAt)),
  };
}

// The notice of the kinds of the context that the host read over the whole cluster and does not follow, over rows that
// it does (P34): the right to watch the whole cluster is asked again while a page is open, and can be gone by the end
// of the load of one kind and not by that of the rows. The notice of a list that is not followed, or that could not be
// read, stands for the page, and this one is not said beside it: `notFollowedNotices` asks for it only where it says
// nothing of the list, and none is given while no kind of the rows, one or several, could be read.
function contextReadOnceNotice(
  state: ReadsState,
  rows: readonly { readonly key: string }[],
  context: readonly (KindDescriptor & { readonly key: string })[],
): Notice | undefined {
  const outcomes = rows.map(({ key }) => listOutcome(state, key).state);

  if (!outcomes.includes("read") && !outcomes.includes("partial")) return undefined;

  const once = [...new Map(context.map((kind) => [kind.key, kind])).values()].flatMap(({ key, noun }) => {
    const { last } = kindOf(state, key);

    return last?.overWholeCluster === true && isNotFollowed(state, key) ? [{ noun, last }] : [];
  });

  if (once.length === 0) return undefined;
  return {
    id: "kinds:read-once",
    tone: "info",
    title: `${eachWithArticle(once.map(({ noun }) => noun))} were read once, at ${TIME}, over the whole cluster, and are not followed`,
    messages: [],
    lines: [
      "A change of them reaches this page when the namespace filter changes or the page opens again.",
      "Freelens follows a kind read over the whole cluster only for a user who may watch every resource of the core group over the whole cluster.",
    ],
    at: Math.min(...once.map(({ last }) => last.endedAt)),
  };
}

// How many kinds of a page are watched in each namespace of the filter: each once, but for those that have no namespace.
function watchedByNamespace(kinds: readonly (KindDescriptor & { readonly key: string })[]): number {
  return new Set(kinds.filter(({ scope }) => scope !== "cluster").map(({ key }) => key)).size;
}

// The most namespaces in which every kind of a page is watched within its budget (P19).
function mostNamespaces(kinds: number): number {
  return Math.floor(WATCH_BUDGET / kinds);
}

// What the page draws of the reads of its list: a notice in the place of the rows, when no row is listed, the notices
// over the list, and whether the count of the header is replaced (P25, P34).
export interface ListNotices {
  readonly inPlaceOfRows: Notice | undefined;
  readonly overList: readonly Notice[];
  readonly notCounted: boolean;
}

// The permission that a list of a kind of rows takes.
function listingLine(rows: KindDescriptor): string {
  return `Listing them takes ${permissionOf(rows)}, ${whereItIsTaken(rows)}.`;
}

// The notice of the last load of a kind of rows, when that load failed (P25): refused in every namespace, failed in
// every one, or failed in some. The id ends with what tells the kind from the others of its list, when the list has
// more than one, and the lines that the list gives it come after its own. A kind that has no namespace is refused whole,
// and no change of the filter helps (SPEC-0015, "The states that are not the happy one").
function loadNotice(
  rows: KindDescriptor,
  outcome: ListOutcome,
  idEnd: string,
  lines: readonly string[],
): Notice | undefined {
  if (outcome.state === "loading" || outcome.state === "read") return undefined;

  const { noun } = rows;
  const messages = outcome.failures.map((failure) => failure.message);

  if (outcome.state === "restricted" && rows.scope === "cluster") {
    return {
      id: `list:restricted${idEnd}`,
      tone: "warning",
      title: `You may not list the ${noun} of this cluster`,
      messages,
      lines: [listingLine(rows), ...lines],
      at: undefined,
    };
  }
  if (outcome.state === "restricted") {
    return {
      id: `list:restricted${idEnd}`,
      tone: "warning",
      title: outcome.overWholeCluster
        ? `You may not list the ${noun} over the whole cluster, which is how Freelens reads every namespace`
        : `You may not list the ${noun} of the namespaces that the filter selects`,
      messages,
      lines: [listingLine(rows), `Select in the namespace filter the namespaces whose ${noun} you may read.`, ...lines],
      at: undefined,
    };
  }
  return {
    id: `list:${outcome.state}${idEnd}`,
    tone: "warning",
    title: outcome.state === "failed" ? `The ${noun} could not be read` : `The ${noun} could not all be read`,
    messages,
    lines: [...(outcome.failures.some((failure) => failure.refused) ? [listingLine(rows)] : []), ...lines],
    at: undefined,
  };
}

// The notice of a refresh of a kind of rows that failed: an event of the past.
function refreshNotice(
  rows: KindDescriptor,
  hold: Hold | undefined,
  idEnd: string,
  lines: readonly string[],
): Notice | undefined {
  if (hold === undefined) return undefined;
  return {
    id: `list:refresh${idEnd}`,
    tone: "warning",
    title: `The ${rows.noun} could not be read again, at ${TIME}`,
    messages: hold.failures.map((failure) => failure.message),
    lines: [...(hold.failures.some((failure) => failure.refused) ? [listingLine(rows)] : []), ...lines],
    at: hold.at,
  };
}

// The line of a list whose rows failed in part and that lists none (P25).
function holdNone(kind: string): string {
  return `The namespaces that could be read hold no ${kind}.`;
}

// The notices of the kinds of the context of a list that the page holds back (P25), each with what it leaves out of the
// rows.
function contextNotices(
  state: ReadsState,
  context: readonly (KindDescriptor & { readonly key: string })[],
  noun: string,
): Notice[] {
  return context.flatMap((descriptor) => {
    const what = whatItLeavesOut(descriptor.feeds, noun);
    const notice = contextNotice(descriptor, kindOf(state, descriptor.key), what === "" ? [] : [what]);

    return notice === undefined ? [] : [notice];
  });
}

// The notice of a list that the host read once over the whole cluster and does not follow (P34), one for the list also
// when several kinds give its rows, at the earliest time of those read so. `kinds` is the number of the kinds of the
// page, and `together` the time of a read of the providers that is not followed either and was made over the whole
// cluster too, which this notice says with its own (SPEC-0006, P20).
function listReadOnceNotice(
  state: ReadsState,
  rows: readonly (KindDescriptor & { readonly key: string })[],
  kinds: number,
  together: number | undefined,
): Notice | undefined {
  const once = rows.flatMap(({ key }) => {
    const { last } = kindOf(state, key);

    return last?.overWholeCluster === true && isNotFollowed(state, key) ? [last] : [];
  });

  if (once.length === 0) return undefined;

  const readAt = Math.min(...once.map(({ endedAt }) => endedAt));
  // Whether every selection that leaves out a namespace is watched whole: not where one is still past the budget of
  // the page, nor where this one leaves out some already (P19).
  const leavesOut = once.every(
    ({ widened, namespaces }) => widened !== true && withinBudget(kinds, namespaces.length - 1),
  );

  return {
    id: "list:not-followed",
    tone: "info",
    title:
      together === undefined
        ? `This list was read once, at ${TIME}, over the whole cluster, and is not followed`
        : `This list and the controllers of the providers were read once, at ${TIME}, over the whole cluster, and are not followed`,
    messages: [],
    lines: [
      "A change reaches it when the namespace filter changes or the page opens again.",
      "Freelens follows a list read over the whole cluster only for a user who may watch every resource of the core group over the whole cluster.",
      leavesOut
        ? "A selection that leaves out a namespace is read and watched namespace by namespace."
        : `A selection of ${mostNamespaces(kinds)} namespaces or fewer is read and watched namespace by namespace.`,
      ...(together === undefined
        ? []
        : [
            "The marks Controller not available come from the read of the controllers, which the filter does not change.",
          ]),
    ],
    at: together === undefined ? readAt : Math.min(readAt, together),
  };
}

// The notices of what a page read once and does not follow, for a list of one kind of rows and for one of several, each
// said once: what the page itself does not follow past the budget of its watches (P19), said of the list where `list`
// is the key of its one kind of rows, and of each kind by its noun otherwise; the kinds of the context that the host
// read over the whole cluster and does not follow, unless the notice of the list stands for them; the list read so
// (P34); and a read of the providers that is not followed, in one notice with that of the list when both were read over
// the whole cluster (SPEC-0006, P20).
function notFollowedNotices(
  state: ReadsState,
  rows: readonly (KindDescriptor & { readonly key: string })[],
  context: readonly (KindDescriptor & { readonly key: string })[],
  providers: ProvidersObjects | undefined,
  list?: string,
): Notice[] {
  const page = [...rows, ...context];
  const kinds = watchedByNamespace(page);
  const pastBudget = pastBudgetNotice(state, page, list);
  const once = readOnceAt(providers);
  const together = providers !== undefined && readOnceWords(providers).how !== "" ? once : undefined;
  const listOnce = listReadOnceNotice(state, rows, kinds, together);
  const listSaid = listOnce !== undefined || pastBudget?.id === "list:not-followed";
  const contextOnce = listSaid ? undefined : contextReadOnceNotice(state, rows, context);
  const controllers =
    providers === undefined || once === undefined || (listOnce !== undefined && together !== undefined)
      ? undefined
      : providersNotice(providers, once);

  return [pastBudget, contextOnce, listOnce, controllers].filter((notice): notice is Notice => notice !== undefined);
}

// The rows are the Clusters of their page or the Machines of theirs (SPEC-0008, "The states that are not the happy
// one"): every sentence names them by the noun and the kind of their descriptor, so that each page gets its words.
export function listNotices(
  state: ReadsState,
  rows: KindDescriptor & { readonly key: string },
  context: readonly (KindDescriptor & { readonly key: string })[],
  count: number,
  providers?: ProvidersObjects,
): ListNotices {
  const reads = kindOf(state, rows.key);
  const outcome = listOutcome(state, rows.key);
  const failed = loadNotice(rows, outcome, "", outcome.state === "partial" && count === 0 ? [holdNone(rows.kind)] : []);
  const refreshed = refreshNotice(rows, reads.refreshHold, "", []);
  const overList: Notice[] = [];
  let inPlaceOfRows: Notice | undefined;

  if (failed !== undefined) {
    if (outcome.state === "partial" && count > 0) overList.push(failed);
    else inPlaceOfRows = failed;
  }
  if (refreshed !== undefined) {
    if (count === 0 && inPlaceOfRows === undefined) inPlaceOfRows = refreshed;
    else overList.push(refreshed);
  }
  overList.push(
    ...contextNotices(state, context, rows.noun),
    ...notFollowedNotices(state, [rows], context, providers, rows.key),
  );

  const failedRead = outcome.state !== "read" && outcome.state !== "loading";

  const held = reads.loadHold !== undefined || reads.refreshHold !== undefined;

  return { inPlaceOfRows, overList, notCounted: count === 0 && (failedRead || held) };
}

// A kind that gives rows to a list of several, or that names those of another, by the key of its store.
export interface RowSource extends KindDescriptor {
  // Undefined while the kind has no store: the cluster does not serve it, or its definition is not read yet.
  readonly key: string | undefined;
  // Why it has none, when its definition could not be read, with the permission that reading it takes; the notice adds
  // what the list goes without.
  readonly unread?: { readonly messages: readonly string[]; readonly lines: readonly string[] };
}

// What a list of several goes without after a refresh of a kind that failed. The host keeps what it had read, where a
// load that fails empties it (freelens:packages/core/src/common/k8s-api/kube-object.store.ts:813-847, at v2.2.0), so
// the list keeps its rows, and with them those that a Cluster names, and the notice says no more than when and why
// (SPEC-0004, P26). The Clusters are held back nonetheless where a row needs its own (P25; SPEC-0011, P2).
function whatARefreshLeavesOut(feeds: KindFeeds): string[] {
  return feeds === "control-plane-clusters"
    ? ["Until they can be read again, the Cluster of a control plane is the text of its label."]
    : [];
}

// The notices of one kind of a list of several (SPEC-0011, "The states that are not the happy one"): its definition
// that could not be read, its last load that failed, and a refresh of it that failed, each with what the list goes
// without because of it. The line on the namespaces that could be read (SPEC-0004, P25) stands in the notice of a kind
// that failed in part, the Clusters or a kind of control plane, when no row is listed, no refresh of it has failed
// since, which may have missed one, and every other kind of the list read every namespace of that load: a kind that did
// not may hold a control plane there, or, for the Clusters, name one.
function sourceNotices(
  state: ReadsState,
  rows: { readonly kind: string; readonly noun: string },
  source: RowSource,
  sources: readonly RowSource[],
  count: number,
): Notice[] {
  const { key, unread, feeds, group, kind, noun } = source;
  const idEnd = `:${group}/${kind}`;
  const what = [whatItLeavesOut(feeds, rows.noun)];

  if (key === undefined) {
    return unread === undefined
      ? []
      : [
          {
            id: `list:unread${idEnd}`,
            tone: "warning",
            title: `The ${noun} could not be read`,
            messages: unread.messages,
            lines: [...unread.lines, ...what],
            at: undefined,
          },
        ];
  }

  const { last, refreshHold } = kindOf(state, key);
  const outcome = listOutcome(state, key);
  const none =
    count === 0 &&
    outcome.state === "partial" &&
    refreshHold === undefined &&
    sources.every(
      (other) =>
        other === source ||
        last?.namespaces.every(
          (namespace) => other.key !== undefined && namespaceRead(state, other.key, namespace).state === "read",
        ),
    );

  return [
    loadNotice(source, outcome, idEnd, [...what, ...(none ? [holdNone(rows.kind)] : [])]),
    refreshNotice(source, refreshHold, idEnd, whatARefreshLeavesOut(feeds)),
  ].filter((notice): notice is Notice => notice !== undefined);
}

// The same for a list whose rows come from several kinds, each read on its own, as that of the control planes, from
// the Clusters, which name those of the other providers, the KubeadmControlPlanes and each kind of another provider
// (SPEC-0011, P1): the notices of every kind that could not be read, in the order in which the page gives the kinds,
// all over the list when a row is listed, and, when none is, the first of them in the place of the rows. The rows that
// the page counts are those of the namespaces that it has loaded, as `isLoaded` says, those of a kind whose load failed
// in part among them, so that the list shows what could be read, and those of a kind whose refresh failed, as they were
// last read (P25, P26). What the page does not follow is said as `listNotices` says it, by the same function: the list
// has one notice of a read over the whole cluster that the host does not follow, at the earliest time of its kinds
// (P34), and past the budget of the watches of the page each kind is named, those that give the rows among them, since
// the others can still be followed (P19). A kind with no store is not read, and counts nothing there.
export function listNoticesOfSources(
  state: ReadsState,
  rows: { readonly kind: string; readonly noun: string },
  sources: readonly RowSource[],
  context: readonly (KindDescriptor & { readonly key: string })[],
  count: number,
  providers?: ProvidersObjects,
): ListNotices {
  const failed = sources.flatMap((source) => sourceNotices(state, rows, source, sources, count));
  const read = sources.flatMap((source) => (source.key === undefined ? [] : [{ ...source, key: source.key }]));

  return {
    inPlaceOfRows: count === 0 ? failed[0] : undefined,
    overList: [
      ...(count === 0 ? failed.slice(1) : failed),
      ...contextNotices(state, context, rows.noun),
      ...notFollowedNotices(state, read, context, providers),
    ],
    notCounted: count === 0 && failed.length > 0,
  };
}

// The notices of the Clusters and of the Machines of the page of the providers, over its table (SPEC-0016, P11, "The
// states that are not the happy one"): each that the page holds back, with the message of each answer and the
// permission, and those that it read once and does not follow (SPEC-0004, P19, P34). None gives the page a row.
export function servedClustersNotices(
  state: ReadsState,
  kinds: readonly (KindDescriptor & { readonly key: string })[],
): Notice[] {
  return [
    ...contextNotices(state, kinds, "providers"),
    ...[pastBudgetNotice(state, kinds), contextReadOnceNotice(state, kinds, kinds)].filter(
      (notice): notice is Notice => notice !== undefined,
    ),
  ];
}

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
// that failed, and a list that the host reads once and does not follow.
//
// A failure is told from the code of its answer, never from a text: the client of the host throws the `Status` of
// Kubernetes itself for a refused read, whose `code` is 403, and the store hands it on as the cause of its failure.
// Any other failure is a failure, its text shown as its reason and never read. The store names no namespace in a
// failure: the message of each answer, shown as the cluster wrote it, says where, and the page counts the failures of
// a load against its namespaces.

import type { ProvidersObjects } from "./providers";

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
}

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
  // The `Provider` objects of `clusterctl`, which the read of the providers reads for the overview alone, for the
  // versions, the types and the namespaces of the providers, and never for `controllers` (SPEC-0006, P3, P10, P20).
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
  // The Clusters as the context of the MachinePools of their page (SPEC-0010, "What the view reads"): the `cluster` of
  // the model of a pool, its pause, the link of the Cluster column, and the item of the topology that sets the
  // replicas of the pool (SPEC-0010, P7).
  | "pool-clusters"
  // The Machines as the context of the MachinePools of their page: those that a pool controls, which the model of the
  // pool takes for its health and its activities (SPEC-0003, P10).
  | "pool-machines"
  // The infrastructure pools of a provider that the MachinePools of their page name (SPEC-0010, "The reads"): no
  // model takes them, and the view reads of an infrastructure pool the one field that says what the counters of its
  // pool count (SPEC-0010, P4, P6).
  | "pool-objects"
  // The Clusters among the kinds of the page of the control planes (SPEC-0011, "What the view reads", P1, P2): they
  // name the control planes of the other providers, which are rows for that alone, and are the `cluster` of the model
  // of every row and the target of the link of the Cluster column.
  | "control-plane-clusters"
  // The KubeadmControlPlanes of that page, each of which is a row, whether a Cluster names it or not (SPEC-0011, P1).
  | "kubeadm-control-planes"
  // The control planes of the other providers, which are the rows of that page that a Cluster names (SPEC-0011, P1).
  | "provider-control-planes";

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
  // The last load ended over the whole cluster, with no failure, and the host follows it.
  readonly followsWholeCluster: boolean;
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
      readonly at: number;
    }
  | { readonly type: "load-aborted"; readonly kind: string; readonly id: number }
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
  followsWholeCluster: false,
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

function kindOf(state: ReadsState, kind: string): KindReads {
  return state.kinds[kind] ?? NO_KIND_READS;
}

function withKind(state: ReadsState, kind: string, change: (reads: KindReads) => KindReads): ReadsState {
  return { ...state, kinds: { ...state.kinds, [kind]: change(kindOf(state, kind)) } };
}

// The namespaces that the filter keeps; all of them before the page knows the filter.
function kept(state: ReadsState, namespaces: readonly string[]): string[] {
  const filter = state.filter;

  return filter === undefined
    ? [...namespaces]
    : namespaces.filter((namespace) => filter.namespaces.includes(namespace));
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
  const { kind, id, overWholeCluster, followed, at } = event;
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
  };

  return withKind(state, kind, () => ({
    ...reads,
    running: reads.running.filter((running) => running.id !== id),
    loaded: kept(state, unique([...reads.loaded, ...load.namespaces])),
    followsWholeCluster: overWholeCluster && last.followed,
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

// Whether the objects of a kind in a namespace are loaded: a load of the kind that included the namespace has ended
// in this mount of the page, and the filter keeps it; or, after a load over the whole cluster that the host follows,
// the filter selects every namespace, so that the host starts no load for one that it adds and its watch over the
// whole cluster brings its objects (P19).
export function isLoaded(state: ReadsState, kind: string, namespace: string): boolean {
  const reads = kindOf(state, kind);
  const filter = state.filter;

  if (reads.loaded.includes(namespace)) return true;
  return (
    reads.followsWholeCluster && filter !== undefined && filter.selectedAll && filter.namespaces.includes(namespace)
  );
}

// What the page gives the status model of a kind in a namespace: nothing yet, until a load of it has ended; nothing,
// held back with the failures, after a load or a refresh that failed there; nothing, for a namespace that the filter
// does not select, which the page does not read (P2); or what the store holds.
export type NamespaceRead =
  | { readonly state: "pending" }
  | { readonly state: "held" }
  | { readonly state: "outside" }
  | { readonly state: "read" };

export function namespaceRead(state: ReadsState, kind: string, namespace: string): NamespaceRead {
  const { loadHold, refreshHold } = kindOf(state, kind);
  const filter = state.filter;

  if (loadHold?.namespaces.includes(namespace) || refreshHold?.namespaces.includes(namespace)) return { state: "held" };
  if (isLoaded(state, kind, namespace)) return { state: "read" };
  if (filter !== undefined && !filter.namespaces.includes(namespace)) return { state: "outside" };
  return { state: "pending" };
}

// Whether the host read the last load of a kind over the whole cluster, with no failure, and does not follow it (P34):
// a change reaches what that load read only when the filter changes or the page opens again.
export function isNotFollowed(state: ReadsState, kind: string): boolean {
  const last = kindOf(state, kind).last;

  return last !== undefined && last.overWholeCluster && last.failures.length === 0 && !last.followed;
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

function permissionOf(descriptor: KindDescriptor): string {
  return `get, list and watch on ${descriptor.resource} of ${descriptor.group}`;
}

function refusalLine(descriptor: KindDescriptor, failures: readonly ReadFailure[]): string[] {
  return failures.some((failure) => failure.refused)
    ? [`Reading them takes ${permissionOf(descriptor)}, in those namespaces or over the whole cluster.`]
    : [];
}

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
    | "control-plane-clusters"
    | "kubeadm-control-planes"
    | "provider-control-planes"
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
  "pool-clusters":
    "their pause is not read, the Cluster column is text, and who sets their replicas reads Not read where it needs the topology",
  "pool-machines": "their Condition and their Activity read Unknown, with the note that their Machines were not read",
};

// What a kind that cannot be read leaves out of a list and of the model, as its value of `KindFeeds` says (P25), for
// the rows named by their noun, the Clusters or the Machines (SPEC-0008, "The states that are not the happy one"):
// nothing more for the kind of the rows, whose notice says it, nothing for the kinds that the tree of a Cluster alone
// reads, whose notices are those of the tree (`treeNotices`), and nothing for the objects of P8 of the Machines, whose
// links the details show, and for the MachineDeployments of the Machines, which no section of their details reads.
// The owners of the Machines and the control planes of their Clusters feed no model of a
// Machine: their notice says which sections of the details of a Machine read them, Place for an owner, and Place, the
// certificates and Deletion for a control plane (SPEC-0008, "The details", 3, 6, 7; P5, P6). The objects of a provider
// that the MachinePools name feed no model either: the notice of a kind of them says what the list shows of a pool
// whose infrastructure pool is of that kind, its counters in replicas, the third case of SPEC-0010, P4 (SPEC-0010,
// "The states that are not the happy one", Restricted). The three kinds of the page of the control planes give it its
// rows: the notice of one says which rows the list goes without, and that of the Clusters what the Cluster column of the
// others is then (SPEC-0011, "The states that are not the happy one", Restricted; P2).
function whatItLeavesOut(feeds: KindFeeds, noun: string): string {
  switch (feeds) {
    case "rows":
    case "nodes":
    case "bindings":
    case "deployments":
    case "inventory":
    case "machine-objects":
    case "machine-no-section":
      return "";
    case "infrastructure":
      return `Until they can be read, the details of the ${noun} of those namespaces show their infrastructure cluster as text, with no health.`;
    case "tenant":
      return `Until they can be read, the details of the ${noun} of those namespaces whose control plane is a KamajiControlPlane show its tenant as text, with the reason.`;
    case "machine-owners":
      return `Until they can be read, the details of the ${noun} of those namespaces show an owner of this kind as not read, in the section Place.`;
    case "machine-control-planes":
      return `Until they can be read, the details of the ${noun} of those namespaces show a control plane that owns them as not read, in the section Place, give the time left of their certificates no tone before its date, and cannot tell, in the section Deletion, whether their control plane is deleting or externally managed.`;
    case "pool-objects":
      return `Until they can be read, the counters of the ${noun} of those namespaces whose infrastructure pool is of this kind read in replicas, with Not read in their tooltip.`;
    case "control-plane-clusters":
      return `Until they can be read, the page cannot find the ${noun} of other providers, which only a Cluster names, in the namespaces that could not be read, and the Cluster of a control plane is the text of its label.`;
    case "kubeadm-control-planes":
    case "provider-control-planes":
      return "The list holds none of those that could not be read.";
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

// The notice of a kind of the context that the page holds back (P25): after a load that failed, after a refresh that
// failed, or after both, with the failures of each, and the lines that the view of the page gives it.
function contextNotice(descriptor: KindDescriptor, reads: KindReads, lines: readonly string[]): Notice | undefined {
  const { loadHold, refreshHold } = reads;

  if (loadHold === undefined && refreshHold === undefined) return undefined;

  const failures = [...(loadHold?.failures ?? []), ...(refreshHold?.failures ?? [])];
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

// The time of a read of the providers that the host does not follow (SPEC-0006, P20), the one function that computes it
// for the notices, the tooltips and the lines of the details: the earliest of its sources that were read over the whole
// cluster and are not followed, the Deployments and the kinds of the operator alike; undefined while every source is
// followed.
export function readOnceAt(providers: ProvidersObjects | undefined): number | undefined {
  const times = (providers?.sources ?? []).flatMap((source) =>
    source.state === "read" && source.notFollowed && source.readAt !== undefined ? [source.readAt] : [],
  );

  return times.length === 0 ? undefined : Math.min(...times);
}

const FOLLOWS_WHOLE_CLUSTER =
  "Freelens follows a read over the whole cluster only for a user who may watch every resource of the core group over the whole cluster.";

// The notice of a read of the providers that the host does not follow, over a list or a tree (SPEC-0006, P20, as
// SPEC-0004, P34 says it of a list): the marks Controller not available come from what was read, at its time. A refusal
// of that read gives no notice over a list or a tree: it takes no row, and the details say it.
function providersNotice(at: number): Notice {
  return {
    id: "providers:not-followed",
    tone: "info",
    title: `The controllers of the providers were read once, at ${TIME}, over the whole cluster, and are not followed`,
    messages: [],
    lines: [
      "The marks Controller not available come from that read: a change reaches them when a view of this cluster opens again.",
      FOLLOWS_WHOLE_CLUSTER,
    ],
    at,
  };
}

// What the notice of the Clusters over a tree says of the Cluster under it: the store of the host keeps its objects when
// the reload of its watch fails (freelens:packages/core/src/common/k8s-api/kube-object.store.ts:813-847, at v2.2.0).
const CLUSTER_OF_THE_TREE_KEPT = "The tree shows its Cluster as it was last read.";

// The notices that the tree of a Cluster shows above it (SPEC-0005, P19, "Partial", "A refresh that failed"): one for
// each kind that it reads and holds back, after a load or a refresh that failed, with the message of each answer, the
// permission it takes, the nodes it leaves unread and the inputs of the model it leaves out, and the one of a read of
// the providers that the host does not follow (SPEC-0006, P20). The Clusters are said in the place of the tree while
// the page shows none; a refresh of them that failed and left the tree there, `treeShown`, is said above it.
export function treeNotices(
  state: ReadsState,
  kinds: readonly (KindDescriptor & { readonly key: string })[],
  providers?: ProvidersObjects,
  treeShown = false,
): Notice[] {
  const once = readOnceAt(providers);
  const noticeOf = (descriptor: KindDescriptor & { readonly key: string }): Notice | undefined => {
    const reads = kindOf(state, descriptor.key);

    if (descriptor.feeds !== "rows") return contextNotice(descriptor, reads, treeLines(descriptor));
    if (!treeShown || reads.refreshHold === undefined) return undefined;
    return contextNotice(descriptor, reads, [CLUSTER_OF_THE_TREE_KEPT]);
  };

  return [
    ...kinds.flatMap((descriptor) => {
      const notice = noticeOf(descriptor);

      return notice === undefined ? [] : [notice];
    }),
    ...(once === undefined ? [] : [providersNotice(once)]),
  ];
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
  return `Listing them takes ${permissionOf(rows)}, in those namespaces or over the whole cluster.`;
}

// The notice of the last load of a kind of rows, when that load failed (P25): refused in every namespace, failed in
// every one, or failed in some. The id ends with what tells the kind from the others of its list, when the list has
// more than one, and the lines that the list gives it come after its own.
function loadNotice(
  rows: KindDescriptor,
  outcome: ListOutcome,
  idEnd: string,
  lines: readonly string[],
): Notice | undefined {
  if (outcome.state === "loading" || outcome.state === "read") return undefined;

  const { noun } = rows;
  const messages = outcome.failures.map((failure) => failure.message);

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

// The time of the last load of a kind that the host read once over the whole cluster and does not follow (P34);
// undefined for any other.
function listReadOnceAt(state: ReadsState, kind: string): number | undefined {
  return isNotFollowed(state, kind) ? kindOf(state, kind).last?.endedAt : undefined;
}

// The notice of a list that the host read once over the whole cluster, at `readAt`, and does not follow (P34), and of a
// read of the providers that it does not follow, in one notice with that of the list when the list is not followed
// either (SPEC-0006, P20): one, or none.
function notFollowedNotices(readAt: number | undefined, providers: ProvidersObjects | undefined): Notice[] {
  const once = readOnceAt(providers);

  if (readAt === undefined) return once === undefined ? [] : [providersNotice(once)];
  return [
    {
      id: "list:not-followed",
      tone: "info",
      title:
        once === undefined
          ? `This list was read once, at ${TIME}, over the whole cluster, and is not followed`
          : `This list and the controllers of the providers were read once, at ${TIME}, over the whole cluster, and are not followed`,
      messages: [],
      lines: [
        "A change reaches it when the namespace filter changes or the page opens again.",
        "Freelens follows a list read over the whole cluster only for a user who may watch every resource of the core group over the whole cluster.",
        "A selection that leaves out a namespace is read and watched namespace by namespace.",
        ...(once === undefined
          ? []
          : [
              "The marks Controller not available come from the read of the controllers, which the filter does not change.",
            ]),
      ],
      at: once === undefined ? readAt : Math.min(readAt, once),
    },
  ];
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
    ...notFollowedNotices(listReadOnceAt(state, rows.key), providers),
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
// last read (P25, P26). The list has one notice of a read that the host does not follow, at the earliest time of its
// kinds (P34).
export function listNoticesOfSources(
  state: ReadsState,
  rows: { readonly kind: string; readonly noun: string },
  sources: readonly RowSource[],
  context: readonly (KindDescriptor & { readonly key: string })[],
  count: number,
  providers?: ProvidersObjects,
): ListNotices {
  const failed = sources.flatMap((source) => sourceNotices(state, rows, source, sources, count));
  const times = sources
    .map(({ key }) => (key === undefined ? undefined : listReadOnceAt(state, key)))
    .filter((time): time is number => time !== undefined);

  return {
    inPlaceOfRows: count === 0 ? failed[0] : undefined,
    overList: [
      ...(count === 0 ? failed.slice(1) : failed),
      ...contextNotices(state, context, rows.noun),
      ...notFollowedNotices(times.length === 0 ? undefined : Math.min(...times), providers),
    ],
    notCounted: count === 0 && failed.length > 0,
  };
}

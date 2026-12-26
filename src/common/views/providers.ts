/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The read of the providers, as every view takes it (SPEC-0006, P3, P20), in plain data: for each source that it
// reads, the Deployments that carry the label of a provider and each kind of the Cluster API Operator that the cluster
// serves, whether its first read has ended, whether it is held back after a refusal or a failure, what its last load
// covered, whether the host follows it, and the objects of the namespaces that its last load reached alone, never the
// whole `items` of its store, which keeps those of the namespaces that the filter left (H19). The read keeps the state
// of its loads as the reads of a view keep theirs, folded by `reduceReads`, and the functions below read it.
//
// From it the views say, where SPEC-0006, P20 says it: the line of the details of a Cluster and of a node, after their
// notes, for a source that could not be read, for a read that is not followed and for a read that did not cover the
// whole cluster; and the notice of SPEC-0004, P34 over a list and a tree for a read that is not followed. A refusal
// gives no notice over a list or a tree: it takes no row, and the model notes the controllers that it does not know.

import { isNotFollowed, readOnceAt, readOnceWords, TIME } from "./read-state";

import type { KubeObjectData } from "../status/index";
import type { KindDescriptor, ReadFailure, ReadsState } from "./read-state";

// The label that every component of a provider carries, its Deployments included (SPEC-0006, C1, C5).
export const PROVIDER_LABEL = "cluster.x-k8s.io/provider";

// What the last load of a source covered (P3): the whole cluster, in one request; or some namespaces, one by one, none
// when the frame knows none, with the refusal over the whole cluster that a load of the namespaces of the filter
// followed, when one did.
export type SourceCover =
  | { readonly over: "cluster" }
  | { readonly over: "namespaces"; readonly namespaces: readonly string[]; readonly after: readonly ReadFailure[] };

export interface ProviderSource extends KindDescriptor {
  // The key of its store in the state of the loads of the read.
  readonly key: string;
  // `pending` until its first read has ended, the load of the namespaces of the filter that follows a refusal over the
  // whole cluster among it; `held` after a refusal or a failure that holds it back whole (P20); `read` otherwise.
  readonly state: "pending" | "held" | "read";
  // The objects of the namespaces that its last load reached; none while it is pending or held back.
  readonly items: readonly KubeObjectData[];
  // What its last load covered; undefined while it is pending.
  readonly cover: SourceCover | undefined;
  // The failures that hold it back, each with the message of its answer.
  readonly failures: readonly ReadFailure[];
  // Read once, at the time of `readAt`, and not followed: over the whole cluster, where the host does not follow it
  // (H22; SPEC-0004, P34), or namespace by namespace, past the share of the read (P3; SPEC-0004, P19).
  readonly notFollowed: boolean;
  readonly readAt: number | undefined;
}

// What the read of the providers holds, for the context of every view: its sources, none until it has built its
// stores, as while no view holds it or the cluster does not serve the Clusters at v1beta2; and, apart from them, the
// `Provider` objects of `clusterctl`, the inventory, while the overview or the page of the providers holds the read
// (SPEC-0016, P13) and the cluster serves the kind, which no view takes `controllers` from, so that no function of
// `controllers`, of the lines of the details or of the notices reads it (P3, P20).
export interface ProvidersObjects {
  readonly sources: readonly ProviderSource[];
  readonly inventory?: ProviderSource;
}

export const NO_PROVIDERS: ProvidersObjects = { sources: [] };

// What the read records of a source beside the state of its loads: whether its first read has ended, and the refusal
// over the whole cluster that the load of the namespaces of the filter followed.
export interface SourceRecord {
  readonly firstReadEnded: boolean;
  readonly refusedOverCluster: readonly ReadFailure[] | undefined;
}

function namespaceIn(item: KubeObjectData, namespaces: readonly string[]): boolean {
  const metadata = item.metadata as { readonly namespace?: unknown } | undefined;

  return typeof metadata?.namespace === "string" && namespaces.includes(metadata.namespace);
}

// A source, from the state of the loads of the read and from the items of its store.
export function sourceOf(
  descriptor: KindDescriptor,
  key: string,
  reads: ReadsState,
  items: readonly KubeObjectData[],
  record: SourceRecord,
): ProviderSource {
  const kind = reads.kinds[key];
  const last = kind?.last;
  const base = { ...descriptor, key, failures: [], notFollowed: false, readAt: undefined };

  if (!record.firstReadEnded || kind === undefined || last === undefined) {
    return { ...base, state: "pending", items: [], cover: undefined };
  }

  const failures = [...(kind.loadHold?.failures ?? []), ...(kind.refreshHold?.failures ?? [])];
  const held = kind.loadHold !== undefined || kind.refreshHold !== undefined;
  const cover: SourceCover = last.overWholeCluster
    ? { over: "cluster" }
    : { over: "namespaces", namespaces: last.namespaces, after: record.refusedOverCluster ?? [] };

  return {
    ...base,
    state: held ? "held" : "read",
    items: held ? [] : last.overWholeCluster ? items : items.filter((item) => namespaceIn(item, last.namespaces)),
    cover,
    failures,
    notFollowed: isNotFollowed(reads, key),
    readAt: last.endedAt,
  };
}

// Whether the first read of every source has ended, with or without a failure; never before the read has built its
// stores (P20, "While it loads").
export function providersReadEnded(providers: ProvidersObjects): boolean {
  return providers.sources.length > 0 && providers.sources.every((source) => source.state !== "pending");
}

// The version of what the read holds, which keys the indexes and the results of the model: the state, the cover and
// the time of each source, and the identity and the version of each object that it gives.
export function providersVersion(providers: ProvidersObjects): string {
  return providers.sources
    .map((source) => {
      const cover =
        source.cover === undefined ? "-" : source.cover.over === "cluster" ? "*" : source.cover.namespaces.join(",");
      const objects = source.items.map((item) => {
        const metadata = item.metadata as { readonly uid?: unknown; readonly resourceVersion?: unknown } | undefined;

        return `${String(metadata?.uid ?? "")}@${String(metadata?.resourceVersion ?? "")}`;
      });

      return `${source.key}:${source.state}:${cover}:${source.notFollowed ? `once@${source.readAt}` : "followed"}:${objects.join(",")}`;
    })
    .join("|");
}

// The words of the permission that a source takes, built from its descriptor (SPEC-0006, "Safety"): `list` and `watch`
// on its resource, which the line of a refusal gives alone, and which the line of what a read did not cover gives over
// the whole cluster, with `list` on `namespaces`, without which the host reads over the whole cluster nowhere (P3,
// P20); the columns of the providers of the overview give them too (P10).
export function resourcesOf(sources: readonly ProviderSource[]): string {
  const groups = new Map<string, string[]>();

  for (const source of sources) groups.set(source.group, [...(groups.get(source.group) ?? []), source.resource]);
  return [...groups].map(([group, resources]) => `${resources.join(", ")} of ${group}`).join(" and on ");
}

function nounsOf(sources: readonly ProviderSource[]): string {
  const nouns = sources.map((source) => source.noun);

  return nouns.length < 2 ? (nouns[0] ?? "") : `${nouns.slice(0, -1).join(", ")} and ${nouns[nouns.length - 1]}`;
}

function permissionLine(sources: readonly ProviderSource[], what: string): string {
  return `${what} takes list and watch on ${resourcesOf(sources)}, over the whole cluster, with list on namespaces.`;
}

// The message of a source that could not be read, one whatever the number of namespaces that its loads refused (P20): the
// refusal over the whole cluster that the load of the namespaces of the filter followed, where that load was refused
// too, else the first failure that holds it back.
export function heldMessage(source: ProviderSource): string[] {
  const after = source.cover?.over === "namespaces" ? source.cover.after : [];
  const first = after.length > 0 && source.failures.every((failure) => failure.refused) ? after[0] : source.failures[0];

  return first === undefined ? [] : [first.message];
}

// The one message that a line gives, "the message of the answer as the cluster wrote it" in one line, once (P20):
// that of the Deployments of the providers where they are among the sources of the line, else that of its first
// source, whatever the number of sources and of namespaces that the cluster refused.
export function oneMessage(
  sources: readonly ProviderSource[],
  messagesOf: (source: ProviderSource) => string[],
): string[] {
  const deploymentsFirst = [
    ...sources.filter((source) => source.feeds === "deployments"),
    ...sources.filter((source) => source.feeds !== "deployments"),
  ];

  for (const source of deploymentsFirst) {
    const [message] = messagesOf(source);

    if (message !== undefined) return [message];
  }
  return [];
}

// A line of the details of a Cluster or of a node about the read of the providers (P20), after the notes of the model:
// its sentence, with `TIME` where the time of the read goes, the message of each answer as the cluster wrote it, and
// the time.
export interface ProvidersLine {
  readonly id: "providers:held" | "providers:not-followed" | "providers:cover";
  readonly text: string;
  readonly messages: readonly string[];
  readonly lines: readonly string[];
  readonly at: number | undefined;
}

// The lines of the details, once for all the sources of a kind of line: those that could not be read, with one
// message, those that are not followed, and those that did not cover the whole cluster, with the one refusal over the
// whole cluster that the load of the namespaces of the filter followed.
export function providersLines(providers: ProvidersObjects): ProvidersLine[] {
  const lines: ProvidersLine[] = [];
  const held = providers.sources.filter((source) => source.state === "held");
  const once = providers.sources.filter((source) => source.state === "read" && source.notFollowed);
  const partial = providers.sources.filter((source) => source.state === "read" && source.cover?.over === "namespaces");

  if (held.length > 0) {
    const refused = held.some((source) => source.failures.some((failure) => failure.refused));

    lines.push({
      id: "providers:held",
      text: `The ${nounsOf(held)} could not be read.`,
      messages: oneMessage(held, heldMessage),
      lines: refused ? [`Reading them takes list and watch on ${resourcesOf(held)}.`] : [],
      at: undefined,
    });
  }
  if (once.length > 0) {
    const { how, when, why } = readOnceWords(providers, once);

    lines.push({
      id: "providers:not-followed",
      text: `The controllers of the providers were read once, at ${TIME}${how}, and are not followed.`,
      messages: [],
      lines: [[`A change reaches them ${when}.`, ...why].join(" ")],
      at: readOnceAt({ sources: once }),
    });
  }
  if (partial.length > 0) {
    const namespaces = [
      ...new Set(partial.flatMap((source) => (source.cover?.over === "namespaces" ? source.cover.namespaces : []))),
    ];
    const after = partial.flatMap((source) => (source.cover?.over === "namespaces" ? source.cover.after : []));
    const where =
      namespaces.length === 0
        ? "in no namespace, since Freelens knows none of this cluster"
        : `in the namespace${namespaces.length === 1 ? "" : "s"} ${namespaces.join(", ")} alone`;

    lines.push({
      id: "providers:cover",
      text: `The controllers of the providers were read ${where}${after.length > 0 ? ", after a refusal over the whole cluster" : ""}: the availability of the others is not known.`,
      messages: oneMessage(partial, (source) =>
        source.cover?.over === "namespaces" ? source.cover.after.map((failure) => failure.message) : [],
      ),
      lines: [permissionLine(partial, "Reading the rest")],
      at: undefined,
    });
  }
  return lines;
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The events about one object (SPEC-0017, P3, P4, P6), as pure functions over plain data: the Events of Kubernetes that
// a read gives, and the state of that read. The section Events of the details draws what this module gives and decides
// nothing, and every word that it says is spelled here alone (DESIGN.md, "Words").
//
// An Event says when it was last seen, how many times and by whom in two shapes, that of the core group and that of
// `events.k8s.io`, which the core group returns with the older fields empty. They are read in the order of the host
// (SPEC-0017, E5), a time that is empty and a count of 0 being as good as none, so that a row says what the details of
// the host say of the same object. The message goes through `shownMessage`, which keeps back the messages that can
// repeat the kubeadm configuration of a control plane (P4; SPEC-0014, P12): no other module reads it.
//
// An event is about an object when it names its `uid`, and never by the name: an object made again under the name of a
// former one does not show the events of that one (P3).

import { parseTime } from "../parsers/time";
import { shownMessage } from "../status/shown-message";
import { parsedTimeOf } from "./cluster-details";
import { countOf, fieldsOf, groupOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";
import { EVENTS_PERMISSION, TIME } from "./read-state";

import type { KubeObjectData } from "../status/index";
import type { Time } from "./cluster-cells";
import type { Notice, ReadFailure, ReadsState } from "./read-state";

// The rows that the section draws before its button is pressed (P4).
export const NEWEST_EVENTS = 20;

// The words of the section and of the first line of the details (P4, P6).
export const EVENT_WORDS = {
  title: "Events",
  columns: { reason: "Reason", message: "Message", source: "Source", count: "Count", lastSeen: "Last seen" },
  // A value that the Event does not hold, and its tooltip.
  missing: "N/A",
  notSet: "Not set by its writer",
  subObject: (fieldPath: string) => `Sub-object: ${fieldPath}`,
  showAll: (count: number) => `Show all ${count} events`,
  showNewest: `Show the newest ${NEWEST_EVENTS}`,
  // The first line of the details, which goes on with the age of the event when it has one.
  newestWarning: (reason: string) => `Newest warning: ${reason}`,
  loading: "Reading the events",
  // With no event: for a kind about which Cluster API writes events (E8), and for any other (E9).
  noneKept:
    "No events. The cluster keeps an event for a limited time, one hour unless its administrator set another, so an object that has not changed lately usually has none.",
  noneWritten: "No events. Cluster API writes none about this kind; another controller may.",
  unread: "The events could not be read",
  notReadAgain: `The events could not be read again, at ${TIME}`,
  notFollowed: `Read at ${TIME}, not followed`,
} as const;

// One event of an object, as a row of the section shows it (P4). A value that the Event does not hold is undefined, and
// the section says so.
export interface EventRow {
  // The `uid` of the Event, or its namespace and its name.
  readonly key: string;
  readonly name: string;
  // The address of the Event in the details of the host.
  readonly selfLink: string | undefined;
  // The type as written, when it is set and is not `Normal`.
  readonly type: string | undefined;
  readonly reason: string | undefined;
  // What a view shows of the message, by `shownMessage`.
  readonly message: string | undefined;
  // The part of the object that the event is about, when it names one.
  readonly fieldPath: string | undefined;
  readonly source: string | undefined;
  readonly count: number;
  // N/A for a time that is not valid, as for every time of the project (SPEC-0003, P30).
  readonly lastSeen: Time | undefined;
}

// A text that the Event holds: an empty one is none, as Kubernetes writes some of the fields that a writer did not set.
function writtenOf(value: unknown): string | undefined {
  return textOf(value) || undefined;
}

// Whether an event is about the object with a `uid`. An event that names no `uid`, as the one that the topology writes
// about a health check that it makes (E8), is about none.
export function isAbout(event: KubeObjectData, uid: string): boolean {
  return uid !== "" && textOf(fieldsOf(fieldsOf(event)?.involvedObject)?.uid) === uid;
}

// Who wrote an event: the component with its host, or, in the newer shape, the controller with its instance.
function sourceOf(event: KubeObjectData): string | undefined {
  const fields = fieldsOf(event);
  const source = fieldsOf(fields?.source);
  const component = writtenOf(source?.component);
  const writer = component ?? writtenOf(fields?.reportingComponent);
  const where = writtenOf(component === undefined ? fields?.reportingInstance : source?.host);

  return writer === undefined || where === undefined ? writer : `${writer} ${where}`;
}

// A row with the time last seen in milliseconds, for the order; undefined for none and for one that is not valid.
interface TimedRow {
  readonly row: EventRow;
  readonly instant: number | undefined;
}

function rowOf(event: KubeObjectData): TimedRow {
  const fields = fieldsOf(event);
  const metadata = metadataOf(event);
  const series = fieldsOf(fields?.series);
  const type = writtenOf(fields?.type);
  const reason = writtenOf(fields?.reason);
  const message = writtenOf(fields?.message);
  const name = nameOf(event) ?? "";
  const lastSeen = parseTime(
    series?.lastObservedTime || fields?.lastTimestamp || fields?.firstTimestamp || fields?.eventTime,
  );

  return {
    row: {
      key: writtenOf(metadata?.uid) ?? `${namespaceOf(event) ?? ""}/${name}`,
      name,
      selfLink: writtenOf(metadata?.selfLink),
      type: type === "Normal" ? undefined : type,
      reason,
      message: message && shownMessage({ of: "event", reason }, message),
      fieldPath: writtenOf(fieldsOf(fields?.involvedObject)?.fieldPath),
      source: sourceOf(event),
      count: countOf(series?.count) || countOf(fields?.count) || 1,
      lastSeen: parsedTimeOf(lastSeen),
    },
    instant: lastSeen.state === "accepted" ? lastSeen.instant : undefined,
  };
}

// The one order of the events, in the section and in the tree: the newest first by the last time seen, those of one
// instant by the name of the Event, and those with no time, or with one that is not valid, last (P4, P10).
function newestFirst(one: TimedRow, other: TimedRow): number {
  if (one.instant === other.instant) return one.row.name.localeCompare(other.row.name);
  if (one.instant === undefined) return 1;
  if (other.instant === undefined) return -1;
  return other.instant - one.instant;
}

// The rows of the events about the object with a `uid`, in the order of `newestFirst` (P4).
export function eventRowsOf(events: readonly KubeObjectData[], uid: string): EventRow[] {
  return events
    .filter((event) => isAbout(event, uid))
    .map(rowOf)
    .sort(newestFirst)
    .map(({ row }) => row);
}

// Whether a row is one of a Warning: that is the one type that says it, and a type that is neither that nor `Normal` is
// shown in its row of the section alone (P4).
function isWarning(row: EventRow): boolean {
  return row.type === "Warning";
}

// The newest Warning among the rows of an object, for the first line of its details (P4).
export function newestWarningOf(rows: readonly EventRow[]): EventRow | undefined {
  return rows.find(isWarning);
}

// A Warning about an object, for the tree of a Cluster (P10): its reason and when it was last seen, and never its
// message, which the section of the details alone shows ("Safety").
export interface ObjectWarning {
  readonly reason: string | undefined;
  readonly lastSeen: Time | undefined;
  // The time last seen, in milliseconds, for the order; undefined for none and for one that is not valid.
  readonly instant: number | undefined;
}

// The warnings of each object that the events are about, by its `uid`: each reason once, at its newest event, the
// newest first as the rows of the section, those with no time last; no entry for an object with none (P9, P10).
export function warningsByUid(events: readonly KubeObjectData[]): ReadonlyMap<string, readonly ObjectWarning[]> {
  const rows = events.flatMap((event) => {
    // An event that names no `uid` is about none, as `isAbout` says.
    const uid = writtenOf(fieldsOf(fieldsOf(event)?.involvedObject)?.uid);

    return uid === undefined ? [] : [{ uid, ...rowOf(event) }];
  });
  const byUid = new Map<string, ObjectWarning[]>();

  for (const { uid, row, instant } of rows.filter((each) => isWarning(each.row)).sort(newestFirst)) {
    const warnings = byUid.get(uid) ?? [];

    // The newest event of a reason comes first, so that a later one of the same reason adds nothing.
    if (warnings.some((warning) => warning.reason === row.reason)) continue;
    warnings.push({ reason: row.reason, lastSeen: row.lastSeen, instant });
    byUid.set(uid, warnings);
  }
  return byUid;
}

// What the section shows of its read (P6).
export type EventsState =
  | { readonly state: "loading" }
  // The rows that the read holds, under the notice when there is one. With no row, the words of `emptyWords`; but after
  // a later read that failed the notice alone, since what the cluster holds now is not known.
  | { readonly state: "read"; readonly notice: Notice | undefined; readonly lastReadFailed: boolean }
  // The first read was refused or failed: the notice alone, and never the words of `emptyWords` (SPEC-0004, P25).
  | { readonly state: "unread"; readonly notice: Notice };

// A notice of the section: the message of each answer, and the permission for a refusal alone.
function noticeOf(
  { id, tone, title }: Pick<Notice, "id" | "tone" | "title">,
  failures: readonly ReadFailure[],
  at: number | undefined,
): Notice {
  return {
    id,
    tone,
    title,
    messages: failures.map((failure) => failure.message),
    lines: failures.some((failure) => failure.refused) ? [EVENTS_PERMISSION] : [],
    at,
  };
}

// The state of the section, from that of its read under its key, and from the refusal of its watch, which the store of
// the host tells no view (E6). The time of a list that is not followed is that of its end: the rows are as new as it, or
// newer when the watch worked before the cluster refused it.
export function eventsStateOf(reads: ReadsState, key: string, refusal: ReadFailure | undefined): EventsState {
  const { last, loadHold, refreshHold } = reads.kinds[key] ?? {};

  if (loadHold !== undefined) {
    const words = { id: "events:unread", tone: "warning", title: EVENT_WORDS.unread } as const;

    return { state: "unread", notice: noticeOf(words, loadHold.failures, undefined) };
  }
  if (last === undefined) return { state: "loading" };
  if (refreshHold !== undefined) {
    const words = { id: "events:refresh", tone: "warning", title: EVENT_WORDS.notReadAgain } as const;

    return { state: "read", notice: noticeOf(words, refreshHold.failures, refreshHold.at), lastReadFailed: true };
  }
  if (refusal !== undefined) {
    const words = { id: "events:not-followed", tone: "info", title: EVENT_WORDS.notFollowed } as const;

    return { state: "read", notice: noticeOf(words, [refusal], last.endedAt), lastReadFailed: false };
  }
  return { state: "read", notice: undefined, lastReadFailed: false };
}

// The kinds about which the controllers of Cluster API write events at v1.14.4 (E8), each with its group, since a
// provider can give its own kind the name of one of them.
const KINDS_WITH_EVENTS: ReadonlySet<string> = new Set([
  "cluster.x-k8s.io/Cluster",
  "cluster.x-k8s.io/Machine",
  "cluster.x-k8s.io/MachineSet",
  "cluster.x-k8s.io/MachineDeployment",
  "cluster.x-k8s.io/MachinePool",
  "cluster.x-k8s.io/MachineHealthCheck",
  "controlplane.cluster.x-k8s.io/KubeadmControlPlane",
]);

// What the section says of an object with no event, after a read that did not fail (P6).
export function emptyWords(object: KubeObjectData): string {
  const kind = `${groupOf(textOf(object.apiVersion) ?? "")}/${textOf(object.kind)}`;

  return KINDS_WITH_EVENTS.has(kind) ? EVENT_WORDS.noneKept : EVENT_WORDS.noneWritten;
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// "What is changing" of the overview (SPEC-0006, P9), as pure functions of the Clusters that the overview reads, each
// with the result of the model for it: one row for each activity of each Cluster other than Idle and Unknown, which
// the model never lists among its activities (SPEC-0003, "The closed sets"), with its state, its start as the project
// wrote it, its tone at the time of the evaluation, what its tooltip says of its threshold, and the part that makes
// it hold, or where the model reads it on the Cluster itself.
//
// The rows come in the order of the tones of their activities (SPEC-0003, P31): those of a warning first, Blocked before
// those past their threshold, Deleting past its own among them; then those of progress; then those whose state is
// Unknown; then those of the tone terminated, Deleting within its threshold before Paused. Within one, the oldest start
// comes first, and those whose start the project did not write last. The part shows eight rows, and counts the rest.
//
// The rows are computed for each change of the results (P12), and the tone of an activity is the one that the model
// gave at the time of its evaluation: the overview evaluates the model again at the earliest time that a result names
// (P13), which `changesNextAt` gives, so that a row that passes its threshold moves at that instant and not before.

import { movedThresholdOf, PAUSED_ANNOTATION } from "./cluster-details";
import { fieldsOf, textOf } from "./objects";
import { groupOfStatus } from "./overview-counts";
import { ACTIVITY_ORDER } from "./words";

import type {
  Activity,
  ActivityName,
  ActivityState,
  ActivityTone,
  KubeObjectData,
  ObjectIdentity,
  ObjectStatus,
} from "../status/index";
import type { Time } from "./cluster-cells";
import type { GroupWords } from "./overview-counts";

// The rows that the part shows before the button that shows in the list every Cluster that is changing (P9).
export const CHANGE_ROWS_SHOWN = 8;

// A Cluster that the overview reads, with the result of the model for it at the time of the evaluation.
export interface EvaluatedCluster {
  readonly cluster: KubeObjectData;
  readonly status: ObjectStatus;
}

// What the tooltip of the activity says (P9): the length of its threshold, which the page words as a duration of the
// host, "a warning after 10m", or the instant of the warning, where something moved it past that length; or, for an
// activity that has no threshold, Blocked, Unknown or Paused, its state and that it has none.
export type ChangeThreshold =
  | { readonly state: "threshold"; readonly seconds: number }
  | { readonly state: "moved"; readonly to: number }
  | { readonly state: "none"; readonly words: string };

// The cell Through (P9): the part that makes the activity hold, which opens the tree of the Cluster at its node; or N/A,
// with where the model reads the activity on the Cluster itself.
export type ChangeThrough =
  { readonly state: "part"; readonly part: ObjectIdentity } | { readonly state: "cluster"; readonly from: string };

export interface ChangeRow {
  // The identity of the row: the Cluster and its activity.
  readonly key: string;
  readonly cluster: { readonly name: string; readonly namespace: string };
  readonly activity: ActivityName;
  readonly state: ActivityState;
  readonly tone: ActivityTone;
  // The start of the activity as the project wrote it, for the date component of the host, N/A for a time that is not
  // valid; undefined where the project wrote none, "No start written".
  readonly since: Time | undefined;
  readonly threshold: ChangeThreshold;
  readonly through: ChangeThrough;
  // The group of P4 of its Cluster, from the result of the evaluation, so that it moves with the row as an activity
  // passes its threshold, at that instant and not before (P4, P13).
  readonly group: GroupWords;
}

export interface ChangeRows {
  // The first eight rows, in the order of P9.
  readonly rows: readonly ChangeRow[];
  // The rows that the part does not show, which the button counts; 0 with none.
  readonly more: number;
}

// The rank of a row by the tone of its activity (P9; SPEC-0003, P31): a warning first, Blocked before what is past its
// threshold; then progress; then the state Unknown; then the tone terminated, Deleting within its threshold before
// Paused, and Rollout paused last.
function rankOf(activity: Activity): number {
  switch (activity.tone) {
    case "warning":
      return activity.state === "Blocked" ? 0 : 1;
    case "progress":
      return 2;
    case "vague":
      return 3;
    case "terminated":
      return activity.name === "Deleting" ? 4 : activity.name === "Paused" ? 5 : 6;
  }
}

function instantOf(activity: Activity): number | undefined {
  return activity.since?.state === "accepted" ? activity.since.instant : undefined;
}

function timeOf(activity: Activity): Time | undefined {
  const { since } = activity;

  if (since === undefined || since.state === "absent") return undefined;
  return since.state === "accepted" ? { state: "written", text: since.text } : { state: "unavailable" };
}

// What the tooltip says of the threshold of an activity: its length, the instant at which it passes where it is later
// than that, or its state and that it has none (P9).
function thresholdOf(activity: Activity): ChangeThreshold {
  const moved = movedThresholdOf(activity);

  if (moved !== undefined) return { state: "moved", to: moved };
  if (activity.threshold !== undefined) return { state: "threshold", seconds: activity.threshold.seconds };

  const word = activity.state === "Progressing" ? activity.name : activity.state;

  return { state: "none", words: `${word}: it has no threshold` };
}

// Where the model reads an activity on the Cluster itself (P9): the condition that it names; for a Deleting that names
// none, the deletion timestamp; and for a pause read with no `Paused` condition, the field or the annotation that pauses
// the Cluster. The own Provisioning of a Cluster always names `ControlPlaneInitialized`: the model gives it only while
// that condition is `False`, and reads the activity as Unknown where the Cluster wrote none
// (`src/common/status/activity.ts`, `initializationOf`), so it needs no words of its own.
function fromWords(cluster: KubeObjectData, activity: Activity): string {
  if (activity.condition !== undefined) return `From its condition ${activity.condition.type}`;
  switch (activity.name) {
    case "Deleting":
      return "From its deletion timestamp";
    case "Paused": {
      const paused = fieldsOf(cluster.spec)?.paused === true;
      const annotations = fieldsOf(fieldsOf(cluster.metadata)?.annotations);
      const annotated = annotations !== undefined && Object.hasOwn(annotations, PAUSED_ANNOTATION);

      if (paused && annotated) return `From spec.paused and the annotation ${PAUSED_ANNOTATION}`;
      return paused ? "From spec.paused" : `From the annotation ${PAUSED_ANNOTATION}`;
    }
    default:
      return "From the Cluster";
  }
}

function throughOf(cluster: KubeObjectData, activity: Activity): ChangeThrough {
  return activity.source === undefined
    ? { state: "cluster", from: fromWords(cluster, activity) }
    : { state: "part", part: activity.source };
}

interface Ranked {
  readonly row: ChangeRow;
  readonly rank: number;
  readonly start: number | undefined;
  readonly order: number;
}

// The oldest start first within a rank, the rows with no start last; then the Cluster and the order of the activities
// of the closed set, so that the order holds from one evaluation to the next.
function compareRanked(one: Ranked, other: Ranked): number {
  if (one.rank !== other.rank) return one.rank - other.rank;
  if (one.start !== other.start) {
    if (one.start === undefined) return 1;
    if (other.start === undefined) return -1;
    return one.start - other.start;
  }
  if (one.row.cluster.namespace !== other.row.cluster.namespace) {
    return one.row.cluster.namespace < other.row.cluster.namespace ? -1 : 1;
  }
  if (one.row.cluster.name !== other.row.cluster.name) return one.row.cluster.name < other.row.cluster.name ? -1 : 1;
  return one.order - other.order;
}

// Every row of "What is changing", in the order of P9.
export function changeRowsOf(clusters: readonly EvaluatedCluster[]): ChangeRow[] {
  const ranked: Ranked[] = [];

  for (const { cluster, status } of clusters) {
    if (status.activities.state !== "read") continue;

    const metadata = fieldsOf(cluster.metadata);
    const name = textOf(metadata?.name) ?? "";
    const namespace = textOf(metadata?.namespace) ?? "";
    const group = groupOfStatus(status);

    for (const activity of status.activities.activities) {
      ranked.push({
        row: {
          key: `${namespace}/${name}:${activity.name}`,
          cluster: { name, namespace },
          activity: activity.name,
          state: activity.state,
          tone: activity.tone,
          since: timeOf(activity),
          threshold: thresholdOf(activity),
          through: throughOf(cluster, activity),
          group,
        },
        rank: rankOf(activity),
        start: instantOf(activity),
        order: ACTIVITY_ORDER.indexOf(activity.name),
      });
    }
  }
  return ranked.sort(compareRanked).map((each) => each.row);
}

// The rows that the part shows, eight, and the count of the others (P9).
export function changeRows(clusters: readonly EvaluatedCluster[]): ChangeRows {
  const rows = changeRowsOf(clusters);

  return { rows: rows.slice(0, CHANGE_ROWS_SHOWN), more: Math.max(0, rows.length - CHANGE_ROWS_SHOWN) };
}

// The earliest instant at which a result of these Clusters changes with the passing of time alone, at which the
// overview evaluates the model again (P13); undefined when none depends on time.
export function changesNextAt(clusters: readonly EvaluatedCluster[]): number | undefined {
  const instants = clusters.flatMap(({ status }) => (status.changesAt === undefined ? [] : [status.changesAt]));

  return instants.length === 0 ? undefined : Math.min(...instants);
}

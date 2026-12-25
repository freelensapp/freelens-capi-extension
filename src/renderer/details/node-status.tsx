/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The Status section of the details of a node of the tree of a Cluster (SPEC-0005, P17), as the details of a Cluster
// show theirs: the health, what it rests on and the source of its tone, the activities, the marks of freshness, the
// condition that sums the object up with its message nested, the issues, the notes of the model with the lines of the
// read of the providers after them (SPEC-0006, P20), the phase and the deprecated failure fields. The details of a
// Machine show the same section wherever they open, over the list of the page of the Machines, in the panel in the
// details of the host and in the tree of its Cluster (SPEC-0008, "The details", 2; P1), so it stands in a module of its
// own, which the details of a node and those of a Machine both render. A read of the Machines that failed is said in
// its row Freshness by the view of one Machine, as the details of a Cluster say theirs (SPEC-0004, P25), and by the
// tree in its notices alone.

import { Renderer } from "@freelensapp/extensions";
import { NOT_APPLICABLE } from "../../common/views/tree-cells";
import { MarkView, ReadOnce } from "../components/marks";
import styles from "./cluster-details.module.scss";
import {
  ActivityMarks,
  Deprecated,
  FailureRows,
  HealthMark,
  IssuesRow,
  Lines,
  Marks,
  NotesRow,
  Pending,
  ReadFailureLines,
  Since,
  ToneRow,
} from "./cluster-details-v1beta2";

import type { ReadFailureView } from "../../common/views/cluster-details";
import type { NodeActivity, NodePause, NodeStatusSection } from "../../common/views/node-details";
import type { ProvidersLine } from "../../common/views/providers";
import type { MessageLinks } from "./cluster-details-v1beta2";

const {
  Component: { DrawerItem, DrawerTitle, WithTooltip },
} = Renderer;

const PAUSE_WORDS: Readonly<Record<NodePause, string>> = {
  own: "Paused by its own annotation cluster.x-k8s.io/paused",
  cluster: "Paused by spec.paused of its Cluster, which reaches every object of it whose controller honours it",
  both: "Paused by its own annotation cluster.x-k8s.io/paused and by spec.paused of its Cluster",
};

// What the details of a node say of the read of the providers (SPEC-0006, P20): its lines, and the time of a read of
// it that the host does not follow.
export interface ProvidersOfNode {
  readonly lines: readonly ProvidersLine[];
  readonly readOnce: number | undefined;
}

function ActivityRow({ activity, links }: { activity: NodeActivity; links: MessageLinks }) {
  return (
    <div data-testid="capi-details-activity-row">
      <MarkView mark={activity.mark} data-testid="capi-details-activity" />
      <Since since={activity.since} />
      {activity.source === undefined ? null : (
        <span>{` from ${activity.source.kind ?? ""} ${activity.source.name ?? ""}`}</span>
      )}
      {activity.pause === undefined ? null : <div data-testid="capi-details-pause">{PAUSE_WORDS[activity.pause]}</div>}
      {activity.stage === undefined ? null : (
        <div data-testid="capi-details-stage">
          {"Stage: "}
          {activity.stage.reason ?? "N/A"}
          <Lines lines={activity.stage.lines} links={links} />
        </div>
      )}
    </div>
  );
}

// The status of the node, as the details of a Cluster show theirs (P17), with the lines of the read of the providers
// after its notes and the time of a read of them that is not followed (SPEC-0006, P20).
export function NodeStatusView({
  status,
  links,
  providers,
  reads = [],
  testId = "capi-node-section-status",
}: {
  status: NodeStatusSection;
  links: MessageLinks;
  providers: ProvidersOfNode;
  // The reads of its kind that failed, for a view with no notice of its own above it.
  reads?: readonly ReadFailureView[];
  // The test id of the section: that of a node of the tree, or that of the Status of the details of a Machine.
  testId?: string;
}) {
  const { health, summary } = status;

  return (
    <div data-testid={testId}>
      <DrawerTitle>Status</DrawerTitle>
      <DrawerItem name="Health">
        {status.pending ? (
          <Pending />
        ) : (
          <Marks>
            <HealthMark cell={health} testId="capi-details-health" />
            {health.stale.length === 0 ? null : (
              <MarkView mark={{ word: "stale", tone: "vague" }} data-testid="capi-details-health-stale" />
            )}
          </Marks>
        )}
      </DrawerItem>
      {status.pending ? null : (
        <DrawerItem name="Rests on" data-testid="capi-details-rests-on">
          {status.restsOn.text}
        </DrawerItem>
      )}
      {status.pending ? null : <ToneRow status={status} />}
      <DrawerItem name="Activities">
        {status.pending ? (
          <Pending />
        ) : status.activities.length === 0 && status.otherActivities.length === 0 ? (
          // A kind with no status that is not deleting has no activity, and neither Idle nor Unknown (SPEC-0003, P16):
          // N/A, with why in its tooltip, as its cell Activity in the tree (P9), never an empty row.
          <WithTooltip tooltip={NOT_APPLICABLE.status} expandable={false} data-testid="capi-details-no-activity">
            N/A
          </WithTooltip>
        ) : (
          <div className={styles.activities}>
            {status.activities.map((activity) => (
              <ActivityRow key={activity.name} activity={activity} links={links} />
            ))}
            {status.otherActivities.length === 0 ? null : (
              <ActivityMarks cell={{ marks: status.otherActivities, sort: 0 }} testId="capi-details-activity" />
            )}
          </div>
        )}
      </DrawerItem>
      {status.pending || (health.stale.length === 0 && reads.length === 0) ? null : (
        <DrawerItem name="Freshness" data-testid="capi-details-freshness">
          {health.stale.map((cause) => (
            <div key={cause.cause} data-testid="capi-details-stale">
              <MarkView mark={{ word: "stale", tone: "vague" }} />
              {` ${cause.cause}`}
              {cause.detail === undefined ? "" : `, ${cause.detail}`}
              <Since since={cause.since} lasting />
              <ReadOnce at={cause.cause === "Controller not available" ? providers.readOnce : undefined} />
            </div>
          ))}
          {reads.map((view) => (
            <ReadFailureLines key={view.descriptor.kind} view={view} />
          ))}
        </DrawerItem>
      )}
      {summary === undefined ? null : (
        <DrawerItem name="Summary" data-testid="capi-details-summary">
          <div>
            {`${summary.type}: ${summary.status ?? "N/A"}, ${summary.reason ?? "N/A"}`}
            <Since since={summary.since} />
          </div>
          <Lines lines={summary.lines} links={links} />
        </DrawerItem>
      )}
      {status.pending ? null : <IssuesRow issues={status.issues} />}
      {status.pending ? null : <NotesRow notes={status.notes} lines={providers.lines} />}
      {status.phase === undefined ? null : (
        <DrawerItem name="Phase" data-testid="capi-details-phase">
          {status.phase.written}
          {status.phase.deprecated ? <Deprecated /> : null}
          {/* The instant at which the phase of a Machine last changed (SPEC-0008, "The details", 2). */}
          <Since since={status.phase.since} />
          {status.phase.remark === undefined ? null : <p className={styles.remark}>{status.phase.remark}</p>}
        </DrawerItem>
      )}
      <FailureRows failure={status.failure} />
    </div>
  );
}

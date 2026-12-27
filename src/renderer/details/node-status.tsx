/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The Status section of the details of a node of the tree of a Cluster (SPEC-0005, P17), as the details of a Cluster
// show theirs: the health, what it rests on and the source of its tone, the activities, the marks of freshness, the
// condition that sums the object up with its message nested, the issues, the notes of the model with the lines of the
// read of the providers after them (SPEC-0006, P20), the deprecated conditions of a MachinePool that are `False`
// (SPEC-0010, P15), the phase and the deprecated failure fields. The details of a Machine show the same section
// wherever they open, over the list of the page of the Machines, in the panel in the details of the host and in the
// tree of its Cluster (SPEC-0008, "The details", 2; P1), and in the same three places those of a MachineDeployment and
// of a MachineSet (SPEC-0009, "The details", 2; P7), of a MachinePool (SPEC-0010, "The details", 2; P1), of a
// KubeadmControlPlane (SPEC-0011, P5, P15), of a ClusterClass (SPEC-0012, P7) and of a ClusterResourceSet, whose issues
// are counted and whose last failure has a row (SPEC-0014, P6), some of them with the message of each of their
// activities; so it stands in a module of its own, which the details of a node and those of these kinds
// render.
// A read of the kind of the object that failed is said in its row Freshness by the view of one object of these kinds,
// as the details of a Cluster say theirs (SPEC-0004, P25), and by the tree in its notices alone.

import { Renderer } from "@freelensapp/extensions";
import { NOT_APPLICABLE } from "../../common/views/tree-cells";
import { ADD_ON_DETAIL_WORDS } from "../../common/views/words";
import { MarkView, ReadOnce, TopologiesHeld } from "../components/marks";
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
  ProviderDoor,
  ReadFailureLines,
  Since,
  ToneRow,
} from "./cluster-details-v1beta2";
import { Age } from "./reference-sections";

import type { ReactNode } from "react";

import type { ConditionView, ReadFailureView } from "../../common/views/cluster-details";
import type { NodeActivity, NodePause, NodeStatusSection } from "../../common/views/node-details";
import type { ProvidersLine } from "../../common/views/providers";
import type { WordsCell } from "../../common/views/tree-cells";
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
// it that is not followed.
export interface ProvidersOfNode {
  readonly lines: readonly ProvidersLine[];
  readonly readOnce: number | undefined;
}

// One activity of an object, with its start, and what holds it.
export function ActivityRow({ activity, links }: { activity: NodeActivity; links: MessageLinks }) {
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
      {/* What the view says of the activity, and the message of its condition, for a KubeadmControlPlane, for a
          MachineDeployment and for a MachineSet (SPEC-0011 and SPEC-0009, "The details", 2). */}
      {activity.remark === undefined ? null : (
        <p className={styles.remark} data-testid="capi-details-activity-remark">
          {activity.remark}
        </p>
      )}
      {activity.lines === undefined || activity.lines.length === 0 ? null : (
        <div data-testid="capi-details-activity-message">
          <Lines lines={activity.lines} links={links} />
        </div>
      )}
    </div>
  );
}

// What the health rests on: its words, or N/A with why in its tooltip; and, while the read of what the counters of a
// MachinePool count is pending, the spinner of the host in the place of their word, between the numbers and
// "available", or of the whole sentence of its note (SPEC-0010, P4).
function RestsOn({ cell: { text, tooltip, pending } }: { cell: WordsCell }) {
  if (pending !== undefined) {
    return (
      <>
        {pending.before === "" ? null : `${pending.before} `}
        <Pending />
        {pending.after === "" ? null : ` ${pending.after}`}
      </>
    );
  }
  if (text !== "N/A" || tooltip.length === 0) return <>{text}</>;
  return (
    <WithTooltip tooltip={tooltip.map((line) => <div key={line.text}>{line.text}</div>)} expandable={false}>
      {text}
    </WithTooltip>
  );
}

// The first note of the model, that a MachinePool has no Machines, while it waits for the read that gives its words: the
// spinner of the host in its place, before the other notes, in their row (SPEC-0010, P4).
function PendingNote() {
  return (
    <div data-testid="capi-details-note-pending">
      <Pending />
    </div>
  );
}

// A condition of the deprecated status of a MachinePool that is `False`, with its status, its reason and its message as
// written and the label "deprecated", and no weight, since nothing weighs it (SPEC-0010, P15; SPEC-0001, A5).
function DeprecatedConditionRow({ view, links }: { view: ConditionView; links: MessageLinks }) {
  const { condition } = view;

  return (
    <DrawerItem
      name={condition.type}
      className={styles.condition}
      data-testid={`capi-details-deprecated-${condition.type}`}
    >
      {`${condition.status ?? "N/A"}, ${condition.reason ?? "N/A"}`}
      <Deprecated />
      <Since since={view.since} />
      <Lines lines={view.lines} links={links} />
    </DrawerItem>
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
  renderMachine,
}: {
  status: NodeStatusSection;
  links: MessageLinks;
  providers: ProvidersOfNode;
  // The reads of its kind that failed, for a view with no notice of its own above it.
  reads?: readonly ReadFailureView[];
  // The test id of the section: that of a node of the tree, or that of the Status of the details of a Machine, of a
  // MachinePool, of a MachineDeployment or of a MachineSet.
  testId?: string;
  // How the name of a Machine among the issues is drawn, a button that opens it for a MachinePool (SPEC-0010, P9); with
  // none, the name is text.
  renderMachine?: (name: string) => ReactNode;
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
          <RestsOn cell={status.restsOn} />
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
              <TopologiesHeld held={cause.topologiesHeld} />
              {/* The one link of a node that opens a page: a provider is no node of a tree (SPEC-0016, P14). */}
              <ProviderDoor provider={cause.provider} openProvider={links.openProvider} />
              {/* What follows from it for the checks of a KubeadmControlPlane (SPEC-0011, "The details", 2; fact 7). */}
              {cause.cause === "Workload cluster unreachable" && status.unreachable !== undefined ? (
                <p className={styles.remark} data-testid="capi-details-unreachable">
                  {status.unreachable}
                </p>
              ) : null}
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
      {/* The issues of a ClusterResourceSet, one for each resource and Cluster, counted in the place of their lines
          (SPEC-0014, "The details of a ClusterResourceSet", 2); an issue of another form keeps its line. */}
      {status.pending || status.issuesCounted === undefined ? null : (
        <DrawerItem name="Issues" data-testid="capi-details-issues-counted">
          {status.issuesCounted}
        </DrawerItem>
      )}
      {status.pending ? null : (
        <IssuesRow
          issues={
            status.issuesCounted === undefined
              ? status.issues
              : status.issues.filter((issue) => issue.form !== "resource")
          }
          renderMachine={renderMachine}
        />
      )}
      {/* The last failure that the project reported of a ClusterResourceSet, which may be older than its state
          (SPEC-0014, P6). */}
      {status.pending || status.lastFailure === undefined ? null : (
        <DrawerItem name="Last failure" data-testid="capi-details-last-failure">
          <div>{status.lastFailure.words}</div>
          {status.lastFailure.since === undefined ? null : (
            <div>
              {`${ADD_ON_DETAIL_WORDS.failureReported} `}
              <Age since={status.lastFailure.since} />
            </div>
          )}
          <p className={styles.remark}>{ADD_ON_DETAIL_WORDS.failureLogs}</p>
        </DrawerItem>
      )}
      {status.pending ? null : (
        <NotesRow
          notes={status.notes}
          lines={providers.lines}
          waiting={status.notePending === undefined ? undefined : <PendingNote />}
        />
      )}
      {(status.deprecatedConditions ?? []).map((view) => (
        <DeprecatedConditionRow key={view.condition.type} view={view} links={links} />
      ))}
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

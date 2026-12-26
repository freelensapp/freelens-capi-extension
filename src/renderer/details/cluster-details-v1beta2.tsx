/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a Cluster at v1beta2 (SPEC-0004, "The details", P15 to P18, P27, P31, P32), in two places:
//
// - the details of the extension, which a row of the page opens: the `Drawer` of the host that the page renders over
//   its list, with the metadata of the host first, the owners as text and the namespace as the namespace badge (P32);
// - the panel in the details of the host, registered with `kubeObjectDetailItems` at priority 250, after the metadata
//   of the host, without them, and without the events, which the host lists there itself (P16; SPEC-0017, P7).
//
// Both show the same content, each section hidden when it has nothing to show and inside an error boundary of its own:
// the row Tree, Status, Control plane, Workers, Infrastructure, Topology, Network and Conditions. Around them the
// details of the extension, and not the panel, have the line of the newest Warning and the section Events (SPEC-0017,
// P1). Every mark of state comes from the status model (SPEC-0003), through the pure functions of
// `src/common/views/cluster-details.ts`. The same content is the details of the root of the tree of a Cluster, with no
// row Tree, since the tree is under them (SPEC-0005, P3, P17).
//
// A view of one Cluster takes its Cluster and its context from the stores of the page when the page reads the
// namespace of the Cluster, and otherwise reads both through stores of its own (P31). It shows its Cluster from those
// stores, and not the object that the host hands the panel, which follows only while a subscription of the host covers
// its namespace. It evaluates the model with the time of each render, and again at the earliest time that a result
// names.
//
// A reference to an object of Cluster API of the Cluster opens the tree of the Cluster at its node, with its details
// (SPEC-0005, P3, P5): the row Tree opens it at its root, and the KubeadmControlPlane, the MachineDeployments, the
// MachinePools, the MachineSets and the worker Machines among the parts, the ClusterClass, and a name in a message that
// names an object of Cluster API of the Cluster that the view read open it at their node; never the details of the
// host, whose menu SPEC-0001, A7 keeps away. An object of a provider that the view read is a link to the details of the
// host, at the version of its contract, which open over the details of the extension. The metadata of the details of
// the extension leave the annotations out of those of the host, and show them in a row of their own, every one but the
// one that `kubectl apply` writes, whose presence alone they say; the topology names its variables, never their values
// (SPEC-0005, P20).
//
// The kinds that have a page of their own have a door to it, with the filter by the Cluster, in the row List: that of
// the Machines in the Control plane and in the Workers (SPEC-0008, P2), and after it, in the Workers, those of the
// MachineDeployments and of the MachinePools (SPEC-0009, P5; SPEC-0010, "The page and its sidebar entry"). The details
// of the root of the tree have no such row: the tree shows the objects of its Cluster itself.

import { Common, Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import React, { useEffect, useState } from "react";
import { annotationsOf } from "../../common/views/annotations";
import { countIn } from "../../common/views/cluster-cells";
import {
  clusterDetailsOf,
  readFailuresOf,
  subjectTarget,
  UNREAD_WORDS,
  weightTone,
} from "../../common/views/cluster-details";
import { CLUSTERS_PERMISSION, clusterViewOf } from "../../common/views/cluster-view";
import { clusterPartsOf, StatusMemo } from "../../common/views/context";
import { detailsAddressOf } from "../../common/views/details-address";
import { nameOf, namespaceOf, versionOf } from "../../common/views/objects";
import { providersLines } from "../../common/views/providers";
import { TIME } from "../../common/views/read-state";
import { TENANT_KIND, tenantWords } from "../../common/views/tenant";
import { Duration, Instant, MarkNote, MarkView, ReadOnce } from "../components/marks";
import { CLUSTER_VIEW_KINDS, ClusterNamespaceRead } from "../reads/cluster-namespace-read";
import { mountedPageSource, readsNamespace } from "../reads/cluster-source";
import { providersObjects } from "../reads/providers-read";
import styles from "./cluster-details.module.scss";
import { ObjectEvents } from "./events-section";

import type { ComponentProps, ReactNode } from "react";

import type { ClusterObject, KubeObjectData, ObjectStatus } from "../../common/status/index";
import type { ShownAnnotations } from "../../common/views/annotations";
import type { ActivityCell, CountedUnit, HealthCell, Time, Tone } from "../../common/views/cluster-cells";
import type {
  Answer,
  ClusterDetails,
  ConditionView,
  ControlPlaneSection,
  Counter,
  InfrastructureSection,
  ListDoor,
  ListPage,
  MachinesLink,
  MessageLineView,
  NetworkSection,
  PartRow,
  ReadFailureView,
  ReferenceView,
  StatusSection,
  SubjectTarget,
  ToneSource,
  TopologySection,
  VersionCount,
  WorkersSection,
} from "../../common/views/cluster-details";
import type { ClusterViewState, Holds } from "../../common/views/cluster-view";
import type { ClusterParts } from "../../common/views/context";
import type { OwnerAddress } from "../../common/views/owner-address";
import type { ProvidersLine } from "../../common/views/providers";
import type { TenantRow } from "../../common/views/tenant";
import type { Cluster } from "../api/cluster/cluster-v1beta2";
import type { ClusterSource } from "../reads/cluster-source";

const {
  Component: {
    Badge,
    DrawerItem,
    DrawerTitle,
    ErrorBoundary,
    KubeObjectMeta,
    LocaleDate,
    MaybeLink,
    NamespaceSelectBadge,
    Spinner,
    Table,
    TableCell,
    TableHead,
    TableRow,
    WithTooltip,
  },
  Navigation,
} = Renderer;

// The fields of the metadata that the host renders, in its order (kube-object-meta.tsx, at v2.2.0). The details of
// the extension render them in three parts, each with `hideFields` that leaves out every other field, so
// that the namespace, as the namespace badge, and the owners, as text, take the places that the host gives them,
// after the name and after the finalizers, in rows of their own (P32). The three that the host hides by default, which
// the prop replaces, stay hidden.
const META_FIELDS = [
  "creationTimestamp",
  "deletionTimestamp",
  "name",
  "namespace",
  "uid",
  "selfLink",
  "resourceVersion",
  "labels",
  "annotations",
  "finalizers",
  "ownerReferences",
  "managedFields",
] as const satisfies readonly Renderer.K8sApi.KubeMetaField[];

export type MetaField = (typeof META_FIELDS)[number];

export function HostMeta({ object, shown }: { object: Renderer.K8sApi.KubeObject; shown: readonly MetaField[] }) {
  return <KubeObjectMeta object={object} hideFields={META_FIELDS.filter((field) => !shown.includes(field))} />;
}

// The marks of a row of the details, side by side; unlike a cell of the list, a row of the details may take two lines.
export function Marks({ children }: { children: ReactNode }) {
  return <span className={styles.marks}>{children}</span>;
}

// What the view of one Cluster needs of the place that shows it.
export interface ViewHost {
  // Opens the details of another Cluster, through the parameter of the page (P6).
  readonly openCluster: (namespace: string, name: string) => void;
  // Opens the tree of a Cluster, at a node with its details when one is named, by the address of the page of the tree
  // (SPEC-0005, P2, P3, P5); inside the page of the tree, a node of its Cluster is selected there, with no navigation.
  readonly openTree: (namespace: string, name: string, node?: string) => void;
  // Opens the details of a Machine on the page of the Machines, and those of a MachinePool on the page of the
  // MachinePools, through their parameter `details` (SPEC-0008, "Changes to the approved specs"; SPEC-0010, P14;
  // SPEC-0004, P6).
  readonly openMachine: (namespace: string, name: string) => void;
  readonly openMachinePool: (namespace: string, name: string) => void;
  // Opens the page of a kind with the filter by a Cluster, through its parameter `cluster` (SPEC-0008, P2; SPEC-0009,
  // P5; SPEC-0010, "The page and its sidebar entry").
  readonly openList: (page: ListPage, namespace: string, cluster: string) => void;
  // Opens the page of the Machines with the filter by their owner, through its parameter `owner`, alone (SPEC-0009,
  // P10; SPEC-0010, P3, P9).
  readonly openOwnedMachines: (owner: OwnerAddress) => void;
}

// What a panel in the details of the host gives its view, out of its props, which hold those of the host too.
export function viewHostOf({
  openCluster,
  openTree,
  openMachine,
  openMachinePool,
  openList,
  openOwnedMachines,
}: ViewHost): ViewHost {
  return { openCluster, openTree, openMachine, openMachinePool, openList, openOwnedMachines };
}

// What a button of the details opens, which it says in its attribute `data-capi-opens`, as the name of a row of the
// page of the Clusters says its Cluster in `data-capi-cluster` (SPEC-0007, P10): the details of a Cluster, with their
// address, a node of the tree, with its id, the tree of a Cluster, with the address of the Cluster, the details of a
// Machine on the page of the Machines or of a MachinePool on the page of the MachinePools, with their address, the
// page of a kind with the filter by a Cluster, with the address of the Cluster (SPEC-0008, P2; SPEC-0009, P5, P10), the
// page of the Machines with the filter by their owner, with the address of the owner (SPEC-0009, P10; SPEC-0010, "The
// pass of SPEC-0007"), or the page of the Clusters. It changes nothing that the view shows; the walk of the pass reads
// it to tell a reference from any other control, and to know what the reference should open.
export type Opens =
  | `cluster:${string}`
  | `node:${string}`
  | `tree:${string}`
  | `machine:${string}`
  | `machine-pool:${string}`
  | `${ListPage}:${string}`
  | `owner:${string}`
  | "page";

// A button of the details that opens something of the extension: underlined, as the links of the details are, and a
// click on it stops at it, so that what holds it does not handle it as well. A button whose words say too little alone
// takes a label, which holds those words.
export function TextButton({
  onOpen,
  opens,
  children,
  testId,
  label,
}: {
  onOpen: () => void;
  opens: Opens;
  children: ReactNode;
  testId?: string;
  label?: string;
}) {
  return (
    <button
      type="button"
      className={styles.textButton}
      data-testid={testId}
      data-capi-opens={opens}
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        onOpen();
      }}
    >
      {children}
    </button>
  );
}

// What the names of the subjects of a message open, and how: the details of another Cluster, a node of the tree, or the
// details of the host of an object of a provider (P18; SPEC-0005, P5). A view that is not the tree also says how it
// opens the details of a Machine on the page of the Machines (SPEC-0008, "Changes to the approved specs"); with none,
// a Machine named in a message opens its node, as the tree keeps it. The view of one MachinePool says how it opens the
// details of a pool on the page of its kind (SPEC-0010, P14).
export interface MessageLinks {
  readonly target: (kind: string, name: string) => SubjectTarget;
  readonly openCluster: (namespace: string, name: string) => void;
  readonly openNode: (node: string) => void;
  readonly openMachine?: (namespace: string, name: string) => void;
  readonly openMachinePool?: (namespace: string, name: string) => void;
}

// The lines of a message as the project wrote them, each with its bullet, nested as the parser gives them, and the
// names of a subject as P18 shows them (SPEC-0003, P27).
export function Lines({ lines, links }: { lines: readonly MessageLineView[]; links: MessageLinks }) {
  if (lines.length === 0) return null;
  return (
    <ul className={styles.lines}>
      {lines.map((line, index) => (
        <li key={`${index}-${line.text}`}>
          <Line line={line} links={links} />
          <Lines lines={line.children} links={links} />
        </li>
      ))}
    </ul>
  );
}

function SubjectName({ kind, name, links }: { kind: string; name: string; links: MessageLinks }) {
  const target = links.target(kind, name);

  switch (target.form) {
    case "cluster":
      return (
        <TextButton
          onOpen={() => links.openCluster(target.namespace, target.name)}
          opens={`cluster:${detailsAddressOf(target.namespace, target.name)}`}
        >
          {name}
        </TextButton>
      );
    case "machine": {
      const { openMachine } = links;

      // The details of the Machine on its page, where the view gives the way to them, else its node (SPEC-0008,
      // "Changes to the approved specs"; SPEC-0005, P5).
      return openMachine === undefined ? (
        <TextButton onOpen={() => links.openNode(target.node)} opens={`node:${target.node}`}>
          {name}
        </TextButton>
      ) : (
        <TextButton
          onOpen={() => openMachine(target.namespace, target.name)}
          opens={`machine:${detailsAddressOf(target.namespace, target.name)}`}
        >
          {name}
        </TextButton>
      );
    }
    case "machine-pool": {
      const { openMachinePool } = links;

      return openMachinePool === undefined ? (
        name
      ) : (
        <TextButton
          onOpen={() => openMachinePool(target.namespace, target.name)}
          opens={`machine-pool:${detailsAddressOf(target.namespace, target.name)}`}
        >
          {name}
        </TextButton>
      );
    }
    case "tree":
      return (
        <TextButton onOpen={() => links.openNode(target.node)} opens={`node:${target.node}`}>
          {name}
        </TextButton>
      );
    case "host":
      return (
        <MaybeLink to={Navigation.getDetailsUrl(target.selfLink)} onClick={(event) => event.stopPropagation()}>
          {name}
        </MaybeLink>
      );
    case "text":
      return <>{name}</>;
  }
}

function Line({ line, links }: { line: MessageLineView; links: MessageLinks }) {
  const bullet = line.bullet ? "* " : "";
  const { subject } = line;

  if (subject === undefined) return <span data-testid="capi-details-line">{`${bullet}${line.text}`}</span>;

  // The subject, `<Kind> <names>` and what follows the names in it, then the rest of the line, as written.
  const names = subject.names.join(", ");
  const afterNames = line.text.slice(subject.kind.length + 1 + names.length, subject.length);

  return (
    <span data-testid="capi-details-line">
      {`${bullet}${subject.kind} `}
      {subject.names.map((name, index) => (
        <React.Fragment key={name}>
          {index === 0 ? "" : ", "}
          <SubjectName kind={subject.kind} name={name} links={links} />
        </React.Fragment>
      ))}
      {afterNames}
      {line.text.slice(subject.length)}
    </span>
  );
}

// When something began, as an instant, and as a duration too for a mark of freshness (SPEC-0003, "Freshness").
export function Since({ since, lasting = false }: { since: Time | undefined; lasting?: boolean }) {
  if (since === undefined) return null;
  return (
    <span className={styles.since} data-testid="capi-details-since">
      {" since "}
      <Instant since={since} />
      {lasting ? (
        <>
          {", "}
          <Duration since={since} />
        </>
      ) : null}
    </span>
  );
}

export function Deprecated() {
  return <Badge small className={styles.label} label="deprecated" />;
}

export function Pending() {
  return <Spinner data-testid="capi-details-spinner" />;
}

export function HealthMark({ cell, testId }: { cell: HealthCell; testId: string }) {
  if (cell.mark === undefined) {
    return (
      <WithTooltip
        tooltip={cell.none === "deleting" ? "No health: it is deleting" : "No health: its kind has no status"}
        expandable={false}
        data-testid={testId}
      >
        N/A
      </WithTooltip>
    );
  }
  return <MarkView mark={cell.mark} data-testid={testId} />;
}

export function ActivityMarks({ cell, testId }: { cell: ActivityCell; testId: string }) {
  return (
    <Marks>
      {cell.marks.map((mark, index) => (
        <MarkView key={`${mark.word}-${index}`} mark={mark} data-testid={testId} />
      ))}
    </Marks>
  );
}

// The duration of a threshold, in the compact form of the host.
function threshold(seconds: number): string {
  return Common.Util.formatDuration(seconds * 1000);
}

// What a read that failed says (P25): that the kind could not be read, after a load that failed, and that it could not
// be read again, after a refresh that failed, an event of the past with its time.
function HoldWords({ noun, load, refresh }: { noun: string } & Holds) {
  return (
    <div>
      {load === undefined ? null : `The ${noun} could not be read`}
      {refresh === undefined ? null : (
        <>
          {load === undefined ? `The ${noun} could not be read again, at ` : ", and could not be read again at "}
          <LocaleDate date={new Date(refresh.at)} />
        </>
      )}
    </div>
  );
}

// The message of each answer, as the cluster wrote it, and the permission that a refusal takes.
function FailureMessages({ holds, permission }: { holds: Holds; permission: string }) {
  const failures = [...(holds.load?.failures ?? []), ...(holds.refresh?.failures ?? [])];

  return (
    <>
      {failures.map((failure, index) => (
        <p key={`failure-${index}`} className={styles.message}>
          {failure.message}
        </p>
      ))}
      {failures.some((failure) => failure.refused) ? <p>{`Reading them takes ${permission}.`}</p> : null}
    </>
  );
}

// A read of the namespace of the Cluster, of the Machine or of the MachinePool that failed (P25).
export function ReadFailureLines({ view }: { view: ReadFailureView }) {
  const { descriptor } = view;

  return (
    <div className={styles.failure} data-testid="capi-details-read-failure">
      <HoldWords noun={descriptor.noun} load={view.load} refresh={view.refresh} />
      <FailureMessages
        holds={view}
        permission={`get, list and watch on ${descriptor.resource} of ${descriptor.group}`}
      />
    </div>
  );
}

const PAUSE_WORDS = {
  "spec.paused": "Paused by spec.paused, which reaches the Cluster and every object of it",
  annotation: "Paused by the annotation cluster.x-k8s.io/paused, which reaches the Cluster alone",
  both: "Paused by spec.paused, which reaches the Cluster and every object of it, and by the annotation cluster.x-k8s.io/paused",
} as const;

export function ToneRow({ status }: { status: { readonly toneSource: ToneSource | undefined } }) {
  const source = status.toneSource;

  if (source === undefined) return null;

  // The object that the activity is on: the one that makes it hold, else the one that holds it.
  const on = source.activity.source ?? source.heldBy;
  const holder = on.kind === undefined ? "" : ` of ${on.kind} ${on.name ?? ""}`;
  const limit =
    source.seconds === undefined
      ? ", whose start the project did not write, which counts as past its threshold"
      : source.tone === "progress"
        ? `: a warning after ${threshold(source.seconds)}`
        : `: past its threshold of ${threshold(source.seconds)}`;

  return (
    <DrawerItem name="Tone" data-testid="capi-details-tone">
      {source.tone === "progress" ? "In the tone of progress" : "In the tone of a warning"}
      {`, set by ${source.activity.name}${holder}${limit}`}
      {source.tone === "progress" && source.passesAt !== undefined ? (
        <>
          {", at "}
          <LocaleDate date={new Date(source.passesAt)} />
        </>
      ) : null}
    </DrawerItem>
  );
}

// The issues of a health: a condition with its reason, a MachinePool with its health, a Machine with its condition, or
// a resource of a ClusterResourceSet with its state. A view whose issues are Machines that it opens gives how it draws
// the name of one, a button that opens its details (SPEC-0010, P9); with none, the name is text.
export function IssuesRow({
  issues,
  renderMachine,
}: {
  issues: StatusSection["issues"];
  renderMachine?: (name: string) => ReactNode;
}) {
  if (issues.length === 0) return null;
  return (
    <DrawerItem name="Issues" data-testid="capi-details-issues">
      {issues.map((issue, index) => (
        <div key={`issue-${index}`} data-testid="capi-details-issue">
          {issue.form === "condition" ? (
            `${issue.type}: ${issue.condition?.status ?? "not written"}${issue.condition?.reason === undefined ? "" : `, ${issue.condition.reason}`}`
          ) : issue.form === "machine-pool" ? (
            `MachinePool ${issue.name ?? ""}: ${issue.health}`
          ) : issue.form === "machine" ? (
            <>
              {"Machine "}
              {issue.name === undefined || renderMachine === undefined ? (issue.name ?? "") : renderMachine(issue.name)}
              {`: ${issue.condition.type} ${issue.condition.status ?? ""}`}
            </>
          ) : (
            `${issue.kind} ${issue.name}: ${issue.state}`
          )}
        </div>
      ))}
    </DrawerItem>
  );
}

// A line of the read of the providers, after the notes (SPEC-0006, P20): its sentence, the time of a read that is not
// followed in the date component of the host, the message of each answer as the cluster wrote it, and the permission.
function ProvidersLineView({ line }: { line: ProvidersLine }) {
  const [before, after] = line.text.split(TIME);

  return (
    <div className={styles.note} data-testid={`capi-details-${line.id.replace(":", "-")}`}>
      <p>
        {after === undefined ? (
          line.text
        ) : (
          <>
            {before}
            {line.at === undefined ? null : <LocaleDate date={new Date(line.at)} />}
            {after}
          </>
        )}
      </p>
      {line.messages.map((message, index) => (
        <p key={`message-${index}`} className={styles.message}>
          {message}
        </p>
      ))}
      {line.lines.map((text) => (
        <p key={text}>{text}</p>
      ))}
    </div>
  );
}

// The notes of the model, and after them the lines of the read of the providers, once (SPEC-0006, P20), in one row,
// which begins with what stands in the place of a note that waits for a read of its view, when one does.
export function NotesRow({
  notes,
  lines = [],
  waiting,
}: {
  notes: readonly string[];
  lines?: readonly ProvidersLine[];
  waiting?: ReactNode;
}) {
  if (notes.length === 0 && lines.length === 0 && waiting === undefined) return null;
  return (
    <DrawerItem name="Notes" data-testid="capi-details-notes">
      {waiting}
      {notes.map((note) => (
        <p key={note} className={styles.note}>
          {note}
        </p>
      ))}
      {lines.map((line) => (
        <ProvidersLineView key={line.id} line={line} />
      ))}
    </DrawerItem>
  );
}

// The failure fields of the deprecated status, with their label (SPEC-0001, A5).
export function FailureRows({ failure }: { failure: StatusSection["failure"] }) {
  return (
    <>
      {failure?.reason === undefined ? null : (
        <DrawerItem name="Failure reason" data-testid="capi-details-failure-reason">
          {failure.reason}
          <Deprecated />
        </DrawerItem>
      )}
      {failure?.message === undefined ? null : (
        <DrawerItem name="Failure message" data-testid="capi-details-failure-message">
          <span className={styles.message}>{failure.message}</span>
          <Deprecated />
        </DrawerItem>
      )}
    </>
  );
}

function StatusView({
  details,
  links,
  providers,
}: {
  details: ClusterDetails;
  links: MessageLinks;
  providers: readonly ProvidersLine[];
}) {
  const status = details.status;
  const { health, summary } = status;

  return (
    <div data-testid="capi-details-section-status">
      <DrawerTitle>Status</DrawerTitle>
      <DrawerItem name="Health">
        {details.pending ? (
          <Pending />
        ) : (
          <Marks>
            <HealthMark cell={health} testId="capi-details-health" />
            {/* The mark of freshness next to the health, as in the list; its causes are in the row of freshness. */}
            {health.stale.length === 0 ? null : (
              <MarkView mark={{ word: "stale", tone: "vague" }} data-testid="capi-details-health-stale" />
            )}
            {health.poolsUnknown === 0 ? null : (
              <MarkNote>
                {health.poolsUnknown === 1 ? "1 MachinePool" : `${health.poolsUnknown} MachinePools`} of unknown health
              </MarkNote>
            )}
          </Marks>
        )}
      </DrawerItem>
      {status.restsOnType === undefined ? null : (
        <DrawerItem name="Rests on" data-testid="capi-details-rests-on">
          {status.restsOn === undefined
            ? `${status.restsOnType}, not written yet`
            : `${status.restsOnType}: ${status.restsOn.status ?? "N/A"}`}
        </DrawerItem>
      )}
      {details.pending ? null : <ToneRow status={status} />}
      <DrawerItem name="Activities">
        {details.pending ? (
          <Pending />
        ) : (
          <div className={styles.activities}>
            {status.activities.map((view) => (
              <div key={view.activity.name} data-testid="capi-details-activity-row">
                <MarkView mark={view.mark} data-testid="capi-details-activity" />
                <Since since={view.since} />
                {view.source === undefined ? null : (
                  <span>{` from ${view.source.kind ?? ""} ${view.source.name ?? ""}`}</span>
                )}
                {view.pause === undefined ? null : (
                  <div data-testid="capi-details-pause">{PAUSE_WORDS[view.pause]}</div>
                )}
                {view.stage === undefined ? null : (
                  <div data-testid="capi-details-stage">
                    {view.activity.name === "Deleting" ? "Stage: " : "TopologyReconciled: "}
                    {view.stage.reason ?? "N/A"}
                    <Lines lines={view.stage.lines} links={links} />
                  </div>
                )}
              </div>
            ))}
            {status.otherActivities.length === 0 ? null : (
              <Marks>
                {status.otherActivities.map((mark) => (
                  <MarkView key={mark.word} mark={mark} data-testid="capi-details-activity" />
                ))}
              </Marks>
            )}
          </div>
        )}
      </DrawerItem>
      {details.pending || (health.stale.length === 0 && status.reads.length === 0) ? null : (
        <DrawerItem name="Freshness" data-testid="capi-details-freshness">
          {health.stale.map((cause) => (
            <div key={cause.cause} data-testid="capi-details-stale">
              <MarkView mark={{ word: "stale", tone: "vague" }} />
              {` ${cause.cause}`}
              {cause.detail === undefined ? "" : `, ${cause.detail}`}
              <Since since={cause.since} lasting />
              <ReadOnce at={cause.readOnce} />
            </div>
          ))}
          {status.reads.map((view) => (
            <ReadFailureLines key={view.descriptor.kind} view={view} />
          ))}
        </DrawerItem>
      )}
      {summary === undefined ? null : (
        <DrawerItem name="Summary" data-testid="capi-details-summary">
          <div>
            {`Available: ${summary.status ?? "N/A"}, ${summary.reason ?? "N/A"}`}
            <Since since={status.summarySince} />
          </div>
          <Lines lines={status.summaryLines} links={links} />
        </DrawerItem>
      )}
      {details.pending ? null : <IssuesRow issues={status.issues} />}
      {details.pending ? null : <NotesRow notes={status.notes} lines={providers} />}
      {status.phase === undefined ? null : (
        <DrawerItem name="Phase" data-testid="capi-details-phase">
          {status.phase.written}
          {status.phase.deprecated ? <Deprecated /> : null}
          <p className={styles.remark}>The project tells no software to decide on the phase of a Cluster.</p>
        </DrawerItem>
      )}
      <FailureRows failure={status.failure} />
    </div>
  );
}

// A reference: to an object of Cluster API, a button that opens the tree of the Cluster at its node, read or not,
// since the tree holds a row for it and says why when it cannot read it (SPEC-0005, P5, P12); to an object of a
// provider, a link to the details of the host when the view read it, and otherwise its kind and its name as text, with
// its group, and why it opens nothing, in its tooltip (P18).
function ReferenceText({
  reference,
  testId,
  openNode,
}: {
  reference: ReferenceView;
  testId: string;
  openNode: (node: string) => void;
}) {
  const { kind, name, group, read } = reference;
  const { node } = reference;

  if (node !== undefined) {
    return (
      <span data-testid={testId}>
        {`${kind} `}
        <TextButton onOpen={() => openNode(node)} opens={`node:${node}`}>
          {name}
        </TextButton>
      </span>
    );
  }
  if (reference.selfLink !== undefined) {
    return (
      <span data-testid={testId}>
        {`${kind} `}
        <MaybeLink to={Navigation.getDetailsUrl(reference.selfLink)} onClick={(event) => event.stopPropagation()}>
          {name}
        </MaybeLink>
      </span>
    );
  }

  const why = read.state === "unread" ? UNREAD_WORDS[read.reason] : undefined;

  return (
    <WithTooltip tooltip={why === undefined ? group : `${group}. ${why}`} expandable={false} data-testid={testId}>
      {`${kind} ${name}`}
    </WithTooltip>
  );
}

// The rows of a reference: the object, and its health, with its activities for the control plane; the infrastructure
// cluster shows its health alone, as "The details" give it.
function ReferenceRows({
  reference,
  testId,
  openNode,
  activities = true,
}: {
  reference: ReferenceView;
  testId: string;
  openNode: (node: string) => void;
  activities?: boolean;
}) {
  const { read } = reference;

  return (
    <>
      <DrawerItem name="Object">
        <ReferenceText reference={reference} testId={testId} openNode={openNode} />
      </DrawerItem>
      {read.state === "pending" || (read.state === "found" && read.part.pending) ? (
        <DrawerItem name="Health">
          <Pending />
        </DrawerItem>
      ) : read.state === "unread" ? (
        <DrawerItem name="Health" data-testid={`${testId}-unread`}>
          {read.reason === "not-found" ? UNREAD_WORDS[read.reason] : `Not read. ${UNREAD_WORDS[read.reason]}`}
          {read.failures.map((failure, index) => (
            <p key={`failure-${index}`} className={styles.message}>
              {failure.message}
            </p>
          ))}
        </DrawerItem>
      ) : (
        <>
          <DrawerItem name="Health">
            <HealthMark cell={read.health} testId={`${testId}-health`} />
          </DrawerItem>
          {activities ? (
            <DrawerItem name="Activities">
              <ActivityMarks cell={read.activity} testId={`${testId}-activity`} />
            </DrawerItem>
          ) : null}
        </>
      )}
    </>
  );
}

// The counters of a part, headed by the unit of what they count: Machines, or Replicas for a control plane that counts
// no Machines, and the spinner in their place while that unit is not known (SPEC-0028, P10).
export function CountersRow({
  counters,
  unit = "Machines",
}: {
  counters: readonly Counter[] | undefined;
  unit?: CountedUnit | "pending";
}) {
  if (counters === undefined) return null;
  if (unit === "pending") {
    return (
      <DrawerItem name="Replicas" data-testid="capi-details-counters">
        <Pending />
      </DrawerItem>
    );
  }
  return (
    <DrawerItem name={unit === "Machines" ? "Machines" : "Replicas"} data-testid="capi-details-counters">
      {counters.map((counter, index) => (
        <React.Fragment key={counter.label}>
          {index === 0 ? "" : ", "}
          {counter.count === undefined ? (
            <WithTooltip tooltip="Not written yet" expandable={false}>{`N/A ${counter.label}`}</WithTooltip>
          ) : (
            `${counter.count} ${counter.label}`
          )}
        </React.Fragment>
      ))}
    </DrawerItem>
  );
}

// The versions of a part, each with its count in the unit of what it counts (SPEC-0028, P10); for a control plane whose
// Cluster copies none, those of its object, followed by the name of their field, `status.version` with the label
// "deprecated", or the spinner while that object loads (SPEC-0028, P11).
function VersionsRow({
  versions,
  unit = "Machines",
  from,
  pending = false,
}: {
  versions: readonly VersionCount[];
  unit?: CountedUnit | "pending";
  from?: "status.versions" | "status.version";
  pending?: boolean;
}) {
  if (pending) {
    return (
      <DrawerItem name="Versions" data-testid="capi-details-versions">
        <Pending />
      </DrawerItem>
    );
  }
  if (versions.length === 0) return null;
  return (
    <DrawerItem name="Versions" data-testid="capi-details-versions">
      {versions
        .map((entry) =>
          entry.replicas === undefined || unit === "pending"
            ? entry.version
            : `${entry.version}: ${countIn(entry.replicas, unit)}`,
        )
        .join(", ")}
      {from === undefined ? null : (
        <>
          {` (${from})`}
          {from === "status.version" ? <Deprecated /> : null}
        </>
      )}
    </DrawerItem>
  );
}

// Yes, No or Unknown (P27): in the tone of the weight of the condition it reads, when it reads one.
export function AnswerView({ answer, tone }: { answer: Answer; tone?: Tone }) {
  const word =
    tone === undefined ? (
      <span data-testid="capi-details-answer">{answer.answer}</span>
    ) : (
      <MarkView mark={{ word: answer.answer, tone }} data-testid="capi-details-answer" />
    );

  if (answer.answer === "Yes") {
    return (
      <>
        {word}
        <Since since={answer.since} />
      </>
    );
  }
  if (answer.answer === "No") {
    return (
      <>
        {word}
        {answer.reason === undefined ? null : ` (${answer.reason})`}
      </>
    );
  }
  return (
    <>
      <WithTooltip
        tooltip={answer.written ? `Reason: ${answer.reason ?? "N/A"}` : "This Cluster reports none yet"}
        expandable={false}
      >
        {word}
      </WithTooltip>
      {answer.written && answer.reason !== undefined ? ` (${answer.reason})` : null}
    </>
  );
}

// What the references to the Machines of a Cluster open where the view is not the tree, the details of one Machine on
// the page of the Machines, and what its doors open, that page and those of the other kinds with the filter by the
// Cluster (SPEC-0008, P2, "Changes to the approved specs"; SPEC-0009, P5; SPEC-0010, "The page and its sidebar entry").
// The tree gives none: it shows the objects of its Cluster itself, and keeps its nodes (SPEC-0005, P5).
type PageDoors = Pick<ViewHost, "openMachine" | "openList">;

// How many objects a door opens, in words: "<n> <objects>", "1 <object>", or the objects alone while the view does not
// know how many it read.
function countedWords(count: number | undefined, one: string, many: string): string {
  if (count === undefined) return many;
  return count === 1 ? `1 ${one}` : `${count} ${many}`;
}

// The link of a part of a Cluster to the page of the Machines with the filter by the Cluster (SPEC-0008, P2): "n
// Machines", or "Machines" while the view does not know how many it read; a button, never a link, as every reference
// to a view of the extension is (SPEC-0004, P13). The doors to the pages of the other kinds, its children, follow it on
// its line (SPEC-0009, P5; SPEC-0010, "The page and its sidebar entry").
function MachinesLinkRow({
  link,
  testId,
  openList,
  children,
}: {
  link: MachinesLink;
  testId: string;
  openList: ViewHost["openList"];
  children?: ReactNode;
}) {
  const { namespace, cluster, count } = link;

  return (
    <DrawerItem name="List">
      <TextButton
        onOpen={() => openList("machines", namespace, cluster)}
        opens={`machines:${detailsAddressOf(namespace, cluster)}`}
        testId={testId}
      >
        {countedWords(count, "Machine", "Machines")}
      </TextButton>
      {children}
    </DrawerItem>
  );
}

// A door of the Workers to the page of a kind with the filter by the Cluster (SPEC-0009, P5; SPEC-0010, "The page and
// its sidebar entry"), worded as the link to the Machines that it follows: "n MachineDeployments", or the kind with no
// number while the view does not know how many it read. Its label says those words and the Cluster (SPEC-0009,
// "Keyboard and focus").
function ListDoorView({ door, openList }: { door: ListDoor; openList: ViewHost["openList"] }) {
  const { page, kind, noun, namespace, cluster, count } = door;
  const words = countedWords(count, kind, noun);

  return (
    <>
      {", "}
      <TextButton
        onOpen={() => openList(page, namespace, cluster)}
        opens={`${page}:${detailsAddressOf(namespace, cluster)}`}
        testId={`capi-details-workers-${page}-link`}
        label={`Open the ${words} of Cluster ${cluster}`}
      >
        {words}
      </TextButton>
    </>
  );
}

// One row for each part (P17): its kind, and its name, a button that opens the tree of the Cluster at its node
// (SPEC-0005, P5), what the model computes for it, and the available replicas of the desired. The name of a Machine
// opens its details on the page of the Machines, where the view gives the way to them, and a button beside it keeps
// its node of the tree (SPEC-0008, "Changes to the approved specs").
function PartsTable({
  rows,
  testId,
  openNode,
  openMachine,
}: {
  rows: readonly PartRow[];
  testId: string;
  openNode: (node: string) => void;
  openMachine: ViewHost["openMachine"] | undefined;
}) {
  if (rows.length === 0) return null;
  return (
    <Table className={styles.table} scrollable={false} data-testid={testId}>
      <TableHead flat sticky={false}>
        <TableCell className={styles.kind}>Kind</TableCell>
        <TableCell className={styles.partName}>Name</TableCell>
        <TableCell className={styles.health}>Health</TableCell>
        <TableCell className={styles.activity}>Activity</TableCell>
        <TableCell className={styles.replicas}>Available</TableCell>
      </TableHead>
      {rows.map((row) => (
        <TableRow key={`${row.kind}/${row.name}`} data-testid="capi-details-part">
          <TableCell className={styles.kind}>{row.kind}</TableCell>
          <TableCell className={styles.partName}>
            <WithTooltip tooltip={row.name} expandable={false} data-testid="capi-details-part-name">
              {row.machine && openMachine !== undefined ? (
                <TextButton
                  onOpen={() => openMachine(row.namespace ?? "", row.name)}
                  opens={`machine:${detailsAddressOf(row.namespace ?? "", row.name)}`}
                >
                  {row.name}
                </TextButton>
              ) : (
                <TextButton onOpen={() => openNode(row.node)} opens={`node:${row.node}`}>
                  {row.name}
                </TextButton>
              )}
            </WithTooltip>
            {row.machine && openMachine !== undefined ? (
              <span className={styles.label}>
                <TextButton
                  onOpen={() => openNode(row.node)}
                  opens={`node:${row.node}`}
                  testId="capi-details-part-tree"
                  label={`The node of ${row.name} in the tree`}
                >
                  tree
                </TextButton>
              </span>
            ) : null}
          </TableCell>
          <TableCell className={styles.health}>
            {row.pending ? <Pending /> : <HealthMark cell={row.health} testId="capi-details-part-health" />}
          </TableCell>
          <TableCell className={styles.activity}>
            {row.pending ? <Pending /> : <ActivityMarks cell={row.activity} testId="capi-details-part-activity" />}
          </TableCell>
          <TableCell className={styles.replicas} data-testid="capi-details-part-replicas">
            {row.available === undefined && row.desired === undefined
              ? "N/A"
              : `${row.available ?? "N/A"}/${row.desired ?? "N/A"}`}
          </TableCell>
        </TableRow>
      ))}
    </Table>
  );
}

// The value of the row Tenant of a KamajiControlPlane (SPEC-0028, P17): the spinner of the host while the definitions
// of the cluster, or the kind in the namespace, still load; the tenant found, its name a link to the details of the
// host for it, where the Kamaji extension shows its panel, whose click stops at the link; and otherwise text that says
// why, with the message of each answer for a read that failed.
export function TenantValue({ row }: { row: TenantRow }) {
  if (row.state === "pending") return <Pending />;
  if (row.state === "found") {
    return (
      <span data-testid="capi-details-tenant-found">
        {`${TENANT_KIND} `}
        <MaybeLink to={Navigation.getDetailsUrl(row.selfLink)} onClick={(event) => event.stopPropagation()}>
          {row.name}
        </MaybeLink>
      </span>
    );
  }
  return (
    <span data-testid={`capi-details-tenant-${row.state}`}>
      {row.state === "not-found" ? `${TENANT_KIND} ${row.name}. ` : null}
      {tenantWords(row)}
      {row.state === "not-read"
        ? row.failures.map((failure, index) => (
            <p key={`failure-${index}`} className={styles.message}>
              {failure.message}
            </p>
          ))
        : null}
    </span>
  );
}

function ControlPlaneView({
  section,
  openNode,
  machines,
}: {
  section: ControlPlaneSection;
  openNode: (node: string) => void;
  machines: PageDoors | undefined;
}) {
  const rows = section.machines;

  return (
    <div data-testid="capi-details-section-control-plane">
      <DrawerTitle>Control plane</DrawerTitle>
      {section.reference === undefined ? null : (
        <ReferenceRows
          reference={section.reference}
          testId="capi-details-control-plane-reference"
          openNode={openNode}
        />
      )}
      {section.tenant === undefined ? null : (
        <DrawerItem name="Tenant" data-testid="capi-details-tenant">
          <TenantValue row={section.tenant} />
        </DrawerItem>
      )}
      {rows === undefined ? null : rows.state === "rows" ? (
        <PartsTable
          rows={rows.rows}
          testId="capi-details-control-plane-machines"
          openNode={openNode}
          openMachine={machines?.openMachine}
        />
      ) : rows.state === "pending" ? (
        <Pending />
      ) : (
        <p className={styles.remark}>Its control plane Machines could not be read.</p>
      )}
      <CountersRow counters={section.counters} unit={section.unit} />
      {machines === undefined ? null : (
        <MachinesLinkRow
          link={section.machinesLink}
          testId="capi-details-control-plane-machines-link"
          openList={machines.openList}
        />
      )}
      <VersionsRow
        versions={section.versions}
        unit={section.unit}
        from={section.versionsFrom}
        pending={section.versionsPending}
      />
      <DrawerItem name="Initialized" data-testid="capi-details-initialized">
        <AnswerView
          answer={section.initialized}
          tone={section.initializedCondition === undefined ? "vague" : weightTone(section.initializedCondition.weight)}
        />
      </DrawerItem>
      {section.endpoint === undefined ? null : (
        <DrawerItem name="Endpoint" data-testid="capi-details-endpoint">
          {section.endpoint}
        </DrawerItem>
      )}
    </div>
  );
}

function WorkersView({
  section,
  openNode,
  machines,
}: {
  section: WorkersSection;
  openNode: (node: string) => void;
  machines: PageDoors | undefined;
}) {
  return (
    <div data-testid="capi-details-section-workers">
      <DrawerTitle>Workers</DrawerTitle>
      <CountersRow counters={section.counters} />
      {machines === undefined ? null : (
        <MachinesLinkRow
          link={section.machinesLink}
          testId="capi-details-workers-machines-link"
          openList={machines.openList}
        >
          {section.doors.map((door) => (
            <ListDoorView key={door.page} door={door} openList={machines.openList} />
          ))}
        </MachinesLinkRow>
      )}
      <VersionsRow versions={section.versions} />
      <PartsTable
        rows={section.rows}
        testId="capi-details-workers"
        openNode={openNode}
        openMachine={machines?.openMachine}
      />
      {section.pending ? <Pending /> : null}
      {section.unread ? <p className={styles.remark}>Some of its parts could not be read.</p> : null}
      {section.rows
        .filter((row) => row.withoutMachines)
        .map((pool) => (
          <p key={pool.name} className={styles.remark} data-testid="capi-details-pool-remark">
            {`MachinePool ${pool.name} has no Machines: its counters count the instances of its provider, whatever the readiness of their Nodes.`}
          </p>
        ))}
    </div>
  );
}

function InfrastructureView({
  section,
  openNode,
}: {
  section: InfrastructureSection;
  openNode: (node: string) => void;
}) {
  return (
    <div data-testid="capi-details-section-infrastructure">
      <DrawerTitle>Infrastructure</DrawerTitle>
      {section.reference === undefined ? null : (
        <ReferenceRows
          reference={section.reference}
          testId="capi-details-infrastructure-reference"
          openNode={openNode}
          activities={false}
        />
      )}
      <DrawerItem name="Provisioned" data-testid="capi-details-provisioned">
        <AnswerView answer={section.provisioned} />
      </DrawerItem>
      {section.failureDomains.length === 0 ? null : (
        <DrawerItem name="Failure domains" data-testid="capi-details-failure-domains">
          {section.failureDomains.map((domain) => (
            <div key={domain.name}>
              {domain.name}
              {domain.controlPlane === true ? ", for the control plane" : ", not for the control plane"}
            </div>
          ))}
        </DrawerItem>
      )}
    </div>
  );
}

function Replicas({ count }: { count: number | undefined }) {
  return count === undefined ? (
    <WithTooltip tooltip="The topology does not set it" expandable={false}>
      N/A
    </WithTooltip>
  ) : (
    <>{String(count)}</>
  );
}

function TopologyView({ section, openNode }: { section: TopologySection; openNode: (node: string) => void }) {
  return (
    <div data-testid="capi-details-section-topology">
      <DrawerTitle>Topology</DrawerTitle>
      <DrawerItem name="Class" data-testid="capi-details-class">
        <TextButton onOpen={() => openNode(section.classNode)} opens={`node:${section.classNode}`}>
          {section.classNamespace === undefined ? section.className : `${section.classNamespace}/${section.className}`}
        </TextButton>
      </DrawerItem>
      {section.version === undefined ? null : <DrawerItem name="Version">{section.version}</DrawerItem>}
      <DrawerItem name="Control plane replicas">
        <Replicas count={section.controlPlaneReplicas} />
      </DrawerItem>
      {section.parts.map((part) => (
        <DrawerItem
          key={`${part.kind}/${part.name}`}
          name={`${part.kind} ${part.name}`}
          data-testid="capi-details-topology-part"
        >
          {`Class ${part.className}, replicas `}
          <Replicas count={part.replicas} />
        </DrawerItem>
      ))}
      {section.variableNames.length === 0 ? null : (
        <DrawerItem name="Variables" data-testid="capi-details-variables">
          {section.variableNames.join(", ")}
        </DrawerItem>
      )}
      <DrawerItem name="Pending hooks" data-testid="capi-details-hooks">
        {section.hooks === undefined
          ? "The annotation of the pending hooks holds no list"
          : section.hooks.items.length === 0
            ? "None"
            : section.hooks.items.map((item, index) => (
                <React.Fragment key={item.name}>
                  {index === 0 ? "" : ", "}
                  {item.name}
                  {item.known ? "" : " (unknown)"}
                </React.Fragment>
              ))}
      </DrawerItem>
    </div>
  );
}

function NetworkView({ section }: { section: NetworkSection }) {
  return (
    <div data-testid="capi-details-section-network">
      <DrawerTitle>Network</DrawerTitle>
      {section.apiServerPort === undefined ? null : (
        <DrawerItem name="API server port">{String(section.apiServerPort)}</DrawerItem>
      )}
      {section.pods.length === 0 ? null : <DrawerItem name="Pods">{section.pods.join(", ")}</DrawerItem>}
      {section.services.length === 0 ? null : <DrawerItem name="Services">{section.services.join(", ")}</DrawerItem>}
      {section.serviceDomain === undefined ? null : (
        <DrawerItem name="Service domain">{section.serviceDomain}</DrawerItem>
      )}
    </div>
  );
}

// A name with a chance to break between its words, as `ControlPlaneMachinesUpToDate` before each capital that follows
// a lowercase letter or a digit, or after a `.`, `-`, `_` or `/`, so that a long one wraps in the column of the labels
// (the stylesheet says why); the text stays the name as written.
function Breakable({ text }: { text: string }) {
  const words = text.split(/(?<=[a-z0-9])(?=[A-Z])|(?<=[./_-])/);

  return (
    <>
      {words.map((word, index) => (
        <React.Fragment key={`${index}-${word}`}>
          {index === 0 ? null : <wbr />}
          {word}
        </React.Fragment>
      ))}
    </>
  );
}

// Each condition in the order that the controllers keep, with its weight as a mark, a negative one at rest never in
// the tone of an issue (SPEC-0001, H3).
export function ConditionsView({ conditions, links }: { conditions: readonly ConditionView[]; links: MessageLinks }) {
  return (
    <div data-testid="capi-details-section-conditions">
      <DrawerTitle>Conditions</DrawerTitle>
      {conditions.map((view) => {
        const { condition } = view;

        return (
          <DrawerItem
            key={condition.type}
            name={<Breakable text={condition.type} />}
            className={styles.condition}
            data-testid="capi-details-condition"
          >
            <Marks>
              <MarkView
                mark={{ word: condition.weight, tone: weightTone(condition.weight) }}
                data-testid="capi-details-weight"
              />
              <span>{`${condition.status ?? "N/A"}, ${condition.reason ?? "N/A"}`}</span>
              {condition.olderGeneration ? (
                <MarkView
                  mark={{ word: "older generation", tone: "vague" }}
                  data-testid="capi-details-older-generation"
                />
              ) : null}
            </Marks>
            <Since since={view.since} />
            <Lines lines={view.lines} links={links} />
          </DrawerItem>
        );
      })}
    </div>
  );
}

// The annotations that the details show in a row of their own, in place of those of the metadata of the host (SPEC-0005,
// P20): every one but those that they hold and do not show, whose presence alone they say.
export function AnnotationsRow({ annotations }: { annotations: ShownAnnotations }) {
  if (annotations.shown.length === 0 && annotations.held.length === 0) return null;
  return (
    <DrawerItem name="Annotations" data-testid="capi-details-annotations">
      {annotations.shown.map(({ key, value }) => (
        <div key={key} className={styles.annotation}>{`${key}=${value}`}</div>
      ))}
      {annotations.held.map((key) => (
        <div key={key} className={styles.annotation} data-testid="capi-details-annotation-held">
          {`${key}: held, and not shown, since it copies the spec of the object as it was applied`}
        </div>
      ))}
    </DrawerItem>
  );
}

// The metadata of the host, with the namespace as its badge, which selects it in the filter, the owners as text, each
// where the host puts it (P32), and the annotations in a row of their own, after the labels (SPEC-0005, P20).
function MetadataView({ cluster }: { cluster: Renderer.K8sApi.KubeObject }) {
  const owners = cluster.getOwnerRefs();
  const namespace = cluster.getNs();

  return (
    <div data-testid="capi-details-section-metadata">
      <HostMeta object={cluster} shown={["creationTimestamp", "deletionTimestamp", "name"]} />
      {namespace === undefined ? null : (
        <DrawerItem name="Namespace" data-testid="capi-details-namespace">
          <NamespaceSelectBadge namespace={namespace} />
        </DrawerItem>
      )}
      <HostMeta object={cluster} shown={["labels"]} />
      <AnnotationsRow annotations={annotationsOf(cluster as unknown as ClusterObject)} />
      <HostMeta object={cluster} shown={["finalizers"]} />
      {owners.length === 0 ? null : (
        <DrawerItem name="Controlled By" data-testid="capi-details-owners">
          {owners.map((owner) => (
            <p key={`${owner.kind}/${owner.name}`}>{`${owner.kind} ${owner.name}`}</p>
          ))}
        </DrawerItem>
      )}
      <HostMeta object={cluster} shown={["managedFields"]} />
    </div>
  );
}

// A section of the details, inside an error boundary of its own, the one of the host, so that an error in it leaves the
// other sections drawn. Its key, a string, is the version of the object that the sections show (`versionOf`), which a
// watch changes with the object: a section that failed is then drawn again.
export function Section({
  resetKey,
  children,
}: {
  resetKey: string;
  children: ComponentProps<typeof ErrorBoundary>["children"];
}) {
  return <ErrorBoundary resetKey={resetKey}>{children}</ErrorBoundary>;
}

// The kind of a view of one object, as its states name it: its kind, its plural, and the permission that a read of
// the objects of that kind in a namespace takes (SPEC-0001, R6.4).
export interface ViewKindWords {
  readonly kind: string;
  readonly plural: string;
  readonly permission: string;
}

const CLUSTER_VIEW: ViewKindWords = { kind: "Cluster", plural: "Clusters", permission: CLUSTERS_PERMISSION };

interface ViewStateProps {
  readonly namespace: string;
  readonly name: string;
  readonly view: Exclude<ClusterViewState<KubeObjectData>, { state: "found" }>;
  // The kind of the view: a Cluster, or a Machine in the details of a Machine (SPEC-0008, "The states that are not the
  // happy one"), which say their states in the same words.
  readonly of?: ViewKindWords;
}

// The state of a view whose object is not shown: still loading, not found, or a namespace that could not be read.
export function ViewState({ namespace, name, view, of = CLUSTER_VIEW }: ViewStateProps) {
  if (view.state === "pending") return <Spinner center data-testid="capi-details-loading" />;
  if (view.state === "not-found") {
    return (
      <div className={styles.state} role="status" data-testid="capi-details-not-found">
        {`No ${of.kind} ${detailsAddressOf(namespace, name)} is in the namespace ${namespace}, which was read.`}
      </div>
    );
  }
  return (
    <div className={styles.state} role="status" data-testid="capi-details-not-read">
      {view.refused && view.refresh === undefined ? (
        <div>{`The namespace ${namespace} cannot be read: you may not list its ${of.plural}.`}</div>
      ) : (
        <HoldWords noun={`${of.plural} of the namespace ${namespace}`} load={view.load} refresh={view.refresh} />
      )}
      <FailureMessages holds={view} permission={`${of.permission}, in that namespace or over the whole cluster`} />
    </div>
  );
}

// The statuses of the Cluster and of each of its parts, for the time that they name.
function statusesOf(parts: ClusterParts): ObjectStatus[] {
  const single = [parts.controlPlane, parts.infrastructure].flatMap((part) =>
    part === undefined || typeof part === "string" ? [] : [part.status],
  );
  const lists = [
    parts.machineDeployments,
    parts.machinePools,
    parts.machineSets,
    parts.workerMachines,
    parts.controlPlaneMachines,
  ].flatMap((found) => (found === undefined || typeof found === "string" ? [] : found.map((part) => part.status)));

  return [parts.row.status, ...single, ...lists];
}

export interface ClusterViewProps {
  readonly source: ClusterSource;
  readonly namespace: string;
  readonly name: string;
  readonly host: ViewHost;
  // The metadata of the host, which the details of the extension show and the panel leaves to the host (P16, P32); and
  // with them the events of the Cluster, for the same reason (SPEC-0017, P7).
  readonly metadata: boolean;
  // The details of the root of the tree of the Cluster, which leave out the row Tree, since the tree is under them
  // (SPEC-0005, P3, P17).
  readonly inTree?: boolean;
}

interface ContentProps extends ClusterViewProps {
  readonly cluster: ClusterObject;
}

// The row Tree, before the Status (SPEC-0005, P3): a button that opens the page of the tree on the Cluster.
function TreeRowView({ namespace, name, host }: { namespace: string; name: string; host: ViewHost }) {
  return (
    <div data-testid="capi-details-section-tree">
      <DrawerItem name="Tree" data-testid="capi-details-tree">
        <TextButton
          onOpen={() => host.openTree(namespace, name)}
          opens={`tree:${detailsAddressOf(namespace, name)}`}
          testId="capi-details-open-tree"
        >
          Open the tree of this Cluster
        </TextButton>
      </DrawerItem>
    </div>
  );
}

// The sections of the details of a Cluster that the view found, each inside an error boundary of its own.
const ClusterContent = observer(({ source, namespace, name, cluster, host, metadata, inTree }: ContentProps) => {
  const [memo] = useState(() => new StatusMemo());
  const [, setTick] = useState(0);
  const now = Date.now();

  memo.sweep();

  // The indexes of the source, built again only when what they read changes; those of the page when the details take
  // its reads.
  const index = source.index();
  const parts = clusterPartsOf(index, cluster, now, memo);
  const failures = readFailuresOf(source.reads, source.kinds(), namespace);
  // The Clusters that the view read in the namespace of the Cluster, which a message may name as a link (P18).
  const readClusters = source
    .clusters()
    .items.filter((item) => namespaceOf(item) === namespace)
    .flatMap((item) => nameOf(item) ?? []);
  const details = clusterDetailsOf(parts, index, failures, readClusters);
  // A node of the tree of this Cluster, with its details (SPEC-0005, P5).
  const openNode = (node: string) => host.openTree(namespace, name, node);
  // The Machines and the MachinePools on their pages, from the details of the page and of the panel; the details of the
  // root of the tree give no way to those pages, since the tree shows the objects of its Cluster and keeps its nodes
  // (SPEC-0008, P2, "Changes to the approved specs"; SPEC-0010, "The page and its sidebar entry"; SPEC-0005, P5).
  const machines: PageDoors | undefined = inTree === true ? undefined : host;
  const links: MessageLinks = {
    target: (kind, subject) => subjectTarget(details, kind, subject),
    openCluster: host.openCluster,
    openNode,
    ...(machines === undefined ? {} : { openMachine: machines.openMachine }),
  };
  const resetKey = versionOf(cluster);
  const next = statusesOf(parts)
    .map((status) => status.changesAt)
    .filter((instant): instant is number => instant !== undefined && instant > now)
    .reduce<number | undefined>(
      (earliest, instant) => (earliest === undefined ? instant : Math.min(earliest, instant)),
      undefined,
    );

  // The model is evaluated again at the earliest time that a result names, and not at every tick.
  useEffect(() => {
    if (next === undefined) return undefined;

    const timer = setTimeout(() => setTick((tick) => tick + 1), Math.max(0, next - Date.now()));

    return () => clearTimeout(timer);
  }, [next]);

  return (
    <>
      {metadata ? (
        <Section resetKey={resetKey}>
          <MetadataView cluster={cluster as unknown as Renderer.K8sApi.KubeObject} />
        </Section>
      ) : null}
      {inTree === true ? null : (
        <Section resetKey={resetKey}>
          <TreeRowView namespace={namespace} name={name} host={host} />
        </Section>
      )}
      <Section resetKey={resetKey}>
        <StatusView details={details} links={links} providers={providersLines(providersObjects())} />
      </Section>
      {details.controlPlane === undefined ? null : (
        <Section resetKey={resetKey}>
          <ControlPlaneView section={details.controlPlane} openNode={openNode} machines={machines} />
        </Section>
      )}
      {details.workers === undefined ? null : (
        <Section resetKey={resetKey}>
          <WorkersView section={details.workers} openNode={openNode} machines={machines} />
        </Section>
      )}
      {details.infrastructure === undefined ? null : (
        <Section resetKey={resetKey}>
          <InfrastructureView section={details.infrastructure} openNode={openNode} />
        </Section>
      )}
      {details.topology === undefined ? null : (
        <Section resetKey={resetKey}>
          <TopologyView section={details.topology} openNode={openNode} />
        </Section>
      )}
      {details.network === undefined ? null : (
        <Section resetKey={resetKey}>
          <NetworkView section={details.network} />
        </Section>
      )}
      {details.conditions === undefined ? null : (
        <Section resetKey={resetKey}>
          <ConditionsView conditions={details.conditions} links={links} />
        </Section>
      )}
    </>
  );
});

// The view of one Cluster: its state, or its sections, from the reads of a source. The sections render inside an
// error boundary of their own, with the version of the Cluster as its key of reset, which changes when the Cluster
// does, so that an error in the details leaves the list (P15).
export const ClusterView = observer((props: ClusterViewProps) => {
  const { source, namespace, name } = props;
  const view = clusterViewOf(source.reads, source.clusters(), namespace, name);

  return (
    <div className={styles.details} data-testid="capi-cluster-details-view">
      {view.state === "found" ? (
        <ErrorBoundary resetKey={versionOf(view.cluster)}>
          {props.metadata ? (
            <ObjectEvents object={view.cluster}>
              <ClusterContent {...props} cluster={view.cluster} />
            </ObjectEvents>
          ) : (
            <ClusterContent {...props} cluster={view.cluster} />
          )}
        </ErrorBoundary>
      ) : (
        <ViewState namespace={namespace} name={name} view={view} />
      )}
    </div>
  );
});

// A view of one Cluster that reads its namespace through stores of its own (P31): the reads are made once for the
// view, and run while it is mounted, from the effect that it opens.
const OwnClusterView = observer((props: Omit<ClusterViewProps, "source">) => {
  const [read] = useState(() => new ClusterNamespaceRead(props.namespace, props.name, CLUSTER_VIEW_KINDS));

  useEffect(() => read.start(), [read]);

  return <ClusterView {...props} source={read} />;
});

// Whether the reads that a page published are those of a list of Clusters. The page of the Machines publishes its own
// too, for the panel of a Machine (SPEC-0008, P7), and so does the page of the MachinePools, for the panel of a pool
// (SPEC-0010, "The reads"), and they hold the context of their rows, with no ClusterClass and no infrastructure cluster:
// a view of one Cluster reads none of it, and tells such a source by the Machines, or by the MachinePools, that it
// gives beside the members of every source.
function isSourceOfClusters(source: ClusterSource): boolean {
  return !("machines" in source) && !("machinePools" in source);
}

// The view of one Cluster from the reads of a page when that page reads the namespace of the Cluster and follows every
// kind that it reads (P19, P34), and otherwise from stores of its own: the details of the extension take the reads of
// their page, and the panel in the details of the host those of the page that is mounted, when one is and its rows are
// Clusters.
export const SourcedClusterView = observer((props: Omit<ClusterViewProps, "source"> & { page?: ClusterSource }) => {
  const { page, ...view } = props;
  const mounted = mountedPageSource();
  const source = page ?? (mounted !== undefined && isSourceOfClusters(mounted) ? mounted : undefined);

  if (source !== undefined && readsNamespace(source, view.namespace)) return <ClusterView {...view} source={source} />;
  return <OwnClusterView key={detailsAddressOf(view.namespace, view.name)} {...view} />;
});

export interface ClusterPanelProps extends Renderer.Component.KubeObjectDetailsProps<Cluster>, ViewHost {}

// The panel in the details of the host (P16): the same content, after the metadata of the host, without them and
// without the events (SPEC-0017, P7). It reads the namespace and the name of the object that the host hands it, and
// shows the Cluster from its reads. Its row Tree and its references to the objects of Cluster API open the page of the
// tree with the navigation of the extension, which builds the address of the page from its parameters alone, so the
// details of the host close as the tree opens (SPEC-0005, P3); its references to the Machines and its doors to the
// pages of the kinds open those pages the same way (SPEC-0008, P2; SPEC-0009, P5; SPEC-0010, "The page and its sidebar
// entry").
export const ClusterPanel = observer(({ object, ...props }: ClusterPanelProps) => (
  <SourcedClusterView
    namespace={object.getNs() ?? ""}
    name={object.getName()}
    host={viewHostOf(props)}
    metadata={false}
  />
));

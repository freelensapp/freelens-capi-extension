/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a Machine (SPEC-0008, "The details", P1, P5, P6, P7), in three places:
//
// - the details of the extension, which a row of the page of the Machines opens: the `Drawer` of the host that the page
//   renders over its list, with the metadata of the host first, the namespace as the namespace badge and the owner that
//   the view read as a link to its node in the tree of its Cluster (SPEC-0004, P32; SPEC-0005, P5);
// - the panel in the details of the host, registered with `kubeObjectDetailItems` at priority 250, after the metadata
//   of the host, without them (SPEC-0004, P16, S5);
// - the details of the node of a Machine in the tree of its Cluster, where the metadata and the section Place are those
//   of the node (SPEC-0005, P17).
//
// The sections that are the Machine's are one content in the three (P1), from the pure functions of
// `src/common/views/machine-details.ts` and, for the Status, of `node-details.ts`: Status, Place, Node, Versions,
// Certificates, Deletion, Bootstrap, Infrastructure, Readiness gates, Taints and Conditions, each left out when it has
// nothing to show and inside an error boundary of its own, keyed by the version of the Machine. What differs is what
// the caller gives: the targets of the links, `MachineLinks`, and the refresh of the Machines that failed, which the
// page and the panel say in the Status and the tree in its notices. The page and the panel open the details of the
// Cluster, the tree of the Cluster at the node of the owner and at the node of a KubeadmConfig, and the details of the
// host for the other bootstrap objects and the infrastructure machine; the tree opens its nodes (SPEC-0005, P5). A
// KubeadmConfig never opens the details of the host, from any view (decided by the maintainer on 2026-12-08).
//
// A view of one Machine takes its Machine and its context from the reads of the page of the Machines when that page
// reads the namespace of the Machine and follows it, and otherwise reads them through stores of its own (P7; SPEC-0004,
// P31). It evaluates the model with the time of each render; the time left of the certificates and the stages of a
// deletion move with the clock, so the view renders again on a tick of its own, at the earliest time that the result
// of the model names, and when a stage in progress reaches its limit. A Machine that is not there any more keeps what
// its details showed, and says so: the view computes nothing again from the reads, which let go of the kinds that the
// Machine named.
//
// No mark of state is derived here (SPEC-0003, "How a view uses it"): the tone of the time left of the certificates and
// the states of the stages come as data from the pure functions (P5, P6), and the mark Gone takes the tone that
// DESIGN.md, "Words" writes for it.

import { Common, Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { annotationsOf } from "../../common/views/annotations";
import { readFailuresOf, UNREAD_WORDS, weightTone } from "../../common/views/cluster-details";
import { clusterViewOf } from "../../common/views/cluster-view";
import { machineRowOf, StatusMemo } from "../../common/views/context";
import { detailsAddressOf } from "../../common/views/details-address";
import { clusterCell } from "../../common/views/machine-cells";
import { machineDetailsOf } from "../../common/views/machine-details";
import { machineStatusSection } from "../../common/views/node-details";
import { versionOf } from "../../common/views/objects";
import { providersLines } from "../../common/views/providers";
import { isNotFollowed, readOnceAt } from "../../common/views/read-state";
import { addressOf } from "../../common/views/tree-address";
import { MACHINE_DETAIL_WORDS, MACHINE_WORDS, STAGE_STATE_WORDS } from "../../common/views/words";
import { Duration, Instant, MarkView } from "../components/marks";
import { ClusterNamespaceRead, MACHINE_VIEW_KINDS } from "../reads/cluster-namespace-read";
import { mountedPageSource } from "../reads/cluster-source";
import { providersObjects } from "../reads/providers-read";
import styles from "./cluster-details.module.scss";
import {
  AnnotationsRow,
  ConditionsView,
  Deprecated,
  HostMeta,
  Lines,
  Marks,
  Pending,
  Section,
  TextButton,
  ViewState,
} from "./cluster-details-v1beta2";
import { NodeStatusView } from "./node-status";

import type { KubeObjectData, MachineObject } from "../../common/status/index";
import type { Time, Tone } from "../../common/views/cluster-cells";
import type { ReadFailureView } from "../../common/views/cluster-details";
import type { ContextIndex, KindObjects, MachineRow, ProviderKindObjects } from "../../common/views/context";
import type {
  CertificatesSection,
  DeletionSection,
  GateView,
  MachineDetails,
  MachineNodeReferenceView,
  MachineReferenceSection,
  MachineReferenceView,
  NodeSection,
  OwnerRead,
  PlaceSection,
  ReportLine,
  StageView,
  TaintView,
  VersionsSection,
} from "../../common/views/machine-details";
import type { MachineOfNode } from "../../common/views/node-details";
import type { Machine } from "../api/machine/machine-v1beta2";
import type { ClusterSource } from "../reads/cluster-source";
import type { MessageLinks, Opens, ViewHost } from "./cluster-details-v1beta2";
import type { ProvidersOfNode } from "./node-status";

const {
  Component: { DrawerItem, DrawerTitle, ErrorBoundary, MaybeLink, NamespaceSelectBadge, WithTooltip },
  Navigation,
} = Renderer;

const CORE = "cluster.x-k8s.io";

// What the states of a view of one Machine say of its kind, in the words of a view of one Cluster (SPEC-0004, P25;
// DESIGN.md, "Words"), with the permission that a read of the Machines of a namespace takes (SPEC-0001, R6.4).
const MACHINE_VIEW = {
  kind: "Machine",
  plural: "Machines",
  permission: "get, list and watch on machines of cluster.x-k8s.io",
};

// The instant at which a view computed what it keeps of a Machine that is not there any more: the words that follow
// the clock, the time left of the certificates and for how long a deletion and its stage in progress last, are said
// at that instant, as the tones and the states beside them were computed ("The states that are not the happy one").
// Undefined for a Machine that is there, whose words follow the time.
const KeptAt = createContext<number | undefined>(undefined);

// The targets of the links of the shared sections, which the caller gives (P1): the page and the panel open the views
// of the extension, the tree its nodes.
export interface MachineLinks {
  // Opens the Cluster of the Machine: its details on the page of the Clusters, or the root of the tree.
  readonly openCluster: (namespace: string, name: string) => void;
  // Opens the owner of the Machine: the tree of its Cluster at the node of the owner, or that node in the tree.
  readonly openOwner: (owner: Extract<OwnerRead, { state: "found" }>) => void;
  // Opens a node of the tree of the Cluster of the Machine, a KubeadmConfig that it names (decided by the maintainer on
  // 2026-12-08). Decided while implementing, under the delegation for M2: the page of the tree at the node, or that
  // node in the tree.
  readonly openNode: (node: string) => void;
  // What the names in a message open.
  readonly messages: MessageLinks;
  // What each button says that it opens, for the walk of the pass (SPEC-0007, P10).
  readonly opens: {
    readonly cluster: (namespace: string, name: string) => Opens;
    readonly owner: (node: string) => Opens;
  };
  // In the tree alone: the nodes of the bootstrap object and of the infrastructure machine, where the tree holds them,
  // and what opens a node. The links of the tree keep its rules, and open a node (SPEC-0005, P5; SPEC-0008, "Changes
  // to the approved specs"); with none, both objects link to the details of the host ("The details", 8), but a
  // KubeadmConfig, which opens its node through `openNode` in every view.
  readonly nodes?: {
    readonly bootstrap: string | undefined;
    readonly infrastructure: string | undefined;
    readonly open: (node: string) => void;
  };
}

function capitalized(words: string): string {
  return words === "" ? words : `${words[0].toUpperCase()}${words.slice(1)}`;
}

// The instant of a time that the project wrote, when it is a time of the calendar.
function instantOf(time: Time | undefined): number | undefined {
  if (time === undefined || time.state !== "written") return undefined;

  const instant = Date.parse(time.text);

  return Number.isNaN(instant) ? undefined : instant;
}

// A duration in the compact form of the host, as the thresholds of the details are written.
function duration(milliseconds: number): string {
  return Common.Util.formatDuration(Math.max(0, milliseconds));
}

// Place ("The details", 3)

// What the cluster answered to the read that a row of the details rests on, the Cluster or the owner of the section
// Place, the bootstrap object or the infrastructure machine: the message of each answer as written, and the
// permission that the read takes when an answer was a refusal ("The states that are not the happy one"; SPEC-0004,
// P25).
function Refusal({ messages, permission }: { messages: readonly string[]; permission: string | undefined }) {
  return (
    <>
      {messages.map((message, index) => (
        <p key={`message-${index}`} className={styles.message}>
          {message}
        </p>
      ))}
      {permission === undefined ? null : (
        <p data-testid="capi-machine-permission">{`Reading it takes ${permission}, in that namespace or over the whole cluster.`}</p>
      )}
    </>
  );
}

function OwnerValue({ owner, links }: { owner: OwnerRead; links: MachineLinks }) {
  switch (owner.state) {
    case "none":
      return (
        <WithTooltip tooltip="The Machine has no owner reference." expandable={false}>
          N/A
        </WithTooltip>
      );
    case "found":
      return (
        <>
          {`${owner.kind} `}
          <TextButton onOpen={() => links.openOwner(owner)} opens={links.opens.owner(owner.node)}>
            {owner.name}
          </TextButton>
        </>
      );
    case "pending":
      return (
        <>
          {`${owner.kind} ${owner.name} `}
          <Pending />
        </>
      );
    case "unread":
      // "Not read." with why, the message of each answer that held its kind back (SPEC-0005, P12).
      return (
        <>
          {`${owner.kind} ${owner.name}`}
          <p className={styles.remark} data-testid="capi-machine-place-owner-unread">
            {owner.why}
          </p>
          <Refusal messages={owner.messages} permission={owner.permission} />
        </>
      );
  }
}

function PlaceView({ place, row, links }: { place: PlaceSection; row: MachineRow; links: MachineLinks }) {
  const { cluster } = place;
  // The words of the Cluster column of the list, for a Cluster that the view did not read (SPEC-0004, P18).
  const cell = clusterCell(row);

  return (
    <div data-testid="capi-machine-section-place">
      <DrawerTitle>Place</DrawerTitle>
      <DrawerItem name="Cluster" data-testid="capi-machine-place-cluster">
        {typeof cluster.read === "object" ? (
          <TextButton
            onOpen={() => links.openCluster(cluster.namespace, cluster.name)}
            opens={links.opens.cluster(cluster.namespace, cluster.name)}
          >
            {cluster.name}
          </TextButton>
        ) : cluster.read === "pending" ? (
          <>
            {`${cell.text} `}
            <Pending />
          </>
        ) : (
          // Text, with why: "Not read." and the reason, or the reason alone for a Cluster that its namespace, which
          // was read, does not hold (DESIGN.md, "Words"; SPEC-0005, P12).
          <>
            {cell.text}
            <p className={styles.remark} data-testid="capi-machine-place-cluster-unread">
              {cluster.read === "not-found" ? (cell.tooltip ?? "") : `Not read. ${cell.tooltip ?? ""}`}
            </p>
            <Refusal messages={cluster.messages} permission={cluster.permission} />
          </>
        )}
      </DrawerItem>
      <DrawerItem name="Owner" data-testid="capi-machine-place-owner">
        <OwnerValue owner={place.owner} links={links} />
      </DrawerItem>
      <DrawerItem name="Role" data-testid="capi-machine-place-role">
        {place.role}
      </DrawerItem>
      {place.controlPlaneName === undefined ? null : (
        <DrawerItem name="Control plane name" data-testid="capi-machine-place-control-plane-name">
          {`cluster.x-k8s.io/control-plane-name=${place.controlPlaneName}`}
          <p className={styles.remark}>{MACHINE_DETAIL_WORDS.controlPlaneNameNote}</p>
        </DrawerItem>
      )}
    </div>
  );
}

// Node ("The details", 4)

// For how long the copy control says "copied".
const COPIED_SHOWN = 3_000;

// The copy control of the provider ID, a button with its label (ROADMAP.md, "Out of scope"; "Keyboard and focus"): it
// writes the text to the clipboard, and where the frame has no clipboard, or refuses it, selects the text beside it,
// so that the keys of the system copy it. It never throws: the section stays.
function CopyButton({ text, label, select }: { text: string; label: string; select: () => void }) {
  const [copied, setCopied] = useState(false);

  // "copied" is said of the press alone: the control offers the copy again after a few seconds.
  useEffect(() => {
    if (!copied) return undefined;

    const timer = setTimeout(() => setCopied(false), COPIED_SHOWN);

    return () => clearTimeout(timer);
  }, [copied]);

  const copy = () => {
    try {
      const clipboard = (navigator as { clipboard?: { writeText?: (value: string) => Promise<void> } }).clipboard;

      if (typeof clipboard?.writeText !== "function") {
        select();
        return;
      }
      clipboard.writeText(text).then(
        () => setCopied(true),
        () => select(),
      );
    } catch {
      select();
    }
  };

  return (
    <button
      type="button"
      className={`${styles.textButton} ${styles.label}`}
      data-testid="capi-machine-copy-provider-id"
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        copy();
      }}
    >
      {copied ? "copied" : "copy"}
    </button>
  );
}

function ProviderIdRow({ providerID }: { providerID: string }) {
  const value = useRef<HTMLSpanElement>(null);
  const select = () => {
    const element = value.current;
    const selection = window.getSelection();

    if (element === null || selection === null) return;

    const range = document.createRange();

    range.selectNodeContents(element);
    selection.removeAllRanges();
    selection.addRange(range);
  };

  return (
    <DrawerItem name="Provider ID" data-testid="capi-machine-provider-id">
      <span ref={value} className={styles.annotation}>
        {providerID}
      </span>
      <CopyButton text={providerID} label="Copy the provider ID" select={select} />
    </DrawerItem>
  );
}

function ReportLineView({ line }: { line: ReportLine }) {
  return (
    <div data-testid="capi-machine-report">
      {`${line.label}: ${line.text}`}
      {line.deprecated === true ? <Deprecated /> : null}
    </div>
  );
}

// What the Node reports of itself, one line each, and behind "More", a disclosure button with its state, the rest
// ("The details", 4; "Keyboard and focus"): a native button, so that Enter and Space press it.
function ReportsRow({ reports, more }: { reports: readonly ReportLine[]; more: readonly ReportLine[] }) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <DrawerItem name={MACHINE_DETAIL_WORDS.reports} data-testid="capi-machine-reports">
      {reports.map((line) => (
        <ReportLineView key={line.label} line={line} />
      ))}
      {more.length === 0 ? null : (
        <>
          <button
            type="button"
            className={styles.textButton}
            data-testid="capi-machine-more"
            aria-expanded={open}
            aria-controls={id}
            onClick={(event) => {
              event.stopPropagation();
              setOpen((shown) => !shown);
            }}
          >
            {MACHINE_DETAIL_WORDS.more}
          </button>
          <div id={id} hidden={!open} data-testid="capi-machine-more-lines">
            {open ? more.map((line) => <ReportLineView key={line.label} line={line} />) : null}
          </div>
        </>
      )}
    </DrawerItem>
  );
}

function NodeView({ section, links }: { section: NodeSection; links: MachineLinks }) {
  return (
    <div data-testid="capi-machine-section-node">
      <DrawerTitle>Node</DrawerTitle>
      {section.state === "node" ? (
        <DrawerItem name="Name" data-testid="capi-machine-node-name">
          <Marks>
            {section.gone === undefined ? null : (
              <MarkView mark={{ word: MACHINE_WORDS.gone, tone: "error" }} data-testid="capi-machine-node-gone" />
            )}
            <span>{section.name}</span>
          </Marks>
          {section.gone === undefined ? null : <Lines lines={section.gone.lines} links={links.messages} />}
        </DrawerItem>
      ) : (
        // With no Node yet, the reason and the message of `NodeReady` stand in the place of the name (fact 5): the
        // state is the content.
        <DrawerItem name="Name" data-testid="capi-machine-node-none">
          <div>{section.tooltip[0] ?? "No Node."}</div>
          <Lines lines={section.lines} links={links.messages} />
        </DrawerItem>
      )}
      {section.addresses.length === 0 ? null : (
        <DrawerItem name="Addresses" data-testid="capi-machine-node-addresses">
          {section.addresses.map((entry, index) => (
            <div key={`${index}-${entry.type}-${entry.address}`}>{`${entry.type} ${entry.address}`}</div>
          ))}
        </DrawerItem>
      )}
      {section.failureDomain === undefined ? null : (
        <DrawerItem name="Failure domain" data-testid="capi-machine-node-failure-domain">
          {section.failureDomain}
        </DrawerItem>
      )}
      {section.providerID === undefined ? null : <ProviderIdRow providerID={section.providerID} />}
      {section.state === "node" && section.reports.length > 0 ? (
        <ReportsRow reports={section.reports} more={section.more} />
      ) : null}
    </div>
  );
}

// Versions ("The details", 5; P4)

function VersionsView({ section, links }: { section: VersionsSection; links: MachineLinks }) {
  return (
    <div data-testid="capi-machine-section-versions">
      <DrawerTitle>Versions</DrawerTitle>
      <DrawerItem name={capitalized(MACHINE_WORDS.wanted)} data-testid="capi-machine-version-wanted">
        {section.wanted === undefined ? (
          <WithTooltip tooltip="spec.version is not set." expandable={false}>
            N/A
          </WithTooltip>
        ) : (
          section.wanted
        )}
      </DrawerItem>
      <DrawerItem name={capitalized(MACHINE_WORDS.reported)} data-testid="capi-machine-version-reported">
        <Marks>
          {section.mark === undefined ? null : <MarkView mark={section.mark} data-testid="capi-machine-version-mark" />}
          {section.reported === undefined ? (
            <WithTooltip tooltip={section.reportedWhy ?? ""} expandable={false}>
              N/A
            </WithTooltip>
          ) : (
            <span>{section.reported}</span>
          )}
        </Marks>
        <Lines lines={section.lines} links={links.messages} />
      </DrawerItem>
    </div>
  );
}

// Certificates ("The details", 6; P5)

// The time left before a date, as a duration of the host from now, "in <duration>", or "expired <duration> ago" once
// it has passed, in the tone that P5 gives it, with why it has none in its tooltip. The view that holds it renders
// again on its tick, so the words follow the clock; for a Machine that is not there any more they are said at the
// instant at which the tone beside them was computed.
function TimeLeft({ at, tone, why }: { at: Time; tone: Tone | undefined; why: string | undefined }) {
  const keptAt = useContext(KeptAt);
  const instant = instantOf(at);

  if (instant === undefined) return null;

  const left = instant - (keptAt ?? Date.now());
  const words = left > 0 ? `in ${duration(left)}` : `expired ${duration(-left)} ago`;
  const shown =
    tone === undefined ? (
      <span data-testid="capi-machine-certificates-left">{words}</span>
    ) : (
      <MarkView mark={{ word: words, tone }} data-testid="capi-machine-certificates-left" />
    );

  return why === undefined ? (
    shown
  ) : (
    <WithTooltip tooltip={why} expandable={false} data-testid="capi-machine-certificates-why">
      {shown}
    </WithTooltip>
  );
}

function CertificatesView({ section }: { section: CertificatesSection }) {
  const { expiresAt, threshold } = section;

  return (
    <div data-testid="capi-machine-section-certificates">
      <DrawerTitle>Certificates</DrawerTitle>
      <DrawerItem name="Expiry" data-testid="capi-machine-certificates-expiry">
        {expiresAt === undefined ? (
          <WithTooltip tooltip={section.why ?? ""} expandable={false} data-testid="capi-machine-certificates-none">
            N/A
          </WithTooltip>
        ) : (
          <Marks>
            <span>
              <Instant since={expiresAt} />
            </span>
            <TimeLeft at={expiresAt} tone={section.tone} why={section.why} />
          </Marks>
        )}
      </DrawerItem>
      {threshold.state === "days" ? (
        <DrawerItem name="Threshold" data-testid="capi-machine-certificates-threshold">
          {MACHINE_DETAIL_WORDS.rolledBefore(threshold.days)}
        </DrawerItem>
      ) : threshold.state === "pending" ? (
        <DrawerItem name="Threshold">
          <Pending />
        </DrawerItem>
      ) : null}
    </div>
  );
}

// Deletion ("The details", 7; P6)

// For how long since an instant that the project wrote: the duration of the host, which follows the time, and, for a
// Machine that is not there any more, the duration at the instant at which its states were computed.
function Lasting({ since }: { since: Time }) {
  const keptAt = useContext(KeptAt);
  const instant = instantOf(since);

  return keptAt === undefined || instant === undefined ? <Duration since={since} /> : <>{duration(keptAt - instant)}</>;
}

// The limit of a stage, from `spec.deletion`: "limit <duration>", with what it counts from for the Node at v1.14.4 and
// why in its tooltip, or "no limit" where the project sets none; nothing for a stage that has no limit.
function LimitWords({ stage }: { stage: StageView }) {
  const { limit } = stage;

  if (limit === undefined) return null;
  if (limit === "none")
    return <span data-testid="capi-machine-stage-limit">{`, ${MACHINE_DETAIL_WORDS.noLimit}`}</span>;

  const words = `${MACHINE_DETAIL_WORDS.limit} ${duration(limit.seconds * 1000)}`;

  return stage.limitFrom === "deletionTimestamp" ? (
    <>
      {", "}
      <WithTooltip
        tooltip={MACHINE_DETAIL_WORDS.nodeLimitNote}
        expandable={false}
        data-testid="capi-machine-stage-limit"
      >
        {`${words} ${MACHINE_DETAIL_WORDS.fromDeletionStart}`}
      </WithTooltip>
    </>
  ) : (
    <span data-testid="capi-machine-stage-limit">{`, ${words}`}</span>
  );
}

// A stage of the deletion (P6): the reason of `Deleting` as written beside the label of the stage that it names, the
// state of the stage, when it started and for how long, its limit, why it was skipped or did not run, and the message
// of the condition nested, the Pods that hold a drain line by line.
function StageRow({ stage, links }: { stage: StageView; links: MachineLinks }) {
  const { state, startedAt, endedAt } = stage;
  const started = instantOf(startedAt);
  const ended = instantOf(endedAt);
  // The limit is said of a stage that runs, that has not started, or that the controller left behind.
  const limited = state === "in-progress" || state === "not-yet" || state === "skipped";

  return (
    <DrawerItem name={stage.label} data-testid="capi-machine-stage">
      <span data-testid="capi-machine-stage-state" data-stage={stage.id} data-state={state}>
        {stage.reason === undefined ? "" : `${stage.reason}, `}
        {STAGE_STATE_WORDS[state]}
      </span>
      {startedAt === undefined ? null : state === "in-progress" ? (
        <span className={styles.since}>
          {" since "}
          <Instant since={startedAt} />
          {", "}
          <Lasting since={startedAt} />
        </span>
      ) : (
        <span className={styles.since}>
          {", started "}
          <Instant since={startedAt} />
          {started === undefined || ended === undefined ? null : `, lasted ${duration(ended - started)}`}
        </span>
      )}
      {limited ? <LimitWords stage={stage} /> : null}
      {stage.why === undefined ? null : (
        <p className={styles.remark} data-testid="capi-machine-stage-why">
          {stage.why}
        </p>
      )}
      <Lines lines={stage.lines} links={links.messages} />
    </DrawerItem>
  );
}

function DeletionView({ section, links }: { section: DeletionSection; links: MachineLinks }) {
  return (
    <div data-testid="capi-machine-section-deletion">
      <DrawerTitle>Deletion</DrawerTitle>
      <DrawerItem name="Started" data-testid="capi-machine-deletion-started">
        <Instant since={section.startedAt} />
        {", "}
        <Lasting since={section.startedAt} />
      </DrawerItem>
      {section.other === undefined ? null : (
        // A reason of `Deleting` that names no stage, as written, beside no stage.
        <DrawerItem name="Deleting" data-testid="capi-machine-deletion-other">
          {section.other.reason}
          <Lines lines={section.other.lines} links={links.messages} />
        </DrawerItem>
      )}
      {section.stages.map((stage) => (
        <StageRow key={stage.id} stage={stage} links={links} />
      ))}
    </div>
  );
}

// Bootstrap and Infrastructure ("The details", 8; P8)

// A KubeadmConfig that a Machine names: a button that opens its node in the tree of the Cluster of the Machine, from
// every view, never the details of the host, with no read of it (decided by the maintainer on 2026-12-08; DESIGN.md,
// "Navigation"). Decided while implementing, under the delegation for M2: text with why while the Cluster is not
// known, in the words of the Cluster of the section Place, with the spinner while the Clusters load.
function NodeReferenceValue({
  reference,
  openNode,
  testId,
}: {
  reference: MachineNodeReferenceView;
  openNode: (node: string) => void;
  testId: string;
}) {
  const { kind, name, group, node, cluster } = reference;

  if (cluster.state === "known") {
    return (
      <span data-testid={testId}>
        {`${kind} `}
        <TextButton onOpen={() => openNode(node)} opens={`node:${node}`}>
          {name}
        </TextButton>
      </span>
    );
  }
  return (
    <>
      <WithTooltip tooltip={group} expandable={false} data-testid={testId}>
        {`${kind} ${name}`}
      </WithTooltip>
      {cluster.state === "pending" ? (
        <>
          {" "}
          <Pending />
        </>
      ) : (
        <>
          <p className={styles.remark} data-testid={`${testId}-unread`}>
            {cluster.why}
          </p>
          <Refusal messages={cluster.messages} permission={cluster.permission} />
        </>
      )}
    </>
  );
}

// The object of a reference of a Machine: in the tree, a button that opens its node, when the tree holds it; a link to
// the details of the host, at the version of its contract, when the view read it; and otherwise its kind and its name
// as text, with its group in its tooltip and why it opens nothing under it (SPEC-0004, P18; SPEC-0005, P5, P12). A
// KubeadmConfig opens its node in the tree from every view (`NodeReferenceValue`).
function ReferenceValue({
  reference,
  node,
  openNode,
  testId,
}: {
  reference: MachineReferenceView;
  node: string | undefined;
  openNode: ((node: string) => void) | undefined;
  testId: string;
}) {
  const { kind, name, group, read } = reference;

  if (node !== undefined && openNode !== undefined) {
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

  const why =
    read.state !== "unread"
      ? undefined
      : read.reason === "not-found"
        ? UNREAD_WORDS[read.reason]
        : `Not read. ${UNREAD_WORDS[read.reason]}`;

  return (
    <>
      <WithTooltip tooltip={group} expandable={false} data-testid={testId}>
        {`${kind} ${name}`}
      </WithTooltip>
      {read.state === "pending" ? (
        <>
          {" "}
          <Pending />
        </>
      ) : null}
      {why === undefined ? null : (
        <p className={styles.remark} data-testid={`${testId}-unread`}>
          {why}
        </p>
      )}
      {read.state === "unread" ? (
        <Refusal messages={read.failures.map((failure) => failure.message)} permission={reference.permission} />
      ) : null}
    </>
  );
}

// A flag of `status.initialization` (SPEC-0004, P27; DESIGN.md, "Words"): Yes, No or Unknown, with why in its tooltip
// where the section gives one, as for a Machine whose bootstrap data the user gave (fact 5).
function FlagRow({ flag, testId }: { flag: MachineReferenceSection["flag"]; testId: string }) {
  const { answer } = flag;
  const why = answer.answer === "Unknown" ? "The Machine has no status yet." : flag.tooltip;
  const word = <span data-testid="capi-details-answer">{answer.answer}</span>;

  return (
    <DrawerItem name={flag.label} data-testid={testId}>
      {why === undefined ? (
        word
      ) : (
        <WithTooltip tooltip={why} expandable={false}>
          {word}
        </WithTooltip>
      )}
    </DrawerItem>
  );
}

function ReferenceSectionView({
  title,
  id,
  section,
  node,
  links,
}: {
  title: string;
  id: "bootstrap" | "infrastructure";
  section: MachineReferenceSection;
  node: string | undefined;
  links: MachineLinks;
}) {
  const { reference } = section;

  return (
    <div data-testid={`capi-machine-section-${id}`}>
      <DrawerTitle>{title}</DrawerTitle>
      {reference === undefined ? null : (
        <DrawerItem name="Object">
          {reference.form === "node" ? (
            <NodeReferenceValue
              reference={reference}
              openNode={links.openNode}
              testId={`capi-machine-${id}-reference`}
            />
          ) : (
            <ReferenceValue
              reference={reference}
              node={node}
              openNode={links.nodes?.open}
              testId={`capi-machine-${id}-reference`}
            />
          )}
        </DrawerItem>
      )}
      {section.dataSecretName === undefined ? null : (
        // The name of the data Secret, text: the view never reads it (SPEC-0001, A3).
        <DrawerItem name={capitalized(MACHINE_DETAIL_WORDS.dataSecret)} data-testid="capi-machine-data-secret">
          {`${section.dataSecretName}, ${MACHINE_DETAIL_WORDS.dataSecretNote}`}
        </DrawerItem>
      )}
      <FlagRow flag={section.flag} testId={`capi-machine-${id}-flag`} />
    </div>
  );
}

// Readiness gates and taints ("The details", 9 and 10)

function GatesView({ gates }: { gates: readonly GateView[] }) {
  return (
    <div data-testid="capi-machine-section-gates">
      <DrawerTitle>Readiness gates</DrawerTitle>
      {gates.map((gate) => (
        <DrawerItem key={gate.type} name={gate.type} className={styles.condition} data-testid="capi-machine-gate">
          <Marks>
            {gate.condition === undefined ? (
              <span>not written yet</span>
            ) : (
              <>
                <MarkView
                  mark={{ word: gate.condition.weight, tone: weightTone(gate.condition.weight) }}
                  data-testid="capi-machine-gate-weight"
                />
                <span>{`${gate.condition.status ?? "N/A"}, ${gate.condition.reason ?? "N/A"}`}</span>
              </>
            )}
          </Marks>
          {`, polarity ${gate.polarity}`}
          {gate.ofKubeadm ? ", of its KubeadmControlPlane" : ""}
        </DrawerItem>
      ))}
    </div>
  );
}

function TaintsView({ taints }: { taints: readonly TaintView[] }) {
  return (
    <div data-testid="capi-machine-section-taints">
      <DrawerTitle>Taints</DrawerTitle>
      {taints.map((taint, index) => (
        <DrawerItem
          key={`${index}-${taint.key}`}
          name={taint.key}
          className={styles.condition}
          data-testid="capi-machine-taint"
        >
          {[
            taint.value === undefined ? undefined : `value ${taint.value}`,
            `effect ${taint.effect === "" ? "N/A" : taint.effect}`,
            taint.propagation === undefined ? undefined : `propagation ${taint.propagation}`,
          ]
            .filter((words): words is string => words !== undefined)
            .join(", ")}
        </DrawerItem>
      ))}
      <p className={styles.remark} data-testid="capi-machine-taints-note">
        {`${MACHINE_DETAIL_WORDS.taintsNote}.`}
      </p>
    </div>
  );
}

// The shared sections (P1)

export interface MachineSectionsProps {
  readonly details: MachineDetails;
  // The row of the Machine, with what the status model computed for it: the Status section is its.
  readonly row: MachineRow;
  readonly links: MachineLinks;
  // The section Place of the Machine, which the tree leaves to the place of its node (SPEC-0005, P17).
  readonly place: boolean;
  // The lines of the read of the providers, after the notes, and the time of a read of it that is not followed
  // (SPEC-0006, P20).
  readonly providers: ProvidersOfNode;
  // The refresh of the Machines that failed and left this one as it was last read, which the Status says (SPEC-0004,
  // P25, P26): none in the tree, which says it in its notices.
  readonly reads?: readonly ReadFailureView[];
}

// The sections of the details of a Machine that are the Machine's, one content wherever its details open (P1), each
// left out when it has nothing to show and inside an error boundary of its own, keyed by the version of the Machine,
// which a watch changes with it.
export function MachineSections({ details, row, links, place, providers, reads }: MachineSectionsProps) {
  const resetKey = versionOf(details.machine);

  return (
    <>
      <Section resetKey={resetKey}>
        <NodeStatusView
          status={machineStatusSection(row)}
          links={links.messages}
          providers={providers}
          reads={reads}
          testId="capi-details-section-status"
        />
      </Section>
      {place ? (
        <Section resetKey={resetKey}>
          <PlaceView place={details.place} row={row} links={links} />
        </Section>
      ) : null}
      <Section resetKey={resetKey}>
        <NodeView section={details.node} links={links} />
      </Section>
      <Section resetKey={resetKey}>
        <VersionsView section={details.versions} links={links} />
      </Section>
      {details.certificates === undefined ? null : (
        <Section resetKey={resetKey}>
          <CertificatesView section={details.certificates} />
        </Section>
      )}
      {details.deletion === undefined ? null : (
        <Section resetKey={resetKey}>
          <DeletionView section={details.deletion} links={links} />
        </Section>
      )}
      {details.bootstrap === undefined ? null : (
        <Section resetKey={resetKey}>
          <ReferenceSectionView
            title="Bootstrap"
            id="bootstrap"
            section={details.bootstrap}
            node={links.nodes?.bootstrap}
            links={links}
          />
        </Section>
      )}
      {details.infrastructure === undefined ? null : (
        <Section resetKey={resetKey}>
          <ReferenceSectionView
            title="Infrastructure"
            id="infrastructure"
            section={details.infrastructure}
            node={links.nodes?.infrastructure}
            links={links}
          />
        </Section>
      )}
      {details.readinessGates.length === 0 ? null : (
        <Section resetKey={resetKey}>
          <GatesView gates={details.readinessGates} />
        </Section>
      )}
      {details.taints.length === 0 ? null : (
        <Section resetKey={resetKey}>
          <TaintsView taints={details.taints} />
        </Section>
      )}
      {details.conditions === undefined || details.conditions.length === 0 ? null : (
        <Section resetKey={resetKey}>
          <ConditionsView conditions={details.conditions} links={links.messages} />
        </Section>
      )}
    </>
  );
}

// The clock of a view of one Machine: it renders again at the earliest time at which what it shows changes, and on a
// tick, every half minute, for the time left of the certificates, which follows the time (P5). A component with timers
// of its own, never a memo keyed on the time of a render. A view that keeps what it showed of a Machine that is not
// there any more runs none: what it shows changes no more.
const TICK = 30_000;

// The longest wait that the timer of a time to come takes, a day: a timer of the browser takes no wait beyond
// 2^31 - 1 ms, and fires at once for one.
const LONGEST_WAIT = 86_400_000;

function useClock(next: number | undefined, running = true): void {
  const [, setTick] = useState(0);
  // Whether the time to come is within a day: a later one waits for the tick, which renders the view again until it
  // finds that time near, and the timer is set then, for that instant.
  const near = running && next !== undefined && next - Date.now() <= LONGEST_WAIT;

  useEffect(() => {
    if (!running) return undefined;

    const timer = setInterval(() => setTick((tick) => tick + 1), TICK);

    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (next === undefined || !near) return undefined;

    const timer = setTimeout(() => setTick((tick) => tick + 1), Math.max(0, next - Date.now()));

    return () => clearTimeout(timer);
  }, [next, near]);
}

// The earliest time after now at which what the view shows of a Machine changes: the time that the result of the
// model names (SPEC-0003, "How a view uses it"), and the instant at which a stage of its deletion that is in progress
// reaches its limit, when it reads skipped, since the controller moves on (P6): the limit counts from the start of
// the stage, or from the start of the deletion for the Node at v1.14.4.
function nextChangeOf(
  row: MachineRow | undefined,
  details: MachineDetails | undefined,
  now: number,
): number | undefined {
  const deletion = details?.deletion;
  const limits = (deletion?.stages ?? []).map((stage) => {
    if (stage.state !== "in-progress" || typeof stage.limit !== "object") return undefined;

    const from = instantOf(stage.limitFrom === "deletionTimestamp" ? deletion?.startedAt : stage.startedAt);

    return from === undefined ? undefined : from + stage.limit.seconds * 1000;
  });

  return [row?.status.changesAt, ...limits]
    .filter((instant): instant is number => instant !== undefined && instant > now)
    .reduce<number | undefined>(
      (earliest, instant) => (earliest === undefined ? instant : Math.min(earliest, instant)),
      undefined,
    );
}

// The details of a Machine in the tree

// What the details of the node of a Machine take of the read of the tree: the index of its context, and the kinds of a
// provider that the tree read, by `group/kind` (SPEC-0005, P6).
export interface TreeMachineContext {
  readonly index: ContextIndex;
  readonly objects: ReadonlyMap<string, ProviderKindObjects> | undefined;
}

export interface NodeMachineSectionsProps {
  readonly machine: MachineOfNode;
  readonly context: TreeMachineContext;
  // What the names in a message open, in the tree.
  readonly links: MessageLinks;
  // Selects a node of the tree and opens its details, in the same page (SPEC-0005, P5).
  readonly openNode: (node: string) => void;
  readonly providers: ProvidersOfNode;
}

// The shared sections for the node of a Machine in the tree of its Cluster (P1; SPEC-0005, P17), in the place of the
// status, the facts and the conditions of the node, with the row that the tree computed and the links of the tree:
// the Cluster is its root, the owner a node, and the bootstrap object and the infrastructure machine their nodes where
// the tree holds them (SPEC-0005, P5). The section Place of the Machine is left to the place of the node. An observer:
// the sections read the items of the stores of the tree as they render.
export const NodeMachineSections = observer(
  ({ machine, context, links, openNode, providers }: NodeMachineSectionsProps) => {
    const { row } = machine;
    const now = Date.now();
    const details = machineDetailsOf(context.index, row, now, context.objects);
    const { cluster } = details.place;
    const root = addressOf(CORE, "Cluster", cluster.name);
    const machineLinks: MachineLinks = {
      openCluster: () => openNode(root),
      openOwner: (owner) => openNode(owner.node),
      openNode,
      messages: links,
      opens: { cluster: () => `node:${root}`, owner: (node) => `node:${node}` },
      nodes: { ...machine.references, open: openNode },
    };

    useClock(nextChangeOf(row, details, now));

    return <MachineSections details={details} row={row} links={machineLinks} place={false} providers={providers} />;
  },
);

// The view of one Machine, on the page of the Machines and in the panel

// The reads that a view of one Machine takes: those of every source, with the Machines and the objects of the kinds
// of a provider that the Machines name, by `group/kind` (P7, P8). The page of the Machines gives its own, and the read
// of one Machine outside the namespaces of the filter the stores that it built.
export interface MachineSource extends ClusterSource {
  machines(): KindObjects<MachineObject>;
  providerObjects(): ReadonlyMap<string, ProviderKindObjects>;
}

export interface MachineViewProps {
  readonly source: MachineSource;
  readonly namespace: string;
  readonly name: string;
  readonly host: ViewHost;
  // The metadata of the host, which the details of the extension show and the panel leaves to the host (SPEC-0004,
  // P16, P32).
  readonly metadata: boolean;
}

// The metadata of the host, with the namespace as its badge, the owners where the host puts them, the owner that the
// view read a link to its node in the tree of its Cluster and the others text ("The details", 1; SPEC-0004, P32;
// SPEC-0005, P5), and the annotations in a row of their own, after the labels (SPEC-0005, P20).
function MetadataView({ object, owner, links }: { object: Machine; owner: OwnerRead; links: MachineLinks }) {
  const owners = object.getOwnerRefs();
  const namespace = object.getNs();

  return (
    <div data-testid="capi-details-section-metadata">
      <HostMeta object={object} shown={["creationTimestamp", "deletionTimestamp", "name"]} />
      {namespace === undefined ? null : (
        <DrawerItem name="Namespace" data-testid="capi-details-namespace">
          <NamespaceSelectBadge namespace={namespace} />
        </DrawerItem>
      )}
      <HostMeta object={object} shown={["labels"]} />
      <AnnotationsRow annotations={annotationsOf(object as unknown as KubeObjectData)} />
      <HostMeta object={object} shown={["finalizers"]} />
      {owners.length === 0 ? null : (
        <DrawerItem name="Controlled By" data-testid="capi-details-owners">
          {owners.map((reference) => (
            <p key={`${reference.kind}/${reference.name}`}>
              {`${reference.kind} `}
              {owner.state === "found" && owner.kind === reference.kind && owner.name === reference.name ? (
                <TextButton onOpen={() => links.openOwner(owner)} opens={links.opens.owner(owner.node)}>
                  {reference.name}
                </TextButton>
              ) : (
                reference.name
              )}
            </p>
          ))}
        </DrawerItem>
      )}
      <HostMeta object={object} shown={["managedFields"]} />
    </div>
  );
}

// What a view showed of its Machine, kept for a Machine that is not there any more.
interface Shown {
  readonly key: string;
  readonly row: MachineRow;
  readonly details: MachineDetails;
  // The instant of that computation, at which a view that keeps it says the words that follow the clock.
  readonly at: number;
}

// The view of one Machine: its state, or its sections, from the reads of a source. Its states are those of a view of
// one Cluster, by the same rule and in the same words (`clusterViewOf`; SPEC-0004, P25, "The states that are not the
// happy one"; DESIGN.md, "Words"): while the Machines of the namespace load it shows the spinner of the host; a
// namespace that the user may not list is said as a refusal, and one held back after a load or a refresh that failed
// as that, a refresh with its time, each with the message of each answer and the permission; a Machine that its
// namespace, which was read, does not hold is said so. A Machine that its store still holds after a refresh that
// failed is shown as it was last read, and its Status says the refresh, as the one of a Cluster does. A Machine that
// was shown and that its namespace, which was read, no longer holds keeps what it showed, with a line that says that it
// is not there any more ("The states that are not the happy one").
export const MachineView = observer(({ source, namespace, name, host, metadata }: MachineViewProps) => {
  const [memo] = useState(() => new StatusMemo());
  const kept = useRef<Shown | undefined>(undefined);
  const key = detailsAddressOf(namespace, name);
  const view = clusterViewOf(source.reads, source.machines(), namespace, name);
  const machine = view.state === "found" ? view.cluster : undefined;
  const now = Date.now();
  // The read of the providers of the frame, which the Status says after its notes (SPEC-0006, P20).
  const providers = providersObjects();

  memo.sweep();

  if (machine !== undefined) {
    // The indexes of the source, built again only when what they read changes, and the kinds of P8 read as the view
    // renders, never behind a memo: no index holds them.
    const index = source.index();
    const row = machineRowOf(index, machine, now, memo);

    kept.current = { key, row, details: machineDetailsOf(index, row, now, source.providerObjects()), at: now };
  } else if (kept.current?.key !== key) {
    kept.current = undefined;
  }

  // Only a namespace that was read tells that its Machine is gone: one that could not be read says so instead.
  const shown = machine !== undefined || view.state === "not-found" ? kept.current : undefined;

  // A Machine that is not there any more changes no more: what it showed is kept as it was, with no clock.
  useClock(machine === undefined ? undefined : nextChangeOf(shown?.row, shown?.details, now), machine !== undefined);

  if (shown === undefined) {
    // No Machine to show: the state of the view, in the words of a view of one Cluster.
    return view.state === "found" ? null : (
      <ViewState namespace={namespace} name={name} view={view} of={MACHINE_VIEW} />
    );
  }

  const { row, details } = shown;
  const { cluster } = details.place;
  // The Machines alone: the kinds of the context of this one are said in the sections that need them.
  const machinesKey = source.machines().key;
  const machines = source.kinds().filter((kind) => kind.key === machinesKey);
  const reads = readFailuresOf(source.reads, machines, namespace);
  // The owner and the names of a message open the tree of the Cluster of the Machine at their node (SPEC-0005, P5).
  const openNode = (node: string) => host.openTree(cluster.namespace, cluster.name, node);
  const links: MachineLinks = {
    openCluster: host.openCluster,
    openOwner: (owner) => openNode(owner.node),
    openNode,
    // A name in a message of a Machine is text: the view reads no object by the name that a message gives.
    messages: { target: () => ({ form: "text" }), openCluster: host.openCluster, openNode },
    opens: {
      cluster: (clusterNamespace, clusterName) => `cluster:${detailsAddressOf(clusterNamespace, clusterName)}`,
      owner: (node) => `node:${node}`,
    },
  };

  return (
    <div className={styles.details} data-testid="capi-machine-details-view">
      <ErrorBoundary resetKey={versionOf(row.machine)}>
        <KeptAt.Provider value={machine === undefined ? shown.at : undefined}>
          {machine === undefined ? (
            <div className={styles.state} role="status" data-testid="capi-details-gone">
              This Machine is not there any more: what it showed is kept until the details close.
            </div>
          ) : null}
          {metadata ? (
            <Section resetKey={versionOf(row.machine)}>
              <MetadataView object={row.machine as unknown as Machine} owner={details.place.owner} links={links} />
            </Section>
          ) : null}
          <MachineSections
            details={details}
            row={row}
            links={links}
            place={true}
            providers={{ lines: providersLines(providers), readOnce: readOnceAt(providers) }}
            reads={reads}
          />
        </KeptAt.Provider>
      </ErrorBoundary>
    </div>
  );
});

// A view of one Machine that reads its namespace through stores of its own (P7; SPEC-0004, P31): the Machine, its
// Cluster, the control plane of its Cluster, its owner, the control plane Machines of its Cluster, the health checks
// of its namespace and the objects of the providers that it names, and nothing else. The reads are made once for the
// view, and run while it is mounted, from the effect that it opens.
const OwnMachineView = observer((props: Omit<MachineViewProps, "source">) => {
  const [read] = useState(() => new ClusterNamespaceRead(props.namespace, props.name, MACHINE_VIEW_KINDS));

  useEffect(() => read.start(), [read]);

  return <MachineView {...props} source={read} />;
});

// Whether the reads that a page published are those of a list of Machines: the page of the Clusters publishes its own
// too, which hold no Machine of the list and none of the kinds of P8.
function isSourceOfMachines(source: ClusterSource): source is MachineSource {
  return "machines" in source && "providerObjects" in source;
}

// Whether the reads of a page of Machines cover a namespace for a view of one Machine: the page reads the namespaces
// that its filter selects, and follows them, but after a read of its Machines, or of its Clusters, over the whole
// cluster that the host does not follow (SPEC-0004, P34), or where it does not follow one of its kinds past the budget
// of its watches (SPEC-0004, P19); then the view reads with stores of its own, a watch of its namespace for each kind,
// so that a change of its Machine, or of what its sections read, reaches it whatever the page follows (SPEC-0004, P16).
function readsMachines(source: MachineSource, namespace: string): boolean {
  const keys = [source.machines().key, source.clusters().key, ...source.kinds().map((kind) => kind.key)];

  if (keys.some((key) => key !== undefined && isNotFollowed(source.reads, key))) return false;
  return source.reads.filter?.namespaces.includes(namespace) ?? false;
}

// The view of one Machine from the reads of the page of the Machines when that page reads the namespace of the
// Machine, and otherwise from stores of its own (P7): the details of the extension take the reads of their page, and
// the panel in the details of the host those of the page that is mounted, when one is and its rows are Machines.
export const SourcedMachineView = observer((props: Omit<MachineViewProps, "source"> & { page?: MachineSource }) => {
  const { page, ...view } = props;
  const mounted = mountedPageSource();
  const source = page ?? (mounted !== undefined && isSourceOfMachines(mounted) ? mounted : undefined);

  // Each keyed by the address: what a view holds of one Machine, the state of its copy control and of "More" among it,
  // never passes to the Machine that the same drawer or the same panel shows next.
  const key = detailsAddressOf(view.namespace, view.name);

  if (source !== undefined && readsMachines(source, view.namespace)) {
    return <MachineView key={key} {...view} source={source} />;
  }
  return <OwnMachineView key={key} {...view} />;
});

export interface MachinePanelProps extends Renderer.Component.KubeObjectDetailsProps<Machine> {
  readonly openCluster: ViewHost["openCluster"];
  readonly openTree: ViewHost["openTree"];
  readonly openMachine: ViewHost["openMachine"];
  readonly openMachines: ViewHost["openMachines"];
}

// The panel in the details of the host (SPEC-0004, P16, S5): the same content, after the metadata of the host,
// without them. It reads the namespace and the name of the object that the host hands it, and shows the Machine from
// its reads, never that object, which the host follows only while a subscription of its own covers its namespace (P7).
// Its references to the views of the extension open them with the navigation of the extension, so the details of the
// host close as they open.
export const MachinePanel = observer(
  ({ object, openCluster, openTree, openMachine, openMachines }: MachinePanelProps) => (
    <SourcedMachineView
      namespace={object.getNs() ?? ""}
      name={object.getName()}
      host={{ openCluster, openTree, openMachine, openMachines }}
      metadata={false}
    />
  ),
);

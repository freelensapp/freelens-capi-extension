/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a Machine (SPEC-0008, "The details", P1, P5, P6, P7), in three places:
//
// - the details of the extension, which a row of the page of the Machines opens: the `Drawer` of the host that the page
//   renders over its list, with the metadata of the host first, the namespace as the namespace badge and the owner that
//   the view read as the link of the section Place (SPEC-0004, P32; SPEC-0005, P5; SPEC-0009, P11; SPEC-0010, P14);
// - the panel in the details of the host, registered with `kubeObjectDetailItems` at priority 250, after the metadata
//   of the host, without them and without the events (SPEC-0004, P16, S5; SPEC-0017, P7);
// - the details of the node of a Machine in the tree of its Cluster, where the metadata and the section Place are those
//   of the node (SPEC-0005, P17).
//
// The sections that are the Machine's are one content in the three (P1), from the pure functions of
// `src/common/views/machine-details.ts` and, for the Status, of `node-details.ts`: Status, Place, Node, Versions,
// Certificates, Deletion, Bootstrap, Infrastructure, Readiness gates, Taints and Conditions, each left out when it has
// nothing to show and inside an error boundary of its own, keyed by the version of the Machine. What differs is what
// the caller gives: the targets of the links, `MachineLinks`, and the refresh of the Machines that failed, which the
// page and the panel say in the Status and the tree in its notices. The page and the panel open the details of the
// Cluster, those of an owner that is a MachineSet, a MachinePool or a control plane on the page of its kind (SPEC-0009,
// P11; SPEC-0010, P14; SPEC-0011, P11), those of a health check that watches the Machine on the page of the health
// checks (SPEC-0013, P12), the tree of the Cluster at the node of an owner of a kind with no page here, as the Cluster
// that owns a stand-alone Machine, and at the node of a KubeadmConfig, and the details of the host for the other
// bootstrap objects and the infrastructure machine; the tree opens its nodes (SPEC-0005, P5). A KubeadmConfig never
// opens the details of the host, from any view (decided by the maintainer on 2026-12-08).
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

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { Fragment, useContext, useEffect, useRef, useState } from "react";
import { readFailuresOf, weightTone } from "../../common/views/cluster-details";
import { clusterViewOf } from "../../common/views/cluster-view";
import { machineRowOf, StatusMemo } from "../../common/views/context";
import { detailsAddressOf, objectAddressOf } from "../../common/views/details-address";
import { clusterCell } from "../../common/views/machine-cells";
import {
  isControlPlaneOwner,
  isMachineSetOwner,
  machineDetailsOf,
  machineSubjectTarget,
} from "../../common/views/machine-details";
import { machineStatusSection } from "../../common/views/node-details";
import { versionOf } from "../../common/views/objects";
import { providersLines } from "../../common/views/providers";
import { readOnceAt } from "../../common/views/read-state";
import { addressOf } from "../../common/views/tree-address";
import {
  MACHINE_DETAIL_WORDS,
  MACHINE_DRAIN_RULES_WORDS,
  MACHINE_HEALTH_CHECKS_WORDS,
  MACHINE_MARK_WORDS,
  MACHINE_WORDS,
  STAGE_STATE_WORDS,
} from "../../common/views/words";
import { Duration, Instant, MarkView } from "../components/marks";
import { ClusterNamespaceRead, MACHINE_VIEW_KINDS } from "../reads/cluster-namespace-read";
import { mountedPageSource, readsNamespace } from "../reads/cluster-source";
import { providersObjects } from "../reads/providers-read";
import { CertificatesExpiry } from "./certificates";
import styles from "./cluster-details.module.scss";
import {
  ConditionsView,
  Deprecated,
  Lines,
  Marks,
  Pending,
  Section,
  TextButton,
  ViewState,
  viewHostOf,
} from "./cluster-details-v1beta2";
import { ObjectEvents } from "./events-section";
import { NodeDoor } from "./node-door";
import { NodeStatusView } from "./node-status";
import {
  ClusterValue,
  CopyButton,
  capitalized,
  Disclosure,
  duration,
  instantOf,
  KeptAt,
  MetadataView,
  ReferenceSectionView,
  Refusal,
  selectContent,
  useClock,
} from "./reference-sections";

import type { ReactNode } from "react";

import type { MachineObject } from "../../common/status/index";
import type { Time } from "../../common/views/cluster-cells";
import type { ReadFailureView } from "../../common/views/cluster-details";
import type { ContextIndex, KindObjects, MachineRow, ProviderKindObjects } from "../../common/views/context";
import type {
  CertificatesSection,
  DeletionSection,
  DrainRulesRead,
  GateView,
  HealthChecksRead,
  MachineDetails,
  MarkLine,
  NodeSection,
  OwnerRead,
  PlaceSection,
  ReportLine,
  StageView,
  TaintView,
  VersionsSection,
} from "../../common/views/machine-details";
import type { MachineOfNode } from "../../common/views/node-details";
import type { Refused } from "../../common/views/reference-sections";
import type { Machine } from "../api/machine/machine-v1beta2";
import type { ClusterSource } from "../reads/cluster-source";
import type { MessageLinks, Opens, ViewHost } from "./cluster-details-v1beta2";
import type { ProvidersOfNode } from "./node-status";
import type { DetailsKind, OwnerReference } from "./reference-sections";

const {
  Component: { DrawerItem, DrawerTitle, ErrorBoundary, WithTooltip },
} = Renderer;

const CORE = "cluster.x-k8s.io";

// What the states of a view of one Machine say of its kind, in the words of a view of one Cluster (SPEC-0004, P25;
// DESIGN.md, "Words"), with the permission that a read of the Machines of a namespace takes (SPEC-0001, R6.4).
const MACHINE_VIEW = {
  kind: "Machine",
  plural: "Machines",
  permission: "get, list and watch on machines of cluster.x-k8s.io",
};

// What the parts that the details of other kinds draw too say of a Machine (`reference-sections.tsx`).
const OF_MACHINE: DetailsKind = { testIds: "capi-machine", noStatus: "The Machine has no status yet." };

// An owner that the view read, and what its button opens, with what the button says that it opens, for the walk of the
// pass (SPEC-0007, P10).
type FoundOwner = Extract<OwnerRead, { state: "found" }>;

interface OwnerDoor {
  readonly open: () => void;
  readonly opens: Opens;
}

// The ways to the pages of the kinds that own a Machine.
type OwnerPages = Pick<ViewHost, "openMachineSet" | "openMachinePool" | "openControlPlane">;

// The kinds of owner that have a page, each with the owners that are of it and with the door to its details there, in
// the namespace of the Machine, where its owners are. A spec that gives another kind of owner its page adds its row here,
// before that of the control planes, which holds every kind of a provider (SPEC-0009, P11).
const OWNER_DOORS: readonly {
  readonly holds: (owner: FoundOwner) => boolean;
  readonly door: (pages: OwnerPages, namespace: string, owner: FoundOwner) => OwnerDoor;
}[] = [
  // The MachineSet (SPEC-0009, P11).
  {
    holds: isMachineSetOwner,
    door: (pages, namespace, { name }) => ({
      open: () => pages.openMachineSet(namespace, name),
      opens: `machine-set:${detailsAddressOf(namespace, name)}`,
    }),
  },
  // The MachinePool (SPEC-0010, P14).
  {
    holds: ({ group, kind }) => group === CORE && kind === "MachinePool",
    door: (pages, namespace, { name }) => ({
      open: () => pages.openMachinePool(namespace, name),
      opens: `machine-pool:${detailsAddressOf(namespace, name)}`,
    }),
  },
  // The control plane, of any provider (SPEC-0011, P11).
  {
    holds: isControlPlaneOwner,
    door: (pages, namespace, { group, kind, name }) => {
      const controlPlane = { group, kind, namespace, name };

      return {
        open: () => pages.openControlPlane(controlPlane),
        opens: `control-plane:${objectAddressOf(controlPlane)}`,
      };
    },
  },
];

// What the owner of a Machine opens, in one place for the metadata and for the section Place: the details of an owner
// whose kind has a page on that page, which `pages` opens, from the page of the Machines and from the panel (SPEC-0004,
// P6); an owner of any other kind, as the Cluster that owns a stand-alone Machine, its node in the tree of the Cluster of
// the Machine; and in the tree, which gives no `pages`, every owner its node (SPEC-0005, P5; SPEC-0009, P11).
function ownerDoorOf(
  owner: FoundOwner,
  pages: OwnerPages | undefined,
  namespace: string,
  openNode: (node: string) => void,
): OwnerDoor {
  const row = pages === undefined ? undefined : OWNER_DOORS.find(({ holds }) => holds(owner));

  return pages === undefined || row === undefined
    ? { open: () => openNode(owner.node), opens: `node:${owner.node}` }
    : row.door(pages, namespace, owner);
}

// The targets of the links of the shared sections, which the caller gives (P1): the page and the panel open the views
// of the extension, the tree its nodes.
export interface MachineLinks {
  // Opens the Cluster of the Machine: its details on the page of the Clusters, or the root of the tree.
  readonly openCluster: (namespace: string, name: string) => void;
  // What the owner of the Machine opens: its details on the page of its kind, the tree of its Cluster at its node, or
  // that node in the tree (`ownerDoorOf`).
  readonly owner: (owner: FoundOwner) => OwnerDoor;
  // Opens a node of the tree of the Cluster of the Machine, a KubeadmConfig that it names (decided by the maintainer on
  // 2026-12-08). Decided while implementing, under the delegation for M2: the page of the tree at the node, or that
  // node in the tree.
  readonly openNode: (node: string) => void;
  // What a health check that watches the Machine opens, its details on the page of the health checks (SPEC-0013, P12);
  // none in the tree, which keeps the place of its node.
  readonly healthCheck?: (namespace: string, name: string) => OwnerDoor;
  // What a drain rule that applies to the Machine opens, its details on the page of the drain rules, the same way.
  readonly drainRule?: (namespace: string, name: string) => OwnerDoor;
  // What the names in a message open.
  readonly messages: MessageLinks;
  // What the button of the Cluster says that it opens, for the walk of the pass (SPEC-0007, P10).
  readonly opensCluster: (namespace: string, name: string) => Opens;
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

// Place ("The details", 3)

// The name of an owner that the view read, a button.
function OwnerButton({ owner, links }: { owner: FoundOwner; links: MachineLinks }) {
  const { open, opens } = links.owner(owner);

  return (
    <TextButton onOpen={open} opens={opens}>
      {owner.name}
    </TextButton>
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
          <OwnerButton owner={owner} links={links} />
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
          <Refusal messages={owner.messages} permission={owner.permission} of={OF_MACHINE} />
        </>
      );
  }
}

// Objects of the namespace of the Machine by their names, a button each that opens its details, or text where the view
// opens none.
function namesOf(
  namespace: string,
  names: readonly string[],
  doorOf: ((namespace: string, name: string) => OwnerDoor) | undefined,
): { readonly name: string; readonly shown: ReactNode }[] {
  return names.map((name) => {
    const door = doorOf?.(namespace, name);

    return {
      name,
      shown:
        door === undefined ? (
          name
        ) : (
          <TextButton onOpen={door.open} opens={door.opens}>
            {name}
          </TextButton>
        ),
    };
  });
}

// Why a row of the section Place does not know its objects, with what the cluster answered.
function UnreadValue({ why, messages, permission }: { why: string } & Refused) {
  return (
    <>
      {why}
      <Refusal messages={messages} permission={permission} of={OF_MACHINE} />
    </>
  );
}

// The health checks that watch the Machine, a button each, on a line of its own; or that none does, with whether the
// topology of its Cluster turns it off; or why the view does not know (SPEC-0013, P12).
function HealthChecksValue({ checks, links }: { checks: HealthChecksRead; links: MachineLinks }) {
  switch (checks.state) {
    case "checks":
      return namesOf(checks.namespace, checks.names, links.healthCheck).map(({ name, shown }) => (
        <div key={name} data-testid="capi-machine-place-health-check">
          {shown}
        </div>
      ));
    case "none":
      return checks.off
        ? `${MACHINE_HEALTH_CHECKS_WORDS.none}: ${MACHINE_HEALTH_CHECKS_WORDS.off}`
        : MACHINE_HEALTH_CHECKS_WORDS.none;
    case "pending":
      return <Pending />;
    case "unread":
      return <UnreadValue {...checks} />;
  }
}

// The drain rules that apply to the Machine, a button each, on a line of its own, in the order in which its drain tries
// them; or that none does; or that the Machine is not drained, with the annotation; or that its drain fails, with the
// rules at fault, over those that apply; or why the view does not know (SPEC-0013, P12).
function DrainRulesValue({ rules, links }: { rules: DrainRulesRead; links: MachineLinks }) {
  switch (rules.state) {
    case "rules":
      return namesOf(rules.namespace, rules.names, links.drainRule).map(({ name, shown }) => (
        <div key={name} data-testid="capi-machine-place-drain-rule">
          {shown}
        </div>
      ));
    case "none":
      return MACHINE_DRAIN_RULES_WORDS.none;
    case "not-drained":
      return `${MACHINE_DRAIN_RULES_WORDS.notDrained}: ${rules.annotation}`;
    case "fails":
      return (
        <>
          <div data-testid="capi-machine-place-drain-fails">
            {`${MACHINE_DRAIN_RULES_WORDS.drainFails} `}
            {namesOf(rules.namespace, rules.notValid, links.drainRule).map(({ name, shown }, place) => (
              <Fragment key={name}>
                {place === 0 ? null : ", "}
                {shown}
              </Fragment>
            ))}
          </div>
          {/* With no rule that applies, what its drain does with its Pods is nothing: it fails. */}
          {rules.applied.state === "none" ? null : <DrainRulesValue rules={rules.applied} links={links} />}
        </>
      );
    case "pending":
      return <Pending />;
    case "unread":
      return <UnreadValue {...rules} />;
  }
}

// The row Marks, in the section Place of the page, of the panel and of the node in the tree: a line for each mark that is
// set, with its annotation in the tooltip, and no control, which the menu of the toolbar alone has (SPEC-0021, P7).
export function MarksRow({ marks }: { marks: readonly MarkLine[] }) {
  if (marks.length === 0) return null;
  return (
    <DrawerItem name={MACHINE_MARK_WORDS.row} data-testid="capi-machine-place-marks">
      {marks.map(({ words, annotation }) => (
        // `whole`: the host draws a text with a tooltip on one line, and cuts it.
        <div key={annotation} className={styles.whole} data-testid="capi-machine-place-mark">
          <WithTooltip tooltip={annotation} expandable={false}>
            {words}
          </WithTooltip>
        </div>
      ))}
    </DrawerItem>
  );
}

function PlaceView({ place, row, links }: { place: PlaceSection; row: MachineRow; links: MachineLinks }) {
  const { cluster } = place;

  return (
    <div data-testid="capi-machine-section-place">
      <DrawerTitle>Place</DrawerTitle>
      <DrawerItem name="Cluster" data-testid="capi-machine-place-cluster">
        <ClusterValue
          cluster={cluster}
          // The words of the Cluster column of the list, for a Cluster that the view did not read (SPEC-0004, P18).
          cell={clusterCell(row)}
          door={{
            open: () => links.openCluster(cluster.namespace, cluster.name),
            opens: links.opensCluster(cluster.namespace, cluster.name),
          }}
          of={OF_MACHINE}
        />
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
      <DrawerItem name={MACHINE_HEALTH_CHECKS_WORDS.title} data-testid="capi-machine-place-health-checks">
        <HealthChecksValue checks={place.healthChecks} links={links} />
      </DrawerItem>
      <MarksRow marks={place.marks} />
      <DrawerItem name={MACHINE_DRAIN_RULES_WORDS.title} data-testid="capi-machine-place-drain-rules">
        <DrainRulesValue rules={place.drainRules} links={links} />
      </DrawerItem>
    </div>
  );
}

// Node ("The details", 4)

function ProviderIdRow({ providerID }: { providerID: string }) {
  const value = useRef<HTMLSpanElement>(null);
  const select = () => selectContent(value.current);

  return (
    <DrawerItem name="Provider ID" data-testid="capi-machine-provider-id">
      <span ref={value} className={styles.annotation}>
        {providerID}
      </span>
      <CopyButton
        text={providerID}
        label="Copy the provider ID"
        select={select}
        testId="capi-machine-copy-provider-id"
      />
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
// ("The details", 4; "Keyboard and focus").
function ReportsRow({ reports, more }: { reports: readonly ReportLine[]; more: readonly ReportLine[] }) {
  return (
    <DrawerItem name={MACHINE_DETAIL_WORDS.reports} data-testid="capi-machine-reports">
      {reports.map((line) => (
        <ReportLineView key={line.label} line={line} />
      ))}
      {more.length === 0 ? null : (
        <Disclosure
          words={MACHINE_DETAIL_WORDS.more}
          testId="capi-machine-more"
          lines={() => more.map((line) => <ReportLineView key={line.label} line={line} />)}
        />
      )}
    </DrawerItem>
  );
}

// The name of the Node, a button that opens the Node in the workload cluster, in the three places of a Machine
// (SPEC-0023, P1); text with the mark Gone, since there is no Node to open.
function NodeView({ section, links }: { section: NodeSection; links: MachineLinks }) {
  return (
    <div data-testid="capi-machine-section-node">
      <DrawerTitle>Node</DrawerTitle>
      {section.state === "node" ? (
        <DrawerItem name="Name" data-testid="capi-machine-node-name">
          {section.gone === undefined && section.identity !== undefined ? (
            <NodeDoor
              name={section.name}
              from={{ side: "owner", identity: section.identity }}
              openCluster={links.openCluster}
              opensCluster={links.opensCluster}
            />
          ) : (
            <Marks>
              {section.gone === undefined ? null : (
                <MarkView mark={{ word: MACHINE_WORDS.gone, tone: "error" }} data-testid="capi-machine-node-gone" />
              )}
              <span>{section.name}</span>
            </Marks>
          )}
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

function CertificatesView({ section }: { section: CertificatesSection }) {
  const { threshold } = section;

  return (
    <div data-testid="capi-machine-section-certificates">
      <DrawerTitle>Certificates</DrawerTitle>
      <DrawerItem name="Expiry" data-testid="capi-machine-certificates-expiry">
        <CertificatesExpiry certificates={section} testIds="capi-machine" />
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

// The limit of a stage, from `spec.deletion`: "limit <duration>", or "no limit" where the project sets none; nothing
// for a stage that has no limit. For the Node with no start of the stage in the status, the tooltip says what each
// release counts the limit from, and the words beside it say none, since the view cannot tell the release (P6).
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
        {words}
      </WithTooltip>
    </>
  ) : (
    <span data-testid="capi-machine-stage-limit">{`, ${words}`}</span>
  );
}

// A stage of the deletion (P6): the reason of `Deleting` as written beside the label of the stage that it names, the
// state of the stage, when it started and for how long, its limit, why it was skipped or did not run, why its control
// plane holds it (SPEC-0021, P7), and the message of the condition nested, the Pods that hold a drain line by line.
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
        <span>
          {" since "}
          <span className={styles.instant}>
            <Instant since={startedAt} />
          </span>
          {", "}
          <Lasting since={startedAt} />
        </span>
      ) : (
        <span>
          {", started "}
          <span className={styles.instant}>
            <Instant since={startedAt} />
          </span>
          {started === undefined || ended === undefined ? null : `, lasted ${duration(ended - started)}`}
        </span>
      )}
      {limited ? <LimitWords stage={stage} /> : null}
      {stage.why === undefined ? null : (
        <p className={styles.remark} data-testid="capi-machine-stage-why">
          {stage.why}
        </p>
      )}
      {stage.held === undefined ? null : (
        <p className={styles.remark} data-testid="capi-machine-stage-held">
          {stage.held}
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
            of={OF_MACHINE}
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
            of={OF_MACHINE}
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

// The earliest time after now at which what the view shows of a Machine changes: the time that the result of the
// model names (SPEC-0003, "How a view uses it"), and the instant at which a stage of its deletion that is in progress
// reaches its limit, when it reads skipped, since the controller moves on (P6): the limit counts from the start of
// the stage, or from the start of the deletion for the Node with no start of the stage in the status.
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
      owner: (owner) => ownerDoorOf(owner, undefined, cluster.namespace, openNode),
      openNode,
      messages: links,
      opensCluster: () => `node:${root}`,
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
  // P16, P32); and with them the events of the Machine, for the same reason (SPEC-0017, P7).
  readonly metadata: boolean;
  // Hands the toolbar of the drawer the reads that the view took, and nothing once the view goes (SPEC-0021, P1).
  readonly onSource?: (source: MachineSource | undefined) => void;
}

// The name of an owner in the metadata of the host: the owner that the view read, the link of the section Place, and any
// other text ("The details", 1; SPEC-0004, P32; SPEC-0005, P5; SPEC-0010, P14; SPEC-0011, P11).
function ownerNameOf(owner: OwnerRead, links: MachineLinks): (reference: OwnerReference) => ReactNode {
  return ({ apiVersion, kind, name }) =>
    owner.state === "found" &&
    owner.kind === kind &&
    owner.name === name &&
    apiVersion.startsWith(`${owner.group}/`) ? (
      <OwnerButton owner={owner} links={links} />
    ) : (
      name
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
export const MachineView = observer(({ source, namespace, name, host, metadata, onSource }: MachineViewProps) => {
  const [memo] = useState(() => new StatusMemo());
  const kept = useRef<Shown | undefined>(undefined);
  const key = detailsAddressOf(namespace, name);
  const view = clusterViewOf(source.reads, source.machines(), namespace, name);
  const machine = view.state === "found" ? view.cluster : undefined;
  const now = Date.now();
  // The read of the providers of the frame, which the Status says after its notes (SPEC-0006, P20).
  const providers = providersObjects();

  useEffect(() => {
    onSource?.(source);
    return () => onSource?.(undefined);
  }, [source, onSource]);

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
  // The owner, but one whose kind has a page (`OWNER_DOORS`), and a KubeadmConfig open the tree of the Cluster of the
  // Machine at their node (SPEC-0005, P5).
  const openNode = (node: string) => host.openTree(cluster.namespace, cluster.name, node);
  const links: MachineLinks = {
    openCluster: host.openCluster,
    owner: (owner) => ownerDoorOf(owner, host, namespace, openNode),
    openNode,
    healthCheck: (checkNamespace, check) => ({
      open: () => host.openMachineHealthCheck(checkNamespace, check),
      opens: `machine-health-check:${detailsAddressOf(checkNamespace, check)}`,
    }),
    drainRule: (ruleNamespace, rule) => ({
      open: () => host.openMachineDrainRule(ruleNamespace, rule),
      opens: `machine-drain-rule:${detailsAddressOf(ruleNamespace, rule)}`,
    }),
    // The MachineSet or the control plane that owns the Machine, when a message names it and the view read it, opens its
    // details; any other name is text: the view reads no object by the name that a message gives (SPEC-0009, P11;
    // SPEC-0011, P11; SPEC-0004, P18).
    messages: {
      target: (kind, subject) => machineSubjectTarget(details.place.owner, namespace, kind, subject),
      openCluster: host.openCluster,
      openNode,
      openMachineSet: host.openMachineSet,
      openControlPlane: host.openControlPlane,
      openProvider: host.openProvider,
    },
    opensCluster: (clusterNamespace, clusterName) => `cluster:${detailsAddressOf(clusterNamespace, clusterName)}`,
  };

  const sections = (
    <>
      {machine === undefined ? (
        <div className={styles.state} role="status" data-testid="capi-details-gone">
          This Machine is not there any more: what it showed is kept until the details close.
        </div>
      ) : null}
      {metadata ? (
        <Section resetKey={versionOf(row.machine)}>
          <MetadataView
            object={row.machine as unknown as Machine}
            ownerName={ownerNameOf(details.place.owner, links)}
          />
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
    </>
  );

  return (
    <div className={styles.details} data-testid="capi-machine-details-view">
      <ErrorBoundary resetKey={versionOf(row.machine)}>
        <KeptAt.Provider value={machine === undefined ? shown.at : undefined}>
          {metadata ? <ObjectEvents object={row.machine}>{sections}</ObjectEvents> : sections}
        </KeptAt.Provider>
      </ErrorBoundary>
    </div>
  );
});

// A view of one Machine that reads its namespace through stores of its own (P7; SPEC-0004, P31): the Machine, its
// Cluster, the control plane of its Cluster, its owner, the control plane Machines of its Cluster, the health checks
// and the drain rules of its namespace and the objects of the providers that it names, and nothing else. The reads are
// made once for the view, and run while it is mounted, from the effect that it opens.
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

// The view of one Machine from the reads of the page of the Machines when that page reads the namespace of the Machine
// and follows every kind that it reads (SPEC-0004, P19, P34), and otherwise from stores of its own (P7): the details of
// the extension take the reads of their page, and the panel in the details of the host those of the page that is
// mounted, when one is and its rows are Machines.
export const SourcedMachineView = observer((props: Omit<MachineViewProps, "source"> & { page?: MachineSource }) => {
  const { page, ...view } = props;
  const mounted = mountedPageSource();
  const source = page ?? (mounted !== undefined && isSourceOfMachines(mounted) ? mounted : undefined);

  // Each keyed by the address: what a view holds of one Machine, the state of its copy control and of "More" among it,
  // never passes to the Machine that the same drawer or the same panel shows next.
  const key = detailsAddressOf(view.namespace, view.name);

  if (source !== undefined && readsNamespace(source, view.namespace)) {
    return <MachineView key={key} {...view} source={source} />;
  }
  return <OwnMachineView key={key} {...view} />;
});

export interface MachinePanelProps extends Renderer.Component.KubeObjectDetailsProps<Machine>, ViewHost {}

// The panel in the details of the host (SPEC-0004, P16, S5): the same content, after the metadata of the host, without
// them and without the events (SPEC-0017, P7). It reads the namespace and the name of the object that the host hands
// it, and shows the Machine from its reads, never that object, so that a Machine and what is around it come from the
// same reads (P7). Its references to the views of the extension open them with the navigation of the extension, so the
// details of the host close as they open.
export const MachinePanel = observer(({ object, ...props }: MachinePanelProps) => (
  <SourcedMachineView
    namespace={object.getNs() ?? ""}
    name={object.getName()}
    host={viewHostOf(props)}
    metadata={false}
  />
));

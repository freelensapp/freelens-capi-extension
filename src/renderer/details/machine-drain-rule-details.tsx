/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a MachineDrainRule (SPEC-0013, P10), in two places: over the list of its page, with the metadata of the
// host before its sections and its events last (SPEC-0017, P1, P4), and in the panel in the details of the host, without
// the two. A rule would be a node of several trees, so it is a node of none.
//
// The sections are one content in the two, from the pure functions of `src/common/views/drain-rule-details.ts`, each
// inside an error boundary of its own, keyed by the version of the rule and by what the section says, since that changes
// with the Machines, with the Clusters and with the other rules while the rule does not. The kind has no status, so
// nothing here gives it a health (SPEC-0003, P16).

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { drainRuleRowOf } from "../../common/views/context";
import { detailsAddressOf } from "../../common/views/details-address";
import { machineDrainRuleDetailsOf } from "../../common/views/drain-rule-details";
import { versionOf } from "../../common/views/objects";
import {
  DRAIN_RULE_DETAIL_WORDS,
  DRAIN_RULE_WORDS,
  HEALTH_CHECK_WORDS,
  JOINED_KIND_WORDS,
} from "../../common/views/words";
import { Breakable } from "../components/breakable";
import { MarkLine, MarkView } from "../components/marks";
import { NoticeView } from "../components/notice";
import { MACHINE_DRAIN_RULE_VIEW_KINDS } from "../reads/cluster-namespace-read";
import styles from "./cluster-details.module.scss";
import { Pending, Section, TextButton, viewHostOf } from "./cluster-details-v1beta2";
import { DoorButton, permissionSentence, Refusal } from "./reference-sections";
import { replicaViewsOf } from "./replica-details";
import { Words } from "./replica-sections";

import type { ReactElement } from "react";

import type { KubeObjectData } from "../../common/status/index";
import type { DrainRuleRow, KindObjects } from "../../common/views/context";
import type {
  DrainRuleAppliesTo,
  DrainRulesBefore,
  DrainRuleUnread,
  MachineDrainRuleDetails,
} from "../../common/views/drain-rule-details";
import type { Notice } from "../../common/views/read-state";
import type { MachineDrainRule } from "../api/machine-drain-rule/machine-drain-rule-v1beta2";
import type { ViewHost } from "./cluster-details-v1beta2";
import type { DetailsKind } from "./reference-sections";
import type { ReplicaLinks, ReplicaSource } from "./replica-details";
import type { ReplicasTarget } from "./replica-sections";

const {
  Component: { DrawerItem, DrawerTitle },
} = Renderer;

// What the states of a view of one MachineDrainRule say of its kind (SPEC-0004, P25; DESIGN.md, "Words"), with the
// permission that a read of its kind in a namespace takes.
const MACHINE_DRAIN_RULE_VIEW = {
  kind: "MachineDrainRule",
  plural: "MachineDrainRules",
  permission: "get, list and watch on machinedrainrules of cluster.x-k8s.io",
};

// What begins the test ids of the details of a MachineDrainRule.
const TEST_IDS = "capi-machine-drain-rule";

const WORDS = DRAIN_RULE_DETAIL_WORDS;

// What the parts that the details of other kinds draw too say of a MachineDrainRule (`reference-sections.tsx`), whose
// kind has no status to wait for.
const OF_DRAIN_RULE: DetailsKind = { testIds: TEST_IDS, noStatus: "N/A" };

// The Clusters that the section Machines names, before the count of the others (P10, 3).
const CLUSTERS_SHOWN = 10;

// The targets of the links of the sections (P12).
export interface MachineDrainRuleLinks extends Pick<ReplicaLinks, "cluster"> {
  // The page of the Machines with the filter by the rule of a name (P8).
  readonly machines: (rule: string) => ReplicasTarget;
  // The details of another rule of the namespace.
  readonly rule: (name: string) => ReplicasTarget;
}

// The reads that a view of one MachineDrainRule takes: the rules beside those of every source.
export interface MachineDrainRuleSource extends ReplicaSource {
  drainRules(): KindObjects;
}

// The notice of a rule with a selector that is not valid (P10, 6), a sentence of the extension on the rule itself.
const NOT_VALID: Notice = {
  id: "drain-rule-not-valid",
  tone: "warning",
  title: WORDS.notValid,
  messages: [],
  lines: [],
  at: undefined,
};

function Remark({ words, id }: { words: string; id: string }) {
  return (
    <p className={styles.remark} data-testid={`${TEST_IDS}-${id}`}>
      {words}
    </p>
  );
}

// Rule (P10, 2): the behavior and the order, each with its fixed line, and Deleting, which the kind has no section Status
// to say in, beside the behavior.
function RuleView({ rule: { behavior, behaviorNote, order, orderNote } }: { rule: MachineDrainRuleDetails["rule"] }) {
  return (
    <div data-testid={`${TEST_IDS}-section-rule`}>
      <DrawerTitle>Rule</DrawerTitle>
      <DrawerItem name="Behavior" data-testid={`${TEST_IDS}-behavior`}>
        <Words text={behavior.text} lines={behavior.tooltip} testId={`${TEST_IDS}-behavior-word`} />
        {behavior.deleting?.marks.map((mark) => (
          <span key={mark.word}>
            {" "}
            <MarkView mark={mark} tooltip={<MarkLine mark={mark} />} data-testid={`${TEST_IDS}-deleting`} />
          </span>
        ))}
        {behaviorNote === undefined ? null : <Remark words={behaviorNote} id="behavior-note" />}
      </DrawerItem>
      <DrawerItem name="Order" data-testid={`${TEST_IDS}-order`}>
        <Words text={order.text} lines={order.tooltip} testId={`${TEST_IDS}-order-number`} />
        {orderNote === undefined ? null : <Remark words={orderNote} id="order-note" />}
      </DrawerItem>
    </div>
  );
}

// The entries of a list of selectors, a line each, under the words that one is enough when there are several, or the
// words of an empty list.
function EntriesView({ lines, none, id }: { lines: readonly string[]; none: string; id: "machines" | "pods" }) {
  if (lines.length === 0) return <Remark words={none} id={`every-${id}`} />;
  return (
    <>
      {lines.length === 1 ? null : (
        <p className={styles.caption} data-testid={`${TEST_IDS}-${id}-enough`}>
          {WORDS.enough}
        </p>
      )}
      {/* Two entries may read alike, so that a line has no key but its place. */}
      {lines.map((line, index) => (
        <p
          key={`${index}-${line}`}
          className={`${styles.remark} ${styles.annotation}`}
          data-testid={`${TEST_IDS}-${id}-entry`}
        >
          {line}
        </p>
      ))}
    </>
  );
}

// What the Machines or the Clusters that were not read leave out of the row Applies to: why, the answers of the cluster
// and the permission ("The states that are not the happy one").
function UnreadView({ unread: { why, messages, permission } }: { unread: DrainRuleUnread }) {
  return (
    <>
      <span data-testid={`${TEST_IDS}-unread`}>{why}</span>
      <Refusal messages={messages} permission={permission} of={OF_DRAIN_RULE} />
    </>
  );
}

function AppliesToValue({
  appliesTo,
  name,
  links,
}: {
  appliesTo: DrainRuleAppliesTo;
  name: string;
  links: MachineDrainRuleLinks;
}) {
  switch (appliesTo.state) {
    case "pending":
      return <Pending />;
    case "not-valid":
      return <>{DRAIN_RULE_WORDS.selectorNotValid}</>;
    case "unread":
      return <UnreadView unread={appliesTo} />;
    case "read": {
      const door = links.machines(name);

      return (
        <TextButton
          onOpen={door.open}
          opens={door.opens}
          testId={`${TEST_IDS}-open-machines`}
          label={`Open the ${appliesTo.text} of MachineDrainRule ${name}`}
        >
          {appliesTo.text}
        </TextButton>
      );
    }
  }
}

// The Clusters of the Machines that the rule applies to (P10, 3): each a link when the view read it, else text, ten at
// most, then how many more there are.
function ClustersItem({
  clusters,
  namespace,
  links,
}: {
  clusters: Extract<DrainRuleAppliesTo, { state: "read" }>["clusters"];
  namespace: string;
  links: MachineDrainRuleLinks;
}) {
  const more = clusters.length - CLUSTERS_SHOWN;

  if (clusters.length === 0) return null;
  return (
    <DrawerItem name={WORDS.clusters} data-testid={`${TEST_IDS}-clusters`}>
      {clusters.slice(0, CLUSTERS_SHOWN).map(({ name, found }) => (
        <div key={name} data-testid={`${TEST_IDS}-cluster`}>
          {found ? (
            <DoorButton door={links.cluster(namespace, name)}>
              <Breakable text={name} />
            </DoorButton>
          ) : (
            <Breakable text={name} />
          )}
        </div>
      ))}
      {more > 0 ? <div data-testid={`${TEST_IDS}-clusters-more`}>{HEALTH_CHECK_WORDS.moreNames(more)}</div> : null}
    </DrawerItem>
  );
}

function MachinesView({
  machines: { lines, appliesTo },
  name,
  namespace,
  links,
}: {
  machines: MachineDrainRuleDetails["machines"];
  name: string;
  namespace: string;
  links: MachineDrainRuleLinks;
}) {
  return (
    <div data-testid={`${TEST_IDS}-section-machines`}>
      <DrawerTitle>Machines</DrawerTitle>
      <EntriesView lines={lines} none={WORDS.everyMachine} id="machines" />
      <DrawerItem name={WORDS.appliesTo} data-testid={`${TEST_IDS}-applies-to`}>
        <AppliesToValue appliesTo={appliesTo} name={name} links={links} />
      </DrawerItem>
      {appliesTo.state === "read" ? (
        <ClustersItem clusters={appliesTo.clusters} namespace={namespace} links={links} />
      ) : null}
    </div>
  );
}

function PodsView({ pods: { lines } }: { pods: MachineDrainRuleDetails["pods"] }) {
  return (
    <div data-testid={`${TEST_IDS}-section-pods`}>
      <DrawerTitle>Pods</DrawerTitle>
      <EntriesView lines={lines} none={WORDS.everyPod} id="pods" />
      <Remark words={WORDS.podsNotRead} id="pods-not-read" />
    </div>
  );
}

function BeforeValue({ before, links }: { before: DrainRulesBefore; links: MachineDrainRuleLinks }) {
  switch (before.state) {
    case "pending":
      return <Pending />;
    case "not-valid":
      return <>{DRAIN_RULE_WORDS.selectorNotValid}</>;
    case "no-machine":
      return <>{WORDS.triedByNone}</>;
    case "unread":
      // The row Applies to says the answers of the cluster.
      return (
        <Words
          text={JOINED_KIND_WORDS.notRead}
          lines={[before.why, ...(before.permission === undefined ? [] : [permissionSentence(before.permission)])]}
        />
      );
    case "read":
      if (before.names.length === 0) return <>{WORDS.triedFirst}</>;
      return (
        <>
          {before.names.map((name) => (
            <div key={name} data-testid={`${TEST_IDS}-tried-before-rule`}>
              <DoorButton door={links.rule(name)}>
                <Breakable text={name} />
              </DoorButton>
            </div>
          ))}
        </>
      );
  }
}

// Order among the rules (P10, 5; F12, F13).
function OrderAmongView({ before, links }: { before: DrainRulesBefore; links: MachineDrainRuleLinks }) {
  return (
    <div data-testid={`${TEST_IDS}-section-order-among`}>
      <DrawerTitle>{WORDS.orderAmong}</DrawerTitle>
      <Remark words={WORDS.decidedBefore} id="decided-before" />
      <Remark words={WORDS.firstByName} id="first-by-name" />
      <Remark words={WORDS.notDrained} id="not-drained" />
      <DrawerItem name={WORDS.triedBefore} data-testid={`${TEST_IDS}-tried-before`}>
        <BeforeValue before={before} links={links} />
      </DrawerItem>
    </div>
  );
}

export interface MachineDrainRuleSectionsProps {
  readonly details: MachineDrainRuleDetails;
  readonly row: DrainRuleRow;
  readonly links: MachineDrainRuleLinks;
}

// The sections of the details, one content in the two places (P10), each inside an error boundary of its own.
export function MachineDrainRuleSections({ details, row, links }: MachineDrainRuleSectionsProps): ReactElement {
  const { rule, machines, pods, before } = details;
  const { name = "", namespace = "" } = row.rule.metadata;
  const section = (children: ReactElement, says: unknown) => (
    <Section resetKey={`${versionOf(row.rule)} ${JSON.stringify(says)}`}>{children}</Section>
  );

  return (
    <>
      {section(<RuleView rule={rule} />, rule)}
      {section(<MachinesView machines={machines} name={name} namespace={namespace} links={links} />, machines)}
      {section(<PodsView pods={pods} />, pods)}
      {section(<OrderAmongView before={before} links={links} />, before)}
    </>
  );
}

// The view of one rule from the reads of its page or from stores of its own (P13).
export const { SourcedView: SourcedMachineDrainRuleView } = replicaViewsOf<
  KubeObjectData,
  MachineDrainRuleSource,
  DrainRuleRow,
  MachineDrainRuleDetails,
  MachineDrainRuleLinks
>({
  view: MACHINE_DRAIN_RULE_VIEW,
  testIds: TEST_IDS,
  viewKinds: MACHINE_DRAIN_RULE_VIEW_KINDS,
  sourceOf: (read) => read,
  isSource: (source): source is MachineDrainRuleSource => "drainRules" in source && "providerObjects" in source,
  objectsOf: (source) => source.drainRules(),
  shownOf: (rule, { index, now, memo }) => {
    const row = drainRuleRowOf(index, rule, now, memo);

    return { row, details: machineDrainRuleDetailsOf(index, row) };
  },
  objectOf: ({ row }) => row.rule,
  firstOf: ({ details }) =>
    details.valid ? null : <NoticeView notice={NOT_VALID} testId={`${TEST_IDS}-not-valid`} live={false} />,
  resultsOf: (_index, { row }) => [row.status],
  linksOf: ({ cluster }, _source, namespace, host) => ({
    cluster,
    machines: (rule) => ({
      open: () => host.openDrainRuleMachines(namespace, rule),
      opens: `drain-rule:${detailsAddressOf(namespace, rule)}`,
    }),
    rule: (name) => ({
      open: () => host.openMachineDrainRule(namespace, name),
      opens: `machine-drain-rule:${detailsAddressOf(namespace, name)}`,
    }),
  }),
  // Cluster API gives a rule no owner: one that a user writes is text.
  ownerName:
    () =>
    ({ name }) =>
      name,
  Sections: ({ shown: { row, details }, links }) => (
    <MachineDrainRuleSections details={details} row={row} links={links} />
  ),
});

export interface MachineDrainRulePanelProps
  extends Renderer.Component.KubeObjectDetailsProps<MachineDrainRule>,
    ViewHost {}

// The panel in the details of the host (SPEC-0004, P16, S5): the same content, after the metadata of the host, without
// them and without the events (SPEC-0017, P7).
export const MachineDrainRulePanel = observer(
  ({ object, ...props }: MachineDrainRulePanelProps): ReactElement => (
    <SourcedMachineDrainRuleView
      namespace={object.getNs() ?? ""}
      name={object.getName()}
      host={viewHostOf(props)}
      metadata={false}
    />
  ),
);

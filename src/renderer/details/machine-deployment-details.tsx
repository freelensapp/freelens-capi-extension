/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a MachineDeployment (SPEC-0009, "The details", P7), in three places: over the list of its page, with the
// metadata of the host first and its events last, under the line of the newest Warning (SPEC-0017, P1, P4); in the panel
// in the details of the host, without the metadata and without the events, which are the host's there (SPEC-0004, P16;
// SPEC-0017, P7); and in the tree of its Cluster, where the metadata and the first rows of Place are those of the node,
// the rows Topology and Selector follow them, and the drawer of the node draws the events.
//
// The sections that are the object's are one content in the three, from the pure functions of
// `src/common/views/machine-deployment-details.ts`: Status, Place, Replicas, Versions, Rollout, Machines, Template,
// Remediation and Conditions, each inside an error boundary of its own, keyed by the version of the object. Replicas,
// Versions and the rows of the template are those of the kinds with replicas (`replica-sections.tsx`; SPEC-0010, P2),
// the references those of every details (`reference-sections.tsx`). What differs is what the caller gives: the targets
// of the links, `MachineDeploymentLinks`, and the refresh of the MachineDeployments that failed, which the tree says in
// its notices.
//
// A view of one MachineDeployment takes its object and its context from the reads of the page of the MachineDeployments
// when that page reads its namespace and follows every kind that it reads (SPEC-0004, P19, P34), and otherwise from
// stores of its own (P13). It evaluates the model with the time of each render, and again at the earliest time that a
// result names, or at the instant of `spec.rollout.after`. An object that is not there any more keeps what its details
// showed, and says so.
//
// No mark of state is derived here (SPEC-0003, "How a view uses it"): those of the object, of its MachineSets and of
// their Machines come as data from the results of the model.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useRef, useState } from "react";
import { activityCell, healthCell } from "../../common/views/cluster-cells";
import { readFailuresOf } from "../../common/views/cluster-details";
import { clusterViewOf } from "../../common/views/cluster-view";
import { controlledMachinesOf, machineDeploymentRowOf, machineRowOf, StatusMemo } from "../../common/views/context";
import { detailsAddressOf } from "../../common/views/details-address";
import { deploymentSubjectTarget, machineDeploymentDetailsOf } from "../../common/views/machine-deployment-details";
import { nextChangeOf } from "../../common/views/next-change";
import { versionOf } from "../../common/views/objects";
import { providersLines } from "../../common/views/providers";
import { readOnceAt } from "../../common/views/read-state";
import { clusterCell } from "../../common/views/replica-cells";
import { templateRows } from "../../common/views/replica-sections";
import { addressOf } from "../../common/views/tree-address";
import {
  MACHINE_DEPLOYMENT_DETAIL_WORDS,
  MACHINE_DEPLOYMENT_WORDS,
  MACHINE_DETAIL_WORDS,
  REPLICA_WORDS,
} from "../../common/views/words";
import { Instant } from "../components/marks";
import { ClusterNamespaceRead, MACHINE_DEPLOYMENT_VIEW_KINDS } from "../reads/cluster-namespace-read";
import { mountedPageSource, readsNamespace } from "../reads/cluster-source";
import { providersObjects } from "../reads/providers-read";
import styles from "./cluster-details.module.scss";
import {
  ActivityMarks,
  ConditionsView,
  HealthMark,
  Lines,
  Pending,
  Section,
  ViewState,
  viewHostOf,
} from "./cluster-details-v1beta2";
import { ObjectEvents } from "./events-section";
import { NodeStatusView } from "./node-status";
import {
  ClusterValue,
  clusterOwnerNameOf,
  DoorButton,
  duration,
  MetadataView,
  ReferenceValue,
  Refusal,
  TableBox,
  useClock,
} from "./reference-sections";
import {
  MachineCountsView,
  ReplicasSectionView,
  TemplateSectionView,
  TopologyItem,
  VersionsSectionView,
  Words,
} from "./replica-sections";

import type { ReactElement } from "react";

import type { MachineDeploymentObject, ObjectStatus } from "../../common/status/index";
import type { ReadFailureView } from "../../common/views/cluster-details";
import type { ContextIndex, KindObjects, MachineDeploymentRow, ProviderKindObjects } from "../../common/views/context";
import type { MachineCounts } from "../../common/views/machine-counts";
import type {
  MachineDeploymentDetails,
  MachineDeploymentPlace,
  MachineDeploymentRemediation,
  MachineDeploymentRollout,
  MachineDeploymentTemplate,
  RolloutSet,
  RolloutSets,
  RolloutStrategy,
} from "../../common/views/machine-deployment-details";
import type { MachineDeploymentOfNode } from "../../common/views/node-details";
import type { ObjectReference } from "../../common/views/reference-sections";
import type { MachineDeployment } from "../api/machine-deployment/machine-deployment-v1beta2";
import type { ClusterSource } from "../reads/cluster-source";
import type { MessageLinks, ViewHost } from "./cluster-details-v1beta2";
import type { TreeMachineContext } from "./machine-details";
import type { ProvidersOfNode } from "./node-status";
import type { DetailsKind } from "./reference-sections";
import type { ReplicasTarget } from "./replica-sections";

const {
  Component: { DrawerItem, DrawerTitle, ErrorBoundary, Table, TableCell, TableHead, TableRow, WithTooltip },
} = Renderer;

const CORE = "cluster.x-k8s.io";

// What the states of a view of one MachineDeployment say of its kind, in the words of a view of one Cluster (SPEC-0004,
// P25; DESIGN.md, "Words"), with the permission that a read of its kind in a namespace takes (SPEC-0001, R6.4).
const MACHINE_DEPLOYMENT_VIEW = {
  kind: "MachineDeployment",
  plural: "MachineDeployments",
  permission: "get, list and watch on machinedeployments of cluster.x-k8s.io",
};

// What begins the test ids of the details of a MachineDeployment.
const TEST_IDS = "capi-machine-deployment";

const WORDS = MACHINE_DEPLOYMENT_DETAIL_WORDS;

// What the parts that the details of other kinds draw too say of a MachineDeployment (`reference-sections.tsx`), and of a
// MachineSet of its table.
const OF_MACHINE_DEPLOYMENT: DetailsKind = { testIds: TEST_IDS, noStatus: WORDS.noStatus };
const OF_SET: DetailsKind = { testIds: `${TEST_IDS}-set`, noStatus: WORDS.noStatus };

// The targets of the links of the shared sections, which the caller gives (P7, P11): the page and the panel open the
// views of the extension, the tree its nodes.
export interface MachineDeploymentLinks {
  // The Cluster of the object: its details on the page of the Clusters, or the root of the tree.
  readonly cluster: (namespace: string, name: string) => ReplicasTarget;
  // A MachineSet of the table: its details on the page of the MachineSets, or its node in the tree; undefined for one
  // that the tree does not hold, which is text.
  readonly machineSet: (name: string) => ReplicasTarget | undefined;
  // Opens a node of the tree of the Cluster of the object, its KubeadmConfigTemplate (P12).
  readonly openNode: (node: string) => void;
  // What the names in a message open.
  readonly messages: MessageLinks;
  // In the tree alone: the nodes of the two templates, where the tree holds them, and what opens a node.
  readonly nodes?: {
    readonly bootstrap: string | undefined;
    readonly infrastructure: string | undefined;
    readonly open: (node: string) => void;
  };
}

// Place ("The details", 3)

// The selector of the object as written, hidden while unset (fact 2).
function SelectorItem({ selector }: { selector: string | undefined }) {
  if (selector === undefined) return null;
  return (
    <DrawerItem name={WORDS.selector} data-testid={`${TEST_IDS}-place-selector`}>
      {selector}
    </DrawerItem>
  );
}

function PlaceView({
  place,
  row,
  links,
}: {
  place: MachineDeploymentPlace;
  row: MachineDeploymentRow;
  links: MachineDeploymentLinks;
}) {
  const { cluster, topology, selector } = place;

  return (
    <div data-testid={`${TEST_IDS}-section-place`}>
      <DrawerTitle>Place</DrawerTitle>
      <DrawerItem name="Cluster" data-testid={`${TEST_IDS}-place-cluster`}>
        <ClusterValue
          cluster={cluster}
          cell={clusterCell(row.deployment, row.cluster)}
          door={links.cluster(cluster.namespace, cluster.name)}
          of={OF_MACHINE_DEPLOYMENT}
        />
      </DrawerItem>
      <TopologyItem topology={topology} testIds={TEST_IDS} />
      <SelectorItem selector={selector} />
    </div>
  );
}

// Rollout ("The details", 5; P9)

// The type as written, and under it its numbers, with the number in force that the current MachineSet says after them, or
// its words, with the lines of their tooltip.
function StrategyItem({ strategy }: { strategy: RolloutStrategy }) {
  const { type, words, tooltip, noMachinePast } = strategy;
  const shown = [words, noMachinePast === undefined ? undefined : WORDS.noMachinePast(noMachinePast)].filter(
    (part) => part !== undefined,
  );

  return (
    <DrawerItem name="Strategy" data-testid={`${TEST_IDS}-strategy`}>
      <div>
        <Words
          text={type ?? "N/A"}
          lines={type === undefined ? [REPLICA_WORDS.notSet] : []}
          testId={`${TEST_IDS}-strategy-type`}
        />
      </div>
      {shown.length === 0 ? null : (
        <div className={styles.whole}>
          <Words text={shown.join(", ")} lines={tooltip} testId={`${TEST_IDS}-strategy-words`} />
        </div>
      )}
    </DrawerItem>
  );
}

// The Machines of a MachineSet of the table, in words with no door (P10), or N/A with why they are not read and the
// answer of the cluster: the section Machines says the same under the table, with the permission.
function SetMachines({ machines, name }: { machines: MachineCounts; name: string }) {
  if (machines.state === "not-read") {
    return <Words text="N/A" lines={[machines.why, ...machines.messages]} testId={`${TEST_IDS}-set-machines-unread`} />;
  }
  return (
    <MachineCountsView
      machines={machines}
      kind="MachineSet"
      name={name}
      door={undefined}
      tooltip={[]}
      none={WORDS.noMachines}
      of={OF_SET}
    />
  );
}

// The MachineSets in the table of the host, each with what the model computes for it, and no mark of the view
// (SPEC-0003, "How a view uses it"). A row is written where the rows are mapped, since the table of the host draws the
// `TableRow` that it is given and nothing of a component around one (AGENTS.md, "Rules That Fail Silently").
function SetsTable({ sets, links }: { sets: readonly RolloutSet[]; links: MachineDeploymentLinks }) {
  return (
    <Table className={`${styles.table} ${styles.sets}`} scrollable={false}>
      <TableHead flat sticky={false}>
        <TableCell className={styles.revision}>Revision</TableCell>
        <TableCell className={styles.partName}>Name</TableCell>
        <TableCell className={styles.replicas}>Replicas</TableCell>
        <TableCell className={styles.version}>Version</TableCell>
        <TableCell className={styles.activity}>Activity</TableCell>
        <TableCell className={styles.health}>Condition</TableCell>
        <TableCell className={styles.machines}>Machines</TableCell>
      </TableHead>
      {sets.map(({ name, revision, replicas, version, result, machines }) => {
        const { status, pending, controllersReadOnce } = result;
        const door = links.machineSet(name);

        return (
          <TableRow key={name} data-testid={`${TEST_IDS}-set`}>
            <TableCell className={styles.revision}>
              <Words text={revision.text} lines={revision.tooltip} testId={`${TEST_IDS}-set-revision`} />
            </TableCell>
            <TableCell className={styles.partName}>
              <WithTooltip tooltip={name} expandable={false} data-testid={`${TEST_IDS}-set-name`}>
                {door === undefined ? name : <DoorButton door={door}>{name}</DoorButton>}
              </WithTooltip>
            </TableCell>
            <TableCell className={styles.replicas}>
              <Words text={replicas.text} lines={replicas.tooltip} testId={`${TEST_IDS}-set-replicas`} />
            </TableCell>
            <TableCell className={styles.version}>
              <Words
                text={version ?? "N/A"}
                lines={version === undefined ? [REPLICA_WORDS.notSet] : []}
                testId={`${TEST_IDS}-set-version`}
              />
            </TableCell>
            <TableCell className={styles.activity}>
              {pending ? (
                <Pending />
              ) : (
                <ActivityMarks cell={activityCell(status)} testId={`${TEST_IDS}-set-activity`} />
              )}
            </TableCell>
            <TableCell className={styles.health}>
              {pending ? (
                <Pending />
              ) : (
                <HealthMark cell={healthCell(status, controllersReadOnce)} testId={`${TEST_IDS}-set-condition`} />
              )}
            </TableCell>
            <TableCell className={styles.machines}>
              <SetMachines machines={machines} name={name} />
            </TableCell>
          </TableRow>
        );
      })}
    </Table>
  );
}

// The MachineSets that the object controls, the highest revision first, and under them what holds the current one, or
// that none is the current one; or why there are none.
function SetsView({ sets, links }: { sets: RolloutSets; links: MachineDeploymentLinks }) {
  switch (sets.state) {
    case "pending":
      return (
        <DrawerItem name="MachineSets" data-testid={`${TEST_IDS}-sets-state`}>
          <Pending />
        </DrawerItem>
      );
    case "none":
      return (
        <DrawerItem name="MachineSets" data-testid={`${TEST_IDS}-sets-state`}>
          {WORDS.noMachineSets}
        </DrawerItem>
      );
    case "not-read":
      return (
        <DrawerItem name="MachineSets" data-testid={`${TEST_IDS}-sets-state`}>
          <span data-testid={`${TEST_IDS}-sets-unread`}>{sets.why}</span>
          <Refusal messages={sets.messages} permission={sets.permission} of={OF_MACHINE_DEPLOYMENT} />
        </DrawerItem>
      );
    case "rows":
      return (
        <>
          <DrawerTitle size="sub-title">MachineSets</DrawerTitle>
          <TableBox label="MachineSets" testIds={TEST_IDS}>
            <SetsTable sets={sets.rows} links={links} />
          </TableBox>
          {sets.held.length === 0 ? null : (
            <DrawerItem name={MACHINE_DEPLOYMENT_WORDS.currentMachineSet} data-testid={`${TEST_IDS}-current-held`}>
              <Lines lines={sets.held} links={links.messages} />
            </DrawerItem>
          )}
          {sets.hasCurrent ? null : (
            <p className={styles.remark} data-testid={`${TEST_IDS}-no-current`}>
              {WORDS.noCurrentMachineSet}
            </p>
          )}
        </>
      );
  }
}

function RolloutView({ rollout, links }: { rollout: MachineDeploymentRollout; links: MachineDeploymentLinks }) {
  const { strategy, after, paused, revision, sets } = rollout;

  return (
    <div data-testid={`${TEST_IDS}-section-rollout`}>
      <DrawerTitle>Rollout</DrawerTitle>
      <StrategyItem strategy={strategy} />
      {after === undefined ? null : (
        <DrawerItem name="Rollout after" data-testid={`${TEST_IDS}-rollout-after`}>
          <Instant since={after.time} />
          {after.passed ? `, ${WORDS.passed}` : ""}
        </DrawerItem>
      )}
      {paused ? (
        <DrawerItem name="Rollouts" data-testid={`${TEST_IDS}-rollouts`}>
          {MACHINE_DEPLOYMENT_WORDS.rolloutPaused}
          <p className={styles.remark}>{WORDS.stillScales}</p>
        </DrawerItem>
      ) : null}
      {revision === undefined ? null : (
        <DrawerItem name="Revision" data-testid={`${TEST_IDS}-revision`}>
          {revision}
        </DrawerItem>
      )}
      <SetsView sets={sets} links={links} />
    </div>
  );
}

// Machines ("The details", 6; P10)

// The Machines of its MachineSets counted by their health, that there are none, or that they were not read, in words: the
// door to the page of the Machines comes with the sixth pull request (SPEC-0009, "Pull requests", 6).
function MachinesView({ machines, name }: { machines: MachineCounts; name: string }) {
  return (
    <div data-testid={`${TEST_IDS}-section-machines`}>
      <DrawerTitle>Machines</DrawerTitle>
      <DrawerItem name="Count" data-testid={`${TEST_IDS}-machine-count`}>
        <MachineCountsView
          machines={machines}
          kind="MachineDeployment"
          name={name}
          door={undefined}
          tooltip={[WORDS.machinesCounted]}
          none={<Words text={WORDS.noMachines} lines={[WORDS.machinesCounted]} testId={`${TEST_IDS}-no-machines`} />}
          of={OF_MACHINE_DEPLOYMENT}
        />
      </DrawerItem>
    </div>
  );
}

// Template ("The details", 7; P11, P12)

function TemplateReference({
  title,
  id,
  reference,
  links,
}: {
  title: string;
  id: "bootstrap" | "infrastructure";
  reference: ObjectReference | undefined;
  links: MachineDeploymentLinks;
}) {
  if (reference === undefined) return null;
  return (
    <DrawerItem name={title}>
      <ReferenceValue
        reference={reference}
        node={links.nodes?.[id]}
        links={links}
        testId={`${TEST_IDS}-${id}-reference`}
        of={OF_MACHINE_DEPLOYMENT}
      />
    </DrawerItem>
  );
}

// The rows of the template of the module of SPEC-0010, P2, and after them those of the object's own spec, the two
// references, or the data Secret in the place of the first, and once what a change of a row does (fact 5).
function TemplateView({ template, links }: { template: MachineDeploymentTemplate; links: MachineDeploymentLinks }) {
  const { fields, machineNames, deletionOrder, bootstrap, dataSecretName, infrastructure } = template;

  return (
    <TemplateSectionView rows={templateRows("MachineDeployment", fields, duration)} testIds={TEST_IDS}>
      {machineNames === undefined ? null : (
        <DrawerItem name={WORDS.machineNames} data-testid={`${TEST_IDS}-machine-names`}>
          <span className={styles.annotation}>{machineNames}</span>
        </DrawerItem>
      )}
      {deletionOrder === undefined ? null : (
        <DrawerItem name={WORDS.deletionOrder} data-testid={`${TEST_IDS}-deletion-order`}>
          {deletionOrder}
        </DrawerItem>
      )}
      <TemplateReference title="Bootstrap" id="bootstrap" reference={bootstrap} links={links} />
      {dataSecretName === undefined ? null : (
        // The name of the data Secret, text: the view never reads it (SPEC-0001, A3).
        <DrawerItem name="Bootstrap" data-testid={`${TEST_IDS}-data-secret`}>
          {`${MACHINE_DETAIL_WORDS.dataSecret} ${dataSecretName}, ${MACHINE_DETAIL_WORDS.dataSecretNote}`}
        </DrawerItem>
      )}
      <TemplateReference title="Infrastructure" id="infrastructure" reference={infrastructure} links={links} />
      <p className={styles.remark} data-testid={`${TEST_IDS}-template-change`}>
        {WORDS.templateChange}
      </p>
    </TemplateSectionView>
  );
}

// Remediation ("The details", 8)

function RemediationView({ remediation: { bound, who } }: { remediation: MachineDeploymentRemediation }) {
  return (
    <div data-testid={`${TEST_IDS}-section-remediation`}>
      <DrawerTitle>Remediation</DrawerTitle>
      <DrawerItem name="In flight" data-testid={`${TEST_IDS}-remediation`}>
        {bound}
        {who === undefined ? null : (
          <p className={styles.remark} data-testid={`${TEST_IDS}-remediation-who`}>
            {who}
          </p>
        )}
      </DrawerItem>
    </div>
  );
}

// The shared sections (P7)

export interface MachineDeploymentSectionsProps {
  readonly details: MachineDeploymentDetails;
  // The row of the MachineDeployment, with what the status model computed for it.
  readonly row: MachineDeploymentRow;
  readonly links: MachineDeploymentLinks;
  // The whole section Place, which the tree leaves to the place of its node (P7).
  readonly place: boolean;
  readonly providers: ProvidersOfNode;
  // The refresh of the MachineDeployments that failed and left this one as it was last read (SPEC-0004, P25, P26).
  readonly reads?: readonly ReadFailureView[];
}

// The sections of the details that are the object's, one content wherever they open (P7), each inside an error boundary
// of its own, keyed by the version of the object, which a watch changes with it, and, for the Rollout, by those of its
// MachineSets too.
export function MachineDeploymentSections({
  details,
  row,
  links,
  place,
  providers,
  reads,
}: MachineDeploymentSectionsProps): ReactElement {
  const { replicas, conditions } = details;
  const { cluster } = details.place;
  const { sets } = details.rollout;
  const resetKey = versionOf(details.deployment);
  // The Rollout draws its MachineSets too, which change while the MachineDeployment does not.
  const setsKey = [resetKey, ...(sets.state === "rows" ? sets.rows.map(({ set }) => versionOf(set)) : [])].join(" ");
  const section = (children: ReactElement, key = resetKey) => <Section resetKey={key}>{children}</Section>;

  return (
    <>
      {section(
        <NodeStatusView
          status={details.status}
          links={links.messages}
          providers={providers}
          reads={reads}
          testId="capi-details-section-status"
        />,
      )}
      {place ? section(<PlaceView place={details.place} row={row} links={links} />) : null}
      {section(
        <ReplicasSectionView
          counters={replicas.counters}
          setBy={replicas.setBy}
          targets={{ cluster: links.cluster(cluster.namespace, cluster.name) }}
          testIds={TEST_IDS}
        />,
      )}
      {section(<VersionsSectionView versions={details.versions} testIds={TEST_IDS} />)}
      {section(<RolloutView rollout={details.rollout} links={links} />, setsKey)}
      {section(<MachinesView machines={details.machines} name={details.deployment.metadata.name ?? ""} />)}
      {section(<TemplateView template={details.template} links={links} />)}
      {section(<RemediationView remediation={details.remediation} />)}
      {conditions === undefined ? null : section(<ConditionsView conditions={conditions} links={links.messages} />)}
    </>
  );
}

// The details of a MachineDeployment in the tree

export interface NodeMachineDeploymentSectionsProps {
  readonly machineDeployment: MachineDeploymentOfNode;
  // What the sections take of the read of the tree: the index of its context and the kinds of a provider that it read.
  readonly context: TreeMachineContext;
  readonly links: MessageLinks;
  // Selects a node of the tree and opens its details, in the same page (SPEC-0005, P5).
  readonly openNode: (node: string) => void;
  readonly providers: ProvidersOfNode;
}

// The shared sections for the node of a MachineDeployment in the tree of its Cluster, after its metadata and the rows of
// its place (P7; SPEC-0005, P17): the rows Topology and Selector, which are the object's own, then the sections, with
// what the tree computed for its nodes and with its links: the Cluster is its root, and each MachineSet and the two
// templates their nodes, where the tree holds them (SPEC-0005, P5). An observer: the sections read the items of the
// stores of the tree as they render.
export const NodeMachineDeploymentSections = observer(
  ({ machineDeployment, context, links, openNode, providers }: NodeMachineDeploymentSectionsProps): ReactElement => {
    const [memo] = useState(() => new StatusMemo());
    const { row, references, statusOf } = machineDeployment;

    memo.sweep();

    const details = machineDeploymentDetailsOf({
      index: context.index,
      row,
      now: Date.now(),
      memo,
      kinds: context.objects,
      statusOf,
    });
    const { place, rollout } = details;
    const doorOf = (node: string): ReplicasTarget => ({ open: () => openNode(node), opens: `node:${node}` });
    const nodeLinks: MachineDeploymentLinks = {
      cluster: (_namespace, name) => doorOf(addressOf(CORE, "Cluster", name)),
      machineSet: (name) => {
        const node = addressOf(CORE, "MachineSet", name);

        return statusOf(node) === undefined ? undefined : doorOf(node);
      },
      openNode,
      messages: links,
      nodes: { ...references, open: openNode },
    };

    // The tree waits for the times that its results name; the instant of the rollout is in none of them.
    useClock(rollout.after?.at);

    return (
      <>
        <Section resetKey={versionOf(row.deployment)}>
          <TopologyItem topology={place.topology} testIds={TEST_IDS} />
          <SelectorItem selector={place.selector} />
        </Section>
        <MachineDeploymentSections details={details} row={row} links={nodeLinks} place={false} providers={providers} />
      </>
    );
  },
);

// The view of one MachineDeployment, on its page and in the panel

// The reads that a view of one MachineDeployment takes: those of every source, with the MachineDeployments and the
// objects of the kinds of a provider that their templates name, by `group/kind` (P13).
export interface MachineDeploymentSource extends ClusterSource {
  machineDeployments(): KindObjects<MachineDeploymentObject>;
  providerObjects(): ReadonlyMap<string, ProviderKindObjects>;
}

export interface MachineDeploymentViewProps {
  readonly source: MachineDeploymentSource;
  readonly namespace: string;
  readonly name: string;
  readonly host: ViewHost;
  // The metadata of the host, which the details of the extension show and the panel leaves to the host (SPEC-0004,
  // P16, P32); and with them the events of the MachineDeployment, for the same reason (SPEC-0017, P7).
  readonly metadata: boolean;
}

// What a view showed of its MachineDeployment, kept for one that is not there any more.
interface Shown {
  readonly key: string;
  readonly row: MachineDeploymentRow;
  readonly details: MachineDeploymentDetails;
}

// The results of the model that the view shows, for the time at which one of them says something else: those of the
// object, of its MachineSets and of their Machines, which the counts of the sections Machines and Rollout rest on; and
// the instant of `spec.rollout.after`, whose row then says "passed" (P9).
function* resultsOf(
  index: ContextIndex,
  { row, details }: Shown,
  now: number,
  memo: StatusMemo,
): Iterable<Pick<ObjectStatus, "changesAt"> | undefined> {
  const { after, sets } = details.rollout;

  yield row.status;
  yield row.current;
  yield { changesAt: after?.at };
  if (sets.state !== "rows") return;
  for (const { set, result } of sets.rows) {
    const machines = controlledMachinesOf(index, set, CORE, details.place.cluster.namespace);

    yield result.status;
    if (typeof machines === "string") continue;
    for (const machine of machines) yield machineRowOf(index, machine, now, memo).status;
  }
}

// The view of one MachineDeployment: its state, or its sections, from the reads of a source. Its states are those of a
// view of one Cluster, by the same rule and in the same words (`clusterViewOf`; SPEC-0004, P25; DESIGN.md, "Words"). One
// that its store still holds after a refresh that failed is shown as it was last read, and its Status says the refresh.
// One that was shown and that its namespace, which was read, no longer holds keeps what it showed, with a line that says
// that it is not there any more ("The states that are not the happy one").
export const MachineDeploymentView = observer(
  ({ source, namespace, name, host, metadata }: MachineDeploymentViewProps): ReactElement | null => {
    const [memo] = useState(() => new StatusMemo());
    const kept = useRef<Shown | undefined>(undefined);
    const key = detailsAddressOf(namespace, name);
    const deployments = source.machineDeployments();
    const view = clusterViewOf(source.reads, deployments, namespace, name);
    const deployment = view.state === "found" ? view.cluster : undefined;
    const now = Date.now();
    // The read of the providers of the frame, which the Status says after its notes (SPEC-0006, P20).
    const providers = providersObjects();
    let next: number | undefined;

    memo.sweep();

    if (deployment !== undefined) {
      // The indexes of the source, built again only when what they read changes, and the kinds that the templates name
      // read as the view renders, never behind a memo: no index holds them.
      const index = source.index();
      const row = machineDeploymentRowOf(index, deployment, now, memo);
      const details = machineDeploymentDetailsOf({ index, row, now, memo, kinds: source.providerObjects() });

      kept.current = { key, row, details };
      next = nextChangeOf(resultsOf(index, kept.current, now, memo), now);
    } else if (kept.current?.key !== key) {
      kept.current = undefined;
    }

    // Only a namespace that was read tells that its MachineDeployment is gone: one that could not be read says so
    // instead.
    const shown = deployment !== undefined || view.state === "not-found" ? kept.current : undefined;

    // One that is not there any more changes no more: what it showed is kept as it was, with no clock.
    useClock(next, deployment !== undefined);

    if (shown === undefined) {
      // No MachineDeployment to show: the state of the view, in the words of a view of one Cluster.
      return view.state === "found" ? null : (
        <ViewState namespace={namespace} name={name} view={view} of={MACHINE_DEPLOYMENT_VIEW} />
      );
    }

    const { row, details } = shown;
    const { cluster } = details.place;
    const resetKey = versionOf(row.deployment);
    // The MachineDeployments alone: the kinds of the context are said in the sections that need them.
    const kinds = source.kinds().filter((kind) => kind.key === deployments.key);
    const reads = readFailuresOf(source.reads, kinds, namespace);
    // A KubeadmConfigTemplate opens the tree of the Cluster of the object at its node (P11, P12).
    const openNode = (node: string) => host.openTree(cluster.namespace, cluster.name, node);
    const links: MachineDeploymentLinks = {
      cluster: (clusterNamespace, clusterName) => ({
        open: () => host.openCluster(clusterNamespace, clusterName),
        opens: `cluster:${detailsAddressOf(clusterNamespace, clusterName)}`,
      }),
      // The MachineSets of a MachineDeployment are in its namespace.
      machineSet: (set) => ({
        open: () => host.openMachineSet(namespace, set),
        opens: `machine-set:${detailsAddressOf(namespace, set)}`,
      }),
      openNode,
      // A MachineSet that a message names, and that the view read, opens its details on the page of its kind (P11).
      messages: {
        target: (kind, subject) =>
          deploymentSubjectTarget(source.objects().machineSets.items, namespace, kind, subject),
        openCluster: host.openCluster,
        openNode,
        openMachineSet: host.openMachineSet,
      },
    };

    const sections = (
      <>
        {deployment === undefined ? (
          <div className={styles.state} role="status" data-testid="capi-details-gone">
            This MachineDeployment is not there any more: what it showed is kept until the details close.
          </div>
        ) : null}
        {metadata ? (
          <Section resetKey={resetKey}>
            <MetadataView
              object={row.deployment as unknown as MachineDeployment}
              ownerName={clusterOwnerNameOf(cluster, links.cluster(cluster.namespace, cluster.name))}
            />
          </Section>
        ) : null}
        <MachineDeploymentSections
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
      <div className={styles.details} data-testid={`${TEST_IDS}-details-view`}>
        <ErrorBoundary resetKey={resetKey}>
          {metadata ? <ObjectEvents object={row.deployment}>{sections}</ObjectEvents> : sections}
        </ErrorBoundary>
      </div>
    );
  },
);

// A view of one MachineDeployment that reads its namespace through stores of its own (P13; SPEC-0004, P31). The reads
// are made once for the view, and run while it is mounted, from the effect that it opens.
const OwnMachineDeploymentView = observer((props: Omit<MachineDeploymentViewProps, "source">) => {
  const [read] = useState(() => new ClusterNamespaceRead(props.namespace, props.name, MACHINE_DEPLOYMENT_VIEW_KINDS));

  useEffect(() => read.start(), [read]);

  return <MachineDeploymentView {...props} source={read} />;
});

// Whether the reads that a page published are those of a list of MachineDeployments: the pages of the other kinds
// publish their own too, which hold no MachineDeployment of a list.
function isSourceOfMachineDeployments(source: ClusterSource): source is MachineDeploymentSource {
  return "machineDeployments" in source && "providerObjects" in source;
}

// The view of one MachineDeployment from the reads of its page when that page reads its namespace and follows every kind
// that it reads (SPEC-0004, P19, P34), and otherwise from stores of its own: the details of the extension take the reads
// of their page, and the panel in the details of the host those of the page that is mounted, when one is and its rows
// are MachineDeployments (P13).
export const SourcedMachineDeploymentView = observer(
  (props: Omit<MachineDeploymentViewProps, "source"> & { page?: MachineDeploymentSource }): ReactElement => {
    const { page, ...view } = props;
    const mounted = mountedPageSource();
    const source = page ?? (mounted !== undefined && isSourceOfMachineDeployments(mounted) ? mounted : undefined);

    // Each keyed by the address: what a view holds of one object never passes to the one that the same drawer or the
    // same panel shows next.
    const key = detailsAddressOf(view.namespace, view.name);

    if (source !== undefined && readsNamespace(source, view.namespace)) {
      return <MachineDeploymentView key={key} {...view} source={source} />;
    }
    return <OwnMachineDeploymentView key={key} {...view} />;
  },
);

export interface MachineDeploymentPanelProps
  extends Renderer.Component.KubeObjectDetailsProps<MachineDeployment>,
    ViewHost {}

// The panel in the details of the host (SPEC-0004, P16, S5): the same content, after the metadata of the host, without
// them and without the events (SPEC-0017, P7). It takes the namespace and the name of the object that the host hands it,
// and shows it from its own reads, which also hold its Cluster, its MachineSets, their Machines and its templates.
export const MachineDeploymentPanel = observer(
  ({ object, ...props }: MachineDeploymentPanelProps): ReactElement => (
    <SourcedMachineDeploymentView
      namespace={object.getNs() ?? ""}
      name={object.getName()}
      host={viewHostOf(props)}
      metadata={false}
    />
  ),
);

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
// The view of one MachineDeployment, with its states, its reads and its clock, and the parts of the sections that a
// MachineSet has too are those of `replica-details.tsx`. It evaluates the model with the time of each render, and again
// at the earliest time that a result names, or at the instant of `spec.rollout.after`.
//
// No mark of state is derived here (SPEC-0003, "How a view uses it"): those of the object, of its MachineSets and of
// their Machines come as data from the results of the model.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useState } from "react";
import { clusterStatusesOf } from "../../common/views/action-facts";
import { activityCell, healthCell } from "../../common/views/cluster-cells";
import { machineDeploymentRowOf, StatusMemo } from "../../common/views/context";
import { detailsAddressOf } from "../../common/views/details-address";
import { deploymentSubjectTarget, machineDeploymentDetailsOf } from "../../common/views/machine-deployment-details";
import { versionOf } from "../../common/views/objects";
import { clusterCell } from "../../common/views/replica-cells";
import { goneRestart } from "../../common/views/restarting";
import { goneRollouts } from "../../common/views/rollout-pause";
import { scalingOf } from "../../common/views/scaling";
import { addressOf } from "../../common/views/tree-address";
import { MACHINE_DEPLOYMENT_DETAIL_WORDS, MACHINE_DEPLOYMENT_WORDS, REPLICA_WORDS } from "../../common/views/words";
import { MACHINE_DEPLOYMENT_VIEW_KINDS } from "../reads/cluster-namespace-read";
import { serverAhead } from "../writes/server-clock";
import styles from "./cluster-details.module.scss";
import {
  ActivityMarks,
  ConditionsView,
  HealthMark,
  Lines,
  Pending,
  Section,
  viewHostOf,
} from "./cluster-details-v1beta2";
import { NodeStatusView } from "./node-status";
import { ClusterValue, clusterOwnerNameOf, DoorButton, Refusal, useClock } from "./reference-sections";
import {
  MachinesSectionView,
  machineResultsOf,
  RemediationSectionView,
  ReplicaTemplateView,
  replicaViewsOf,
  SelectorItem,
} from "./replica-details";
import { MachineCountsView, ReplicasSectionView, TopologyItem, VersionsSectionView, Words } from "./replica-sections";
import { RolloutAfterItem } from "./rollout-after";
import { RolloutsItem } from "./rollouts-item";
import { TableBox } from "./table-box";

import type { ReactElement } from "react";

import type { MachineDeploymentObject, ObjectStatus } from "../../common/status/index";
import type { ReadControlPlane } from "../../common/views/action-facts";
import type { ReadFailureView } from "../../common/views/cluster-details";
import type { ContextIndex, KindObjects, MachineDeploymentRow } from "../../common/views/context";
import type { MachineCounts } from "../../common/views/machine-counts";
import type {
  MachineDeploymentDetails,
  MachineDeploymentPlace,
  MachineDeploymentRollout,
  RolloutSet,
  RolloutSets,
  RolloutStrategy,
} from "../../common/views/machine-deployment-details";
import type { MachineDeploymentOfNode } from "../../common/views/node-details";
import type { MachineDeployment } from "../api/machine-deployment/machine-deployment-v1beta2";
import type { MessageLinks, ViewHost } from "./cluster-details-v1beta2";
import type { TreeMachineContext } from "./machine-details";
import type { ProvidersOfNode } from "./node-status";
import type { DetailsKind } from "./reference-sections";
import type { ReplicaLinks, ReplicaShown, ReplicaSource } from "./replica-details";
import type { ReplicasTarget } from "./replica-sections";

const {
  Component: { DrawerItem, DrawerTitle, Table, TableCell, TableHead, TableRow, WithTooltip },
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
export interface MachineDeploymentLinks extends ReplicaLinks {
  // A MachineSet of the table: its details on the page of the MachineSets, or its node in the tree; undefined for one
  // that the tree does not hold, which is text.
  readonly machineSet: (name: string) => ReplicasTarget | undefined;
}

// Place ("The details", 3)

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
      <SelectorItem selector={selector} testIds={TEST_IDS} />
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

// The Machines of a MachineSet of the table, a button that opens them on the page of the Machines where the caller gives
// that door (P9, P10), or N/A with why they are not read and the answer of the cluster: the section Machines says the
// same under the table, with the permission.
function SetMachines({
  machines,
  name,
  links,
}: {
  machines: MachineCounts;
  name: string;
  links: MachineDeploymentLinks;
}) {
  if (machines.state === "not-read") {
    return <Words text="N/A" lines={[machines.why, ...machines.messages]} testId={`${TEST_IDS}-set-machines-unread`} />;
  }
  return (
    <MachineCountsView
      machines={machines}
      kind="MachineSet"
      name={name}
      door={links.machines?.("MachineSet", name)}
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
              <SetMachines machines={machines} name={name} links={links} />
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

// A MachineDeployment that is not there any more has the buttons of its rows Rollout after and Rollouts off (SPEC-0020, P1,
// P4; SPEC-0019, "Where the actions are").
function RolloutView({
  rollout,
  links,
  gone,
}: {
  rollout: MachineDeploymentRollout;
  links: MachineDeploymentLinks;
  gone: boolean;
}) {
  const { strategy, after, restarting, rollouts, pausing, revision, sets } = rollout;

  return (
    <div data-testid={`${TEST_IDS}-section-rollout`}>
      <DrawerTitle>Rollout</DrawerTitle>
      <StrategyItem strategy={strategy} />
      <RolloutAfterItem row={after} restarting={gone ? goneRestart(restarting) : restarting} testIds={TEST_IDS} />
      <RolloutsItem row={rollouts} pausing={gone ? goneRollouts(pausing) : pausing} testIds={TEST_IDS} />
      {revision === undefined ? null : (
        <DrawerItem name="Revision" data-testid={`${TEST_IDS}-revision`}>
          {revision}
        </DrawerItem>
      )}
      <SetsView sets={sets} links={links} />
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
  // The control plane of its Cluster, as the tree read it, which the page and the panel do not, for its button Scale
  // (SPEC-0018, P7).
  readonly controlPlane?: ReadControlPlane;
  // What the model computed for its Cluster, which can hold back a number that its topology gives (SPEC-0018, P7).
  readonly clusterStatus?: ObjectStatus;
  // The namespace no longer holds this one, and the view keeps what it showed: nothing can be asked of it (SPEC-0018,
  // SPEC-0020, P4).
  readonly gone?: boolean;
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
  controlPlane,
  clusterStatus,
  gone = false,
}: MachineDeploymentSectionsProps): ReactElement {
  const { replicas, remediation, conditions } = details;
  const { cluster } = details.place;
  const { sets } = details.rollout;
  const resetKey = versionOf(details.deployment);
  // The Rollout draws its MachineSets too, which change while the MachineDeployment does not.
  const setsKey = [resetKey, ...(sets.state === "rows" ? sets.rows.map(({ set }) => versionOf(set)) : [])].join(" ");
  const scale = scalingOf(
    details.deployment,
    {
      kind: "MachineDeployment",
      status: row.status,
      setBy: replicas.setBy,
      unit: "Machines",
      controlPlane,
      clusterStatus,
      // Those that load, or were not read, leave what they would say unsaid.
      sets: sets.state === "rows" ? sets.rows : sets.state === "none" ? [] : "not-read",
      gone,
    },
    row.cluster,
  );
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
          scale={scale}
          testIds={TEST_IDS}
        />,
      )}
      {section(<VersionsSectionView versions={details.versions} testIds={TEST_IDS} />)}
      {section(<RolloutView rollout={details.rollout} links={links} gone={gone} />, setsKey)}
      {section(
        <MachinesSectionView
          machines={details.machines}
          kind="MachineDeployment"
          name={details.deployment.metadata.name ?? ""}
          links={links}
          counted={WORDS.machinesCounted}
          of={OF_MACHINE_DEPLOYMENT}
        />,
      )}
      {section(
        // Under the rows, once, what a change of a row does (fact 5).
        <ReplicaTemplateView
          template={details.template}
          kind="MachineDeployment"
          links={links}
          of={OF_MACHINE_DEPLOYMENT}
        >
          <p className={styles.remark} data-testid={`${TEST_IDS}-template-change`}>
            {WORDS.templateChange}
          </p>
        </ReplicaTemplateView>,
      )}
      {section(<RemediationSectionView inFlight={remediation.bound} who={remediation.who} testIds={TEST_IDS} />)}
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

    const input = {
      index: context.index,
      row,
      now: Date.now(),
      ahead: serverAhead(),
      memo,
      kinds: context.objects,
      statusOf,
    };
    const details = machineDeploymentDetailsOf(input);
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

    const statuses = clusterStatusesOf(input, row.cluster);

    // The tree waits for the times that its results name; the instant of the rollout is in none of them.
    useClock(rollout.after.at);

    return (
      <>
        <Section resetKey={versionOf(row.deployment)}>
          <TopologyItem topology={place.topology} testIds={TEST_IDS} />
          <SelectorItem selector={place.selector} testIds={TEST_IDS} />
        </Section>
        <MachineDeploymentSections
          details={details}
          row={row}
          links={nodeLinks}
          place={false}
          providers={providers}
          controlPlane={statuses.controlPlane}
          clusterStatus={statuses.cluster}
        />
      </>
    );
  },
);

// The view of one MachineDeployment, on its page and in the panel

// The reads that a view of one MachineDeployment takes: those of a view of the two kinds, with the MachineDeployments
// (P13).
export interface MachineDeploymentSource extends ReplicaSource {
  machineDeployments(): KindObjects<MachineDeploymentObject>;
}

// The row, with what the model computed for its Cluster.
interface ShownRow extends MachineDeploymentRow {
  readonly clusterStatus: ObjectStatus | undefined;
}

type Shown = ReplicaShown<ShownRow, MachineDeploymentDetails>;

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
  yield { changesAt: after.at };
  if (sets.state !== "rows") return;
  for (const { set, result } of sets.rows) {
    yield result.status;
    yield* machineResultsOf(index, set, details.place.cluster.namespace, now, memo);
  }
}

// The view of one MachineDeployment from the reads of a source, and the same from those of its page or from stores of its
// own (P13).
export const { View: MachineDeploymentView, SourcedView: SourcedMachineDeploymentView } = replicaViewsOf<
  MachineDeploymentObject,
  MachineDeploymentSource,
  ShownRow,
  MachineDeploymentDetails,
  MachineDeploymentLinks
>({
  view: MACHINE_DEPLOYMENT_VIEW,
  testIds: TEST_IDS,
  viewKinds: MACHINE_DEPLOYMENT_VIEW_KINDS,
  sourceOf: (read) => read,
  // The pages of the other kinds publish their reads too, which hold no MachineDeployment of a list.
  isSource: (source): source is MachineDeploymentSource =>
    "machineDeployments" in source && "providerObjects" in source,
  objectsOf: (source) => source.machineDeployments(),
  shownOf: (deployment, { index, now, memo, kinds }) => {
    const row = machineDeploymentRowOf(index, deployment, now, memo);

    return {
      row: { ...row, clusterStatus: clusterStatusesOf({ index, now, memo }, row.cluster).cluster },
      details: machineDeploymentDetailsOf({ index, row, now, ahead: serverAhead(), memo, kinds }),
    };
  },
  objectOf: ({ row }) => row.deployment,
  clusterOf: ({ details }) => details.place.cluster,
  resultsOf,
  linksOf: (links, source, namespace, host) => ({
    ...links,
    // The MachineSets of a MachineDeployment are in its namespace.
    machineSet: (set) => ({
      open: () => host.openMachineSet(namespace, set),
      opens: `machine-set:${detailsAddressOf(namespace, set)}`,
    }),
    // A MachineSet that a message names, and that the view read, opens its details on the page of its kind (P11).
    messages: {
      target: (kind, subject) => deploymentSubjectTarget(source.objects().machineSets.items, namespace, kind, subject),
      openCluster: host.openCluster,
      openNode: links.openNode,
      openMachineSet: host.openMachineSet,
      openProvider: host.openProvider,
    },
  }),
  ownerName: ({ details: { place } }, links) =>
    clusterOwnerNameOf(place.cluster, links.cluster(place.cluster.namespace, place.cluster.name)),
  Sections: ({ shown: { row, details }, ...props }) => (
    <MachineDeploymentSections {...props} details={details} row={row} place={true} clusterStatus={row.clusterStatus} />
  ),
});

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

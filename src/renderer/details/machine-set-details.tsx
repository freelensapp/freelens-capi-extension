/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a MachineSet (SPEC-0009, "The details", P7), in three places, as those of a MachineDeployment
// (`machine-deployment-details.tsx`): over the list of its page, with the metadata of the host first and its events last,
// under the line of the newest Warning (SPEC-0017, P1, P4); in the panel in the details of the host, without the metadata
// and without the events, which are the host's there (SPEC-0004, P16; SPEC-0017, P7); and in the tree of its Cluster,
// where the metadata and the first rows of Place are those of the node, the rows Topology, Selector and Revision follow
// them, and the drawer of the node draws the events.
//
// The sections that are the object's are one content in the three, from the pure functions of
// `src/common/views/machine-set-details.ts`: Status, Place, Replicas, Versions, Machines, Template, Remediation and
// Conditions, each inside an error boundary of its own, keyed by the versions of the object and of the MachineDeployment
// that controls it. What the two kinds share, the view of one object with its states, its reads and its clock among it,
// is in `replica-details.tsx`. What differs between the three places is what the caller gives: the targets of the links,
// `MachineSetLinks`, and the refresh of the MachineSets that failed, which the tree says in its notices.
//
// No mark of state is derived here (SPEC-0003, "How a view uses it"): those of the object and of its Machines come as
// data from the results of the model.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useState } from "react";
import { clusterStatusesOf } from "../../common/views/action-facts";
import { machineSetOwnerOf, machineSetRowOf, StatusMemo } from "../../common/views/context";
import { detailsAddressOf } from "../../common/views/details-address";
import { machineSetDetailsOf, setSubjectTarget } from "../../common/views/machine-set-details";
import { versionOf } from "../../common/views/objects";
import { clusterCell } from "../../common/views/replica-cells";
import { scalingOf } from "../../common/views/scaling";
import { addressOf } from "../../common/views/tree-address";
import { MACHINE_SET_DETAIL_WORDS } from "../../common/views/words";
import { Breakable } from "../components/breakable";
import { MACHINE_SET_VIEW_KINDS } from "../reads/cluster-namespace-read";
import styles from "./cluster-details.module.scss";
import { ConditionsView, Pending, Section, viewHostOf } from "./cluster-details-v1beta2";
import { NodeStatusView } from "./node-status";
import { ClusterValue, clusterOwnerNameOf, DoorButton, Refusal } from "./reference-sections";
import {
  MachinesSectionView,
  machineResultsOf,
  RemediationSectionView,
  ReplicaTemplateView,
  replicaViewsOf,
  SelectorItem,
} from "./replica-details";
import { ReplicasSectionView, TopologyItem, VersionsSectionView, Words } from "./replica-sections";

import type { ReactElement, ReactNode } from "react";

import type { MachineSetObject, ObjectStatus } from "../../common/status/index";
import type { ReadControlPlane } from "../../common/views/action-facts";
import type { ReadFailureView } from "../../common/views/cluster-details";
import type { ContextIndex, KindObjects, MachineSetRow } from "../../common/views/context";
import type {
  MachineDeploymentPlaceOfSet,
  MachineSetDetails,
  MachineSetPlace,
  MachineSetRemediation,
} from "../../common/views/machine-set-details";
import type { MachineSetOfNode } from "../../common/views/node-details";
import type { MachineSet } from "../api/machine-set/machine-set-v1beta2";
import type { MessageLinks, ViewHost } from "./cluster-details-v1beta2";
import type { TreeMachineContext } from "./machine-details";
import type { ProvidersOfNode } from "./node-status";
import type { DetailsKind, OwnerReference } from "./reference-sections";
import type { ReplicaLinks, ReplicaShown, ReplicaSource } from "./replica-details";
import type { ReplicasTarget } from "./replica-sections";

const {
  Component: { DrawerItem, DrawerTitle },
} = Renderer;

const CORE = "cluster.x-k8s.io";

// What the states of a view of one MachineSet say of its kind, in the words of a view of one Cluster (SPEC-0004, P25;
// DESIGN.md, "Words"), with the permission that a read of its kind in a namespace takes (SPEC-0001, R6.4).
const MACHINE_SET_VIEW = {
  kind: "MachineSet",
  plural: "MachineSets",
  permission: "get, list and watch on machinesets of cluster.x-k8s.io",
};

// What begins the test ids of the details of a MachineSet.
const TEST_IDS = "capi-machine-set";

const WORDS = MACHINE_SET_DETAIL_WORDS;

// What the parts that the details of other kinds draw too say of a MachineSet (`reference-sections.tsx`).
const OF_MACHINE_SET: DetailsKind = { testIds: TEST_IDS, noStatus: WORDS.noStatus };

// The targets of the links of the sections, which the caller gives (P7, P11).
export interface MachineSetLinks extends ReplicaLinks {
  // A MachineDeployment that the view read: its details on the page of the MachineDeployments, or its node in the tree;
  // undefined for one that the tree does not hold, which is text.
  readonly machineDeployment: (name: string) => ReplicasTarget | undefined;
}

// The door to the MachineDeployment that controls the object, only while the view read it (P11; SPEC-0004, P18).
function controllerDoorOf({ owner }: MachineDeploymentPlaceOfSet, links: MachineSetLinks): ReplicasTarget | undefined {
  return owner.state === "given" ? links.machineDeployment(owner.name) : undefined;
}

// Place ("The details")

// The MachineDeployment that controls the object: a button when the view read it, else its name, or Stand-alone, with
// why in the tooltip, as the list has them (P4), the spinner while the MachineDeployments load, and what the cluster
// answered to a read that failed.
function ControllerValue({ of, links }: { of: MachineDeploymentPlaceOfSet; links: MachineSetLinks }) {
  const { owner, cell, messages, permission } = of;
  const door = controllerDoorOf(of, links);

  if (door !== undefined) {
    return (
      <DoorButton door={door}>
        <Breakable text={cell.text} />
      </DoorButton>
    );
  }
  return (
    <>
      <Words text={cell.text} lines={cell.tooltip} testId={`${TEST_IDS}-controller`} />
      {owner.state === "pending" ? (
        <>
          {" "}
          <Pending />
        </>
      ) : null}
      <Refusal messages={messages} permission={permission} of={OF_MACHINE_SET} />
    </>
  );
}

// The rows of Place that are the object's own, which the tree draws alone, after those of the node (P7).
function OwnPlaceRows({ place: { topology, selector, revision } }: { place: MachineSetPlace }) {
  return (
    <>
      <TopologyItem topology={topology} testIds={TEST_IDS} />
      <SelectorItem selector={selector} testIds={TEST_IDS} />
      <DrawerItem name="Revision" data-testid={`${TEST_IDS}-place-revision`}>
        <Words text={revision.text} lines={revision.tooltip} testId={`${TEST_IDS}-revision`} />
      </DrawerItem>
    </>
  );
}

function PlaceView({ place, row, links }: { place: MachineSetPlace; row: MachineSetRow; links: MachineSetLinks }) {
  const { cluster, machineDeployment } = place;

  return (
    <div data-testid={`${TEST_IDS}-section-place`}>
      <DrawerTitle>Place</DrawerTitle>
      <DrawerItem name="Cluster" data-testid={`${TEST_IDS}-place-cluster`}>
        <ClusterValue
          cluster={cluster}
          cell={clusterCell(row.set, row.cluster)}
          door={links.cluster(cluster.namespace, cluster.name)}
          of={OF_MACHINE_SET}
        />
      </DrawerItem>
      <DrawerItem name="MachineDeployment" data-testid={`${TEST_IDS}-place-machine-deployment`}>
        <ControllerValue of={machineDeployment} links={links} />
      </DrawerItem>
      <OwnPlaceRows place={place} />
    </div>
  );
}

// Template ("The details", 7)

// What stands under the rows of the template: who writes it, for a MachineSet that a MachineDeployment controls, by its
// reference, with why the name is no link; on any other, what a change of a row does (fact 5).
function TemplateRemark({ details, links }: { details: MachineSetDetails; links: MachineSetLinks }) {
  const { writtenBy } = details.template;

  if (writtenBy === undefined) {
    return (
      <p className={styles.remark} data-testid={`${TEST_IDS}-template-change`}>
        {WORDS.templateChange}
      </p>
    );
  }

  const { machineDeployment } = details.place;
  const door = controllerDoorOf(machineDeployment, links);
  const name = <Breakable text={writtenBy.name} />;
  // The last line of the tooltip of the name in Place, which the tree does not draw.
  const why = writtenBy.state === "given" ? undefined : machineDeployment.cell.tooltip.at(-1);

  return (
    <>
      <p className={styles.remark} data-testid={`${TEST_IDS}-template-written-by`}>
        {`${WORDS.templateWrittenBy} `}
        {door === undefined ? name : <DoorButton door={door}>{name}</DoorButton>}
        {` ${WORDS.writesTemplate}`}
      </p>
      {why === undefined ? null : (
        <p className={styles.remark} data-testid={`${TEST_IDS}-template-written-by-unread`}>
          {why}
        </p>
      )}
    </>
  );
}

// Remediation ("The details", 8; fact 8)

function RemediationView({ remediation }: { remediation: MachineSetRemediation }) {
  switch (remediation.state) {
    case "pending":
      return <RemediationSectionView inFlight={<Pending />} who={undefined} testIds={TEST_IDS} />;
    case "not-read":
      return (
        <RemediationSectionView
          inFlight={
            <>
              <span data-testid={`${TEST_IDS}-remediation-unread`}>{remediation.why}</span>
              <Refusal messages={remediation.messages} permission={remediation.permission} of={OF_MACHINE_SET} />
            </>
          }
          who={undefined}
          testIds={TEST_IDS}
        />
      );
    case "known":
      return <RemediationSectionView inFlight={remediation.bound} who={remediation.who} testIds={TEST_IDS} />;
  }
}

// The shared sections (P7)

export interface MachineSetSectionsProps {
  readonly details: MachineSetDetails;
  // The row of the MachineSet, with what the status model computed for it.
  readonly row: MachineSetRow;
  readonly links: MachineSetLinks;
  // The whole section Place, which the tree leaves to the place of its node (P7).
  readonly place: boolean;
  readonly providers: ProvidersOfNode;
  // The refresh of the MachineSets that failed and left this one as it was last read (SPEC-0004, P25, P26).
  readonly reads?: readonly ReadFailureView[];
  // The control plane of its Cluster, as the tree read it, which the page and the panel do not, and whether the
  // namespace no longer holds the object: both for its button Scale (SPEC-0018, P4, P7).
  readonly controlPlane?: ReadControlPlane;
  readonly gone?: boolean;
}

// The key of the boundaries of the sections: the version of the object, which a watch changes with it, and that of the
// MachineDeployment that controls it, or how it is not given, since what the sections say of it changes while the
// MachineSet does not.
function resetKeyOf({ set, owner }: MachineSetRow): string {
  return `${versionOf(set)} ${owner.state === "given" ? versionOf(owner.object) : owner.state}`;
}

// The sections of the details that are the object's, one content wherever they open (P7), each inside an error boundary
// of its own.
export function MachineSetSections({
  details,
  row,
  links,
  place,
  providers,
  reads,
  controlPlane,
  gone = false,
}: MachineSetSectionsProps): ReactElement {
  const { replicas, remediation, conditions } = details;
  const { machineDeployment } = details.place;
  const resetKey = resetKeyOf(row);
  // The MachineDeployment of the Remediation is that of a label, which may be another than the controller (fact 8): the
  // section starts again when what it says does.
  const remediationKey = `${resetKey} ${JSON.stringify(remediation)}`;
  const scale = scalingOf(
    row.set,
    { kind: "MachineSet", status: row.status, setBy: replicas.setBy, unit: "Machines", controlPlane, gone },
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
          // The topology of its Cluster never sets them: the MachineDeployment stands between the two (P8).
          targets={{ controller: controllerDoorOf(machineDeployment, links) }}
          scale={scale}
          testIds={TEST_IDS}
        />,
      )}
      {section(<VersionsSectionView versions={details.versions} testIds={TEST_IDS} />)}
      {section(
        <MachinesSectionView
          machines={details.machines}
          kind="MachineSet"
          name={details.set.metadata.name ?? ""}
          links={links}
          counted={WORDS.machinesCounted}
          of={OF_MACHINE_SET}
        />,
      )}
      {section(
        <ReplicaTemplateView template={details.template} kind="MachineSet" links={links} of={OF_MACHINE_SET}>
          <TemplateRemark details={details} links={links} />
        </ReplicaTemplateView>,
      )}
      {section(<RemediationView remediation={remediation} />, remediationKey)}
      {conditions === undefined ? null : section(<ConditionsView conditions={conditions} links={links.messages} />)}
    </>
  );
}

// The details of a MachineSet in the tree

export interface NodeMachineSetSectionsProps {
  readonly machineSet: MachineSetOfNode;
  // What the sections take of the read of the tree: the index of its context and the kinds of a provider that it read.
  readonly context: TreeMachineContext;
  readonly links: MessageLinks;
  // Selects a node of the tree and opens its details, in the same page (SPEC-0005, P5).
  readonly openNode: (node: string) => void;
  readonly providers: ProvidersOfNode;
}

// The shared sections for the node of a MachineSet in the tree of its Cluster, after its metadata and the rows of its
// place (P7; SPEC-0005, P17): the rows Topology, Selector and Revision, which are the object's own, then the sections,
// with what the tree computed for its nodes and with its links: the Cluster is its root, and the MachineDeployment and
// the two templates their nodes, where the tree holds them (SPEC-0005, P5). An observer: the sections read the items of
// the stores of the tree as they render. The tree waits for the times that its results name, so it needs no clock.
export const NodeMachineSetSections = observer(
  ({ machineSet, context, links, openNode, providers }: NodeMachineSetSectionsProps): ReactElement => {
    const [memo] = useState(() => new StatusMemo());
    const { references, statusOf } = machineSet;
    const { set } = machineSet.row;
    const row: MachineSetRow = {
      ...machineSet.row,
      owner: machineSetOwnerOf(context.index, set, set.metadata.namespace ?? ""),
    };

    memo.sweep();

    const input = { index: context.index, row, now: Date.now(), memo, kinds: context.objects, statusOf };
    const details = machineSetDetailsOf(input);
    const doorOf = (node: string): ReplicasTarget => ({ open: () => openNode(node), opens: `node:${node}` });
    const nodeLinks: MachineSetLinks = {
      cluster: (_namespace, name) => doorOf(addressOf(CORE, "Cluster", name)),
      machineDeployment: (name) => {
        const node = addressOf(CORE, "MachineDeployment", name);

        return statusOf(node) === undefined ? undefined : doorOf(node);
      },
      openNode,
      messages: links,
      nodes: { ...references, open: openNode },
    };

    return (
      <>
        <Section resetKey={resetKeyOf(row)}>
          <OwnPlaceRows place={details.place} />
        </Section>
        <MachineSetSections
          details={details}
          row={row}
          links={nodeLinks}
          place={false}
          providers={providers}
          controlPlane={clusterStatusesOf(input, row.cluster).controlPlane}
        />
      </>
    );
  },
);

// The view of one MachineSet, on its page and in the panel

// The reads that a view of one MachineSet takes: those of a view of the two kinds, with the MachineSets (P13).
export interface MachineSetSource extends ReplicaSource {
  machineSets(): KindObjects<MachineSetObject>;
}

type Shown = ReplicaShown<MachineSetRow, MachineSetDetails>;

// The results of the model that the view shows, for the time at which one of them says something else: those of the
// object and of its Machines, which its count rests on.
function* resultsOf(
  index: ContextIndex,
  { row, details }: Shown,
  now: number,
  memo: StatusMemo,
): Iterable<Pick<ObjectStatus, "changesAt"> | undefined> {
  yield row.status;
  yield* machineResultsOf(index, row.set, details.place.cluster.namespace, now, memo);
}

// The names of the owners in the metadata (SPEC-0004, P32): the MachineDeployment that controls the object and the
// Cluster of one that stands alone, each a link to its details when the view read it, and any other as text.
function ownerNameOf({ details }: Shown, links: MachineSetLinks): (owner: OwnerReference) => ReactNode {
  const { cluster, machineDeployment } = details.place;
  const { owner: controller } = machineDeployment;
  const door = controllerDoorOf(machineDeployment, links);
  const clusterName = clusterOwnerNameOf(cluster, links.cluster(cluster.namespace, cluster.name));

  return (owner) =>
    door !== undefined &&
    controller.state !== "stand-alone" &&
    owner.kind === "MachineDeployment" &&
    owner.name === controller.name &&
    owner.apiVersion.startsWith(`${CORE}/`) ? (
      <DoorButton door={door}>{owner.name}</DoorButton>
    ) : (
      clusterName(owner)
    );
}

// The view of one MachineSet from the reads of a source, and the same from those of its page or from stores of its own
// (P13).
export const { View: MachineSetView, SourcedView: SourcedMachineSetView } = replicaViewsOf<
  MachineSetObject,
  MachineSetSource,
  MachineSetRow,
  MachineSetDetails,
  MachineSetLinks
>({
  view: MACHINE_SET_VIEW,
  testIds: TEST_IDS,
  viewKinds: MACHINE_SET_VIEW_KINDS,
  sourceOf: (read) => read,
  // The pages of the other kinds publish their reads too, which hold no MachineSet of a list.
  isSource: (source): source is MachineSetSource => "machineSets" in source && "providerObjects" in source,
  objectsOf: (source) => source.machineSets(),
  shownOf: (set, { index, now, memo, kinds }) => {
    const row = machineSetRowOf(index, set, now, memo);

    return { row, details: machineSetDetailsOf({ index, row, now, memo, kinds }) };
  },
  objectOf: ({ row }) => row.set,
  clusterOf: ({ details }) => details.place.cluster,
  resultsOf,
  linksOf: (links, source, namespace, host) => ({
    ...links,
    // The MachineDeployment of a MachineSet is in its namespace.
    machineDeployment: (deployment) => ({
      open: () => host.openMachineDeployment(namespace, deployment),
      opens: `machine-deployment:${detailsAddressOf(namespace, deployment)}`,
    }),
    // A MachineDeployment that a message names, and that the view read, opens its details on the page of its kind (P11).
    messages: {
      target: (kind, subject) => setSubjectTarget(source.objects().machineDeployments.items, namespace, kind, subject),
      openCluster: host.openCluster,
      openNode: links.openNode,
      openMachineDeployment: host.openMachineDeployment,
      openProvider: host.openProvider,
    },
  }),
  ownerName: ownerNameOf,
  Sections: ({ shown: { row, details }, ...props }) => (
    <MachineSetSections {...props} details={details} row={row} place={true} />
  ),
});

export interface MachineSetPanelProps extends Renderer.Component.KubeObjectDetailsProps<MachineSet>, ViewHost {}

// The panel in the details of the host (SPEC-0004, P16, S5): the same content, after the metadata of the host, without
// them and without the events (SPEC-0017, P7). It takes the namespace and the name of the object that the host hands it,
// and shows it from its own reads, which also hold its Cluster, its MachineDeployment, its Machines and its templates.
export const MachineSetPanel = observer(
  ({ object, ...props }: MachineSetPanelProps): ReactElement => (
    <SourcedMachineSetView
      namespace={object.getNs() ?? ""}
      name={object.getName()}
      host={viewHostOf(props)}
      metadata={false}
    />
  ),
);

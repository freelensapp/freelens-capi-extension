/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a ClusterResourceSet (SPEC-0014, "The details of a ClusterResourceSet", P4, P5, P7, P8), in three places,
// as those of a MachineHealthCheck (`machine-health-check-details.tsx`): over the list of its page, with the metadata of
// the host first and its events last (SPEC-0017, P1, P4); in the panel in the details of the host, without the two; and
// at its node in the tree of a Cluster, after the rows of the node.
//
// The sections are one content in the three, from the pure functions of `src/common/views/cluster-resource-set-details.ts`,
// each inside an error boundary of its own, keyed by the version of the set and by what the section says, since that
// changes with its Clusters and with their bindings while the set does not. No mark of state is derived here (SPEC-0003,
// "How a view uses it"). A resource is its kind and its name, text everywhere: no link, no read, and never the hash of
// its entry (P8).

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { clusterResourceSetDetailsOf } from "../../common/views/cluster-resource-set-details";
import { clusterResourceSetRowOf } from "../../common/views/context";
import { detailsAddressOf } from "../../common/views/details-address";
import { nextChangeOf } from "../../common/views/next-change";
import { nameOf, namespaceOf, versionOf } from "../../common/views/objects";
import { addressOf } from "../../common/views/tree-address";
import { ADD_ON_DETAIL_WORDS } from "../../common/views/words";
import { Breakable } from "../components/breakable";
import { CLUSTER_RESOURCE_SET_VIEW_KINDS } from "../reads/cluster-namespace-read";
import styles from "./cluster-details.module.scss";
import { ConditionsView, Pending, Section, TextButton, viewHostOf } from "./cluster-details-v1beta2";
import { NO_LINKS } from "./kind-details-drawer";
import { NodeStatusView } from "./node-status";
import { Age, Disclosure, DoorButton, NO_CLUSTER, useClock } from "./reference-sections";
import { replicaViewsOf } from "./replica-details";
import { Words } from "./replica-sections";
import { TableBox } from "./table-box";

import type { ReactElement } from "react";

import type { ClusterResourceSetObject } from "../../common/status/index";
import type { ReadFailureView } from "../../common/views/cluster-details";
import type {
  ClusterResourceLine,
  ClusterResourceSetDetails,
  SetClusterRow,
  SetClusters,
  SetResource,
  SetSelection,
} from "../../common/views/cluster-resource-set-details";
import type { ClusterResourceSetRow, KindObjects } from "../../common/views/context";
import type { ClusterResourceSet } from "../api/cluster-resource-set/cluster-resource-set-v1beta2";
import type { MessageLinks, ViewHost } from "./cluster-details-v1beta2";
import type { ProvidersOfNode } from "./node-status";
import type { ReplicaLinks, ReplicaSource } from "./replica-details";
import type { ReplicasTarget } from "./replica-sections";

const {
  Component: { DrawerItem, DrawerTitle, Table, TableCell, TableHead, TableRow },
} = Renderer;

const GROUP = "addons.cluster.x-k8s.io";
const KIND = "ClusterResourceSet";

// What the states of a view of one ClusterResourceSet say of its kind (SPEC-0004, P25; DESIGN.md, "Words"), with the
// permission that a read of its kind in a namespace takes.
const CLUSTER_RESOURCE_SET_VIEW = {
  kind: KIND,
  plural: "ClusterResourceSets",
  permission: `get, list and watch on clusterresourcesets of ${GROUP}`,
};

// What begins the test ids of the details of a ClusterResourceSet, and of a row of its table.
const TEST_IDS = "capi-cluster-resource-set";
const ROW_TEST_IDS = "capi-set-cluster";

const WORDS = ADD_ON_DETAIL_WORDS;

// The reads of a view of one set: its page's, or those of stores of its own (P4).
export interface ClusterResourceSetSource extends ReplicaSource {
  clusterResourceSets(): KindObjects<ClusterResourceSetObject>;
}

// The targets of the links of the sections, which the caller gives.
export interface ClusterResourceSetLinks extends Pick<ReplicaLinks, "messages"> {
  // The details of a Cluster on its page, or the root of the tree.
  readonly cluster: (name: string) => ReplicasTarget;
  // The node of a set, by its name, in the tree of a Cluster; undefined in the tree.
  readonly tree?: (cluster: string, set: string) => ReplicasTarget;
}

// Selection ("The details", 3; P7)

function SelectionView({ selection: { selector, strategy } }: { selection: SetSelection }) {
  return (
    <div data-testid="capi-details-section-selection">
      <DrawerTitle>Selection</DrawerTitle>
      <DrawerItem name="Selector" data-testid={`${TEST_IDS}-selector`}>
        <span className={styles.annotation}>{selector}</span>
      </DrawerItem>
      <DrawerItem name="Strategy" data-testid={`${TEST_IDS}-strategy`}>
        <div className={styles.whole}>
          <Words
            text={strategy.sentence === undefined ? strategy.text : `${strategy.text}: ${strategy.sentence}`}
            lines={strategy.tooltip}
            testId={`${TEST_IDS}-strategy-words`}
          />
        </div>
      </DrawerItem>
    </div>
  );
}

// Clusters (P5)

// The name of a Cluster, a button that opens it, with the node of the set in its tree beside it, or text with why for
// one that the view did not read or that is gone (SPEC-0004, P18), which has no tree to open.
function ClusterName({
  row: { name, read, why },
  set,
  links,
}: {
  row: SetClusterRow;
  set: string;
  links: ClusterResourceSetLinks;
}) {
  const tree = links.tree?.(name, set);

  if (!read) return <Words text={<Breakable text={name} />} lines={why} testId={`${ROW_TEST_IDS}-name`} />;
  return (
    <>
      <span data-testid={`${ROW_TEST_IDS}-name`}>
        <DoorButton door={links.cluster(name)}>
          <Breakable text={name} />
        </DoorButton>
      </span>
      {tree === undefined ? null : (
        <span className={styles.label}>
          <TextButton
            onOpen={tree.open}
            opens={tree.opens}
            testId={`${ROW_TEST_IDS}-tree`}
            label={`The node of this ${KIND} in the tree of ${name}`}
          >
            tree
          </TextButton>
        </span>
      )}
    </>
  );
}

// A resource under the row of a Cluster: its kind and its name, what the entry says of it, with why in the tooltip, and
// how long ago, with the instant in the tooltip of the age.
function ResourceLine({ line: { kind, name, text, tooltip, since } }: { line: ClusterResourceLine }) {
  return (
    <div className={styles.whole} data-capi-set-resource={`${kind}/${name}`}>
      {`${kind} `}
      <Breakable text={name} />
      {": "}
      <Words text={text} lines={tooltip} testId="capi-set-resource-state" />
      {since === undefined ? null : (
        <>
          {" "}
          <Age since={since} testId="capi-set-resource-age" />
        </>
      )}
    </div>
  );
}

// The Clusters in the table of the host. The row of a Cluster and the one of its resources are written where the rows
// are mapped, since the table of the host draws the `TableRow` that it is given and nothing of a component around one
// (AGENTS.md, "Rules That Fail Silently").
function ClustersTable({
  rows,
  label,
  set,
  links,
}: {
  rows: readonly SetClusterRow[];
  label: string;
  // The name of the set of the details.
  set: string;
  links: ClusterResourceSetLinks;
}) {
  return (
    <TableBox label={label} testIds={TEST_IDS}>
      <Table className={`${styles.table} ${styles.setClusters}`} scrollable={false}>
        <TableHead flat sticky={false}>
          <TableCell className={styles.partName}>Cluster</TableCell>
          <TableCell className={styles.reached}>Reached</TableCell>
          <TableCell className={styles.applied}>Applied</TableCell>
          <TableCell className={styles.lastTry}>Last try</TableCell>
        </TableHead>
        {rows.flatMap((row) => [
          <TableRow key={row.name} data-capi-set-cluster={row.name}>
            <TableCell className={styles.partName}>
              <div className={styles.whole}>
                <ClusterName row={row} set={set} links={links} />
              </div>
            </TableCell>
            <TableCell className={styles.reached}>
              <div className={styles.whole} data-testid={`${ROW_TEST_IDS}-reached`}>
                <Words text={row.reached.text} lines={row.reached.tooltip} />
                {row.reachedRemark === undefined ? null : <div className={styles.remark}>{row.reachedRemark}</div>}
              </div>
            </TableCell>
            <TableCell className={styles.applied}>
              <div className={styles.whole} data-testid={`${ROW_TEST_IDS}-applied`}>
                <Words text={row.applied.text} lines={row.applied.tooltip} />
                {row.appliedWhy === undefined ? null : <div className={styles.remark}>{row.appliedWhy}</div>}
              </div>
            </TableCell>
            <TableCell className={styles.lastTry}>
              <div className={styles.whole} data-testid={`${ROW_TEST_IDS}-last-try`}>
                {row.lastTry === undefined ? "N/A" : <Age since={row.lastTry} />}
              </div>
            </TableCell>
          </TableRow>,
          ...(row.resources.length === 0
            ? []
            : [
                <TableRow key={`${row.name}/resources`}>
                  <TableCell className={styles.setResources}>
                    <div>
                      {row.resources.map((line, index) => (
                        <ResourceLine key={`${index}-${line.kind}/${line.name}`} line={line} />
                      ))}
                    </div>
                  </TableCell>
                </TableRow>,
              ]),
        ])}
      </Table>
    </TableBox>
  );
}

function ClustersView({
  clusters: { pending, rows, folded, none, notSelected, unread },
  inTree,
  set,
  links,
}: {
  clusters: SetClusters;
  inTree: boolean;
  set: string;
  links: ClusterResourceSetLinks;
}) {
  const complete = WORDS.completeFolded(folded.length);

  return (
    <div data-testid="capi-details-section-clusters">
      <DrawerTitle>Clusters</DrawerTitle>
      {unread.map(({ noun, lines }) => (
        <p key={noun} className={styles.remark} data-testid={`${TEST_IDS}-unread`}>
          {`${noun}: ${lines.join(" ")}`}
        </p>
      ))}
      {pending ? <Pending /> : null}
      {none === undefined ? null : <p data-testid={`${TEST_IDS}-none`}>{none}</p>}
      {rows.length === 0 ? null : <ClustersTable rows={rows} label="Clusters" set={set} links={links} />}
      {folded.length === 0 ? null : (
        <Disclosure
          words={complete}
          testId={`${TEST_IDS}-complete`}
          lines={() => <ClustersTable rows={folded} label={complete} set={set} links={links} />}
        />
      )}
      {notSelected === undefined ? null : (
        <p className={styles.remark} data-testid={`${TEST_IDS}-not-selected`}>
          {notSelected}
        </p>
      )}
      {inTree ? (
        <p className={styles.remark} data-testid={`${TEST_IDS}-in-tree`}>
          {WORDS.countedInTree}
        </p>
      ) : null}
    </div>
  );
}

// Resources ("The details", 5; P8)

function ResourcesView({ resources }: { resources: readonly SetResource[] }) {
  return (
    <div data-testid="capi-details-section-resources">
      <DrawerTitle>Resources</DrawerTitle>
      {resources.map(({ kind, name, appliedTo }, index) => {
        const resource = (
          <span className={styles.annotation}>
            {`${kind} `}
            <Breakable text={name} />
          </span>
        );

        return (
          // A set may name a resource twice, which the key by its place tells apart.
          <div key={`${index}-${kind}/${name}`} data-capi-set-names={`${kind}/${name}`}>
            {/* With no count the resource is the value: the host draws a dash for an item with no value. */}
            {appliedTo === undefined ? (
              <DrawerItem>{resource}</DrawerItem>
            ) : (
              <DrawerItem name={resource}>{appliedTo}</DrawerItem>
            )}
          </div>
        );
      })}
    </div>
  );
}

// The shared sections

interface ClusterResourceSetSectionsProps {
  readonly details: ClusterResourceSetDetails;
  // The row of the set, with what the status model computed for it.
  readonly row: ClusterResourceSetRow;
  readonly links: ClusterResourceSetLinks;
  readonly providers: ProvidersOfNode;
  // The refresh of the sets that failed and left this one as it was last read (SPEC-0004, P25, P26).
  readonly reads?: readonly ReadFailureView[];
}

// The sections 2 to 6 of the details, one content wherever they open (P1; SPEC-0009, P7), each inside an error boundary
// of its own, whose key is a text: the version of the set, which a watch changes with it, and what the section says. A
// set always has the section Clusters, and the others when they have something to show.
function ClusterResourceSetSections({
  details: { status, selection, clusters, resources, conditions, inTree },
  row,
  links,
  providers,
  reads,
}: ClusterResourceSetSectionsProps): ReactElement {
  const section = (children: ReactElement, says: unknown) => (
    <Section resetKey={`${versionOf(row.set)} ${JSON.stringify(says)}`}>{children}</Section>
  );

  return (
    <>
      {section(
        <NodeStatusView
          status={status}
          links={links.messages}
          providers={providers}
          reads={reads}
          testId="capi-details-section-status"
        />,
        status,
      )}
      {section(<SelectionView selection={selection} />, selection)}
      {section(
        <ClustersView clusters={clusters} inTree={inTree} set={nameOf(row.set) ?? ""} links={links} />,
        clusters,
      )}
      {resources.length === 0 ? null : section(<ResourcesView resources={resources} />, resources)}
      {conditions === undefined || conditions.length === 0
        ? null
        : section(<ConditionsView conditions={conditions} links={links.messages} />, conditions)}
    </>
  );
}

export interface NodeClusterResourceSetSectionsProps {
  readonly row: ClusterResourceSetRow;
  readonly links: MessageLinks;
  // Selects a node of the tree and opens its details, in the same page (SPEC-0005, P5).
  readonly openNode: (node: string) => void;
  readonly providers: ProvidersOfNode;
}

// The shared sections for the node of a set in the tree of its Cluster, after its metadata and its place (SPEC-0005,
// P17): the one Cluster of its table is the root of the tree, which its name selects, and there is no other door.
export const NodeClusterResourceSetSections = observer(
  ({ row, links, openNode, providers }: NodeClusterResourceSetSectionsProps): ReactElement => {
    const now = Date.now();
    const nodeLinks: ClusterResourceSetLinks = {
      cluster: (name) => {
        const root = addressOf("cluster.x-k8s.io", "Cluster", name);

        return { open: () => openNode(root), opens: `node:${root}` };
      },
      messages: links,
    };

    useClock(nextChangeOf([row.status], now));

    return (
      <ClusterResourceSetSections
        details={clusterResourceSetDetailsOf(row, { clustersOfNamespace: [], inTree: true })}
        row={row}
        links={nodeLinks}
        providers={providers}
      />
    );
  },
);

// The view of one set from the reads of its page, or from stores of its own (P4).
export const { SourcedView: SourcedClusterResourceSetView } = replicaViewsOf<
  ClusterResourceSetObject,
  ClusterResourceSetSource,
  ClusterResourceSetRow,
  ClusterResourceSetDetails,
  ClusterResourceSetLinks
>({
  view: CLUSTER_RESOURCE_SET_VIEW,
  testIds: TEST_IDS,
  viewKinds: CLUSTER_RESOURCE_SET_VIEW_KINDS,
  sourceOf: (read) => read,
  isSource: (source): source is ClusterResourceSetSource =>
    "clusterResourceSets" in source && "providerObjects" in source,
  objectsOf: (source) => source.clusterResourceSets(),
  shownOf: (set, { index, now, memo }) => {
    const row = clusterResourceSetRowOf(index, set, now, memo);
    const clustersOfNamespace = index.addOns?.clusters.get(namespaceOf(set) ?? "") ?? [];

    return { row, details: clusterResourceSetDetailsOf(row, { clustersOfNamespace, inTree: false }) };
  },
  objectOf: ({ row }) => row.set,
  // A set is of no single Cluster: its Clusters are in its table.
  clusterOf: () => NO_CLUSTER,
  resultsOf: (_index, { row }) => [row.status],
  linksOf: (_links, _source, namespace, host) => ({
    cluster: (name) => ({
      open: () => host.openCluster(namespace, name),
      opens: `cluster:${detailsAddressOf(namespace, name)}`,
    }),
    tree: (cluster, set) => {
      const node = addressOf(GROUP, KIND, set);

      return { open: () => host.openTree(namespace, cluster, node), opens: `node:${node}` };
    },
    // The names in a message are text: a message of a set names no object that its view reads (SPEC-0004, P18).
    messages: { ...NO_LINKS, openProvider: host.openProvider },
  }),
  ownerName: () => (owner) => owner.name,
  Sections: ({ shown: { row, details }, ...props }) => (
    <ClusterResourceSetSections {...props} details={details} row={row} />
  ),
});

export interface ClusterResourceSetPanelProps
  extends Renderer.Component.KubeObjectDetailsProps<ClusterResourceSet>,
    ViewHost {}

// The panel in the details of the host (SPEC-0004, P16, S5): the same content, after the metadata of the host, without
// them and without the events (SPEC-0017, P7).
export const ClusterResourceSetPanel = observer(
  ({ object, ...props }: ClusterResourceSetPanelProps): ReactElement => (
    <SourcedClusterResourceSetView
      namespace={object.getNs() ?? ""}
      name={object.getName()}
      host={viewHostOf(props)}
      metadata={false}
    />
  ),
);

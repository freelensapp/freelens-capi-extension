/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a MachinePool (SPEC-0010, "The details", P1), in three places:
//
// - the details of the extension, which a row of the page of the MachinePools opens: the `Drawer` of the host that the
//   page renders over its list, with the metadata of the host first, the namespace as the namespace badge and the owner
//   that is the Cluster of the pool a link to its details (SPEC-0004, P6, P32);
// - the panel in the details of the host, registered with `kubeObjectDetailItems` at priority 250, after the metadata
//   of the host, without them and without the events (SPEC-0004, P16, S5; SPEC-0017, P7);
// - the details of the node of a MachinePool in the tree of its Cluster, where the metadata and the rows of Place are
//   those of the node, and the row Topology, which is the pool's own, follows them (SPEC-0005, P17).
//
// The sections that are the pool's are one content in the three, from the pure functions of
// `src/common/views/machine-pool-details.ts`: Status, Place, Replicas, Nodes, Machines, Versions, Bootstrap,
// Infrastructure, Template, Provider IDs and Conditions, in the order in which an operator reads them, each left out
// when it has nothing to show and inside an error boundary of its own, keyed by the version of the pool. Replicas,
// Versions and Template are those of the kinds with replicas (`replica-sections.tsx`, P2), Bootstrap and
// Infrastructure those of the details of a Machine, with the mark of the object and its issues after it
// (`reference-sections.tsx`, P15). What differs is what the caller gives: the targets of the links,
// `MachinePoolLinks`, and the refresh of the MachinePools that failed, which the page and the panel say in the Status
// and the tree in its notices. The page and the panel open the views of the extension, the page of the Machines with
// the filter by the pool among them (P9), the tree of its Cluster at the node of a KubeadmConfig, with no read of it
// (P11), and the details of the host for an object of a provider; the tree opens its nodes, and shows the count of the
// Machines as text (SPEC-0005, P5).
//
// A view of one MachinePool takes its pool and its context from the reads of the page of the MachinePools when that
// page reads the namespace of the pool and follows it, and otherwise reads them through stores of its own (SPEC-0010,
// "The reads"; SPEC-0004, P31). It evaluates the model with the time of each render, and again at the earliest time
// that a result names. A MachinePool that is not there any more keeps what its details showed, and says so.
//
// No mark of state is derived here (SPEC-0003, "How a view uses it"): the health of the pool, of its Machines and of
// the two objects that it names come as data from the results of the model.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { clusterStatusesOf } from "../../common/views/action-facts";
import { healthCell } from "../../common/views/cluster-cells";
import { messageLines, readFailuresOf } from "../../common/views/cluster-details";
import { clusterViewOf } from "../../common/views/cluster-view";
import { machinePoolRowOf, StatusMemo } from "../../common/views/context";
import { detailsAddressOf } from "../../common/views/details-address";
import {
  clusterCell,
  countersWordOf,
  infrastructurePoolReads,
  machineKindOf,
} from "../../common/views/machine-pool-cells";
import {
  machinePoolDetailsOf,
  namesShown,
  nodeIdentityOf,
  poolSubjectTarget,
} from "../../common/views/machine-pool-details";
import { nextChangeOf } from "../../common/views/next-change";
import { versionOf } from "../../common/views/objects";
import { providersLines } from "../../common/views/providers";
import { readOnceAt } from "../../common/views/read-state";
import { templateRows } from "../../common/views/replica-sections";
import { scalingOf } from "../../common/views/scaling";
import { addressOf } from "../../common/views/tree-address";
import { MACHINE_POOL_DETAIL_WORDS } from "../../common/views/words";
import { MarkView } from "../components/marks";
import { ClusterNamespaceRead, MACHINE_POOL_VIEW_KINDS } from "../reads/cluster-namespace-read";
import { mountedPageSource, readsNamespace } from "../reads/cluster-source";
import { providersObjects } from "../reads/providers-read";
import styles from "./cluster-details.module.scss";
import {
  ConditionsView,
  Deprecated,
  HealthMark,
  Lines,
  Marks,
  Pending,
  Section,
  ViewState,
  viewHostOf,
} from "./cluster-details-v1beta2";
import { ObjectEvents } from "./events-section";
import { NodeDoor } from "./node-door";
import { NodeStatusView } from "./node-status";
import {
  ClusterValue,
  CopyButton,
  clusterOwnerNameOf,
  Disclosure,
  DoorButton,
  duration,
  MetadataView,
  ReferenceSectionView,
  selectContent,
  useClock,
} from "./reference-sections";
import {
  MachineCountsView,
  ownedMachinesDoorOf,
  ReplicasSectionView,
  TemplateSectionView,
  TopologyItem,
  VersionsSectionView,
  Words,
} from "./replica-sections";

import type { ReactElement } from "react";

import type { MachinePoolObject, ObjectStatus } from "../../common/status/index";
import type { CountedUnit } from "../../common/views/cluster-cells";
import type { ReadFailureView } from "../../common/views/cluster-details";
import type { KindObjects, MachinePoolRow, ProviderKindObjects } from "../../common/views/context";
import type { InfrastructurePoolRead, ReadyNodesRow } from "../../common/views/machine-pool-cells";
import type {
  MachinePoolDetails,
  MachinePoolMachines,
  MachinePoolNodes,
  MachinePoolPlace,
  MachinePoolProviderIds,
} from "../../common/views/machine-pool-details";
import type { MachinePoolOfNode } from "../../common/views/node-details";
import type { SearchFrom } from "../../common/views/node-search";
import type { ReferenceResult, ReferenceSection } from "../../common/views/reference-sections";
import type { MachinePool } from "../api/machine-pool/machine-pool-v1beta2";
import type { ClusterSource } from "../reads/cluster-source";
import type { MessageLinks, ViewHost } from "./cluster-details-v1beta2";
import type { TreeMachineContext } from "./machine-details";
import type { ProvidersOfNode } from "./node-status";
import type { DetailsKind } from "./reference-sections";
import type { ReplicasTarget } from "./replica-sections";

const {
  Component: { DrawerItem, DrawerTitle, ErrorBoundary, WithTooltip },
} = Renderer;

const CORE = "cluster.x-k8s.io";

// What the states of a view of one MachinePool say of its kind, in the words of a view of one Cluster (SPEC-0004, P25;
// DESIGN.md, "Words"), with the permission that a read of the MachinePools of a namespace takes (SPEC-0001, R6.4).
const MACHINE_POOL_VIEW = {
  kind: "MachinePool",
  plural: "MachinePools",
  permission: "get, list and watch on machinepools of cluster.x-k8s.io",
};

// What begins the test ids of the details of a pool.
const TEST_IDS = "capi-machine-pool";

// What the parts that the details of other kinds draw too say of a MachinePool (`reference-sections.tsx`).
const OF_MACHINE_POOL: DetailsKind = { testIds: TEST_IDS, noStatus: MACHINE_POOL_DETAIL_WORDS.noStatus };

// What a button opens, and what it says that it opens, for the walk of the pass (SPEC-0007, P10).
type Door = ReplicasTarget;

// The targets of the links of the shared sections, which the caller gives (P1): the page and the panel open the views
// of the extension, the tree its nodes.
export interface MachinePoolLinks {
  // The Cluster of the pool: its details on the page of the Clusters, or the root of the tree.
  readonly cluster: (namespace: string, name: string) => Door;
  // A Machine of the pool, which an issue of its health names: its details on the page of the Machines, or its node in
  // the tree; undefined for one that the tree does not hold, which is text.
  readonly machine: (name: string) => Door | undefined;
  // The page of the Machines with the filter by the pool (P9); undefined in the tree, where the count is text.
  readonly machines: Door | undefined;
  // Opens a node of the tree of the Cluster of the pool, the KubeadmConfig that it names (P11).
  readonly openNode: (node: string) => void;
  // What the names in a message open.
  readonly messages: MessageLinks;
  // In the tree alone: the nodes of the bootstrap config and of the infrastructure pool, where the tree holds them, and
  // what opens a node (SPEC-0005, P5). With none, both link to the details of the host, but a KubeadmConfig, which
  // opens its node through `openNode` in every view.
  readonly nodes?: {
    readonly bootstrap: string | undefined;
    readonly infrastructure: string | undefined;
    readonly open: (node: string) => void;
  };
}

// Place ("The details", 3)

function PlaceView({ place, row, links }: { place: MachinePoolPlace; row: MachinePoolRow; links: MachinePoolLinks }) {
  return (
    <div data-testid={`${TEST_IDS}-section-place`}>
      <DrawerTitle>Place</DrawerTitle>
      <DrawerItem name="Cluster" data-testid={`${TEST_IDS}-place-cluster`}>
        <ClusterValue
          cluster={place.cluster}
          cell={clusterCell(row)}
          door={links.cluster(place.cluster.namespace, place.cluster.name)}
          of={OF_MACHINE_POOL}
        />
      </DrawerItem>
      <TopologyItem topology={place.topology} testIds={TEST_IDS} />
    </div>
  );
}

// Replicas ("The details", 4)

// The ready Nodes that the controller last counted, for a pool whose provider keeps no Machines (P16): the row of the
// tooltip of the list, "Ready Nodes: <n> of <m>", with its name apart and its label.
function ReadyNodesItem({ readyNodes }: { readyNodes: ReadyNodesRow }) {
  const [name, value] = readyNodes.text.split(": ");

  return (
    <DrawerItem name={name} data-testid={`${TEST_IDS}-ready-nodes`}>
      <Words text={value} lines={readyNodes.tooltip} testId={`${TEST_IDS}-ready-nodes-value`} />
      <Deprecated />
    </DrawerItem>
  );
}

// Nodes and Provider IDs ("The details", 5 and 11; P8)

// What a name of a list opens: the Node of that name, and the Cluster that its line names (SPEC-0023, P1).
interface NodeOfName {
  readonly from: SearchFrom;
  readonly links: MachinePoolLinks;
}

// A name of a list, as text, or a button that opens the Node, with its copy control, which selects the name where the
// frame has no clipboard.
function NameLine({ name, label, testId, node }: { name: string; label: string; testId: string; node?: NodeOfName }) {
  const value = useRef<HTMLSpanElement>(null);
  const select = () => selectContent(value.current);

  if (node !== undefined) {
    const { from, links } = node;

    return (
      <NodeDoor
        name={name}
        from={from}
        openCluster={(namespace, cluster) => links.cluster(namespace, cluster).open()}
        opensCluster={(namespace, cluster) => links.cluster(namespace, cluster).opens}
        nameRef={value}
      >
        <CopyButton text={name} label={label} select={select} testId={`${testId}-copy`} />
      </NodeDoor>
    );
  }
  return (
    <>
      <span ref={value} className={styles.annotation}>
        {name}
      </span>
      <CopyButton text={name} label={label} select={select} testId={`${testId}-copy`} />
    </>
  );
}

// The first names of a list, and a button that adds the next, so that a pool of 10,000 Nodes never draws 10,000 rows at
// once (P8). The button says its state and keeps the focus while it stays; the press that shows the last names takes it
// away, and gives the focus to the first control of the first name that it added, where the keyboard goes on ("Keyboard
// and focus").
function NameList({
  names,
  copyLabel,
  testId,
  nodeOf,
}: {
  names: readonly (string | undefined)[];
  copyLabel: (name: string) => string;
  testId: string;
  nodeOf?: (name: string) => NodeOfName | undefined;
}) {
  const [presses, setPresses] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  // The line that takes the focus once the last press has drawn it.
  const focusOn = useRef<number | undefined>(undefined);
  const id = useId();
  const { shown, more } = namesShown(names.length, presses);

  useLayoutEffect(() => {
    const line = focusOn.current;

    if (line === undefined) return;
    focusOn.current = undefined;
    (list.current?.children[line]?.querySelector("button") ?? list.current)?.focus();
  });

  return (
    <>
      <ul id={id} ref={list} tabIndex={-1} className={styles.lines} data-testid={testId}>
        {names.slice(0, shown).map((name, index) => (
          <li key={`${index}-${name ?? ""}`} data-testid={`${testId}-entry`}>
            {name === undefined ? (
              <WithTooltip tooltip="The reference holds no name." expandable={false}>
                N/A
              </WithTooltip>
            ) : (
              <NameLine name={name} label={copyLabel(name)} testId={testId} node={nodeOf?.(name)} />
            )}
          </li>
        ))}
      </ul>
      {more === 0 ? null : (
        <button
          type="button"
          className={styles.textButton}
          data-testid={`${testId}-more`}
          aria-expanded={false}
          aria-controls={id}
          onClick={(event) => {
            event.stopPropagation();
            if (namesShown(names.length, presses + 1).more === 0) focusOn.current = shown;
            setPresses(presses + 1);
          }}
        >
          {MACHINE_POOL_DETAIL_WORDS.showMore(more)}
        </button>
      )}
    </>
  );
}

// How many Node references the pool holds, and their names, each a button that opens the Node in the workload cluster,
// which the view does not read before a press (P8; SPEC-0023, P1, P3). With none, the row says why.
function NodesView({ nodes, row, links }: { nodes: MachinePoolNodes; row: MachinePoolRow; links: MachinePoolLinks }) {
  const nodeOf = (name: string): NodeOfName | undefined => {
    const identity = nodeIdentityOf(row, name);

    return identity === undefined ? undefined : { from: { side: "owner", identity }, links };
  };

  return (
    <div data-testid={`${TEST_IDS}-section-nodes`}>
      <DrawerTitle>Nodes</DrawerTitle>
      <DrawerItem name="Count" data-testid={`${TEST_IDS}-node-count`}>
        {nodes.none ?? String(nodes.names.length)}
      </DrawerItem>
      {nodes.names.length === 0 ? null : (
        <DrawerItem name="Names">
          <NameList
            names={nodes.names}
            copyLabel={(name) => `Copy the name of the Node ${name}`}
            testId={`${TEST_IDS}-node-names`}
            nodeOf={nodeOf}
          />
        </DrawerItem>
      )}
    </div>
  );
}

function counted(count: number, one: string): string {
  return `${count} ${one}${count === 1 ? "" : "s"}`;
}

// How many provider IDs the pool lists, beside the number of its Node references, with nothing said of their
// difference, and the list closed at first (P8).
function ProviderIdsView({ providerIds: { ids, nodes } }: { providerIds: MachinePoolProviderIds }) {
  return (
    <div data-testid={`${TEST_IDS}-section-provider-ids`}>
      <DrawerTitle>Provider IDs</DrawerTitle>
      <DrawerItem name="Count" data-testid={`${TEST_IDS}-provider-id-count`}>
        <div>{`${counted(ids.length, "provider ID")}, ${counted(nodes, "Node reference")}`}</div>
        {ids.length === 0 ? null : (
          <Disclosure
            words="Show the provider IDs"
            testId={`${TEST_IDS}-show-provider-ids`}
            lines={() => (
              <NameList
                names={ids}
                copyLabel={(id) => `Copy the provider ID ${id}`}
                testId={`${TEST_IDS}-provider-ids`}
              />
            )}
          />
        )}
      </DrawerItem>
    </div>
  );
}

// Machines ("The details", 6; P9)

// The Machines that the pool controls, counted by their health, on the page and in the panel a button that opens them
// on the page of the Machines, in the tree text; or why there are none; or that they were not read.
function MachinesValue({
  machines,
  name,
  door,
}: {
  machines: MachinePoolMachines;
  name: string;
  door: Door | undefined;
}) {
  return (
    <MachineCountsView
      machines={machines}
      kind="MachinePool"
      name={name}
      door={door}
      tooltip={machines.state === "counted" ? [machines.tooltip] : []}
      none={machines.state === "none" ? <NoMachines machines={machines} /> : null}
      of={OF_MACHINE_POOL}
    >
      {machines.state !== "counted" || machines.keptAs === undefined ? null : (
        <p className={styles.remark} data-testid={`${TEST_IDS}-machines-kept-as`}>
          {machines.keptAs}
        </p>
      )}
    </MachineCountsView>
  );
}

function NoMachines({ machines }: { machines: Extract<MachinePoolMachines, { state: "none" }> }) {
  return (
    <>
      <Words text={machines.sentence} lines={machines.tooltip} testId={`${TEST_IDS}-no-machines`} />
      {machines.why === undefined ? null : (
        <p className={styles.remark} data-testid={`${TEST_IDS}-machines-why`}>
          {machines.why}
        </p>
      )}
    </>
  );
}

function MachinesView(props: { machines: MachinePoolMachines; name: string; door: Door | undefined }) {
  return (
    <div data-testid={`${TEST_IDS}-section-machines`}>
      <DrawerTitle>Machines</DrawerTitle>
      <DrawerItem name="Count" data-testid={`${TEST_IDS}-machine-count`}>
        <MachinesValue {...props} />
      </DrawerItem>
    </div>
  );
}

// Bootstrap and Infrastructure ("The details", 8 and 9; P11, P15)

type ReferenceId = "bootstrap" | "infrastructure";

// The mark of the object that the pool names, and after it its issues, each with its message nested, as the details of
// its node in the tree show them (P15): the evidence of why fewer replicas are there than asked, from which the view
// derives no health of the pool. The rules of an object of a provider and of a KubeadmConfig find their issues among
// the conditions of the object alone (SPEC-0003, P15).
function ResultRows({ id, result, links }: { id: ReferenceId; result: ReferenceResult; links: MachinePoolLinks }) {
  const { status, pending } = result;
  const { health } = status;
  const cell = healthCell(status);
  const issues = (health.health === "none" ? [] : health.issues).flatMap((issue) =>
    issue.form === "condition" ? [issue] : [],
  );

  return (
    <>
      <DrawerItem name="Health" data-testid={`${TEST_IDS}-${id}-health`}>
        {pending ? (
          <Pending />
        ) : (
          <Marks>
            <HealthMark cell={cell} testId={`${TEST_IDS}-${id}-mark`} />
            {cell.stale.length === 0 ? null : (
              <Words
                text={<MarkView mark={{ word: "stale", tone: "vague" }} data-testid={`${TEST_IDS}-${id}-stale`} />}
                lines={cell.stale.map(({ cause, detail }) => (detail === undefined ? cause : `${cause}, ${detail}`))}
              />
            )}
          </Marks>
        )}
      </DrawerItem>
      {pending || issues.length === 0 ? null : (
        <DrawerItem name="Issues" data-testid={`${TEST_IDS}-${id}-issues`}>
          {issues.map(({ type, condition }) => (
            <div key={type} data-testid={`${TEST_IDS}-${id}-issue`}>
              {`${type}: ${condition?.status ?? "not written"}`}
              {condition?.reason === undefined ? "" : `, ${condition.reason}`}
              {condition === undefined ? null : (
                <Lines lines={messageLines(condition.parsedMessage)} links={links.messages} />
              )}
            </div>
          ))}
        </DrawerItem>
      )}
    </>
  );
}

function ReferenceView({
  title,
  id,
  section,
  links,
}: {
  title: string;
  id: ReferenceId;
  section: ReferenceSection;
  links: MachinePoolLinks;
}) {
  const result = section.reference?.result;

  return (
    <ReferenceSectionView
      title={title}
      id={id}
      section={section}
      node={links.nodes?.[id]}
      links={links}
      of={OF_MACHINE_POOL}
      after={result === undefined ? null : <ResultRows id={id} result={result} links={links} />}
    />
  );
}

// The shared sections (P1)

export interface MachinePoolSectionsProps {
  readonly details: MachinePoolDetails;
  // The row of the MachinePool, with what the status model computed for it.
  readonly row: MachinePoolRow;
  readonly links: MachinePoolLinks;
  // What the counters of the pool count, by what its infrastructure pool says of its Machines (SPEC-0010, P4).
  readonly unit: CountedUnit;
  // The section Place of the pool, which the tree leaves to the place of its node (SPEC-0005, P17).
  readonly place: boolean;
  // The lines of the read of the providers, after the notes, and the time of a read of it that is not followed
  // (SPEC-0006, P20).
  readonly providers: ProvidersOfNode;
  // The refresh of the MachinePools that failed and left this one as it was last read, which the Status says
  // (SPEC-0004, P25, P26): none in the tree, which says it in its notices.
  readonly reads?: readonly ReadFailureView[];
  // What the model computed for its Cluster, which can hold back a number that its topology gives (SPEC-0018, P7).
  readonly clusterStatus?: ObjectStatus;
  // The namespace no longer holds the pool, and the view keeps what it showed: its button Scale is off (SPEC-0018, P4).
  readonly gone?: boolean;
}

// The sections of the details of a MachinePool that are the pool's, one content wherever its details open (P1), each
// left out when it has nothing to show and inside an error boundary of its own, keyed by the version of the pool, which
// a watch changes with it.
export function MachinePoolSections({
  details,
  row,
  links,
  unit,
  place,
  providers,
  reads,
  clusterStatus,
  gone = false,
}: MachinePoolSectionsProps) {
  const { pool, replicas, template } = details;
  const { cluster } = details.place;
  const name = pool.metadata?.name ?? "";
  const resetKey = versionOf(pool);
  const scale = scalingOf(
    pool,
    {
      kind: "MachinePool",
      status: row.status,
      setBy: replicas.setBy,
      unit,
      // It holds back no Machine of a pool, which its provider adds.
      controlPlane: undefined,
      clusterStatus,
      gone,
    },
    row.cluster,
  );
  const section = (children: ReactElement) => <Section resetKey={resetKey}>{children}</Section>;
  // A Machine among the issues of the health, a button that opens it (P9).
  const machineName = (machine: string) => {
    const door = links.machine(machine);

    return door === undefined ? machine : <DoorButton door={door}>{machine}</DoorButton>;
  };

  return (
    <>
      {section(
        <NodeStatusView
          status={details.status}
          links={links.messages}
          providers={providers}
          reads={reads}
          testId="capi-details-section-status"
          renderMachine={machineName}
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
        >
          {replicas.readyNodes === undefined ? null : <ReadyNodesItem readyNodes={replicas.readyNodes} />}
          {replicas.asItWas === undefined ? null : (
            <p className={styles.remark} data-testid={`${TEST_IDS}-as-it-was`}>
              {replicas.asItWas}
            </p>
          )}
        </ReplicasSectionView>,
      )}
      {section(<NodesView nodes={details.nodes} row={row} links={links} />)}
      {section(<MachinesView machines={details.machines} name={name} door={links.machines} />)}
      {section(<VersionsSectionView versions={details.versions} testIds={TEST_IDS} />)}
      {details.bootstrap === undefined
        ? null
        : section(<ReferenceView title="Bootstrap" id="bootstrap" section={details.bootstrap} links={links} />)}
      {details.infrastructure === undefined
        ? null
        : section(
            <ReferenceView title="Infrastructure" id="infrastructure" section={details.infrastructure} links={links} />,
          )}
      {section(
        // Never empty: the limit of the Node deletion shows also when the template leaves it unset (P2).
        <TemplateSectionView rows={templateRows("MachinePool", template.fields, duration)} testIds={TEST_IDS}>
          {template.failureDomains.length === 0 ? null : (
            <DrawerItem name={MACHINE_POOL_DETAIL_WORDS.failureDomains} data-testid={`${TEST_IDS}-failure-domains`}>
              {template.failureDomains.join(", ")}
            </DrawerItem>
          )}
        </TemplateSectionView>,
      )}
      {details.providerIds === undefined ? null : section(<ProviderIdsView providerIds={details.providerIds} />)}
      {details.conditions === undefined || details.conditions.length === 0
        ? null
        : section(<ConditionsView conditions={details.conditions} links={links.messages} />)}
    </>
  );
}

// What a scaling of the pool counts, in the word of its counters: replicas while its infrastructure pool still loads.
function unitOf(infrastructure: InfrastructurePoolRead): CountedUnit {
  const word = countersWordOf(machineKindOf(infrastructure));

  return word === "pending" ? "replicas" : word;
}

// The results of the model that the view shows: that of the pool, and those of the two objects that it names.
function resultsOf({ row, details }: Pick<Shown, "row" | "details">) {
  return [row.status, ...[details.bootstrap, details.infrastructure].map((each) => each?.reference?.result?.status)];
}

// The details of a MachinePool in the tree

export interface NodeMachinePoolSectionsProps {
  readonly machinePool: MachinePoolOfNode;
  // What the sections take of the read of the tree, as those of a Machine: the index of its context, and the kinds of
  // a provider that the tree read, by `group/kind` (SPEC-0005, P6).
  readonly context: TreeMachineContext;
  // What the names in a message open, in the tree.
  readonly links: MessageLinks;
  // Selects a node of the tree and opens its details, in the same page (SPEC-0005, P5).
  readonly openNode: (node: string) => void;
  readonly providers: ProvidersOfNode;
}

// The shared sections for the node of a MachinePool in the tree of its Cluster (P1; SPEC-0005, P17), after its metadata
// and the rows of its place, which are those of the node: the row Topology, which follows them, and the sections, with
// what the tree computed for its nodes and with its links: the Cluster is its root, and each Machine, the bootstrap
// config and the infrastructure pool their nodes, where the tree holds them (SPEC-0005, P5). An observer: the sections
// read the items of the stores of the tree as they render.
export const NodeMachinePoolSections = observer(
  ({ machinePool, context, links, openNode, providers }: NodeMachinePoolSectionsProps) => {
    const [memo] = useState(() => new StatusMemo());
    const { row, infrastructure, references, statusOf } = machinePool;

    memo.sweep();

    const input = {
      index: context.index,
      row,
      now: Date.now(),
      memo,
      kinds: context.objects,
      infrastructure,
      statusOf,
    };
    const details = machinePoolDetailsOf(input);
    const doorOf = (node: string): Door => ({ open: () => openNode(node), opens: `node:${node}` });
    const poolLinks: MachinePoolLinks = {
      cluster: (_namespace, name) => doorOf(addressOf(CORE, "Cluster", name)),
      machine: (name) => {
        const node = addressOf(CORE, "Machine", name);

        return statusOf(node) === undefined ? undefined : doorOf(node);
      },
      machines: undefined,
      openNode,
      messages: links,
      nodes: { ...references, open: openNode },
    };

    return (
      <>
        <Section resetKey={versionOf(row.pool)}>
          <TopologyItem topology={details.place.topology} testIds={TEST_IDS} />
        </Section>
        <MachinePoolSections
          details={details}
          row={row}
          links={poolLinks}
          unit={unitOf(infrastructure)}
          place={false}
          providers={providers}
          clusterStatus={clusterStatusesOf(input, row.cluster).cluster}
        />
      </>
    );
  },
);

// The view of one MachinePool, on the page of the MachinePools and in the panel

// The reads that a view of one MachinePool takes: those of every source, with the MachinePools and the objects of the
// kinds of a provider that they name, by `group/kind` (SPEC-0010, "The reads"). The page of the MachinePools gives its
// own, and the read of one pool outside the namespaces of the filter the stores that it built.
export interface MachinePoolSource extends ClusterSource {
  machinePools(): KindObjects<MachinePoolObject>;
  providerObjects(): ReadonlyMap<string, ProviderKindObjects>;
}

export interface MachinePoolViewProps {
  readonly source: MachinePoolSource;
  readonly namespace: string;
  readonly name: string;
  readonly host: ViewHost;
  // The metadata of the host, which the details of the extension show and the panel leaves to the host (SPEC-0004,
  // P16, P32); and with them the events of the MachinePool, for the same reason (SPEC-0017, P7).
  readonly metadata: boolean;
}

// What a view showed of its MachinePool, kept for one that is not there any more.
interface Shown {
  readonly key: string;
  readonly row: MachinePoolRow;
  readonly details: MachinePoolDetails;
  readonly unit: CountedUnit;
  readonly clusterStatus: ObjectStatus | undefined;
}

// The view of one MachinePool: its state, or its sections, from the reads of a source. Its states are those of a view
// of one Cluster, by the same rule and in the same words (`clusterViewOf`; SPEC-0004, P25; DESIGN.md, "Words"). A pool
// that its store still holds after a refresh that failed is shown as it was last read, and its Status says the refresh,
// as the one of a Cluster does. A pool that was shown and that its namespace, which was read, no longer holds keeps what
// it showed, with a line that says that it is not there any more ("The states that are not the happy one").
export const MachinePoolView = observer(({ source, namespace, name, host, metadata }: MachinePoolViewProps) => {
  const [memo] = useState(() => new StatusMemo());
  const kept = useRef<Shown | undefined>(undefined);
  const key = detailsAddressOf(namespace, name);
  const view = clusterViewOf(source.reads, source.machinePools(), namespace, name);
  const pool = view.state === "found" ? view.cluster : undefined;
  const now = Date.now();
  // The read of the providers of the frame, which the Status says after its notes (SPEC-0006, P20).
  const providers = providersObjects();

  memo.sweep();

  if (pool !== undefined) {
    // The indexes of the source, built again only when what they read changes, and the kinds that the pool names read
    // as the view renders, never behind a memo: no index holds them.
    const index = source.index();
    const row = machinePoolRowOf(index, pool, now, memo);
    const kinds = source.providerObjects();
    const infrastructure = infrastructurePoolReads(source.reads, kinds)(pool);

    kept.current = {
      key,
      row,
      details: machinePoolDetailsOf({ index, row, now, memo, kinds, infrastructure }),
      unit: unitOf(infrastructure),
      clusterStatus: clusterStatusesOf({ index, now, memo }, row.cluster).cluster,
    };
  } else if (kept.current?.key !== key) {
    kept.current = undefined;
  }

  // Only a namespace that was read tells that its MachinePool is gone: one that could not be read says so instead.
  const shown = pool !== undefined || view.state === "not-found" ? kept.current : undefined;

  // A MachinePool that is not there any more changes no more: what it showed is kept as it was, with no clock.
  useClock(
    pool === undefined || shown === undefined ? undefined : nextChangeOf(resultsOf(shown), now),
    pool !== undefined,
  );

  if (shown === undefined) {
    // No MachinePool to show: the state of the view, in the words of a view of one Cluster.
    return view.state === "found" ? null : (
      <ViewState namespace={namespace} name={name} view={view} of={MACHINE_POOL_VIEW} />
    );
  }

  const { row, details, unit, clusterStatus } = shown;
  const { cluster } = details.place;
  const resetKey = versionOf(row.pool);
  // The MachinePools alone: the kinds of the context of this one are said in the sections that need them.
  const poolsKey = source.machinePools().key;
  const pools = source.kinds().filter((kind) => kind.key === poolsKey);
  const reads = readFailuresOf(source.reads, pools, namespace);
  // A KubeadmConfig opens the tree of the Cluster of the pool at its node (P11).
  const openNode = (node: string) => host.openTree(cluster.namespace, cluster.name, node);
  const owner = { group: CORE, kind: "MachinePool", namespace, name };
  const links: MachinePoolLinks = {
    cluster: (clusterNamespace, clusterName) => ({
      open: () => host.openCluster(clusterNamespace, clusterName),
      opens: `cluster:${detailsAddressOf(clusterNamespace, clusterName)}`,
    }),
    // The Machines of a pool are in its namespace.
    machine: (machine) => ({
      open: () => host.openMachine(namespace, machine),
      opens: `machine:${detailsAddressOf(namespace, machine)}`,
    }),
    machines: ownedMachinesDoorOf(host.openOwnedMachines, owner),
    openNode,
    // A MachinePool that a message names, and that the view read, opens its details on the page of its kind (P14).
    messages: {
      target: (kind, subject) => poolSubjectTarget(source.machinePools().items, namespace, kind, subject),
      openCluster: host.openCluster,
      openNode,
      openMachinePool: host.openMachinePool,
      openProvider: host.openProvider,
    },
  };

  const sections = (
    <>
      {pool === undefined ? (
        <div className={styles.state} role="status" data-testid="capi-details-gone">
          This MachinePool is not there any more: what it showed is kept until the details close.
        </div>
      ) : null}
      {metadata ? (
        <Section resetKey={resetKey}>
          <MetadataView
            object={row.pool as unknown as MachinePool}
            ownerName={clusterOwnerNameOf(cluster, links.cluster(cluster.namespace, cluster.name))}
          />
        </Section>
      ) : null}
      <MachinePoolSections
        details={details}
        row={row}
        links={links}
        unit={unit}
        place={true}
        providers={{ lines: providersLines(providers), readOnce: readOnceAt(providers) }}
        reads={reads}
        clusterStatus={clusterStatus}
        gone={pool === undefined}
      />
    </>
  );

  return (
    <div className={styles.details} data-testid={`${TEST_IDS}-details-view`}>
      <ErrorBoundary resetKey={resetKey}>
        {metadata ? <ObjectEvents object={row.pool}>{sections}</ObjectEvents> : sections}
      </ErrorBoundary>
    </div>
  );
});

// A view of one MachinePool that reads its namespace through stores of its own (SPEC-0010, "The reads"; SPEC-0004,
// P31): the pools, their Clusters, their Machines, the health checks of the namespace and the objects of a provider
// that the pool names, and nothing else. The reads are made once for the view, and run while it is mounted, from the
// effect that it opens.
const OwnMachinePoolView = observer((props: Omit<MachinePoolViewProps, "source">) => {
  const [read] = useState(() => new ClusterNamespaceRead(props.namespace, props.name, MACHINE_POOL_VIEW_KINDS));

  useEffect(() => read.start(), [read]);

  return <MachinePoolView {...props} source={read} />;
});

// Whether the reads that a page published are those of a list of MachinePools: the pages of the Clusters and of the
// Machines publish their own too, which hold no pool of a list.
function isSourceOfMachinePools(source: ClusterSource): source is MachinePoolSource {
  return "machinePools" in source && "providerObjects" in source;
}

// The view of one MachinePool from the reads of the page of the MachinePools when that page reads the namespace of the
// pool and follows every kind that it reads (SPEC-0004, P19, P34), and otherwise from stores of its own: the details of
// the extension take the reads of their page, and the panel in the details of the host those of the page that is
// mounted, when one is and its rows are MachinePools.
export const SourcedMachinePoolView = observer(
  (props: Omit<MachinePoolViewProps, "source"> & { page?: MachinePoolSource }) => {
    const { page, ...view } = props;
    const mounted = mountedPageSource();
    const source = page ?? (mounted !== undefined && isSourceOfMachinePools(mounted) ? mounted : undefined);

    // Each keyed by the address: what a view holds of one pool, the names that it shows and the state of its
    // disclosures among it, never passes to the pool that the same drawer or the same panel shows next.
    const key = detailsAddressOf(view.namespace, view.name);

    if (source !== undefined && readsNamespace(source, view.namespace)) {
      return <MachinePoolView key={key} {...view} source={source} />;
    }
    return <OwnMachinePoolView key={key} {...view} />;
  },
);

export interface MachinePoolPanelProps extends Renderer.Component.KubeObjectDetailsProps<MachinePool>, ViewHost {}

// The panel in the details of the host (SPEC-0004, P16, S5): the same content, after the metadata of the host, without
// them and without the events (SPEC-0017, P7). It reads the namespace and the name of the object that the host hands
// it, and shows the pool from its reads, never that object, since it also reads the Cluster, the Machines and the
// objects of a provider of the pool. Its references to the views of the extension open them with the navigation of the
// extension, so the details of the host close as they open.
export const MachinePoolPanel = observer(({ object, ...props }: MachinePoolPanelProps) => (
  <SourcedMachinePoolView
    namespace={object.getNs() ?? ""}
    name={object.getName()}
    host={viewHostOf(props)}
    metadata={false}
  />
));

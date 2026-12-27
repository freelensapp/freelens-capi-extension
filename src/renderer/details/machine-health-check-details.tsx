/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a MachineHealthCheck (SPEC-0013, "The details of a health check", P4, P6, P7), in three places, as those
// of a MachineSet (`machine-set-details.tsx`): over the list of its page, with the metadata of the host first and its
// events last (SPEC-0017, P1, P4); in the panel in the details of the host, without the two; and in the tree of its
// Cluster, where the metadata and the first rows of Place are those of the node, and the rows Topology and Set by follow
// them.
//
// The sections are one content in the three, from the pure functions of `src/common/views/health-check-details.ts`, each
// inside an error boundary of its own, keyed by the version of the check and by what the section says, since that changes
// with its Machines, with its Cluster and with the time while the check does not. No mark of state is derived here
// (SPEC-0003, "How a view uses it"). The template and the request of an external remediation are text: the extension
// reads neither (P7).

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { Fragment } from "react";
import { healthCheckRowOf } from "../../common/views/context";
import { detailsAddressOf } from "../../common/views/details-address";
import {
  healthCheckRowOfNode,
  healthCheckSubjectTarget,
  machineHealthCheckDetailsOf,
} from "../../common/views/health-check-details";
import { nextChangeOf } from "../../common/views/next-change";
import { versionOf } from "../../common/views/objects";
import { clusterCell } from "../../common/views/replica-cells";
import { addressOf } from "../../common/views/tree-address";
import { HEALTH_CHECK_DETAIL_WORDS, HEALTH_CHECK_WORDS, REPLICA_WORDS } from "../../common/views/words";
import { Breakable } from "../components/breakable";
import { MarkView } from "../components/marks";
import { MessageLines } from "../pages/kind-list";
import { MACHINE_HEALTH_CHECK_VIEW_KINDS } from "../reads/cluster-namespace-read";
import styles from "./cluster-details.module.scss";
import { ConditionsView, Pending, Section, Since, TextButton, viewHostOf } from "./cluster-details-v1beta2";
import { NodeStatusView } from "./node-status";
import {
  ClusterValue,
  clusterOwnerNameOf,
  DoorButton,
  duration,
  permissionSentence,
  Refusal,
  useClock,
} from "./reference-sections";
import { replicaViewsOf } from "./replica-details";
import { TopologyItem, Words } from "./replica-sections";

import type { ReactElement, ReactNode } from "react";

import type { MachineHealthCheckObject } from "../../common/status/index";
import type { ReadFailureView } from "../../common/views/cluster-details";
import type { HealthCheckRow, KindObjects } from "../../common/views/context";
import type {
  HealthCheckLooksFor,
  HealthCheckPlace,
  HealthCheckRemediation,
  HealthCheckTargets,
  MachineHealthCheckDetails,
  MachinesUnread,
  RemediationOfTarget,
  TargetMachines,
  UnhealthyLine,
  UnhealthyTargets,
} from "../../common/views/health-check-details";
import type { MachineHealthCheckOfNode } from "../../common/views/node-details";
import type { MachineHealthCheck } from "../api/machine-health-check/machine-health-check-v1beta2";
import type { MessageLinks, ViewHost } from "./cluster-details-v1beta2";
import type { TreeMachineContext } from "./machine-details";
import type { ProvidersOfNode } from "./node-status";
import type { DetailsKind } from "./reference-sections";
import type { ReplicaLinks, ReplicaSource } from "./replica-details";
import type { ReplicasTarget } from "./replica-sections";

const {
  Component: { DrawerItem, DrawerTitle },
} = Renderer;

const CORE = "cluster.x-k8s.io";

// What the states of a view of one MachineHealthCheck say of its kind (SPEC-0004, P25; DESIGN.md, "Words"), with the
// permission that a read of its kind in a namespace takes.
const MACHINE_HEALTH_CHECK_VIEW = {
  kind: "MachineHealthCheck",
  plural: "MachineHealthChecks",
  permission: "get, list and watch on machinehealthchecks of cluster.x-k8s.io",
};

// What begins the test ids of the details of a MachineHealthCheck.
const TEST_IDS = "capi-machine-health-check";

const WORDS = HEALTH_CHECK_DETAIL_WORDS;

// What the parts that the details of other kinds draw too say of a MachineHealthCheck (`reference-sections.tsx`).
const OF_HEALTH_CHECK: DetailsKind = { testIds: TEST_IDS, noStatus: REPLICA_WORDS.notWritten };

// The targets of the links of the sections, which the caller gives (P6, P12).
export interface MachineHealthCheckLinks extends Pick<ReplicaLinks, "cluster" | "messages"> {
  // A Machine: its details on the page of the Machines, or its node in the tree, undefined for one that it does not hold.
  readonly machine: (name: string) => ReplicasTarget | undefined;
  // Another check that watches a target: its details on its page, or its node in the tree.
  readonly check: (name: string) => ReplicasTarget | undefined;
  // The page of the Machines with the filter by the check of a name (P8); undefined in the tree, where Watched holds the
  // links to the nodes of the targets.
  readonly watched?: (check: string) => ReplicasTarget;
}

// The reads that a view of one MachineHealthCheck takes: the checks beside those of every source.
export interface MachineHealthCheckSource extends ReplicaSource {
  healthChecks(): KindObjects<MachineHealthCheckObject>;
}

// An object by its name, a button where the caller opens it, else text, as in the tree for one that it does not hold.
function NameValue({ name, door }: { name: string; door: ReplicasTarget | undefined }) {
  return door === undefined ? (
    <Breakable text={name} />
  ) : (
    <DoorButton door={door}>
      <Breakable text={name} />
    </DoorButton>
  );
}

// Place (P6, 3)

// The rows of Place that are the check's own, which the tree draws alone, after those of the node.
function OwnPlaceRows({ place: { topology, setBy } }: { place: HealthCheckPlace }) {
  return (
    <>
      <TopologyItem topology={topology} testIds={TEST_IDS} />
      {setBy === undefined ? null : (
        <DrawerItem name={WORDS.setBy} data-testid={`${TEST_IDS}-place-set-by`}>
          {setBy === "pending" ? (
            <Pending />
          ) : (
            <Words text={setBy.text} lines={setBy.tooltip} testId={`${TEST_IDS}-set-by`} />
          )}
        </DrawerItem>
      )}
    </>
  );
}

function PlaceView({
  place,
  row,
  links,
}: {
  place: HealthCheckPlace;
  row: HealthCheckRow;
  links: MachineHealthCheckLinks;
}) {
  const { cluster } = place;

  return (
    <div data-testid={`${TEST_IDS}-section-place`}>
      <DrawerTitle>Place</DrawerTitle>
      <DrawerItem name="Cluster" data-testid={`${TEST_IDS}-place-cluster`}>
        <ClusterValue
          cluster={cluster}
          cell={clusterCell(row.check, row.cluster)}
          door={links.cluster(cluster.namespace, cluster.name)}
          of={OF_HEALTH_CHECK}
        />
      </DrawerItem>
      <OwnPlaceRows place={place} />
    </div>
  );
}

// What the Machines that were not read leave out of a row ("The states that are not the happy one"): the spinner while
// they load, else "Not read." with why, the answers of the cluster and the permission.
function UnreadMachines({ machines }: { machines: MachinesUnread }) {
  if (machines.state === "pending") return <Pending />;
  return (
    <>
      <span data-testid={`${TEST_IDS}-machines-unread`}>{machines.why}</span>
      <Refusal messages={machines.messages} permission={machines.permission} of={OF_HEALTH_CHECK} />
    </>
  );
}

// The same in the rows after the first that says it: "Not read." with why and the permission in the tooltip.
function UnreadRow({ machines }: { machines: MachinesUnread }) {
  if (machines.state === "pending") return <Pending />;
  return (
    <Words
      text={WORDS.notRead}
      lines={[machines.why, ...(machines.permission === undefined ? [] : [permissionSentence(machines.permission)])]}
    />
  );
}

// Targets (P6, 4)

// Why a target whose Machine was read has no node in the tree: it has not the label of the Cluster any more.
const NOT_IN_TREE = "No such object is in the tree of the Cluster.";

// The names under the count of the row Watched. On the page and in the panel the count opens the targets, and the names
// are those with no Machine, once the Machines were read; in the tree, which opens no page, every target is there, a link
// to its node, or text with why for one that the tree does not hold (SPEC-0009, P7, P10; SPEC-0005, P17).
function WatchedNames({ targets, links }: { targets: HealthCheckTargets; links: MachineHealthCheckLinks }) {
  const { names, missing, machines } = targets;
  const whys = new Map(missing.map(({ name, why }) => [name, why]));

  if (links.watched !== undefined) {
    if (machines.state !== "read") return null;
    return (
      <>
        {missing.map(({ name, why }) => (
          <div key={name} data-testid={`${TEST_IDS}-target-missing`}>
            {`${name}: ${why}`}
          </div>
        ))}
      </>
    );
  }
  return (
    <>
      {names.map((name) => {
        const door = links.machine(name);

        if (door !== undefined) {
          return (
            <div key={name} data-testid={`${TEST_IDS}-target`}>
              <NameValue name={name} door={door} />
            </div>
          );
        }
        return (
          <div key={name} data-testid={`${TEST_IDS}-target-missing`}>
            {machines.state === "pending" ? (
              <>
                {`${name} `}
                <Pending />
              </>
            ) : (
              `${name}: ${whys.get(name) ?? NOT_IN_TREE}`
            )}
          </div>
        );
      })}
    </>
  );
}

function WatchedItem({
  targets,
  name,
  links,
}: {
  targets: HealthCheckTargets;
  name: string;
  links: MachineHealthCheckLinks;
}) {
  const { text, tooltip, opens } = targets.watched;
  const door = opens ? links.watched?.(name) : undefined;

  return (
    <DrawerItem name={WORDS.watched} data-testid={`${TEST_IDS}-watched`}>
      <Words
        text={
          door === undefined ? (
            text
          ) : (
            <TextButton
              onOpen={door.open}
              opens={door.opens}
              testId={`${TEST_IDS}-open-machines`}
              label={`Open the ${text} of MachineHealthCheck ${name}`}
            >
              {text}
            </TextButton>
          )
        }
        lines={tooltip}
        testId={`${TEST_IDS}-watched-count`}
      />
      <WatchedNames targets={targets} links={links} />
    </DrawerItem>
  );
}

// A line of a row that names Machines: its name, and what follows it.
function MachineLine({
  name,
  links,
  testId,
  children,
}: {
  name: string;
  links: MachineHealthCheckLinks;
  testId: string;
  children: ReactNode;
}) {
  return (
    <div data-testid={testId}>
      <NameValue name={name} door={links.machine(name)} />
      {", "}
      {children}
    </div>
  );
}

// The rows of Targets that rest on the Machines: Waiting, Next, Skipped and Not yet in.
function MachineRows({
  machines: { waiting, next, nextUnread, skipped, notYetIn },
  notes,
  links,
}: {
  machines: TargetMachines;
  notes: readonly string[];
  links: MachineHealthCheckLinks;
}) {
  return (
    <>
      <DrawerItem name={WORDS.waiting} data-testid={`${TEST_IDS}-waiting`}>
        <Words text={waiting.text} lines={waiting.tooltip} />
      </DrawerItem>
      {next === undefined && nextUnread === undefined && notes.length === 0 ? null : (
        <DrawerItem name={WORDS.next} data-testid={`${TEST_IDS}-next`}>
          {next?.map(({ machine, text }, index) => (
            <MachineLine key={`${index}-${machine}`} name={machine} links={links} testId={`${TEST_IDS}-next-target`}>
              {text}
            </MachineLine>
          ))}
          {nextUnread === undefined ? null : nextUnread === "pending" ? (
            <Pending />
          ) : (
            <Words text={nextUnread.text} lines={nextUnread.tooltip} testId={`${TEST_IDS}-next-unread`} />
          )}
          {notes.map((note) => (
            <p key={note} className={styles.remark} data-testid={`${TEST_IDS}-next-note`}>
              {note}
            </p>
          ))}
        </DrawerItem>
      )}
      {skipped.length === 0 ? null : (
        <DrawerItem name={WORDS.skipped} data-testid={`${TEST_IDS}-skipped`}>
          {skipped.map(({ name, annotations }) => (
            <MachineLine key={name} name={name} links={links} testId={`${TEST_IDS}-skipped-machine`}>
              <span className={styles.annotation}>{annotations.join(", ")}</span>
            </MachineLine>
          ))}
        </DrawerItem>
      )}
      {notYetIn.length === 0 ? null : (
        <DrawerItem name={WORDS.notYetIn} data-testid={`${TEST_IDS}-not-yet-in`}>
          {notYetIn.map((name) => (
            <MachineLine key={name} name={name} links={links} testId={`${TEST_IDS}-not-yet-in-machine`}>
              {WORDS.notYetInNote}
            </MachineLine>
          ))}
        </DrawerItem>
      )}
    </>
  );
}

function TargetsView({
  targets,
  name,
  links,
}: {
  targets: HealthCheckTargets;
  name: string;
  links: MachineHealthCheckLinks;
}) {
  const { healthy, machines, nextNotes, selector } = targets;

  return (
    <div data-testid={`${TEST_IDS}-section-targets`}>
      <DrawerTitle>Targets</DrawerTitle>
      <WatchedItem targets={targets} name={name} links={links} />
      <DrawerItem name={WORDS.healthy} data-testid={`${TEST_IDS}-healthy`}>
        <Words text={healthy.text} lines={healthy.tooltip} />
      </DrawerItem>
      <DrawerItem name={WORDS.unhealthy} data-testid={`${TEST_IDS}-unhealthy`}>
        {machines.state !== "read" ? (
          <UnreadMachines machines={machines} />
        ) : (
          <Words text={machines.unhealthy.text} lines={machines.unhealthy.tooltip} />
        )}
      </DrawerItem>
      {machines.state === "read" ? (
        <MachineRows machines={machines} notes={nextNotes} links={links} />
      ) : (
        [WORDS.waiting, WORDS.next, WORDS.skipped, WORDS.notYetIn].map((name) => (
          <DrawerItem key={name} name={name}>
            <UnreadRow machines={machines} />
          </DrawerItem>
        ))
      )}
      <DrawerItem name={WORDS.selector} data-testid={`${TEST_IDS}-selector`}>
        <span className={styles.annotation}>{selector}</span>
      </DrawerItem>
    </div>
  );
}

// Unhealthy targets (P6, 5)

// The remediation of an unhealthy target, in the words of P5: for one that is marked, its mark with its start, its reason
// and its message; and the request that the check made, text, with its group in the tooltip (P7).
function RemediationOfTargetView({
  remediation: { text, mark, since, reason, lines, request },
}: {
  remediation: RemediationOfTarget;
}) {
  return (
    <>
      <div data-testid={`${TEST_IDS}-target-remediation`}>
        {text}
        {mark === undefined ? null : (
          <>
            {" "}
            <MarkView mark={mark} data-testid={`${TEST_IDS}-target-activity`} />
          </>
        )}
        <Since since={since} />
        {reason === undefined ? null : `, ${reason}`}
      </div>
      <MessageLines lines={lines} />
      {request === undefined ? null : (
        <div data-testid={`${TEST_IDS}-target-request`}>
          {`${WORDS.request}: `}
          <span className={styles.whole}>
            <Words text={request.text} lines={request.tooltip} testId={`${TEST_IDS}-target-request-words`} />
          </span>
        </div>
      )}
    </>
  );
}

function UnhealthyTargetItem({ line, links }: { line: UnhealthyLine; links: MachineHealthCheckLinks }) {
  const { machine, reason, lines, remediation, alsoWatchedBy } = line;

  return (
    <DrawerItem
      name={<NameValue name={machine} door={links.machine(machine)} />}
      className={styles.condition}
      data-testid={`${TEST_IDS}-unhealthy-target`}
    >
      <div data-testid={`${TEST_IDS}-target-reason`}>{reason}</div>
      <MessageLines lines={lines} />
      <RemediationOfTargetView remediation={remediation} />
      {alsoWatchedBy.length === 0 ? null : (
        <div data-testid={`${TEST_IDS}-also-watched-by`}>
          {`${WORDS.alsoWatchedBy} `}
          {alsoWatchedBy.map((check, index) => (
            <Fragment key={check}>
              {index === 0 ? null : ", "}
              <NameValue name={check} door={links.check(check)} />
            </Fragment>
          ))}
        </div>
      )}
    </DrawerItem>
  );
}

function UnhealthyView({
  unhealthy,
  name,
  links,
}: {
  unhealthy: UnhealthyTargets;
  name: string;
  links: MachineHealthCheckLinks;
}) {
  const watched = links.watched?.(name);
  let content: ReactNode;

  if (unhealthy.state !== "read") {
    content = <UnreadMachines machines={unhealthy} />;
  } else if (unhealthy.lines.length === 0) {
    content = <span data-testid={`${TEST_IDS}-none-unhealthy`}>{unhealthy.none}</span>;
  } else {
    const more = HEALTH_CHECK_WORDS.moreNames(unhealthy.more);

    content = (
      <>
        {unhealthy.lines.map((line) => (
          <UnhealthyTargetItem key={line.machine} line={line} links={links} />
        ))}
        {unhealthy.more === 0 ? null : (
          <div data-testid={`${TEST_IDS}-more-unhealthy`}>
            {watched === undefined ? more : <DoorButton door={watched}>{more}</DoorButton>}
          </div>
        )}
      </>
    );
  }

  return (
    <div data-testid={`${TEST_IDS}-section-unhealthy`}>
      <DrawerTitle>Unhealthy targets</DrawerTitle>
      {content}
    </div>
  );
}

// Remediation (P6, 6)

function RemediationView({ remediation }: { remediation: HealthCheckRemediation }) {
  const { mark, why, lines, trigger, now, allowedNow, by, held, alreadyMarked } = remediation;

  return (
    <div data-testid={`${TEST_IDS}-section-remediation`}>
      <DrawerTitle>Remediation</DrawerTitle>
      <DrawerItem name="Remediation" data-testid={`${TEST_IDS}-remediation`}>
        {mark === undefined ? (
          <Words text="N/A" lines={why} testId={`${TEST_IDS}-remediation-unknown`} />
        ) : (
          <MarkView mark={mark} data-testid={`${TEST_IDS}-remediation-mark`} />
        )}
        <MessageLines lines={lines} />
      </DrawerItem>
      <DrawerItem name={WORDS.trigger} data-testid={`${TEST_IDS}-trigger`}>
        {now === undefined ? trigger : `${trigger}, ${now}`}
      </DrawerItem>
      {allowedNow === undefined ? null : (
        <DrawerItem name={WORDS.allowedNow} data-testid={`${TEST_IDS}-allowed-now`}>
          {allowedNow}
        </DrawerItem>
      )}
      <DrawerItem name={WORDS.by} data-testid={`${TEST_IDS}-by`}>
        <div className={styles.whole}>
          <Words text={by.text} lines={by.tooltip} testId={`${TEST_IDS}-by-words`} />
        </div>
      </DrawerItem>
      {held.length === 0 ? null : (
        <DrawerItem name={WORDS.heldBack} data-testid={`${TEST_IDS}-held-back`}>
          {held.map((cause) => (
            <div key={cause} data-testid={`${TEST_IDS}-held-cause`}>
              {cause}
            </div>
          ))}
          {alreadyMarked === undefined ? null : (
            <p className={styles.remark} data-testid={`${TEST_IDS}-already-marked`}>
              {alreadyMarked}
            </p>
          )}
        </DrawerItem>
      )}
    </div>
  );
}

// Checks (P6, 7)

// The conditions of a check, a line each; no row for a check that names none.
function ChecksItem({ name, lines, testId }: { name: string; lines: readonly string[]; testId: string }) {
  if (lines.length === 0) return null;
  return (
    <DrawerItem name={name} data-testid={testId}>
      {/* Two conditions whose values are not shown read alike, so that a line has no key but its place. */}
      {lines.map((line, index) => (
        <div key={`${index}-${line}`}>{line}</div>
      ))}
    </DrawerItem>
  );
}

function ChecksView({
  checks: { startup, machineConditions, nodeConditions, expressions },
}: {
  checks: HealthCheckLooksFor;
}) {
  return (
    <div data-testid={`${TEST_IDS}-section-checks`}>
      <DrawerTitle>Checks</DrawerTitle>
      <DrawerItem name={WORDS.startupTimeout} data-testid={`${TEST_IDS}-startup-timeout`}>
        {startup}
      </DrawerItem>
      <ChecksItem name={WORDS.machineConditions} lines={machineConditions} testId={`${TEST_IDS}-machine-conditions`} />
      <ChecksItem name={WORDS.nodeConditions} lines={nodeConditions} testId={`${TEST_IDS}-node-conditions`} />
      {expressions === undefined ? null : (
        <DrawerItem name={WORDS.expressions} data-testid={`${TEST_IDS}-expressions`}>
          {expressions}
        </DrawerItem>
      )}
      <p className={styles.remark} data-testid={`${TEST_IDS}-always`}>
        {WORDS.always}
      </p>
    </div>
  );
}

// The shared sections (P6)

export interface MachineHealthCheckSectionsProps {
  readonly details: MachineHealthCheckDetails;
  // The row of the check, with what the status model computed for it.
  readonly row: HealthCheckRow;
  readonly links: MachineHealthCheckLinks;
  // The whole section Place, which the tree leaves to the place of its node.
  readonly place: boolean;
  readonly providers: ProvidersOfNode;
  // The refresh of the MachineHealthChecks that failed and left this one as it was last read (SPEC-0004, P25, P26).
  readonly reads?: readonly ReadFailureView[];
}

// The key of the boundary of a section: the version of the check, which a watch changes with it, and what the section
// says, which its Machines and its Cluster change while the check stays the same.
function resetKeyOf({ check }: HealthCheckRow, says: unknown): string {
  return `${versionOf(check)} ${JSON.stringify(says)}`;
}

// What the section Place says, with its Cluster by its version, or by how it is not given.
function placeSaid({ cluster: { read, ...cluster }, topology, setBy }: HealthCheckPlace): unknown {
  return [cluster, typeof read === "object" ? versionOf(read.object) : read, topology, setBy];
}

// The sections of the details that are the check's, one content wherever they open (P6), each inside an error boundary of
// its own.
export function MachineHealthCheckSections({
  details,
  row,
  links,
  place,
  providers,
  reads,
}: MachineHealthCheckSectionsProps): ReactElement {
  const { status, targets, unhealthy, remediation, checks, conditions } = details;
  const name = row.check.metadata.name ?? "";
  const section = (children: ReactElement, says: unknown) => (
    <Section resetKey={resetKeyOf(row, says)}>{children}</Section>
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
      {place ? section(<PlaceView place={details.place} row={row} links={links} />, placeSaid(details.place)) : null}
      {section(<TargetsView targets={targets} name={name} links={links} />, targets)}
      {unhealthy === undefined
        ? null
        : section(<UnhealthyView unhealthy={unhealthy} name={name} links={links} />, unhealthy)}
      {section(<RemediationView remediation={remediation} />, remediation)}
      {section(<ChecksView checks={checks} />, checks)}
      {conditions === undefined || conditions.length === 0
        ? null
        : section(<ConditionsView conditions={conditions} links={links.messages} />, conditions)}
    </>
  );
}

export interface NodeMachineHealthCheckSectionsProps {
  readonly healthCheck: MachineHealthCheckOfNode;
  // What the sections take of the read of the tree: the index of its context.
  readonly context: TreeMachineContext;
  readonly links: MessageLinks;
  // Selects a node of the tree and opens its details, in the same page (SPEC-0005, P5).
  readonly openNode: (node: string) => void;
  readonly providers: ProvidersOfNode;
}

// The shared sections for the node of a check in the tree of its Cluster, after its metadata and the rows of its place
// (SPEC-0005, P17). An observer with a clock of its own, since the tree does not wait for the times of the outputs of P5.
export const NodeMachineHealthCheckSections = observer(
  ({ healthCheck, context, links, openNode, providers }: NodeMachineHealthCheckSectionsProps): ReactElement => {
    const now = Date.now();
    const row = healthCheckRowOfNode(healthCheck, now);
    const details = machineHealthCheckDetailsOf({ index: context.index, row, now, duration });
    const doorOf = (node: string): ReplicasTarget => ({ open: () => openNode(node), opens: `node:${node}` });
    const nodeDoorOf = (node: string | undefined) => (node === undefined ? undefined : doorOf(node));
    const nodeLinks: MachineHealthCheckLinks = {
      cluster: (_namespace, name) => doorOf(addressOf(CORE, "Cluster", name)),
      machine: (name) => nodeDoorOf(healthCheck.machineNode(name)),
      check: (name) => nodeDoorOf(healthCheck.checkNode(name)),
      messages: links,
    };

    useClock(nextChangeOf([row.status, row.outputs], now));

    return (
      <>
        <Section resetKey={resetKeyOf(row, placeSaid(details.place))}>
          <OwnPlaceRows place={details.place} />
        </Section>
        <MachineHealthCheckSections details={details} row={row} links={nodeLinks} place={false} providers={providers} />
      </>
    );
  },
);

// The view of one check from the reads of its page or from stores of its own (P13).
export const { SourcedView: SourcedMachineHealthCheckView } = replicaViewsOf<
  MachineHealthCheckObject,
  MachineHealthCheckSource,
  HealthCheckRow,
  MachineHealthCheckDetails,
  MachineHealthCheckLinks
>({
  view: MACHINE_HEALTH_CHECK_VIEW,
  testIds: TEST_IDS,
  viewKinds: MACHINE_HEALTH_CHECK_VIEW_KINDS,
  sourceOf: (read) => read,
  isSource: (source): source is MachineHealthCheckSource => "healthChecks" in source && "providerObjects" in source,
  objectsOf: (source) => source.healthChecks(),
  shownOf: (check, { index, now, memo }) => {
    const row = healthCheckRowOf(index, check, now, memo);

    return { row, details: machineHealthCheckDetailsOf({ index, row, now, duration }) };
  },
  objectOf: ({ row }) => row.check,
  clusterOf: ({ details }) => details.place.cluster,
  resultsOf: (_index, { row }) => [row.status, row.outputs],
  linksOf: ({ cluster, openNode }, source, namespace, host) => ({
    cluster,
    machine: (name) => ({
      open: () => host.openMachine(namespace, name),
      opens: `machine:${detailsAddressOf(namespace, name)}`,
    }),
    check: (name) => ({
      open: () => host.openMachineHealthCheck(namespace, name),
      opens: `machine-health-check:${detailsAddressOf(namespace, name)}`,
    }),
    watched: (name) => ({
      open: () => host.openHealthCheckMachines(namespace, name),
      opens: `health-check:${detailsAddressOf(namespace, name)}`,
    }),
    // A Machine that a message names, and that the view read, opens its details on the page of its kind (SPEC-0004, P18).
    messages: {
      target: (kind, subject) => healthCheckSubjectTarget(source.index(), namespace, kind, subject),
      openCluster: host.openCluster,
      openNode,
      openMachine: host.openMachine,
      openProvider: host.openProvider,
    },
  }),
  // The names of the owners in the metadata (SPEC-0004, P32): the Cluster of the check, a link to its details when the
  // view read it, and any other as text.
  ownerName: ({ details: { place } }, links) =>
    clusterOwnerNameOf(place.cluster, links.cluster(place.cluster.namespace, place.cluster.name)),
  Sections: ({ shown: { row, details }, ...props }) => (
    <MachineHealthCheckSections {...props} details={details} row={row} place={true} />
  ),
});

export interface MachineHealthCheckPanelProps
  extends Renderer.Component.KubeObjectDetailsProps<MachineHealthCheck>,
    ViewHost {}

// The panel in the details of the host (SPEC-0004, P16, S5): the same content, after the metadata of the host, without
// them and without the events (SPEC-0017, P7).
export const MachineHealthCheckPanel = observer(
  ({ object, ...props }: MachineHealthCheckPanelProps): ReactElement => (
    <SourcedMachineHealthCheckView
      namespace={object.getNs() ?? ""}
      name={object.getName()}
      host={viewHostOf(props)}
      metadata={false}
    />
  ),
);

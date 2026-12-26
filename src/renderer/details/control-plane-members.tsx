/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The section Members of the details of a KubeadmControlPlane (SPEC-0011, P10), over the data of
// `src/common/views/control-plane-members.ts`: the rows etcd, Components and Machines, and the nested table of the host
// with a row for each Machine. What differs between the places of P5 is what the caller gives, `MembersLinks`.
//
// The table follows the width of its box: `src/common/views/member-columns.ts` says which steps are taken at a width and
// how wide each column is, the box says the steps in an attribute, and the stylesheet hides what gave way. Under the
// floor the box scrolls sideways, alone, and only then Tab stops at it.

import { Renderer } from "@freelensapp/extensions";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { weightTone } from "../../common/views/cluster-details";
import { noHealthWords } from "../../common/views/machine-cells";
import { memberLayoutOf, namePartsOf } from "../../common/views/member-columns";
import { CONTROL_PLANE_DETAIL_WORDS, CONTROL_PLANE_MEMBER_WORDS, REPLICA_WORDS } from "../../common/views/words";
import { MachineVersionView } from "../components/machine-version";
import { HealthLines, Instant, MarkLine, MarksCell, MarkView } from "../components/marks";
import { Lines, Marks, Pending, Since, TextButton } from "./cluster-details-v1beta2";
import styles from "./control-plane-members.module.scss";
import { OF_CONTROL_PLANE, TEST_IDS } from "./control-plane-rollout";
import { NO_LINKS } from "./kind-details-drawer";
import { MachineCountsView, Words } from "./replica-sections";

import type { ReactElement, RefObject } from "react";

import type { ConditionView } from "../../common/views/cluster-details";
import type {
  ControlPlaneMember,
  ControlPlaneMembers,
  MemberConditionType,
  MembersSummary,
} from "../../common/views/control-plane-members";
import type { MessageLinks } from "./cluster-details-v1beta2";
import type { ReplicasTarget } from "./replica-sections";

const {
  Component: { DrawerItem, DrawerTitle, Table, TableCell, TableHead, TableRow, WithTooltip },
} = Renderer;

const WORDS = CONTROL_PLANE_MEMBER_WORDS;

// What begins the test ids of a row of the table and of its cells.
const MEMBER_TEST_ID = `${TEST_IDS}-member`;

export interface MembersLinks {
  // The page of the Machines with the filter by the control plane (P11); undefined in the tree, where the count is text.
  readonly machines: ReplicasTarget | undefined;
  // The details of a Machine on its page, or its node in the tree; undefined for one that is text.
  readonly machine: (name: string) => ReplicasTarget | undefined;
  readonly messages: MessageLinks;
}

export interface MembersViewProps {
  readonly members: ControlPlaneMembers;
  // The name of the control plane, for the label of the count.
  readonly name: string;
  readonly links: MembersLinks;
}

// The rows etcd and Components

function OlderGeneration() {
  return <MarkView mark={{ word: "older generation", tone: "vague" }} data-testid="capi-details-older-generation" />;
}

// The condition of a row, as the section Conditions shows one: its weight, a mark, its reason as written, when it began
// and the lines of its message.
function SummaryCondition({ view, links }: { view: ConditionView; links: MessageLinks }) {
  const { condition } = view;

  return (
    <div>
      <Marks>
        <MarkView
          mark={{ word: condition.weight, tone: weightTone(condition.weight) }}
          data-testid="capi-details-weight"
        />
        <span>{condition.reason ?? "N/A"}</span>
        {condition.olderGeneration ? <OlderGeneration /> : null}
      </Marks>
      <Since since={view.since} />
      <Lines lines={view.lines} links={links} />
    </div>
  );
}

// The condition by which the control plane sums up etcd or the components. A control plane whose Machines carry no gate
// of etcd says that it does not manage it, and then the condition that the object still holds.
function SummaryRow({ summary, links }: { summary: MembersSummary; links: MessageLinks }) {
  const { id, condition, notManaged } = summary;
  const testId = `${TEST_IDS}-members-${id}`;

  return (
    <DrawerItem name={WORDS[id]} data-testid={testId}>
      {notManaged ? (
        <Words text={WORDS.notManaged} lines={[WORDS.notManagedNote]} testId={`${testId}-not-managed`} />
      ) : null}
      {condition === undefined && !notManaged ? (
        <Words text="N/A" lines={[REPLICA_WORDS.notWritten]} testId={`${testId}-not-written`} />
      ) : null}
      {condition === undefined ? null : <SummaryCondition view={condition} links={links} />}
    </DrawerItem>
  );
}

// The cells of a row of the table

// The name, in the two parts of which the first gives way (`namePartsOf`), with the whole of it and the Node of the
// member in the tooltip, since the messages of etcd and of the components name a member by its Node.
function NameCell({ member, target }: { member: ControlPlaneMember; target: ReplicasTarget | undefined }) {
  const { name, nodeName } = member;
  const { start, end } = namePartsOf(name);
  const parts = (
    <span className={styles.name}>
      {start === "" ? null : <span className={styles.start}>{start}</span>}
      <span className={styles.end}>{end}</span>
    </span>
  );

  return (
    <Words
      text={
        target === undefined ? (
          parts
        ) : (
          <TextButton onOpen={target.open} opens={target.opens} label={CONTROL_PLANE_DETAIL_WORDS.openMachine(name)}>
            {parts}
          </TextButton>
        )
      }
      lines={[name, nodeName === undefined ? WORDS.noNode : WORDS.node(nodeName)]}
      testId={`${MEMBER_TEST_ID}-name`}
    />
  );
}

// What the Machine is doing and then how it is, with the tooltips of the cells Activity and Condition of the list of the
// Machines, one after the other. The model gives both.
function StateCell({ member }: { member: ControlPlaneMember }) {
  const { pending, activity, health } = member;

  if (pending) return <Pending />;
  return (
    <MarksCell
      className={styles.cell}
      tooltip={
        <>
          {activity.marks.map((mark, index) => (
            <MarkLine key={`${mark.word}-${index}`} mark={mark} />
          ))}
          {health.mark === undefined ? <div>{noHealthWords(health)}</div> : <HealthLines cell={health} />}
        </>
      }
      data-testid={`${MEMBER_TEST_ID}-state`}
    >
      {activity.marks.length === 0 ? null : (
        <span className={styles.activities}>
          {activity.marks.map((mark, index) => (
            <MarkView key={`${mark.word}-${index}`} mark={mark} data-testid={`${MEMBER_TEST_ID}-activity`} />
          ))}
        </span>
      )}
      <span className={`${styles.text} ${styles.health}`} data-testid={`${MEMBER_TEST_ID}-state-health`}>
        {health.mark === undefined ? "N/A" : <MarkView mark={health.mark} data-testid={`${MEMBER_TEST_ID}-health`} />}
        {health.stale.length === 0 ? null : (
          <MarkView mark={{ word: "stale", tone: "vague" }} data-testid={`${MEMBER_TEST_ID}-stale`} />
        )}
      </span>
    </MarksCell>
  );
}

// A condition that the control plane wrote on the Machine: the weight that the model gives it, a mark, and its reason as
// written, with the type, the status, the reason, the message, nested, and the instant of the transition in the tooltip,
// where a name opens nothing.
function ConditionCellView({ type, view }: { type: MemberConditionType; view: ConditionView | undefined }) {
  const testId = `${MEMBER_TEST_ID}-${type}`;

  if (view === undefined) {
    return (
      <WithTooltip tooltip={`${type}: ${REPLICA_WORDS.notWritten}`} expandable={false} data-testid={testId}>
        N/A
      </WithTooltip>
    );
  }

  const { condition, since, lines } = view;

  return (
    <MarksCell
      className={styles.cell}
      tooltip={
        <>
          <div>{type}</div>
          <div>{`${condition.status ?? "N/A"}, ${condition.reason ?? "N/A"}`}</div>
          {condition.olderGeneration ? <div>older generation</div> : null}
          <Lines lines={lines} links={NO_LINKS} />
          {since === undefined ? null : (
            <div>
              {"since "}
              <Instant since={since} />
            </div>
          )}
        </>
      }
      data-testid={testId}
    >
      <MarkView
        mark={{ word: condition.weight, tone: weightTone(condition.weight) }}
        data-testid={`${MEMBER_TEST_ID}-weight`}
      />
      {condition.reason === undefined ? null : (
        <span className={`${styles.text} ${styles.reason}`} data-testid={`${MEMBER_TEST_ID}-reason`}>
          {condition.reason}
        </span>
      )}
    </MarksCell>
  );
}

// The table

// The width of the box of the table, and infinite until it was measured, when no step is taken. An observer of the box
// follows the drawer, which the user resizes. It gives the width in the next frame: under the floor the scrollbar of the
// box changes its height, and a change of the observed box in the frame of its observer is an error of the window.
function useBoxWidth(box: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(Number.POSITIVE_INFINITY);

  useLayoutEffect(() => {
    const measured = box.current?.clientWidth ?? 0;

    if (measured > 0) setWidth(measured);
  }, [box]);

  useEffect(() => {
    const element = box.current;

    if (element === null || typeof ResizeObserver === "undefined") return undefined;

    let frame: number | undefined;
    const observer = new ResizeObserver(() => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = undefined;
        // None for a box that is not drawn.
        if (element.clientWidth > 0) setWidth(element.clientWidth);
      });
    });

    observer.observe(element);
    return () => {
      observer.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [box]);
  return width;
}

const widthOf = (width: number) => ({ flexBasis: width, minWidth: width });

function MembersTable({
  members,
  columns,
  links,
}: Pick<ControlPlaneMembers, "members" | "columns"> & { links: MembersLinks }) {
  const box = useRef<HTMLElement>(null);
  const { steps, widths, floor, scrolls } = memberLayoutOf(useBoxWidth(box), members, columns);
  const machine = { className: styles.machine, style: widthOf(widths.machine) };
  const version = { style: widthOf(widths.version) };
  const state = { style: widthOf(widths.state) };
  const condition = (index: number) => ({ style: widthOf(widths.conditions[index]) });

  return (
    <section
      ref={box}
      className={scrolls ? `${styles.box} ${styles.scrolls}` : styles.box}
      aria-label={`${WORDS.title}, one row for each Machine`}
      tabIndex={scrolls ? 0 : undefined}
      data-steps={steps.join(" ")}
      data-floor={floor}
      data-testid={`${TEST_IDS}-members-box`}
    >
      <div style={{ minWidth: floor }}>
        <Table scrollable={false} data-testid={`${TEST_IDS}-members-table`}>
          <TableHead flat sticky={false}>
            <TableCell {...machine}>{WORDS.machine}</TableCell>
            <TableCell {...version}>{WORDS.version}</TableCell>
            <TableCell {...state}>{WORDS.state}</TableCell>
            {columns.map((type, index) => (
              <TableCell key={type} {...condition(index)}>
                {WORDS.conditions[type]}
              </TableCell>
            ))}
          </TableHead>
          {members.map((member) => (
            <TableRow key={member.name} data-testid={MEMBER_TEST_ID}>
              <TableCell {...machine}>
                <NameCell member={member} target={links.machine(member.name)} />
              </TableCell>
              <TableCell {...version}>
                <MachineVersionView
                  cell={member.version}
                  cellTestId={MEMBER_TEST_ID}
                  tooltipClass={styles.tooltip}
                  cellClass={styles.cell}
                  noteClass={`${styles.text} ${styles.version}`}
                />
              </TableCell>
              <TableCell {...state}>
                <StateCell member={member} />
              </TableCell>
              {columns.map((type, index) => (
                <TableCell key={type} {...condition(index)}>
                  <ConditionCellView type={type} view={member.conditions.get(type)} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </Table>
      </div>
    </section>
  );
}

// Members ("The details", 5; P10)
export function MembersView({ members, name, links }: MembersViewProps): ReactElement {
  return (
    <div data-testid={`${TEST_IDS}-section-members`}>
      <DrawerTitle>{WORDS.title}</DrawerTitle>
      {members.summaries.map((summary) => (
        <SummaryRow key={summary.id} summary={summary} links={links.messages} />
      ))}
      <DrawerItem name={WORDS.machines} data-testid={`${TEST_IDS}-machine-count`}>
        <MachineCountsView
          machines={members.machines}
          kind="KubeadmControlPlane"
          name={name}
          door={links.machines}
          tooltip={[WORDS.counted]}
          none={<span data-testid={`${TEST_IDS}-no-machines`}>{WORDS.noMachines}</span>}
          of={OF_CONTROL_PLANE}
        />
      </DrawerItem>
      {members.members.length === 0 ? null : (
        <MembersTable members={members.members} columns={members.columns} links={links} />
      )}
    </div>
  );
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a MachinePool of the first pull request of SPEC-0010 (SPEC-0010, "Pull requests", 1; decided while
// implementing, under the delegation for M2): the shell of `kind-details-drawer.tsx`, which shows from the row of the
// page alone the metadata of the host, the states of the address and the MachinePool that is not there any more, with
// the Status section: the health, what it rests on in the word of SPEC-0010, P4, the source of the tone, the
// activities, the condition `Available` with its message nested, the issues, the notes, in the words of the list for a
// pool with no Machines (P4), and the failure fields of the deprecated status (SPEC-0003). The sections of SPEC-0010,
// "The details", come with the second pull request, with the stores that read a MachinePool of a namespace that the
// filter does not select.

import { Renderer } from "@freelensapp/extensions";
import { messageLines, noteWords, parsedTimeOf, toneSourceOf } from "../../common/views/cluster-details";
import { MarkView } from "../components/marks";
import {
  ActivityMarks,
  FailureRows,
  IssuesRow,
  Lines,
  Marks,
  NotesRow,
  Pending,
  Since,
  ToneRow,
} from "./cluster-details-v1beta2";
import { KindDetailsDrawer, kindDrawerStateOf } from "./kind-details-drawer";

import type { MachinePoolRow } from "../../common/views/context";
import type { MachinePoolRowCells } from "../../common/views/machine-pool-cells";
import type { MachinePool } from "../api/machine-pool/machine-pool-v1beta2";
import type { MessageLinks } from "./cluster-details-v1beta2";
import type { KindDetailsDrawerProps, KindDrawerState } from "./kind-details-drawer";

const {
  Component: { DrawerItem, DrawerTitle, WithTooltip },
} = Renderer;

const DETAILS_TEST_ID = "capi-machine-pool-details";

// A MachinePool as the page read it: the object of the host, its row and the cells of its row.
export interface ShownMachinePool {
  readonly object: MachinePool;
  readonly row: MachinePoolRow;
  readonly cells: MachinePoolRowCells;
}

// What the drawer shows for the address of the page, and its props, as the shell gives them to every kind.
export type MachinePoolDrawerState = KindDrawerState<ShownMachinePool>;

export const machinePoolDrawerStateOf = kindDrawerStateOf<ShownMachinePool>;

export type MachinePoolDetailsDrawerProps = Pick<
  KindDetailsDrawerProps<ShownMachinePool>,
  "address" | "state" | "extension" | "close" | "focusName"
>;

// The messages of the details of this pull request open nothing: a name in them is text (the links come with the
// second pull request, SPEC-0010, P14).
const NO_LINKS: MessageLinks = {
  target: () => ({ form: "text" }),
  openCluster: () => undefined,
  openNode: () => undefined,
};

// What the health of the pool rests on, as its Status cell says it (SPEC-0010, P4): the spinner of the host in the
// place of the word of the counters, or of the sentence of the note, while the read of the field of P6 is pending.
function RestsOn({ cell }: { cell: MachinePoolRowCells["status"] }) {
  if (cell.state === "none") {
    return (
      <WithTooltip tooltip={cell.tooltip} expandable={false}>
        {cell.text}
      </WithTooltip>
    );
  }
  if (cell.state === "note") return cell.sentence === undefined ? <Pending /> : <>{cell.sentence}</>;
  if (cell.word !== "pending") return <>{cell.text}</>;
  // The spinner in the place of the word, between the two numbers and "available", as the cell of the list has it.
  return (
    <>
      {`${cell.available} of ${cell.replicas} `}
      <Pending />
      {" available"}
    </>
  );
}

// The Status section from the row of the page (SPEC-0010, "Pull requests", 1; SPEC-0004, "The details"): every mark
// from the status model (SPEC-0003), the condition `Available` as the Clusters show theirs, and the note of a pool with
// no Machines in the words of the list (SPEC-0010, P4), never those that the field of P6 denies.
function StatusSectionView({ row, cells }: { row: MachinePoolRow; cells: MachinePoolRowCells }) {
  const { status, conditions } = row;
  const { health } = cells;
  const available =
    conditions.state === "read" ? conditions.conditions.find((condition) => condition.type === "Available") : undefined;
  const failure = status.notes.find((note) => note.code === "deprecated-failure");
  // The note that the pool has no Machines is said by the cells, and the others by the words of every view.
  const notes = [
    ...status.notes
      .filter((note) => note.code !== "no-machine")
      .map(noteWords)
      .filter((words): words is string => words !== undefined),
    ...(status.notes.some((note) => note.code === "no-machine") ? health.tooltip : []),
  ];

  return (
    <div data-testid="capi-details-section-status">
      <DrawerTitle>Status</DrawerTitle>
      <DrawerItem name="Health">
        {row.pending ? (
          <Pending />
        ) : health.mark === undefined ? (
          <WithTooltip tooltip={health.tooltip.join("\n")} expandable={false} data-testid="capi-details-health">
            N/A
          </WithTooltip>
        ) : (
          <Marks>
            <MarkView mark={health.mark} data-testid="capi-details-health" />
            {health.stale.length === 0 ? null : (
              <MarkView mark={{ word: "stale", tone: "vague" }} data-testid="capi-details-health-stale" />
            )}
          </Marks>
        )}
      </DrawerItem>
      {row.pending ? null : (
        <DrawerItem name="Rests on" data-testid="capi-details-rests-on">
          <RestsOn cell={cells.status} />
        </DrawerItem>
      )}
      {row.pending ? null : <ToneRow status={{ toneSource: toneSourceOf(status) }} />}
      <DrawerItem name="Activities">
        {row.pending ? <Pending /> : <ActivityMarks cell={cells.activity} testId="capi-details-activity" />}
      </DrawerItem>
      {available === undefined ? null : (
        <DrawerItem name="Available" data-testid="capi-details-available">
          <div>
            {`Available: ${available.status ?? "N/A"}, ${available.reason ?? "N/A"}`}
            <Since since={parsedTimeOf(available.lastTransitionTime)} />
          </div>
          <Lines lines={messageLines(available.parsedMessage)} links={NO_LINKS} />
        </DrawerItem>
      )}
      {row.pending ? null : <IssuesRow issues={status.health.health === "none" ? [] : status.health.issues} />}
      {row.pending ? null : <NotesRow notes={notes} />}
      {row.pending || !health.notePending ? null : (
        <DrawerItem name="Machines" data-testid="capi-details-note-pending">
          <Pending />
        </DrawerItem>
      )}
      <FailureRows
        failure={
          failure?.code === "deprecated-failure" ? { reason: failure.reason, message: failure.message } : undefined
        }
      />
    </div>
  );
}

export function MachinePoolDetailsDrawer(props: MachinePoolDetailsDrawerProps) {
  return (
    <KindDetailsDrawer
      {...props}
      kind="MachinePool"
      noun="MachinePools"
      testId={DETAILS_TEST_ID}
      viewTestId={`${DETAILS_TEST_ID}-view`}
    >
      {({ row, cells }) => <StatusSectionView row={row} cells={cells} />}
    </KindDetailsDrawer>
  );
}

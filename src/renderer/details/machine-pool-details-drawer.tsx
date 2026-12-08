/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a MachinePool of the first pull request of SPEC-0010 (SPEC-0010, "Pull requests", 1; decided while
// implementing, under the delegation for M2): the `Drawer` of the host, which the page of the MachinePools renders over
// its list, open while the parameter `details` of the page names a MachinePool (SPEC-0004, P6). It shows, from the row
// of the page alone, the metadata of the host, with the owners as text and the namespace as the namespace badge
// (SPEC-0004, P32), and the Status section: the health, what it rests on in the word of SPEC-0010, P4, the source of
// the tone, the activities, the condition `Available` with its message nested, the issues, the notes, in the words of
// the list for a pool with no Machines (P4), and the failure fields of the deprecated status (SPEC-0003). The sections
// of SPEC-0010, "The details", come with the second pull request, which replaces the body of this drawer and keeps its
// shell.
//
// A MachinePool of a namespace that the filter does not select is said so, and nothing is read for it, until the
// stores of the second pull request come. A MachinePool that is not there any more keeps what it showed, with a line
// that says so, until the details close (SPEC-0010, "The states that are not the happy one").
//
// Its title, "MachinePool: <name>", the copy of the name, its width and its closing are those of the host: it closes
// on its icon, on Escape, through a listener on the window, and on a click anywhere outside every drawer, which a click
// on a row does not reach, since the row stops the click as it handles it. The content renders inside an error boundary
// of its own, keyed by the address of the MachinePool, so that an error in the details leaves the list. Closing them by
// their icon or by Escape gives the focus back to the name of the MachinePool in the list, and a click outside only
// while the focus is still in the details or on the body of the page (SPEC-0004, P15); the rules are those of
// `drawer-focus.ts`, which the drawers of the extension share.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useRef } from "react";
import { annotationsOf } from "../../common/views/annotations";
import { messageLines, noteWords, parsedTimeOf, toneSourceOf } from "../../common/views/cluster-details";
import { detailsAddressOf } from "../../common/views/details-address";
import { namespaceRead } from "../../common/views/read-state";
import { ErrorBoundary } from "../components/error-boundary";
import { MarkView } from "../components/marks";
import styles from "./cluster-details.module.scss";
import {
  ActivityMarks,
  AnnotationsRow,
  FailureRows,
  HostMeta,
  IssuesRow,
  Lines,
  Marks,
  NotesRow,
  Pending,
  Since,
  ToneRow,
} from "./cluster-details-v1beta2";
import { focusBackLater, useDrawerClose } from "./drawer-focus";

import type { KubeObjectData } from "../../common/status/index";
import type { MachinePoolRow } from "../../common/views/context";
import type { DetailsAddress } from "../../common/views/details-address";
import type { MachinePoolRowCells } from "../../common/views/machine-pool-cells";
import type { ReadsState } from "../../common/views/read-state";
import type { MachinePool } from "../api/machine-pool/machine-pool-v1beta2";
import type { MessageLinks } from "./cluster-details-v1beta2";

const {
  Component: { Drawer, DrawerItem, DrawerTitle, NamespaceSelectBadge, WithTooltip },
} = Renderer;

const DETAILS_TEST_ID = "capi-machine-pool-details";

// A MachinePool as the page read it: the object of the host, its row and the cells of its row.
export interface ShownMachinePool {
  readonly object: MachinePool;
  readonly row: MachinePoolRow;
  readonly cells: MachinePoolRowCells;
}

// What the drawer shows for the address of the page (SPEC-0004, P6): nothing, an address that names no MachinePool as
// written, the spinner while the MachinePools of the namespace load, a namespace that the filter does not select, a
// MachinePool not found in its namespace, which was read, a namespace held back after a read that failed (SPEC-0004,
// P25), or the MachinePool with its row.
export type MachinePoolDrawerState =
  | { readonly state: "closed" }
  | { readonly state: "invalid"; readonly value: string }
  | { readonly state: "pending" }
  | { readonly state: "outside"; readonly namespace: string }
  | { readonly state: "held"; readonly namespace: string }
  | { readonly state: "not-found"; readonly namespace: string; readonly name: string }
  | ({ readonly state: "pool" } & ShownMachinePool);

export function machinePoolDrawerStateOf(
  address: DetailsAddress,
  reads: ReadsState,
  poolsKey: string,
  // The MachinePool of a namespace and a name among those that the page read, with its row.
  lookup: (namespace: string, name: string) => ShownMachinePool | undefined,
): MachinePoolDrawerState {
  if (address.state === "closed") return { state: "closed" };
  if (address.state === "invalid") return { state: "invalid", value: address.value };

  const { namespace, name } = address;
  const shown = lookup(namespace, name);

  if (shown !== undefined) return { state: "pool", ...shown };

  const read = namespaceRead(reads, poolsKey, namespace).state;

  if (read === "outside") return { state: "outside", namespace };
  if (read === "held") return { state: "held", namespace };
  if (read === "read") return { state: "not-found", namespace, name };
  return { state: "pending" };
}

export interface MachinePoolDetailsDrawerProps {
  readonly address: DetailsAddress;
  readonly state: MachinePoolDrawerState;
  readonly extension: Renderer.LensExtension;
  // Clears the parameter of the page.
  readonly close: () => void;
  // Gives the focus to the name of a MachinePool in the list, by its address.
  readonly focusName: (address: string) => void;
}

function titleOf(address: DetailsAddress): string {
  if (address.state === "cluster") return `MachinePool: ${address.name}`;
  return address.state === "invalid" ? "MachinePool" : "";
}

// The messages of the details of this pull request open nothing: a name in them is text (the links come with the
// second pull request, SPEC-0010, P14).
const NO_LINKS: MessageLinks = {
  target: () => ({ form: "text" }),
  openCluster: () => undefined,
  openNode: () => undefined,
};

// The metadata of the host, with the namespace as its badge, the owners as text, each where the host puts it
// (SPEC-0004, P32), and the annotations in a row of their own, after the labels (SPEC-0005, P20).
function MetadataView({ object }: { object: MachinePool }) {
  const owners = object.getOwnerRefs();
  const namespace = object.getNs();

  return (
    <div data-testid="capi-details-section-metadata">
      <HostMeta object={object} shown={["creationTimestamp", "deletionTimestamp", "name"]} />
      {namespace === undefined ? null : (
        <DrawerItem name="Namespace" data-testid="capi-details-namespace">
          <NamespaceSelectBadge namespace={namespace} />
        </DrawerItem>
      )}
      <HostMeta object={object} shown={["labels"]} />
      <AnnotationsRow annotations={annotationsOf(object as unknown as KubeObjectData)} />
      <HostMeta object={object} shown={["finalizers"]} />
      {owners.length === 0 ? null : (
        <DrawerItem name="Controlled By" data-testid="capi-details-owners">
          {owners.map((owner) => (
            <p key={`${owner.kind}/${owner.name}`}>{`${owner.kind} ${owner.name}`}</p>
          ))}
        </DrawerItem>
      )}
      <HostMeta object={object} shown={["managedFields"]} />
    </div>
  );
}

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

function StateWords({ state }: { state: Exclude<MachinePoolDrawerState, { state: "closed" | "pool" }> }) {
  switch (state.state) {
    case "invalid":
      return (
        <div className={styles.state} role="status" data-testid="capi-details-invalid">
          {`The address names no MachinePool: the value of details is "${state.value}", which is not <namespace>/<name>.`}
        </div>
      );
    case "pending":
      return <Pending />;
    case "outside":
      return (
        <div className={styles.state} role="status" data-testid="capi-details-outside">
          {`The namespace ${state.namespace} is not selected in the namespace filter, so the page has not read it.`}
        </div>
      );
    case "held":
      return (
        <div className={styles.state} role="status" data-testid="capi-details-not-read">
          {`The MachinePools of the namespace ${state.namespace} could not be read, and are held back until a load of them ends well.`}
        </div>
      );
    case "not-found":
      return (
        <div className={styles.state} role="status" data-testid="capi-details-not-found">
          {`No MachinePool ${detailsAddressOf(state.namespace, state.name)} is in the namespace ${state.namespace}, which was read.`}
        </div>
      );
  }
}

export const MachinePoolDetailsDrawer = observer(
  ({ address, state, extension, close, focusName }: MachinePoolDetailsDrawerProps) => {
    const open = address.state !== "closed";
    const key = address.state === "cluster" ? detailsAddressOf(address.namespace, address.name) : undefined;
    // The last MachinePool shown, kept while the details stay open on its address, for one that is not there any more.
    const kept = useRef<({ readonly key: string } & ShownMachinePool) | undefined>(undefined);
    // What cancels the focus still to give back, once the details of the host have closed too (SPEC-0028, P17).
    const again = useRef<(() => void) | undefined>(undefined);

    if (state.state === "pool" && key !== undefined) {
      kept.current = { key, object: state.object, row: state.row, cells: state.cells };
    }
    if (key === undefined || kept.current?.key !== key) kept.current = undefined;

    useEffect(() => () => again.current?.(), []);

    const onClose = useDrawerClose(open, DETAILS_TEST_ID, ({ back, outside }) => {
      close();
      if (!back || address.state !== "cluster") return;

      const name = detailsAddressOf(address.namespace, address.name);

      focusName(name);
      // After a click outside the name takes the focus once, as the details close.
      if (outside) return;
      again.current?.();
      again.current = focusBackLater(() => focusName(name));
    });

    // A MachinePool that is not there any more keeps what it showed.
    const shown =
      state.state === "pool"
        ? { object: state.object, row: state.row, cells: state.cells, gone: false }
        : state.state === "not-found" && kept.current !== undefined
          ? { object: kept.current.object, row: kept.current.row, cells: kept.current.cells, gone: true }
          : undefined;

    return (
      <Drawer
        open={open}
        title={titleOf(address)}
        onClose={onClose}
        data-testid={DETAILS_TEST_ID}
        testIdForClose={`${DETAILS_TEST_ID}-close`}
      >
        {shown !== undefined && key !== undefined ? (
          <ErrorBoundary extension={extension} resetKey={key}>
            <div className={styles.details} data-testid="capi-machine-pool-details-view">
              {shown.gone ? (
                <div className={styles.state} role="status" data-testid="capi-details-gone">
                  This MachinePool is not there any more: what it showed is kept until the details close.
                </div>
              ) : null}
              <MetadataView object={shown.object} />
              <StatusSectionView row={shown.row} cells={shown.cells} />
            </div>
          </ErrorBoundary>
        ) : state.state === "closed" || state.state === "pool" ? null : (
          <StateWords state={state} />
        )}
      </Drawer>
    );
  },
);

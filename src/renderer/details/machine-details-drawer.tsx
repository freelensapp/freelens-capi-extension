/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a Machine of the first pull request of SPEC-0008 (SPEC-0008, "The details", 1 and 2; decided while
// implementing, under the delegation for M2): the `Drawer` of the host, which the page of the Machines renders over its
// list, open while the parameter `details` of the page names a Machine (SPEC-0004, P6). It shows, from the row of the
// page alone, the metadata of the host, with the owners as text and the namespace as the namespace badge (SPEC-0004,
// P32), and the Status section as the details of a Cluster show it: the health, the source of the tone, the activities,
// the condition `Ready` with its message nested, the issues, the notes and the failure fields of the deprecated status
// (SPEC-0003). The sections 3 to 11 of SPEC-0008, "The details", and the shared view of P1, come with the second pull
// request, which replaces the body of this drawer and keeps its shell.
//
// A Machine of a namespace that the filter does not select is said so, and nothing is read for it, until the stores of
// P7 come (decided while implementing, under the delegation for M2). A Machine that is not there any more keeps what
// it showed, with a line that says so, until the details close (SPEC-0008, "The states that are not the happy one").
//
// Its title, "Machine: <name>", the copy of the name, its width and its closing are those of the host: it closes on
// its icon, on Escape, through a listener on the window, and on a click anywhere outside every drawer, which a click on
// a row does not reach, since the row stops the click as it handles it. The content renders inside an error boundary
// of its own, so that an error in the details leaves the list.
//
// Closing them by their icon or by Escape gives the focus back to the name of the Machine in the list. A click outside
// closes them from a listener on the window, after the press of the click has given the focus to the control under
// it: the focus goes back to the name then only while it is still in the details or on the body of the page, so that
// a click on the search, or on any other control, keeps the focus where it landed. The drawer tells a click outside
// from the other ways of closing it by the click that the window sees first, in its capture phase.
//
// One Escape closes the details of the host over these too (SPEC-0028, P17): each drawer closes through its own
// listener on the window, in the order in which the two mounted, which nothing settles. The name gets the focus back as
// these details close, and once more when every listener of that key has run, and so the details of the host have
// closed too, if the focus is then on nothing: whatever that order, and whatever the closing of the details of the
// host does to the focus. The focus rules are those of `cluster-details-drawer.tsx`, copied: an extraction to a shared
// hook would touch the Clusters for no rule of this spec.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useRef } from "react";
import { annotationsOf } from "../../common/views/annotations";
import { activityCell, healthCell } from "../../common/views/cluster-cells";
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
  HealthMark,
  HostMeta,
  IssuesRow,
  Lines,
  Marks,
  NotesRow,
  Pending,
  Since,
  ToneRow,
} from "./cluster-details-v1beta2";
import { hostDetailsOpen } from "./host-details";

import type { KubeObjectData } from "../../common/status/index";
import type { MachineRow } from "../../common/views/context";
import type { DetailsAddress } from "../../common/views/details-address";
import type { ReadsState } from "../../common/views/read-state";
import type { Machine } from "../api/machine/machine-v1beta2";
import type { MessageLinks, ViewHost } from "./cluster-details-v1beta2";

const {
  Component: { Drawer, DrawerItem, DrawerTitle, NamespaceSelectBadge },
} = Renderer;

const DETAILS_TEST_ID = "capi-machine-details";

// What the drawer shows for the address of the page (SPEC-0004, P6): nothing, an address that names no Machine as
// written, the spinner while the Machines of the namespace load, a namespace that the filter does not select, a Machine
// not found in its namespace, which was read, a namespace held back after a read that failed (SPEC-0004, P25), or the
// Machine with its row.
export type MachineDrawerState =
  | { readonly state: "closed" }
  | { readonly state: "invalid"; readonly value: string }
  | { readonly state: "pending" }
  | { readonly state: "outside"; readonly namespace: string }
  | { readonly state: "held"; readonly namespace: string }
  | { readonly state: "not-found"; readonly namespace: string; readonly name: string }
  | { readonly state: "machine"; readonly row: MachineRow; readonly object: Machine };

export function machineDrawerStateOf(
  address: DetailsAddress,
  reads: ReadsState,
  machinesKey: string,
  rows: ReadonlyMap<string, MachineRow>,
  objects: ReadonlyMap<string, Machine>,
): MachineDrawerState {
  if (address.state === "closed") return { state: "closed" };
  if (address.state === "invalid") return { state: "invalid", value: address.value };

  const { namespace, name } = address;
  const key = detailsAddressOf(namespace, name);
  const row = rows.get(key);
  const object = objects.get(key);

  if (row !== undefined && object !== undefined) return { state: "machine", row, object };

  const read = namespaceRead(reads, machinesKey, namespace).state;

  if (read === "outside") return { state: "outside", namespace };
  if (read === "held") return { state: "held", namespace };
  if (read === "read") return { state: "not-found", namespace, name };
  return { state: "pending" };
}

export interface MachineDetailsDrawerProps {
  readonly address: DetailsAddress;
  readonly state: MachineDrawerState;
  readonly host: ViewHost;
  // Clears the parameter of the page.
  readonly close: () => void;
  // Gives the focus to the name of a Machine in the list, by its address.
  readonly focusName: (address: string) => void;
}

function titleOf(address: DetailsAddress): string {
  if (address.state === "cluster") return `Machine: ${address.name}`;
  return address.state === "invalid" ? "Machine" : "";
}

// The messages of the details of this pull request open nothing: a name in them is text (the links come with P1).
const NO_LINKS: MessageLinks = {
  target: () => ({ form: "text" }),
  openCluster: () => undefined,
  openNode: () => undefined,
};

// The metadata of the host, with the namespace as its badge, the owners as text, each where the host puts it
// (SPEC-0004, P32), and the annotations in a row of their own, after the labels (SPEC-0005, P20).
function MetadataView({ object }: { object: Machine }) {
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

// The Status section from the row of the page (SPEC-0008, "The details", 2; SPEC-0004, "The details"): every mark
// from the status model (SPEC-0003), the condition `Ready` as the Clusters show `Available`.
function StatusSectionView({ row }: { row: MachineRow }) {
  const { status, conditions } = row;
  const health = healthCell(status, row.controllersReadOnce);
  const activity = activityCell(status);
  const ready =
    conditions.state === "read" ? conditions.conditions.find((condition) => condition.type === "Ready") : undefined;
  const failure = status.notes.find((note) => note.code === "deprecated-failure");

  return (
    <div data-testid="capi-details-section-status">
      <DrawerTitle>Status</DrawerTitle>
      <DrawerItem name="Health">
        {row.pending ? (
          <Pending />
        ) : (
          <Marks>
            <HealthMark cell={health} testId="capi-details-health" />
            {health.stale.length === 0 ? null : (
              <MarkView mark={{ word: "stale", tone: "vague" }} data-testid="capi-details-health-stale" />
            )}
          </Marks>
        )}
      </DrawerItem>
      {row.pending ? null : <ToneRow status={{ toneSource: toneSourceOf(status) }} />}
      <DrawerItem name="Activities">
        {row.pending ? <Pending /> : <ActivityMarks cell={activity} testId="capi-details-activity" />}
      </DrawerItem>
      {ready === undefined ? null : (
        <DrawerItem name="Ready" data-testid="capi-details-ready">
          <div>
            {`Ready: ${ready.status ?? "N/A"}, ${ready.reason ?? "N/A"}`}
            <Since since={parsedTimeOf(ready.lastTransitionTime)} />
          </div>
          <Lines lines={messageLines(ready.parsedMessage)} links={NO_LINKS} />
        </DrawerItem>
      )}
      {row.pending ? null : <IssuesRow issues={status.health.health === "none" ? [] : status.health.issues} />}
      {row.pending ? null : (
        <NotesRow notes={status.notes.map(noteWords).filter((words): words is string => words !== undefined)} />
      )}
      <FailureRows
        failure={
          failure?.code === "deprecated-failure" ? { reason: failure.reason, message: failure.message } : undefined
        }
      />
    </div>
  );
}

function StateWords({ state }: { state: Exclude<MachineDrawerState, { state: "closed" | "machine" }> }) {
  switch (state.state) {
    case "invalid":
      return (
        <div className={styles.state} role="status" data-testid="capi-details-invalid">
          {`The address names no Machine: the value of details is "${state.value}", which is not <namespace>/<name>.`}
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
          {`The Machines of the namespace ${state.namespace} could not be read, and are held back until a load of them ends well.`}
        </div>
      );
    case "not-found":
      return (
        <div className={styles.state} role="status" data-testid="capi-details-not-found">
          {`No Machine ${detailsAddressOf(state.namespace, state.name)} is in the namespace ${state.namespace}, which was read.`}
        </div>
      );
  }
}

export const MachineDetailsDrawer = observer(
  ({ address, state, host, close, focusName }: MachineDetailsDrawerProps) => {
    const open = address.state !== "closed";
    const key = address.state === "cluster" ? detailsAddressOf(address.namespace, address.name) : undefined;
    // The last Machine shown, kept while the details stay open on its address, for a Machine that is not there any more.
    const kept = useRef<{ readonly key: string; readonly row: MachineRow; readonly object: Machine } | undefined>(
      undefined,
    );
    // The target of the click that the window is dispatching, if any.
    const click = useRef<EventTarget | null>(null);
    // The focus still to give back, once the details of the host have closed too (SPEC-0028, P17).
    const again = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    if (state.state === "machine" && key !== undefined) kept.current = { key, row: state.row, object: state.object };
    if (key === undefined || kept.current?.key !== key) kept.current = undefined;

    useEffect(() => () => clearTimeout(again.current), []);

    useEffect(() => {
      if (!open) return undefined;

      let timer: ReturnType<typeof setTimeout> | undefined;
      const record = (event: MouseEvent) => {
        click.current = event.target;
        clearTimeout(timer);
        // Once every listener of the click has run.
        timer = setTimeout(() => {
          click.current = null;
        });
      };

      window.addEventListener("click", record, true);
      return () => {
        window.removeEventListener("click", record, true);
        clearTimeout(timer);
        click.current = null;
      };
    }, [open]);

    const onClose = () => {
      const drawer = document.querySelector(`[data-testid="${DETAILS_TEST_ID}"]`);
      const target = click.current;
      const outside = target instanceof Node && !(drawer?.contains(target) ?? false);
      const active = document.activeElement;
      const back = !outside || active === null || active === document.body || (drawer?.contains(active) ?? false);

      close();
      if (!back || address.state !== "cluster") return;

      const name = detailsAddressOf(address.namespace, address.name);

      focusName(name);
      // Once every listener of the event that closed these details has run, the details of the host have closed too
      // when the same Escape closes them: the name takes the focus again if nothing holds it then, and never from a
      // control that took it meanwhile, nor while the details of the host stay open.
      if (outside) return;
      clearTimeout(again.current);
      again.current = setTimeout(() => {
        const held = document.activeElement;

        if (!hostDetailsOpen() && (held === null || held === document.body || !held.isConnected)) focusName(name);
      });
    };

    // A Machine that is not there any more keeps what it showed.
    const shown =
      state.state === "machine"
        ? { row: state.row, object: state.object, gone: false }
        : state.state === "not-found" && kept.current !== undefined
          ? { row: kept.current.row, object: kept.current.object, gone: true }
          : undefined;

    return (
      <Drawer
        open={open}
        title={titleOf(address)}
        onClose={onClose}
        data-testid={DETAILS_TEST_ID}
        testIdForClose={`${DETAILS_TEST_ID}-close`}
      >
        {state.state === "closed" || state.state === "machine" ? (
          shown === undefined || key === undefined ? null : (
            <ErrorBoundary extension={host.extension} resetKey={key}>
              <div className={styles.details} data-testid="capi-machine-details-view">
                <MetadataView object={shown.object} />
                <StatusSectionView row={shown.row} />
              </div>
            </ErrorBoundary>
          )
        ) : shown !== undefined && key !== undefined ? (
          <ErrorBoundary extension={host.extension} resetKey={key}>
            <div className={styles.details} data-testid="capi-machine-details-view">
              {shown.gone ? (
                <div className={styles.state} role="status" data-testid="capi-details-gone">
                  This Machine is not there any more: what it showed is kept until the details close.
                </div>
              ) : null}
              <MetadataView object={shown.object} />
              <StatusSectionView row={shown.row} />
            </div>
          </ErrorBoundary>
        ) : (
          <StateWords state={state} />
        )}
      </Drawer>
    );
  },
);

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The events of the object that a drawer of the extension shows (SPEC-0017, P1 to P7). `ObjectEvents` is the one line
// that a drawer adds: it goes around the sections of the drawer, inside the element that holds them and inside its
// error boundary, and draws, in this order, the line of the newest Warning, when there is one, those sections, and the
// section Events. One component draws the first and the last because they share one read of the events of the object,
// which starts as the drawer shows the object and ends as it closes or shows another. With no object, or with one that
// has no `uid`, it draws the sections alone: a node that was not read says why in its Status (P1). The panel in the
// details of the host never uses it, since the host draws a section of its own there (P7).
//
// Rows, states and words come from `src/common/views/events.ts`, and nothing is decided here. The line and the section
// each read the events by themselves, inside an error boundary of their own: an event draws them again and nothing
// else of the drawer, and an error of theirs leaves its sections drawn.
//
// The texts of an Event are those of whoever wrote it, so they are drawn as text alone: an address in a message is no
// link, a type has no tone, and a message is whole in its cell, wrapped, never in a tooltip.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { EVENT_WORDS, emptyWords, eventRowsOf, NEWEST_EVENTS, newestWarningOf } from "../../common/views/events";
import { metadataOf, namespaceOf, textOf, versionOf } from "../../common/views/objects";
import { Breakable } from "../components/breakable";
import { Duration, Instant } from "../components/marks";
import { NoticeView } from "../components/notice";
import { ObjectEventsRead } from "../reads/events-read";
import details from "./cluster-details.module.scss";
import styles from "./events-section.module.scss";

import type { ComponentProps, ReactNode, Ref } from "react";

import type { KubeObjectData } from "../../common/status/index";
import type { EventRow } from "../../common/views/events";

const {
  Component: { DrawerTitle, ErrorBoundary, MaybeLink, Spinner, Table, TableCell, TableHead, TableRow, WithTooltip },
  Navigation,
} = Renderer;

// The error boundary of the line and of the section. Its key holds the version of every event that the read has, so
// that a part that failed is drawn again as the events change, whichever of them it failed on.
const EventsBoundary = observer(
  ({ read, children }: { read: ObjectEventsRead; children: ComponentProps<typeof ErrorBoundary>["children"] }) => (
    <ErrorBoundary resetKey={[read.uid, ...read.events.map(versionOf)].join(" ")}>{children}</ErrorBoundary>
  ),
);

// The line of the newest Warning (P4): its reason, and its age when it has one. It is a button that shows the section,
// not a door to another view, so it has no `data-capi-opens`, as "More".
const NewestWarning = observer(({ read, showSection }: { read: ObjectEventsRead; showSection: () => void }) => {
  const newest = newestWarningOf(eventRowsOf(read.events, read.uid));

  if (newest === undefined) return null;
  return (
    <div className={styles.newest}>
      <button
        type="button"
        className={`${details.textButton} ${styles.button}`}
        data-testid="capi-events-newest-warning"
        onClick={(event) => {
          event.stopPropagation();
          showSection();
        }}
      >
        {EVENT_WORDS.newestWarning(newest.reason ?? EVENT_WORDS.missing)}
        {newest.lastSeen?.state === "written" ? (
          <>
            {", "}
            <Duration since={newest.lastSeen} />
          </>
        ) : null}
      </button>
    </div>
  );
});

// A value that the Event does not hold.
function NotSet() {
  return (
    <WithTooltip tooltip={EVENT_WORDS.notSet} expandable={false} data-testid="capi-event-not-set">
      {EVENT_WORDS.missing}
    </WithTooltip>
  );
}

// The row of an event: an element and not a component, since the table of the host draws, of what it is given, the
// `TableRow` alone (freelens:packages/core/src/renderer/components/table/table.tsx:263 at v2.2.0). It has no click of
// its own: its reason is the link to the details of the host for the Event, over those of the extension (SPEC-0004,
// P18). A click on it stops there.
function eventRow(row: EventRow) {
  return (
    <TableRow key={row.key} data-testid="capi-events-row">
      <TableCell className={styles.reason} data-testid="capi-event-reason">
        <div className={styles.text}>
          {row.type === undefined ? null : `${row.type} `}
          {row.reason === undefined ? (
            <NotSet />
          ) : (
            <MaybeLink
              to={row.selfLink === undefined ? undefined : Navigation.getDetailsUrl(row.selfLink)}
              onClick={(event) => event.stopPropagation()}
            >
              <Breakable text={row.reason} />
            </MaybeLink>
          )}
        </div>
      </TableCell>
      <TableCell className={styles.message} data-testid="capi-event-message">
        <div className={styles.text}>
          {row.message === undefined ? <NotSet /> : <div className={styles.written}>{row.message}</div>}
          {row.fieldPath === undefined ? null : (
            <div data-testid="capi-event-sub-object">{EVENT_WORDS.subObject(row.fieldPath)}</div>
          )}
        </div>
      </TableCell>
      <TableCell className={styles.source} data-testid="capi-event-source">
        <div className={styles.text}>{row.source ?? <NotSet />}</div>
      </TableCell>
      <TableCell className={styles.count} data-testid="capi-event-count">
        {row.count}
      </TableCell>
      <TableCell className={styles.lastSeen} data-testid="capi-event-last-seen">
        {row.lastSeen === undefined ? (
          <NotSet />
        ) : (
          <WithTooltip tooltip={<Instant since={row.lastSeen} />} expandable={false} data-testid="capi-event-instant">
            <Duration since={row.lastSeen} />
          </WithTooltip>
        )}
      </TableCell>
    </TableRow>
  );
}

// The rows in the table of the host, the newest first, and past the newest ones a button that draws the rest in the
// same table and then takes them away, one element whose words change, so that it keeps the focus (P4). That it draws
// them all is lost with the last row, as when the drawer shows another object, whose read starts with none. The host
// sizes the cells of a table by itself unless it is told not to, over any class of theirs.
function EventsTable({ rows }: { rows: readonly EventRow[] }) {
  const [all, setAll] = useState(false);
  const id = useId();
  const { columns } = EVENT_WORDS;

  return (
    <>
      <div id={id} className={styles.table} data-testid="capi-events-table">
        <Table autoSize={false} scrollable={false}>
          <TableHead flat sticky={false}>
            <TableCell className={styles.reason}>{columns.reason}</TableCell>
            <TableCell className={styles.message}>{columns.message}</TableCell>
            <TableCell className={styles.source}>{columns.source}</TableCell>
            <TableCell className={styles.count}>{columns.count}</TableCell>
            <TableCell className={styles.lastSeen}>{columns.lastSeen}</TableCell>
          </TableHead>
          {(all ? rows : rows.slice(0, NEWEST_EVENTS)).map(eventRow)}
        </Table>
      </div>
      {rows.length <= NEWEST_EVENTS ? null : (
        <button
          type="button"
          className={`${details.textButton} ${styles.button}`}
          data-testid="capi-events-more"
          aria-expanded={all}
          aria-controls={id}
          onClick={(event) => {
            event.stopPropagation();
            setAll((shown) => !shown);
          }}
        >
          {all ? EVENT_WORDS.showNewest : EVENT_WORDS.showAll(rows.length)}
        </button>
      )}
    </>
  );
}

export interface EventsSectionProps {
  // The object that the events are about, whose kind gives the words of a section with none (P6).
  readonly object: KubeObjectData;
  readonly read: ObjectEventsRead;
  // The section and its title, for the line of the newest Warning.
  readonly sectionRef: Ref<HTMLDivElement>;
  readonly titleRef: Ref<HTMLSpanElement>;
}

// The section Events (P4, P6): while the read goes on, the spinner of the host with its words; then the notice of what
// could not be read, when there is one, over the rows, or over the words of a section with none. Those words are only
// for a read that worked: a refusal is never said as "No events" (SPEC-0004, P25).
export const EventsSection = observer(({ object, read, sectionRef, titleRef }: EventsSectionProps) => {
  const { state } = read;
  const rows = eventRowsOf(read.events, read.uid);

  return (
    <div ref={sectionRef} data-testid="capi-details-section-events">
      <DrawerTitle>
        <span ref={titleRef} tabIndex={-1} className={styles.title} data-testid="capi-events-title">
          {EVENT_WORDS.title}
        </span>
      </DrawerTitle>
      {state.state === "loading" ? (
        <div className={styles.loading} data-testid="capi-events-loading">
          <Spinner />
          {EVENT_WORDS.loading}
        </div>
      ) : state.notice === undefined ? null : (
        <NoticeView notice={state.notice} testId="capi-events-notice" />
      )}
      {rows.length > 0 ? <EventsTable rows={rows} /> : null}
      {rows.length === 0 && state.state === "read" && !state.lastReadFailed ? (
        <p data-testid="capi-events-empty">{emptyWords(object)}</p>
      ) : null}
    </div>
  );
});

export interface ObjectEventsProps {
  // The object that the drawer shows, also once the cluster has it no more, when the drawer keeps what it showed (P6).
  readonly object: KubeObjectData | undefined;
  // The sections of the drawer. They keep their place, and so their state, whatever the events are.
  readonly children: ReactNode;
}

export const ObjectEvents = observer(({ object, children }: ObjectEventsProps) => {
  const uid = object === undefined ? "" : (textOf(metadataOf(object)?.uid) ?? "");
  const namespace = object === undefined ? undefined : namespaceOf(object);
  const read = useMemo(() => (uid === "" ? undefined : new ObjectEventsRead({ uid, namespace })), [uid, namespace]);
  const section = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLSpanElement>(null);

  useEffect(() => read?.start(), [read]);

  // The section at the top of the drawer, and the focus on its title without a second scroll (P4).
  const showSection = () => {
    section.current?.scrollIntoView({ block: "start" });
    title.current?.focus({ preventScroll: true });
  };

  return (
    <>
      {read === undefined ? null : (
        <EventsBoundary read={read}>
          <NewestWarning read={read} showSection={showSection} />
        </EventsBoundary>
      )}
      {children}
      {object === undefined || read === undefined ? null : (
        <EventsBoundary read={read}>
          <EventsSection object={object} read={read} sectionRef={section} titleRef={title} />
        </EventsBoundary>
      )}
    </>
  );
});

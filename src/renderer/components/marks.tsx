/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The marks of state of the views (SPEC-0004, P21; DESIGN.md, "Tones and their tokens"): the `Badge` of the host,
// with its word and the class of its tone. An activity reads its name, its state when it is not Progressing, and how
// long it has lasted, through the duration component of the host.
//
// A cell of the list holds its marks on one line (kit, `docs/design.md`, "Lists"; SPEC-0004, P12): what does not fit
// is cut with an ellipsis, and the tooltip of the cell carries the whole content, each mark in words, so that no mark
// of the cell has a tooltip of its own.

import { Renderer } from "@freelensapp/extensions";
import { Fragment } from "react";
import { parseTime } from "../../common/parsers/time";
import { CLUSTER_CLASS_WORDS } from "../../common/views/words";
import styles from "./marks.module.scss";

import type { ReactElement, ReactNode } from "react";

import type { HealthCell, Mark, Time } from "../../common/views/cluster-cells";

const {
  Component: { Badge, LocaleDate, ReactiveDuration, Spinner },
} = Renderer;

// The time that a mark started, as a duration, or N/A for a time that the project wrote and that is not valid.
export function Duration({ since }: { since: Time }) {
  return since.state === "written" ? <ReactiveDuration timestamp={since.text} /> : <>N/A</>;
}

// When a time started, for a tooltip.
export function Instant({ since }: { since: Time }) {
  return since.state === "written" ? (
    <LocaleDate date={since.text} />
  ) : (
    <>N/A: the project wrote a time that is not valid</>
  );
}

const RFC_3339 = /(\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))/;

// A sentence of the extension with every date that an object wrote in it, RFC 3339, in the time of the host, as `Instant`
// draws one (SPEC-0020, "What the confirmation says"). Never the message of the API server, which stays as it came.
export function DatedText({ text }: { text: string }) {
  // The odd ones are what the pattern found. A date that is not in the calendar stays the text that it is.
  return text.split(RFC_3339).map((part, index) => {
    const time = index % 2 === 0 ? undefined : parseTime(part);

    return time?.state === "accepted" ? (
      <Instant key={index} since={{ state: "written", text: time.text }} />
    ) : (
      <Fragment key={index}>{part}</Fragment>
    );
  });
}

// The time of a read of the providers that is not followed, after the cause Controller not available, in the
// date component of the host (SPEC-0006, P20); nothing for a read that is followed.
export function ReadOnce({ at }: { at: number | undefined }) {
  if (at === undefined) return null;
  return (
    <span data-testid="capi-read-once">
      {", read once at "}
      <LocaleDate date={new Date(at)} />
      {", not followed"}
    </span>
  );
}

// What a cause of a stale health of a ClusterClass says of its Clusters, after the cause, when their topology waits for
// the class (SPEC-0003, P8).
export function TopologiesHeld({ held }: { held: true | undefined }) {
  return held === undefined ? null : <span>{`. ${CLUSTER_CLASS_WORDS.topologiesHeld}`}</span>;
}

export interface MarkViewProps {
  mark: Mark;
  // The tooltip of a mark that stands alone; a mark in a cell of the list has none, the cell has its own.
  tooltip?: ReactElement;
  "data-testid"?: string;
}

// The words of a mark, its state included, and its duration.
function MarkLabel({ mark }: { mark: Mark }) {
  return (
    <>
      {mark.word}
      {mark.state === undefined ? null : ` ${mark.state}`}
      {mark.since === undefined ? null : (
        <>
          {" "}
          <Duration since={mark.since} />
        </>
      )}
    </>
  );
}

// A mark of state. Its word and its state are also its attributes, which the sessions in Freelens read.
export function MarkView({ mark, tooltip, "data-testid": testId }: MarkViewProps) {
  return (
    <Badge
      className={`${styles.mark} ${styles[mark.tone]}`}
      data-tone={mark.tone}
      data-word={mark.word}
      data-state={mark.state ?? ""}
      data-testid={testId}
      expandable={false}
      label={<MarkLabel mark={mark} />}
      tooltip={tooltip}
    />
  );
}

// A mark in the words of a tooltip: its word, its state, since when, for how long, and why an activity is Unknown when
// the model says it (SPEC-0028, P9).
export function MarkLine({ mark }: { mark: Mark }) {
  return (
    <div>
      {mark.word}
      {mark.state === undefined ? null : ` ${mark.state}`}
      {mark.why === undefined ? null : `: ${mark.why}`}
      {mark.since === undefined ? null : (
        <>
          {", for "}
          <Duration since={mark.since} />
          {", since "}
          <Instant since={mark.since} />
        </>
      )}
    </div>
  );
}

// The health in the words of a tooltip: its mark, then each cause of stale with when it began (SPEC-0004, P12); nothing
// for an object with no health.
export function HealthLines({ cell }: { cell: HealthCell }) {
  if (cell.mark === undefined) return null;
  return (
    <>
      <MarkLine mark={cell.mark} />
      {cell.stale.map((cause) => (
        <div key={cause.cause}>
          {`Stale: ${cause.cause}`}
          {cause.detail === undefined ? null : `, ${cause.detail}`}
          {cause.since === undefined ? null : (
            <>
              {", since "}
              <Instant since={cause.since} />
            </>
          )}
          <ReadOnce at={cause.readOnce} />
          <TopologiesHeld held={cause.topologiesHeld} />
        </div>
      ))}
    </>
  );
}

export interface MarksCellProps {
  children: ReactNode;
  // The whole content of the cell, in words.
  tooltip: ReactNode;
  // A class of the view that holds the cell, beside the class of a cell of marks.
  className?: string;
  "data-testid"?: string;
}

// The marks of a cell, side by side on one line, in a flat badge of the host that keeps its line, cuts what does not
// fit with an ellipsis and never expands on a click, with the whole content of the cell in its tooltip.
export function MarksCell({ children, tooltip, className, "data-testid": testId }: MarksCellProps) {
  return (
    <Badge
      className={className === undefined ? styles.cell : `${styles.cell} ${className}`}
      flat
      expandable={false}
      label={<>{children}</>}
      tooltip={<div className={styles.tooltip}>{tooltip}</div>}
      data-testid={testId}
    />
  );
}

// A note next to the marks of a cell, such as the count of the MachinePools of unknown health, with a class of the view
// that holds the cell, beside its own.
export function MarkNote({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={className === undefined ? styles.note : `${styles.note} ${className}`}>{children}</span>;
}

// The spinner of the host in a cell of marks, for a part of the cell that still waits for its inputs: a note of the
// cell, which stands apart from the parts next to it and at the middle of the line, as the other notes do.
export function MarkSpinner({ "data-testid": testId }: { "data-testid"?: string }) {
  return <Spinner className={styles.note} data-testid={testId} />;
}

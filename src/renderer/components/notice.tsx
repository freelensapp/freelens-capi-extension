/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// A notice of the reads of a page (SPEC-0004, P25, P34): what could not be read, or how the list is read, in words
// and on the page, never in a tooltip alone, with the message of each answer as the cluster wrote it, and the time of
// an event of the past through the date component of the host.

import { Renderer } from "@freelensapp/extensions";
import { TIME } from "../../common/views/read-state";
import styles from "./notice.module.scss";

import type { Notice } from "../../common/views/read-state";

const {
  Component: { Icon, LocaleDate },
} = Renderer;

export interface NoticeViewProps {
  notice: Notice;
  inPlaceOfRows?: boolean;
  // The test id of a notice shown again outside the notices of its page, as the details of a node of the tree show the
  // notice of a kind that the tree could not read, so that the one over the page keeps its own.
  testId?: string;
  // Whether the notice is a live region, with the role of a status, as every notice of a page is. A notice shown again
  // is not: the one of its page holds the same words, so that a change of what they say is announced once.
  live?: boolean;
}

// The title of a notice, with the time of its event where the title places it.
function NoticeTitle({ notice }: { notice: Notice }) {
  const [before, after] = notice.title.split(TIME);

  if (after === undefined) return <>{notice.title}</>;
  return (
    <>
      {before}
      {notice.at === undefined ? null : <LocaleDate date={new Date(notice.at)} />}
      {after}
    </>
  );
}

export function NoticeView({ notice, inPlaceOfRows = false, testId, live = true }: NoticeViewProps) {
  const classes = [styles.notice, notice.tone === "info" ? styles.info : "", inPlaceOfRows ? styles.inPlaceOfRows : ""];

  return (
    <div
      role={live ? "status" : undefined}
      className={classes.filter((name) => name !== "").join(" ")}
      data-testid={testId ?? `capi-notice-${notice.id.replace(/[^a-z0-9-]/gi, "-")}`}
    >
      <Icon material={notice.tone === "info" ? "info_outline" : "warning"} small />
      <div>
        <div className={styles.title}>
          <NoticeTitle notice={notice} />
        </div>
        {notice.messages.map((message, index) => (
          <p key={`message-${index}`} className={styles.message}>
            {message}
          </p>
        ))}
        {notice.lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </div>
  );
}

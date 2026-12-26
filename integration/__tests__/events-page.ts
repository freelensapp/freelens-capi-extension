/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the sessions do with the events in the frame of a cluster (SPEC-0017): read the section Events of a drawer of the
// extension with its first line, read the rows of the section of the host, and record the requests for Events. The
// session of the events, the restricted session and that of the Machines on the real project share it. Its name does not
// match `*.tests.ts`, so Vitest does not collect it as a session.

import { rendered, until } from "./tree-page";

import type { Frame, Locator, Page, Request, Response } from "playwright";

// The test ids of the section and of its parts (`src/renderer/details/events-section.tsx`).
export const EVENTS_IDS = {
  section: "capi-details-section-events",
  title: "capi-events-title",
  newestWarning: "capi-events-newest-warning",
  loading: "capi-events-loading",
  empty: "capi-events-empty",
  notice: "capi-events-notice",
  row: "capi-events-row",
  more: "capi-events-more",
} as const;

// A row of the section of the extension, with the text of each cell; `link` is the address of its reason, null for none.
export interface ReadEventRow {
  readonly type: string | null;
  readonly reason: string;
  readonly link: string | null;
  readonly message: string;
  readonly subObject: string | null;
  readonly source: string;
  readonly count: string;
  readonly lastSeen: string;
}

// The section once its read has ended: null for a part that it does not show.
export interface ReadEventsSection {
  readonly rows: readonly ReadEventRow[];
  readonly empty: string | null;
  readonly notice: string | null;
  // The words of the button under the rows, and its `aria-expanded`.
  readonly more: { readonly text: string; readonly expanded: string | null } | null;
  // The text of the first line of the drawer.
  readonly newestWarning: string | null;
}

// A row of the section of the host, whose type is a color alone (E1).
export interface HostEventRow {
  readonly reason: string;
  readonly message: string;
  readonly source: string;
  readonly count: string;
  readonly lastSeen: string;
}

// A request for the Events of the core group that the renderer sent, and how it ended.
export interface EventRequest {
  readonly method: string;
  readonly url: string;
  // The time at which Playwright reported it, in milliseconds since the epoch.
  readonly at: number;
  // The status of its answer, once one came.
  readonly status?: number;
  // Why it failed, in the words of Chromium, before its answer or after it: a watch ends so with its view, and so do some
  // of the lists that were answered.
  readonly failure?: string;
}

// Whether a request failed with no answer, as the list of a view that goes before the answer comes: it gave the view
// nothing. The read that Freelens dev starts, aborts and starts again (`React.StrictMode`) sends no such list: the first
// is aborted before it leaves, so the runs on a workstation saw none.
export function endedUnanswered({ status, failure }: EventRequest): boolean {
  return status === undefined && failure !== undefined;
}

// The section Events of a drawer of the extension.
export function eventsSectionOf(drawer: Locator): Locator {
  return drawer.getByTestId(EVENTS_IDS.section);
}

// Reads the section of a drawer once it shows no spinner, with the first line of the drawer, all in one evaluation: a
// watch that brings an event between two reads would give a state that the drawer never showed. The drawer keeps its
// element from an object to another, so a caller waits for the title of its object first; and one that waits for a
// change polls this read.
export async function readEventsSection(drawer: Locator): Promise<ReadEventsSection> {
  let read: ReadEventsSection | undefined;

  await until("the section Events of the drawer to show with no spinner", async () => {
    read = (await drawer.evaluate(readSection, EVENTS_IDS)) ?? undefined;
    return read !== undefined;
  });
  return read as ReadEventsSection;
}

// The section inside the element of a drawer, null while the drawer has none or while it loads. It runs in the frame,
// which is given it as its text: it reads nothing but its arguments and the document. A tooltip that shows is inside the
// cell that it is of, and is no text of it.
function readSection(drawer: Element, ids: typeof EVENTS_IDS): ReadEventsSection | null {
  const byId = (from: Element, id: string) => from.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const wordsOf = (element: Element | null, without = ""): string => {
    if (element === null) return "";

    const copy = element.cloneNode(true) as Element;

    for (const left of copy.querySelectorAll(`[role="tooltip"], [hidden]${without}`)) left.remove();
    return (copy.textContent ?? "").trim();
  };
  const orNull = (element: Element | null) => (element === null ? null : wordsOf(element));
  const section = byId(drawer, ids.section);

  if (section === null || byId(section, ids.loading) !== null) return null;

  const more = byId(section, ids.more);

  return {
    rows: [...section.querySelectorAll(`[data-testid="${ids.row}"]`)].map((row) => {
      const reason = byId(row, "capi-event-reason");
      const link = reason?.querySelector("a") ?? null;

      return {
        // The type and the reason share a cell: the type is what the cell says before the link.
        type: link === null ? null : wordsOf(reason, ", a") || null,
        reason: wordsOf(link ?? reason),
        link: link?.getAttribute("href") ?? null,
        message: wordsOf(byId(row, "capi-event-message"), ', [data-testid="capi-event-sub-object"]'),
        subObject: orNull(byId(row, "capi-event-sub-object")),
        source: wordsOf(byId(row, "capi-event-source")),
        count: wordsOf(byId(row, "capi-event-count")),
        lastSeen: wordsOf(byId(row, "capi-event-last-seen")),
      };
    }),
    empty: orNull(byId(section, ids.empty)),
    notice: orNull(byId(section, ids.notice)),
    more: more === null ? null : { text: wordsOf(more), expanded: more.getAttribute("aria-expanded") },
    newestWarning: orNull(byId(drawer, ids.newestWarning)),
  };
}

// Reads every row of the section Events of the details of the host, scrolled when the host draws them in a virtual list.
// The host draws a table of more than 20 rows in a virtual list, inside a window of that many
// (freelens:packages/core/src/renderer/components/events/kube-event-details.tsx:257, 270-272;
// freelens:packages/core/src/renderer/components/table/details-table-rows.ts:12, at v2.2.0). It gives none while the
// host has none yet, and what it has while its lists end: a caller polls it.
export async function readHostEventRows(frame: Frame): Promise<HostEventRow[]> {
  const content = frame.locator(".KubeObjectDetails .drawer-content").first();

  await content
    .locator(".DrawerTitle")
    .filter({ hasText: /^\s*Events\s*$/ })
    .first()
    .waitFor({ timeout: 60 * 1000 });

  const scroller = content.locator(`.VirtualList:has([data-testid^="${HOST_ROW}"]) > .list`);
  const seen = new Map<string, HostEventRow>();
  const keep = async () => {
    for (const { id, row } of await content.evaluate(readHostRows, HOST_ROW)) if (!seen.has(id)) seen.set(id, row);
  };

  if ((await scroller.count()) === 0) {
    await keep();
    return [...seen.values()];
  }
  await scroller.evaluate((list) => {
    list.scrollTop = 0;
  });
  for (;;) {
    await rendered(scroller);
    await keep();

    const moved = await scroller.evaluate((list) => {
      const before = list.scrollTop;

      list.scrollTop = before + list.clientHeight / 2;
      return list.scrollTop !== before;
    });

    if (!moved) break;
  }
  return [...seen.values()];
}

// The start of the test id of a row of the section of the host, which ends with the `uid` of its Event.
const HOST_ROW = "kube-event-details-row-";

// The rows of the section of the host that its details draw now, each with the `uid` of its Event, in the frame, as
// `readSection`. The source of an Event with no host ends with a space there.
function readHostRows(content: Element, prefix: string): { id: string; row: HostEventRow }[] {
  return [...content.querySelectorAll<HTMLElement>(`[data-testid^="${prefix}"]`)].map((row) => {
    const id = (row.dataset.testid ?? "").slice(prefix.length);
    const cell = (name: string) => {
      const copy = row
        .querySelector(`[data-testid="kube-event-details-${name}-${id}"]`)
        ?.cloneNode(true) as Element | null;

      for (const left of copy?.querySelectorAll('[role="tooltip"], [hidden]') ?? []) left.remove();
      return (copy?.textContent ?? "").trim();
    };

    return {
      id,
      row: {
        reason: cell("reason"),
        message: cell("message"),
        source: cell("source"),
        count: cell("count"),
        lastSeen: cell("last-seen"),
      },
    };
  });
}

// The list and the watch of the Events of the core group, in a namespace or over the whole cluster. The read of one
// Event, which the details of the host send for it, is neither.
const EVENTS_PATH = /\/api-kube\/api\/v1\/(?:namespaces\/[^/]+\/)?events$/;

// Records the requests for Events that the renderer sends, each with its answer and its failure, matched to it by its
// object, which `recordRequests` does not tell: Chromium tells some of the lists that were answered as failed too, once
// their view goes, and a list with a failure and no answer is another thing (`endedUnanswered`).
export function recordEventRequests(window: Page): { requests(): EventRequest[]; stop(): void } {
  const sent = new Map<Request, EventRequest>();
  const onRequest = (request: Request) => {
    const url = request.url();

    if (!URL.canParse(url) || !EVENTS_PATH.test(new URL(url).pathname)) return;
    sent.set(request, { method: request.method(), url, at: Date.now() });
  };
  const add = (request: Request, end: Pick<EventRequest, "status" | "failure">) => {
    const known = sent.get(request);

    if (known !== undefined) sent.set(request, { ...known, ...end });
  };
  const onResponse = (response: Response) => add(response.request(), { status: response.status() });
  const onFailure = (request: Request) => add(request, { failure: request.failure()?.errorText ?? "" });

  window.on("request", onRequest);
  window.on("response", onResponse);
  window.on("requestfailed", onFailure);
  return {
    requests: () => [...sent.values()],
    stop: () => {
      window.off("request", onRequest);
      window.off("response", onResponse);
      window.off("requestfailed", onFailure);
    },
  };
}

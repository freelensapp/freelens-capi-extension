/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the sessions decide of what they read of the events (SPEC-0017), as pure functions, which their unit test checks
// with no app. Each gives a line for every difference, none when all is as expected. Its name does not match
// `*.tests.ts`, so Vitest does not collect it as a session.

import { MESSAGE_NOT_SHOWN, nodeIdOf } from "./events-objects";

import type { EventSubjects, ExpectedEventRow } from "./events-objects";
import type { EventRequest, HostEventRow, ReadEventRow } from "./events-page";
import type { ReadRow } from "./tree-outline";

// The field selector of the read of the tree (P8), and that of the read of one object (P2).
export const WARNINGS_SELECTOR = "type=Warning";
export const selectorOf = (uid: string) => `involvedObject.uid=${uid}`;

// What the cell Events of a row of the tree says (P10): the warnings of its object, or None, and the count below it.
export interface ExpectedEventsCell {
  readonly id: string;
  readonly own: "Warning" | "None" | "N/A" | null;
  readonly below: number;
}

// The node that holds the workers of a Cluster, which is no object.
const WORKERS_NODE = "virtual:workers";

// The cells Events of the rows of the tree of the session that hold a Warning or count some, written by hand, with the
// events that the session writes at its start; then with the Warning that it adds about the MachineDeployment; then with
// the Warning of the KubeadmConfig deleted. `secondWorker` is the node of the Machine that owns that KubeadmConfig.
export function warningCells(
  subjects: EventSubjects,
  secondWorker: string,
  when: "first" | "added" | "deleted",
): ExpectedEventsCell[] {
  const cell = (id: string, own: ExpectedEventsCell["own"], below: number): ExpectedEventsCell => ({ id, own, below });
  const added = when !== "first";
  const deleted = when === "deleted";

  return [
    cell(nodeIdOf(subjects.cluster), "None", { first: 4, added: 5, deleted: 4 }[when]),
    cell(nodeIdOf(subjects.controlPlane), "Warning", 1),
    cell(nodeIdOf(subjects.controlPlaneMachine), "Warning", 0),
    cell(WORKERS_NODE, null, { first: 2, added: 3, deleted: 2 }[when]),
    cell(nodeIdOf(subjects.machineDeployment), added ? "Warning" : "None", deleted ? 1 : 2),
    cell(nodeIdOf(subjects.machineSet), "None", deleted ? 1 : 2),
    cell(nodeIdOf(subjects.worker), "Warning", 0),
    cell(secondWorker, "None", deleted ? 0 : 1),
    cell(nodeIdOf(subjects.kubeadmConfig), deleted ? "None" : "Warning", 0),
  ];
}

// The cells of every row of the tree of the session, by the identities of their nodes: those given, and, of the others,
// N/A on a node that is no object and None on an object, with no count (P10).
export function cellsOfRows(ids: readonly string[], warnings: readonly ExpectedEventsCell[]): ExpectedEventsCell[] {
  return ids.map(
    (id) =>
      warnings.find((cell) => cell.id === id) ?? {
        id,
        own: /^(?:virtual|entry):/.test(id) ? "N/A" : "None",
        below: 0,
      },
  );
}

// The rows of the section against those expected, in their order (P4).
// A row is told by the Event that its reason links to, and one with no link by its reason and its message.
export function eventRowProblems(rows: readonly ReadEventRow[], expected: readonly ExpectedEventRow[]): string[] {
  const linked = new Set(rows.map(eventOf));
  const nameOf = (row: ReadEventRow) =>
    eventOf(row) ??
    expected.find((each) => !linked.has(each.name) && each.reason === row.reason && each.message === row.message)?.name;
  const names = rows.map(nameOf);
  const problems: string[] = [];

  for (const { name, reason } of expected) if (!names.includes(name)) problems.push(`no row of ${name}, ${reason}`);
  rows.forEach((row, index) => {
    const name = names[index];
    const wanted = expected.find((each) => each.name === name);

    if (wanted === undefined || names.indexOf(name) !== index) {
      problems.push(`a row too many: ${name ?? "no link"}, ${row.reason}`);
      return;
    }
    if (eventOf(row) === undefined) problems.push(`${wanted.name}: the reason ${row.reason} is no link to its Event`);
    for (const cell of ["type", "reason", "message", "subObject", "source", "count"] as const) {
      if (row[cell] !== wanted[cell]) {
        problems.push(`${wanted.name}: ${cell} says ${row[cell] ?? "nothing"}, expected ${wanted[cell] ?? "nothing"}`);
      }
    }
    // Its form alone: its instant is that of the tooltip, which the session reads in one row.
    if (!DURATION.test(row.lastSeen)) problems.push(`${wanted.name}: Last seen says ${row.lastSeen}, no duration`);
  });

  const shown = names.filter((name, index) => names.indexOf(name) === index && expected.some((e) => e.name === name));
  const order = expected.map((each) => each.name).filter((name) => shown.includes(name));

  if (shown.join() !== order.join()) problems.push(`the order is ${shown.join(", ")}, expected ${order.join(", ")}`);
  return problems;
}

// A duration as the host writes one, such as `3m` or `3m12s`.
const DURATION = /^(?:\d+[smhdy])+$/;

// The name of the Event that the reason of a row links to, in the details of the host.
function eventOf(row: ReadEventRow): string | undefined {
  return row.link === null ? undefined : /\/events\/([^/&]+)(?:&|$)/.exec(decodeURIComponent(row.link))?.[1];
}

// The rows of the section against those of the host for the same object: the same events in the same order, but for the
// type, which the host says by a color, and the two messages that the extension does not show (P4; E1).
// The host has no rule for two events of one second: it keeps the order of the list of the API server, by their names,
// which is that of P4. The time last seen is not compared: two reads of a duration can differ by one unit.
export function hostRowProblems(rows: readonly ReadEventRow[], host: readonly HostEventRow[]): string[] {
  if (rows.length !== host.length) return [`the section has ${rows.length} rows, that of the host ${host.length}`];
  return rows.flatMap((row, index) => {
    const other = host[index];
    const where = `row ${index + 1}, ${row.reason}`;
    const problems: string[] = [];

    for (const cell of ["reason", "source", "count"] as const) {
      if (row[cell] !== other[cell])
        problems.push(`${where}: ${cell} says ${row[cell]}, that of the host ${other[cell]}`);
    }
    if (REASONS_NOT_SHOWN.includes(row.reason)) {
      // The message itself goes in no line of a report.
      if (row.message !== MESSAGE_NOT_SHOWN) problems.push(`${where}: the message is shown, or not said to be hidden`);
      if (other.message === MESSAGE_NOT_SHOWN || other.message === "")
        problems.push(`${where}: the host shows no message`);
    } else if (row.message !== other.message) {
      problems.push(`${where}: message says ${row.message}, that of the host ${other.message}`);
    }
    return problems;
  });
}

// The reasons whose message the extension does not show, whoever writes them (P4, E10).
const REASONS_NOT_SHOWN: readonly string[] = ["FailedInitialization", "FailedScaleUp"];

// The cells Events of the rows of a tree against those expected, by the identity of their nodes (P10).
// The cell says "Warning, 3m", its own word before the comma, then "2 below".
export function eventsCellProblems(rows: readonly ReadRow[], expected: readonly ExpectedEventsCell[]): string[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const known = new Set(expected.map((cell) => cell.id));

  return [
    ...rows.filter((row) => !known.has(row.id)).map((row) => `${row.id}: a row that is not expected`),
    ...expected.flatMap(({ id, own, below }) => {
      const row = byId.get(id);

      if (row === undefined) return [`${id}: no row`];

      const count = row.eventsBelow ?? "";
      const words = (
        row.events.endsWith(count) ? row.events.slice(0, row.events.length - count.length) : row.events
      ).trim();
      const [word, ...age] = words.split(", ");
      const wanted = below === 0 ? "" : `${below} below`;

      return [
        ...(word === (own ?? "")
          ? []
          : [`${id}: the cell Events says ${word || "nothing"}, expected ${own ?? "nothing"}`]),
        // Its age, on a Warning alone.
        ...(own !== "Warning" || word !== own || DURATION.test(age.join(", "))
          ? []
          : [`${id}: the cell Events says no age: ${words}`]),
        ...(count === wanted
          ? []
          : [`${id}: the cell Events counts ${count || "nothing"}, expected ${wanted || "nothing"}`]),
      ];
    }),
  ];
}

// How the requests of one view ended, for the words of a check: the status of the answer of each, or that it has none,
// and why it failed.
function endsOf(requests: readonly EventRequest[]): string {
  if (requests.length === 0) return "none was sent";
  return requests
    .map(({ status, failure }) => [status ?? "no answer", ...(failure === undefined ? [] : [failure])].join(", "))
    .join("; ");
}

// The requests for Events of one view against its one list and its one watch, each with its selector, in its namespace
// (P2, P8): the pages of a list count once, a list with no answer counts for none, since it gave its view nothing, and
// one that failed once its answer had come counts, as Chromium tells some lists whose view has gone.
export function eventRequestProblems(
  requests: readonly EventRequest[],
  { namespace, fieldSelector }: { readonly namespace: string; readonly fieldSelector: string },
): string[] {
  const problems: string[] = [];
  const lists: EventRequest[] = [];
  let watches = 0;

  for (const request of requests) {
    const { method, url } = request;
    const { pathname, searchParams } = new URL(url);
    const selector = searchParams.get("fieldSelector");
    const where = /\/namespaces\/([^/]+)\/events$/.exec(pathname)?.[1];

    if (method !== "GET") {
      problems.push(`a ${method} of the Events: ${url}`);
      continue;
    }
    if (where !== namespace) problems.push(`a read of the Events of ${where ?? "the whole cluster"}: ${url}`);
    if (selector !== fieldSelector) {
      problems.push(
        `a read of the Events with ${selector === null ? "no selector" : `the selector ${selector}`}: ${url}`,
      );
    }
    // One that is not the read of the view was told above, and counts for nothing below.
    if (where !== namespace || selector !== fieldSelector) continue;
    // A watch ends with the view, by an abort: it counts all the same.
    if (searchParams.has("watch")) watches += 1;
    else if (!searchParams.has("continue")) lists.push(request);
  }

  const answered = lists.filter(({ status }) => status !== undefined).length;

  if (answered !== 1) problems.push(`${answered} lists with an answer, expected one: ${endsOf(lists)}`);
  if (watches !== 1) problems.push(`${watches} watches, expected one`);
  return problems;
}

// The requests for Events of the views that are open together, as a drawer over the tree, against the one list and the
// one watch of each, told apart by their selectors (P2, P8); a request with the selector of none of them is a problem.
export function eventRequestProblemsOfViews(
  requests: readonly EventRequest[],
  { namespace, fieldSelectors }: { readonly namespace: string; readonly fieldSelectors: readonly string[] },
): string[] {
  const selected = requests.map((request) => ({
    request,
    selector: new URL(request.url).searchParams.get("fieldSelector"),
  }));

  return [
    ...selected
      .filter(({ selector }) => selector === null || !fieldSelectors.includes(selector))
      .map(({ request }) => `a request for Events of no view that is open: ${request.method} ${request.url}`),
    ...fieldSelectors.flatMap((fieldSelector) =>
      eventRequestProblems(
        selected.filter(({ selector }) => selector === fieldSelector).map(({ request }) => request),
        { namespace, fieldSelector },
      ).map((problem) => `${fieldSelector}: ${problem}`),
    ),
  ];
}

// @vitest-environment jsdom

// What the sessions read of the events and what they decide of it (SPEC-0017, "Tests", "In Freelens, on the
// definitions"), with no app: each check says nothing of what is expected and a line for each difference; the cells of
// the tree that the session expects, written by hand, against what the code of the tree gives the same Events; the
// reader of the section, on the section that the extension draws; the reader of the section of the host, on elements
// written here from its source, `kube-event-details.tsx` at v2.2.0; and the recorder of the requests, on a page of the
// test.

import { act, cleanup, render } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  cellsOfRows,
  eventRequestProblems,
  eventRequestProblemsOfViews,
  eventRowProblems,
  eventsCellProblems,
  hostRowProblems,
  selectorOf,
  WARNINGS_SELECTOR,
  warningCells,
} from "../integration/__tests__/events-checks";
import {
  addedWarning,
  controlPlaneOpens,
  EVENTS_NAMESPACE,
  eventSubjects,
  MESSAGE_NOT_SHOWN,
  nodeIdOf,
  plannedEvents,
  sessionObjects,
} from "../integration/__tests__/events-objects";
import {
  endedUnanswered,
  readEventsSection,
  readHostEventRows,
  recordEventRequests,
} from "../integration/__tests__/events-page";
import { movedTo } from "../integration/__tests__/large-cluster";
import { warningsByUid } from "../src/common/views/events";
import { eventsBelowOf, hasWarning } from "../src/common/views/tree-events";
import { ObjectEvents } from "../src/renderer/details/events-section";
import { templateDoorOf } from "../src/renderer/details/template-door";
import { fixtureSet } from "./fixture-sets";
import { host } from "./freelens-extensions";
import { readRows } from "./tree-read-rows";

import type { Frame, Locator, Page } from "playwright";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { ExpectedEventRow, SubjectId } from "../integration/__tests__/events-objects";
import type { EventRequest, HostEventRow, ReadEventRow } from "../integration/__tests__/events-page";
import type { ReadRow } from "../integration/__tests__/tree-outline";
import type { KubeObjectData } from "../src/common/status/index";

const NOW = Date.parse("2026-12-26T10:00:00Z");
const objects = movedTo(
  sessionObjects(fixtureSet("healthy"), fixtureSet("machine-pool-without-machines"), fixtureSet("no-status")),
  EVENTS_NAMESPACE,
).map((object, index) => ({ ...object, metadata: { ...object.metadata, uid: `uid-${index}` } }));
const subjects = eventSubjects(objects);
const { events, rows } = plannedEvents(subjects, NOW);

// A row of the section that shows what is expected.
function readOf(row: ExpectedEventRow): ReadEventRow {
  const { type, reason, message, subObject, source, count, name } = row;
  const link = `?kube-details=${encodeURIComponent(`/api/v1/namespaces/${EVENTS_NAMESPACE}/events/${name}`)}&details=x`;

  return { type, reason, message, subObject, source, count, link, lastSeen: "3m12s" };
}

describe("the button of the KubeadmControlPlaneTemplate that the session clicks", () => {
  it("says what the extension gives to that of the control plane made from it and to that of its class (SPEC-0011, P13)", () => {
    const { kind, namespace, name } = subjects.controlPlaneTemplate;

    expect(controlPlaneOpens(subjects.controlPlaneTemplate)).toBe(
      templateDoorOf(() => {}, { group: "controlplane.cluster.x-k8s.io", kind, namespace, name }).opens,
    );
  });
});

describe("the check of the rows of the section", () => {
  const expected = rows.controlPlaneMachine;
  const [first, second] = expected.map(readOf);

  it("says nothing of the rows of every object as they are expected", () => {
    for (const id of Object.keys(rows) as SubjectId[])
      expect(eventRowProblems(rows[id].map(readOf), rows[id])).toEqual([]);
  });

  it.each<[string, ReadEventRow[], string[]]>([
    ["a missing row", [second], ["no row of capi-events-control-plane-machine-2, SuccessfulDrainNode"]],
    [
      "a row too many",
      [first, second, readOf(rows.worker[0])],
      ["a row too many: capi-events-worker-2, FailedDrainNode"],
    ],
    [
      "a row twice",
      [first, first, second],
      ["a row too many: capi-events-control-plane-machine-2, SuccessfulDrainNode"],
    ],
    [
      "another order",
      [second, first],
      [
        "the order is capi-events-control-plane-machine-1, capi-events-control-plane-machine-2, expected capi-events-control-plane-machine-2, capi-events-control-plane-machine-1",
      ],
    ],
    [
      "another type",
      [{ ...first, type: "Warning" }, second],
      ["capi-events-control-plane-machine-2: type says Warning, expected nothing"],
    ],
    [
      "another reason",
      [{ ...first, reason: "Other" }, second],
      ["capi-events-control-plane-machine-2: reason says Other, expected SuccessfulDrainNode"],
    ],
    [
      "another message",
      [{ ...first, message: "other" }, second],
      ["capi-events-control-plane-machine-2: message says other, expected made-up message: the Node was drained"],
    ],
    [
      "no sub-object",
      [first, { ...second, subObject: null }],
      ["capi-events-control-plane-machine-1: subObject says nothing, expected Sub-object: spec.providerID"],
    ],
    [
      "another source",
      [first, { ...second, source: "other" }],
      ["capi-events-control-plane-machine-1: source says other, expected machine-controller"],
    ],
    [
      "another count",
      [{ ...first, count: "4" }, second],
      ["capi-events-control-plane-machine-2: count says 4, expected 3"],
    ],
    [
      "a reason that is no link",
      [{ ...first, link: null }, second],
      ["capi-events-control-plane-machine-2: the reason SuccessfulDrainNode is no link to its Event"],
    ],
    [
      "no time",
      [first, { ...second, lastSeen: "N/A" }],
      ["capi-events-control-plane-machine-1: Last seen says N/A, no duration"],
    ],
  ])("says so of %s", (_case, read, problems) => {
    expect(eventRowProblems(read, expected)).toEqual(problems);
  });
});

describe("the check of the rows of the section against those of the host", () => {
  const read = rows.controlPlane.map(readOf);
  const ofHost = read.map(
    ({ reason, message, source, count }, index): HostEventRow => ({
      ...{ reason, source, count, lastSeen: "3m" },
      message: index === 0 ? "the message as it was written" : message,
    }),
  );
  const changed = (index: number, change: Partial<HostEventRow>) =>
    ofHost.map((row, at) => (at === index ? { ...row, ...change } : row));

  it("says nothing of the same events, the message that the extension does not show apart", () => {
    expect(hostRowProblems(read, ofHost)).toEqual([]);
    expect(hostRowProblems([], [])).toEqual([]);
  });

  it.each<[string, HostEventRow[], string[]]>([
    ["a row that the host has not", ofHost.slice(1), ["the section has 4 rows, that of the host 3"]],
    [
      "another reason",
      changed(1, { reason: "Other" }),
      ["row 2, ControlPlaneUnhealthy: reason says ControlPlaneUnhealthy, that of the host Other"],
    ],
    [
      "another source",
      changed(1, { source: "other" }),
      ["row 2, ControlPlaneUnhealthy: source says kubeadm-control-plane-controller, that of the host other"],
    ],
    ["another count", changed(1, { count: "2" }), ["row 2, ControlPlaneUnhealthy: count says 1, that of the host 2"]],
    [
      "another message",
      changed(1, { message: "other" }),
      [
        "row 2, ControlPlaneUnhealthy: message says made-up message: the API server does not answer, that of the host other",
      ],
    ],
    [
      "a host that shows no message of FailedScaleUp",
      changed(0, { message: "" }),
      ["row 1, FailedScaleUp: the host shows no message"],
    ],
  ])("says so of %s", (_case, given, problems) => {
    expect(hostRowProblems(read, given)).toEqual(problems);
  });

  // No Event of the session has the second reason, whose message the extension does not show either.
  it.each(["FailedScaleUp", "FailedInitialization"])("says nothing of a message of %s that is not shown", (reason) => {
    const named = <Row extends { reason: string }>(given: readonly Row[]) =>
      given.map((row, index) => (index === 0 ? { ...row, reason } : row));

    expect(hostRowProblems(named(read), named(ofHost))).toEqual([]);
  });

  it("says so, and does not repeat it, when the extension shows the message of FailedScaleUp", () => {
    const shown = read.map((row, index) => (index === 0 ? { ...row, message: ofHost[0].message } : row));

    expect(hostRowProblems(shown, ofHost)).toEqual([
      "row 1, FailedScaleUp: the message is shown, or not said to be hidden",
    ]);
  });
});

describe("the check of the cells Events of the tree", () => {
  const cell = (id: string, text: string, below: string | null = null) =>
    ({ id, events: `${text}${below ?? ""}`, eventsBelow: below }) as ReadRow;
  const expected = [
    { id: "a", own: "Warning", below: 2 },
    { id: "b", own: null, below: 1 },
    { id: "c", own: "None", below: 0 },
  ] as const;
  const right = [cell("a", "Warning, 3m", "2 below"), cell("b", "", "1 below"), cell("c", "None")];

  it("says nothing of the cells as they are expected", () => {
    expect(eventsCellProblems(right, expected)).toEqual([]);
  });

  it.each<[string, number, ReadRow, string[]]>([
    ["another word", 2, cell("c", "Warning, 3m"), ["c: the cell Events says Warning, expected None"]],
    ["no word", 0, cell("a", "", "2 below"), ["a: the cell Events says nothing, expected Warning"]],
    ["a word where there is none", 1, cell("b", "N/A", "1 below"), ["b: the cell Events says N/A, expected nothing"]],
    ["a Warning with no age", 0, cell("a", "Warning", "2 below"), ["a: the cell Events says no age: Warning"]],
    ["another count", 0, cell("a", "Warning, 3m", "3 below"), ["a: the cell Events counts 3 below, expected 2 below"]],
    ["no count", 0, cell("a", "Warning, 3m"), ["a: the cell Events counts nothing, expected 2 below"]],
    [
      "a count where there is none",
      2,
      cell("c", "None", "1 below"),
      ["c: the cell Events counts 1 below, expected nothing"],
    ],
    ["another row", 2, cell("d", "None"), ["d: a row that is not expected", "c: no row"]],
  ])("says so of %s", (_case, at, row, problems) => {
    expect(
      eventsCellProblems(
        right.map((each, index) => (index === at ? row : each)),
        expected,
      ),
    ).toEqual(problems);
  });

  const { tree, rows: ofTree } = readRows("healthy", { objects: objects as unknown as KubeObjectData[] });
  const ids = ofTree.map((row) => row.id);
  // The cells that the code of the tree gives the events that the cluster holds.
  const cellsOfTree = (held: readonly KubeObject[]) => {
    const read = { state: "read", byUid: warningsByUid(held as unknown as KubeObjectData[]) } as const;
    const below = eventsBelowOf(tree, read);

    return ofTree.map((row) => {
      const node = tree.nodes.get(row.id);
      const count = below.get(row.id)?.count ?? 0;

      if (node === undefined) throw new Error(`No node ${row.id}`);
      if (node.form === "virtual") return { id: row.id, own: count > 0 ? null : "N/A", below: count };
      return {
        ...{ id: row.id, below: count },
        own: node.form === "object" ? (hasWarning(tree, node, read) ? "Warning" : "None") : "N/A",
      };
    });
  };

  it("has the cells that the code of the tree gives the events of the session, at its start, with the Warning that comes and with the one that goes", () => {
    const [owner] = objects.find((each) => each.metadata.uid === subjects.kubeadmConfig.uid)?.metadata
      .ownerReferences as { name: string }[];
    const added = addedWarning(subjects.machineDeployment, NOW);
    const violation = rows.kubeadmConfig[0].name;

    for (const [when, held] of [
      ["first", events],
      ["added", [...events, added]],
      ["deleted", [...events, added].filter((event) => event.metadata.name !== violation)],
    ] as const) {
      const warnings = warningCells(subjects, nodeIdOf({ ...subjects.worker, name: owner.name }), when);

      expect(cellsOfRows(ids, warnings), when).toEqual(cellsOfTree(held));
      expect(ids, when).toEqual(expect.arrayContaining(warnings.map((each) => each.id)));
    }
  });

  it.each(["machinePool", "ipAddressClaim"] as const)(
    "has nothing of the Warning about the %s, which is of another Cluster of the namespace (P9)",
    (id) => {
      const others = events.filter((event) => (event.involvedObject as { uid: string }).uid !== subjects[id].uid);

      expect(others).toHaveLength(events.length - 1);
      expect(ids).not.toContain(nodeIdOf(subjects[id]));
      expect(cellsOfTree(events)).toEqual(cellsOfTree(others));
    },
  );

  it("has a cell that a tree which knew an object by its kind and its name, and not by its uid, would not give (P3, P9)", () => {
    const named = (each: { kind: string; name: string }) => `${each.kind}/${each.name}`;
    const uids = new Map(Object.values(subjects).map((subject) => [named(subject), subject.uid]));
    const byName = events.map((event) => {
      const involved = event.involvedObject as { kind: string; name: string; uid: string };

      return { ...event, involvedObject: { ...involved, uid: uids.get(named(involved)) ?? involved.uid } };
    });
    const quiet = nodeIdOf(subjects.quietKubeadmConfig);
    const cellOfQuiet = (held: readonly KubeObject[]) => cellsOfTree(held).find((each) => each.id === quiet)?.own;

    expect(cellOfQuiet(events)).toBe("None");
    expect(cellOfQuiet(byName)).toBe("Warning");
  });
});

const EVENTS_URL = `https://cluster.renderer.freelens.app:1/api-kube/api/v1/namespaces/${EVENTS_NAMESPACE}/events`;

describe("the check of the requests for Events of a view", () => {
  const read = { namespace: EVENTS_NAMESPACE, fieldSelector: selectorOf("uid-1") };
  const selector = `fieldSelector=${encodeURIComponent(read.fieldSelector)}`;
  const sent = (url: string, change: Partial<EventRequest> = {}): EventRequest => ({
    ...{ method: "GET", url, at: 0, status: 200 },
    ...change,
  });
  const list = sent(`${EVENTS_URL}?${selector}&limit=500`);
  const page = sent(`${EVENTS_URL}?${selector}&limit=500&continue=next`);
  const watch = sent(`${EVENTS_URL}?${selector}&watch=1&resourceVersion=1`);
  const failure = "net::ERR_ABORTED";
  const unanswered = sent(list.url, { status: undefined, failure });
  const elsewhere = `https://cluster.renderer.freelens.app:1/api-kube/api/v1/namespaces/default/events?${selector}`;
  const everywhere = `https://cluster.renderer.freelens.app:1/api-kube/api/v1/events?${selector}`;

  it("says nothing of one list and one watch, a list with no answer, the pages of a list and the end of either apart", () => {
    expect(eventRequestProblems([list, watch], read)).toEqual([]);
    expect(eventRequestProblems([unanswered, list, page, { ...watch, failure }], read)).toEqual([]);
    // One that failed once its answer had come was answered.
    expect(eventRequestProblems([unanswered, { ...list, failure }, watch], read)).toEqual([]);
    expect(selectorOf("uid-1")).toBe("involvedObject.uid=uid-1");
    expect(WARNINGS_SELECTOR).toBe("type=Warning");
  });

  it.each<[string, EventRequest[], string[]]>([
    [
      "a list with no answer",
      [unanswered, sent(list.url, { status: undefined }), watch],
      ["0 lists with an answer, expected one: no answer, net::ERR_ABORTED; no answer"],
    ],
    [
      "two lists",
      [unanswered, list, { ...list, failure }, watch],
      ["2 lists with an answer, expected one: no answer, net::ERR_ABORTED; 200; 200, net::ERR_ABORTED"],
    ],
    ["no watch", [list], ["0 watches, expected one"]],
    ["two watches", [list, watch, watch], ["2 watches, expected one"]],
    [
      "a list with no selector",
      [list, watch, sent(EVENTS_URL)],
      [`a read of the Events with no selector: ${EVENTS_URL}`],
    ],
    [
      "a watch with another selector",
      [list, sent(`${EVENTS_URL}?watch=1&fieldSelector=other`)],
      [
        `a read of the Events with the selector other: ${EVENTS_URL}?watch=1&fieldSelector=other`,
        "0 watches, expected one",
      ],
    ],
    ["a read of another namespace", [list, watch, sent(elsewhere)], [`a read of the Events of default: ${elsewhere}`]],
    [
      "a read of the whole cluster",
      [list, watch, sent(everywhere)],
      [`a read of the Events of the whole cluster: ${everywhere}`],
    ],
    ["a write", [list, watch, sent(EVENTS_URL, { method: "POST" })], [`a POST of the Events: ${EVENTS_URL}`]],
  ])("says so of %s", (_case, requests, problems) => {
    expect(eventRequestProblems(requests, read)).toEqual(problems);
  });

  describe("that is open over the tree", () => {
    const views = { namespace: EVENTS_NAMESPACE, fieldSelectors: [WARNINGS_SELECTOR, read.fieldSelector] };
    const ofTree = [
      sent(`${EVENTS_URL}?fieldSelector=type%3DWarning&limit=500`),
      sent(`${EVENTS_URL}?fieldSelector=type%3DWarning&watch=1`),
    ];

    it("says nothing of one list and one watch for each of the two", () => {
      expect(eventRequestProblemsOfViews([ofTree[0], list, ofTree[1], watch], views)).toEqual([]);
    });

    it.each<[string, EventRequest[], string[]]>([
      [
        "a drawer that reads nothing",
        ofTree,
        [
          "involvedObject.uid=uid-1: 0 lists with an answer, expected one: none was sent",
          "involvedObject.uid=uid-1: 0 watches, expected one",
        ],
      ],
      [
        "a tree that lists again",
        [...ofTree, ofTree[0], list, watch],
        ["type=Warning: 2 lists with an answer, expected one: 200; 200"],
      ],
      [
        "a list with no selector",
        [...ofTree, list, watch, sent(EVENTS_URL)],
        [`a request for Events of no view that is open: GET ${EVENTS_URL}`],
      ],
      [
        "a watch of another object",
        [...ofTree, list, watch, sent(`${EVENTS_URL}?watch=1&fieldSelector=other`)],
        [`a request for Events of no view that is open: GET ${EVENTS_URL}?watch=1&fieldSelector=other`],
      ],
    ])("says so of %s", (_case, requests, problems) => {
      expect(eventRequestProblemsOfViews(requests, views)).toEqual(problems);
    });
  });
});

describe("the recorder of the requests for Events", () => {
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const window = {
    on: (name: string, listener: (event: unknown) => void) => {
      listeners.set(name, (listeners.get(name) ?? new Set()).add(listener));
    },
    off: (name: string, listener: (event: unknown) => void) => listeners.get(name)?.delete(listener),
  } as unknown as Page;
  const emit = (name: string, event: unknown) => {
    for (const listener of listeners.get(name) ?? []) listener(event);
  };
  const requestOf = (url: string, method = "GET") => ({
    ...{ method: () => method, url: () => url },
    failure: () => ({ errorText: "net::ERR_ABORTED" }),
  });
  const answer = (request: unknown, status: number) =>
    emit("response", { request: () => request, status: () => status });

  it("keeps the reads of the Events of a namespace and of the whole cluster, each with its answer and its failure, by its object, and stops", () => {
    const recorder = recordEventRequests(window);
    const everywhere = EVENTS_URL.replace(`/namespaces/${EVENTS_NAMESPACE}`, "");
    // Three of one address: one aborted, one answered, one aborted once it was answered.
    const [aborted, answered, both] = [1, 2, 3].map(() => requestOf(`${EVENTS_URL}?limit=500`));
    const others = [
      `${EVENTS_URL}/capi-events-worker-1`,
      EVENTS_URL.replace("/api/v1/", "/apis/events.k8s.io/v1/"),
      EVENTS_URL.replace(/events$/, "pods"),
      "data:,events",
    ].map((url) => requestOf(url));

    for (const request of [aborted, answered, both, requestOf(everywhere, "POST"), ...others]) emit("request", request);
    for (const request of [answered, both, ...others]) answer(request, 200);
    for (const request of [aborted, both, ...others]) emit("requestfailed", request);
    expect(recorder.requests().map(({ method, url, status, failure }) => [method, url, status, failure])).toEqual([
      ["GET", `${EVENTS_URL}?limit=500`, undefined, "net::ERR_ABORTED"],
      ["GET", `${EVENTS_URL}?limit=500`, 200, undefined],
      ["GET", `${EVENTS_URL}?limit=500`, 200, "net::ERR_ABORTED"],
      ["POST", everywhere, undefined, undefined],
    ]);
    expect(recorder.requests().map(endedUnanswered)).toEqual([true, false, false, false]);
    recorder.stop();
    emit("request", requestOf(EVENTS_URL));
    expect(recorder.requests()).toHaveLength(4);
    expect([...listeners.values()].every((each) => each.size === 0)).toBe(true);
  });
});

// A locator of the test around an element of the document: what the readers do with one.
function locatorOf(element: Element): Locator {
  return {
    evaluate: async (read: (on: Element, with_: unknown) => unknown, with_: unknown) => read(element, with_),
  } as unknown as Locator;
}

describe("the reader of the section Events of a drawer", () => {
  beforeEach(() => host.reset());
  afterEach(cleanup);

  // The drawer of an object of the session, on the Events that the cluster holds, as the host gives them.
  function drawerOf(id: SubjectId): Element {
    const object = objects.find((each) => each.metadata.uid === subjects[id].uid) as unknown as KubeObjectData;
    const items = events.map((event: KubeObject) => ({
      ...event,
      metadata: {
        ...event.metadata,
        uid: `uid-of-${event.metadata.name}`,
        selfLink: `/api/v1/namespaces/${EVENTS_NAMESPACE}/events/${event.metadata.name}`,
      },
    }));

    host.cluster.set("/api/v1/events", { items, failures: [] });
    return render(createElement(ObjectEvents, { object, children: createElement("p", null, "The sections") }))
      .container;
  }

  // The stub writes a duration as its time, where the host writes a duration.
  const withDurations = (read: readonly ReadEventRow[]) => read.map((row) => ({ ...row, lastSeen: "3m" }));

  it.each<[SubjectId, number]>([
    ["worker", 2],
    ["controlPlaneMachine", 2],
    ["controlPlane", 4],
    ["cluster", 3],
    ["machineSet", 20],
    ["kubeadmConfig", 1],
  ])("reads the rows of the %s that the section draws, once its spinner is gone", async (id, count) => {
    const drawer = drawerOf(id);

    // The section shows its spinner until its list ends.
    expect(drawer.querySelector('[data-testid="capi-events-loading"]')).not.toBeNull();

    const read = await act(() => readEventsSection(locatorOf(drawer)));

    expect(read.rows).toHaveLength(count);
    expect(eventRowProblems(withDurations(read.rows), rows[id].slice(0, 20))).toEqual([]);
    expect(read.rows.map((row) => Date.parse(row.lastSeen))).toEqual(rows[id].slice(0, 20).map((row) => row.lastSeen));
    expect([read.empty, read.notice]).toEqual([null, null]);
    expect(read.more).toEqual(id === "machineSet" ? { text: "Show all 25 events", expanded: "false" } : null);
  });

  it("reads the line of the newest Warning, and the words of a section with none", async () => {
    // Drawn before the read, and not inside the same `act`, which would draw nothing until the read ends.
    const drawer = drawerOf("controlPlane");
    const warned = await act(() => readEventsSection(locatorOf(drawer)));

    expect(warned.newestWarning).toMatch(/^Newest warning: FailedScaleUp, 2026/);
    expect(warned.rows[0].message).toBe(MESSAGE_NOT_SHOWN);
    cleanup();

    const other = drawerOf("quietKubeadmConfig");
    const quiet = await act(() => readEventsSection(locatorOf(other)));

    expect(quiet).toEqual({
      ...{ rows: [], notice: null, more: null, newestWarning: null },
      empty: "No events. Cluster API writes none about this kind; another controller may.",
    });
  });
});

describe("the reader of the section Events of the details of the host", () => {
  // The rows of the host with the test ids of `renderRow`, a tooltip shown in one.
  const rowOf = (id: string) => `
    <div class="TableRow" data-testid="kube-event-details-row-${id}">
      <div class="TableCell"><div data-testid="kube-event-details-reason-${id}">Reason ${id}</div></div>
      <div class="TableCell"><div data-testid="kube-event-details-message-${id}">Message ${id}<div role="tooltip">Tip</div></div></div>
      <div class="TableCell"><div data-testid="kube-event-details-source-${id}">controller </div></div>
      <div class="TableCell" data-testid="kube-event-details-count-${id}">2</div>
      <div class="TableCell"><div data-testid="kube-event-details-last-seen-${id}">3m</div></div>
    </div>`;
  const readOfHost = (id: string): HostEventRow => ({
    ...{ reason: `Reason ${id}`, message: `Message ${id}`, source: "controller", count: "2", lastSeen: "3m" },
  });

  // The frame of a cluster whose details of the host hold this, with the virtual list that it has, which draws the rows
  // of its window alone as it scrolls.
  function frameOf(content: Element, list?: Element): Frame {
    const title = { filter: () => title, first: () => title, waitFor: async () => undefined };
    const scroller = {
      count: async () => (list === undefined ? 0 : 1),
      evaluate: async (read: (on: Element | undefined) => unknown) => read(list),
    };
    const scope = {
      ...locatorOf(content),
      first: () => scope,
      locator: (selector: string) => (selector === ".DrawerTitle" ? title : scroller),
    };

    return { locator: () => scope } as unknown as Frame;
  }

  it("reads every row of a table that is drawn whole, with no tooltip", async () => {
    const content = document.createElement("div");

    content.innerHTML = `${rowOf("a")}${rowOf("b")}`;
    expect(await readHostEventRows(frameOf(content))).toEqual([readOfHost("a"), readOfHost("b")]);
    expect(await readHostEventRows(frameOf(document.createElement("div")))).toEqual([]);
  });

  it("reads every row of a virtual list, in their order, once each, from its top to its end", async () => {
    const content = document.createElement("div");
    const list = document.createElement("div");
    const ids = Array.from({ length: 25 }, (_, index) => `event-${index}`);
    // A window of 20 rows of 33 px, which jsdom does not lay out.
    const height = 20 * 33;
    let top = 100;
    const draw = () => {
      const first = Math.floor(top / 33);

      list.innerHTML = ids
        .slice(first, first + 20)
        .map(rowOf)
        .join("");
    };

    Object.defineProperty(list, "clientHeight", { value: height });
    Object.defineProperty(list, "scrollTop", {
      get: () => top,
      set: (to: number) => {
        top = Math.max(0, Math.min(to, ids.length * 33 - height));
        draw();
      },
    });
    content.append(list);
    draw();

    expect(await readHostEventRows(frameOf(content, list))).toEqual(ids.map(readOfHost));
  });
});

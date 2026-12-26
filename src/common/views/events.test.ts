import { describe, expect, it } from "vitest";
import {
  emptyWords,
  eventRowsOf,
  eventsStateOf,
  isAbout,
  NEWEST_EVENTS,
  newestWarningOf,
  warningsByUid,
} from "./events";
import { EVENTS_PERMISSION, NO_READS, reduceReads } from "./read-state";

import type { KubeObjectData } from "../status/index";
import type { EventRow } from "./events";
import type { ReadEvent, ReadFailure, ReadsState } from "./read-state";

// The cases of SPEC-0017, "Tests", "Unit", `events.test.ts` (P3, P4, P6): what a row says of an Event, by the order of
// the host (E5), which events are about an object, the order of the rows and the newest Warning, and the state and the
// words of the section; and the warnings of each object, which the tree of a Cluster shows (P9, P10). The events are
// made up, in the two shapes that the core group returns.

type Fields = Record<string, unknown>;

const UID = "0c1d6c8e-6d0b-4e0e-9a51-3f7f3f1d2a10";

const FIRST = "2026-12-25T09:00:00Z";
const LAST = "2026-12-25T09:30:00Z";
const OBSERVED = "2026-12-25T09:45:00.123456Z";
const AT = "2026-12-25T08:00:00.654321Z";

// An Event about the object with the uid above, with the fields of the case over the ones that every case needs. A
// field given as undefined is one that the Event does not hold.
function event(fields: Fields = {}, name = "demo-md-0-abcde.1", metadata: Fields = {}): KubeObjectData {
  return {
    apiVersion: "v1",
    kind: "Event",
    metadata: {
      name,
      namespace: "demo",
      uid: `uid-of-${name}`,
      selfLink: `/api/v1/namespaces/demo/events/${name}`,
      ...metadata,
    },
    involvedObject: {
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Machine",
      name: "demo-md-0-abcde",
      namespace: "demo",
      uid: UID,
    },
    type: "Normal",
    reason: "SuccessfulSetNodeRef",
    message: "demo-md-0-abcde",
    source: { component: "machine-controller" },
    count: 1,
    firstTimestamp: FIRST,
    lastTimestamp: LAST,
    eventTime: null,
    ...fields,
  } as unknown as KubeObjectData;
}

function rowOf(fields: Fields, metadata: Fields = {}): EventRow {
  const [row, ...others] = eventRowsOf([event(fields, "demo-md-0-abcde.1", metadata)], UID);

  expect(others).toEqual([]);
  return row;
}

describe("the last time seen (E5)", () => {
  // Every later step of the order is present in each case, so that a case fails when its step is not read first.
  it.each([
    ["the time of the series", { series: { count: 3, lastObservedTime: OBSERVED } }, OBSERVED],
    ["the last time, with no series", {}, LAST],
    ["the last time, with a series that has no time", { series: { count: 3, lastObservedTime: "" } }, LAST],
    ["the first time, with an empty last time", { lastTimestamp: "" }, FIRST],
    ["the first time, with a last time that is null", { lastTimestamp: null }, FIRST],
    ["the time of the event, with neither", { lastTimestamp: null, firstTimestamp: "" }, AT],
  ])("is %s", (_name, fields, text) => {
    expect(rowOf({ eventTime: AT, ...fields }).lastSeen).toEqual({ state: "written", text });
  });

  it("is none for an event with no time at all", () => {
    expect(rowOf({ lastTimestamp: null, firstTimestamp: null }).lastSeen).toBeUndefined();
  });

  it("is N/A for a time that is not valid, and never the time after it in the order", () => {
    expect(rowOf({ lastTimestamp: "2026-02-30T09:30:00Z" }).lastSeen).toEqual({ state: "unavailable" });
  });
});

describe("the count (E5)", () => {
  it.each([
    ["the count of the series", { series: { count: 7 }, count: 2 }, 7],
    ["the count, with no series", { count: 2 }, 2],
    ["the count, with a series that counts 0", { series: { count: 0 }, count: 2 }, 2],
    ["1, with neither", { count: undefined }, 1],
    ["1, with a count of 0", { series: { count: 0 }, count: 0 }, 1],
  ])("is %s", (_name, fields, count) => {
    expect(rowOf(fields).count).toBe(count);
  });
});

describe("the source (E5)", () => {
  // The newer fields are present in the first two cases, which a source of the older shape wins over.
  const newer = { reportingComponent: "machineset-controller", reportingInstance: "manager-7d9f" };

  it.each([
    ["the component with its host", { ...newer, source: { component: "kubelet", host: "node-1" } }, "kubelet node-1"],
    ["the component alone, with no host", { ...newer, source: { component: "kubelet" } }, "kubelet"],
    [
      "the reporting controller with its instance, with an empty source",
      { ...newer, source: {} },
      "machineset-controller manager-7d9f",
    ],
    [
      "the reporting controller alone, with no instance",
      { reportingComponent: "machineset-controller", reportingInstance: "", source: { component: "", host: "node-1" } },
      "machineset-controller",
    ],
    ["none", { source: {}, reportingComponent: "", reportingInstance: "manager-7d9f" }, undefined],
  ])("is %s", (_name, fields, source) => {
    expect(rowOf(fields).source).toBe(source);
  });
});

describe("a row (P4)", () => {
  it("reads an event of the newer shape, whose older fields are empty", () => {
    const newer = {
      count: undefined,
      eventTime: AT,
      firstTimestamp: null,
      lastTimestamp: null,
      reportingComponent: "machine-controller",
      reportingInstance: "manager-7d9f",
      series: { count: 7, lastObservedTime: OBSERVED },
      source: {},
    };

    expect(rowOf({ ...newer, type: "Warning", reason: "FailedDrainNode", message: "error draining Node" })).toEqual({
      key: "uid-of-demo-md-0-abcde.1",
      name: "demo-md-0-abcde.1",
      selfLink: "/api/v1/namespaces/demo/events/demo-md-0-abcde.1",
      type: "Warning",
      reason: "FailedDrainNode",
      message: "error draining Node",
      fieldPath: undefined,
      source: "machine-controller manager-7d9f",
      count: 7,
      lastSeen: { state: "written", text: OBSERVED },
    });
  });

  it.each([
    ["Normal", undefined],
    ["Warning", "Warning"],
    ["Error", "Error"],
    ["", undefined],
    [undefined, undefined],
  ])("has for the type %j the type %j", (type, shown) => {
    expect(rowOf({ type }).type).toBe(shown);
  });

  // The control plane of the project, and another writer that repeats the same object.
  it.each([
    ["FailedInitialization", "kubeadmcontrolplane-controller"],
    ["FailedScaleUp", "kubeadmcontrolplane-controller"],
    ["FailedScaleUp", "another-controller"],
  ])("does not show the message of %s, written by %s", (reason, component) => {
    const row = rowOf({ reason, message: "Invalid value: made up", source: { component } });

    expect(row.message).toBe(
      "Not shown: it can repeat the kubeadm configuration of the control plane. The details of the host show it.",
    );
    expect([row.reason, row.source]).toEqual([reason, component]);
  });

  it("has no reason, no message, no sub-object and no link when the event holds none", () => {
    expect(rowOf({ reason: "", message: undefined }, { selfLink: "" })).toMatchObject({
      reason: undefined,
      message: undefined,
      fieldPath: undefined,
      selfLink: undefined,
    });
  });

  // Nothing is kept back there: the words that say so would say that something is.
  it("has no message for a reason that is not shown and an empty message", () => {
    expect(rowOf({ reason: "FailedScaleUp", message: "" }).message).toBeUndefined();
  });

  it("names the part of the object that the event is about", () => {
    const involvedObject = { uid: UID, fieldPath: "spec.containers{manager}" };

    expect(rowOf({ involvedObject }).fieldPath).toBe("spec.containers{manager}");
  });

  it("is told by the namespace and the name of an event that has no uid", () => {
    expect(rowOf({}, { uid: undefined }).key).toBe("demo/demo-md-0-abcde.1");
  });
});

describe("the events of an object (P3)", () => {
  it("are those that name its uid", () => {
    expect(isAbout(event(), UID)).toBe(true);
  });

  it("are not those of a former object of the same name", () => {
    const former = event({
      involvedObject: { kind: "Machine", name: "demo-md-0-abcde", namespace: "demo", uid: "former" },
    });

    expect(isAbout(former, UID)).toBe(false);
    expect(eventRowsOf([former], UID)).toEqual([]);
  });

  // The `TopologyCreate` of a health check (E8), and an object that has no uid: two empty uids are not the same one.
  it.each([
    [{ kind: "MachineHealthCheck", name: "demo-md-0" }],
    [{ kind: "MachineHealthCheck", uid: "" }],
    [undefined],
  ])("are not one that names no uid, %j", (involvedObject) => {
    expect(isAbout(event({ involvedObject }), UID)).toBe(false);
    expect(isAbout(event({ involvedObject }), "")).toBe(false);
  });
});

describe("the order of the rows (P4)", () => {
  const seenAt = (name: string, lastTimestamp: string | null) =>
    event({ lastTimestamp, firstTimestamp: null }, name) as KubeObjectData;
  const namesOf = (events: readonly KubeObjectData[]) => eventRowsOf(events, UID).map((row) => row.name);

  it("is the newest first, by the instant and not by the text of the time", () => {
    const events = [
      seenAt("oldest", "2026-12-25T09:00:00Z"),
      seenAt("newest", "2026-12-25T08:30:00-02:00"),
      seenAt("middle", "2026-12-25T10:00:00.5Z"),
    ];

    expect(namesOf(events)).toEqual(["newest", "middle", "oldest"]);
  });

  it("is by name among the events of one instant", () => {
    expect(namesOf([seenAt("b", LAST), seenAt("c", LAST), seenAt("a", LAST)])).toEqual(["a", "b", "c"]);
  });

  it("has the events with no time last, by name, one that is not valid among them", () => {
    const events = [seenAt("z", null), seenAt("y", "yesterday"), seenAt("x", LAST), seenAt("a", null)];

    expect(namesOf(events)).toEqual(["x", "a", "y", "z"]);
  });

  it("leaves the events that it is given as they are", () => {
    const events = [seenAt("b", FIRST), seenAt("a", LAST)];

    eventRowsOf(events, UID);
    expect(events.map((each) => each.metadata.name)).toEqual(["b", "a"]);
  });
});

describe("the newest Warning (P4)", () => {
  it("is the newest one of several of one reason, whatever is newer and no Warning", () => {
    const warning = (name: string, lastTimestamp: string) =>
      event({ type: "Warning", reason: "ControlPlaneUnhealthy", lastTimestamp }, name);
    const rows = eventRowsOf(
      [
        warning("old", "2026-12-25T09:01:00Z"),
        warning("new", "2026-12-25T09:03:00Z"),
        warning("middle", "2026-12-25T09:02:00Z"),
        event({ lastTimestamp: "2026-12-25T09:04:00Z" }, "normal"),
        event({ type: "Error", lastTimestamp: "2026-12-25T09:05:00Z" }, "of-another-type"),
      ],
      UID,
    );

    expect(rows.map((row) => row.name)).toEqual(["of-another-type", "normal", "new", "middle", "old"]);
    expect(newestWarningOf(rows)?.name).toBe("new");
  });

  it("is none when no event is a Warning", () => {
    expect(newestWarningOf(eventRowsOf([event(), event({ type: "Error" }, "other")], UID))).toBeUndefined();
  });
});

describe("the warnings of each object, for the tree (P9, P10)", () => {
  const OTHER = "7a0e2f7c-3a43-4d0c-8f1e-2f4e0c9d5b61";
  const about = (uid: unknown) => ({ kind: "Machine", name: "demo-md-0-abcde", namespace: "demo", uid });
  const warning = (reason: unknown, lastTimestamp: string | null, name: string, fields: Fields = {}) =>
    event({ type: "Warning", reason, lastTimestamp, firstTimestamp: null, ...fields }, name);
  const reasonsOf = (events: readonly KubeObjectData[], uid = UID) =>
    warningsByUid(events)
      .get(uid)
      ?.map((each) => each.reason);

  it("are the events of the type Warning alone, by the uid that they name", () => {
    const byUid = warningsByUid([
      warning("FailedDrainNode", LAST, "a"),
      warning("FailedCreate", LAST, "b", { involvedObject: about(OTHER) }),
      event({ reason: "SuccessfulCreate" }, "normal"),
      event({ type: "Error", reason: "OfAnotherType" }, "of-another-type"),
      event({ type: "warning", reason: "NotTheType" }, "in-small-letters"),
    ]);

    expect([...byUid.keys()]).toEqual(expect.arrayContaining([UID, OTHER]));
    expect(byUid.size).toBe(2);
    expect(byUid.get(UID)?.map((each) => each.reason)).toEqual(["FailedDrainNode"]);
    expect(byUid.get(OTHER)?.map((each) => each.reason)).toEqual(["FailedCreate"]);
  });

  it("have none of an event that names no uid, and give those of a former object of the same name to its own uid", () => {
    const events = [
      warning("NoUid", LAST, "a", { involvedObject: { kind: "Machine", name: "demo-md-0-abcde" } }),
      warning("EmptyUid", LAST, "b", { involvedObject: about("") }),
      warning("NoObject", LAST, "c", { involvedObject: undefined }),
      warning("OfAFormerOne", LAST, "d", { involvedObject: about(OTHER) }),
    ];

    expect([...warningsByUid(events).keys()]).toEqual([OTHER]);
    expect(reasonsOf(events)).toBeUndefined();
  });

  it("have each reason once, at its newest event, the newest first", () => {
    const events = [
      warning("ControlPlaneUnhealthy", "2026-12-25T09:01:00Z", "old"),
      warning("FailedCreate", "2026-12-25T09:02:00Z", "between"),
      warning("ControlPlaneUnhealthy", "2026-12-25T09:03:00Z", "new"),
      warning("ControlPlaneUnhealthy", "2026-12-25T09:02:30Z", "middle"),
    ];

    expect(warningsByUid(events).get(UID)).toEqual([
      {
        reason: "ControlPlaneUnhealthy",
        lastSeen: { state: "written", text: "2026-12-25T09:03:00Z" },
        instant: Date.UTC(2026, 11, 25, 9, 3),
      },
      {
        reason: "FailedCreate",
        lastSeen: { state: "written", text: "2026-12-25T09:02:00Z" },
        instant: Date.UTC(2026, 11, 25, 9, 2),
      },
    ]);
  });

  it("are in the order of the section: by name at one instant, those with no time or with one that is not valid last", () => {
    expect(
      reasonsOf([
        warning("NoTime", null, "z"),
        warning("NotValid", "yesterday", "y"),
        warning("SecondByName", LAST, "b"),
        warning("FirstByName", LAST, "a"),
      ]),
    ).toEqual(["FirstByName", "SecondByName", "NotValid", "NoTime"]);
    expect(warningsByUid([warning("NoTime", null, "z")]).get(UID)).toEqual([
      { reason: "NoTime", lastSeen: undefined, instant: undefined },
    ]);
    expect(warningsByUid([warning("NotValid", "yesterday", "y")]).get(UID)).toEqual([
      { reason: "NotValid", lastSeen: { state: "unavailable" }, instant: undefined },
    ]);
  });

  it("read the time of the newer shape, that of the event and that of its series", () => {
    expect(
      reasonsOf([
        warning("AtTheEvent", null, "a", { eventTime: AT }),
        warning("InTheSeries", FIRST, "b", { series: { count: 2, lastObservedTime: OBSERVED } }),
        warning("Last", LAST, "c"),
      ]),
    ).toEqual(["InTheSeries", "Last", "AtTheEvent"]);
  });

  it("have one entry with no reason for the events that name none", () => {
    expect(reasonsOf([warning(undefined, LAST, "a"), warning("", FIRST, "b")])).toEqual([undefined]);
  });

  it("hold no message, of the two reasons kept back or of any other", () => {
    const messages = ["ControlPlaneUnhealthy", "FailedDrainNode", "TopologyReconcileFailed"].map((reason, at) =>
      warning(reason, LAST, `event-${at}`, { message: `the message ${at}` }),
    );
    const found = warningsByUid(messages).get(UID) ?? [];

    expect(found).toHaveLength(3);
    for (const each of found) expect(Object.keys(each).sort()).toEqual(["instant", "lastSeen", "reason"]);
    expect(JSON.stringify(found)).not.toContain("the message");
  });
});

describe("the words of an object with no event (P6)", () => {
  const wordsOf = (apiVersion: string, kind: string) =>
    emptyWords({ apiVersion, kind, metadata: { name: "demo", namespace: "demo" } });

  it.each([
    ["cluster.x-k8s.io/v1beta2", "Cluster"],
    ["cluster.x-k8s.io/v1beta2", "Machine"],
    ["cluster.x-k8s.io/v1beta2", "MachineSet"],
    ["cluster.x-k8s.io/v1beta2", "MachineDeployment"],
    ["cluster.x-k8s.io/v1beta2", "MachinePool"],
    ["cluster.x-k8s.io/v1beta2", "MachineHealthCheck"],
    ["controlplane.cluster.x-k8s.io/v1beta2", "KubeadmControlPlane"],
  ])("name the time that the cluster keeps an event for %s %s", (apiVersion, kind) => {
    expect(wordsOf(apiVersion, kind)).toBe(
      "No events. The cluster keeps an event for a limited time, one hour unless its administrator set another, so an object that has not changed lately usually has none.",
    );
  });

  it.each([
    ["bootstrap.cluster.x-k8s.io/v1beta2", "KubeadmConfig"],
    ["cluster.x-k8s.io/v1beta2", "ClusterClass"],
    // A kind that only shares its name with one that the project writes about.
    ["example.x-k8s.io/v1", "Machine"],
    ["cluster.x-k8s.io/v1beta2", "KubeadmControlPlane"],
  ])("say that Cluster API writes none for %s %s", (apiVersion, kind) => {
    expect(wordsOf(apiVersion, kind)).toBe(
      "No events. Cluster API writes none about this kind; another controller may.",
    );
  });
});

describe("the state of the section (P6)", () => {
  const KEY = "events";
  const REFUSED: ReadFailure = {
    refused: true,
    message: 'events is forbidden: User "reader" cannot list resource "events" in API group "" in the namespace "demo"',
  };
  const FAILED: ReadFailure = { refused: false, message: "Failed to load /api/v1/events: connection reset" };
  const WATCH_REFUSED: ReadFailure = {
    refused: true,
    message:
      'events is forbidden: User "reader" cannot watch resource "events" in API group "" in the namespace "demo"',
  };
  const run = (...events: ReadEvent[]): ReadsState => events.reduce(reduceReads, NO_READS);
  const started: ReadEvent = { type: "load-started", kind: KEY, id: 1, namespaces: ["demo"] };
  const failed = (failure: ReadFailure): ReadEvent => ({ type: "load-failed", kind: KEY, id: 1, failure });
  const ended: ReadEvent = {
    type: "load-ended",
    kind: KEY,
    id: 1,
    overWholeCluster: false,
    followed: true,
    at: 1000,
  };
  const failedAgain = (failure: ReadFailure): ReadEvent => ({ type: "refresh-failed", kind: KEY, failure, at: 2000 });

  it("is loading before the list starts and while it runs", () => {
    expect(eventsStateOf(NO_READS, KEY, undefined)).toEqual({ state: "loading" });
    expect(eventsStateOf(run(started), KEY, undefined)).toEqual({ state: "loading" });
  });

  it("is read, with no notice, once the list ended and the watch works", () => {
    expect(eventsStateOf(run(started, ended), KEY, undefined)).toEqual({
      state: "read",
      notice: undefined,
      lastReadFailed: false,
    });
  });

  it("is unread for a refused list, with the message of the cluster and the permission", () => {
    expect(eventsStateOf(run(started, failed(REFUSED), ended), KEY, undefined)).toEqual({
      state: "unread",
      notice: {
        id: "events:unread",
        tone: "warning",
        title: "The events could not be read",
        messages: [REFUSED.message],
        lines: [
          "Reading them takes list and watch on events of the core group, in that namespace or over the whole cluster.",
        ],
        at: undefined,
      },
    });
  });

  it("is unread for a list that failed, with its reason alone", () => {
    expect(eventsStateOf(run(started, failed(FAILED), ended), KEY, undefined)).toMatchObject({
      state: "unread",
      notice: { title: "The events could not be read", messages: [FAILED.message], lines: [] },
    });
  });

  it.each([
    ["failed", FAILED, []],
    ["was refused", REFUSED, [EVENTS_PERMISSION]],
  ])("keeps the rows after a later read that %s, under its time and its reason", (_name, failure, lines) => {
    expect(eventsStateOf(run(started, ended, failedAgain(failure)), KEY, undefined)).toEqual({
      state: "read",
      notice: {
        id: "events:refresh",
        tone: "warning",
        title: "The events could not be read again, at {time}",
        messages: [failure.message],
        lines,
        at: 2000,
      },
      lastReadFailed: true,
    });
  });

  it("is read again once the read that failed works", () => {
    const state = run(started, ended, failedAgain(FAILED), { type: "refresh-recovered", kind: KEY });

    expect(eventsStateOf(state, KEY, undefined)).toMatchObject({ notice: undefined, lastReadFailed: false });
  });

  it("is not followed when the watch is refused, at the time of the list, with the message and the permission", () => {
    expect(eventsStateOf(run(started, ended), KEY, WATCH_REFUSED)).toEqual({
      state: "read",
      notice: {
        id: "events:not-followed",
        tone: "info",
        title: "Read at {time}, not followed",
        messages: [WATCH_REFUSED.message],
        lines: [EVENTS_PERMISSION],
        at: 1000,
      },
      lastReadFailed: false,
    });
  });

  it("reads its own key alone", () => {
    expect(eventsStateOf(run(started, failed(REFUSED), ended), "another", undefined)).toEqual({ state: "loading" });
  });
});

it("draws the 20 newest events before the button is pressed (P4)", () => {
  expect(NEWEST_EVENTS).toBe(20);
});

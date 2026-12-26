// @vitest-environment jsdom

// The cases of SPEC-0017, "Tests", "Unit", `events-section.test.tsx` (P1, P2, P4 to P6): what `ObjectEvents` draws
// around the sections of a drawer, the table of the events and the line of the newest Warning, each state of the read,
// and the read itself, from the drawer that opens to the one that closes or shows another object. What a row says of an
// Event is the case of `events.test.ts`, and what the read sends that of `events-read.test.ts`; these cases render them.

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { runInAction } from "mobx";
import { StrictMode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host, Renderer } from "../../../test/freelens-extensions";
import { ObjectEvents } from "./events-section";

import type { IObservableArray } from "mobx";
import type { ReactElement } from "react";
import type { Mock } from "vitest";

import type { StubWatch, StubWatchOptions } from "../../../test/freelens-extensions";
import type { KubeObjectData } from "../../common/status/index";

const EVENTS = "/api/v1/events";
const UID = "uid-of-demo";
const NOW = Date.parse("2026-12-25T10:00:00Z");
const SECTION = "capi-details-section-events";

type Writable = Record<string, any>;

// An object that a drawer shows, a Machine unless the case says otherwise.
function objectOf(metadata: Writable = {}, change: Writable = {}): KubeObjectData {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Machine",
    metadata: { name: "demo", namespace: "demo", uid: UID, resourceVersion: "1", ...metadata },
    ...change,
  } as unknown as KubeObjectData;
}

const MACHINE = objectOf();

// The time that is some minutes before that of the cases, as Kubernetes writes one.
function ago(minutes: number): string {
  return new Date(NOW - minutes * 60_000).toISOString().replace(".000Z", "Z");
}

function linkOf(name: string): string {
  return `/api/v1/namespaces/demo/events/${name}`;
}

// An Event about the Machine, as the controllers of the core group write one, with the fields of the case.
function eventOf(name: string, change: Writable = {}, uid = UID): Writable {
  return {
    apiVersion: "v1",
    kind: "Event",
    metadata: { name, namespace: "demo", uid: `uid-of-${name}`, resourceVersion: "1", selfLink: linkOf(name) },
    involvedObject: { kind: "Machine", name: "demo", uid },
    type: "Normal",
    reason: "SuccessfulCreate",
    message: `Created ${name}`,
    source: { component: "machine-controller" },
    count: 1,
    lastTimestamp: ago(0),
    ...change,
  };
}

// So many events, one for each minute before now, `event-0` the newest.
function eventsOf(count: number, uid = UID): Writable[] {
  return Array.from({ length: count }, (_, index) => eventOf(`event-${index}`, { lastTimestamp: ago(index) }, uid));
}

interface OwnStore {
  readonly api: { readonly watches: StubWatch[]; watch(options: StubWatchOptions): () => void };
  readonly items: IObservableArray<unknown>;
  readonly loadAll: Mock;
  readonly subscribe: Mock;
  failReload(error: Error): void;
}

// The store of the read of the drawer: the one that was built last.
function store(): OwnStore {
  return host.builtStores.at(-1) as OwnStore;
}

function watchController(of: OwnStore): AbortController {
  return (of.subscribe.mock.calls.at(-1) as [{ abortController: AbortController }])[0].abortController;
}

// What the client of the host throws for a read, as the store hands it on.
function answerOf(code: number, message: string): Error {
  return new Error(`Failed to load ${EVENTS}`, { cause: { kind: "Status", status: "Failure", message, code } });
}

const LIST_REFUSED = 'events is forbidden: User "reader" cannot list resource "events" in API group ""';
const WATCH_REFUSED = 'events is forbidden: User "reader" cannot watch resource "events" in API group ""';
const PERMISSION =
  "Reading them takes list and watch on events of the core group, in that namespace or over the whole cluster.";

// The end of what waits for an answer: the list, and the body of the answer to a watch.
async function settled() {
  await act(async () => {
    for (let turn = 0; turn < 5; turn++) await new Promise((resolve) => setImmediate(resolve));
  });
}

// The sections of a drawer, with a state of their own, as that of "More".
function Sections() {
  const [open, setOpen] = useState(false);

  return (
    <button type="button" data-testid="sections" aria-expanded={open} onClick={() => setOpen(true)}>
      The sections
    </button>
  );
}

function drawerOf(object: KubeObjectData | undefined, onClick?: () => void): ReactElement {
  return (
    <div data-testid="drawer" onClick={onClick}>
      <ObjectEvents object={object}>
        <Sections />
      </ObjectEvents>
    </div>
  );
}

function cluster(items: readonly unknown[], failures: readonly { namespace: string; error: unknown }[] = []) {
  host.cluster.set(EVENTS, { items: [...items], failures: [...failures] });
}

// A drawer open on the Machine, or on the object of the case, once its events have been read.
async function open(events: readonly unknown[], object: KubeObjectData | undefined = MACHINE, onClick?: () => void) {
  cluster(events);

  const drawer = render(drawerOf(object, onClick));

  await settled();
  return drawer;
}

const rows = () => screen.queryAllByTestId("capi-events-row");

// What an element says, without the tooltips, which the stub draws hidden beside what they are of.
function words(element: HTMLElement): string {
  const copy = element.cloneNode(true) as HTMLElement;

  for (const tooltip of copy.querySelectorAll("[hidden]")) tooltip.remove();
  return copy.textContent ?? "";
}

const cellsOf = (row: HTMLElement) => ([...row.children] as HTMLElement[]).map(words);
const reasons = () => screen.queryAllByTestId("capi-event-reason").map(words);
const messages = () => screen.queryAllByTestId("capi-event-message").map(words);
const newestWarning = () => screen.queryByTestId("capi-events-newest-warning");

const scrolled: { element: Element; options: unknown }[] = [];

beforeEach(() => {
  host.reset();
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  scrolled.length = 0;
  // jsdom lays nothing out and has no such function.
  Element.prototype.scrollIntoView = function (this: Element, options?: unknown) {
    scrolled.push({ element: this, options });
  };
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
});

describe("The events around the sections of a drawer (P1, P2)", () => {
  it("are the line of the newest Warning first, then the sections, then the section Events", async () => {
    await open([eventOf("refused", { type: "Warning", reason: "FailedCreate" })]);

    const [first, sections, last, ...others] = screen.getByTestId("drawer").children;

    expect(others).toEqual([]);
    expect(first.contains(newestWarning())).toBe(true);
    expect(sections).toBe(screen.getByTestId("sections"));
    expect(last).toBe(screen.getByTestId(SECTION));
  });

  it.each([
    ["no object", undefined],
    ["an object with no uid", objectOf({ uid: undefined })],
    ["an object with an empty uid", objectOf({ uid: "" })],
  ])("are nothing, and read nothing, for %s", async (_name, object) => {
    const built = host.builtStores.length;

    cluster(eventsOf(1));
    render(drawerOf(object));
    await settled();

    expect([...screen.getByTestId("drawer").children]).toEqual([screen.getByTestId("sections")]);
    expect(host.builtStores).toHaveLength(built);
  });

  it("are read once as the drawer opens, in the namespace of the object, and followed until it closes", async () => {
    const built = host.builtStores.length;
    const drawer = await open(eventsOf(1));

    expect(host.builtStores).toHaveLength(built + 1);

    const { loadAll, subscribe } = store();
    const controller = watchController(store());

    expect(loadAll.mock.calls.map(([options]) => options.namespaces)).toEqual([["demo"]]);
    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(controller.signal.aborted).toBe(false);
    drawer.unmount();
    expect(controller.signal.aborted).toBe(true);
  });

  it("are read again, the first list aborted, where React runs an effect twice", async () => {
    const before = host.builtStores.length;

    cluster(eventsOf(1));
    render(<StrictMode>{drawerOf(MACHINE)}</StrictMode>);
    await settled();

    const lists = (host.builtStores.slice(before) as OwnStore[]).flatMap(({ loadAll }) => loadAll.mock.calls);

    expect(lists.map(([options]) => options.reqInit.signal.aborted)).toEqual([true, false]);
    expect(rows()).toHaveLength(1);
  });

  it("are not read again when the object changes and is still the same", async () => {
    const drawer = await open(eventsOf(1));
    const read = store();

    drawer.rerender(drawerOf(objectOf({ resourceVersion: "2" })));
    await settled();

    expect(store()).toBe(read);
    expect(read.loadAll).toHaveBeenCalledTimes(1);
    expect(watchController(read).signal.aborted).toBe(false);
  });

  it("are read anew for another object, the first read ended and the sections as they were", async () => {
    const drawer = await open([
      eventOf("of-the-first", { message: "of the first" }),
      eventOf("of-the-other", { message: "of the other" }, "uid-of-other"),
    ]);
    const first = watchController(store());

    expect(messages()).toEqual(["of the first"]);
    fireEvent.click(screen.getByTestId("sections"));
    drawer.rerender(drawerOf(objectOf({ uid: "uid-of-other" })));
    await settled();

    expect(first.signal.aborted).toBe(true);
    expect(messages()).toEqual(["of the other"]);
    expect(screen.getByTestId("sections").getAttribute("aria-expanded")).toBe("true");
  });

  // No cluster moves an object from a namespace to another. The read is of its uid and its namespace, and follows both.
  it("are read anew in the namespace of the object when that alone is another", async () => {
    const drawer = await open(eventsOf(1));
    const first = watchController(store());

    drawer.rerender(drawerOf(objectOf({ namespace: "other" })));
    await settled();

    expect(first.signal.aborted).toBe(true);
    expect(store().loadAll.mock.calls.map(([options]) => options.namespaces)).toEqual([["other"]]);
  });

  it("are the newest of the next object after all those of the one before", async () => {
    const drawer = await open([...eventsOf(21), ...eventsOf(21, "uid-of-other")]);

    fireEvent.click(screen.getByTestId("capi-events-more"));
    expect(rows()).toHaveLength(21);
    drawer.rerender(drawerOf(objectOf({ uid: "uid-of-other" })));
    await settled();

    expect(rows()).toHaveLength(20);
  });
});

describe("The section Events (P4)", () => {
  it("has its title, and the heads of its columns", async () => {
    await open(eventsOf(1));

    const section = within(screen.getByTestId(SECTION));

    expect(section.getByTestId("capi-events-title").textContent).toBe("Events");
    expect(
      [...(section.getByTestId("capi-events-table").querySelector(".TableHead")?.children ?? [])].map(
        (head) => head.textContent,
      ),
    ).toEqual(["Reason", "Message", "Source", "Count", "Last seen"]);
  });

  it("says of an event its reason, its message, its source, its count and when it was last seen", async () => {
    await open([
      eventOf("created", {
        source: { component: "machineset-controller", host: "manager-0" },
        count: 3,
        lastTimestamp: ago(5),
      }),
    ]);

    expect(rows().map(cellsOf)).toEqual([
      ["SuccessfulCreate", "Created created", "machineset-controller manager-0", "3", "2026-12-25T09:55:00Z"],
    ]);
    expect(within(rows()[0]).getByTestId("host-duration").textContent).toBe("2026-12-25T09:55:00Z");
    expect(screen.getByTestId("capi-event-instant-tooltip").querySelector("time")?.textContent).toBe(
      "2026-12-25T09:55:00Z",
    );
  });

  it("says the type of a Warning, and of a type that is not known, as text before the reason", async () => {
    await open([
      eventOf("a", { type: "Warning", reason: "FailedCreate", lastTimestamp: ago(1) }),
      eventOf("b", { type: "Notice", reason: "Moved", lastTimestamp: ago(2) }),
      eventOf("c", { lastTimestamp: ago(3) }),
    ]);

    expect(reasons()).toEqual(["Warning FailedCreate", "Notice Moved", "SuccessfulCreate"]);
    expect(within(rows()[0]).getByRole("link").textContent).toBe("FailedCreate");
    expect(screen.getByTestId(SECTION).querySelector("[data-tone]")).toBeNull();
  });

  it("lets a reason break between the words of its name, and keeps it as written", async () => {
    await open([
      eventOf("scaled", { type: "Warning", reason: "ControlPlaneInitialized", lastTimestamp: ago(1) }),
      eventOf("created", { lastTimestamp: ago(2) }),
    ]);

    const links = screen.getAllByTestId("capi-event-reason").map((cell) => within(cell).getByRole("link"));

    expect(links.map((link) => link.innerHTML)).toEqual(["Control<wbr>Plane<wbr>Initialized", "Successful<wbr>Create"]);
    expect(links.map((link) => link.textContent)).toEqual(["ControlPlaneInitialized", "SuccessfulCreate"]);
  });

  it("links the reason, also one that is a sentence, to the details of the host for the Event", async () => {
    await open([eventOf("sentence", { reason: "The image could not be pulled" })]);

    const link = within(rows()[0]).getByRole("link");

    expect(link.textContent).toBe("The image could not be pulled");
    expect(link.getAttribute("href")).toBe(`?kube-details=${encodeURIComponent(linkOf("sentence"))}`);
  });

  it("names under the message the part of the object that the event is about", async () => {
    const fieldPath = "spec.containers{manager}";

    await open([
      eventOf("part", { involvedObject: { uid: UID, fieldPath }, lastTimestamp: ago(1) }),
      eventOf("whole", { lastTimestamp: ago(2) }),
    ]);

    expect(screen.getAllByTestId("capi-event-sub-object").map((line) => line.textContent)).toEqual([
      `Sub-object: ${fieldPath}`,
    ]);
    expect(screen.getAllByTestId("capi-event-message")[0].contains(screen.getByTestId("capi-event-sub-object"))).toBe(
      true,
    );
  });

  it("says N/A, and why in its tooltip, for each value that the Event does not hold, and links no reason", async () => {
    await open([
      eventOf("bare", {
        type: undefined,
        reason: undefined,
        message: undefined,
        source: undefined,
        count: undefined,
        lastTimestamp: null,
      }),
    ]);

    expect(rows().map(cellsOf)).toEqual([["N/A", "N/A", "N/A", "1", "N/A"]]);
    expect(screen.getAllByTestId("capi-event-not-set-tooltip").map((tooltip) => tooltip.textContent)).toEqual(
      Array(4).fill("Not set by its writer"),
    );
    expect(within(rows()[0]).queryByRole("link")).toBeNull();
  });

  it("shows a message whole, with its lines", async () => {
    const message = `the first line\n  the second ${"and a long word ".repeat(60)}\n${"x".repeat(300)}`;

    await open([eventOf("long", { message })]);

    expect(messages()).toEqual([message]);
  });

  it("shows an address in a message as text, with no link, and no message in a tooltip", async () => {
    const message = 'Post "https://webhook-service.demo-system.svc:443/validate?timeout=10s": connection refused';

    await open([eventOf("address", { message })]);

    expect(messages()).toEqual([message]);
    expect(screen.getByTestId("capi-event-message").querySelector("a")).toBeNull();
    expect([...screen.getByTestId("drawer").querySelectorAll("[hidden]")].map((each) => each.textContent)).toEqual([
      ago(0),
    ]);
  });

  it("keeps back a message that can repeat the kubeadm configuration of the control plane", async () => {
    const drawer = await open([
      eventOf("kept-back", {
        type: "Warning",
        reason: "FailedInitialization",
        message: "cannot create: spec.kubeadmConfigSpec.users: planted",
      }),
    ]);

    expect(messages()).toEqual([
      "Not shown: it can repeat the kubeadm configuration of the control plane. The details of the host show it.",
    ]);
    expect(drawer.container.innerHTML).not.toContain("planted");
  });

  it("draws up to 20 rows with no button", async () => {
    await open(eventsOf(20));

    expect(rows()).toHaveLength(20);
    expect(screen.queryByTestId("capi-events-more")).toBeNull();
  });

  it.each([21, 25])("draws the 20 newest of %i, and a button that draws the rest and takes it away", async (count) => {
    await open(eventsOf(count));

    const expected = Array.from({ length: count }, (_, index) => `Created event-${index}`);
    const button = screen.getByTestId("capi-events-more");
    const controlled = document.getElementById(button.getAttribute("aria-controls") ?? "");

    expect(messages()).toEqual(expected.slice(0, 20));
    expect(button.textContent).toBe(`Show all ${count} events`);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(rows().every((row) => controlled?.contains(row))).toBe(true);

    button.focus();
    fireEvent.click(button);
    expect(messages()).toEqual(expected);
    expect(button.textContent).toBe("Show the newest 20");
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(button);

    fireEvent.click(button);
    expect(messages()).toEqual(expected.slice(0, 20));
    expect(button.textContent).toBe(`Show all ${count} events`);
    expect(document.activeElement).toBe(button);
  });

  it("stops at its link, at its button and at the line of the newest Warning each click on them", async () => {
    const clicked = vi.fn();

    await open(
      eventsOf(21).map((event) => ({ ...event, type: "Warning" })),
      MACHINE,
      clicked,
    );
    fireEvent.click(within(rows()[0]).getByRole("link"));
    expect(clicked).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("capi-events-more"));
    expect(clicked).not.toHaveBeenCalled();
    fireEvent.click(newestWarning() as HTMLElement);
    expect(clicked).not.toHaveBeenCalled();
  });
});

describe("The line of the newest Warning (P4)", () => {
  it("says the reason and the age of the newest", async () => {
    await open([
      eventOf("older", { type: "Warning", reason: "FailedCreate", lastTimestamp: ago(9) }),
      eventOf("newest", { type: "Warning", reason: "Unhealthy", lastTimestamp: ago(4) }),
      eventOf("normal", { lastTimestamp: ago(1) }),
    ]);

    expect(newestWarning()?.textContent).toBe(`Newest warning: Unhealthy, ${ago(4)}`);
    expect(within(newestWarning() as HTMLElement).getByTestId("host-duration").textContent).toBe(ago(4));
  });

  it.each([
    ["no time", null],
    ["a time that is not valid", "yesterday"],
  ])("leaves out the age, and its comma, of an event with %s", async (_name, lastTimestamp) => {
    await open([eventOf("timeless", { type: "Warning", reason: "FailedCreate", lastTimestamp })]);

    expect(newestWarning()?.textContent).toBe("Newest warning: FailedCreate");
  });

  it("says N/A for a Warning with no reason", async () => {
    await open([eventOf("bare", { type: "Warning", reason: "", lastTimestamp: null })]);

    expect(newestWarning()?.textContent).toBe("Newest warning: N/A");
  });

  it("is not there with no Warning", async () => {
    await open([eventOf("normal"), eventOf("notice", { type: "Notice" })]);

    expect(rows()).toHaveLength(2);
    expect(newestWarning()).toBeNull();
    expect(screen.getByTestId("drawer").firstElementChild).toBe(screen.getByTestId("sections"));
  });

  it("brings the section into view and gives its title the focus, and names nothing that it opens", async () => {
    await open([eventOf("refused", { type: "Warning" })]);

    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    const button = newestWarning() as HTMLElement;

    expect(button.tagName).toBe("BUTTON");
    expect(button.hasAttribute("data-capi-opens")).toBe(false);
    fireEvent.click(button);

    expect(scrolled).toEqual([{ element: screen.getByTestId(SECTION), options: { block: "start" } }]);
    expect(document.activeElement).toBe(screen.getByTestId("capi-events-title"));
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
  });
});

describe("The section and the line follow the watch, the object unchanged (P5)", () => {
  it("show an event that comes", async () => {
    await open([eventOf("first", { lastTimestamp: ago(3) })]);
    act(() =>
      runInAction(() => {
        store().items.push(eventOf("second", { type: "Warning", reason: "FailedCreate", lastTimestamp: ago(1) }));
      }),
    );

    expect(reasons()).toEqual(["Warning FailedCreate", "SuccessfulCreate"]);
    expect(newestWarning()?.textContent).toBe(`Newest warning: FailedCreate, ${ago(1)}`);
  });

  it("show a count that grows and the time that moves with it", async () => {
    await open([eventOf("again", { type: "Warning", count: 1, lastTimestamp: ago(3) })]);
    act(() =>
      runInAction(() => {
        store().items.replace([eventOf("again", { type: "Warning", count: 2, lastTimestamp: ago(1) })]);
      }),
    );

    expect(screen.getByTestId("capi-event-count").textContent).toBe("2");
    expect(newestWarning()?.textContent).toBe(`Newest warning: SuccessfulCreate, ${ago(1)}`);
  });

  it("let go of an event that goes, and say then that the cluster keeps none", async () => {
    await open([eventOf("gone", { type: "Warning" })]);
    expect(rows()).toHaveLength(1);
    expect(newestWarning()).not.toBeNull();
    act(() => runInAction(() => store().items.clear()));

    expect(rows()).toEqual([]);
    expect(newestWarning()).toBeNull();
    expect(screen.getByTestId("capi-events-empty").textContent).toMatch(/^No events\. The cluster keeps an event/);
  });
});

describe("The section says the state of its read (P6)", () => {
  const notice = () => screen.queryByTestId("capi-events-notice");
  const noticeWords = () => notice()?.textContent ?? "no notice";
  const empty = () => screen.queryByTestId("capi-events-empty");

  it("Loading: the spinner of the host with its words, until the list ends", async () => {
    const release = host.deferLoads();

    await open(eventsOf(1));

    const loading = screen.getByTestId("capi-events-loading");

    expect(loading.textContent).toBe("Reading the events");
    expect(within(loading).getByTestId("host-cell-spinner")).toBeTruthy();
    expect([empty(), notice(), ...rows()]).toEqual([null, null]);

    release();
    await settled();
    expect(screen.queryByTestId("capi-events-loading")).toBeNull();
    expect(rows()).toHaveLength(1);
  });

  it.each([
    [
      "a kind about which Cluster API writes events",
      MACHINE,
      "No events. The cluster keeps an event for a limited time, one hour unless its administrator set another, so an object that has not changed lately usually has none.",
    ],
    [
      "any other kind",
      objectOf({}, { apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2", kind: "KubeadmConfig" }),
      "No events. Cluster API writes none about this kind; another controller may.",
    ],
  ])("Empty: the words of %s, and no table", async (_name, object, expected) => {
    await open([eventOf("of-another", {}, "uid-of-another")], object);

    expect(empty()?.textContent).toBe(expected);
    expect(screen.queryByTestId("capi-events-table")).toBeNull();
    expect(notice()).toBeNull();
  });

  it("Refused: that they could not be read, the message of the cluster and the permission, never as no events", async () => {
    cluster(eventsOf(1), [{ namespace: "demo", error: answerOf(403, LIST_REFUSED) }]);
    render(drawerOf(MACHINE));
    await settled();

    expect([...(notice()?.querySelectorAll("div > div, p") ?? [])].at(-1)?.textContent).toBe(PERMISSION);
    expect(noticeWords()).toContain("The events could not be read");
    expect(noticeWords()).toContain(LIST_REFUSED);
    expect([empty(), newestWarning(), ...rows()]).toEqual([null, null]);
    expect(screen.queryByTestId("capi-events-table")).toBeNull();
  });

  it("Failed: that they could not be read, with the reason alone", async () => {
    cluster([], [{ namespace: "demo", error: answerOf(500, "etcdserver: request timed out") }]);
    render(drawerOf(MACHINE));
    await settled();

    expect(noticeWords()).toContain("The events could not be read");
    expect(noticeWords()).toContain("etcdserver: request timed out");
    expect(noticeWords()).not.toContain(PERMISSION);
    expect(empty()).toBeNull();
  });

  it("Failed later: the rows that it had, under the notice with its time", async () => {
    await open(eventsOf(2));
    act(() => store().failReload(answerOf(500, "etcdserver: request timed out")));

    expect(noticeWords()).toContain(
      `The events could not be read again, at ${new Date(NOW).toISOString()}etcdserver: request timed out`,
    );
    expect(rows()).toHaveLength(2);
    expect(notice()?.compareDocumentPosition(rows()[0])).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("Failed later with no rows: the notice alone, since what the cluster holds now is not known", async () => {
    await open([]);
    expect(empty()).not.toBeNull();
    act(() => store().failReload(answerOf(500, "etcdserver: request timed out")));

    expect(notice()).not.toBeNull();
    expect(empty()).toBeNull();
  });

  it.each([
    ["the rows", eventsOf(2), 2],
    ["the words of no events", [], 0],
  ])(
    "Not followed: %s, under the time of the list, the refusal of the watch and the permission",
    async (_name, events, count) => {
      await open(events);

      const { api } = store();
      const abortController = watchController(store());

      api.watch({ namespace: "demo", abortController, callback: () => undefined });
      api.watches
        .at(-1)
        ?.options.callback?.(
          null,
          new Response(JSON.stringify({ message: WATCH_REFUSED, code: 403 }), { status: 403 }),
        );
      await settled();

      expect(noticeWords()).toContain(
        `Read at ${new Date(NOW).toISOString()}, not followed${WATCH_REFUSED}${PERMISSION}`,
      );
      expect(rows()).toHaveLength(count);
      expect(empty() === null).toBe(count > 0);
      expect(abortController.signal.aborted).toBe(true);
    },
  );
});

describe("An error of the events", () => {
  it("leaves the sections, and is over once the events change", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const broken = eventOf("broken");

    Object.defineProperty(broken, "reason", {
      get: () => {
        throw new TypeError("the reason failed");
      },
    });
    await open(eventsOf(1));
    act(() => runInAction(() => store().items.push(broken)));

    const errors = () => [...screen.getByTestId("drawer").querySelectorAll(".ErrorBoundary")];

    expect(screen.getByTestId("drawer").children[1]).toBe(screen.getByTestId("sections"));
    expect(errors().map((view) => view.textContent)).toEqual(Array(2).fill("TypeError: the reason failed"));
    act(() => runInAction(() => store().items.remove(broken)));

    expect(errors()).toEqual([]);
    expect(rows()).toHaveLength(1);
  });

  it("in the section leaves the line of the newest Warning too", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const table = Renderer.Component.Table.getMockImplementation();

    Renderer.Component.Table.mockImplementation(() => {
      throw new TypeError("the table failed");
    });
    try {
      await open([eventOf("refused", { type: "Warning" })]);
    } finally {
      if (table !== undefined) Renderer.Component.Table.mockImplementation(table);
    }

    const [first, sections, last] = screen.getByTestId("drawer").children;

    expect(first.contains(newestWarning())).toBe(true);
    expect(sections).toBe(screen.getByTestId("sections"));
    expect(last.textContent).toBe("TypeError: the table failed");
  });
});

it("The events write nothing in the console, through every state of their read", async () => {
  const written = (["error", "warn"] as const).map((method) => vi.spyOn(console, method));
  const drawer = await open(eventsOf(21).map((event) => ({ ...event, type: "Warning" })));

  fireEvent.click(screen.getByTestId("capi-events-more"));
  fireEvent.click(newestWarning() as HTMLElement);
  act(() => store().failReload(answerOf(500, "etcdserver: request timed out")));
  cluster([], [{ namespace: "demo", error: answerOf(403, LIST_REFUSED) }]);
  drawer.rerender(drawerOf(objectOf({ uid: "uid-of-other" })));
  await settled();
  expect(screen.getByTestId("capi-events-notice")).toBeTruthy();
  drawer.unmount();

  expect(written.flatMap(({ mock }) => mock.calls)).toEqual([]);
});

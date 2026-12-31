// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { ActionDialog } from "../writes/action-dialog";
import { closeAction, openedAction } from "../writes/action-state";
import { hearServerDate } from "../writes/server-clock";
import { RESTART_BUTTON, RestartButton } from "./restart-button";

import type { OfferedRestart, Restart } from "../../common/views/restarting";
import type { Action } from "../writes/action-state";

// The button Restart rollout (SPEC-0020, P1, P4, P5) with the confirmation of the frame and the module that writes, as
// they are, over the client of the stub: what leaves the frame is what these cases read. Who may be restarted, and each
// line of the confirmation, are the cases of `restarting.test.ts`.

const PATH = "/apis/cluster.x-k8s.io/v1beta2/namespaces/default/machinedeployments/md-0";
const OBJECT = { kind: "MachineDeployment", namespace: "default", name: "md-0", cluster: "md" } as const;
const OLD = "2026-12-20T10:00:00Z";
const HEADER = "Mon, 28 Dec 2026 15:20:31 GMT";

const OFFERED: OfferedRestart = {
  state: "offered",
  object: OBJECT,
  target: {
    group: "cluster.x-k8s.io",
    version: "v1beta2",
    resource: "machinedeployments",
    kind: "MachineDeployment",
    namespace: "default",
    name: "md-0",
    uid: "uid-md-0",
  },
  from: OLD,
  facts: {
    machines: 3,
    made: 0,
    older: 0,
    replicas: 3,
    strategy: { type: "rolling", surge: 1, unavailable: 0 },
    rollingOut: false,
    beforeItsUpgrade: false,
    controlPlane: undefined,
    nodeDrainSeconds: undefined,
    writers: [],
  },
  own: OLD,
  counted: undefined,
};
const CREATED = Date.parse("2026-12-21T10:00:00Z");
const LIST = "/spec/topology/workers/machineDeployments";
const LABEL = "spec.topology.workers.machineDeployments[md-0].rollout.after";

// The same object where the topology of its Cluster sets the date, in the entry at that index.
function inTopology(index = 0): OfferedRestart {
  return {
    ...OFFERED,
    target: { ...OFFERED.target, resource: "clusters", kind: "Cluster", name: "md", uid: "uid-md" },
    place: {
      guards: [{ path: `${LIST}/${index}/name`, value: "md-0" }],
      path: `${LIST}/${index}/rollout/after`,
      label: LABEL,
    },
    facts: { ...OFFERED.facts, topology: { paused: false, upgrading: false, deferred: false, failing: false } },
  };
}

function off(why: string, gone = false): Restart {
  return { state: "off", object: OBJECT, why, gone };
}

function viewOf(restart: Restart | undefined) {
  return (
    <>
      <ActionDialog />
      <div data-testid="row">{restart === undefined ? null : <RestartButton restarting={restart} />}</div>
    </>
  );
}

function show(restart: Restart) {
  const { rerender } = render(viewOf(restart));

  return { becomes: (next: Restart | undefined) => act(async () => rerender(viewOf(next))) };
}

const button = () => screen.getByTestId<HTMLButtonElement>(RESTART_BUTTON);
const confirm = () => screen.getByTestId<HTMLButtonElement>("capi-action-confirm");
const dialog = () => screen.queryByRole("dialog");
const said = () => screen.getByTestId("capi-action-state");
const press = () => act(async () => button().click());
const methods = () => host.requests.map(({ method }) => method);

beforeEach(() => {
  host.reset();
  host.answer.mockImplementation(({ method, url }) => {
    if (method === "POST") return { status: 201, body: { status: { allowed: true } }, date: HEADER };
    if (method === "PATCH") {
      return { status: 200, body: { metadata: { uid: url === PATH ? "uid-md-0" : "uid-md" } }, date: HEADER };
    }
    throw new Error(`no answer for ${method}`);
  });
});

afterEach(() => {
  act(() => closeAction());
  cleanup();
  vi.useRealTimers();
});

describe("the clock that the confirmation names (SPEC-0020, The clock)", () => {
  // The first case of the file: nothing gave the time of the API server yet.
  it("is that of this computer until an answer gives the time of the API server", async () => {
    let answered: () => void = () => undefined;

    host.answer.mockImplementation(
      () =>
        new Promise((resolve) => {
          answered = () => resolve({ status: 201, body: { status: { allowed: true } }, date: HEADER });
        }),
    );
    show(OFFERED);
    await press();
    expect(dialog()?.textContent).toContain("by the clock of this computer, since the cluster gave no time");
    await act(async () => answered());
    expect(dialog()?.textContent).not.toContain("by the clock of this computer");
  });
});

describe("the button (SPEC-0020, P1, P4)", () => {
  it("is on, and named after the object, where the topology of its Cluster sets the date", () => {
    show(inTopology());
    expect(screen.getByRole("button", { name: "Restart rollout of MachineDeployment md-0" })).toBe(button());
    expect(button().getAttribute("aria-disabled")).toBeNull();
    expect(host.requests).toEqual([]);
  });

  it("says what it restarts to who hears it alone, and asks nothing of the cluster", () => {
    show(OFFERED);
    expect(button().textContent).toBe("Restart rollout");
    expect(screen.getByRole("button", { name: "Restart rollout of MachineDeployment md-0" })).toBe(button());
    expect(button().getAttribute("aria-disabled")).toBeNull();
    expect(host.requests).toEqual([]);
  });

  it("is off with why as its description, keeps its stop of Tab, and opens nothing", async () => {
    show(off("There is no Machine to replace."));

    const described = document.getElementById(button().getAttribute("aria-describedby") ?? "");

    expect([button().getAttribute("aria-disabled"), described?.textContent]).toEqual([
      "true",
      "There is no Machine to replace.",
    ]);
    expect([button().disabled, button().tabIndex]).toEqual([false, 0]);
    await press();
    expect([openedAction(), host.requests]).toEqual([undefined, []]);
  });
});

describe("the confirmation (SPEC-0020, P5)", () => {
  it("opens with no form, the focus on Cancel and the button on, and writes nothing", async () => {
    show(OFFERED);
    await press();
    expect(screen.getByRole("dialog", { name: "Restart the rollout of MachineDeployment md-0" })).toBe(dialog());
    expect(document.activeElement).toBe(screen.getByTestId("capi-action-cancel"));
    expect(dialog()?.textContent).toContain(`PATCH MachineDeployment default/md-0spec.rollout.after: ${OLD} -> now`);
    expect([confirm().textContent, confirm().disabled]).toEqual(["Restart rollout", false]);
    expect(methods()).toEqual(["POST"]);
  });

  it("sends one request with the time of the API server, gives one notification, and the focus back", async () => {
    // The computer is 10 minutes ahead.
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 28, 15, 30, 31), toFake: ["Date"] });
    show(OFFERED);
    await press();
    await act(async () => confirm().click());

    expect(host.requests.slice(1)).toEqual([
      {
        cluster: "frame-cluster",
        method: "PATCH",
        url: PATH,
        headers: { "content-type": "application/json-patch+json" },
        body: [
          { op: "test", path: "/metadata/uid", value: "uid-md-0" },
          { op: "test", path: "/spec/rollout/after", value: OLD },
          { op: "replace", path: "/spec/rollout/after", value: "2026-12-28T15:20:31Z" },
        ],
      },
    ]);
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([
      {
        kind: "ok",
        message: "Asked to replace the 3 Machines of MachineDeployment md-0. Its details show how far it is.",
      },
    ]);
    expect(document.activeElement).toBe(button());
  });

  it("gives the focus back to the button when it is left, and sends nothing", async () => {
    show(OFFERED);
    await press();
    await act(async () => screen.getByTestId("capi-action-cancel").click());
    expect(document.activeElement).toBe(button());
    expect(methods()).toEqual(["POST"]);
  });
});

describe("the confirmation where the topology sets the date (SPEC-0020, P2, P10)", () => {
  const CLUSTER_PATH = "/apis/cluster.x-k8s.io/v1beta2/namespaces/default/clusters/md";
  const operationsAt = (index: number) => [
    { op: "test", path: "/metadata/uid", value: "uid-md" },
    { op: "test", path: `${LIST}/${index}/name`, value: "md-0" },
    { op: "test", path: `${LIST}/${index}/rollout/after`, value: OLD },
    { op: "replace", path: `${LIST}/${index}/rollout/after`, value: "2026-12-28T15:20:31Z" },
  ];

  it("asks who may patch the Cluster, and says what is written there", async () => {
    show(inTopology());
    await press();
    expect(host.requests).toMatchObject([
      {
        method: "POST",
        body: {
          spec: {
            resourceAttributes: {
              verb: "patch",
              group: "cluster.x-k8s.io",
              resource: "clusters",
              namespace: "default",
              name: "md",
            },
          },
        },
      },
    ]);
    expect(screen.getByRole("dialog", { name: "Restart the rollout of MachineDeployment md-0" })).toBe(dialog());
    expect(dialog()?.textContent).toContain(`PATCH Cluster default/md${LABEL}: ${OLD} -> now`);
  });

  it("is off for who may not patch the Cluster, which it names", async () => {
    host.answer.mockReturnValue({ status: 201, body: { status: { allowed: false } }, date: HEADER });
    show(inTopology());
    await press();
    expect(confirm().disabled).toBe(true);
    expect(said().textContent).toContain("patch clusters");
    expect(said().textContent).not.toContain("machinedeployments");
  });

  it("sends one request to the Cluster, and names the MachineDeployment in the notification", async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 28, 15, 20, 31), toFake: ["Date"] });
    show(inTopology());
    await press();
    await act(async () => confirm().click());
    expect(host.requests.slice(1)).toEqual([
      {
        cluster: "frame-cluster",
        method: "PATCH",
        url: CLUSTER_PATH,
        headers: { "content-type": "application/json-patch+json" },
        body: operationsAt(0),
      },
    ]);
    expect(host.notifications).toEqual([
      {
        kind: "ok",
        message: "Asked to replace the 3 Machines of MachineDeployment md-0. Its details show how far it is.",
      },
    ]);
  });

  it("writes at the index that the entry has by now, with nothing to take again", async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 28, 15, 20, 31), toFake: ["Date"] });

    const { becomes } = show(inTopology());

    await press();
    await becomes(inTopology(1));
    expect([said().textContent, confirm().disabled]).toEqual(["", false]);
    await act(async () => confirm().click());
    expect(host.requests.at(-1)).toMatchObject({ method: "PATCH", url: CLUSTER_PATH, body: operationsAt(1) });
  });

  it.each<[string, Restart, string, string]>([
    ["sets the date no more", OFFERED, "input-refused", "The topology of its Cluster does not set this date any more."],
    [
      "went with its Cluster",
      {
        ...off("Its Cluster was not read, so who sets this date is not known."),
        clusterNotFound: true,
      } as Restart,
      "gone",
      "The Cluster is not there any more.",
    ],
  ])("writes nothing once the topology %s", async (_what, next, state, words) => {
    const { becomes } = show(inTopology());

    await press();
    await becomes(next);
    expect([said().dataset.state, said().textContent, confirm().disabled]).toEqual([state, words, true]);
    expect(methods()).toEqual(["POST"]);
  });
});

describe("an open confirmation follows the object (SPEC-0020, P4, P8)", () => {
  it("stops at another date, and goes on from it", async () => {
    const { becomes } = show(OFFERED);
    const date = "2026-12-28T15:19:00Z";

    await press();
    await becomes({ ...OFFERED, from: date });
    expect([said().dataset.state, confirm().disabled]).toEqual(["changed", true]);
    fireEvent.click(screen.getByText("Go on"));
    await act(async () => confirm().click());
    expect(host.requests.at(-1)?.body).toContainEqual({ op: "test", path: "/spec/rollout/after", value: date });
  });

  // Another date is there as the write arrives, and the view does not have it yet.
  async function sendOver(date: string) {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 28, 15, 20, 31), toFake: ["Date"] });
    host.answer.mockImplementation(({ method }) => {
      if (method === "POST") return { status: 201, body: { status: { allowed: true } }, date: HEADER };
      if (method === "PATCH")
        return { status: 422, body: { message: "the server rejected our request" }, date: HEADER };
      return { status: 200, body: { metadata: { uid: "uid-md-0" }, spec: { rollout: { after: date } } }, date: HEADER };
    });
    show({
      ...OFFERED,
      counted: [CREATED, CREATED, CREATED].map((created) => ({ created, deleting: false, isNew: false })),
    });
    await press();
    await act(async () => confirm().click());
  }

  it("counts the Machines from before the date that an answer gave, and goes on from it", async () => {
    const date = "2026-12-28T15:20:00Z";

    await sendOver(date);
    expect([said().dataset.state, confirm().disabled]).toEqual(["changed", true]);
    expect(dialog()?.textContent).toContain(
      "This date has passed, and 3 Machines were created before it: a restart may be on already.",
    );
    fireEvent.click(screen.getByText("Go on"));
    await act(async () => confirm().click());
    expect(host.requests.filter(({ method }) => method === "PATCH").at(-1)?.body).toContainEqual({
      op: "test",
      path: "/spec/rollout/after",
      value: date,
    });
  });

  it("does not go on over a rollout that an answer found set to start later", async () => {
    await sendOver("2026-12-28T16:00:00Z");
    expect([said().dataset.state, said().textContent, confirm().disabled]).toEqual([
      "input-refused",
      "A rollout is already set to start at 2026-12-28T16:00:00Z.",
      true,
    ]);
    expect(screen.queryByText("Go on")).toBeNull();
  });

  it.each([
    ["went off", off("It is being deleted."), "input-refused", "It is being deleted."],
    [
      "is of an object that is gone",
      off("The MachineDeployment is not there any more.", true),
      "gone",
      "The MachineDeployment is not there any more.",
    ],
    [
      "is of a date that the topology sets now",
      inTopology(),
      "input-refused",
      "The topology of its Cluster sets this date now, and would put it back.",
    ],
  ])("says why its button %s", async (_what, next, state, words) => {
    const { becomes } = show(OFFERED);

    await press();
    await becomes(next);
    expect([said().dataset.state, said().textContent, confirm().disabled]).toEqual([state, words, true]);
    expect(dialog()?.textContent).not.toContain("What is written");
  });

  it("never passes to the object that the same place shows next", async () => {
    const { becomes } = show(OFFERED);

    await press();
    await becomes({
      ...OFFERED,
      object: { ...OBJECT, name: "md-1" },
      target: { ...OFFERED.target, name: "md-1", uid: "uid-md-1" },
      from: null,
    });
    expect(dialog()?.textContent).toContain(`default/md-0spec.rollout.after: ${OLD} -> now`);
    expect(confirm().disabled).toBe(false);
  });

  it("never says of its object what is true of the next one, whose date the topology sets", async () => {
    const { becomes } = show(OFFERED);

    await press();
    await becomes({ ...inTopology(1), object: { ...OBJECT, name: "md-1" } });
    expect(dialog()?.textContent).toContain(`default/md-0spec.rollout.after: ${OLD} -> now`);
    expect([said().textContent, confirm().disabled]).toEqual(["", false]);
  });

  it("never passes to it, not even after the topology set the date of its own", async () => {
    const { becomes } = show(OFFERED);

    await press();
    await becomes(inTopology());
    await becomes({ ...OFFERED, object: { ...OBJECT, name: "md-1" }, target: { ...OFFERED.target, name: "md-1" } });
    expect(said().textContent).toBe("The topology of its Cluster sets this date now, and would put it back.");
    expect(confirm().disabled).toBe(true);
  });

  it("renders nothing again while nothing of the object changes, and does when the clock is heard again", async () => {
    const { becomes } = show(OFFERED);

    await press();

    const plan = vi.spyOn(openedAction()?.action as Action<unknown>, "plan");

    await becomes(structuredClone(OFFERED));
    expect(plan).not.toHaveBeenCalled();
    act(() => hearServerDate({ status: 201, headers: new Headers({ date: "Mon, 28 Dec 2026 10:00:00 GMT" }) }));
    expect(plan).toHaveBeenCalled();
  });
});

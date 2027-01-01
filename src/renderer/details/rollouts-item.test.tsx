// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { goneRollouts } from "../../common/views/rollout-pause";
import { ActionDialog } from "../writes/action-dialog";
import { closeAction, openedAction } from "../writes/action-state";
import { PAUSE_ROLLOUTS, RESUME_ROLLOUTS, RolloutsItem } from "./rollouts-item";

import type { OfferedRollouts, RolloutsPause, RolloutsRow } from "../../common/views/rollout-pause";
import type { Action } from "../writes/action-state";

// The row Rollouts with its button (SPEC-0019, P7) and the confirmation of the frame with the module that writes, as they
// are, over the client of the stub: what leaves the frame is what these cases read. Which action is offered, and each
// line of the confirmation, are the cases of `rollout-pause.test.ts`.

const PATH = "/apis/cluster.x-k8s.io/v1beta2/namespaces/default/machinedeployments/md-0";
const OBJECT = { kind: "MachineDeployment", namespace: "default", name: "md-0", cluster: "md" } as const;
const NOT_PAUSED: RolloutsRow = { value: "not paused", remarks: [] };
const PAUSED: RolloutsRow = { value: "paused by spec.paused", remarks: ["One remark.", "Another remark."] };

const PAUSE: OfferedRollouts = {
  state: "offered",
  verb: "pause",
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
  from: null,
  facts: {
    machines: { upToDate: 1, all: 3 },
    rollingOut: true,
    underPause: "stops-halfway",
    upgradeWaits: false,
    onDelete: false,
    pausedWhole: false,
    datePassed: false,
    waiting: undefined,
    hold: undefined,
    olderHold: undefined,
    manager: "another-tool",
  },
};
const RESUME: OfferedRollouts = { ...PAUSE, verb: "resume", from: true };

function off(from: RolloutsPause, why = "It is being deleted."): RolloutsPause {
  return { state: "off", verb: from.verb, object: from.object, why, gone: false };
}

function viewOf(pausing: RolloutsPause | undefined) {
  return (
    <>
      <ActionDialog />
      {pausing === undefined ? null : (
        <RolloutsItem row={pausing.verb === "pause" ? NOT_PAUSED : PAUSED} pausing={pausing} testIds="some-kind" />
      )}
    </>
  );
}

function show(pausing: RolloutsPause) {
  const { rerender } = render(viewOf(pausing));

  return { becomes: (next: RolloutsPause | undefined) => act(async () => rerender(viewOf(next))) };
}

const buttonOf = (testId: string) => screen.getByTestId<HTMLButtonElement>(testId);
const pressOn = (testId: string) => act(async () => buttonOf(testId).click());
const confirm = () => screen.getByTestId<HTMLButtonElement>("capi-action-confirm");
const dialog = () => screen.queryByRole("dialog");
const said = () => screen.getByTestId("capi-action-state");
const methods = () => host.requests.map(({ method }) => method);
const TEST = { op: "test", path: "/metadata/uid", value: "uid-md-0" };

beforeEach(() => {
  host.reset();
  host.answer.mockImplementation(({ method }) => {
    if (method === "POST") return { status: 201, body: { status: { allowed: true } } };
    if (method === "PATCH") return { status: 200, body: { metadata: { uid: "uid-md-0" } } };
    throw new Error(`no answer for ${method}`);
  });
});

afterEach(() => {
  act(() => closeAction());
  cleanup();
});

describe("the row (SPEC-0019, P7)", () => {
  it("is there while nothing pauses the rollouts, with no remark, and ends with Pause rollouts", () => {
    show(PAUSE);
    expect(screen.getByTestId("some-kind-rollouts-value").textContent).toBe("not paused");
    expect(screen.queryByTestId("some-kind-rollouts-remarks")).toBeNull();
    expect(screen.getByTestId("some-kind-rollouts").textContent).toBe("Rolloutsnot paused Pause rollouts");
    expect(screen.queryByTestId(RESUME_ROLLOUTS)).toBeNull();
  });

  it("says what pauses them, with Resume rollouts and each remark under it", () => {
    show(RESUME);
    expect(screen.getByTestId("some-kind-rollouts-value").textContent).toBe("paused by spec.paused");
    expect(
      [...screen.getByTestId("some-kind-rollouts-remarks").querySelectorAll("p")].map((each) => each.textContent),
    ).toEqual(["One remark.", "Another remark."]);
    expect(buttonOf(RESUME_ROLLOUTS).textContent).toBe("Resume rollouts");
    expect(screen.queryByTestId(PAUSE_ROLLOUTS)).toBeNull();
  });

  it.each([
    [PAUSE, PAUSE_ROLLOUTS, "Pause rollouts of MachineDeployment md-0"],
    [RESUME, RESUME_ROLLOUTS, "Resume rollouts of MachineDeployment md-0"],
  ])("says what it acts on to who hears it alone, and asks nothing of the cluster ($verb)", (pausing, testId, name) => {
    show(pausing);
    expect(screen.getByRole("button", { name })).toBe(buttonOf(testId));
    expect(buttonOf(testId).getAttribute("aria-disabled")).toBeNull();
    expect(host.requests).toEqual([]);
  });

  it.each([
    [off(PAUSE), PAUSE_ROLLOUTS],
    [off(RESUME), RESUME_ROLLOUTS],
  ])("has its button off with why, a stop of Tab still, which opens nothing ($verb)", async (pausing, testId) => {
    show(pausing);

    const button = buttonOf(testId);

    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(document.getElementById(button.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      "It is being deleted.",
    );
    expect([button.disabled, button.tabIndex]).toEqual([false, 0]);
    await pressOn(testId);
    expect([openedAction(), host.requests]).toEqual([undefined, []]);
  });
});

describe("the confirmation (SPEC-0019, P7)", () => {
  it("opens over a Pause with what is written, what happens then and who else writes, and writes nothing", async () => {
    show(PAUSE);
    await pressOn(PAUSE_ROLLOUTS);

    expect(screen.getByRole("dialog", { name: "Pause the rollouts of MachineDeployment md-0" })).toBe(dialog());
    expect(document.activeElement).toBe(screen.getByTestId("capi-action-cancel"));

    const text = dialog()?.textContent;

    expect(text).toContain("PATCH MachineDeployment default/md-0spec.paused: not set -> true");
    expect(text).toContain("A change of its template waits: no Machine is replaced for it.");
    expect(text).toContain("The rollout stops halfway, with Machines of two kinds.");
    expect(text).toContain("Who else writes");
    expect(text).not.toContain("Who else writes this number");
    expect(text).toContain("another-tool wrote this field last, and can write it again.");
    expect([confirm().textContent, confirm().disabled]).toEqual(["Pause rollouts", false]);
    expect(methods()).toEqual(["POST"]);
  });

  it("opens over a Resume with the field that is taken away, and how many Machines are up to date", async () => {
    show(RESUME);
    await pressOn(RESUME_ROLLOUTS);

    expect(screen.getByRole("dialog", { name: "Resume the rollouts of MachineDeployment md-0" })).toBe(dialog());
    expect(dialog()?.textContent).toContain("spec.paused: true -> not set");
    expect(dialog()?.textContent).toContain("Its rollout starts at once: 1 of its 3 Machines is up to date.");
    expect([confirm().textContent, confirm().disabled]).toEqual(["Resume rollouts", false]);
  });

  it.each([
    [
      PAUSE,
      PAUSE_ROLLOUTS,
      [
        { op: "test", path: "/spec/paused", value: null },
        { op: "add", path: "/spec/paused", value: true },
      ],
      "Asked to pause the rollouts of MachineDeployment md-0.",
    ],
    [
      RESUME,
      RESUME_ROLLOUTS,
      [
        { op: "test", path: "/spec/paused", value: true },
        { op: "remove", path: "/spec/paused" },
      ],
      "Asked to resume the rollouts of MachineDeployment md-0.",
    ],
  ])("sends one PATCH and gives one notification ($verb)", async (pausing, testId, operations, message) => {
    show(pausing);
    await pressOn(testId);
    await act(async () => confirm().click());

    expect(host.requests.slice(1)).toEqual([
      {
        cluster: "frame-cluster",
        method: "PATCH",
        url: PATH,
        headers: { "content-type": "application/json-patch+json" },
        body: [TEST, ...operations],
      },
    ]);
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([{ kind: "ok", message }]);
  });

  it("gives the focus back to the button, which keeps it as its word becomes the other", async () => {
    const { becomes } = show(PAUSE);
    const button = buttonOf(PAUSE_ROLLOUTS);

    await pressOn(PAUSE_ROLLOUTS);
    await act(async () => confirm().click());
    expect(document.activeElement).toBe(button);
    await becomes(RESUME);
    expect(buttonOf(RESUME_ROLLOUTS)).toBe(button);
    expect(document.activeElement).toBe(button);
    expect(button.textContent).toBe("Resume rollouts");
  });
});

describe("an open confirmation follows the object (SPEC-0019, P7)", () => {
  it("stops at another value of the field, and goes on from it", async () => {
    const { becomes } = show(PAUSE);

    await pressOn(PAUSE_ROLLOUTS);
    await becomes({ ...PAUSE, from: false });
    expect([said().dataset.state, confirm().disabled]).toEqual(["changed", true]);
    expect(said().textContent).toContain("The pause changed while you were here.");
    fireEvent.click(screen.getByText("Show it as it is now"));
    expect(dialog()?.textContent).toContain("spec.paused: false -> true");
    await act(async () => confirm().click());
    expect(host.requests.at(-1)?.body).toEqual([
      TEST,
      { op: "test", path: "/spec/paused", value: false },
      { op: "replace", path: "/spec/paused", value: true },
    ]);
  });

  it.each<[string, RolloutsPause, string, RolloutsPause, string, string]>([
    [
      "a Pause of what somebody paused",
      PAUSE,
      PAUSE_ROLLOUTS,
      RESUME,
      "Its rollouts are paused already.",
      "Pause the rollouts of MachineDeployment md-0",
    ],
    [
      "a Resume of what somebody resumed",
      RESUME,
      RESUME_ROLLOUTS,
      PAUSE,
      "Its rollouts are not paused any more.",
      "Resume the rollouts of MachineDeployment md-0",
    ],
  ])(
    "has nothing left to do for %s, and never becomes the other action",
    async (_what, first, testId, next, words, title) => {
      const { becomes } = show(first);

      await pressOn(testId);
      await becomes(next);
      expect([said().dataset.state, said().textContent, confirm().disabled]).toEqual(["changed", words, true]);
      expect(screen.queryByText("Show it as it is now")).toBeNull();
      expect(screen.getByRole("dialog", { name: title })).toBe(dialog());
      expect(methods()).toEqual(["POST"]);
    },
  );

  it.each([
    ["is being deleted", off(PAUSE), "input-refused", "It is being deleted."],
    ["is gone", goneRollouts(PAUSE), "gone", "The MachineDeployment is not there any more."],
  ])("says when its object %s", async (_what, next, state, words) => {
    const { becomes } = show(PAUSE);

    await pressOn(PAUSE_ROLLOUTS);
    await becomes(next);
    expect([said().dataset.state, said().textContent, confirm().disabled]).toEqual([state, words, true]);
  });

  it.each([
    ["another name", { ...OBJECT, name: "md-1" }],
    ["another namespace", { ...OBJECT, namespace: "other" }],
  ])("never passes to the object of %s that the same place shows next", async (_what, object) => {
    const { becomes } = show(PAUSE);

    await pressOn(PAUSE_ROLLOUTS);
    await becomes({ ...RESUME, object });
    expect([said().textContent, confirm().disabled]).toEqual(["", false]);
    expect(dialog()?.textContent).toContain("spec.paused: not set -> true");
  });

  it("renders nothing again while nothing of the object changes", async () => {
    const { becomes } = show(PAUSE);

    await pressOn(PAUSE_ROLLOUTS);

    const plan = vi.spyOn(openedAction()?.action as Action<unknown>, "plan");

    await becomes(structuredClone(PAUSE));
    expect(plan).not.toHaveBeenCalled();
  });
});

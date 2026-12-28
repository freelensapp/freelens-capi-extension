// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { viewHostOfMocks } from "../../../test/view-host";
import { pausedObjectsOf, pausePlanOf, pauseVerbsOf } from "../../common/views/pause";
import { closeAction, openedAction } from "../writes/action-state";
import { DetailsDrawer } from "./details-drawer";
import { MachineDetailsDrawer } from "./machine-details-drawer";
import {
  PAUSE_ICON,
  PAUSED_OBJECTS,
  PausedObjectsRow,
  PauseToolbar,
  pauseActionOf,
  RESUME_ICON,
  RESUME_TEXT,
  ResumeButton,
} from "./pause-button";

import type { PausedObjects, PauseInput, PauseSource, PauseVerb } from "../../common/views/pause";
import type { MachineSource } from "./machine-details";

// The controls of the pause and its row (SPEC-0019, U3, the drawn half), over a source of the test: what `pause.ts` says
// of an input has its own cases, and those of the pages give both together.
vi.mock("../../common/views/pause", () => ({ pauseVerbsOf: vi.fn(), pausePlanOf: vi.fn(), pausedObjectsOf: vi.fn() }));

interface Told {
  readonly verbs: readonly PauseVerb[];
  readonly objects?: PausedObjects;
}

const told = observable.box<Told>({ verbs: [] }, { deep: false });
// Each call gives what the store has at that moment.
const source: PauseSource = () => told.get() as unknown as PauseInput;
const CLUSTER = { namespace: "default", name: "md" };

const tell = (next: Told) => act(async () => runInAction(() => told.set(next)));
const icons = () => [PAUSE_ICON, RESUME_ICON].filter((testId) => screen.queryByTestId(testId) !== null);

beforeEach(() => {
  host.reset();
  runInAction(() => told.set({ verbs: [] }));
  vi.mocked(pauseVerbsOf).mockImplementation((input) => (input as unknown as Told).verbs);
  vi.mocked(pausedObjectsOf).mockImplementation((input) => (input as unknown as Told).objects);
});

afterEach(() => {
  act(() => closeAction());
  cleanup();
});

describe("the action", () => {
  it.each([
    ["pause", "Pause Cluster md"],
    ["resume", "Resume Cluster md"],
  ] as const)("of %s names the Cluster, and its plan reads the source again at each call", (verb, title) => {
    const action = pauseActionOf(verb, { cluster: CLUSTER, source });

    expect([action.title, action.object, action.Form]).toEqual([
      title,
      { kind: "Cluster", namespace: "default", name: "md", cluster: undefined },
      undefined,
    ]);

    const [first, second]: Told[] = [{ verbs: ["pause"] }, { verbs: ["resume"] }];

    for (const each of [first, second]) {
      runInAction(() => told.set(each));
      action.plan(undefined);
      expect(vi.mocked(pausePlanOf)).toHaveBeenLastCalledWith(verb, CLUSTER, each, expect.any(Number));
    }
  });
});

describe("the toolbar (SPEC-0019, P2; SPEC-0018, G11)", () => {
  it("has the icon of each action that is offered, and follows the store", async () => {
    render(<PauseToolbar cluster={CLUSTER} source={source} />);
    expect(icons()).toEqual([]);

    await tell({ verbs: ["pause"] });
    expect(icons()).toEqual([PAUSE_ICON]);
    await tell({ verbs: ["pause", "resume"] });
    expect(icons()).toEqual([PAUSE_ICON, RESUME_ICON]);
    await tell({ verbs: ["resume"] });
    expect(icons()).toEqual([RESUME_ICON]);
  });

  it.each([
    ["pause", PAUSE_ICON, "pause", "Pause this Cluster"],
    ["resume", RESUME_ICON, "play_arrow", "Resume this Cluster"],
  ] as const)(
    "names %s by its tooltip, and opens it, from a button that the keyboard presses too",
    async (verb, testId, material, name) => {
      await tell({ verbs: [verb] });
      render(<PauseToolbar cluster={CLUSTER} source={source} />);

      const icon = screen.getByRole("button", { name });

      expect([icon.tagName, icon.dataset.testid, icon.tabIndex]).toEqual(["BUTTON", testId, 0]);
      expect(icon.querySelector("[data-icon]")?.getAttribute("data-icon")).toBe(material);
      act(() => icon.focus());
      expect(screen.getByText(name)).toBeDefined();

      fireEvent.click(icon);
      expect([openedAction()?.action.title, openedAction()?.opener]).toEqual([
        verb === "pause" ? "Pause Cluster md" : "Resume Cluster md",
        icon,
      ]);
    },
  );

  it("gives the focus to the icon that takes the place of the one that had it", async () => {
    await tell({ verbs: ["pause"] });
    render(<PauseToolbar cluster={CLUSTER} source={source} />);
    act(() => screen.getByTestId(PAUSE_ICON).focus());
    await tell({ verbs: ["resume"] });

    expect(document.activeElement).toBe(screen.getByTestId(RESUME_ICON));
  });

  it("gives it once the confirmation has closed, when the store was faster than the answer", async () => {
    await tell({ verbs: ["pause"] });
    render(
      <>
        <PauseToolbar cluster={CLUSTER} source={source} />
        <button type="button">in the dialog</button>
      </>,
    );

    const inDialog = screen.getByText("in the dialog");

    act(() => screen.getByTestId(PAUSE_ICON).focus());
    fireEvent.click(screen.getByTestId(PAUSE_ICON));
    act(() => inDialog.focus());
    await tell({ verbs: ["resume"] });
    expect(document.activeElement).toBe(inDialog);

    await act(async () => {
      inDialog.blur();
      closeAction();
    });
    expect(document.activeElement).toBe(screen.getByTestId(RESUME_ICON));
  });

  it("takes the focus from nothing else, nor when the icon did not have it", async () => {
    await tell({ verbs: ["pause"] });
    render(
      <>
        <PauseToolbar cluster={CLUSTER} source={source} />
        <button type="button">elsewhere</button>
      </>,
    );
    await tell({ verbs: ["resume"] });
    expect(document.activeElement).toBe(document.body);

    act(() => screen.getByTestId(RESUME_ICON).focus());
    act(() => screen.getByText("elsewhere").focus());
    act(() => screen.getByText("elsewhere").blur());
    await tell({ verbs: ["pause"] });
    expect(document.activeElement).toBe(document.body);
  });
});

describe("the toolbar of the drawers of the other kinds (SPEC-0018, G11)", () => {
  const toolbar = <button type="button">an action</button>;
  const nothing = () => undefined;

  it.each([
    [
      "the one that they share",
      <DetailsDrawer
        key="shared"
        testId="a"
        open
        title="A"
        address="a"
        close={nothing}
        focusName={nothing}
        toolbar={toolbar}
      >
        {null}
      </DetailsDrawer>,
    ],
    [
      "that of a Machine",
      <MachineDetailsDrawer
        key="machine"
        address={{ state: "invalid", value: "x" }}
        page={{} as MachineSource}
        host={viewHostOfMocks()}
        close={nothing}
        focusName={nothing}
        toolbar={toolbar}
      />,
    ],
  ])("holds what it is given, in %s", (_name, drawer) => {
    render(drawer);
    expect(screen.getByTestId("host-drawer-title").nextElementSibling?.textContent).toBe("an action");
  });
});

describe("the button Resume (SPEC-0019, Where the actions are)", () => {
  it("is there while the action is offered, says what it resumes, and opens it with no click on what holds it", async () => {
    const onClick = vi.fn();

    render(
      <div onClick={onClick}>
        <ResumeButton cluster={CLUSTER} source={source} />
      </div>,
    );
    expect(screen.queryByTestId(RESUME_TEXT)).toBeNull();
    await tell({ verbs: ["pause"] });
    expect(screen.queryByTestId(RESUME_TEXT)).toBeNull();
    await tell({ verbs: ["pause", "resume"] });

    const button = screen.getByRole<HTMLButtonElement>("button", { name: "Resume this Cluster" });

    expect([button.dataset.testid, button.textContent, button.type]).toEqual([RESUME_TEXT, "Resume", "button"]);
    // The walk of the pass follows such a button as a reference to a view.
    expect(button.dataset.capiOpens).toBeUndefined();
    act(() => void fireEvent.click(button));
    expect([openedAction()?.action.title, openedAction()?.opener]).toEqual(["Resume Cluster md", button]);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("the row Paused objects (SPEC-0019, P6)", () => {
  it("is there when there is something to say, waits while a kind loads, and has a line for each sentence", async () => {
    render(<PausedObjectsRow source={source} />);
    expect(screen.queryByTestId(PAUSED_OBJECTS)).toBeNull();

    await tell({ verbs: [], objects: { state: "loading" } });
    expect(screen.getByTestId(PAUSED_OBJECTS).textContent).toBe("Paused objects");
    expect(screen.getByTestId("capi-details-spinner")).toBeDefined();

    await tell({ verbs: [], objects: { state: "counted", lines: ["9 of 11.", "The tree counts every object."] } });
    expect(screen.queryByTestId("capi-details-spinner")).toBeNull();
    expect([...screen.getByTestId(PAUSED_OBJECTS).querySelectorAll("div")].map((line) => line.textContent)).toEqual([
      "9 of 11.",
      "The tree counts every object.",
    ]);
  });
});

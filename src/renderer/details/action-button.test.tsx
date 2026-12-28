// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { closeAction, openedAction } from "../writes/action-state";
import { ActionButton } from "./action-button";

import type { ActionPlan } from "../writes/action-state";

// The button of any action (SPEC-0018, G11, P4, H8), with an action of the test. The confirmation itself is the case of
// `action-dialog.test.tsx`: here it is what was opened, and what it reads.

interface Value {
  readonly name: string;
  readonly from: number;
  readonly off?: string;
  readonly none?: boolean;
}

const VALUE: Value = { name: "md-0", from: 3 };

function buttonOf(value: Value) {
  return (
    <ActionButton<Value, undefined>
      label="Act"
      testId="act"
      value={value}
      isSame={(one, other) => one.name === other.name}
      button={
        value.none
          ? undefined
          : {
              name: `Act on ${value.name}`,
              off: value.off,
              actionOf: (read) => ({
                title: `Act on ${value.name}`,
                object: { kind: "MachineDeployment", namespace: "default", name: value.name, cluster: undefined },
                initial: undefined,
                // What the confirmation reads of the value, in one text.
                plan: () => ({ confirm: JSON.stringify(read()) }) as ActionPlan,
              }),
            }
      }
    />
  );
}

function show(value: Value) {
  const { rerender } = render(buttonOf(value));

  return { becomes: (next: Value | undefined) => rerender(next === undefined ? <div /> : buttonOf(next)) };
}

const button = () => screen.getByTestId<HTMLButtonElement>("act");
const press = () => act(() => button().click());
const read = () => JSON.parse(openedAction()?.action.plan(undefined).confirm ?? "null");

beforeEach(() => {
  host.reset();
});

afterEach(() => {
  act(() => closeAction());
  cleanup();
});

describe("the button of an action (SPEC-0018, P4)", () => {
  it("has its word, and the object in its name alone, and is on", () => {
    show(VALUE);
    expect(button().textContent).toBe("Act");
    expect(screen.getByRole("button", { name: "Act on md-0" })).toBe(button());
    expect([button().getAttribute("aria-disabled"), button().getAttribute("aria-describedby")]).toEqual([null, null]);
    expect(button().hasAttribute("data-capi-opens")).toBe(false);
  });

  it("opens its action, with itself as what has the focus after", () => {
    show(VALUE);
    press();
    expect([openedAction()?.action.title, openedAction()?.opener]).toEqual(["Act on md-0", button()]);
  });

  it("keeps its click from what holds it, on and off", () => {
    const outside = vi.fn();
    const { rerender } = render(<div onClick={outside}>{buttonOf(VALUE)}</div>);

    press();
    rerender(<div onClick={outside}>{buttonOf({ ...VALUE, off: "Why." })}</div>);
    press();
    expect(outside).not.toHaveBeenCalled();
  });

  it("is off with why as its description, keeps its stop of Tab, and opens nothing", () => {
    show({ ...VALUE, off: "It is being deleted." });

    const described = document.getElementById(button().getAttribute("aria-describedby") ?? "");

    expect([button().getAttribute("aria-disabled"), described?.textContent]).toEqual(["true", "It is being deleted."]);
    expect([button().disabled, button().tabIndex]).toEqual([false, 0]);
    press();
    expect(openedAction()).toBeUndefined();
  });

  it("does not even ask for its action while it is off", () => {
    const actionOf = vi.fn();

    render(
      <ActionButton
        label="Act"
        testId="act"
        button={{ name: "Act on md-0", off: "It is paused.", actionOf }}
        value={VALUE}
        isSame={() => true}
      />,
    );
    press();
    expect(actionOf).not.toHaveBeenCalled();
    expect(openedAction()).toBeUndefined();
  });

  it("shows why under the pointer and under the focus, with its dates in the time of the host", () => {
    show({ ...VALUE, off: "Set to start at 2026-12-28T15:20:31Z." });
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.mouseEnter(button());
    expect(screen.getByRole("tooltip").textContent).toBe("Set to start at 2026-12-28T15:20:31Z.");
    expect(screen.getByRole("tooltip").querySelector("time")?.textContent).toBe("2026-12-28T15:20:31Z");
    fireEvent.mouseLeave(button());
    expect(screen.queryByRole("tooltip")).toBeNull();
    act(() => button().focus());
    expect(screen.getByRole("tooltip")).not.toBeNull();
    act(() => button().blur());
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});

describe("what the open confirmation reads (SPEC-0018, G2)", () => {
  it("follows the value of each render, one with no button too", () => {
    const { becomes } = show(VALUE);

    press();
    becomes({ ...VALUE, from: 4 });
    expect(read()).toEqual({ name: "md-0", from: 4 });
    becomes({ ...VALUE, off: "Why." });
    expect(read()).toMatchObject({ off: "Why." });
    becomes({ ...VALUE, none: true });
    expect(screen.queryByTestId("act")).toBeNull();
    expect(read()).toMatchObject({ none: true });
  });

  it("never passes to another object in the same place, not even after a value with no button, and comes back to its own", () => {
    const { becomes } = show(VALUE);

    press();
    becomes({ ...VALUE, none: true });
    becomes({ name: "md-1", from: 1 });
    expect(read()).toEqual({ ...VALUE, none: true });
    becomes({ ...VALUE, from: 5 });
    expect(read()).toEqual({ name: "md-0", from: 5 });
  });

  it("stays as it was once the button left the view", () => {
    const { becomes } = show(VALUE);

    press();
    becomes(undefined);
    expect(read()).toEqual(VALUE);
  });
});

// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { focusBackLater, useDrawerClose } from "./drawer-focus";

import type { DrawerClosing } from "./drawer-focus";

// The focus rules that the three drawers of the extension share (SPEC-0004, P15; SPEC-0005, P17; SPEC-0028, P17):
// how a drawer tells a click outside from the other ways of closing it, by the click that the window sees first, and
// whether the focus may go back to what opened the details; and the focus given back once more, once every listener
// of the event that closed the details has run. The cases of the pages of the Clusters, of the Machines and of the tree
// are the cases of each drawer; these are the cases of the hook alone, with a planted click.

const TEST_ID = "the-drawer";

// A drawer of the test: a box with a control inside, and a control outside it.
function Markup() {
  return (
    <>
      <input data-testid="outside" />
      <div data-testid={TEST_ID}>
        <input data-testid="inside" />
      </div>
    </>
  );
}

// The host closes its drawer on a click outside from a listener on the window, in the bubble phase: the hook has
// recorded the target of that click before, in the capture phase.
function closeOnClickOf(element: HTMLElement, close: () => void): void {
  const listener = () => close();

  window.addEventListener("click", listener);
  fireEvent.click(element);
  window.removeEventListener("click", listener);
}

beforeEach(() => {
  host.reset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("how a drawer closes (SPEC-0004, P15)", () => {
  const closingOf = (how: (close: () => void) => void, open = true): DrawerClosing[] => {
    const closings: DrawerClosing[] = [];
    let close: () => void = () => undefined;

    function Probe() {
      close = useDrawerClose(open, TEST_ID, (closing) => closings.push(closing));
      return null;
    }

    render(
      <>
        <Markup />
        <Probe />
      </>,
    );
    how(() => close());
    return closings;
  };

  it("tells a click outside that left the focus on a control outside: the focus does not go back", () => {
    const closings = closingOf((close) => {
      const outside = screen.getByTestId("outside");

      // The press of the click gives the focus to the control under it, before the click closes the drawer.
      outside.focus();
      closeOnClickOf(outside, close);
    });

    expect(closings).toEqual([{ back: false, outside: true }]);
  });

  it("tells a click outside that left the focus on the body, or in the drawer: the focus goes back", () => {
    const onBody = closingOf((close) => closeOnClickOf(document.body, close));

    expect(document.activeElement).toBe(document.body);
    expect(onBody).toEqual([{ back: true, outside: true }]);
    cleanup();

    const inDrawer = closingOf((close) => {
      screen.getByTestId("inside").focus();
      closeOnClickOf(screen.getByTestId("outside"), close);
    });

    expect(inDrawer).toEqual([{ back: true, outside: true }]);
  });

  it("tells a click inside the drawer, as on its close icon, from a click outside", () => {
    const closings = closingOf((close) => {
      screen.getByTestId("outside").focus();
      closeOnClickOf(screen.getByTestId("inside"), close);
    });

    expect(closings).toEqual([{ back: true, outside: false }]);
  });

  it("tells Escape, with no click recorded: not outside, and the focus goes back whatever holds it", () => {
    const closings = closingOf((close) => {
      screen.getByTestId("outside").focus();
      close();
    });

    expect(closings).toEqual([{ back: true, outside: false }]);
  });

  it("forgets the click once every listener of it has run, so that a later Escape is no click outside", () => {
    vi.useFakeTimers();

    const closings = closingOf((close) => {
      const outside = screen.getByTestId("outside");

      outside.focus();
      fireEvent.click(outside);
      vi.runAllTimers();
      close();
    });

    expect(closings).toEqual([{ back: true, outside: false }]);
  });

  it("records no click while the drawer is closed", () => {
    const closings = closingOf((close) => {
      const outside = screen.getByTestId("outside");

      outside.focus();
      closeOnClickOf(outside, close);
    }, false);

    expect(closings).toEqual([{ back: true, outside: false }]);
  });
});

describe("the focus given back once more (SPEC-0028, P17)", () => {
  it("focuses once every listener has run, when nothing holds the focus and the details of the host are closed", () => {
    vi.useFakeTimers();

    const focus = vi.fn();

    focusBackLater(focus);
    expect(focus).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it("never takes the focus from a control that took it meanwhile, nor while the details of the host stay open", () => {
    vi.useFakeTimers();
    render(<Markup />);

    const focus = vi.fn();

    focusBackLater(focus);
    screen.getByTestId("outside").focus();
    vi.runAllTimers();
    expect(focus).not.toHaveBeenCalled();

    screen.getByTestId("outside").blur();
    act(() => runInAction(() => host.params.set("kube-details", "/api/v1/namespaces/x")));
    focusBackLater(focus);
    vi.runAllTimers();
    expect(focus).not.toHaveBeenCalled();

    act(() => runInAction(() => host.params.set("kube-details", "")));
    focusBackLater(focus);
    vi.runAllTimers();
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it("is cancelled by what it returns", () => {
    vi.useFakeTimers();

    const focus = vi.fn();
    const cancel = focusBackLater(focus);

    cancel();
    vi.runAllTimers();
    expect(focus).not.toHaveBeenCalled();
  });
});

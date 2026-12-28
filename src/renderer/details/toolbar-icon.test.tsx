// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { ToolbarIcon } from "./toolbar-icon";

// The icon of an action on the whole object, in the toolbar of its drawer (SPEC-0018, G11, H8; SPEC-0021, "Where the
// controls are"), on and off.

const onPress = vi.fn();
const outside = vi.fn();
const icon = () => screen.getByTestId<HTMLButtonElement>("the-icon");
const tooltip = () => screen.queryByRole("tooltip")?.textContent;

function show(why?: string) {
  const view = (now?: string) => (
    <div onClick={outside}>
      <ToolbarIcon testId="the-icon" icon="delete" label="Delete this one" why={now} onPress={onPress} />
    </div>
  );
  const { rerender } = render(view(why));

  return (now?: string) => rerender(view(now));
}

beforeEach(() => {
  host.reset();
  onPress.mockClear();
  outside.mockClear();
});

afterEach(cleanup);

describe("the icon while it is on", () => {
  it("is one button with the icon of the host and its name, and one stop of Tab", () => {
    show();
    expect(screen.getByRole("button", { name: "Delete this one" })).toBe(icon());
    expect(icon().type).toBe("button");
    expect(icon().querySelector("[data-icon]")?.getAttribute("data-icon")).toBe("delete");
    // The icon of the host inside is no stop of its own.
    expect(document.querySelectorAll("[tabindex]")).toHaveLength(0);
    expect(icon().tabIndex).toBe(0);
    expect([icon().getAttribute("aria-disabled"), icon().getAttribute("aria-describedby")]).toEqual([null, null]);
    // The walk of the pass follows what opens an object of the extension, and this opens none.
    expect(icon().hasAttribute("data-capi-opens")).toBe(false);
  });

  it("hands the button to who opens the confirmation, and keeps the click from what holds it", () => {
    show();
    fireEvent.click(icon());
    expect(onPress.mock.calls).toEqual([[icon()]]);
    expect(outside).not.toHaveBeenCalled();
  });

  it("says its name in the tooltip of the host, under the pointer and with the focus", () => {
    show();
    expect(tooltip()).toBeUndefined();
    fireEvent.mouseEnter(icon());
    expect(tooltip()).toBe("Delete this one");
    fireEvent.mouseLeave(icon());
    expect(tooltip()).toBeUndefined();
    act(() => icon().focus());
    expect(tooltip()).toBe("Delete this one");
    act(() => icon().blur());
    expect(tooltip()).toBeUndefined();
  });
});

describe("the icon while it is off", () => {
  it("keeps its stop of Tab and its name, and says why in its description and in its tooltip", () => {
    show("It cannot go now.");
    expect(screen.getByRole("button", { name: "Delete this one" })).toBe(icon());
    expect(icon().getAttribute("aria-disabled")).toBe("true");
    // Never `disabled`, which takes a button out of the order of Tab.
    expect(icon().disabled).toBe(false);
    expect(document.getElementById(icon().getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      "It cannot go now.",
    );
    act(() => icon().focus());
    expect(document.activeElement).toBe(icon());
    expect(tooltip()).toBe("It cannot go now.");
    // The look of an icon of the host that is off.
    expect(icon().querySelector("[data-icon]")?.getAttribute("data-disabled")).toBe("true");
  });

  it("does nothing at a click, which stops there too", () => {
    show("It cannot go now.");
    fireEvent.click(icon());
    expect(onPress).not.toHaveBeenCalled();
    expect(outside).not.toHaveBeenCalled();
  });

  it("is the same button as it goes off and on again, with the focus kept", () => {
    const becomes = show();
    const first = icon();

    act(() => first.focus());
    becomes("It cannot go now.");
    expect(icon()).toBe(first);
    expect(document.activeElement).toBe(first);
    becomes();
    expect(icon().hasAttribute("aria-disabled")).toBe(false);
    fireEvent.click(icon());
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

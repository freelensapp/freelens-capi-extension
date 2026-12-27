// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAPTURE } from "../../../test/fixture-sets";
import { host } from "../../../test/freelens-extensions";
import { viewHostOfMocks } from "../../../test/view-host";
import { extensionConfigFixtures, extensionSourceOf, hostObjects } from "../../../test/view-sources";
import { parseExtensionConfigAddress } from "../../common/views/details-address";
import { ExtensionConfigDetailsDrawer } from "./extension-config-details-drawer";

// The cases of SPEC-0015, "Tests", "Unit", `extension-config-details-drawer.test.tsx`: the drawer over the list, closed
// with no value, titled by the ExtensionConfig that its value names, another one in the same drawer, and a value that is
// no name, said as written.

const DRAWER = "capi-extension-config-details";
const SOURCE = () => extensionSourceOf(hostObjects(extensionConfigFixtures()));

function drawerOf(value: string, close = vi.fn(), focusName = vi.fn()) {
  return (
    <ExtensionConfigDetailsDrawer
      address={parseExtensionConfigAddress(value)}
      page={SOURCE()}
      host={viewHostOfMocks()}
      close={close}
      focusName={focusName}
    />
  );
}

const title = () => within(screen.getByTestId(DRAWER)).getByTestId("host-drawer-title").textContent;

beforeEach(() => {
  host.reset();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the drawer of the runtime extensions (SPEC-0015, P1, P11)", () => {
  it("is closed while the page has no value", () => {
    render(drawerOf(""));

    expect(screen.queryByTestId(DRAWER)).toBeNull();
    expect(screen.queryByTestId("capi-extension-config-details-view")).toBeNull();
  });

  it("is titled by the extension that the value names, with its details, metadata first, and goes to another in the same drawer", () => {
    const { rerender } = render(drawerOf("discovered"));

    expect(title()).toBe("ExtensionConfig: discovered");
    expect(screen.getByTestId("capi-details-section-metadata")).toBeDefined();
    expect(screen.queryByTestId("capi-extension-config-last-discovery")).toBeNull();
    rerender(drawerOf("not-discovered"));
    expect(title()).toBe("ExtensionConfig: not-discovered");
    expect(screen.getByTestId("capi-extension-config-last-discovery")).toBeDefined();
  });

  it("closes on its icon, and gives the focus back to the name of the extension", () => {
    const close = vi.fn();
    const focusName = vi.fn();
    const { rerender } = render(drawerOf("discovered", close, focusName));

    fireEvent.click(screen.getByTestId(`${DRAWER}-close`));
    expect(close).toHaveBeenCalledTimes(1);
    rerender(drawerOf("", close, focusName));
    expect(focusName.mock.calls).toEqual([["discovered"]]);
  });

  it("says that a value names no ExtensionConfig, as written, with no view", () => {
    render(drawerOf("team-a/blue"));

    expect(title()).toBe("ExtensionConfig");
    expect(screen.getByTestId("capi-details-invalid").textContent).toBe(
      'The address names no ExtensionConfig: the value of details is "team-a/blue", which is not the name of one.',
    );
    expect(screen.queryByTestId("capi-extension-config-details-view")).toBeNull();
  });
});

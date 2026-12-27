// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { viewHostOfMocks } from "../../../test/view-host";
import { parseIPAddressesAddress } from "../../common/views/details-address";
import { IPAddressDetailsDrawer } from "./ip-address-details-drawer";

import type * as DetailsModule from "./ip-address-details";
import type { IPAddressSource } from "./ip-address-details";

// The drawer of the page of the IP addresses (SPEC-0015, P1, P7), from the value of its parameter: the view of a claim
// or that of an address, with the reads of the page, the metadata and the ways to the other views; its title for each
// kind and for a value that names none, with its words; and the focus, given back by that value. The two views have
// their cases in `ip-address-details.test.tsx`, and the page the elements that take the focus.

// What each of the two views was given, by its kind.
const given = vi.hoisted(() => [] as [string, Record<string, unknown>][]);

vi.mock("./ip-address-details", async (importOriginal) => {
  const actual = await importOriginal<typeof DetailsModule>();
  const viewOf = (kind: string) => (props: object) => {
    given.push([kind, { ...props }]);
    return <p>{`the view of an ${kind}`}</p>;
  };

  return {
    ...actual,
    SourcedIPAddressClaimView: viewOf("IPAddressClaim"),
    SourcedIPAddressView: viewOf("IPAddress"),
  };
});

const PAGE = { the: "reads of the page" } as unknown as IPAddressSource;

function shown(value: string) {
  const viewHost = viewHostOfMocks();
  const close = vi.fn();
  const focusName = vi.fn();
  const drawer = (of: string) => (
    <IPAddressDetailsDrawer
      address={parseIPAddressesAddress(of)}
      page={PAGE}
      host={viewHost}
      close={close}
      focusName={focusName}
    />
  );
  const { rerender } = render(drawer(value));

  return { viewHost, close, focusName, show: (of: string) => rerender(drawer(of)) };
}

const drawer = () => screen.queryByTestId("capi-ip-address-claim-details");
const title = () =>
  within(screen.getByTestId("capi-ip-address-claim-details")).getByTestId("host-drawer-title").textContent;

beforeEach(() => {
  host.reset();
  given.length = 0;
});

afterEach(cleanup);

describe("the drawer of the IP addresses (SPEC-0015, P1, P7)", () => {
  it("is closed while the page has no value", () => {
    shown("");

    expect(drawer()).toBeNull();
    expect(given).toEqual([]);
  });

  it.each([
    ["IPAddressClaim", "team-a/blue"],
    ["IPAddress", "address/team-a/blue"],
  ])(
    "shows the %s that the value %s names, under its kind and its name, from the reads of the page, with the metadata",
    (kind, value) => {
      const { viewHost } = shown(value);

      expect(title()).toBe(`${kind}: blue`);
      expect(given).toEqual([
        [kind, { page: PAGE, namespace: "team-a", name: "blue", host: viewHost, metadata: true }],
      ]);
      expect(screen.queryByTestId("capi-details-invalid")).toBeNull();
    },
  );

  it("goes from one kind to the other in the same drawer", () => {
    const { show } = shown("team-a/blue");

    show("address/team-a/blue");

    expect(title()).toBe("IPAddress: blue");
    expect(given.map(([kind]) => kind)).toEqual(["IPAddressClaim", "IPAddress"]);
  });

  it("says that a value names no object of the two kinds, as written, with no view", () => {
    shown("address/one/two/three");

    expect(title()).toBe("IPAddressClaim");
    expect(screen.getByTestId("capi-details-invalid").textContent).toBe(
      'The address names no IPAddressClaim and no IPAddress: the value of details is "address/one/two/three", which is neither <namespace>/<name> nor address/<namespace>/<name>.',
    );
    expect(screen.getByTestId("capi-details-invalid").getAttribute("role")).toBe("status");
    expect(given).toEqual([]);
  });

  it.each(["team-a/blue", "address/team-a/blue"])(
    "closes through the page, and gives the focus back by the value %s",
    (value) => {
      const { close, focusName, show } = shown(value);

      fireEvent.click(screen.getByTestId("capi-ip-address-claim-details-close"));
      expect(close).toHaveBeenCalledTimes(1);
      show("");

      expect(drawer()).toBeNull();
      expect(focusName.mock.calls).toEqual([[value]]);
    },
  );
});

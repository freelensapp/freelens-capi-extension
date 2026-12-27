// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SHOWN_ADDRESSES, UnclaimedAddresses } from "./unclaimed-addresses";

import type { UnclaimedEntry } from "../../common/views/ip-address-cells";
import type { UnclaimedAddressesProps } from "./unclaimed-addresses";

// The notice of the addresses with no claim (SPEC-0015, P9), from its entries: nothing for none, the count in the
// singular and in the plural, five entries, then "Show all <n>", which shows them all and hides them again; and each
// address a button that opens the details of its IPAddress. Which addresses it holds, under the search and the filter by
// Cluster, is a case of `ip-address-cells.test.ts` and of the page.

const entries = (count: number): UnclaimedEntry[] =>
  Array.from({ length: count }, (_, index) => ({
    key: `n/address-${index + 1}`,
    text: `10.0.0.${index + 1}/24`,
    why: `claim claim-${index + 1} not found`,
  }));

const shown = () => screen.queryAllByTestId("capi-unclaimed-addresses-entry").map((entry) => entry.textContent);
const title = () => screen.getByTestId("capi-unclaimed-addresses-title");
const button = () => screen.queryByTestId("capi-unclaimed-addresses-all") as HTMLButtonElement | null;

afterEach(cleanup);

describe("the notice of the addresses with no claim (SPEC-0015, P9)", () => {
  it("is not there with no address", () => {
    const { container } = render(<UnclaimedAddresses entries={[]} open={vi.fn()} />);

    expect(container.childNodes).toHaveLength(0);
  });

  it("says one address in the singular, with the address and why, and announces its title alone", () => {
    render(<UnclaimedAddresses entries={entries(1)} open={vi.fn()} />);

    expect(title().textContent).toBe("1 address with no claim");
    expect(title().getAttribute("role")).toBe("status");
    expect(screen.getAllByRole("status")).toEqual([title()]);
    expect(shown()).toEqual(["10.0.0.1/24: claim claim-1 not found"]);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("makes each address a button, with a label that has its text and names its IPAddress, and the value of the parameter of its details, which opens that IPAddress alone, and leaves why as text", () => {
    const open = vi.fn<UnclaimedAddressesProps["open"]>();

    render(<UnclaimedAddresses entries={entries(2)} open={open} />);

    const buttons = screen.getAllByRole("button") as HTMLButtonElement[];

    expect(buttons.map((each) => each.textContent)).toEqual(["10.0.0.1/24", "10.0.0.2/24"]);
    expect(buttons.map((each) => each.type)).toEqual(["button", "button"]);
    expect(buttons.map((each) => each.getAttribute("aria-label"))).toEqual([
      "10.0.0.1/24, open the details of IPAddress address-1",
      "10.0.0.2/24, open the details of IPAddress address-2",
    ]);
    expect(buttons.map((each) => each.dataset.capiIpAddress)).toEqual(["address/n/address-1", "address/n/address-2"]);

    fireEvent.click(buttons[1]);

    expect(open.mock.calls).toEqual([["n", "address-2"]]);
  });

  it("shows five addresses whole, with no button that shows more", () => {
    expect(SHOWN_ADDRESSES).toBe(5);
    render(<UnclaimedAddresses entries={entries(5)} open={vi.fn()} />);

    expect(title().textContent).toBe("5 addresses with no claim");
    expect(shown()).toHaveLength(5);
    expect(button()).toBeNull();
  });

  it("shows the first five of six, and a button that shows them all, then the five again, and says which", () => {
    render(<UnclaimedAddresses entries={entries(6)} open={vi.fn()} />);

    const all = button() as HTMLButtonElement;
    const list = () => document.getElementById(all.getAttribute("aria-controls") ?? "");

    expect(title().textContent).toBe("6 addresses with no claim");
    expect(shown()).toEqual(
      entries(6)
        .slice(0, 5)
        .map(({ text, why }) => `${text}: ${why}`),
    );
    expect(all.type).toBe("button");
    expect(all.textContent).toBe("Show all 6");
    expect(all.getAttribute("aria-expanded")).toBe("false");
    expect(list()?.childNodes).toHaveLength(5);

    fireEvent.click(all);

    expect(shown()).toHaveLength(6);
    expect(shown()[5]).toBe("10.0.0.6/24: claim claim-6 not found");
    expect(all.getAttribute("aria-expanded")).toBe("true");
    expect(list()?.childNodes).toHaveLength(6);

    fireEvent.click(all);

    expect(shown()).toHaveLength(5);
    expect(all.getAttribute("aria-expanded")).toBe("false");
  });
});

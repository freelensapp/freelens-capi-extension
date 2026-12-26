// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SHOWN_ADDRESSES, UnclaimedAddresses } from "./unclaimed-addresses";

import type { UnclaimedEntry } from "../../common/views/ip-address-cells";

// The notice of the addresses with no claim (SPEC-0015, P9), from its entries: nothing for none, the count in the
// singular and in the plural, five entries, then "Show all <n>", which shows them all and hides them again. Which
// addresses it holds, under the search and the filter by Cluster, is a case of `ip-address-cells.test.ts` and of the page.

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
    const { container } = render(<UnclaimedAddresses entries={[]} />);

    expect(container.childNodes).toHaveLength(0);
  });

  it("says one address in the singular, with the address and why, as text, and announces its title alone", () => {
    render(<UnclaimedAddresses entries={entries(1)} />);

    expect(title().textContent).toBe("1 address with no claim");
    expect(title().getAttribute("role")).toBe("status");
    expect(screen.getAllByRole("status")).toEqual([title()]);
    expect(shown()).toEqual(["10.0.0.1/24: claim claim-1 not found"]);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("shows five addresses whole, with no button", () => {
    expect(SHOWN_ADDRESSES).toBe(5);
    render(<UnclaimedAddresses entries={entries(5)} />);

    expect(title().textContent).toBe("5 addresses with no claim");
    expect(shown()).toHaveLength(5);
    expect(button()).toBeNull();
  });

  it("shows the first five of six, and a button that shows them all, then the five again, and says which", () => {
    render(<UnclaimedAddresses entries={entries(6)} />);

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

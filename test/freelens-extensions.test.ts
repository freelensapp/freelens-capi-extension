// @vitest-environment jsdom

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { cleanup, fireEvent, render } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Renderer } from "./freelens-extensions";

describe("the stand-in of the table of the host", () => {
  const { Table, TableCell, TableRow } = Renderer.Component;

  // The host writes the classes of a table on its element and nothing else
  // (freelens:packages/core/src/renderer/components/table/table.tsx:297-314 at v2.2.0): a session that asked for the
  // test id of a table passed its unit cases and failed in Freelens.
  it("drops the test id of a table, as the host does, and keeps that of a row and of a cell", () => {
    const given = { className: "parts", "data-testid": "table" };
    const cell = createElement(TableCell, { key: "cell", ...{ "data-testid": "cell" } }, "text");
    const { container, queryByTestId } = render(
      createElement(Table, given, createElement(TableRow, { key: "row", "data-testid": "row" }, cell)),
    );

    expect(queryByTestId("table")).toBeNull();
    expect(container.querySelector("[data-host-table]")?.getAttributeNames()).toEqual(["class", "data-host-table"]);
    expect(queryByTestId("row")?.textContent).toBe("text");
    expect(queryByTestId("cell")?.textContent).toBe("text");
  });
});

// freelens:packages/core/src/renderer/components/radio/radio.tsx:62-86 at v2.2.0.
describe("the stand-in of the choice of the host", () => {
  const { Radio, RadioGroup } = Renderer.Component;

  afterEach(cleanup);

  function choices(value: string | undefined, off?: string) {
    const choose = vi.fn((_value: string) => undefined);
    const { getByLabelText } = render(
      createElement(
        RadioGroup,
        { value, onChange: choose },
        ...["one", "two"].map((label) =>
          createElement(Radio, { key: label, label, value: label, disabled: label === off }),
        ),
      ),
    );
    const input = (label: string) => getByLabelText(label) as HTMLInputElement;

    return { choose, input, label: (of: string) => input(of).closest("label") as HTMLLabelElement };
  }

  it("has a stop of Tab on the label of each choice but the one that is chosen", () => {
    const { input, label } = choices("two");

    expect([label("one").tabIndex, label("two").tabIndex]).toEqual([0, -1]);
    expect([input("one").checked, input("two").checked]).toEqual([false, true]);
  });

  it.each(["Enter", " "])("chooses at the key '%s' on a label, which goes no further", (key) => {
    const { choose, label } = choices(undefined);

    expect(fireEvent.keyDown(label("one"), { key })).toBe(false);
    expect(choose.mock.calls).toEqual([["one"]]);
    expect(fireEvent.keyDown(label("one"), { key: "Tab" })).toBe(true);
  });

  it("chooses nothing that is off", () => {
    const { choose, input, label } = choices(undefined, "two");

    fireEvent.keyDown(label("two"), { key: "Enter" });
    expect(input("two").disabled).toBe(true);
    expect(choose).not.toHaveBeenCalled();
  });
});

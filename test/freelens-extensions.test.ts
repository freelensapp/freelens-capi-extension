// @vitest-environment jsdom

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { render } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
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

// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MachineVersionView } from "./machine-version";
import markStyles from "./marks.module.scss";

import type { MachineVersionCell } from "../../common/views/machine-cells";

// The Version of a Machine (SPEC-0008, P4; SPEC-0011, P10), which its list and the table of the Members of a control
// plane draw with one component. Its values are the cases of `machine-cells.test.ts`.

const CELL: MachineVersionCell = {
  text: "v1.36.4",
  wanted: "v1.36.4",
  reported: "v1.36.4",
  mark: undefined,
  tooltip: ["Version v1.36.4", "from spec.version"],
};
const MARKED: MachineVersionCell = { ...CELL, mark: { word: "Not up to date", tone: "warning" } };

afterEach(cleanup);

describe("the Version of a Machine (SPEC-0008, P4)", () => {
  it("is its version with its tooltip, each line of it, in the class of the view, with no mark", () => {
    render(<MachineVersionView cell={CELL} cellTestId="cell" tooltipClass="lines" />);

    expect(screen.getByTestId("cell-version").textContent).toBe("v1.36.4");
    expect(screen.queryByTestId("cell-version-mark")).toBeNull();

    const tooltip = screen.getByTestId("cell-version-tooltip").firstElementChild;

    expect(tooltip?.className).toBe("lines");
    expect(tooltip?.textContent).toBe("Version v1.36.4\nfrom spec.version");
  });

  it("has the mark of UpToDate before the versions, which are its note, with the same tooltip", () => {
    render(<MachineVersionView cell={MARKED} cellTestId="cell" tooltipClass="lines" />);

    const cell = screen.getByTestId("cell-version");

    expect(cell.className).toBe(markStyles.cell);
    expect([...cell.querySelectorAll("*")].map((part) => part.textContent)).toEqual(["Not up to date", "v1.36.4"]);
    expect(screen.getByTestId("cell-version-mark").getAttribute("data-tone")).toBe("warning");
    expect(cell.lastElementChild?.className).toBe(markStyles.note);
    expect(screen.getByTestId("cell-version-tooltip").textContent).toBe("Version v1.36.4\nfrom spec.version");
  });

  it("takes the classes of a view that lays its cells out itself, beside those of a cell of marks and of a note", () => {
    render(
      <MachineVersionView cell={MARKED} cellTestId="cell" tooltipClass="lines" cellClass="line" noteClass="text" />,
    );

    const cell = screen.getByTestId("cell-version");

    expect(cell.className).toBe(`${markStyles.cell} line`);
    expect(cell.lastElementChild?.className).toBe(`${markStyles.note} text`);
  });
});

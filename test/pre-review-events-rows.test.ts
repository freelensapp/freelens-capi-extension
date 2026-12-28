// @vitest-environment jsdom
/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The rows of the details that the walk of the pass before a milestone review reads (SPEC-0007, P10, "Notes and
// deviations"), those of the section of the events among them, on a document of jsdom that holds the classes of the
// table of the host at v2.2.0 (freelens:packages/core/src/renderer/components/table/table-head.tsx:30, table-row.tsx:40,
// table-cell.tsx:139). jsdom lays nothing out, so an element is given the box of its test.

import { afterEach, describe, expect, it } from "vitest";
import { emptyRowProblems, overlapProblems, rawDigitProblems } from "../e2e/scripts/pre-review-checks.mts";
import { readDetailsRows } from "../integration/__tests__/pre-review-walk";

import type { Locator } from "playwright";

// The details, whose read runs on this document.
const ROOT = {
  evaluate: async (read: (element: Element, arg: unknown) => unknown, arg: unknown) => read(document.body, arg),
} as unknown as Locator;

const TITLES = ["Reason", "Message", "Source", "Count", "Last seen"];
const WIDTH = 100;

function elementOf(className: string, ...children: (Element | string)[]): HTMLElement {
  const element = document.createElement("div");

  element.className = className;
  element.append(...children);
  return element;
}

// The cells of a head or of a row, one after the other, each as wide as its place but the one that is given wider.
function cellsOf(texts: readonly string[], wide?: number): HTMLElement[] {
  return texts.map((text, place) => {
    const cell = elementOf("TableCell", text);
    const left = place * WIDTH;

    cell.getBoundingClientRect = () => new DOMRect(left, 0, place === wide ? WIDTH * 1.5 : WIDTH, 20);
    return cell;
  });
}

// Draws the details: a row of its own, and the section of the events with the rows of the case.
function draw(rows: readonly HTMLElement[], head: readonly HTMLElement[] = cellsOf(TITLES)): void {
  const section = elementOf("", elementOf("Table", elementOf("TableHead", ...head), ...rows));

  section.setAttribute("data-testid", "capi-details-section-events");
  document.body.append(elementOf("DrawerItem", elementOf("name", "Phase"), elementOf("value", "Running")), section);
}

const rowOf = (...cells: HTMLElement[]) => elementOf("TableRow", ...cells);
const GOOD = ["Warning FailedCreate", "Created 1234567", "machine-controller", "1234567", "5m"];

afterEach(() => {
  document.body.replaceChildren();
});

describe("the row of a field to fill in, in a confirmation (P10)", () => {
  const field = (name?: string) => {
    const input = document.createElement("input");

    if (name !== undefined) input.setAttribute("aria-label", name);
    document.body.append(elementOf("DrawerItem", elementOf("name", "Name"), elementOf("value", input)));
  };

  it("has the name of the field for a screen reader, and no text of its own", async () => {
    field("Type demo to confirm");

    const { rows, texts } = await readDetailsRows(ROOT);

    expect(rows).toEqual([{ label: "Name", value: "Type demo to confirm" }]);
    expect(texts).toEqual([{ where: "the row Name", text: "" }]);
    expect(emptyRowProblems("here", rows)).toEqual([]);
  });

  it("is a problem when the field has no name", async () => {
    field();

    expect(emptyRowProblems("here", (await readDetailsRows(ROOT)).rows)).toEqual([
      "here: the row Name of the details has no value",
    ]);
  });
});

describe("the rows of the events that the walk reads in the details (P10)", () => {
  it("are read after the rows of the details, with no problem, the digits of a message and of a count among them", async () => {
    draw([rowOf(...cellsOf(GOOD))]);

    const { rows, boxes, texts } = await readDetailsRows(ROOT);

    expect(rows).toEqual([
      { label: "Phase", value: "Running" },
      ...TITLES.map((title, place) => ({ label: `${title} of the event 1`, value: GOOD[place] })),
    ]);
    // The row of the details, the head of the table and the event.
    expect(boxes.map((group) => group.length)).toEqual([2, 5, 5]);
    expect(emptyRowProblems("here", rows)).toEqual([]);
    expect(rawDigitProblems("here", texts)).toEqual([]);
    expect(overlapProblems("here", boxes)).toEqual([]);
  });

  it("are a problem with an empty cell, named by its column and its event", async () => {
    draw([rowOf(...cellsOf(GOOD)), rowOf(...cellsOf(["Created", "", "machine-controller", "1", "5m"]))]);

    expect(emptyRowProblems("here", (await readDetailsRows(ROOT)).rows)).toEqual([
      "here: the row Message of the event 2 of the details has no value",
    ]);
  });

  it("are a problem with a raw time", async () => {
    draw([rowOf(...cellsOf(["Created", "Created", "machine-controller", "1", "1234567s"]))]);

    expect(rawDigitProblems("here", (await readDetailsRows(ROOT)).texts)).toEqual([
      "here: the cell Last seen of the event 1 holds the raw quantity 1234567s",
    ]);
  });

  it("are a problem with two cells, or two titles, that overlap", async () => {
    draw([rowOf(...cellsOf(GOOD, 1))], cellsOf(TITLES, 3));

    expect(overlapProblems("here", (await readDetailsRows(ROOT)).boxes)).toEqual([
      "here: the title Count and the title Last seen overlap",
      "here: the cell Message of the event 1 and the cell Source of the event 1 overlap",
    ]);
  });
});

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The search of a list of the host, as a session writes it (SPEC-0004, "Notes and deviations"). The host keeps the
// last search of a list for the namespaces of the filter, and an input of the search that mounts takes it back and
// takes the focus
// (freelens:packages/core/src/renderer/components/input/search-input-url.tsx:100-117;
// freelens:packages/core/src/renderer/components/input/search-input.tsx:28). A page of the extension mounts its list
// again as a store joins it, when the first load of its rows names the kinds of a provider (SPEC-0004, P19), so a list
// has a new input a moment after its page opens. `fill` of Playwright selects the text of the input and then inserts
// its own, in two steps: when the new input comes between them, the text lands in it after the search that it took
// back, nothing selected, and the input then holds both, which no row matches. So a session writes a search through
// `writeSearch`, which reads the input after each fill and fills again until it holds the text alone.
//
// The row that a search was written for is there once `waitForRow` returns. The host filters the list 250 ms after its
// input changes (freelens:packages/core/src/renderer/components/input/search-input-url.tsx:41): until then the row is
// where the whole list has it, and a hover or a click there lands on nothing once the row moves to the top. The search
// matches every word of a row and not its name alone (SPEC-0004, P14), so the name of an object keeps other rows too:
// the Cluster of `topology-shared-class`, whose class is in the namespace of `topology-states`, is listed under the name
// of the Cluster of that set (SPEC-0012, P15).
//
// The name of this file does not match `*.tests.ts`, so Vitest does not collect it as a session.

import type { Locator } from "playwright";

/** The input of a search, as a session reaches it: the two members of a `Locator` of Playwright that the write uses. */
export interface SearchInput {
  fill(text: string): Promise<unknown>;
  inputValue(): Promise<string>;
}

/** How long a write of a search, or a wait for its row, may last, and the clock that it reads. */
export interface SearchWrite {
  /** The milliseconds that it may last, from its first fill or its first read. */
  timeout: number;
  /** The time now, in milliseconds. */
  now: () => number;
}

const DEFAULT_WRITE: SearchWrite = { timeout: 60 * 1000, now: Date.now };

/**
 * Writes a text in the search of a list, and returns once the input holds that text alone, after as many fills as it
 * took, which it returns. It fails when the input still holds something else once the time is over.
 */
export async function writeSearch(
  input: SearchInput,
  text: string,
  { timeout, now }: SearchWrite = DEFAULT_WRITE,
): Promise<number> {
  const started = now();

  for (let fills = 1; ; fills += 1) {
    await input.fill(text);

    const held = await input.inputValue();

    if (held === text) return fills;
    if (now() - started >= timeout) {
      throw new Error(`The search holds "${held}" after ${fills} fills with "${text}"`);
    }
  }
}

/** A row that a list of the extension draws, as a session reads it. */
export interface ListedRow {
  /** The address of its object, `<namespace>/<name>`, which its name carries. */
  address: string;
  /** The text of each of its cells. */
  cells: readonly string[];
}

/** The attribute with which the name of a row carries the address of its object, one for the list of each kind. */
export type NameAttribute =
  | "data-capi-cluster"
  | "data-capi-machine"
  | "data-capi-machine-deployment"
  | "data-capi-machine-set"
  | "data-capi-machine-pool"
  | "data-capi-cluster-class"
  | "data-capi-cluster-resource-set"
  | "data-capi-control-plane"
  | "data-capi-machine-health-check"
  | "data-capi-machine-drain-rule"
  | "data-capi-provider"
  | "data-capi-ip-address-claim"
  | "data-capi-extension-config";

/**
 * The head of the list of a page, and of no other table. The drawer of the details of an object opens inside the element
 * of the page, and its tables have heads too, that of its events and those of the variables of a ClusterClass among
 * them: a wait on every head of the page fails as soon as one of them is drawn.
 */
export const LIST_HEAD = ".ItemListLayout .TableHead";

/** The rows that a list draws, by the attribute with which their names carry the address of their object. */
export function listedRows(list: Locator, attribute: NameAttribute): Promise<ListedRow[]> {
  return list.locator(`.TableRow:has([${attribute}])`).evaluateAll(
    (rows, name) =>
      rows.map((row) => ({
        address: row.querySelector(`[${name}]`)?.getAttribute(name) ?? "",
        cells: [...row.querySelectorAll(".TableCell")].map((cell) => (cell.textContent ?? "").trim()),
      })),
    attribute,
  );
}

/**
 * What tells the rows of a list from those that the search of the name of an object keeps, nothing once the list is
 * filtered: the row of the object is there, once, and every other row holds the name too, in one of its cells or in a
 * word that the search reads and the list has no column for, which `unseen` gives by the address of the row. The object
 * is asked by its name, or by `<namespace>/<name>` when two namespaces hold that name.
 */
export function searchProblems(
  rows: readonly ListedRow[],
  object: string,
  unseen: Readonly<Record<string, string>> = {},
): string[] {
  const name = object.slice(object.indexOf("/") + 1);
  const asked = rows.filter(({ address }) => address === object || address.endsWith(`/${object}`));
  const others = rows.filter(
    ({ address, cells }) => ![...cells, unseen[address] ?? ""].some((words) => words.includes(name)),
  );

  return [
    ...(asked.length === 1
      ? []
      : [`${asked.length} rows of ${object}${asked.map(({ address }) => `, ${address}`).join("")}`]),
    ...others.map(({ address }) => `the row of ${address}, which does not hold ${name}`),
  ];
}

/**
 * Waits until a list whose search holds the name of an object shows the rows that this search keeps, that of the object
 * among them, and fails with what is wrong with the rows of the last read once the time is over. A read that fails, as
 * one of a frame that loads again, is read again within that time.
 */
export async function waitForRow(
  read: () => Promise<readonly ListedRow[]>,
  object: string,
  unseen: Readonly<Record<string, string>> = {},
  { timeout, now }: SearchWrite = DEFAULT_WRITE,
): Promise<void> {
  const started = now();

  for (;;) {
    const problems = await read().then(
      (rows) => searchProblems(rows, object, unseen),
      (error: unknown) => [`no row read: ${error instanceof Error ? error.message : String(error)}`],
    );

    if (problems.length === 0) return;
    if (now() - started >= timeout) {
      throw new Error(`The search of ${object} left the list with ${problems.join("; ")}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

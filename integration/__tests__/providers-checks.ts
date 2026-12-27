/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The pure checks of the session of the providers (SPEC-0016, "Tests", "In Freelens"), which their unit tests see fail
// with no cluster and no app. What no view may show and what the frame may not ask are the checks of the
// ClusterResourceSets, `neverShownProblems` and `setsRequestProblems`. Its name does not match `*.tests.ts`, so Vitest
// does not collect it as a session.

import { orderProblems } from "./machines-checks";

import type { ExpectedProvider } from "./provider-expectations";
import type { OverviewProviderRow, ReadProviderDetails, ReadProviderRow } from "./providers-page";

// The cells of a row that hold one text or one mark each.
const CELLS = [
  "version",
  "namespace",
  "recordedBy",
  "clusters",
  "controller",
  "health",
  "stale",
  "status",
] as const satisfies readonly (keyof ReadProviderRow)[];

const shown = (value: unknown) => JSON.stringify(value);

/** What differs between a row of the page and its expectation. */
export function providerRowProblems(read: ReadProviderRow, expected: ExpectedProvider): string[] {
  const activities = read.activities.join(", ");
  const wanted = expected.activities.join(", ");

  return [
    ...(read.name === expected.name ? [] : [`the row ${read.name} is read for ${expected.name}`]),
    ...CELLS.filter((cell) => read[cell] !== expected[cell]).map(
      (cell) => `${expected.name}: the ${cell} reads ${shown(read[cell])}, expected ${shown(expected[cell])}`,
    ),
    ...(activities === wanted
      ? []
      : [`${expected.name}: the activities read ${shown(activities)}, expected ${shown(wanted)}`]),
  ];
}

/** What differs between the page and the providers expected, in the default order: a row missing, more, or out of place. */
export function providerListProblems(
  rows: readonly ReadProviderRow[],
  expected: readonly ExpectedProvider[],
): string[] {
  const names = rows.map(({ name }) => name);

  return [
    ...orderProblems(
      names,
      expected.map(({ name }) => name),
    ),
    ...names.filter((name, index) => names.indexOf(name) !== index).map((name) => `${name} is listed more than once`),
    ...expected.flatMap((each) => {
      const read = rows.find(({ name }) => name === each.name);

      return read === undefined ? [] : providerRowProblems(read, each);
    }),
  ];
}

/** What differs between the names of the rows that the page keeps, in whatever order, and those that it must keep. */
export function keptProvidersProblems(read: readonly string[], expected: readonly string[]): string[] {
  return orderProblems([...read].sort(), [...expected].sort());
}

// The words of a column in the order of its first sort (P12): the worst first, a cell with no value after the others.
const SORTED: Readonly<
  Record<"Condition" | "Controller", { words: readonly string[]; of: (row: ReadProviderRow) => string }>
> = {
  Condition: { words: ["Unhealthy", "Degraded", "Unknown", "Healthy", "N/A"], of: ({ health }) => health },
  Controller: { words: ["Not available", "Not known", "Available"], of: ({ controller }) => controller },
};

/** What is out of the order of a column in its first sort, worst first (P12), as `Condition` or `Controller`. */
export function providerSortProblems(column: "Condition" | "Controller", rows: readonly ReadProviderRow[]): string[] {
  const { words, of } = SORTED[column];
  const ranks = rows.map((row) => words.indexOf(of(row)));

  return rows.flatMap((row, index) => {
    const rank = ranks[index] ?? -1;
    const before = rows[index - 1];

    if (rank < 0) return [`${row.name}: the ${column} reads ${shown(of(row))}, which has no place in the sort`];
    return before !== undefined && rank < (ranks[index - 1] ?? -1)
      ? [`${row.name}, ${of(row)}, stands after ${before.name}, ${of(before)}`]
      : [];
  });
}

// The lines of the Summary that say what a cell of the row says, by the end of their test ids.
const SAME_IN_SUMMARY = [
  ["version", "version"],
  ["namespace", "namespace"],
  ["recorded-by", "recordedBy"],
  ["controller", "controller"],
] as const satisfies readonly (readonly [string, keyof ReadProviderRow])[];

/** What differs between the details of a provider and what they must say. */
export function providerDetailsProblems(read: ReadProviderDetails, expected: ExpectedProvider): string[] {
  const { name } = expected;
  const sections = read.sections.join(", ");
  const wanted = expected.sections.join(", ");

  return [
    ...(read.title === name ? [] : [`${name}: the title reads ${shown(read.title)}`]),
    ...(sections === wanted ? [] : [`${name}: the sections are ${shown(sections)}, expected ${shown(wanted)}`]),
    ...SAME_IN_SUMMARY.filter(([line, cell]) => read.summary[line] !== expected[cell]).map(
      ([line, cell]) =>
        `${name}: the line ${line} of the Summary reads ${shown(read.summary[line])}, expected ${shown(expected[cell])}`,
    ),
    ...Object.entries(expected.says).flatMap(([section, words]) =>
      words
        .filter((each) => !(read.texts[section] ?? "").includes(each))
        .map((each) => `${name}: the section ${section} does not say ${shown(each)}: ${shown(read.texts[section])}`),
    ),
  ];
}

/** What the overview and the page say differently of the Version, the Namespace and the Controller of each provider. */
export function sameInBothViewsProblems(
  overview: readonly OverviewProviderRow[],
  page: readonly ReadProviderRow[],
): string[] {
  return [
    ...orderProblems(
      overview.map(({ name }) => name),
      page.map(({ name }) => name),
    ),
    ...page.flatMap((row) => {
      const other = overview.find(({ name }) => name === row.name);

      if (other === undefined) return [];
      return (["version", "namespace", "controller"] as const)
        .filter((cell) => other[cell] !== row[cell])
        .map(
          (cell) => `${row.name}: the ${cell} reads ${shown(other[cell])} in the overview, ${shown(row[cell])} here`,
        );
    }),
  ];
}

/** The rows that read Not recorded where a source of the providers was not read whole, which none may (P11). */
export function notRecordedProblems(rows: readonly ReadProviderRow[]): string[] {
  return rows
    .filter(({ recordedBy }) => recordedBy === "Not recorded")
    .map(({ name }) => `${name} reads Not recorded, and a source that could record it was not read whole`);
}

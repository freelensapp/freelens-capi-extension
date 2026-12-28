/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The checks of the session of the IP addresses and of the runtime extensions: pure functions, so that their unit test sees
// each of them fail (SPEC-0015, "Tests"). Each gives the problems in words, nothing when what was read holds.

import { IP_ADDRESSES_WINDOW_SECONDS } from "./ip-address-expectations";
import { requestLines, secretRequests, v1beta1Requests } from "./request-checks";
import { writesOfAnyGroup } from "./tree-checks";

import type { ExpectedExtensionConfig } from "./extension-config-expectations";
import type { ExpectedIPAddressClaim } from "./ip-address-expectations";
import type { ReadDetailsSections, ReadIPAddressRow } from "./ip-addresses-page";
import type { ReadListBoxes } from "./list-page";
import type { RecordedRequest } from "./request-checks";
import type { ReadExtensionConfigRow } from "./runtime-extensions-page";

// What tells the rows of a list from those expected, field by field, and their names from the order given.
function rowProblems<Row extends { readonly name: string }>(
  rows: readonly Row[],
  expected: readonly Row[],
  order: readonly string[],
  fields: readonly (keyof Row & string)[],
): string[] {
  const names = rows.map(({ name }) => name);
  const problems = [
    ...names
      .filter((name, index) => names.indexOf(name) !== index)
      .map((name) => `The list shows ${name} more than once`),
    ...names.filter((name) => !order.includes(name)).map((name) => `The list shows ${name}, which nothing expects`),
    ...order.filter((name) => !names.includes(name)).map((name) => `The list does not show ${name}`),
  ];

  for (const row of rows) {
    const wanted = expected.find(({ name }) => name === row.name);

    if (wanted === undefined) continue;
    for (const field of fields) {
      const [shown, right] = [JSON.stringify(row[field]), JSON.stringify(wanted[field])];

      if (shown !== right) problems.push(`The ${field} of ${row.name} is ${shown}, not ${right}`);
    }
  }
  // The order is of the rows that are there once each: a row too many or missing says enough of itself.
  if (problems.length === 0 || names.length === order.length) {
    const wrong = names.findIndex((name, index) => name !== order[index]);

    if (wrong !== -1) problems.push(`The list shows ${names.join(", ")}, not in the order ${order.join(", ")}`);
  }
  return problems;
}

/** What tells the rows of the claims from those expected, in the order given. */
export function claimListProblems(
  rows: readonly ReadIPAddressRow[],
  expected: readonly ExpectedIPAddressClaim[],
  order: readonly string[],
): string[] {
  return rowProblems<ReadIPAddressRow>(rows, expected, order, [
    "namespace",
    "cluster",
    "machine",
    "pool",
    "address",
    "activities",
    "health",
    "stale",
    "status",
  ]);
}

/** What tells the rows of the ExtensionConfigs from those expected, in their order. */
export function extensionListProblems(
  rows: readonly ReadExtensionConfigRow[],
  expected: readonly ExpectedExtensionConfig[],
): string[] {
  return rowProblems<ReadExtensionConfigRow>(
    rows,
    expected,
    expected.map(({ name }) => name),
    ["endpoint", "handlers", "namespaces", "activities", "health", "stale", "status"],
  );
}

/**
 * What tells the names that a list shows from those that a search or a filter keeps, in whatever order: the host filters
 * the list a moment after its search changes, so a caller polls it.
 */
export function keptProblems(names: readonly string[], expected: readonly string[]): string[] {
  return [
    ...names.filter((name) => !expected.includes(name)).map((name) => `The list still shows ${name}`),
    ...expected.filter((name) => !names.includes(name)).map((name) => `The list does not show ${name}`),
  ];
}

/**
 * What tells the sections of a view from the words that each must hold, and from their order. Each of the words is in a
 * line of its section, and each line of the section holds one of them, so that a line that nothing expects is a problem
 * too; a section with no word, such as the metadata of the host and the events, is checked for its place alone.
 */
export function sectionProblems(
  what: string,
  read: ReadDetailsSections,
  expected: Readonly<Record<string, readonly string[]>>,
): string[] {
  const names = Object.keys(expected);
  const problems =
    read.sections.join() === names.join()
      ? []
      : [`${what} shows the sections ${read.sections.join(", ") || "none"}, not ${names.join(", ")}`];

  for (const [name, words] of Object.entries(expected)) {
    const text = read.texts[name];

    if (text === undefined || words.length === 0) continue;

    const lines = text.split("\n").filter((line) => line !== "");

    problems.push(
      ...words
        .filter((word) => !lines.some((line) => line.includes(word)))
        .map((word) => `The section ${name} of ${what} does not say "${word}": ${JSON.stringify(text)}`),
      ...lines
        .filter((line) => !words.some((word) => line.includes(word)))
        .map((line) => `The section ${name} of ${what} says "${line}", which nothing expects`),
    );
  }
  return problems;
}

/** What the tooltip of the pool of a claim says in the tree, which does not read the pool (P4, P7). */
export const POOL_NOT_READ_IN_TREE = "The link rests on the definition of its kind: the tree does not read the pool.";

// The rows of the section Pool that rest on the read of the pool, by their names.
const OF_THE_READ = ["Health: ", "Ready: "];

/**
 * What tells the sections Pool and Address of a claim in the tree from those of its details over the page: the same lines,
 * but the health and the `Ready` of the pool, which the tree does not read (P7).
 */
export function treeSectionProblems(what: string, tree: ReadDetailsSections, details: ReadDetailsSections): string[] {
  const linesOf = (read: ReadDetailsSections, name: string) => (read.texts[name] ?? "").split("\n").filter(Boolean);

  return ["pool", "address"].flatMap((name) => {
    const shown = linesOf(tree, name);
    const wanted = linesOf(details, name).filter(
      (line) => name !== "pool" || !OF_THE_READ.some((start) => line.startsWith(start)),
    );

    if (wanted.length === 0) return [`The details over the page show no section ${name} to compare ${what} with`];
    return shown.join("\n") === wanted.join("\n")
      ? []
      : [`The section ${name} of ${what} says ${JSON.stringify(shown)}, not ${JSON.stringify(wanted)}`];
  });
}

// The marker that the fixtures write in each value that no view may show, in clear and in base64, as a bundle holds it.
const NEVER_SHOWN = /never-shown-[a-z-]*|bmV2ZXItc2hvd24t/g;

/** The marker of the fixtures, or its base64, in what the extension drew, its texts or its markup (P14). */
export function neverShownProblems(what: string, text: string): string[] {
  return [...new Set(text.match(NEVER_SHOWN) ?? [])].map((found) => `${what} shows ${found}`);
}

/** What a list must show whole at a width of the window: a column, in every row or in some of them. */
export interface WholeColumn {
  readonly title: string;
  readonly rows?: readonly string[];
}

/**
 * What the columns of a list cut with no ellipsis, whether something of it scrolls sideways, and what of the columns that
 * must be whole at this width of the window is not (P1, P10; SPEC-0004, P7).
 */
export function listBoxesProblems(
  what: string,
  { columns, scrolls }: ReadListBoxes,
  whole: readonly WholeColumn[] = [],
): string[] {
  return [
    ...(columns.length === 0 ? [`${what} shows no column`] : []),
    ...(scrolls ? [`${what} scrolls sideways`] : []),
    ...columns
      .filter(({ cutWithNoEllipsis }) => cutWithNoEllipsis.length > 0)
      .map(
        ({ title, cutWithNoEllipsis }) => `${what} cuts ${title} with no ellipsis for ${cutWithNoEllipsis.join(", ")}`,
      ),
    ...whole.flatMap(({ title, rows }) => {
      const column = columns.find((each) => each.title === title);

      if (column === undefined) return [`${what} shows no column ${title}`];

      const cut = column.cut.filter((name) => rows === undefined || rows.includes(name));

      return cut.length === 0 ? [] : [`${what} does not show the ${title} of ${cut.join(", ")} whole`];
    }),
  ];
}

/** The least seconds of the window of the tones that the session needs, from its start to the read of the rows. */
export const LEAST_SECONDS_LEFT = 3 * 60;

/** Those that it needs once the app shows the cluster: the time that the read of the rows may take. */
export const LEAST_SECONDS_FOR_THE_ROWS = 60;

/**
 * Why the session cannot read the tones of the claims that name no Cluster, or one that is not there: the window from
 * their creation is over, or ends before the rows are read, which takes `least` seconds (P6). Undefined when there is time.
 */
export function windowProblem(created: number, now: number, least = LEAST_SECONDS_LEFT): string | undefined {
  const left = Math.floor(IP_ADDRESSES_WINDOW_SECONDS - (now - created) / 1000);

  if (left >= least) return undefined;

  const state = left > 0 ? `have only ${left === 1 ? "1 second" : `${left} seconds`} left` : "are over";

  return `The ${IP_ADDRESSES_WINDOW_SECONDS} seconds after the creation of the claims, while their tones hold, ${state}. Apply them again with pnpm e2e:fixtures:up ip-addresses`;
}

function pathOf({ url }: RecordedRequest): string {
  return URL.canParse(url) ? new URL(url).pathname : url;
}

// The requests for the Services of a namespace or of the whole cluster, or for one of them, which the endpoint of an
// ExtensionConfig names and the views do not read (P11).
function serviceRequests(requests: readonly RecordedRequest[]): RecordedRequest[] {
  return requests.filter((request) => /\/api\/v1\/(?:namespaces\/[^/]+\/)?services(?:\/|$)/.test(pathOf(request)));
}

// The three kinds of the two groups that these views read at `v1beta2` alone. They are named, and not every kind of the
// groups: a provider can define its pools in the group of the claims, as `in-cluster` does at `v1alpha2`, and a pool is
// read at the version of its definition (P4).
const OF_THE_VIEWS =
  /\/apis\/(?:ipam|runtime)\.cluster\.x-k8s\.io\/(?!v1beta2\/)[^/]+\/(?:namespaces\/[^/]+\/)?(?:ipaddressclaims|ipaddresses|extensionconfigs)(?:\/|$)/;

// The requests for a kind of Cluster API at `v1beta1`, and those for a kind of these views at any version but `v1beta2`.
function versionRequests(requests: readonly RecordedRequest[]): RecordedRequest[] {
  const old = new Set(v1beta1Requests(requests));

  return requests.filter((request) => old.has(request) || OF_THE_VIEWS.test(pathOf(request)));
}

/** The requests that P14 forbids: a write, a Secret, a Service, a version that the views do not read. */
export function requestProblems(requests: readonly RecordedRequest[]): string[] {
  return (
    [
      ["The frame sent requests other than a GET", writesOfAnyGroup(requests)],
      ["The frame read a Secret", secretRequests(requests)],
      ["The frame read a Service", serviceRequests(requests)],
      ["The frame asked for a kind at a version that no view reads", versionRequests(requests)],
    ] as const
  ).flatMap(([what, found]) => (found.length === 0 ? [] : [`${what}:\n${requestLines(found)}`]));
}

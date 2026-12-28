/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The functions of the walk of the pass before a milestone review that judge what a reader read in a frame (SPEC-0007,
// P9 to P11): each takes what the reader gave it, as plain data, and returns what does not hold, one sentence for each
// problem that names where it was found, empty when every element holds. The readers, which take cells, rows, links,
// marks and controls from a page, are in `integration/__tests__/pre-review-walk.ts`; the planted runs try them
// ("Seen failing"). The check of the requests that are not a GET is `writesOfAnyGroup` of
// `integration/__tests__/tree-checks.ts` ("Safety").
//
// A module with no effect, which the sessions of the walk and its unit tests import.

import type { Expected } from "./pre-review-catalog.mts";

// The reader of a rule read nothing, on an entry that the catalog gives the rule: every rule of P10 is of the form "no
// element is ...", which a reader that finds nothing would pass (P9, "What checked means").
export function nothingRead(where: string, rule: string, read: number): string[] {
  return read === 0 ? [`${where}: ${rule}: nothing read`] : [];
}

// P9: no failed request that is not expected

// A response to a request of a frame, as the recorder of the walk gives it: its address, and its status, or the error
// with which Chromium reports a request that failed with no response.
export interface Response {
  readonly url: string;
  readonly status?: number;
  readonly failure?: string;
}

function pathOf(url: string): string {
  return URL.canParse(url) ? new URL(url).pathname : url;
}

// The error with which Chromium reports a request that the page ended itself: the host ends every watch at its
// timeout and at each change of page or filter (F13).
export const ABORTED = "net::ERR_ABORTED";

// Every response of 400 or more that no refusal of the entry expects, by its status and its path, and every request
// that failed with no response, but one that Chromium reports as `net::ERR_ABORTED`, which is no failed request (P9;
// F13). A refusal is expected by its status, so no request with no response is.
export function failedRequestProblems(
  where: string,
  responses: readonly Response[],
  expects: readonly Expected[],
): string[] {
  return responses.flatMap((response) => {
    if (response.status === undefined) {
      return response.failure === ABORTED
        ? []
        : [`${where}: a request failed with ${response.failure ?? "no response"}: ${response.url}`];
    }
    if (response.status < 400) return [];
    return expects.some((expected) => expected.status === response.status && expected.path === pathOf(response.url))
      ? []
      : [`${where}: a request failed with ${response.status}: ${response.url}`];
  });
}

// P9: the parts present

// What a part was found as: how many elements it matched, or, for the titles of the columns of a list, the titles read
// in their order.
export type FoundPart =
  | { readonly label: string; readonly count: number }
  | { readonly label: string; readonly titles: readonly string[]; readonly expected: readonly string[] };

// Each part that was not found once, and the titles of the columns of a list that are not those expected, in order.
export function partProblems(where: string, found: readonly FoundPart[]): string[] {
  return found.flatMap((part) => {
    if ("count" in part) {
      return part.count === 1 ? [] : [`${where}: the part ${part.label} was found ${part.count} times, not once`];
    }
    return part.titles.join("|") === part.expected.join("|")
      ? []
      : [`${where}: the columns are ${part.titles.join(", ")}, not ${part.expected.join(", ")}`];
  });
}

// What an entry does not show yet, by its labels, before any check reads it: a part that is not there, the columns of a
// list whose head has no title and, for an entry that a rule judges on the empty state of its list, that state, or a row
// for one whose cells a rule reads. The host draws the head of a list before the list is loaded, and its rows or its
// empty state only then, so that the columns alone let the walk read the list too early; `emptyStates` and `rows` are how
// many are there, each left out where no rule reads one.
export function missingParts(found: readonly FoundPart[], emptyStates?: number, rows?: number): string[] {
  return [
    ...found
      .filter((part) => ("count" in part ? part.count === 0 : part.titles.length === 0))
      .map((part) => part.label),
    ...(emptyStates === 0 ? ["the empty state of the list"] : []),
    ...(rows === 0 ? ["a row of the list"] : []),
  ];
}

// P10: no link is nested in a link

// An `a` or a `button` in the subtree of the extension, by its text, with the tag of the nearest `a` or `button` that
// holds it, or null.
export interface Control {
  readonly tag: string;
  readonly text: string;
  readonly inside: string | null;
}

export function nestedLinkProblems(where: string, controls: readonly Control[]): string[] {
  return controls
    .filter((control) => control.inside !== null)
    .map((control) => `${where}: the ${control.tag} "${control.text}" is inside an ${control.inside}`);
}

// P10: no cell of a column of a list is empty

// A cell of a row of a list, under the head of its column, by the id or the title of that column, null for a cell that
// is under no head of a column of the list, such as the cell of the menu; its text, and the accessible name of an icon
// that it holds alone.
export interface Cell {
  readonly row: string;
  readonly column: string | null;
  readonly text: string;
  readonly icon?: string;
}

// The cells that the rule of the empty cells judges: those under a head whose id or title is one of the columns of the
// rule (R14). The rule counts them, so that a head renamed out of the columns reads nothing, and is not passed.
export function judgedCells(cells: readonly Cell[], columns: readonly string[]): Cell[] {
  return cells.filter((cell) => cell.column !== null && columns.includes(cell.column));
}

// Each cell of a column of the list with no text and no icon with a name: a missing value says so. A cell that is under
// none of the columns, the empty cell of the menu, is no cell of a column (R14).
export function emptyCellProblems(where: string, cells: readonly Cell[], columns: readonly string[]): string[] {
  return judgedCells(cells, columns)
    .filter((cell) => cell.text.trim() === "" && (cell.icon ?? "").trim() === "")
    .map((cell) => `${where}: the cell ${cell.column} of the row ${cell.row} is empty`);
}

// P10: no row of the details is empty

// A row of the details, by its label, with its value as text.
export interface DetailsRow {
  readonly label: string;
  readonly value: string;
}

export function emptyRowProblems(where: string, rows: readonly DetailsRow[]): string[] {
  return rows
    .filter((row) => row.value.trim() === "")
    .map((row) => `${where}: the row ${row.label} of the details has no value`);
}

// P10: quantities are humanized

// Whether a word is a raw run of digits: six digits or more and nothing else, or followed by letters alone, a unit.
// A word that holds digits among letters, hyphens, dots or colons is a name, a version, a digest, an address or a time.
export function isRawWord(word: string): boolean {
  return /^\d{6,}[A-Za-z]*$/.test(word);
}

// A text of a cell or of a value, where it was read.
export interface Text {
  readonly where: string;
  readonly text: string;
}

// Each raw run of digits of a text, a word taken without the punctuation around it, so that "(1234567)", "1234567,"
// and "1234567s)", as a tooltip writes them, are raw (P10, "A raw run of digits").
export function rawDigitProblems(where: string, texts: readonly Text[]): string[] {
  return texts.flatMap((text) =>
    text.text
      .split(/\s+/)
      .map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
      .filter(isRawWord)
      .map((word) => `${where}: ${text.where} holds the raw quantity ${word}`),
  );
}

// P10: a filter that matches nothing shows the empty state of the host

// Each element of the host for a list with no item, `.NoItems`, by its words, that says neither of the two things that
// the host draws there: "No items found." when a filter is on, with a link "Reset filters?" in the same element, and
// "Item list is empty" when none is (freelens:packages/core/src/renderer/components/item-object-list/content.tsx:
// 457-479; no-items/no-items.tsx:23). The words are the text of the element, whose parts the frame gives with no space
// between them.
export function emptyStateProblems(where: string, texts: readonly string[]): string[] {
  return texts
    .filter(
      (text) => !/^No items found\.(?:\s*Reset filters\?)?$/.test(text.trim()) && text.trim() !== "Item list is empty",
    )
    .map(
      (text) =>
        `${where}: the empty state of the host says "${text.trim()}", not that no item is found or that the list is empty`,
    );
}

// P10: a long value is truncated, and has a tooltip

// A cell, by where it is, whether its content is wider than its box, and the text of its tooltip, empty with none.
export interface CutCell {
  readonly where: string;
  readonly cut: boolean;
  readonly tooltip: string;
}

export function tooltipProblems(where: string, cells: readonly CutCell[]): string[] {
  return cells
    .filter((cell) => cell.cut && cell.tooltip.trim() === "")
    .map((cell) => `${where}: ${cell.where} is cut and has no tooltip`);
}

// P10: rows and their parts do not overlap, and nothing overflows

// A box of the window, by what it is.
export interface Box {
  readonly name: string;
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

// Two boxes overlap when they share more than a pixel each way, since the boxes that a page gives are rounded (P10).
export const OVERLAP = 1;

function shared(from: number, to: number, otherFrom: number, otherTo: number): number {
  return Math.min(to, otherTo) - Math.max(from, otherFrom);
}

// Each two boxes of a group that overlap: the cells of a row, the label and the value of a row of the details, the
// parts of a header.
export function overlapProblems(where: string, groups: readonly (readonly Box[])[]): string[] {
  return groups.flatMap((boxes) =>
    boxes.flatMap((box, index) =>
      boxes
        .slice(index + 1)
        .filter(
          (other) =>
            shared(box.left, box.right, other.left, other.right) > OVERLAP &&
            shared(box.top, box.bottom, other.top, other.bottom) > OVERLAP,
        )
        .map((other) => `${where}: ${box.name} and ${other.name} overlap`),
    ),
  );
}

// The widths of the frame at a size of the window, as the reader gives them: the width of the window of the frame and
// that of its document, and, on the page of the tree, the width of the content of its list and of its box.
export interface Widths {
  readonly window: number;
  readonly document: number;
  readonly list?: { readonly content: number; readonly box: number };
}

// Whether the document of the frame scrolls sideways at a size of the window, and the list of the tree at 1280 and
// above. Under 1280 the overflow of that list is measured, in pixels, and is no problem: at 1024 the minimum widths of its
// columns made it scroll as F16 measured it. By the widths computed on 2026-12-28 they no longer do, and the overflow
// becomes a problem there too once a walk in the application has measured none (SPEC-0007, "Notes and deviations").
export function overflowProblems(
  where: string,
  width: number,
  widths: Widths,
): { readonly problems: string[]; readonly measured: string[] } {
  const problems =
    widths.document > widths.window
      ? [`${where}: at ${width} px the document is ${widths.document - widths.window} px wider than its window`]
      : [];
  const list = widths.list;

  if (list === undefined || list.content <= list.box) return { problems, measured: [] };
  if (width < 1280) {
    return {
      problems,
      measured: [`${where}: at ${width} px the list of the tree scrolls by ${list.content - list.box} px`],
    };
  }
  return {
    problems: [
      ...problems,
      `${where}: at ${width} px the list of the tree is ${list.content - list.box} px wider than its box`,
    ],
    measured: [],
  };
}

// P10: every row, not those in view

// The number of rows that the header of a list of the host states: that of "N items", or the first of "Filtered: N /
// M" when a filter is on (freelens:packages/core/src/renderer/components/item-object-list/header.tsx:56-69). The host
// draws the parts of its header with no space between them, so the count is matched with no boundary after it, as
// "24 itemsNamespaces: ..." holds it.
export function rowsOfHeader(header: string): number | undefined {
  const filtered = /Filtered:\s*(\d+)\s*\/\s*\d+/.exec(header);
  const items = /(\d+)\s+items?/.exec(header);
  const found = filtered ?? items;

  return found === null ? undefined : Number(found[1]);
}

// The rows read against the count that the header of the list states.
export function rowCountProblems(where: string, read: number, header: string): string[] {
  const stated = rowsOfHeader(header);

  if (stated === undefined) return [`${where}: the header of the list states no count: "${header}"`];
  return read < stated ? [`${where}: ${read} rows read, where the header of the list states ${stated}`] : [];
}

// The windows of rows that the reader read of the tree, from its top to its end, each the ids of its rows in order,
// against the row drawn last with the list at its end: each window shares a row with the one before it, and the last
// row read is that one.
export function treeWindowProblems(where: string, windows: readonly (readonly string[])[], last: string): string[] {
  const apart = windows
    .slice(1)
    .flatMap((rows, index) =>
      rows.some((row) => windows[index].includes(row))
        ? []
        : [`${where}: the window of rows ${index + 2} shares no row with the one before it`],
    );
  const read = windows.at(-1)?.at(-1);

  return [...apart, ...(read === last ? [] : [`${where}: the last row read is ${read ?? "none"}, not ${last}`])];
}

// P10: the resize of a column

// The width of each column of the page of the Clusters, by its id, before a drag and after the resets: each the same
// to a tenth of a pixel (F8).
export function widthProblems(
  where: string,
  before: Readonly<Record<string, number>>,
  after: Readonly<Record<string, number>>,
): string[] {
  return Object.entries(before).flatMap(([column, width]) => {
    const now = after[column];

    return now !== undefined && Math.abs(now - width) < 0.1
      ? []
      : [
          `${where}: the column ${column} is ${now?.toFixed(1) ?? "gone"} px wide, not ${width.toFixed(1)} px as before the drag`,
        ];
  });
}

// The drag of the edge of a column changed the width of that column (F8): read before the drag and after it, by more
// than a tenth of a pixel.
export function dragProblems(
  where: string,
  column: string,
  before: Readonly<Record<string, number>>,
  after: Readonly<Record<string, number>>,
): string[] {
  const from = before[column];
  const to = after[column];

  if (from === undefined) return [`${where}: the list has no column ${column} to drag`];
  return to !== undefined && Math.abs(to - from) >= 0.1
    ? []
    : [`${where}: the drag of the edge of the column ${column} left it ${to?.toFixed(1) ?? "gone"} px wide, as before`];
}

// The id of the table of the page of the Clusters, by which the host saves its widths (F8).
export const CLUSTERS_TABLE = "clusterApiClustersTable";

// The file of the storage of the frame of a cluster: `<user data>/lens-local-storage/<id of the cluster>.json`, from
// the user data directory that the application reports and the id of the cluster that its catalog gives (F8, F11).
export function storageFileOf(userData: string, cluster: string): string {
  return `${userData.replace(/\/+$/, "")}/lens-local-storage/${cluster}.json`;
}

// The columns that the storage holds for the table of the page of the Clusters, under the key `column-resizes`: the
// end of a drag saves every column of the table, and a reset drops one, so the walk gives back each of these by its own
// reset (P10; F8).
export function storedColumns(storage: unknown): string[] {
  const resizes = (storage as { "column-resizes"?: Record<string, unknown> } | null)?.["column-resizes"];
  const entry = resizes?.[CLUSTERS_TABLE];

  return entry !== null && typeof entry === "object" ? Object.keys(entry) : [];
}

// The file of the storage of a frame of a cluster, as JSON: its entry of the table of the page of the Clusters, under
// the key `column-resizes`, is `{}` once every column is given back (F8). An entry that is not there holds no width to
// give back: a drag that never reached the storage is the failed check of `savedProblems`, not a failure of the
// environment.
export function storageProblems(where: string, storage: unknown): string[] {
  const resizes = (storage as { "column-resizes"?: Record<string, unknown> } | null)?.["column-resizes"];
  const entry = resizes?.[CLUSTERS_TABLE];

  if (entry === undefined || entry === null) return [];
  if (typeof entry === "object" && Object.keys(entry).length === 0) return [];
  return [`${where}: the storage holds ${JSON.stringify(entry)} for the table ${CLUSTERS_TABLE}, not {}`];
}

// The host saves the widths of a drag in the storage of the frame (F8): a drag that saved none, its entry not there or
// empty, is a failed check of the resize (P10).
export function savedProblems(where: string, storage: unknown): string[] {
  return storedColumns(storage).length > 0
    ? []
    : [`${where}: the drag saved no width of the table ${CLUSTERS_TABLE} in the storage of the frame`];
}

// P12: the size of a screenshot

// The width and the height of a PNG file, from its header: the chunk IHDR, after the signature of eight bytes and the
// length and the type of the chunk, gives both as numbers of four bytes; undefined for a file that is no PNG.
export function pngSize(bytes: Uint8Array): { readonly width: number; readonly height: number } | undefined {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

  if (bytes.length < 24 || signature.some((byte, index) => bytes[index] !== byte)) return undefined;
  if (String.fromCharCode(...bytes.slice(12, 16)) !== "IHDR") return undefined;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  return { width: view.getUint32(16), height: view.getUint32(20) };
}

// A screenshot of the large size that is not 1920 by 1080, read back from its file, is a failure of the environment
// (P12; F3): the viewport of the emulation was not the one asked.
export function largeSizeProblems(
  file: string,
  size: { readonly width: number; readonly height: number } | undefined,
): string[] {
  return size?.width === 1920 && size.height === 1080
    ? []
    : [`${file} is ${size === undefined ? "no PNG" : `${size.width} by ${size.height}`}, not 1920 by 1080`];
}

// P10: what a reference opened

// The test ids of the states of an object that is not found, not read or not valid, of the extension (R13).
export const NOT_FOUND_STATES = [
  "capi-details-not-found",
  "capi-details-not-read",
  "capi-details-unread",
  "capi-details-invalid",
  "capi-tree-not-found",
  "capi-tree-details-absent",
  "capi-tree-details-unread",
  "capi-tree-details-invalid",
] as const;

// A reference of the details: a link of the host, by its text and the parameter of the details of the host in its
// `href`, with the title of the details of the extension that it was followed from, which stay under those of the
// host, if any; or a button of the extension, by what its attribute `data-capi-opens` says that it opens (P10).
export type Reference =
  | { readonly tag: "a"; readonly text: string; readonly kubeDetails: string; readonly under?: string }
  | { readonly tag: "button"; readonly text: string; readonly opens: string };

// What the frame showed once the reference was followed: the parameters of its address, the title of the drawer of the
// extension, with whether it shows a KubeadmControlPlaneTemplate that was read (`readsAsItOpens`), and that of the
// details of the host over it, with the words of those details, the title of the page of the tree, the test ids of the
// states of an object that is not found that it shows, with the words of each place that says that the object of the
// details is not found, the row of the tree that is active, and the GETs answered 404 meanwhile.
export interface Opened {
  readonly page: string;
  readonly params: Readonly<Record<string, string>>;
  readonly title: string;
  readonly templateShown?: boolean;
  readonly treeTitle?: string;
  readonly hostTitle?: string;
  readonly hostText?: string;
  readonly states: readonly string[];
  readonly notFoundWords?: readonly string[];
  readonly activeRow?: string;
  readonly notFound: number;
}

// The title of the page of the tree of a Cluster, `<title>: <name>, <namespace>`
// (src/renderer/pages/cluster-tree-page.tsx:132, 600).
export const TREE_TITLE = "Cluster Tree";

// What the attribute `data-capi-opens` of a button of the details says, split in what it opens and its target.
export function opensOf(value: string): { readonly what: string; readonly target: string } {
  const at = value.indexOf(":");

  return at === -1 ? { what: value, target: "" } : { what: value.slice(0, at), target: value.slice(at + 1) };
}

// Whether the address that a `control-plane` names, `<group>/<Kind>/<namespace>/<name>`, is that of a
// KubeadmControlPlaneTemplate, the one kind whose details send a `get` of their object as they open, so that their title
// shows before the answer (SPEC-0011, P15). The details of the other kinds take their object from stores.
export function readsAsItOpens(target: string): boolean {
  return target.split("/")[1] === "KubeadmControlPlaneTemplate";
}

// Whether what opened says of an ExtensionConfig that it is not found, in one place and by the name that the button named,
// and shows no other state: a door that a view may show with no read of the ExtensionConfigs, from the name of a handler
// alone, so the one of a class that names an extension that is not there opens these words, which are its answer
// (SPEC-0015, P13).
export function saysExtensionNotFound(name: string, { states, notFoundWords = [] }: Opened): boolean {
  return (
    states.length === 1 &&
    states[0] === "capi-details-not-found" &&
    notFoundWords.length === 1 &&
    notFoundWords[0].trim() === `ExtensionConfig ${name} not found`
  );
}

// The pages that a button of the details of a Cluster opens with the filter by that Cluster, and what their lists hold
// (SPEC-0008, P2; SPEC-0009, P10; SPEC-0010, "The page and its sidebar entry"; SPEC-0013, P12; SPEC-0014, P3; SPEC-0015,
// P13): the button says the id of the page in its attribute, with the address of the Cluster.
const LISTS_OF_A_CLUSTER: ReadonlyMap<string, string> = new Map([
  ["machines", "Machines"],
  ["machine-deployments", "MachineDeployments"],
  ["machine-sets", "MachineSets"],
  ["machine-pools", "MachinePools"],
  ["machine-health-checks", "MachineHealthChecks"],
  ["machine-drain-rules", "MachineDrainRules"],
  ["cluster-resource-sets", "ClusterResourceSets"],
  ["ip-addresses", "IPAddressClaims"],
]);

// What the page of the Machines keeps of its filters by a health check and by a drain rule (SPEC-0013, P8) under a
// reference that names none: words for the problem, and none when the parameters are empty or not there.
function leftObjectFilter({ params }: Opened): string {
  return [
    ["health-check", "health check"],
    ["drain-rule", "drain rule"],
  ]
    .map(([param, noun]) => ((params[param] ?? "") === "" ? "" : ` and the ${noun} ${params[param]}`))
    .join("");
}

// The name of the object that a link of the details names: the last part of the address of its details in the host.
export function linkedName(kubeDetails: string): string {
  return (
    kubeDetails
      .split("/")
      .filter((part) => part !== "")
      .at(-1) ?? ""
  );
}

// Whether the title of the details of the host names an object of a name: the host writes it as `<Kind>: <name>`
// (freelens:packages/core/src/renderer/components/kube-object-details/kube-object-details.tsx:64 at v2.2.0), whatever
// the text of the link, which may name the kind before the name, as the details of a node do on the demo; a title of
// the name alone is taken too.
export function titleNames(title: string, name: string): boolean {
  const trimmed = title.trim();

  return name !== "" && (trimmed === name || trimmed.endsWith(`: ${name}`));
}

// The parameters of the address that hold a value, by name: one with an empty value, which the host leaves in an address,
// is not set. The details of the host stand there twice, under their own name and as `kubeDetails` (`readOpened`), and
// are named once.
function parametersSet({ params }: Opened): string[] {
  return Object.keys(params)
    .filter((param) => param !== "kube-details" && params[param] !== "")
    .sort();
}

// Whether what opened is the object that the reference named, with no state of an object that is not found (P10; F17), but
// for the one that `saysExtensionNotFound` tells.
export function openedProblems(where: string, reference: Reference, opened: Opened): string[] {
  const name = `${where}: the reference "${reference.text}"`;
  const named = reference.tag === "button" ? opensOf(reference.opens) : undefined;
  const accepted = named?.what === "runtime-extension" && saysExtensionNotFound(named.target, opened);
  const notFound = [
    ...(accepted ? [] : opened.states.map((state) => `${name} opened the state ${state}`)),
    ...(opened.notFound > 0 ? [`${name} met ${opened.notFound} GET answered 404`] : []),
  ];

  if (reference.tag === "a") {
    const hostTitle = opened.hostTitle ?? "";
    const failed =
      /Resource loading has failed:/.test(opened.hostText ?? "") && /not found/.test(opened.hostText ?? "");

    return [
      ...(hostTitle.trim() === "" ? [`${name} opened the details of the host with an empty title`] : []),
      ...(hostTitle.trim() !== "" && !titleNames(hostTitle, linkedName(reference.kubeDetails))
        ? [`${name} opened the details of the host of ${hostTitle}`]
        : []),
      ...(failed ? [`${name} opened details of the host whose loading failed: not found`] : []),
      // Over the details of the extension, which stay open under those of the host (P10, "What opened").
      ...(reference.under === undefined || opened.title === reference.under
        ? []
        : [
            `${name} opened the details of the host, not over the details "${reference.under}" of the extension, which show "${opened.title}"`,
          ]),
      ...(opened.params.kubeDetails === reference.kubeDetails
        ? []
        : [
            `${name} opened the details of the host at ${opened.params.kubeDetails ?? "none"}, not ${reference.kubeDetails}`,
          ]),
      ...notFound,
    ];
  }

  const { what, target } = opensOf(reference.opens);
  const listed = LISTS_OF_A_CLUSTER.get(what);
  const opens = (() => {
    // The page of a kind with the filter by that Cluster, by its parameter, and no details over its list, by theirs
    // (SPEC-0008, P2; SPEC-0009, P10; SPEC-0010, "The page and its sidebar entry").
    if (listed !== undefined) {
      return opened.page === what &&
        opened.params.cluster === target &&
        (opened.params.details ?? "") === "" &&
        leftObjectFilter(opened) === ""
        ? []
        : [
            `${name} opened ${opened.page} with the filter ${opened.params.cluster || "none"} and the details ${opened.params.details || "none"}${leftObjectFilter(opened)}, not the ${listed} of the Cluster ${target}`,
          ];
    }
    switch (what) {
      case "cluster":
        return opened.page === "clusters" &&
          opened.params.details === target &&
          opened.title === `Cluster: ${target.split("/")[1]}`
          ? []
          : [
              `${name} opened ${opened.page} "${opened.title}" at ${opened.params.details ?? "none"}, not the Cluster ${target}`,
            ];
      // A node of the tree, by its address and the row that the tree makes active: that of an object of Cluster API
      // that the details name, and the KubeadmConfig of a Machine, which every view opens there and never at the
      // details of the host (SPEC-0008, "Notes and deviations"). A button of the panel in the details of the host
      // leaves those details as it opens the tree: none is open over the node.
      case "node":
        return [
          ...(opened.page === "cluster-tree" && opened.params.details === target && opened.activeRow === target
            ? []
            : [`${name} opened ${opened.page} at the node ${opened.params.details ?? "none"}, not ${target}`]),
          ...((opened.params.kubeDetails ?? "") !== "" || (opened.hostTitle ?? "") !== ""
            ? [
                `${name} left the details of the host open at ${opened.params.kubeDetails ?? "none"} over the node ${target}`,
              ]
            : []),
        ];
      // The page of the tree of that Cluster, by its title (P10, "What opened").
      case "tree": {
        const [namespace, cluster] = target.split("/");

        return opened.page === "cluster-tree" &&
          opened.params.cluster === target &&
          opened.treeTitle === `${TREE_TITLE}: ${cluster}, ${namespace}`
          ? []
          : [
              `${name} opened ${opened.page} "${opened.treeTitle ?? ""}" of ${opened.params.cluster ?? "no Cluster"}, not the tree of ${target}`,
            ];
      }
      // The page of the Clusters, for `page` alone; the page of a kind, for `page:<id of the page>`, with no parameter of
      // any page set, neither a filter nor details (SPEC-0016, P14).
      case "page": {
        if (target === "") {
          return opened.page === "clusters" ? [] : [`${name} opened ${opened.page}, not the page of the Clusters`];
        }

        const set = parametersSet(opened);

        return opened.page === target && set.length === 0
          ? []
          : [
              `${name} opened ${opened.page} with ${set.length === 0 ? "no parameter" : `the parameter ${set.join(", ")}`}, not the page ${target} with none`,
            ];
      }
      // The details of that provider over the list of the page of the providers, by their title, which is its manifest
      // label alone, and no other parameter: the link beside the cause Controller not available, in the details of a
      // node of the tree too, since a provider is no node of one (SPEC-0016, P14).
      case "provider": {
        const others = parametersSet(opened).filter((param) => param !== "details");

        return opened.page === "providers" &&
          opened.params.details === target &&
          opened.title === target &&
          others.length === 0
          ? []
          : [
              `${name} opened ${opened.page} "${opened.title}" at ${opened.params.details || "none"} with ${others.length === 0 ? "no other parameter" : `the parameter ${others.join(", ")}`}, not the provider ${target}`,
            ];
      }
      // The details of that Machine over the list of the page of the Machines, by their title (SPEC-0008, "Changes to
      // the approved specs").
      case "machine":
        return opened.page === "machines" &&
          opened.params.details === target &&
          opened.title === `Machine: ${target.split("/")[1]}` &&
          leftObjectFilter(opened) === ""
          ? []
          : [
              `${name} opened ${opened.page} "${opened.title}" at ${opened.params.details ?? "none"}${leftObjectFilter(opened)}, not the Machine ${target}`,
            ];
      // The words of SPEC-0009, P10 beside those of the lists, two of them brought by SPEC-0010, each a page of the
      // extension with the parameter of the word at its value, and no other parameter of that page: one with an empty
      // value, which the host leaves in an address, is not set. The details of that MachinePool over the list of its
      // page, by their title (SPEC-0010, P14).
      case "machine-pool":
        return opened.page === "machine-pools" &&
          opened.params.details === target &&
          opened.title === `MachinePool: ${target.split("/")[1]}` &&
          (opened.params.cluster ?? "") === ""
          ? []
          : [
              `${name} opened ${opened.page} "${opened.title}" at ${opened.params.details || "none"} with the filter ${opened.params.cluster || "none"}, not the MachinePool ${target}`,
            ];
      // The details of that MachineDeployment over the list of the page of the MachineDeployments, by their title, the
      // same way: the MachineDeployment that the details of a MachineSet name, in its Place, its Replicas, its Template
      // and its messages (SPEC-0009, P11).
      case "machine-deployment":
        return opened.page === "machine-deployments" &&
          opened.params.details === target &&
          opened.title === `MachineDeployment: ${target.split("/")[1]}` &&
          (opened.params.cluster ?? "") === ""
          ? []
          : [
              `${name} opened ${opened.page} "${opened.title}" at ${opened.params.details || "none"} with the filter ${opened.params.cluster || "none"}, not the MachineDeployment ${target}`,
            ];
      // The details of that MachineSet over the list of the page of the MachineSets, by their title, the same way: a row
      // of the Rollout section, the owner of a Machine and a name in a message (SPEC-0009, P9, P11).
      case "machine-set":
        return opened.page === "machine-sets" &&
          opened.params.details === target &&
          opened.title === `MachineSet: ${target.split("/")[1]}` &&
          (opened.params.cluster ?? "") === ""
          ? []
          : [
              `${name} opened ${opened.page} "${opened.title}" at ${opened.params.details || "none"} with the filter ${opened.params.cluster || "none"}, not the MachineSet ${target}`,
            ];
      // The details of that IPAddressClaim, or of that IPAddress, whose value has three parts, over the list of the
      // page of the IP addresses, by their title, and no filter (SPEC-0015, "Two pages", P13).
      case "ip-address": {
        const parts = target.split("/");
        const kind = parts.length === 3 ? "IPAddress" : "IPAddressClaim";

        return opened.page === "ip-addresses" &&
          opened.params.details === target &&
          opened.title === `${kind}: ${parts.at(-1)}` &&
          (opened.params.cluster ?? "") === ""
          ? []
          : [
              `${name} opened ${opened.page} "${opened.title}" at ${opened.params.details || "none"} with the filter ${opened.params.cluster || "none"}, not the ${kind} ${target}`,
            ];
      }
      // The details of that ExtensionConfig over the list of the page of the runtime extensions, by their title, and no
      // other parameter: the value is its name alone, since the kind has no namespace (SPEC-0015, "Two pages", P13).
      case "runtime-extension": {
        const others = parametersSet(opened).filter((param) => param !== "details");

        return opened.page === "runtime-extensions" &&
          opened.params.details === target &&
          opened.title === `ExtensionConfig: ${target}` &&
          others.length === 0
          ? []
          : [
              `${name} opened ${opened.page} "${opened.title}" at ${opened.params.details || "none"} with ${others.length === 0 ? "no other parameter" : `the parameter ${others.join(", ")}`}, not the ExtensionConfig ${target}`,
            ];
      }
      // The details of that control plane, of any provider, or of that KubeadmControlPlaneTemplate, over the list of the
      // page of the control planes, whose value names the kind too, by their title, and no filter (SPEC-0011, P7, P11,
      // P13). The title of a template comes before its read has ended, so its details show it too, or one of the states.
      case "control-plane": {
        const [, kind, , controlPlane] = target.split("/");

        if (
          opened.page !== "control-planes" ||
          opened.params.details !== target ||
          opened.title !== `${kind}: ${controlPlane}` ||
          (opened.params.cluster ?? "") !== ""
        ) {
          return [
            `${name} opened ${opened.page} "${opened.title}" at ${opened.params.details || "none"} with the filter ${opened.params.cluster || "none"}, not the control plane ${target}`,
          ];
        }
        return readsAsItOpens(target) && opened.templateShown !== true && opened.states.length === 0
          ? [`${name} opened the details of ${target}, which never showed what they read`]
          : [];
      }
      // The page of the Machines with the filter by that owner (SPEC-0009, P9, P10; SPEC-0010, P3, P9; SPEC-0011, P11).
      case "owner":
        return opened.page === "machines" &&
          opened.params.owner === target &&
          (opened.params.cluster ?? "") === "" &&
          (opened.params.details ?? "") === "" &&
          leftObjectFilter(opened) === ""
          ? []
          : [
              `${name} opened ${opened.page} with the owner ${opened.params.owner || "none"}, the filter ${opened.params.cluster || "none"} and the details ${opened.params.details || "none"}${leftObjectFilter(opened)}, not the Machines of the owner ${target}`,
            ];
      // The details of that MachineHealthCheck over the list of its page, by their title, with no filter by a Cluster:
      // a check that watches a Machine, from the details of that Machine or of another check (SPEC-0013, P12).
      case "machine-health-check":
        return opened.page === "machine-health-checks" &&
          opened.params.details === target &&
          opened.title === `MachineHealthCheck: ${target.split("/")[1]}` &&
          (opened.params.cluster ?? "") === ""
          ? []
          : [
              `${name} opened ${opened.page} "${opened.title}" at ${opened.params.details || "none"} with the filter ${opened.params.cluster || "none"}, not the MachineHealthCheck ${target}`,
            ];
      // The page of the Machines with the filter by that MachineHealthCheck, its targets, alone: no other filter and no
      // details over the list (SPEC-0013, P8, P12).
      case "health-check": {
        const others = ["owner", "cluster", "drain-rule", "details"].filter(
          (param) => (opened.params[param] ?? "") !== "",
        );

        return opened.page === "machines" && opened.params["health-check"] === target && others.length === 0
          ? []
          : [
              `${name} opened ${opened.page} with the health check ${opened.params["health-check"] || "none"} and ${others.length === 0 ? "no other parameter" : `the parameter ${others.join(", ")}`}, not the targets of the MachineHealthCheck ${target}`,
            ];
      }
      // The details of that MachineDrainRule over the list of its page, by their title, with no filter by a Cluster: a
      // rule that applies to a Machine, from the details of that Machine, or one tried before another (SPEC-0013, P12).
      case "machine-drain-rule":
        return opened.page === "machine-drain-rules" &&
          opened.params.details === target &&
          opened.title === `MachineDrainRule: ${target.split("/")[1]}` &&
          (opened.params.cluster ?? "") === ""
          ? []
          : [
              `${name} opened ${opened.page} "${opened.title}" at ${opened.params.details || "none"} with the filter ${opened.params.cluster || "none"}, not the MachineDrainRule ${target}`,
            ];
      // The page of the Machines with the filter by that MachineDrainRule, the Machines that it applies to, alone: no
      // other filter and no details over the list (SPEC-0013, P8, P12).
      case "drain-rule": {
        const others = ["owner", "cluster", "health-check", "details"].filter(
          (param) => (opened.params[param] ?? "") !== "",
        );

        return opened.page === "machines" && opened.params["drain-rule"] === target && others.length === 0
          ? []
          : [
              `${name} opened ${opened.page} with the drain rule ${opened.params["drain-rule"] || "none"} and ${others.length === 0 ? "no other parameter" : `the parameter ${others.join(", ")}`}, not the Machines of the MachineDrainRule ${target}`,
            ];
      }
      // The details of that ClusterClass over the list of its page, by their title, and no parameter of another page of
      // the extension left set (SPEC-0012, P9, "Keyboard and focus").
      case "cluster-class": {
        const others = ["class", "cluster", "owner", "health-check", "drain-rule"].filter(
          (param) => (opened.params[param] ?? "") !== "",
        );

        return opened.page === "cluster-classes" &&
          opened.params.details === target &&
          opened.title === `ClusterClass: ${target.split("/")[1]}` &&
          others.length === 0
          ? []
          : [
              `${name} opened ${opened.page} "${opened.title}" at ${opened.params.details || "none"} with ${others.length === 0 ? "no other parameter" : `the parameter ${others.join(", ")}`}, not the ClusterClass ${target}`,
            ];
      }
      // The page of the Clusters with the filter by that ClusterClass, by its parameter, and no details over its list
      // (SPEC-0012, P4, "Keyboard and focus").
      case "class":
        return opened.page === "clusters" && opened.params.class === target && (opened.params.details ?? "") === ""
          ? []
          : [
              `${name} opened ${opened.page} with the class ${opened.params.class || "none"} and the details ${opened.params.details || "none"}, not the Clusters of the ClusterClass ${target}`,
            ];
      default:
        return [`${name} says that it opens "${reference.opens}", which is nothing that a button of the details opens`];
    }
  })();

  return [...opens, ...notFound];
}

// P10: no color is authored by the extension

// A color in one of the forms that the frame gives it (F5): `rgb(r, g, b)` or `rgba(r, g, b, a)`, with the channels
// from 0 to 255, or `color(srgb r g b / a)`, with the channels as fractions of 1; the alpha 1 when it is not given.
export interface Rgba {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly a: number;
}

export function parseColor(text: string): Rgba | undefined {
  const rgb = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/.exec(text.trim());

  if (rgb !== null) {
    return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]), a: rgb[4] === undefined ? 1 : Number(rgb[4]) };
  }

  const srgb = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)$/.exec(text.trim());

  if (srgb !== null) {
    return {
      r: Number(srgb[1]) * 255,
      g: Number(srgb[2]) * 255,
      b: Number(srgb[3]) * 255,
      a: srgb[4] === undefined ? 1 : Number(srgb[4]),
    };
  }
  return undefined;
}

// Whether two colors are the same, each channel within one step of 255, the alphas within a hundredth.
function sameColor(left: Rgba, right: Rgba): boolean {
  return (
    Math.abs(left.r - right.r) <= 1 &&
    Math.abs(left.g - right.g) <= 1 &&
    Math.abs(left.b - right.b) <= 1 &&
    Math.abs(left.a - right.a) <= 0.01
  );
}

// The alpha of the background of a mark of a mixed tone: the token of its tone at 20 percent
// (src/renderer/components/marks.module.scss:34; F5).
export const MARK_ALPHA = 0.2;

// A mark as the reader gives it: where it is, its word, whether its tone is that of Unknown, the colors of its border,
// of its background and of its word, the token of its tone read through an element made for it in the same frame, and
// the color of the element of the host that holds the mark, the token of its place: `--textColorPrimary` in a row of
// a list or of the tree, `--drawerItemValueColor` in the value of a row of the details (H9; F9).
export interface MarkColors {
  readonly where: string;
  readonly word: string;
  readonly unknown: boolean;
  readonly border: string;
  readonly background: string;
  readonly color: string;
  readonly token: string;
  readonly holder: string;
}

// The color that the word of the marks of an entry inherits, each color once, which the report writes for each place and
// each theme under "Measured" (P14; F9).
export function inheritedColors(where: string, marks: readonly MarkColors[]): string[] {
  return [...new Set(marks.map((mark) => mark.color))].map((color) => `${where}: the word of a mark inherits ${color}`);
}

// Each mark whose border is not the token of its tone, whose background is not that token at 20 percent, or the token
// itself for the tone of Unknown, or whose word is not in the color of what holds it (P10; H9; F5, F9).
export function colorProblems(where: string, marks: readonly MarkColors[]): string[] {
  return marks.flatMap((mark) => {
    const name = `${where}: the mark ${mark.word} of ${mark.where}`;
    const token = parseColor(mark.token);
    const border = parseColor(mark.border);
    const background = parseColor(mark.background);
    const color = parseColor(mark.color);
    const holder = parseColor(mark.holder);

    if (
      token === undefined ||
      border === undefined ||
      background === undefined ||
      color === undefined ||
      holder === undefined
    ) {
      return [
        `${name}: a color in no form of F5 (${[mark.token, mark.border, mark.background, mark.color, mark.holder].join("; ")})`,
      ];
    }

    const expected = mark.unknown ? token : { ...token, a: MARK_ALPHA };

    return [
      ...(sameColor(border, token)
        ? []
        : [`${name}: the border ${mark.border} is not the token of its tone, ${mark.token}`]),
      ...(sameColor(background, expected)
        ? []
        : [
            `${name}: the background ${mark.background} is not the token of its tone${mark.unknown ? "" : ` at ${MARK_ALPHA}`}, ${mark.token}`,
          ]),
      ...(sameColor(color, holder)
        ? []
        : [`${name}: the word is ${mark.color}, not the color of what holds it, ${mark.holder}`]),
    ];
  });
}

// P11: the contrast

// A color over another, as the browser composes a color with an alpha over what is under it.
export function composed(over: Rgba, under: Rgba): Rgba {
  return {
    r: over.r * over.a + under.r * (1 - over.a),
    g: over.g * over.a + under.g * (1 - over.a),
    b: over.b * over.a + under.b * (1 - over.a),
    a: 1,
  };
}

function linear(channel: number): number {
  const value = channel / 255;

  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(color: Rgba): number {
  return 0.2126 * linear(color.r) + 0.7152 * linear(color.g) + 0.0722 * linear(color.b);
}

// The contrast ratio of two opaque colors, from 1 to 21, as WCAG defines it.
export function contrastRatio(left: Rgba, right: Rgba): number {
  const [light, dark] = [luminance(left), luminance(right)].sort((a, b) => b - a);

  return (light + 0.05) / (dark + 0.05);
}

// The ratio that `high-contrast` states for its text, the WCAG AAA contrast (H5).
export const HIGH_CONTRAST_RATIO = 7;

// A mark of P11, as the reader gives it: where it is, whether its tone is that of Unknown, the color of its word, its
// background as the frame gives it, and the background of the element under it.
export interface MarkContrast {
  readonly where: string;
  readonly word: string;
  readonly unknown: boolean;
  readonly color: string;
  readonly background: string;
  readonly under: string;
}

// The color under a mark, from the backgrounds of the elements under it that are not transparent, the nearest first:
// each is composed over those after it, from the first that is opaque, and the farthest over white, the canvas of a
// frame whose elements give none (P11).
export function underOf(layers: readonly string[]): string {
  const colors = layers.map(parseColor);

  if (colors.some((color) => color === undefined)) return layers.join("; ");

  const opaque = colors.findIndex((color) => (color as Rgba).a >= 1);
  const stack = (opaque === -1 ? colors : colors.slice(0, opaque + 1)) as Rgba[];
  const color = stack.reduceRight<Rgba>((below, over) => composed(over, below), { r: 255, g: 255, b: 255, a: 1 });

  return `rgb(${[color.r, color.g, color.b].map((channel) => Math.round(channel * 10) / 10).join(", ")})`;
}

// The ratio of the word of a mark on its background composed over what is under it.
export function contrastOf(mark: MarkContrast): number | undefined {
  const color = parseColor(mark.color);
  const background = parseColor(mark.background);
  const under = parseColor(mark.under);

  if (color === undefined || background === undefined || under === undefined) return undefined;
  return contrastRatio(composed(color, composed(background, under)), composed(background, under));
}

// The contrast of the marks of an entry in a theme (P11): the lowest ratio of a mark of a mixed tone, and that of a
// mark of the tone of Unknown, apart, each with its mark, which the report writes under "Measured"; and, in
// `high-contrast`, each mark of a mixed tone under 7 to 1, a failed check. A mark of the tone of Unknown, whose
// background is the token of the host, is measured and never failed.
export function contrastProblems(
  where: string,
  theme: string,
  marks: readonly MarkContrast[],
): { readonly problems: string[]; readonly measured: string[] } {
  const problems: string[] = [];
  const lowest: { mixed?: { ratio: number; mark: MarkContrast }; unknown?: { ratio: number; mark: MarkContrast } } = {};

  for (const mark of marks) {
    const ratio = contrastOf(mark);

    if (ratio === undefined) {
      problems.push(`${where}: the mark ${mark.word} of ${mark.where} has a color in no form of F5`);
      continue;
    }

    const kind = mark.unknown ? "unknown" : "mixed";

    if (lowest[kind] === undefined || ratio < (lowest[kind]?.ratio ?? Infinity)) lowest[kind] = { ratio, mark };
    if (!mark.unknown && theme === "high-contrast" && ratio < HIGH_CONTRAST_RATIO) {
      problems.push(`${where}: the mark ${mark.word} of ${mark.where} is at ${ratio.toFixed(2)} to 1, under 7 to 1`);
    }
  }

  const measured = (["mixed", "unknown"] as const).flatMap((kind) => {
    const found = lowest[kind];

    return found === undefined
      ? []
      : [
          `${where}: the lowest contrast of a mark ${kind === "mixed" ? "of a mixed tone" : "of the tone of Unknown, of the theme"}, ${found.ratio.toFixed(2)} to 1, ${found.mark.word} of ${found.mark.where}`,
        ];
  });

  return { problems, measured };
}

// P11: the keyboard

// A control of a place as the keyboard path reads it: by its name, whether it is of the extension or of the host,
// whether it is disabled, whether Tab stopped on it, and, with the focus, the outline drawn where the view draws it, on
// the control itself or on the row of the active node of the tree, its style, its width in pixels and its color, with
// the color of the token that the views give the focus.
export interface FocusControl {
  readonly name: string;
  readonly ofExtension: boolean;
  readonly disabled: boolean;
  readonly reached: boolean;
  readonly outline?: { readonly style: string; readonly width: number; readonly color: string };
  readonly token: string;
  // How the host shows the focus of its control, as found: a ring, a line, a shadow, or nothing.
  readonly host?: string;
}

// Each control of the extension that is not disabled and that Tab did not reach, or whose focus is not an outline drawn
// in the token of the theme; the controls of the host are measured, where Tab stops and how each shows its focus, and
// no failure (P11; F10).
export function keyboardProblems(
  where: string,
  controls: readonly FocusControl[],
): { readonly problems: string[]; readonly measured: string[] } {
  const problems: string[] = [];
  const measured: string[] = [];

  for (const control of controls) {
    if (!control.ofExtension) {
      measured.push(
        `${where}: the control of the host ${control.name}: ${control.reached ? "Tab stops on it" : "Tab does not stop on it"}, its focus ${control.host ?? "not shown"}`,
      );
      continue;
    }
    if (control.disabled) continue;
    if (!control.reached) problems.push(`${where}: Tab does not reach ${control.name}`);

    const outline = control.outline;
    const color = parseColor(outline?.color ?? "");
    const token = parseColor(control.token);
    const drawn =
      outline !== undefined &&
      outline.style !== "none" &&
      outline.width > 0 &&
      color !== undefined &&
      token !== undefined &&
      sameColor(color, token);

    if (control.reached && !drawn) {
      problems.push(
        `${where}: ${control.name} shows no outline in the token of the focus, ${control.token}, with the focus${outline === undefined ? "" : ` (${outline.style} ${outline.width}px ${outline.color})`}`,
      );
    }
  }
  return { problems, measured };
}

// What the keyboard path read of a control that opens details: whether Enter opened them, where the path presses it,
// how many controls the details held and whether the focus was inside them once their first control took it, whether
// Escape closed them, and the element that held the focus then, with the one that should hold it, each as the reader
// names it (P11).
export interface FocusBack {
  readonly control: string;
  readonly opened?: boolean;
  readonly entered?: { readonly controls: number; readonly inside: boolean };
  readonly closed: boolean;
  readonly focused: string;
  readonly expected: string;
}

// Enter on the name of a row opens its details, and Escape closes them with the focus back on the name that opened
// them (SPEC-0004, P15); in the tree, Escape closes the details of a node with the focus back on the element of the tree
// (SPEC-0005, P17, P18). A path that did not open the details judges nothing after it. Escape is pressed from inside
// the details: details that hold no control, or whose first control takes no focus, leave the focus where it was, and
// a focus that is still on the name passes for one that came back to it (`NO_FOCUS_BACK`), so that the path names it.
export function focusBackProblems(where: string, path: FocusBack): string[] {
  if (path.opened === false) return [`${where}: Enter on ${path.control} does not open its details`];

  const inside =
    path.entered === undefined || (path.entered.controls > 0 && path.entered.inside)
      ? []
      : [
          path.entered.controls === 0
            ? `${where}: the details hold no control to take the focus, so that Escape is not pressed from inside them`
            : `${where}: the focus is not inside the details after their first control took it, so that Escape is not pressed from inside them`,
        ];

  if (!path.closed) return [...inside, `${where}: Escape does not close the details opened from ${path.control}`];
  return path.focused === path.expected
    ? inside
    : [...inside, `${where}: after Escape the focus is on ${path.focused || "nothing"}, not on ${path.expected}`];
}

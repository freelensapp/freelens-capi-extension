// The functions of the walk of the pass before a milestone review that judge what a reader read (SPEC-0007, "Tests",
// "Unit", `pre-review-checks.test.ts`; P9 to P11), on boxes, texts and colors as a reader gives them, each with a case
// that it holds on and a case that it fails on. The readers are tried by the planted runs ("Seen failing").

import { describe, expect, it } from "vitest";
import { CATALOG, CLUSTERS_COLUMN_IDS, CLUSTERS_COLUMNS, TREE_COLUMNS } from "../e2e/scripts/pre-review-catalog.mts";
import {
  CLUSTERS_TABLE,
  colorProblems,
  composed,
  contrastOf,
  contrastProblems,
  contrastRatio,
  dragProblems,
  emptyCellProblems,
  emptyRowProblems,
  emptyStateProblems,
  failedRequestProblems,
  focusBackProblems,
  inheritedColors,
  isRawWord,
  judgedCells,
  keyboardProblems,
  largeSizeProblems,
  linkedName,
  missingParts,
  NOT_FOUND_STATES,
  nestedLinkProblems,
  nothingRead,
  openedProblems,
  opensOf,
  overflowProblems,
  overlapProblems,
  parseColor,
  partProblems,
  pngSize,
  rawDigitProblems,
  readsAsItOpens,
  rowCountProblems,
  rowsOfHeader,
  savedProblems,
  storageFileOf,
  storageProblems,
  storedColumns,
  titleNames,
  tooltipProblems,
  treeWindowProblems,
  underOf,
  widthProblems,
} from "../e2e/scripts/pre-review-checks.mts";
import {
  enterDetails,
  entryDrawn,
  followedReferences,
  keyboardControlsOf,
} from "../integration/__tests__/pre-review-walk";
import { writesOfAnyGroup, writesOfTheFrame } from "../integration/__tests__/tree-checks";

import type { Frame, Locator } from "playwright";

import type { Entry, Place } from "../e2e/scripts/pre-review-catalog.mts";
import type { FocusControl, MarkColors, MarkContrast, Opened } from "../e2e/scripts/pre-review-checks.mts";
import type { ReadReference } from "../integration/__tests__/pre-review-walk";

const WHERE = "clusters every-state";

describe("the checks of every entry (P9)", () => {
  it("fail on a failed request that no entry expects, and not on one that it expects, nor on a watch that Chromium aborted (F13)", () => {
    const responses = [
      {
        url: "https://a.renderer.freelens.app/api-kube/apis/cluster.x-k8s.io/v1beta2/namespaces/x/clusters/y",
        status: 404,
      },
      { url: "https://a.renderer.freelens.app/api-kube/api/v1/namespaces/x/secrets", status: 403 },
      {
        url: "https://a.renderer.freelens.app/api-kube/apis/cluster.x-k8s.io/v1beta2/clusters?watch=1",
        failure: "net::ERR_ABORTED",
      },
      { url: "https://a.renderer.freelens.app/api-kube/api/v1/namespaces", status: 200 },
    ];

    expect(
      failedRequestProblems(WHERE, responses, [{ status: 403, path: "/api-kube/api/v1/namespaces/x/secrets" }]),
    ).toEqual([
      `${WHERE}: a request failed with 404: https://a.renderer.freelens.app/api-kube/apis/cluster.x-k8s.io/v1beta2/namespaces/x/clusters/y`,
    ]);
    expect(failedRequestProblems(WHERE, responses.slice(2), [])).toEqual([]);
    // A request that failed with no response, but one that the page aborted, is a failed request.
    expect(
      failedRequestProblems(
        WHERE,
        [{ url: "https://a.renderer.freelens.app/api-kube/api/v1/namespaces", failure: "net::ERR_CONNECTION_RESET" }],
        [],
      ),
    ).toEqual([
      `${WHERE}: a request failed with net::ERR_CONNECTION_RESET: https://a.renderer.freelens.app/api-kube/api/v1/namespaces`,
    ]);
    // 400 is a failure, and a refusal expected on another path is not this one.
    expect(
      failedRequestProblems(WHERE, [{ url: "https://a.renderer.freelens.app/api-kube/api/v1/pods", status: 400 }], []),
    ).toEqual([`${WHERE}: a request failed with 400: https://a.renderer.freelens.app/api-kube/api/v1/pods`]);
    expect(
      failedRequestProblems(WHERE, responses.slice(1, 2), [
        { status: 403, path: "/api-kube/api/v1/namespaces/y/secrets" },
      ]),
    ).toEqual([
      `${WHERE}: a request failed with 403: https://a.renderer.freelens.app/api-kube/api/v1/namespaces/x/secrets`,
    ]);
  });

  it("find each part once, and the columns of a list in their order", () => {
    expect(
      partProblems(WHERE, [
        { label: "the button Open the tree of this Cluster", count: 1 },
        { label: "the columns", titles: CLUSTERS_COLUMNS, expected: CLUSTERS_COLUMNS },
      ]),
    ).toEqual([]);
    expect(
      partProblems(WHERE, [
        { label: "the row Tree", count: 0 },
        { label: "the title", count: 2 },
        { label: "the columns", titles: ["Name", "Age"], expected: ["Age", "Name"] },
      ]),
    ).toEqual([
      `${WHERE}: the part the row Tree was found 0 times, not once`,
      `${WHERE}: the part the title was found 2 times, not once`,
      `${WHERE}: the columns are Name, Age, not Age, Name`,
    ]);
  });

  it("wait for each part, for the empty state of the list of an entry that a rule judges on it, and for a row of one whose cells a rule reads", () => {
    const head = { label: "the columns", titles: CLUSTERS_COLUMNS, expected: CLUSTERS_COLUMNS };

    expect(missingParts([head, { label: "the row Tree", count: 1 }])).toEqual([]);
    expect(
      missingParts([
        { ...head, titles: [] },
        { label: "the row Tree", count: 0 },
      ]),
    ).toEqual(["the columns", "the row Tree"]);
    expect(missingParts([head], 0)).toEqual(["the empty state of the list"]);
    expect(missingParts([head], 1)).toEqual([]);
    expect(missingParts([head], undefined, 0)).toEqual(["a row of the list"]);
    expect(missingParts([head], undefined, 14)).toEqual([]);
  });

  it("fail on a reader that read nothing on an entry with something to read", () => {
    expect(nothingRead(WHERE, "empty-cells", 0)).toEqual([`${WHERE}: empty-cells: nothing read`]);
    expect(nothingRead(WHERE, "empty-cells", 240)).toEqual([]);
  });
});

describe("the rules of the kit that a page shows (P10)", () => {
  it("fail on a link in a link, and on a button in a link, and not on links side by side", () => {
    expect(
      nestedLinkProblems(WHERE, [
        { tag: "a", text: "freelens-capi-healthy-dev", inside: null },
        { tag: "button", text: "Open the tree of this Cluster", inside: null },
      ]),
    ).toEqual([]);
    expect(
      nestedLinkProblems(WHERE, [
        { tag: "a", text: "inner", inside: "a" },
        { tag: "button", text: "button", inside: "a" },
      ]),
    ).toEqual([`${WHERE}: the a "inner" is inside an a`, `${WHERE}: the button "button" is inside an a`]);
  });

  it("fail on a cell of a column with no text, not on one with an icon that has a name, nor on the empty cell of the menu, which is no cell of a column", () => {
    const cells = [
      { row: "freelens-capi-healthy", column: "version", text: "" },
      { row: "freelens-capi-healthy", column: "status", text: " ", icon: "check_circle" },
      { row: "freelens-capi-healthy", column: null, text: "" },
      { row: "freelens-capi-healthy", column: "name", text: "freelens-capi-healthy" },
    ];

    expect(emptyCellProblems(WHERE, cells, CLUSTERS_COLUMN_IDS)).toEqual([
      `${WHERE}: the cell version of the row freelens-capi-healthy is empty`,
    ]);
    expect(emptyCellProblems(WHERE, cells.slice(1), CLUSTERS_COLUMN_IDS)).toEqual([]);
  });

  it("count the cells that the rule judges, those under a column of the rule, and not a cell under another head", () => {
    const cells = [
      { row: "freelens-capi-healthy", column: "name", text: "freelens-capi-healthy" },
      { row: "freelens-capi-healthy", column: null, text: "" },
    ];

    expect(judgedCells(cells, CLUSTERS_COLUMN_IDS)).toEqual([cells[0]]);
    // A head renamed out of the columns of the rule, whose empty cell the rule would not judge, is no cell read.
    expect(judgedCells([{ row: "freelens-capi-healthy", column: "Name", text: "" }], CLUSTERS_COLUMN_IDS)).toEqual([]);
  });

  it("fail on a row of the details with no value", () => {
    expect(
      emptyRowProblems(WHERE, [
        { label: "Version", value: "v1.34.1" },
        { label: "Tree", value: "" },
      ]),
    ).toEqual([`${WHERE}: the row Tree of the details has no value`]);
    expect(emptyRowProblems(WHERE, [{ label: "Version", value: "N/A" }])).toEqual([]);
  });

  it("hold on the two forms of the empty state of the host, with a filter and with none, and fail on other words", () => {
    // With a filter, the element holds the link that resets it, whose text the frame joins to the sentence.
    expect(
      emptyStateProblems(WHERE, ["No items found.Reset filters?", "No items found.", "Item list is empty"]),
    ).toEqual([]);
    expect(emptyStateProblems(WHERE, ["Failed to load items", ""])).toEqual([
      `${WHERE}: the empty state of the host says "Failed to load items", not that no item is found or that the list is empty`,
      `${WHERE}: the empty state of the host says "", not that no item is found or that the list is empty`,
    ]);
  });

  it("take 123456 and 1234567s for raw quantities, and neither 12345, nor a name or a digest that holds six digits", () => {
    expect(["123456", "1234567s"].map(isRawWord)).toEqual([true, true]);
    expect(
      ["12345", "freelens-capi-123456", "sha256:1234567890abcdef", "v1.123456.0", "10:11:12"].map(isRawWord),
    ).toEqual([false, false, false, false, false]);
    expect(rawDigitProblems(WHERE, [{ where: "the cell age", text: "for 1234567s" }])).toEqual([
      `${WHERE}: the cell age holds the raw quantity 1234567s`,
    ]);
    expect(rawDigitProblems(WHERE, [{ where: "the cell age", text: "20 days" }])).toEqual([]);
    // A unit in capitals, and punctuation around the word, as a tooltip writes it.
    expect(isRawWord("2097152Ki")).toBe(true);
    expect(rawDigitProblems(WHERE, [{ where: "the tooltip", text: "(1234567) 1234567, for 1234567s)" }])).toEqual([
      `${WHERE}: the tooltip holds the raw quantity 1234567`,
      `${WHERE}: the tooltip holds the raw quantity 1234567`,
      `${WHERE}: the tooltip holds the raw quantity 1234567s`,
    ]);
    expect(rawDigitProblems(WHERE, [{ where: "the tooltip", text: "(v1.123456.0), 10.0.0.1." }])).toEqual([]);
  });

  it("fail on a cell that is cut with no tooltip, and not on one that is cut with a tooltip", () => {
    expect(
      tooltipProblems(WHERE, [
        { where: "the name of freelens-capi-machine-pools", cut: true, tooltip: "freelens-capi-machine-pools" },
        { where: "the version of freelens-capi-healthy", cut: false, tooltip: "" },
      ]),
    ).toEqual([]);
    expect(tooltipProblems(WHERE, [{ where: "the name of a row", cut: true, tooltip: "" }])).toEqual([
      `${WHERE}: the name of a row is cut and has no tooltip`,
    ]);
  });

  it("fail on two boxes that share more than a pixel, and not on two that touch", () => {
    const label = { name: "the label Version", left: 0, top: 0, right: 100, bottom: 20 };

    expect(
      overlapProblems(WHERE, [[label, { name: "its value", left: 100.5, top: 0, right: 300, bottom: 20 }]]),
    ).toEqual([]);
    expect(overlapProblems(WHERE, [[label, { name: "its value", left: 60, top: 5, right: 300, bottom: 20 }]])).toEqual([
      `${WHERE}: the label Version and its value overlap`,
    ]);
    // Two boxes that share one axis alone, one under the other, do not overlap.
    expect(
      overlapProblems(WHERE, [[label, { name: "the row below", left: 0, top: 20, right: 100, bottom: 40 }]]),
    ).toEqual([]);
  });

  it("fail on a page wider than its window at any size, and measure the list of the tree at 1024, whose overflow is no problem there (F16)", () => {
    expect(overflowProblems(WHERE, 1280, { window: 1205, document: 1205 })).toEqual({ problems: [], measured: [] });
    expect(overflowProblems(WHERE, 1920, { window: 1845, document: 1900 }).problems).toEqual([
      `${WHERE}: at 1920 px the document is 55 px wider than its window`,
    ]);
    expect(overflowProblems(WHERE, 1024, { window: 949, document: 949, list: { content: 956, box: 949 } })).toEqual({
      problems: [],
      measured: [`${WHERE}: at 1024 px the list of the tree scrolls by 7 px`],
    });
    expect(
      overflowProblems(WHERE, 1024, { window: 949, document: 960, list: { content: 956, box: 949 } }).problems,
    ).toEqual([`${WHERE}: at 1024 px the document is 11 px wider than its window`]);
    expect(
      overflowProblems(WHERE, 1280, { window: 1205, document: 1205, list: { content: 1212, box: 1205 } }).problems,
    ).toEqual([`${WHERE}: at 1280 px the list of the tree is 7 px wider than its box`]);
  });

  it("read the count of the header of a list, and fail on rows read that are fewer than it states", () => {
    expect(rowsOfHeader("24 items")).toBe(24);
    expect(rowsOfHeader("Filtered: 1 / 24")).toBe(1);
    expect(rowsOfHeader("1 item")).toBe(1);
    // The text of the whole header, whose parts the host draws with no space between them: its title, its count and the
    // filter of the namespaces (the first run in CI).
    expect(rowsOfHeader("Workload Clusters24 itemsNamespaces: freelens-capi-healthy")).toBe(24);
    expect(rowsOfHeader("Workload ClustersFiltered: 0 / 24Namespaces: freelens-capi-healthy")).toBe(0);
    expect(rowCountProblems(WHERE, 24, "24 items")).toEqual([]);
    expect(rowCountProblems(WHERE, 23, "24 items")).toEqual([
      `${WHERE}: 23 rows read, where the header of the list states 24`,
    ]);
    expect(rowCountProblems(WHERE, 3, "Clusters")).toEqual([
      `${WHERE}: the header of the list states no count: "Clusters"`,
    ]);
  });

  it("fail on windows of the tree that share no row, and on a last row that was not reached", () => {
    expect(
      treeWindowProblems(
        WHERE,
        [
          ["a", "b", "c"],
          ["c", "d", "e"],
        ],
        "e",
      ),
    ).toEqual([]);
    expect(
      treeWindowProblems(
        WHERE,
        [
          ["a", "b"],
          ["c", "d"],
        ],
        "d",
      ),
    ).toEqual([`${WHERE}: the window of rows 2 shares no row with the one before it`]);
    expect(
      treeWindowProblems(
        WHERE,
        [
          ["a", "b"],
          ["b", "c"],
        ],
        "e",
      ),
    ).toEqual([`${WHERE}: the last row read is c, not e`]);
  });

  it("fail on a width that is not back to a tenth of a pixel after the resets, and on a storage that still holds a column (F8)", () => {
    const before = { name: 220.04, age: 80 };

    expect(widthProblems(WHERE, before, { name: 220.1, age: 80 })).toEqual([]);
    expect(widthProblems(WHERE, before, { name: 230, age: 80 })).toEqual([
      `${WHERE}: the column name is 230.0 px wide, not 220.0 px as before the drag`,
    ]);
    expect(storageProblems(WHERE, { "column-resizes": { [CLUSTERS_TABLE]: {} } })).toEqual([]);
    expect(storageProblems(WHERE, { "column-resizes": { [CLUSTERS_TABLE]: { name: 1.4 } } })).toEqual([
      `${WHERE}: the storage holds {"name":1.4} for the table ${CLUSTERS_TABLE}, not {}`,
    ]);
  });

  it("take a drag that saved no width, its entry of the storage not there, for a failed check of the resize, and never for a failure of the environment (F8)", () => {
    for (const storage of [
      undefined,
      null,
      {},
      { "column-resizes": {} },
      { "column-resizes": { [CLUSTERS_TABLE]: {} } },
    ]) {
      expect(savedProblems(WHERE, storage)).toEqual([
        `${WHERE}: the drag saved no width of the table ${CLUSTERS_TABLE} in the storage of the frame`,
      ]);
    }
    expect(savedProblems(WHERE, { "column-resizes": { [CLUSTERS_TABLE]: { name: 1.4 } } })).toEqual([]);
    expect(storageProblems(WHERE, undefined)).toEqual([]);
    expect(storageProblems(WHERE, { "column-resizes": {} })).toEqual([]);
  });

  it("judge a width given back within a tenth of a pixel, and the drag by the width of its own column alone (F8)", () => {
    expect(widthProblems(WHERE, { name: 220 }, { name: 220.5 })).toEqual([
      `${WHERE}: the column name is 220.5 px wide, not 220.0 px as before the drag`,
    ]);
    expect(dragProblems(WHERE, "name", { name: 220, age: 80 }, { name: 220, age: 300 })).toEqual([
      `${WHERE}: the drag of the edge of the column name left it 220.0 px wide, as before`,
    ]);
  });

  it("hold on a drag that changed the width of its column, and fail on one that left it as it was (F8)", () => {
    const before = { name: 220.04, age: 80 };

    expect(dragProblems(WHERE, "name", before, { name: 260.5, age: 70 })).toEqual([]);
    expect(dragProblems(WHERE, "name", before, { name: 220.1, age: 80 })).toEqual([
      `${WHERE}: the drag of the edge of the column name left it 220.1 px wide, as before`,
    ]);
    expect(dragProblems(WHERE, "version", before, { name: 260.5, age: 70 })).toEqual([
      `${WHERE}: the list has no column version to drag`,
    ]);
  });

  it("give every column that the storage holds for the table, each to be given back by its own reset, and none of another table (F8)", () => {
    expect(storedColumns({ "column-resizes": { [CLUSTERS_TABLE]: { name: 1.4, age: 0.6 }, other: { x: 1 } } })).toEqual(
      ["name", "age"],
    );
    expect(storedColumns({ "column-resizes": { [CLUSTERS_TABLE]: {} } })).toEqual([]);
    expect(storedColumns({ "column-resizes": { other: { x: 1 } } })).toEqual([]);
    expect(storedColumns(null)).toEqual([]);
  });

  it("read the storage of a frame in the folder of the user data that the application reports, by the id of the cluster (F8, F11)", () => {
    expect(storageFileOf("/profile/FreelensDev/", "abc123")).toBe(
      "/profile/FreelensDev/lens-local-storage/abc123.json",
    );
    expect(storageFileOf("/profile/FreelensDev", "abc123")).toBe("/profile/FreelensDev/lens-local-storage/abc123.json");
  });
});

describe("the size of a screenshot (P12; F3)", () => {
  // The signature of a PNG and its chunk IHDR, of 1920 by 1080, as a file begins.
  const header = (width: number, height: number) => {
    const bytes = new Uint8Array(24);
    const view = new DataView(bytes.buffer);

    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
    view.setUint32(16, width);
    view.setUint32(20, height);
    return bytes;
  };

  it("judge the height of the large size as its width, and read no size of a PNG whose first chunk is not IHDR", () => {
    expect(largeSizeProblems("clusters-every-state-1920.png", { width: 1920, height: 900 })).toEqual([
      "clusters-every-state-1920.png is 1920 by 900, not 1920 by 1080",
    ]);

    const other = header(1920, 1080);

    other.set([0x49, 0x44, 0x41, 0x54], 12);
    expect(pngSize(other)).toBeUndefined();
  });

  it("read the size of a PNG from its header, and none of a file that is no PNG", () => {
    expect(pngSize(header(1920, 1080))).toEqual({ width: 1920, height: 1080 });
    expect(pngSize(header(2560, 1800))).toEqual({ width: 2560, height: 1800 });
    expect(pngSize(new Uint8Array(24))).toBeUndefined();
    expect(pngSize(header(1920, 1080).slice(0, 20))).toBeUndefined();
  });

  it("hold on a screenshot of the large size of 1920 by 1080, and fail on another size or on no PNG", () => {
    expect(largeSizeProblems("clusters-every-state-1920.png", { width: 1920, height: 1080 })).toEqual([]);
    expect(largeSizeProblems("clusters-every-state-1920.png", { width: 1280, height: 900 })).toEqual([
      "clusters-every-state-1920.png is 1280 by 900, not 1920 by 1080",
    ]);
    expect(largeSizeProblems("clusters-every-state-1920.png", undefined)).toEqual([
      "clusters-every-state-1920.png is no PNG, not 1920 by 1080",
    ]);
  });
});

describe("what a reference opened (P10; F17)", () => {
  const opened: Opened = {
    page: "clusters",
    params: { details: "freelens-capi-healthy/freelens-capi-healthy", kubeDetails: "" },
    title: "Cluster: freelens-capi-healthy",
    states: [],
    notFound: 0,
  };

  it("hold on the Cluster that a button named, and fail on another, and on each state of an object that is not found", () => {
    const button = {
      tag: "button" as const,
      text: "freelens-capi-healthy",
      opens: "cluster:freelens-capi-healthy/freelens-capi-healthy",
    };

    expect(openedProblems(WHERE, button, opened)).toEqual([]);
    expect(openedProblems(WHERE, button, { ...opened, params: { details: "a/b" }, title: "Cluster: b" })).toEqual([
      `${WHERE}: the reference "freelens-capi-healthy" opened clusters "Cluster: b" at a/b, not the Cluster freelens-capi-healthy/freelens-capi-healthy`,
    ]);
    // A Cluster of the same name in another namespace: the title alone does not tell it.
    expect(
      openedProblems(WHERE, button, { ...opened, params: { details: "freelens-capi-paused/freelens-capi-healthy" } }),
    ).toEqual([
      `${WHERE}: the reference "freelens-capi-healthy" opened clusters "Cluster: freelens-capi-healthy" at freelens-capi-paused/freelens-capi-healthy, not the Cluster freelens-capi-healthy/freelens-capi-healthy`,
    ]);
    for (const state of NOT_FOUND_STATES) {
      expect(openedProblems(WHERE, button, { ...opened, states: [state] })).toEqual([
        `${WHERE}: the reference "freelens-capi-healthy" opened the state ${state}`,
      ]);
    }
  });

  it("hold on a link whose details of the host are titled with the kind and the name of the object that it names, whatever the words of the link, and fail on another object", () => {
    const kubeDetails =
      "/apis/infrastructure.cluster.x-k8s.io/v1beta2/namespaces/default/devclusters/freelens-capi-md-67gb8";
    const host: Opened = {
      ...opened,
      params: { ...opened.params, kubeDetails },
      hostTitle: "DevCluster: freelens-capi-md-67gb8",
    };
    const link = (text: string) => ({ tag: "a" as const, text, kubeDetails });

    expect(linkedName(kubeDetails)).toBe("freelens-capi-md-67gb8");
    // The link of the details of a node on the demo names the kind, that of the details of a Cluster the name alone.
    expect(openedProblems(WHERE, link("DevCluster freelens-capi-md-67gb8"), host)).toEqual([]);
    expect(openedProblems(WHERE, link("freelens-capi-md-67gb8"), host)).toEqual([]);
    expect(
      openedProblems(WHERE, link("freelens-capi-md-67gb8"), { ...host, hostTitle: "freelens-capi-md-67gb8" }),
    ).toEqual([]);
    expect(
      openedProblems(WHERE, link("DevCluster freelens-capi-md-67gb8"), {
        ...host,
        hostTitle: "DevCluster: another-67gb8",
      }),
    ).toEqual([
      `${WHERE}: the reference "DevCluster freelens-capi-md-67gb8" opened the details of the host of DevCluster: another-67gb8`,
    ]);
    expect(titleNames("DevCluster: x-freelens-capi-md-67gb8", "freelens-capi-md-67gb8")).toBe(false);
  });

  it("hold on the node, the tree and the page that a button named, and fail on another", () => {
    const node = "cluster.x-k8s.io/Machine/freelens-capi-healthy-x";
    const tree: Opened = {
      page: "cluster-tree",
      params: { cluster: "freelens-capi-healthy/freelens-capi-healthy", details: node },
      title: `Machine: freelens-capi-healthy/freelens-capi-healthy-x`,
      treeTitle: "Cluster Tree: freelens-capi-healthy, freelens-capi-healthy",
      states: [],
      activeRow: node,
      notFound: 0,
    };

    expect(opensOf(`node:${node}`)).toEqual({ what: "node", target: node });
    expect(openedProblems(WHERE, { tag: "button", text: "x", opens: `node:${node}` }, tree)).toEqual([]);
    expect(
      openedProblems(WHERE, { tag: "button", text: "x", opens: `node:${node}` }, { ...tree, activeRow: "another" }),
    ).toEqual([`${WHERE}: the reference "x" opened cluster-tree at the node ${node}, not ${node}`]);
    expect(
      openedProblems(
        WHERE,
        { tag: "button", text: "t", opens: "tree:freelens-capi-healthy/freelens-capi-healthy" },
        tree,
      ),
    ).toEqual([]);
    expect(openedProblems(WHERE, { tag: "button", text: "t", opens: "tree:a/b" }, tree)).toEqual([
      `${WHERE}: the reference "t" opened cluster-tree "Cluster Tree: freelens-capi-healthy, freelens-capi-healthy" of freelens-capi-healthy/freelens-capi-healthy, not the tree of a/b`,
    ]);
    // The tree is judged by its title too: the address of the Cluster, with the page of another Cluster.
    expect(
      openedProblems(
        WHERE,
        { tag: "button", text: "t", opens: "tree:freelens-capi-healthy/freelens-capi-healthy" },
        { ...tree, treeTitle: "Cluster Tree: freelens-capi-deleting, freelens-capi-deleting" },
      ),
    ).toEqual([
      `${WHERE}: the reference "t" opened cluster-tree "Cluster Tree: freelens-capi-deleting, freelens-capi-deleting" of freelens-capi-healthy/freelens-capi-healthy, not the tree of freelens-capi-healthy/freelens-capi-healthy`,
    ]);
    expect(openedProblems(WHERE, { tag: "button", text: "p", opens: "page" }, opened)).toEqual([]);
    expect(openedProblems(WHERE, { tag: "button", text: "p", opens: "page" }, tree)).toEqual([
      `${WHERE}: the reference "p" opened cluster-tree, not the page of the Clusters`,
    ]);
    expect(openedProblems(WHERE, { tag: "button", text: "q", opens: "" }, tree)).toEqual([
      `${WHERE}: the reference "q" says that it opens "", which is nothing that a button of the details opens`,
    ]);
  });

  it("hold on the Machine that a button named, at its details on the page of the Machines, and fail on another, on a Machine of that name in another namespace and on another page (SPEC-0008)", () => {
    const address = "freelens-capi-machine-pools/freelens-capi-machine-pools-worker";
    const button = { tag: "button" as const, text: "freelens-capi-machine-pools-worker", opens: `machine:${address}` };
    const machine: Opened = {
      page: "machines",
      params: { details: address, kubeDetails: "" },
      title: "Machine: freelens-capi-machine-pools-worker",
      states: [],
      notFound: 0,
    };

    expect(opensOf(button.opens)).toEqual({ what: "machine", target: address });
    expect(openedProblems(WHERE, button, machine)).toEqual([]);
    expect(openedProblems(WHERE, button, { ...machine, params: { details: "a/b" }, title: "Machine: b" })).toEqual([
      `${WHERE}: the reference "freelens-capi-machine-pools-worker" opened machines "Machine: b" at a/b, not the Machine ${address}`,
    ]);
    // A Machine of the same name in another namespace: the title alone does not tell it.
    expect(
      openedProblems(WHERE, button, {
        ...machine,
        params: { details: "freelens-capi-healthy/freelens-capi-machine-pools-worker" },
      }),
    ).toEqual([
      `${WHERE}: the reference "freelens-capi-machine-pools-worker" opened machines "Machine: freelens-capi-machine-pools-worker" at freelens-capi-healthy/freelens-capi-machine-pools-worker, not the Machine ${address}`,
    ]);
    // Its node in the tree, which the details of a Cluster opened before, is not its details on the page.
    expect(openedProblems(WHERE, button, { ...machine, page: "cluster-tree" })).toEqual([
      `${WHERE}: the reference "freelens-capi-machine-pools-worker" opened cluster-tree "Machine: freelens-capi-machine-pools-worker" at ${address}, not the Machine ${address}`,
    ]);
    // The details that are open, with no title of a Machine yet.
    expect(openedProblems(WHERE, button, { ...machine, title: "" })).toEqual([
      `${WHERE}: the reference "freelens-capi-machine-pools-worker" opened machines "" at ${address}, not the Machine ${address}`,
    ]);
    expect(openedProblems(WHERE, button, { ...machine, states: ["capi-details-not-found"] })).toEqual([
      `${WHERE}: the reference "freelens-capi-machine-pools-worker" opened the state capi-details-not-found`,
    ]);
  });

  it("hold on the page of the Machines with the filter by the Cluster that a button named, and fail on another Cluster, on no filter, on details over the list and on another page (SPEC-0008, P2)", () => {
    const cluster = "freelens-capi-healthy/freelens-capi-healthy";
    const button = { tag: "button" as const, text: "3 Machines", opens: `machines:${cluster}` };
    const page: Opened = { page: "machines", params: { cluster, kubeDetails: "" }, title: "", states: [], notFound: 0 };
    const problem = (opened: string, filter: string, details: string) =>
      `${WHERE}: the reference "3 Machines" opened ${opened} with the filter ${filter} and the details ${details}, not the Machines of the Cluster ${cluster}`;

    expect(opensOf(button.opens)).toEqual({ what: "machines", target: cluster });
    expect(openedProblems(WHERE, button, page)).toEqual([]);
    // A parameter with an empty value, which the host leaves in an address, is no details.
    expect(openedProblems(WHERE, button, { ...page, params: { cluster, details: "" } })).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster: "a/b" } })).toEqual([
      problem("machines", "a/b", "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: {} })).toEqual([problem("machines", "none", "none")]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster, details: "a/b" } })).toEqual([
      problem("machines", cluster, "a/b"),
    ]);
    // The page of the Clusters with the same parameter is not the list of the Machines.
    expect(openedProblems(WHERE, button, { ...page, page: "clusters" })).toEqual([
      problem("clusters", cluster, "none"),
    ]);
  });

  it("hold on the details of the provider that a button named, over the list of its page, titled with its label alone, and fail on another provider, on no details, on another title, on any other parameter and on another page (SPEC-0016, P14)", () => {
    const button = { tag: "button" as const, text: "Open the provider", opens: "provider:cluster-api" };
    const page: Opened = {
      page: "providers",
      params: { details: "cluster-api", kubeDetails: "" },
      title: "cluster-api",
      states: [],
      notFound: 0,
    };
    const problem = (opened: string, title: string, details: string, others = "no other parameter") =>
      `${WHERE}: the reference "Open the provider" opened ${opened} "${title}" at ${details} with ${others}, not the provider cluster-api`;

    expect(opensOf(button.opens)).toEqual({ what: "provider", target: "cluster-api" });
    expect(openedProblems(WHERE, button, page)).toEqual([]);
    // A parameter with an empty value, which the host leaves in an address, is not set.
    expect(openedProblems(WHERE, button, { ...page, params: { details: "cluster-api", cluster: "" } })).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { details: "bootstrap-kubeadm" } })).toEqual([
      problem("providers", "cluster-api", "bootstrap-kubeadm"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: {}, title: "" })).toEqual([
      problem("providers", "", "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, title: "Provider: cluster-api" })).toEqual([
      problem("providers", "Provider: cluster-api", "cluster-api"),
    ]);
    expect(
      openedProblems(WHERE, button, {
        ...page,
        params: { details: "cluster-api", owner: "a/b", cluster: "a/b", "kube-details": "/api", kubeDetails: "/api" },
      }),
    ).toEqual([problem("providers", "cluster-api", "cluster-api", "the parameter cluster, kubeDetails, owner")]);
    expect(openedProblems(WHERE, button, { ...page, page: "overview" })).toEqual([
      problem("overview", "cluster-api", "cluster-api"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, states: ["capi-details-not-found"] })).toEqual([
      `${WHERE}: the reference "Open the provider" opened the state capi-details-not-found`,
    ]);
  });

  it("hold on the page of a kind that a button named, with no parameter, and fail on another page and on any parameter left, while a button that names no page opens that of the Clusters (SPEC-0016, P14)", () => {
    const button = { tag: "button" as const, text: "MachineSet", opens: "page:machine-sets" };
    const page: Opened = { page: "machine-sets", params: { kubeDetails: "" }, title: "", states: [], notFound: 0 };
    const problem = (opened: string, parameters: string) =>
      `${WHERE}: the reference "MachineSet" opened ${opened} with ${parameters}, not the page machine-sets with none`;

    expect(opensOf(button.opens)).toEqual({ what: "page", target: "machine-sets" });
    expect(openedProblems(WHERE, button, page)).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { details: "", cluster: "" } })).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, page: "clusters" })).toEqual([problem("clusters", "no parameter")]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster: "a/b" } })).toEqual([
      problem("machine-sets", "the parameter cluster"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: { details: "a/b" } })).toEqual([
      problem("machine-sets", "the parameter details"),
    ]);

    const clusters = { ...button, text: "Every Cluster", opens: "page" };

    expect(openedProblems(WHERE, clusters, { ...page, page: "clusters" })).toEqual([]);
    expect(openedProblems(WHERE, clusters, page)).toEqual([
      `${WHERE}: the reference "Every Cluster" opened machine-sets, not the page of the Clusters`,
    ]);
  });

  it("hold on the details of the ClusterClass that a button named, over the list of its page, and fail on another class, on no details, on another title, on a parameter of another page and on another page (SPEC-0012, P9)", () => {
    const target = "freelens-capi-healthy/quick-start";
    const button = { tag: "button" as const, text: "quick-start", opens: `cluster-class:${target}` };
    const page: Opened = {
      page: "cluster-classes",
      params: { details: target, kubeDetails: "" },
      title: "ClusterClass: quick-start",
      states: [],
      notFound: 0,
    };
    const problem = (opened: string, title: string, details: string, others = "no other parameter") =>
      `${WHERE}: the reference "quick-start" opened ${opened} "${title}" at ${details} with ${others}, not the ClusterClass ${target}`;

    expect(opensOf(button.opens)).toEqual({ what: "cluster-class", target });
    expect(openedProblems(WHERE, button, page)).toEqual([]);
    // A parameter with an empty value, which the host leaves in an address, is not set.
    expect(openedProblems(WHERE, button, { ...page, params: { details: target, class: "", cluster: "" } })).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { details: "a/quick-start" } })).toEqual([
      problem("cluster-classes", page.title, "a/quick-start"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: {}, title: "" })).toEqual([
      problem("cluster-classes", "", "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, title: "Cluster: quick-start" })).toEqual([
      problem("cluster-classes", "Cluster: quick-start", target),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: { details: target, class: target } })).toEqual([
      problem("cluster-classes", page.title, target, "the parameter class"),
    ]);
    // The page of the Clusters, from which the button is followed, with the same value in its own parameter.
    expect(openedProblems(WHERE, button, { ...page, page: "clusters" })).toEqual([
      problem("clusters", page.title, target),
    ]);
    // The details that it opens hold references to objects that are not found, as any other.
    expect(openedProblems(WHERE, button, { ...page, notFound: 1 })).toEqual([
      `${WHERE}: the reference "quick-start" met 1 GET answered 404`,
    ]);
  });

  it("hold on the page of the Clusters with the filter by the ClusterClass that a button named, and fail on another class, on no filter, on details over the list and on another page (SPEC-0012, P4)", () => {
    const target = "freelens-capi-upgrading/quick-start";
    const button = { tag: "button" as const, text: "1", opens: `class:${target}` };
    const page: Opened = {
      page: "clusters",
      params: { class: target, kubeDetails: "" },
      title: "",
      states: [],
      notFound: 0,
    };
    const problem = (opened: string, filter: string, details: string) =>
      `${WHERE}: the reference "1" opened ${opened} with the class ${filter} and the details ${details}, not the Clusters of the ClusterClass ${target}`;

    expect(opensOf(button.opens)).toEqual({ what: "class", target });
    expect(openedProblems(WHERE, button, page)).toEqual([]);
    // A parameter with an empty value, which the host leaves in an address, is no details.
    expect(openedProblems(WHERE, button, { ...page, params: { class: target, details: "" } })).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { class: "a/b" } })).toEqual([
      problem("clusters", "a/b", "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: {} })).toEqual([problem("clusters", "none", "none")]);
    expect(openedProblems(WHERE, button, { ...page, params: { class: target, details: "a/b" } })).toEqual([
      problem("clusters", target, "a/b"),
    ]);
    // The page of the ClusterClasses, from which the button is followed, is not the list of the Clusters.
    expect(openedProblems(WHERE, button, { ...page, page: "cluster-classes" })).toEqual([
      problem("cluster-classes", target, "none"),
    ]);
  });

  it("hold on the page of the MachineDeployments with the filter by the Cluster that a door named, and fail on another Cluster, on no filter, on details over the list and on another page, the page of the Machines with that filter among them (SPEC-0009, P10)", () => {
    const cluster = "freelens-capi-healthy/freelens-capi-healthy";
    const button = { tag: "button" as const, text: "2 MachineDeployments", opens: `machine-deployments:${cluster}` };
    const page: Opened = {
      page: "machine-deployments",
      params: { cluster, kubeDetails: "" },
      title: "",
      states: [],
      notFound: 0,
    };
    const problem = (opened: string, filter: string, details: string) =>
      `${WHERE}: the reference "2 MachineDeployments" opened ${opened} with the filter ${filter} and the details ${details}, not the MachineDeployments of the Cluster ${cluster}`;

    expect(opensOf(button.opens)).toEqual({ what: "machine-deployments", target: cluster });
    expect(openedProblems(WHERE, button, page)).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster, details: "" } })).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster: "a/b" } })).toEqual([
      problem("machine-deployments", "a/b", "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: {} })).toEqual([
      problem("machine-deployments", "none", "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster, details: "a/b" } })).toEqual([
      problem("machine-deployments", cluster, "a/b"),
    ]);
    // Each of the two pages is judged by its own id: that of the Machines is not the list of the MachineDeployments,
    // nor the other way round.
    expect(openedProblems(WHERE, button, { ...page, page: "machines" })).toEqual([
      problem("machines", cluster, "none"),
    ]);
    expect(openedProblems(WHERE, { tag: "button", text: "3 Machines", opens: `machines:${cluster}` }, page)).toEqual([
      `${WHERE}: the reference "3 Machines" opened machine-deployments with the filter ${cluster} and the details none, not the Machines of the Cluster ${cluster}`,
    ]);
    expect(openedProblems(WHERE, button, { ...page, notFound: 1 })).toEqual([
      `${WHERE}: the reference "2 MachineDeployments" met 1 GET answered 404`,
    ]);
  });

  it("hold on the page of the MachineSets with the filter by the Cluster that a door named, and fail on another Cluster, on no filter, on details over the list and on the page of the MachineDeployments with that filter, and the other way round (SPEC-0009, P10)", () => {
    const cluster = "freelens-capi-healthy/freelens-capi-healthy";
    const button = { tag: "button" as const, text: "2 MachineSets", opens: `machine-sets:${cluster}` };
    const page: Opened = {
      page: "machine-sets",
      params: { cluster, kubeDetails: "" },
      title: "",
      states: [],
      notFound: 0,
    };
    const problem = (opened: string, filter: string, details: string) =>
      `${WHERE}: the reference "2 MachineSets" opened ${opened} with the filter ${filter} and the details ${details}, not the MachineSets of the Cluster ${cluster}`;

    expect(opensOf(button.opens)).toEqual({ what: "machine-sets", target: cluster });
    expect(openedProblems(WHERE, button, page)).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster, details: "" } })).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster: "a/b" } })).toEqual([
      problem("machine-sets", "a/b", "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: {} })).toEqual([problem("machine-sets", "none", "none")]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster, details: "a/b" } })).toEqual([
      problem("machine-sets", cluster, "a/b"),
    ]);
    // The two doors of one row List open two pages, each judged by its own id.
    expect(openedProblems(WHERE, button, { ...page, page: "machine-deployments" })).toEqual([
      problem("machine-deployments", cluster, "none"),
    ]);
    expect(
      openedProblems(
        WHERE,
        { tag: "button", text: "1 MachineDeployment", opens: `machine-deployments:${cluster}` },
        page,
      ),
    ).toEqual([
      `${WHERE}: the reference "1 MachineDeployment" opened machine-sets with the filter ${cluster} and the details none, not the MachineDeployments of the Cluster ${cluster}`,
    ]);
  });

  // The three words that SPEC-0010 brings to the grammar of SPEC-0009, P10: each a page, the parameter of the word at
  // its value, and no other parameter of that page.
  it("hold on the MachinePool that a button named, at its details on the page of the MachinePools, and fail on another, on another page, on another parameter and on a filter beside the details (SPEC-0010, P14)", () => {
    const address = "freelens-capi-machine-pools/freelens-capi-machine-pools-mp-0-th24z";
    const text = "freelens-capi-machine-pools-mp-0-th24z";
    const button = { tag: "button" as const, text, opens: `machine-pool:${address}` };
    const pool: Opened = {
      page: "machine-pools",
      params: { details: address, kubeDetails: "" },
      title: `MachinePool: ${text}`,
      states: [],
      notFound: 0,
    };
    const problem = (page: string, title: string, details: string, filter = "none") =>
      `${WHERE}: the reference "${text}" opened ${page} "${title}" at ${details} with the filter ${filter}, not the MachinePool ${address}`;

    expect(opensOf(button.opens)).toEqual({ what: "machine-pool", target: address });
    expect(openedProblems(WHERE, button, pool)).toEqual([]);
    // A parameter with an empty value, which the host leaves in an address, is no filter.
    expect(openedProblems(WHERE, button, { ...pool, params: { details: address, cluster: "" } })).toEqual([]);
    expect(openedProblems(WHERE, button, { ...pool, params: { details: "a/b" }, title: "MachinePool: b" })).toEqual([
      problem("machine-pools", "MachinePool: b", "a/b"),
    ]);
    // A pool of the same name in another namespace: the title alone does not tell it.
    expect(openedProblems(WHERE, button, { ...pool, params: { details: `a/${text}` } })).toEqual([
      problem("machine-pools", `MachinePool: ${text}`, `a/${text}`),
    ]);
    // Its node in the tree, which a reference to a pool opened before, and the page of another kind.
    expect(openedProblems(WHERE, button, { ...pool, page: "cluster-tree" })).toEqual([
      problem("cluster-tree", `MachinePool: ${text}`, address),
    ]);
    expect(openedProblems(WHERE, button, { ...pool, page: "machines" })).toEqual([
      problem("machines", `MachinePool: ${text}`, address),
    ]);
    // The value in another parameter, with no details open.
    expect(openedProblems(WHERE, button, { ...pool, params: { cluster: address }, title: "" })).toEqual([
      problem("machine-pools", "", "none", address),
    ]);
    expect(openedProblems(WHERE, button, { ...pool, params: { details: address, cluster: "a/b" } })).toEqual([
      problem("machine-pools", `MachinePool: ${text}`, address, "a/b"),
    ]);
    // The details that are open, with the title of another kind of that name.
    expect(openedProblems(WHERE, button, { ...pool, title: `Machine: ${text}` })).toEqual([
      problem("machine-pools", `Machine: ${text}`, address),
    ]);
    expect(openedProblems(WHERE, button, { ...pool, states: ["capi-details-not-found"] })).toEqual([
      `${WHERE}: the reference "${text}" opened the state capi-details-not-found`,
    ]);
  });

  // The word that the fourth pull request of SPEC-0009 brings (P10): a row of the MachineSets of the Rollout section, and
  // the name of a MachineSet in a message.
  it("hold on the MachineSet that a button named, at its details on the page of the MachineSets, and fail on another, on another page, on another parameter and on a filter beside the details (SPEC-0009, P9, P10, P11)", () => {
    const text = "freelens-capi-rolling-out-md-0-t96dp-4rl2f";
    const address = `freelens-capi-rolling-out/${text}`;
    const button = { tag: "button" as const, text, opens: `machine-set:${address}` };
    const set: Opened = {
      page: "machine-sets",
      params: { details: address, kubeDetails: "" },
      title: `MachineSet: ${text}`,
      states: [],
      notFound: 0,
    };
    const problem = (page: string, title: string, details: string, filter = "none") =>
      `${WHERE}: the reference "${text}" opened ${page} "${title}" at ${details} with the filter ${filter}, not the MachineSet ${address}`;

    expect(opensOf(button.opens)).toEqual({ what: "machine-set", target: address });
    expect(openedProblems(WHERE, button, set)).toEqual([]);
    // A parameter with an empty value, which the host leaves in an address, is no filter.
    expect(openedProblems(WHERE, button, { ...set, params: { details: address, cluster: "" } })).toEqual([]);
    // Another MachineSet, of another name or of the same name in another namespace, which the title does not tell.
    expect(openedProblems(WHERE, button, { ...set, params: { details: "a/b" }, title: "MachineSet: b" })).toEqual([
      problem("machine-sets", "MachineSet: b", "a/b"),
    ]);
    expect(openedProblems(WHERE, button, { ...set, params: { details: `a/${text}` } })).toEqual([
      problem("machine-sets", `MachineSet: ${text}`, `a/${text}`),
    ]);
    // Its node in the tree, which a reference from a view of one Cluster opens, and the page of its MachineDeployment.
    expect(openedProblems(WHERE, button, { ...set, page: "cluster-tree" })).toEqual([
      problem("cluster-tree", `MachineSet: ${text}`, address),
    ]);
    expect(openedProblems(WHERE, button, { ...set, page: "machine-deployments" })).toEqual([
      problem("machine-deployments", `MachineSet: ${text}`, address),
    ]);
    // The value in another parameter, with no details open, and a filter beside the details.
    expect(openedProblems(WHERE, button, { ...set, params: { cluster: address }, title: "" })).toEqual([
      problem("machine-sets", "", "none", address),
    ]);
    expect(openedProblems(WHERE, button, { ...set, params: { details: address, cluster: "a/b" } })).toEqual([
      problem("machine-sets", `MachineSet: ${text}`, address, "a/b"),
    ]);
    // The details that are open, with the title of another kind of that name.
    expect(openedProblems(WHERE, button, { ...set, title: `MachineDeployment: ${text}` })).toEqual([
      problem("machine-sets", `MachineDeployment: ${text}`, address),
    ]);
    expect(openedProblems(WHERE, button, { ...set, states: ["capi-details-not-found"] })).toEqual([
      `${WHERE}: the reference "${text}" opened the state capi-details-not-found`,
    ]);
  });

  it("hold on the page of the ClusterResourceSets with the filter by the Cluster that a door named, and fail on another page, on another Cluster, on no filter and on details over the list (SPEC-0014, P3)", () => {
    const cluster = "freelens-capi-healthy/freelens-capi-healthy";
    const button = { tag: "button" as const, text: "1 ClusterResourceSet", opens: `cluster-resource-sets:${cluster}` };
    const page: Opened = {
      page: "cluster-resource-sets",
      params: { cluster, kubeDetails: "" },
      title: "",
      states: [],
      notFound: 0,
    };
    const problem = (opened: string, filter: string, details: string) =>
      `${WHERE}: the reference "1 ClusterResourceSet" opened ${opened} with the filter ${filter} and the details ${details}, not the ClusterResourceSets of the Cluster ${cluster}`;

    expect(opensOf(button.opens)).toEqual({ what: "cluster-resource-sets", target: cluster });
    expect(openedProblems(WHERE, button, page)).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, page: "cluster-classes" })).toEqual([
      problem("cluster-classes", cluster, "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster: "a/b" } })).toEqual([
      problem("cluster-resource-sets", "a/b", "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: {} })).toEqual([
      problem("cluster-resource-sets", "none", "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster, details: "a/b" } })).toEqual([
      problem("cluster-resource-sets", cluster, "a/b"),
    ]);
  });

  // The two words that the third pull request of SPEC-0015 brings (P13): the list of the claims of a Cluster, and the
  // details of a claim and of an address, whose value tells the kind by its parts.
  it("hold on the page of the IP addresses with the filter by the Cluster that a door named, and fail on another page, on another Cluster, on no filter and on details over the list (SPEC-0015, P13)", () => {
    const cluster = "freelens-capi-ip-addresses/freelens-capi-ip-addresses";
    const button = { tag: "button" as const, text: "IPAddressClaims", opens: `ip-addresses:${cluster}` };
    const page: Opened = {
      page: "ip-addresses",
      params: { cluster, kubeDetails: "" },
      title: "",
      states: [],
      notFound: 0,
    };
    const problem = (opened: string, filter: string, details: string) =>
      `${WHERE}: the reference "IPAddressClaims" opened ${opened} with the filter ${filter} and the details ${details}, not the IPAddressClaims of the Cluster ${cluster}`;

    expect(opensOf(button.opens)).toEqual({ what: "ip-addresses", target: cluster });
    expect(openedProblems(WHERE, button, page)).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, page: "machines" })).toEqual([
      problem("machines", cluster, "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster: "a/b" } })).toEqual([
      problem("ip-addresses", "a/b", "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: {} })).toEqual([problem("ip-addresses", "none", "none")]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster, details: "a/b" } })).toEqual([
      problem("ip-addresses", cluster, "a/b"),
    ]);
  });

  it.each([
    [
      "IPAddressClaim",
      "freelens-capi-ip-addresses/fulfilled",
      "IPAddress",
      "address/freelens-capi-ip-addresses/fulfilled",
    ],
    [
      "IPAddress",
      "address/freelens-capi-ip-addresses/fulfilled",
      "IPAddressClaim",
      "freelens-capi-ip-addresses/fulfilled",
    ],
  ])(
    "hold on the %s that a button named, at its details on the page of the IP addresses, and fail on the object of the other kind of that name, on another, on another page and on a filter beside the details (SPEC-0015, P13)",
    (kind, address, otherKind, otherAddress) => {
      const text = "fulfilled";
      const button = { tag: "button" as const, text, opens: `ip-address:${address}` };
      const opened: Opened = {
        page: "ip-addresses",
        params: { details: address, kubeDetails: "" },
        title: `${kind}: ${text}`,
        states: [],
        notFound: 0,
      };
      const problem = (page: string, title: string, details: string, filter = "none") =>
        `${WHERE}: the reference "${text}" opened ${page} "${title}" at ${details} with the filter ${filter}, not the ${kind} ${address}`;

      expect(opensOf(button.opens)).toEqual({ what: "ip-address", target: address });
      expect(openedProblems(WHERE, button, opened)).toEqual([]);
      expect(openedProblems(WHERE, button, { ...opened, params: { details: address, cluster: "" } })).toEqual([]);
      expect(
        openedProblems(WHERE, button, {
          ...opened,
          params: { details: otherAddress },
          title: `${otherKind}: ${text}`,
        }),
      ).toEqual([problem("ip-addresses", `${otherKind}: ${text}`, otherAddress)]);
      // The title alone, and the address alone, of the other kind.
      expect(openedProblems(WHERE, button, { ...opened, title: `${otherKind}: ${text}` })).toEqual([
        problem("ip-addresses", `${otherKind}: ${text}`, address),
      ]);
      expect(openedProblems(WHERE, button, { ...opened, params: { details: otherAddress } })).toEqual([
        problem("ip-addresses", `${kind}: ${text}`, otherAddress),
      ]);
      expect(openedProblems(WHERE, button, { ...opened, page: "cluster-tree" })).toEqual([
        problem("cluster-tree", `${kind}: ${text}`, address),
      ]);
      expect(openedProblems(WHERE, button, { ...opened, params: { details: address, cluster: "a/b" } })).toEqual([
        problem("ip-addresses", `${kind}: ${text}`, address, "a/b"),
      ]);
      expect(openedProblems(WHERE, button, { ...opened, states: ["capi-details-not-found"] })).toEqual([
        `${WHERE}: the reference "${text}" opened the state capi-details-not-found`,
      ]);
    },
  );

  // The word that the fourth pull request of SPEC-0015 brings (P13): the ExtensionConfig of a handler, by its name alone.
  it("hold on the ExtensionConfig that a button named, at its details on the page of the runtime extensions, and fail on another, on another page and on any other parameter (SPEC-0015, P13)", () => {
    const button = { tag: "button" as const, text: "discovered", opens: "runtime-extension:discovered" };
    const opened: Opened = {
      page: "runtime-extensions",
      params: { details: "discovered", kubeDetails: "" },
      title: "ExtensionConfig: discovered",
      states: [],
      notFoundWords: [],
      notFound: 0,
    };
    const problem = (page: string, title: string, details: string, others = "no other parameter") =>
      `${WHERE}: the reference "discovered" opened ${page} "${title}" at ${details} with ${others}, not the ExtensionConfig discovered`;

    expect(opensOf(button.opens)).toEqual({ what: "runtime-extension", target: "discovered" });
    expect(openedProblems(WHERE, button, opened)).toEqual([]);
    expect(openedProblems(WHERE, button, { ...opened, params: { details: "discovered", cluster: "" } })).toEqual([]);
    // The title alone, the address alone and the page alone of another.
    expect(openedProblems(WHERE, button, { ...opened, title: "ExtensionConfig: paused" })).toEqual([
      problem("runtime-extensions", "ExtensionConfig: paused", "discovered"),
    ]);
    expect(openedProblems(WHERE, button, { ...opened, params: { details: "paused" } })).toEqual([
      problem("runtime-extensions", "ExtensionConfig: discovered", "paused"),
    ]);
    expect(openedProblems(WHERE, button, { ...opened, params: {} })).toEqual([
      problem("runtime-extensions", "ExtensionConfig: discovered", "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...opened, page: "providers" })).toEqual([
      problem("providers", "ExtensionConfig: discovered", "discovered"),
    ]);
    // The details of the host over them, and a filter.
    expect(
      openedProblems(WHERE, button, {
        ...opened,
        params: { details: "discovered", kubeDetails: "/apis/x", cluster: "a/b" },
      }),
    ).toEqual([
      problem("runtime-extensions", "ExtensionConfig: discovered", "discovered", "the parameter cluster, kubeDetails"),
    ]);
  });

  // The class `topology-full` names a handler of `test-environment`, which no fixture holds, and the door shows with no
  // read of the ExtensionConfigs: the words that say it are its answer, and nothing else is.
  it("hold on an ExtensionConfig that is not found when the details say it of that name, once and alone, for this word alone (SPEC-0015, P13)", () => {
    const button = { tag: "button" as const, text: "test-environment", opens: "runtime-extension:test-environment" };
    const missing = "capi-details-not-found";
    const words = "ExtensionConfig test-environment not found";
    const opened: Opened = {
      page: "runtime-extensions",
      params: { details: "test-environment", kubeDetails: "" },
      title: "ExtensionConfig: test-environment",
      states: [missing],
      notFoundWords: [words],
      notFound: 0,
    };
    const state = (id: string) => `${WHERE}: the reference "test-environment" opened the state ${id}`;

    expect(openedProblems(WHERE, button, opened)).toEqual([]);
    // Of another name, with other words, with none, and said in two places.
    for (const notFoundWords of [
      ["ExtensionConfig discovered not found"],
      ["Not found in the namespaces read"],
      [`${words} yet`],
      [],
      undefined,
      [words, words],
    ]) {
      expect(openedProblems(WHERE, button, { ...opened, notFoundWords }), String(notFoundWords)).toEqual([
        state(missing),
      ]);
    }
    // Another state, whatever the words, and a second one beside it.
    for (const other of NOT_FOUND_STATES.filter((id) => id !== missing)) {
      expect(openedProblems(WHERE, button, { ...opened, states: [other] })).toEqual([state(other)]);
      expect(openedProblems(WHERE, button, { ...opened, states: [missing, other] })).toEqual([
        state(missing),
        state(other),
      ]);
    }
    // The state is accepted, and what opened is judged as it is; so is a GET answered 404, which a list never gives.
    expect(openedProblems(WHERE, button, { ...opened, title: "ExtensionConfig: other" })).toEqual([
      `${WHERE}: the reference "test-environment" opened runtime-extensions "ExtensionConfig: other" at test-environment with no other parameter, not the ExtensionConfig test-environment`,
    ]);
    expect(openedProblems(WHERE, button, { ...opened, notFound: 1 })).toEqual([
      `${WHERE}: the reference "test-environment" met 1 GET answered 404`,
    ]);
    // The same words under another word, and under a link of the host.
    expect(
      openedProblems(
        WHERE,
        { ...button, opens: "provider:test-environment" },
        { ...opened, page: "providers", title: "test-environment" },
      ),
    ).toEqual([state(missing)]);
    expect(
      openedProblems(
        WHERE,
        { tag: "a", text: "test-environment", kubeDetails: "/apis/x/test-environment" },
        { ...opened, params: { kubeDetails: "/apis/x/test-environment" }, hostTitle: "Thing: test-environment" },
      ),
    ).toEqual([state(missing)]);
  });

  // The word that the fifth pull request of SPEC-0009 brings (P10): the MachineDeployment that the details of a MachineSet
  // name, in its Place, its metadata, its Template and its messages.
  it("hold on the MachineDeployment that a button named, at its details on the page of the MachineDeployments, and fail on another, on another page, on another parameter and on a filter beside the details (SPEC-0009, P10, P11)", () => {
    const text = "freelens-capi-rolling-out-md-0-t96dp";
    const address = `freelens-capi-rolling-out/${text}`;
    const button = { tag: "button" as const, text, opens: `machine-deployment:${address}` };
    const deployment: Opened = {
      page: "machine-deployments",
      params: { details: address, kubeDetails: "" },
      title: `MachineDeployment: ${text}`,
      states: [],
      notFound: 0,
    };
    const problem = (page: string, title: string, details: string, filter = "none") =>
      `${WHERE}: the reference "${text}" opened ${page} "${title}" at ${details} with the filter ${filter}, not the MachineDeployment ${address}`;

    expect(opensOf(button.opens)).toEqual({ what: "machine-deployment", target: address });
    expect(openedProblems(WHERE, button, deployment)).toEqual([]);
    // A parameter with an empty value, which the host leaves in an address, is no filter.
    expect(openedProblems(WHERE, button, { ...deployment, params: { details: address, cluster: "" } })).toEqual([]);
    // Another MachineDeployment, of another name or of the same name in another namespace, which the title does not tell.
    expect(
      openedProblems(WHERE, button, { ...deployment, params: { details: "a/b" }, title: "MachineDeployment: b" }),
    ).toEqual([problem("machine-deployments", "MachineDeployment: b", "a/b")]);
    expect(openedProblems(WHERE, button, { ...deployment, params: { details: `a/${text}` } })).toEqual([
      problem("machine-deployments", `MachineDeployment: ${text}`, `a/${text}`),
    ]);
    // Its node in the tree, which a reference from a view of one Cluster opens, and the page of the MachineSets.
    expect(openedProblems(WHERE, button, { ...deployment, page: "cluster-tree" })).toEqual([
      problem("cluster-tree", `MachineDeployment: ${text}`, address),
    ]);
    expect(openedProblems(WHERE, button, { ...deployment, page: "machine-sets" })).toEqual([
      problem("machine-sets", `MachineDeployment: ${text}`, address),
    ]);
    // The value in another parameter, with no details open, and a filter beside the details.
    expect(openedProblems(WHERE, button, { ...deployment, params: { cluster: address }, title: "" })).toEqual([
      problem("machine-deployments", "", "none", address),
    ]);
    expect(openedProblems(WHERE, button, { ...deployment, params: { details: address, cluster: "a/b" } })).toEqual([
      problem("machine-deployments", `MachineDeployment: ${text}`, address, "a/b"),
    ]);
    // The details that are open, with the title of another kind of that name.
    expect(openedProblems(WHERE, button, { ...deployment, title: `MachineSet: ${text}` })).toEqual([
      problem("machine-deployments", `MachineSet: ${text}`, address),
    ]);
    expect(openedProblems(WHERE, button, { ...deployment, states: ["capi-details-not-found"] })).toEqual([
      `${WHERE}: the reference "${text}" opened the state capi-details-not-found`,
    ]);
  });

  it("hold on the page of the MachinePools with the filter by the Cluster that a button named, and fail on another Cluster, on another page, on another parameter and on details over the list (SPEC-0010, The page and its sidebar entry)", () => {
    const cluster = "freelens-capi-machine-pools/freelens-capi-machine-pools";
    const button = { tag: "button" as const, text: "1 MachinePool", opens: `machine-pools:${cluster}` };
    const page: Opened = {
      page: "machine-pools",
      params: { cluster, kubeDetails: "" },
      title: "",
      states: [],
      notFound: 0,
    };
    const problem = (opened: string, filter: string, details: string) =>
      `${WHERE}: the reference "1 MachinePool" opened ${opened} with the filter ${filter} and the details ${details}, not the MachinePools of the Cluster ${cluster}`;

    expect(opensOf(button.opens)).toEqual({ what: "machine-pools", target: cluster });
    expect(openedProblems(WHERE, button, page)).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster, details: "" } })).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster: "a/b" } })).toEqual([
      problem("machine-pools", "a/b", "none"),
    ]);
    // The page of the Machines with the same parameter is not the list of the MachinePools.
    expect(openedProblems(WHERE, button, { ...page, page: "machines" })).toEqual([
      problem("machines", cluster, "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: {} })).toEqual([problem("machine-pools", "none", "none")]);
    expect(openedProblems(WHERE, button, { ...page, params: { details: cluster } })).toEqual([
      problem("machine-pools", "none", cluster),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster, details: "a/b" } })).toEqual([
      problem("machine-pools", cluster, "a/b"),
    ]);
  });

  it("hold on the page of the Machines with the filter by the owner that a button named, and fail on another owner, on another page, on another parameter, on the filter by a Cluster beside it and on details over the list (SPEC-0009, P10; SPEC-0010, P3, P9)", () => {
    const owner = "cluster.x-k8s.io/MachinePool/freelens-capi-machine-pools/freelens-capi-machine-pools-mp-0-th24z";
    const button = { tag: "button" as const, text: "1 Machine: 1 Unhealthy", opens: `owner:${owner}` };
    const page: Opened = { page: "machines", params: { owner, kubeDetails: "" }, title: "", states: [], notFound: 0 };
    const problem = (opened: string, of: string, filter = "none", details = "none") =>
      `${WHERE}: the reference "1 Machine: 1 Unhealthy" opened ${opened} with the owner ${of}, the filter ${filter} and the details ${details}, not the Machines of the owner ${owner}`;

    expect(opensOf(button.opens)).toEqual({ what: "owner", target: owner });
    expect(openedProblems(WHERE, button, page)).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { owner, cluster: "", details: "" } })).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { owner: "cluster.x-k8s.io/MachinePool/a/b" } })).toEqual([
      problem("machines", "cluster.x-k8s.io/MachinePool/a/b"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, page: "machine-pools" })).toEqual([
      problem("machine-pools", owner),
    ]);
    // The Machines of the Cluster of the owner are not those of the owner.
    expect(openedProblems(WHERE, button, { ...page, params: { cluster: "a/b" } })).toEqual([
      problem("machines", "none", "a/b"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: { owner, cluster: "a/b" } })).toEqual([
      problem("machines", owner, "a/b"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: { owner, details: "a/b" } })).toEqual([
      problem("machines", owner, "none", "a/b"),
    ]);
  });

  // The three words that SPEC-0013, P12 brings with the details of a health check.
  it("hold on the MachineHealthCheck that a button named, at its details on the page of the health checks, and fail on another, on another page, on another parameter, on a filter beside the details and on another title (SPEC-0013, P12)", () => {
    const address = "freelens-capi-healthy/freelens-capi-healthy-d2lgq";
    const text = "freelens-capi-healthy-d2lgq";
    const button = { tag: "button" as const, text, opens: `machine-health-check:${address}` };
    const check: Opened = {
      page: "machine-health-checks",
      params: { details: address, cluster: "", kubeDetails: "" },
      title: `MachineHealthCheck: ${text}`,
      states: [],
      notFound: 0,
    };
    const problem = (page: string, title: string, details: string, filter = "none") =>
      `${WHERE}: the reference "${text}" opened ${page} "${title}" at ${details} with the filter ${filter}, not the MachineHealthCheck ${address}`;

    expect(openedProblems(WHERE, button, check)).toEqual([]);
    expect(openedProblems(WHERE, button, { ...check, params: { details: address } })).toEqual([]);
    expect(openedProblems(WHERE, button, { ...check, page: "machines" })).toEqual([
      problem("machines", check.title, address),
    ]);
    // The check of that name in another namespace: the title alone does not tell it.
    expect(openedProblems(WHERE, button, { ...check, params: { details: `a/${text}` } })).toEqual([
      problem("machine-health-checks", check.title, `a/${text}`),
    ]);
    expect(openedProblems(WHERE, button, { ...check, params: { cluster: address }, title: "" })).toEqual([
      problem("machine-health-checks", "", "none", address),
    ]);
    expect(openedProblems(WHERE, button, { ...check, params: { details: address, cluster: "a/b" } })).toEqual([
      problem("machine-health-checks", check.title, address, "a/b"),
    ]);
    // The control plane of the Cluster has the name of its check.
    expect(openedProblems(WHERE, button, { ...check, title: `KubeadmControlPlane: ${text}` })).toEqual([
      problem("machine-health-checks", `KubeadmControlPlane: ${text}`, address),
    ]);
  });

  it("hold on the page of the health checks with the filter by the Cluster that a door named, and fail on another Cluster, on no filter, on another page and on details over the list (SPEC-0013, P12)", () => {
    const cluster = "freelens-capi-healthy/freelens-capi-healthy";
    const button = { tag: "button" as const, text: "2 MachineHealthChecks", opens: `machine-health-checks:${cluster}` };
    const page: Opened = { page: "machine-health-checks", params: { cluster }, title: "", states: [], notFound: 0 };
    const problem = (opened: string, filter: string, details: string) =>
      `${WHERE}: the reference "2 MachineHealthChecks" opened ${opened} with the filter ${filter} and the details ${details}, not the MachineHealthChecks of the Cluster ${cluster}`;

    expect(openedProblems(WHERE, button, page)).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster: "a/b" } })).toEqual([
      problem("machine-health-checks", "a/b", "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: {} })).toEqual([
      problem("machine-health-checks", "none", "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, page: "machines" })).toEqual([
      problem("machines", cluster, "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster, details: "a/b" } })).toEqual([
      problem("machine-health-checks", cluster, "a/b"),
    ]);
  });

  it("hold on the page of the Machines with the filter by the health check that a button named, alone, and fail on another check, on another page, on none and on any other parameter beside it (SPEC-0013, P8, P12)", () => {
    const check = "freelens-capi-health-check-states/at-the-bound";
    const button = { tag: "button" as const, text: "3 Machines", opens: `health-check:${check}` };
    const page: Opened = {
      page: "machines",
      params: { "health-check": check, owner: "", cluster: "", details: "", kubeDetails: "" },
      title: "",
      states: [],
      notFound: 0,
    };
    const problem = (opened: string, of: string, others = "no other parameter") =>
      `${WHERE}: the reference "3 Machines" opened ${opened} with the health check ${of} and ${others}, not the targets of the MachineHealthCheck ${check}`;

    expect(opensOf(button.opens)).toEqual({ what: "health-check", target: check });
    expect(openedProblems(WHERE, button, page)).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { "health-check": check } })).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { "health-check": "a/b" } })).toEqual([
      problem("machines", "a/b"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: {} })).toEqual([problem("machines", "none")]);
    expect(openedProblems(WHERE, button, { ...page, page: "machine-health-checks" })).toEqual([
      problem("machine-health-checks", check),
    ]);
    for (const param of ["owner", "cluster", "details"]) {
      expect(openedProblems(WHERE, button, { ...page, params: { "health-check": check, [param]: "a/b" } })).toEqual([
        problem("machines", check, `the parameter ${param}`),
      ]);
    }
  });

  // The three words of SPEC-0013, P12 for a drain rule, as those of a health check above.
  it("hold on the MachineDrainRule that a button named, at its details on the page of the drain rules, and fail on another, on another page, on no details, on a filter beside them and on another title (SPEC-0013, P12)", () => {
    const address = "freelens-capi-health-check-states/20-skip-monitoring";
    const text = "20-skip-monitoring";
    const button = { tag: "button" as const, text, opens: `machine-drain-rule:${address}` };
    const rule: Opened = {
      page: "machine-drain-rules",
      params: { details: address, cluster: "", kubeDetails: "" },
      title: `MachineDrainRule: ${text}`,
      states: [],
      notFound: 0,
    };
    const problem = (page: string, title: string, details: string, filter = "none") =>
      `${WHERE}: the reference "${text}" opened ${page} "${title}" at ${details} with the filter ${filter}, not the MachineDrainRule ${address}`;

    expect(opensOf(button.opens)).toEqual({ what: "machine-drain-rule", target: address });
    expect(openedProblems(WHERE, button, rule)).toEqual([]);
    expect(openedProblems(WHERE, button, { ...rule, page: "machine-health-checks" })).toEqual([
      problem("machine-health-checks", rule.title, address),
    ]);
    expect(openedProblems(WHERE, button, { ...rule, params: { details: `a/${text}` } })).toEqual([
      problem("machine-drain-rules", rule.title, `a/${text}`),
    ]);
    expect(openedProblems(WHERE, button, { ...rule, params: { cluster: address }, title: "" })).toEqual([
      problem("machine-drain-rules", "", "none", address),
    ]);
    expect(openedProblems(WHERE, button, { ...rule, params: { details: address, cluster: "a/b" } })).toEqual([
      problem("machine-drain-rules", rule.title, address, "a/b"),
    ]);
    expect(openedProblems(WHERE, button, { ...rule, title: `MachineHealthCheck: ${text}` })).toEqual([
      problem("machine-drain-rules", `MachineHealthCheck: ${text}`, address),
    ]);
  });

  it("hold on the page of the drain rules with the filter by the Cluster that a door named, and fail on another Cluster, on another page and on details over the list (SPEC-0013, P12)", () => {
    const cluster = "freelens-capi-healthy/freelens-capi-healthy";
    const button = { tag: "button" as const, text: "MachineDrainRules", opens: `machine-drain-rules:${cluster}` };
    const page: Opened = { page: "machine-drain-rules", params: { cluster }, title: "", states: [], notFound: 0 };
    const problem = (opened: string, filter: string, details: string) =>
      `${WHERE}: the reference "MachineDrainRules" opened ${opened} with the filter ${filter} and the details ${details}, not the MachineDrainRules of the Cluster ${cluster}`;

    expect(openedProblems(WHERE, button, page)).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster: "a/b" } })).toEqual([
      problem("machine-drain-rules", "a/b", "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, page: "machines" })).toEqual([
      problem("machines", cluster, "none"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: { cluster, details: "a/b" } })).toEqual([
      problem("machine-drain-rules", cluster, "a/b"),
    ]);
  });

  it("hold on the page of the Machines with the filter by the drain rule that a button named, alone, and fail on another rule, on another page, on none and on any other parameter beside it (SPEC-0013, P8, P12)", () => {
    const rule = "freelens-capi-health-check-states/20-skip-monitoring";
    const button = { tag: "button" as const, text: "4 Machines", opens: `drain-rule:${rule}` };
    const page: Opened = {
      page: "machines",
      params: { "drain-rule": rule, "health-check": "", owner: "", cluster: "", details: "", kubeDetails: "" },
      title: "",
      states: [],
      notFound: 0,
    };
    const problem = (opened: string, of: string, others = "no other parameter") =>
      `${WHERE}: the reference "4 Machines" opened ${opened} with the drain rule ${of} and ${others}, not the Machines of the MachineDrainRule ${rule}`;

    expect(opensOf(button.opens)).toEqual({ what: "drain-rule", target: rule });
    expect(openedProblems(WHERE, button, page)).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { "drain-rule": rule } })).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, params: { "drain-rule": "a/b" } })).toEqual([
      problem("machines", "a/b"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, params: { "health-check": rule } })).toEqual([
      problem("machines", "none", "the parameter health-check"),
    ]);
    expect(openedProblems(WHERE, button, { ...page, page: "machine-drain-rules" })).toEqual([
      problem("machine-drain-rules", rule),
    ]);
    for (const param of ["owner", "cluster", "health-check", "details"]) {
      expect(openedProblems(WHERE, button, { ...page, params: { "drain-rule": rule, [param]: "a/b" } })).toEqual([
        problem("machines", rule, `the parameter ${param}`),
      ]);
    }
  });

  it.each([
    ["machines:a/b", { cluster: "a/b" }, "machines", ""],
    ["owner:cluster.x-k8s.io/MachineSet/a/b", { owner: "cluster.x-k8s.io/MachineSet/a/b" }, "machines", ""],
    ["machine:a/b", { details: "a/b" }, "machines", "Machine: b"],
    ["health-check:a/b", { "health-check": "a/b" }, "machines", ""],
    ["cluster-class:a/b", { details: "a/b" }, "cluster-classes", "ClusterClass: b"],
  ])(
    "fail on the filter by a drain rule left by %s, which names none (SPEC-0013, P8)",
    (opens, params, page, title) => {
      const button = { tag: "button" as const, text: "a button", opens };
      const opened: Opened = {
        page,
        params: { ...params, "drain-rule": "" } as Record<string, string>,
        title,
        states: [],
        notFound: 0,
      };

      expect(openedProblems(WHERE, button, opened)).toEqual([]);

      const problems = openedProblems(WHERE, button, { ...opened, params: { ...opened.params, "drain-rule": "a/c" } });

      expect(problems).toHaveLength(1);
      expect(problems[0]).toMatch(
        / and the drain rule a\/c, not the | with the parameter drain-rule, not the | and the parameter drain-rule, not the /,
      );
    },
  );

  it.each([
    ["machines:a/b", { cluster: "a/b" }, ""],
    ["owner:cluster.x-k8s.io/MachineSet/a/b", { owner: "cluster.x-k8s.io/MachineSet/a/b" }, ""],
    ["machine:a/b", { details: "a/b" }, "Machine: b"],
  ])(
    "fail on the filter by a health check left on the page of the Machines by %s, which names none (SPEC-0013, P8)",
    (opens, params, title) => {
      const button = { tag: "button" as const, text: "a button", opens };
      const page: Opened = {
        page: "machines",
        params: { ...params, "health-check": "" } as Record<string, string>,
        title,
        states: [],
        notFound: 0,
      };

      expect(openedProblems(WHERE, button, page)).toEqual([]);

      const problems = openedProblems(WHERE, button, { ...page, params: { ...page.params, "health-check": "a/c" } });

      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(" and the health check a/c, not the ");
    },
  );

  it("hold on the page of the Machines with the filter by a control plane as by any owner (SPEC-0011, P11)", () => {
    const owner = "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-healthy/freelens-capi-healthy-d2lgq";
    const button = { tag: "button" as const, text: "1 Machine: 1 Healthy", opens: `owner:${owner}` };
    const page: Opened = { page: "machines", params: { owner }, title: "", states: [], notFound: 0 };

    expect(openedProblems(WHERE, button, page)).toEqual([]);
    expect(openedProblems(WHERE, button, { ...page, page: "control-planes" })).toHaveLength(1);
    expect(
      openedProblems(WHERE, button, { ...page, params: { owner: owner.replace("KubeadmControlPlane", "Another") } }),
    ).toHaveLength(1);
  });

  it.each([
    ["MachineDeployment", "MachineSet"],
    ["MachineSet", "MachineDeployment"],
  ])(
    "hold on the page of the Machines with the filter by a %s as by any owner, and fail on a %s of the same name (SPEC-0009, P10)",
    (kind, other) => {
      const ownerOf = (each: string) => `cluster.x-k8s.io/${each}/freelens-capi-healthy/freelens-capi-healthy-md-0`;
      const owner = ownerOf(kind);
      const button = { tag: "button" as const, text: "2 Machines: 2 Healthy", opens: `owner:${owner}` };
      const page: Opened = { page: "machines", params: { owner }, title: "", states: [], notFound: 0 };

      expect(openedProblems(WHERE, button, page)).toEqual([]);
      expect(openedProblems(WHERE, button, { ...page, params: { owner: ownerOf(other) } })).toEqual([
        `${WHERE}: the reference "2 Machines: 2 Healthy" opened machines with the owner ${ownerOf(other)}, the filter none and the details none, not the Machines of the owner ${owner}`,
      ]);
    },
  );

  // The word of SPEC-0011, P7, whose value names the kind and the group too.
  it("hold on the control plane that a button named, at its details on the page of the control planes, and fail on another kind, namespace or name, on another page, on another parameter, on a filter beside the details and on one that is not found (SPEC-0011, P7, P11)", () => {
    const [group, namespace, text] = ["controlplane.cluster.x-k8s.io", "freelens-capi-healthy", "a-control-plane"];
    const address = `${group}/KubeadmControlPlane/${namespace}/${text}`;
    const button = { tag: "button" as const, text, opens: `control-plane:${address}` };
    const title = `KubeadmControlPlane: ${text}`;
    const shown: Opened = {
      page: "control-planes",
      params: { details: address, kubeDetails: "" },
      title,
      states: [],
      notFound: 0,
    };
    const problem = (page: string, of: string, details: string, filter = "none") =>
      `${WHERE}: the reference "${text}" opened ${page} "${of}" at ${details} with the filter ${filter}, not the control plane ${address}`;

    expect(opensOf(button.opens)).toEqual({ what: "control-plane", target: address });
    expect(openedProblems(WHERE, button, shown)).toEqual([]);
    // A parameter with an empty value, which the host leaves in an address, is no filter.
    expect(openedProblems(WHERE, button, { ...shown, params: { details: address, cluster: "" } })).toEqual([]);
    // A control plane of the same title in another namespace, or of another group: the title alone does not tell it.
    for (const other of [
      `${group}/KubeadmControlPlane/another/${text}`,
      `another.example/KubeadmControlPlane/${namespace}/${text}`,
    ]) {
      expect(openedProblems(WHERE, button, { ...shown, params: { details: other } })).toEqual([
        problem("control-planes", title, other),
      ]);
    }
    // Its node in the tree, which a reference to it opened before, and the page of another kind.
    for (const page of ["cluster-tree", "machines"]) {
      expect(openedProblems(WHERE, button, { ...shown, page })).toEqual([problem(page, title, address)]);
    }
    // Another name and another kind in the title of the details that are open, and details that did not open.
    for (const other of ["KubeadmControlPlane: another", `Machine: ${text}`, ""]) {
      expect(openedProblems(WHERE, button, { ...shown, title: other })).toEqual([
        problem("control-planes", other, address),
      ]);
    }
    // The value in another parameter, with no details open, and a filter beside the details.
    expect(openedProblems(WHERE, button, { ...shown, params: { cluster: "a/b" }, title: "" })).toEqual([
      problem("control-planes", "", "none", "a/b"),
    ]);
    expect(openedProblems(WHERE, button, { ...shown, params: { details: address, cluster: "a/b" } })).toEqual([
      problem("control-planes", title, address, "a/b"),
    ]);
    expect(openedProblems(WHERE, button, { ...shown, states: ["capi-details-not-found"] })).toEqual([
      `${WHERE}: the reference "${text}" opened the state capi-details-not-found`,
    ]);
  });

  // The same word on the row Made from of a control plane and on the reference of a ClusterClass, whose button says the
  // kind and the name (SPEC-0011, P7, P13; SPEC-0012, P8).
  it("hold on the KubeadmControlPlaneTemplate that a button named, at its details on the page of the control planes, and fail on a control plane of its name, on other details, on another page and on details that did not read it (SPEC-0011, P7, P13, P15)", () => {
    const [group, kind] = ["controlplane.cluster.x-k8s.io", "KubeadmControlPlaneTemplate"];
    const [namespace, name] = ["freelens-capi-healthy", "a-template"];
    const address = `${group}/${kind}/${namespace}/${name}`;
    const text = `${kind} ${name}`;
    const button = { tag: "button" as const, text, opens: `control-plane:${address}` };
    const shown: Opened = {
      page: "control-planes",
      params: { details: address },
      title: `${kind}: ${name}`,
      templateShown: true,
      states: [],
      notFound: 0,
    };
    const problem = (page: string, title: string, details: string) =>
      `${WHERE}: the reference "${text}" opened ${page} "${title}" at ${details} with the filter none, not the control plane ${address}`;

    expect(opensOf(button.opens)).toEqual({ what: "control-plane", target: address });
    expect(openedProblems(WHERE, button, shown)).toEqual([]);

    // The title and the address of the template with nothing under them: its one `get`, which leaves as the details open,
    // had no answer when the wait ended. A refusal, a failure and a template that is gone say their own state, which the
    // walk reads among those of the list.
    expect(openedProblems(WHERE, button, { ...shown, templateShown: false })).toEqual([
      `${WHERE}: the reference "${text}" opened the details of ${address}, which never showed what they read`,
    ]);
    for (const state of ["capi-details-unread", "capi-details-not-found"]) {
      expect(NOT_FOUND_STATES).toContain(state);
      expect(openedProblems(WHERE, button, { ...shown, templateShown: false, states: [state] })).toEqual([
        `${WHERE}: the reference "${text}" opened the state ${state}`,
      ]);
    }

    // The details of a KubeadmControlPlane of the same name, by its title, and by its address too.
    const plane = `KubeadmControlPlane: ${name}`;
    const other = `${group}/KubeadmControlPlane/${namespace}/${name}`;

    expect(openedProblems(WHERE, button, { ...shown, title: plane })).toEqual([
      problem("control-planes", plane, address),
    ]);
    expect(openedProblems(WHERE, button, { ...shown, title: plane, params: { details: other } })).toEqual([
      problem("control-planes", plane, other),
    ]);
    // The template of the same name in the namespace of the Cluster, where the class is in another.
    const elsewhere = `${group}/${kind}/another/${name}`;

    expect(openedProblems(WHERE, button, { ...shown, params: { details: elsewhere } })).toEqual([
      problem("control-planes", shown.title, elsewhere),
    ]);
    // The page of the class that names it, still open.
    expect(openedProblems(WHERE, button, { ...shown, page: "cluster-classes" })).toEqual([
      problem("cluster-classes", shown.title, address),
    ]);
  });

  it("wait for what the details read as they open for a KubeadmControlPlaneTemplate alone, by the kind of the address (SPEC-0011, P15)", () => {
    const address = (kind: string, name = "a-name") =>
      `controlplane.cluster.x-k8s.io/${kind}/freelens-capi-healthy/${name}`;

    expect(readsAsItOpens(address("KubeadmControlPlaneTemplate"))).toBe(true);
    for (const kind of ["KubeadmControlPlane", "KamajiControlPlane"]) {
      expect(readsAsItOpens(address(kind))).toBe(false);
      // A control plane whose name is that of the kind is no template.
      expect(readsAsItOpens(address(kind, "KubeadmControlPlaneTemplate"))).toBe(false);
    }
  });

  it("hold on the node of a KubeadmConfig that a button of the details of a Machine named, in the tree of its Cluster, and fail on the details of the host, kept open or opened, and on another node (SPEC-0008, Notes and deviations)", () => {
    // The button that the section Bootstrap of the details of a Machine draws for its KubeadmConfig, from the page of the
    // Machines, from the panel in the details of the host and from the tree: what it opens is a node of the tree.
    const node = "bootstrap.cluster.x-k8s.io/KubeadmConfig/freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg";
    const button = {
      tag: "button" as const,
      text: "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
      opens: `node:${node}`,
    };
    const tree: Opened = {
      page: "cluster-tree",
      params: { cluster: "freelens-capi-healthy/freelens-capi-healthy", details: node },
      title: "KubeadmConfig: freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
      treeTitle: "Cluster Tree: freelens-capi-healthy, freelens-capi-healthy",
      states: [],
      activeRow: node,
      notFound: 0,
    };
    const problem = (page: string, at: string) =>
      `${WHERE}: the reference "${button.text}" opened ${page} at the node ${at}, not ${node}`;
    const left = (at: string) =>
      `${WHERE}: the reference "${button.text}" left the details of the host open at ${at} over the node ${node}`;

    expect(opensOf(button.opens)).toEqual({ what: "node", target: node });
    expect(openedProblems(WHERE, button, tree)).toEqual([]);
    // The details of the host over the page of the Machines, which the decision leaves to no view of a KubeadmConfig.
    expect(
      openedProblems(WHERE, button, {
        page: "machines",
        params: {
          details: "freelens-capi-healthy/freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
          kubeDetails: `/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-healthy/kubeadmconfigs/${button.text}`,
        },
        title: `Machine: ${button.text}`,
        hostTitle: `KubeadmConfig: ${button.text}`,
        states: [],
        notFound: 0,
      }),
    ).toEqual([
      problem("machines", "freelens-capi-healthy/freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg"),
      left(`/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-healthy/kubeadmconfigs/${button.text}`),
    ]);
    // The details of the host over the tree, which leave the node of the Machine selected.
    const machineNode = "cluster.x-k8s.io/Machine/freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg";

    expect(
      openedProblems(WHERE, button, {
        ...tree,
        params: { ...tree.params, details: machineNode, kubeDetails: "/apis/x" },
        activeRow: machineNode,
        hostTitle: `KubeadmConfig: ${button.text}`,
      }),
    ).toEqual([problem("cluster-tree", machineNode), left("/apis/x")]);
    // The right node, with the details of the host of the Machine kept open over it, as a button of the panel in those
    // details would leave them.
    const machineDetails = "/apis/cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-healthy/machines/" + button.text;

    expect(
      openedProblems(WHERE, button, {
        ...tree,
        params: { ...tree.params, kubeDetails: machineDetails },
        hostTitle: `Machine: ${button.text}`,
      }),
    ).toEqual([left(machineDetails)]);
    // A tree that holds no such node, as that of another Cluster: the drawer says so.
    expect(
      openedProblems(WHERE, button, { ...tree, activeRow: undefined, states: ["capi-tree-details-absent"] }),
    ).toEqual([
      problem("cluster-tree", node),
      `${WHERE}: the reference "${button.text}" opened the state capi-tree-details-absent`,
    ]);
  });

  it("hold on the details of the host of the object that a link named, and fail on those of an object that does not exist", () => {
    // The address of the details of the object in the host, which ends with its name.
    const address =
      "/apis/infrastructure.cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-healthy/devclusters/freelens-capi-healthy-dev";
    const link = { tag: "a" as const, text: "freelens-capi-healthy-dev", kubeDetails: address };
    const host = {
      ...opened,
      params: { ...opened.params, kubeDetails: address },
      hostTitle: "DevCluster: freelens-capi-healthy-dev",
      hostText: "Created 2 hours ago",
    };

    expect(openedProblems(WHERE, link, host)).toEqual([]);
    expect(
      openedProblems(WHERE, link, {
        ...host,
        hostTitle: "",
        hostText: 'Resource loading has failed: devclusters "freelens-capi-healthy-dev" not found',
        notFound: 1,
      }),
    ).toEqual([
      `${WHERE}: the reference "freelens-capi-healthy-dev" opened the details of the host with an empty title`,
      `${WHERE}: the reference "freelens-capi-healthy-dev" opened details of the host whose loading failed: not found`,
      `${WHERE}: the reference "freelens-capi-healthy-dev" met 1 GET answered 404`,
    ]);
    expect(openedProblems(WHERE, link, { ...host, params: { kubeDetails: "/apis/c/d" } })).toEqual([
      `${WHERE}: the reference "freelens-capi-healthy-dev" opened the details of the host at /apis/c/d, not ${address}`,
    ]);
    // Over the details of the extension that it was followed from, which stay open under them.
    expect(openedProblems(WHERE, { ...link, under: "Cluster: freelens-capi-healthy" }, host)).toEqual([]);
    expect(openedProblems(WHERE, { ...link, under: "Cluster: freelens-capi-healthy" }, { ...host, title: "" })).toEqual(
      [
        `${WHERE}: the reference "freelens-capi-healthy-dev" opened the details of the host, not over the details "Cluster: freelens-capi-healthy" of the extension, which show ""`,
      ],
    );
  });
});

describe("the references that the walk follows in details with events (P10; SPEC-0017, P4)", () => {
  const link = (text: string, ofEvents: boolean): ReadReference => ({
    tag: "a",
    text,
    href: `/?kube-details=${encodeURIComponent(`/api/v1/namespaces/a/events/${text}`)}`,
    ofEvents,
  });
  const button: ReadReference = { tag: "button", text: "freelens-capi-md", opens: "cluster:default/freelens-capi-md" };

  it("are every reference of the details in their order, and of the links of the section of the events the first alone, that of the newest", () => {
    const [infrastructure, newest] = [link("DevCluster b", false), link("ControlPlaneUnhealthy", true)];

    expect(
      followedReferences([
        button,
        infrastructure,
        newest,
        link("SuccessfulCreate", true),
        link("SuccessfulCreate", true),
      ]),
    ).toEqual([button, infrastructure, newest]);
  });

  it("are every reference of details with no event, two of the same text and address among them", () => {
    const twice = [link("DevCluster b", false), button, link("DevCluster b", false), button];

    expect(followedReferences(twice)).toEqual(twice);
    expect(followedReferences([])).toEqual([]);
  });
});

describe("the colors, in the forms of F5 (P10)", () => {
  const mark: MarkColors = {
    where: "the row freelens-capi-healthy",
    word: "Healthy",
    unknown: false,
    border: "rgb(76, 175, 80)",
    background: "color(srgb 0.298039 0.686275 0.313725 / 0.2)",
    color: "rgb(142, 146, 151)",
    token: "rgb(76, 175, 80)",
    holder: "rgb(142, 146, 151)",
  };

  it("read the forms that the frame gives", () => {
    expect(parseColor("rgb(76, 175, 80)")).toEqual({ r: 76, g: 175, b: 80, a: 1 });
    expect(parseColor("rgba(0, 0, 0, 0.5)")).toEqual({ r: 0, g: 0, b: 0, a: 0.5 });
    expect(parseColor("color(srgb 1 0 0.5 / 0.2)")).toEqual({ r: 255, g: 0, b: 127.5, a: 0.2 });
    expect(parseColor("#4caf50")).toBeUndefined();
  });

  it("hold on a mark that takes the token of its tone and the color of what holds it", () => {
    expect(colorProblems(WHERE, [mark])).toEqual([]);
    expect(colorProblems(WHERE, [{ ...mark, unknown: true, background: "rgb(76, 175, 80)" }])).toEqual([]);
  });

  it("measure the color that the word of the marks of an entry inherits, each color once (P14; F9)", () => {
    expect(
      inheritedColors(WHERE, [
        mark,
        { ...mark, word: "Idle" },
        { ...mark, color: "rgb(85, 85, 85)", holder: "rgb(85, 85, 85)" },
      ]),
    ).toEqual([
      `${WHERE}: the word of a mark inherits rgb(142, 146, 151)`,
      `${WHERE}: the word of a mark inherits rgb(85, 85, 85)`,
    ]);
    expect(inheritedColors(WHERE, [])).toEqual([]);
  });

  it("fail on a border, a background and a word of another color", () => {
    expect(colorProblems(WHERE, [{ ...mark, border: "rgb(255, 0, 0)" }])).toEqual([
      `${WHERE}: the mark Healthy of the row freelens-capi-healthy: the border rgb(255, 0, 0) is not the token of its tone, rgb(76, 175, 80)`,
    ]);
    expect(colorProblems(WHERE, [{ ...mark, background: "color(srgb 0.5 0.5 0.5 / 0.2)" }])).toEqual([
      `${WHERE}: the mark Healthy of the row freelens-capi-healthy: the background color(srgb 0.5 0.5 0.5 / 0.2) is not the token of its tone at 0.2, rgb(76, 175, 80)`,
    ]);
    expect(
      colorProblems(WHERE, [{ ...mark, background: "color(srgb 0.298039 0.686275 0.313725 / 0.5)" }]),
    ).toHaveLength(1);
    expect(colorProblems(WHERE, [{ ...mark, color: "rgb(142, 146, 151)", holder: "rgb(85, 85, 85)" }])).toEqual([
      `${WHERE}: the mark Healthy of the row freelens-capi-healthy: the word is rgb(142, 146, 151), not the color of what holds it, rgb(85, 85, 85)`,
    ]);
  });
});

describe("the color under a mark (P11)", () => {
  it("compose the backgrounds under a mark from the first that is opaque, over white when none is", () => {
    expect(underOf(["rgb(30, 30, 30)", "rgb(255, 255, 255)"])).toBe("rgb(30, 30, 30)");
    expect(underOf(["rgba(0, 0, 0, 0.5)", "rgb(255, 0, 0)"])).toBe("rgb(127.5, 0, 0)");
    expect(underOf(["rgba(0, 0, 0, 0.5)"])).toBe("rgb(127.5, 127.5, 127.5)");
    expect(underOf([])).toBe("rgb(255, 255, 255)");
    expect(underOf(["no color"])).toBe("no color");
  });
});

describe("the contrast (P11)", () => {
  const mixed: MarkContrast = {
    where: "the row freelens-capi-healthy",
    word: "Healthy",
    unknown: false,
    color: "rgb(255, 255, 255)",
    background: "color(srgb 1 1 1 / 0.2)",
    under: "rgb(0, 0, 0)",
  };

  it("give black on white 21 to 1, and a word on the token at 20 percent over the color under it", () => {
    expect(contrastRatio({ r: 0, g: 0, b: 0, a: 1 }, { r: 255, g: 255, b: 255, a: 1 })).toBeCloseTo(21, 5);
    // Each channel weighs as WCAG weighs it: red on black, 0.2126 of the light of white.
    expect(contrastRatio({ r: 255, g: 0, b: 0, a: 1 }, { r: 0, g: 0, b: 0, a: 1 })).toBeCloseTo(5.25, 2);
    expect(composed({ r: 255, g: 255, b: 255, a: 0.2 }, { r: 0, g: 0, b: 0, a: 1 })).toEqual({
      r: 51,
      g: 51,
      b: 51,
      a: 1,
    });
    // White on #333333, the white token at 20 percent over black.
    expect(contrastOf(mixed)).toBeCloseTo(12.63, 2);
  });

  it("fail in high-contrast on a mark of a mixed tone under 7 to 1, not on one at 7 to 1, and measure one of the tone of Unknown under it with no failure", () => {
    // A word of #959595 on black gives 7.0 to 1.
    const atSeven = { ...mixed, color: "rgb(149, 149, 149)", background: "rgb(0, 0, 0)" };
    const under = { ...mixed, color: "rgb(90, 90, 90)", background: "rgb(0, 0, 0)" };
    const unknown = { ...under, word: "Unknown", unknown: true };

    expect(contrastOf(atSeven)).toBeGreaterThanOrEqual(7);
    expect(contrastProblems(WHERE, "high-contrast", [atSeven]).problems).toEqual([]);
    expect(contrastProblems(WHERE, "high-contrast", [under]).problems).toEqual([
      `${WHERE}: the mark Healthy of the row freelens-capi-healthy is at ${contrastOf(under)?.toFixed(2)} to 1, under 7 to 1`,
    ]);
    expect(contrastProblems(WHERE, "freelens", [under]).problems).toEqual([]);

    const measured = contrastProblems(WHERE, "high-contrast", [atSeven, unknown]);

    expect(measured.problems).toEqual([]);
    expect(measured.measured).toEqual([
      `${WHERE}: the lowest contrast of a mark of a mixed tone, ${contrastOf(atSeven)?.toFixed(2)} to 1, Healthy of the row freelens-capi-healthy`,
      `${WHERE}: the lowest contrast of a mark of the tone of Unknown, of the theme, ${contrastOf(unknown)?.toFixed(2)} to 1, Unknown of the row freelens-capi-healthy`,
    ]);
  });
});

describe("the keyboard (P11)", () => {
  const token = "rgb(59, 130, 246)";
  const name: FocusControl = {
    name: "the name freelens-capi-healthy",
    ofExtension: true,
    disabled: false,
    reached: true,
    outline: { style: "solid", width: 2, color: token },
    token,
  };

  it("hold on a control of the extension that Tab reached with its outline in the token, and on the tree with its outline on the row of its active node", () => {
    const tree = { ...name, name: "the tree, on the row of its active node" };

    expect(keyboardProblems(WHERE, [name, tree])).toEqual({ problems: [], measured: [] });
  });

  it("fail on a control of the extension that Tab did not reach, and on one with no outline", () => {
    expect(keyboardProblems(WHERE, [{ ...name, reached: false }]).problems).toEqual([
      `${WHERE}: Tab does not reach the name freelens-capi-healthy`,
    ]);
    expect(keyboardProblems(WHERE, [{ ...name, outline: { style: "none", width: 0, color: token } }]).problems).toEqual(
      [
        `${WHERE}: the name freelens-capi-healthy shows no outline in the token of the focus, ${token}, with the focus (none 0px ${token})`,
      ],
    );
    expect(
      keyboardProblems(WHERE, [{ ...name, outline: { style: "solid", width: 2, color: "rgb(255, 0, 0)" } }]).problems,
    ).toEqual([
      `${WHERE}: the name freelens-capi-healthy shows no outline in the token of the focus, ${token}, with the focus (solid 2px rgb(255, 0, 0))`,
    ]);
    expect(keyboardProblems(WHERE, [{ ...name, disabled: true, reached: false }]).problems).toEqual([]);
  });

  it("measure a control of the host with neither, with no failure", () => {
    const search = {
      ...name,
      name: "the search",
      ofExtension: false,
      reached: true,
      outline: undefined,
      host: "a line of 2 px under it",
    };

    expect(keyboardProblems(WHERE, [search])).toEqual({
      problems: [],
      measured: [`${WHERE}: the control of the host the search: Tab stops on it, its focus a line of 2 px under it`],
    });
  });

  it("hold on Enter that opened the details and Escape that closed them with the focus back on the name, and on the tree that has the focus back", () => {
    const name = "the name freelens-capi-md";

    expect(
      focusBackProblems(WHERE, { control: name, opened: true, closed: true, focused: name, expected: name }),
    ).toEqual([]);
    expect(
      focusBackProblems(WHERE, {
        control: "the node Machine",
        closed: true,
        focused: "the tree",
        expected: "the tree",
      }),
    ).toEqual([]);
  });

  it("fail on Enter that opened nothing, on Escape that closed nothing, and on a focus that is not back where it should be", () => {
    const name = "the name freelens-capi-md";

    expect(
      focusBackProblems(WHERE, { control: name, opened: false, closed: false, focused: "", expected: name }),
    ).toEqual([`${WHERE}: Enter on ${name} does not open its details`]);
    expect(
      focusBackProblems(WHERE, { control: name, opened: true, closed: false, focused: name, expected: name }),
    ).toEqual([`${WHERE}: Escape does not close the details opened from ${name}`]);
    expect(
      focusBackProblems(WHERE, { control: name, opened: true, closed: true, focused: "", expected: name }),
    ).toEqual([`${WHERE}: after Escape the focus is on nothing, not on ${name}`]);
    expect(
      focusBackProblems(WHERE, {
        control: "the node Machine",
        closed: true,
        focused: "the body",
        expected: "the tree",
      }),
    ).toEqual([`${WHERE}: after Escape the focus is on the body, not on the tree`]);
  });
});

describe("the controls that the keyboard path judges in a place (P11)", () => {
  const controlsOf = (place: Place) =>
    keyboardControlsOf(CATALOG.find((entry) => entry.place === place) as Entry)
      .split(", ")
      .sort();
  const EVENTS = ['[data-testid="capi-events-more"]', '[data-testid="capi-events-newest-warning"]'];
  const RESTART = '[data-testid="capi-restart-rollout"]';
  const SCALE = '[data-testid="capi-scale"]';
  const DELETE = '[data-testid="capi-delete-cluster"]';
  const MACHINE_DELETE = '[data-testid="capi-machine-delete"]';
  // The button of the menu of the marks, beside that icon wherever it is (SPEC-0021, P1).
  const MACHINE_MARKS = '[data-testid="capi-machine-marks"]';
  const PAUSE = '[data-testid="capi-pause"]';
  const RESUME = '[data-testid="capi-resume"]';
  // The button of the row Rollouts of a MachineDeployment, one of the two at a time (SPEC-0019, P7).
  const PAUSE_ROLLOUTS = '[data-testid="capi-pause-rollouts"]';
  const RESUME_ROLLOUTS = '[data-testid="capi-resume-rollouts"]';
  const ACCESS = '[data-testid="capi-details-section-access"] button';
  // The button with the name of a Node, a stop of Tab wherever a Machine or a MachinePool can be drawn (SPEC-0023, P1).
  const NODE = '[data-testid="capi-node-door"]';
  const UPGRADE = '[data-testid="capi-upgrade"]';

  it("hold the two buttons of the events in the details of every object, beside the buttons that say what they open, which those two do not (SPEC-0017, P4)", () => {
    // With the boxes of the tables of the details of a Cluster, stops of Tab too, on its page, in the panel of the host
    // and at the root of its tree (SPEC-0004, "Notes and deviations").
    // The panel and a node of the tree can be of a kind with the button Scale, and all three of a Cluster, which has one
    // for each part of its topology, stops of Tab on or off (SPEC-0018, P2, P4).
    // The bin is in the toolbar of a Cluster, on its page and at the root of its tree: the panel of the host has none
    // (SPEC-0026, P1, P2).
    // All three can be of a Cluster, whose button Upgrade is one too (SPEC-0025, P2).
    for (const place of ["cluster-details", "host-details", "node-details"] as const) {
      expect(controlsOf(place), place).toEqual([
        ...(place === "host-details" ? [] : [DELETE]),
        '[data-testid="capi-details-control-plane-machines"]',
        // The button at the line of the pause, which is there while the Cluster is paused (SPEC-0019, P2).
        '[data-testid="capi-details-resume"]',
        // The buttons of the section Access of a Cluster, in the three places (SPEC-0022, P1).
        ACCESS,
        '[data-testid="capi-details-topology-parts"]',
        '[data-testid="capi-details-workers"]',
        ...EVENTS,
        // The icon Delete of a Machine, in the title of the drawer of its node; the panel has none (SPEC-0021, P1).
        ...(place === "node-details" ? [MACHINE_DELETE, MACHINE_MARKS] : []),
        ...(place === "cluster-details" ? [] : [NODE]),
        // The icons Pause and Resume, after the bin in the toolbar of a Cluster (SPEC-0019, P2). The panel and a node of the
        // tree can be of a kind with Restart rollout and Scale, stops of Tab on or off (SPEC-0018, SPEC-0020, P4), and with
        // Pause rollouts or Resume rollouts (SPEC-0019, P7).
        ...(place === "host-details" ? [] : [PAUSE]),
        ...(place === "cluster-details" ? [] : [PAUSE_ROLLOUTS, RESTART]),
        ...(place === "host-details" ? [] : [RESUME]),
        ...(place === "cluster-details" ? [] : [RESUME_ROLLOUTS]),
        SCALE,
        UPGRADE,
        "button[data-capi-opens]",
      ]);
    }
    expect(controlsOf("machine-details")).toEqual([
      ...EVENTS,
      '[data-testid="capi-machine-copy-provider-id"]',
      MACHINE_DELETE,
      MACHINE_MARKS,
      '[data-testid="capi-machine-more"]',
      NODE,
      "button[data-capi-opens]",
    ]);
    expect(controlsOf("machine-pool-details")).toEqual([
      ...EVENTS,
      '[data-testid="capi-machine-pool-node-names-copy"]',
      '[data-testid="capi-machine-pool-node-names-more"]',
      '[data-testid="capi-machine-pool-show-provider-ids"]',
      NODE,
      SCALE,
      "button[data-capi-opens]",
    ]);
    // The box of the table of the MachineSets of a MachineDeployment is a stop of Tab too, and a MachineSet has no
    // table (SPEC-0009, P9).
    expect(controlsOf("machine-deployment-details")).toEqual([
      ...EVENTS,
      '[data-testid="capi-machine-deployment-table-box"]',
      PAUSE_ROLLOUTS,
      RESTART,
      RESUME_ROLLOUTS,
      SCALE,
      "button[data-capi-opens]",
    ]);
    expect(controlsOf("machine-set-details")).toEqual([...EVENTS, SCALE, "button[data-capi-opens]"]);
    // The box of the Members of a control plane is a stop of Tab only while it scrolls (SPEC-0011, P10).
    expect(controlsOf("control-plane-details")).toEqual([
      '[data-testid="capi-control-plane-members-box"][tabindex="0"]',
      ...EVENTS,
      RESTART,
      SCALE,
      "button[data-capi-opens]",
    ]);
    // The boxes of the tables of the details of a ClusterClass are stops of Tab too (SPEC-0012, P16), and so is the
    // button that creates a Cluster from it, on or off (SPEC-0024, P1).
    expect(controlsOf("cluster-class-details")).toEqual([
      '[data-testid="capi-class-details-table-box"]',
      '[data-testid="capi-create-cluster"]',
      ...EVENTS,
      "button[data-capi-opens]",
    ]);
    // And those of the details of a claim or of an address, and of an ExtensionConfig (SPEC-0015).
    expect(controlsOf("ip-address-details")).toEqual([
      ...EVENTS,
      '[data-testid="capi-ip-address-address-copy"]',
      '[data-testid="capi-ip-address-claim-address-copy"]',
      "button[data-capi-opens]",
    ]);
    expect(controlsOf("extension-config-details")).toEqual([
      ...EVENTS,
      '[data-testid="capi-extension-config-handler-copy"]',
      '[data-testid="capi-extension-config-table-box"]',
      "button[data-capi-opens]",
    ]);
  });

  it("hold no button of the events on the pages of the lists and of the tree", () => {
    for (const place of [
      "clusters",
      "cluster-tree",
      "machines",
      "machine-deployments",
      "machine-sets",
      "machine-pools",
      "control-planes",
      "cluster-classes",
      "machine-health-checks",
      "machine-drain-rules",
      "cluster-resource-sets",
      "ip-addresses",
      "runtime-extensions",
    ] as const) {
      expect(
        controlsOf(place).filter((control) => EVENTS.includes(control)),
        place,
      ).toEqual([]);
    }
  });
});

describe("the focus into the details before Escape (P11)", () => {
  const name = "the name freelens-capi-md";

  it("name details that hold no control, and a first control that takes no focus, since Escape pressed with the focus still on the name passes for a focus that came back to it (NO_FOCUS_BACK)", () => {
    const back = { control: name, opened: true, closed: true, focused: name, expected: name };

    expect(focusBackProblems(WHERE, { ...back, entered: { controls: 2, inside: true } })).toEqual([]);
    expect(focusBackProblems(WHERE, { ...back, entered: { controls: 0, inside: false } })).toEqual([
      `${WHERE}: the details hold no control to take the focus, so that Escape is not pressed from inside them`,
    ]);
    expect(focusBackProblems(WHERE, { ...back, entered: { controls: 2, inside: false } })).toEqual([
      `${WHERE}: the focus is not inside the details after their first control took it, so that Escape is not pressed from inside them`,
    ]);
    // With the others that the path judges, and where Escape closed nothing.
    expect(focusBackProblems(WHERE, { ...back, entered: { controls: 2, inside: false }, closed: false })).toHaveLength(
      2,
    );
    expect(focusBackProblems(WHERE, { ...back, entered: { controls: 2, inside: false }, focused: "the body" })).toEqual(
      [
        `${WHERE}: the focus is not inside the details after their first control took it, so that Escape is not pressed from inside them`,
        `${WHERE}: after Escape the focus is on the body, not on ${name}`,
      ],
    );
    // Details that did not open judge nothing of their focus.
    expect(
      focusBackProblems(WHERE, {
        ...back,
        opened: false,
        closed: false,
        entered: { controls: 0, inside: false },
      }),
    ).toEqual([`${WHERE}: Enter on ${name} does not open its details`]);
  });

  // Details as the page gives them to the path: `held` controls, the first of which takes the focus or does not.
  function detailsOf(held: number, takesFocus: boolean) {
    const calls: { call: string; options: unknown }[] = [];
    let focused = false;
    const details = {
      locator: () => ({
        count: async () => held,
        first: () => ({
          focus: async (options?: unknown) => {
            calls.push({ call: "focus", options });
            focused = takesFocus;
          },
        }),
      }),
      evaluate: async (_read: unknown, _arg: unknown, options?: unknown) => {
        calls.push({ call: "evaluate", options });

        return focused;
      },
    } as unknown as Locator;

    return { details, calls };
  }

  it("read how many controls the details hold and whether the focus is inside them once the first took it, with waits of its own that are short, and focus nothing in details that hold none", async () => {
    const taking = detailsOf(2, true);

    expect(await enterDetails(taking.details, 50)).toEqual({ controls: 2, inside: true });
    expect(taking.calls).toEqual([
      { call: "focus", options: { timeout: 50 } },
      { call: "evaluate", options: { timeout: 50 } },
    ]);
    expect(await enterDetails(detailsOf(2, false).details, 50)).toEqual({ controls: 2, inside: false });

    const none = detailsOf(0, false);

    expect(await enterDetails(none.details, 50)).toEqual({ controls: 0, inside: false });
    expect(none.calls).toEqual([]);
  });
});

describe("an entry of a list that is still loading (P10)", () => {
  // The page of the Clusters as the host draws it while it loads: the head of the list from the first look, and the
  // empty state, or the rows, only from the look `drawnAt`, or never. No tree is in the frame, so no cell of one shows
  // the spinner of its events. A row holds the spinner of a cell that waits for what the page joins until the look
  // `joinedAt` at it, or for ever.
  const pageOf = (drawnAt: number, late: ".NoItems" | ".ItemListLayout .TableRow" = ".NoItems", joinedAt = 1) => {
    let looks = 0;
    let spins = 0;
    const locator = (inRow: string) => ({
      count: async () => (inRow === ".Spinner" && ++spins >= joinedAt ? 0 : 1),
    });
    const root = {
      waitFor: async () => undefined,
      getByTestId: () => ({ count: async () => 0 }),
      locator: (selector: string) => {
        if (selector === late) return { count: async () => (++looks >= drawnAt ? 1 : 0), locator };
        if (selector.endsWith(".TableHead .TableCell")) return { evaluateAll: async () => [...CLUSTERS_COLUMNS] };
        return { count: async () => 1, locator };
      },
    };
    const frame = {
      getByTestId: (testId: string) => (testId === "capi-tree-events-loading" ? { count: async () => 0 } : root),
      locator: () => ({ evaluateAll: async () => [] }),
      evaluate: async () => true,
    };

    return {
      frame: frame as unknown as Frame,
      root: root as unknown as Locator,
      looks: () => looks,
      spins: () => spins,
    };
  };
  const entryOf = (state: string) => {
    const entry = CATALOG.find((each) => each.place === "clusters" && each.state === state);

    if (entry === undefined) throw new Error(`no entry of the Clusters in the state ${state}`);
    return entry;
  };

  it("is drawn once the host shows the empty state, which comes after the head of the list", async () => {
    for (const state of ["empty", "no-match"]) {
      const page = pageOf(3);

      expect(await entryDrawn(page.frame, entryOf(state), 5000)).toBe(page.root);
      expect(page.looks()).toBe(3);
    }
  });

  it("fails and names the empty state when the host never shows it", async () => {
    await expect(entryDrawn(pageOf(Number.POSITIVE_INFINITY).frame, entryOf("empty"), 150)).rejects.toThrow(
      /the parts of clusters empty, missing the empty state of the list$/,
    );
  });

  it("is drawn once the list shows a row, where a rule reads its cells, and fails and names it when it never does", async () => {
    const page = pageOf(3, ".ItemListLayout .TableRow");

    expect(await entryDrawn(page.frame, entryOf("every-state"), 5000)).toBe(page.root);
    expect(page.looks()).toBe(3);
    await expect(
      entryDrawn(pageOf(Number.POSITIVE_INFINITY, ".ItemListLayout .TableRow").frame, entryOf("every-state"), 150),
    ).rejects.toThrow(/the parts of clusters every-state, missing a row of the list$/);
  });

  it("is drawn once no cell of a row holds the spinner of what the page joins, where a rule reads the cells, and fails and says so when one always does", async () => {
    const page = pageOf(1, ".NoItems", 3);

    expect(await entryDrawn(page.frame, entryOf("every-state"), 5000)).toBe(page.root);
    expect(page.spins()).toBe(3);
    await expect(
      entryDrawn(pageOf(1, ".NoItems", Number.POSITIVE_INFINITY).frame, entryOf("every-state"), 150),
    ).rejects.toThrow(/the cells of the rows of clusters every-state to be read$/);

    // An entry whose list has no row to read has no cell to wait for.
    const empty = pageOf(1, ".NoItems", Number.POSITIVE_INFINITY);

    expect(await entryDrawn(empty.frame, entryOf("empty"), 150)).toBe(empty.root);
    expect(empty.spins()).toBe(0);
  });

  it("does not wait for the empty state where the list has rows", async () => {
    const page = pageOf(Number.POSITIVE_INFINITY);

    expect(await entryDrawn(page.frame, entryOf("every-state"), 150)).toBe(page.root);
    expect(page.looks()).toBe(0);
  });
});

describe("an entry over a tree that still reads its events (SPEC-0017, P12)", () => {
  // The page of a tree, or the details of a node over it, with every part of the entry from the first look, and in the
  // frame, whatever subtree the entry reads, the spinner of the column Events of the tree until the look `readAt`, or
  // for ever.
  const treeOf = (readAt: number) => {
    let looks = 0;
    const root = {
      waitFor: async () => undefined,
      getByTestId: (testId: string) => ({ count: async () => (testId === "capi-events-loading" ? 0 : 1) }),
      locator: (selector: string) => ({
        count: async () => (selector === ".ItemListLayout" ? 0 : 1),
        evaluateAll: async () => [...TREE_COLUMNS],
        locator: () => ({ count: async () => 0 }),
      }),
    };
    const frame = {
      getByTestId: (testId: string) =>
        testId === "capi-tree-events-loading" ? { count: async () => (++looks >= readAt ? 0 : 1) } : root,
      locator: () => ({ evaluateAll: async () => [] }),
      evaluate: async () => true,
    };

    return { frame: frame as unknown as Frame, root: root as unknown as Locator, looks: () => looks };
  };
  // The first entry of each of the two places that show a tree.
  const entries = (["cluster-tree", "node-details"] as const).map((place) => {
    const entry = CATALOG.find((each) => each.place === place);

    if (entry === undefined) throw new Error(`no entry of ${place}`);
    return entry;
  });

  it("is drawn once no cell of the tree shows the spinner of its events, behind the details of a node too", async () => {
    for (const entry of entries) {
      const page = treeOf(3);

      expect(await entryDrawn(page.frame, entry, 5000), entry.place).toBe(page.root);
      expect(page.looks(), entry.place).toBe(3);
    }
  });

  it("fails and names the events when the tree never ends reading them", async () => {
    for (const entry of entries) {
      await expect(entryDrawn(treeOf(Number.POSITIVE_INFINITY).frame, entry, 150)).rejects.toThrow(
        `the events of ${entry.place} ${entry.state} to be read`,
      );
    }
  });
});

describe("the requests that are not a GET, to any group (Safety; F15)", () => {
  const frame = "https://0123abcd.renderer.freelens.app";

  it("count a request that is not a GET to the API of the cluster, of the core API or of any group, and on another path of the host of the frame", () => {
    const requests = [
      { method: "PATCH", url: `${frame}/api-kube/apis/cluster.x-k8s.io/v1beta2/namespaces/a/clusters/b` },
      { method: "PATCH", url: `${frame}/api-kube/api/v1/namespaces/freelens-capi-healthy` },
      { method: "DELETE", url: `${frame}/api-kube/apis/kamaji.clastix.io/v1alpha1/namespaces/a/tenantcontrolplanes/b` },
      { method: "POST", url: `${frame}/api-kube/apis/authorization.k8s.io/v1/selfsubjectaccessreviews` },
      { method: "PUT", url: `${frame}/version` },
    ];

    expect(writesOfAnyGroup(requests)).toEqual(requests);
    // The check of the groups of the tree passes the write to the core API, and those of the other groups but its own:
    // the write that the wide check is there for (WRITE_CORE).
    expect(writesOfTheFrame(requests).map((request) => request.method)).toEqual(["PATCH", "DELETE"]);
  });

  it("leave out POST /api/metrics with any query, and count a POST on another path under /api/, and no GET", () => {
    expect(
      writesOfAnyGroup([
        { method: "POST", url: `${frame}/api/metrics?start=1764619200&end=1764622800&step=60` },
        { method: "POST", url: `${frame}/api/metrics` },
        { method: "GET", url: `${frame}/api-kube/api/v1/namespaces/a/secrets` },
      ]),
    ).toEqual([]);
    expect(writesOfAnyGroup([{ method: "POST", url: `${frame}/api/metrics/other` }])).toEqual([
      { method: "POST", url: `${frame}/api/metrics/other` },
    ]);
    expect(writesOfAnyGroup([{ method: "PUT", url: `${frame}/api/metrics` }])).toEqual([
      { method: "PUT", url: `${frame}/api/metrics` },
    ]);
  });
});

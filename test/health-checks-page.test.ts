// @vitest-environment jsdom

// The names that the session of the health checks and of the drain rules, the restricted session and the walk of the pass
// share for the two pages (SPEC-0013): their addresses with the parameters of P3, the test ids of the sections of the
// details (P6, P10) and the columns, held against the two pages; and the parts of the readers that no page of the fixtures
// shows. What the readers read of the pages themselves is of `health-check-expectations.test.ts`.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  countedDrainRules,
  DRAIN_RULE_COLUMNS,
  DRAIN_RULE_LIST,
  DRAIN_RULE_SECTIONS,
  drainRuleRows,
  drainRulesNotCounted,
  HEALTH_CHECK_COLUMNS,
  HEALTH_CHECK_LIST,
  HEALTH_CHECK_SECTIONS,
  healthCheckRows,
  healthCheckSectionTestId,
  healthChecksAddress,
  instantsIn,
  readHealthCheckSections,
  readNextLines,
  settledCheckView,
} from "../integration/__tests__/health-checks-page";
import { cutCellsIn } from "../integration/__tests__/list-page";
import { machinesAddress } from "../integration/__tests__/machines-page";
import { COLUMNS as DRAIN_RULE_PAGE_COLUMNS } from "../src/renderer/pages/machine-drain-rules-page-v1beta2";
import { COLUMNS as HEALTH_CHECK_PAGE_COLUMNS } from "../src/renderer/pages/machine-health-checks-page-v1beta2";
import { locatorOf } from "./dom-locator";

import type { ReactElement } from "react";

const PAGE = "/extension/freelensapp--capi-extension";

describe("the addresses of the two pages", () => {
  it("have no parameter, one, or both, each written so that its value stays whole", () => {
    expect(healthChecksAddress(HEALTH_CHECK_LIST)).toBe(`${PAGE}/machine-health-checks`);
    expect(healthChecksAddress(DRAIN_RULE_LIST)).toBe(`${PAGE}/machine-drain-rules`);
    expect(healthChecksAddress(DRAIN_RULE_LIST, { cluster: "one/two" })).toBe(
      `${PAGE}/machine-drain-rules?cluster=one%2Ftwo`,
    );

    const both = new URL(
      healthChecksAddress(HEALTH_CHECK_LIST, { cluster: "one/two", details: "one/a&b" }),
      "http://host",
    );

    expect(both.pathname).toBe(`${PAGE}/machine-health-checks`);
    expect(Object.fromEntries(both.searchParams)).toEqual({ cluster: "one/two", details: "one/a&b" });
  });

  it("have, on the page of the Machines, a parameter for each of the two filters (P8)", () => {
    expect(machinesAddress({ healthCheck: "one/two" })).toBe(`${PAGE}/machines?health-check=one%2Ftwo`);
    expect(machinesAddress({ drainRule: "one/two" })).toBe(`${PAGE}/machines?drain-rule=one%2Ftwo`);
  });
});

describe("the names of the parts of the two views", () => {
  it("are, for the sections, those of every kind for the Status and the Conditions, and else of the kind (P6, P10)", () => {
    const testIds = (list: typeof HEALTH_CHECK_LIST, sections: readonly string[]) =>
      sections.map((section) => healthCheckSectionTestId(list, section));

    expect(testIds(HEALTH_CHECK_LIST, HEALTH_CHECK_SECTIONS)).toEqual([
      "capi-details-section-status",
      "capi-machine-health-check-section-place",
      "capi-machine-health-check-section-targets",
      "capi-machine-health-check-section-unhealthy",
      "capi-machine-health-check-section-remediation",
      "capi-machine-health-check-section-checks",
      "capi-details-section-conditions",
    ]);
    expect(testIds(DRAIN_RULE_LIST, DRAIN_RULE_SECTIONS)).toEqual([
      "capi-machine-drain-rule-section-rule",
      "capi-machine-drain-rule-section-machines",
      "capi-machine-drain-rule-section-pods",
      "capi-machine-drain-rule-section-order-among",
    ]);
  });

  it("are, for the columns, the titles of the two pages in their order (P2, P9)", () => {
    // The badge of each title is in a box of the view (`head` of `kind-list.tsx`).
    const titles = (columns: readonly { readonly title: unknown }[]) =>
      columns.map(
        ({ title }) =>
          (title as ReactElement<{ children: ReactElement<{ children: string }> }>).props.children.props.children,
      );

    expect(titles(HEALTH_CHECK_PAGE_COLUMNS)).toEqual([...HEALTH_CHECK_COLUMNS]);
    expect(titles(DRAIN_RULE_PAGE_COLUMNS)).toEqual([...DRAIN_RULE_COLUMNS]);
  });
});

function elementOf(html: string): HTMLElement {
  const element = document.createElement("div");

  element.innerHTML = html;
  return element;
}

describe("the readers of the two views", () => {
  it("give the sections in the order in which the view draws them, so that one out of its place is seen", async () => {
    const view = elementOf(`
      <div data-testid="capi-machine-drain-rule-section-pods">Pods</div>
      <div data-testid="capi-machine-drain-rule-section-rule">Rule
        <button data-capi-opens="drain-rule:one/two">2 Machines</button></div>
      <div data-testid="capi-details-section-events">Events</div>`);

    expect(Object.entries(await readHealthCheckSections(locatorOf(view), DRAIN_RULE_LIST))).toEqual([
      ["pods", "Pods"],
      ["rule", "Rule [2 Machines](drain-rule:one/two)"],
    ]);
  });

  it("leave out of a section the parts that a caller names", async () => {
    const view = elementOf(`<div data-testid="capi-machine-health-check-section-targets">
      <div data-testid="capi-machine-health-check-watched">Watched</div><div>Healthy 1</div></div>`);
    const read = (leftOut?: string[]) => readHealthCheckSections(locatorOf(view), HEALTH_CHECK_LIST, leftOut);

    expect(await read()).toEqual({ targets: "WatchedHealthy 1" });
    expect(await read(["capi-machine-health-check-watched"])).toEqual({ targets: "Healthy 1" });
  });

  it("read the lines of Next, each on one line, and none where the row has none", async () => {
    const line = '<div data-testid="capi-machine-health-check-next-target"><button>one</button>, \n due: no Node</div>';

    expect(await readNextLines(locatorOf(elementOf(line)))).toEqual(["one, due: no Node"]);
    expect(await readNextLines(locatorOf(elementOf("")))).toEqual([]);
  });

  it("read the mark Deleting of a rule beside its behavior, and a cell of its Machines that is no door", async () => {
    const page = elementOf(`
      <div class="TableRow">
        <div data-testid="capi-machine-drain-rule-name"><button data-capi-machine-drain-rule="one/two">two</button></div>
        <div data-testid="capi-machine-drain-rule-behavior"><span>Drain</span>
          <span data-testid="capi-machine-drain-rule-deleting">Deleting</span></div>
        <div data-testid="capi-machine-drain-rule-order">0</div>
        <div data-testid="capi-machine-drain-rule-machines">Selector not valid</div>
        <div data-testid="capi-machine-drain-rule-pods">All</div>
      </div>`);

    expect(await drainRuleRows(locatorOf(page))).toEqual([
      {
        name: "two",
        namespace: "one",
        behavior: "Drain",
        deleting: true,
        order: "0",
        machines: "Selector not valid",
        opens: null,
        pods: "All",
      },
    ]);
  });
});

describe("the row of a check whose Cluster was not read", () => {
  it("has a Cluster that is no link, and one that was read has one", async () => {
    const row = (name: string, cluster: string) => `
      <div class="TableRow">
        <div data-testid="capi-machine-health-check-name">
          <button data-capi-machine-health-check="one/${name}">${name}</button></div>
        <div data-testid="capi-machine-health-check-cluster">${cluster}</div>
      </div>`;
    const link = '<button data-testid="capi-machine-health-check-cluster-link">one</button>';
    const rows = await healthCheckRows(locatorOf(elementOf(row("text", "one") + row("link", link))));

    expect(rows.map(({ name, cluster, clusterIsLink }) => [name, cluster, clusterIsLink])).toEqual([
      ["text", "one", false],
      ["link", "one", true],
    ]);
  });
});

describe("the waits of the two views", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // Whether a wait has ended after what the page holds now was read again.
  function ended(wait: Promise<void>): () => Promise<boolean> {
    const done = vi.fn();

    void wait.then(done);
    return async () => {
      await vi.advanceTimersByTimeAsync(300);
      return done.mock.calls.length > 0;
    };
  }

  it("end for the list of the drain rules once it has a row, and each row the number of its Machines", async () => {
    const page = elementOf("");
    const cell = (words: string) => `<div data-testid="capi-machine-drain-rule-machines">${words}</div>`;
    const counted = ended(countedDrainRules(locatorOf(page)));

    // The head alone, then the rows while the Machines load, which no spinner says.
    expect(await counted()).toBe(false);
    page.innerHTML = cell("All of the namespace") + cell(" Machines ");
    expect(await drainRulesNotCounted(locatorOf(page))).toEqual({ rows: 2, left: 1 });
    expect(await counted()).toBe(false);
    page.innerHTML = cell("All of the namespace") + cell("4 Machines");
    expect(await counted()).toBe(true);
  });

  it("end for the details once the first section of the kind shows, the Rule of a drain rule, with no spinner", async () => {
    for (const [list, testId] of [
      [HEALTH_CHECK_LIST, "capi-details-section-status"],
      [DRAIN_RULE_LIST, "capi-machine-drain-rule-section-rule"],
    ] as const) {
      const view = elementOf("");
      const settled = ended(settledCheckView(locatorOf(view), list, "the details"));

      expect(await settled(), list.kind).toBe(false);
      view.innerHTML = `<div data-testid="${testId}"><i class="Spinner"></i></div>`;
      expect(await settled(), list.kind).toBe(false);
      view.innerHTML = `<div data-testid="${testId}"></div>`;
      expect(await settled(), list.kind).toBe(true);
    }
  });
});

describe("the measures of the two views", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  // An element that shows a width and holds another, which jsdom does not lay out.
  function sized(element: Element | null, clientWidth: number, scrollWidth: number) {
    if (element === null) throw new Error("There is no such element");
    Object.defineProperties(element, { clientWidth: { value: clientWidth }, scrollWidth: { value: scrollWidth } });
  }

  it("find a cell that is cut by the badge around it, and none that is whole or not drawn", () => {
    const row = elementOf(`
      <button data-capi-machine-health-check="one/two">two</button>
      <div class="TableCell"><div class="badge">
        <span data-testid="capi-machine-health-check-targets">1 of 2 healthy</span>
      </div></div>
      <div class="TableCell"><div class="narrow"><span data-testid="capi-machine-health-check-unhealthy">1</span></div></div>
      <div class="TableCell"><span data-testid="capi-machine-health-check-remediation">Allowed <i></i></span></div>`);
    const cells = ["targets", "unhealthy", "remediation"];
    const read = (whole = cells) => cutCellsIn([row], { ...HEALTH_CHECK_LIST, whole, word: [] });

    sized(row.querySelector(".badge"), 60, 61);
    sized(row.querySelector("i"), 0, 40);
    expect(read()).toEqual([]);
    sized(row.querySelector(".narrow"), 60, 62);
    expect(read()).toEqual([{ address: "one/two", cell: "unhealthy", text: "1" }]);
    expect(read(["gone"])).toEqual([{ address: "one/two", cell: "gone", text: "no such cell" }]);
  });

  // The word of a mark that ends its content at 74 px, in a cell that ends its own at 81 px, with an ellipsis of 10 px. What
  // follows the word, its duration, is cut wherever the mark holds more than it shows.
  it.each([
    ["ends before the ellipsis of its mark", 64, 110, []],
    ["ends under the ellipsis of its mark", 65, 110, ["Paused"]],
    ["ends with its mark, which cuts nothing", 74, 73, []],
    ["ends after its cell", 83, 73, ["Paused"]],
  ])("ask of a cell for the word of its first mark: one that %s", (_what, right, scrollWidth, cut) => {
    const row = elementOf(`
      <button data-capi-machine-health-check="one/two">two</button>
      <div class="TableCell" style="padding-right: 8px"><div data-testid="capi-machine-health-check-activities">
        <div data-word="Paused" style="border-right: 1px solid; padding-right: 6px">Paused <span>4m</span></div>
        <div data-word="Deleting">Deleting</div>
      </div></div>`);
    const [cell, mark, second] = [".TableCell", '[data-word="Paused"]', '[data-word="Deleting"]'].map((selector) =>
      row.querySelector(selector),
    );
    const measured: (Node | undefined)[] = [];

    // The style of an element is read once it is in the document.
    document.body.append(row);
    sized(mark, 73, scrollWidth);
    sized(second, 40, 60);
    vi.spyOn(cell as Element, "getBoundingClientRect").mockReturnValue({ right: 89 } as DOMRect);
    vi.spyOn(mark as Element, "getBoundingClientRect").mockReturnValue({ right: 81 } as DOMRect);
    vi.spyOn(document, "createRange").mockImplementation(
      () =>
        ({
          selectNodeContents: (node: Node) => measured.push(node),
          getBoundingClientRect: () => ({ right }),
        }) as unknown as Range,
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      measureText: () => ({ width: 10 }),
    } as unknown as null);
    expect(cutCellsIn([row], { ...HEALTH_CHECK_LIST, whole: [], word: ["activities"] })).toEqual(
      cut.map((text) => ({ address: "one/two", cell: "activities", text })),
    );
    expect(measured.map((node) => node?.textContent)).toEqual(["Paused "]);
  });

  it("find the first mark by the test id that it has itself, as that of a health, beside its stale", () => {
    const row = elementOf(`
      <button data-capi-machine-health-check="one/two">two</button>
      <div class="TableCell"><div class="cell">
        <div data-word="Healthy" data-testid="capi-machine-health-check-health">Healthy</div> <div data-word="stale">stale</div>
      </div></div>`);

    // The cell cuts "stale" alone.
    sized(row.querySelector(".cell"), 80, 110);
    vi.spyOn(row.querySelector(".TableCell") as Element, "getBoundingClientRect").mockReturnValue({
      right: 96,
    } as DOMRect);
    vi.spyOn(document, "createRange").mockImplementation(
      () => ({ selectNodeContents: vi.fn(), getBoundingClientRect: () => ({ right: 63 }) }) as unknown as Range,
    );
    expect(cutCellsIn([row], { ...HEALTH_CHECK_LIST, whole: [], word: ["health"] }).map(({ text }) => text)).toEqual(
      [],
    );
  });

  it("read whole a cell with no mark, such as N/A, also when its word alone is asked for", () => {
    const row = elementOf(`
      <button data-capi-machine-health-check="one/two">two</button>
      <div class="TableCell"><div class="narrow"><span data-testid="capi-machine-health-check-health">N/A</span></div></div>`);
    const read = () => cutCellsIn([row], { ...HEALTH_CHECK_LIST, whole: [], word: ["health"] });

    expect(read()).toEqual([]);
    sized(row.querySelector(".narrow"), 20, 24);
    expect(read()).toEqual([{ address: "one/two", cell: "health", text: "N/A" }]);
  });

  it("count the instants of a view, and find one that a line ends inside, those of the metadata of the host left out", () => {
    const view = elementOf(`
      <div data-testid="capi-details-section-metadata"><p>Created 4m ago (2026-01-03T00:00:00Z)</p></div>
      <p>since 2026-01-01T00:00:00Z, at 2026-01-02T00:00:00+01:00</p><p>at-the-bound</p>`);
    const boxes = (tops: readonly number[]) => tops.map((top) => ({ top, width: 40 }));
    // The first has a box of no width on another line too, as that of the empty block that the host puts after a text
    // with a tooltip.
    const drawn = [[...boxes([10]), { top: 26, width: 0 }], boxes([10, 26])];

    vi.spyOn(document, "createRange").mockImplementation(
      () => ({ setStart: vi.fn(), setEnd: vi.fn(), getClientRects: () => drawn.shift() ?? [] }) as unknown as Range,
    );
    expect(instantsIn([view])).toEqual({ shown: 2, broken: ["2026-01-02T00:00:00+01:00"] });
    // Not drawn: no box is left to give.
    expect(instantsIn([view])).toEqual({ shown: 0, broken: [] });
  });
});

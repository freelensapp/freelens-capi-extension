// @vitest-environment jsdom
// The search of a list of the host by a session, with no app (SPEC-0004, "Notes and deviations"): the input is read after
// each fill, and filled again until it holds the text alone; and the row that the search was written for is there once
// the list shows the rows that hold its name, and no other. The rows are read from a document of jsdom.

import { afterEach, describe, expect, it } from "vitest";
import { LIST_HEAD, listedRows, searchProblems, waitForRow, writeSearch } from "../integration/__tests__/list-search";
import { locatorOf } from "./dom-locator";

import type { ListedRow, SearchInput } from "../integration/__tests__/list-search";

// An input of a search whose fills land as listed, in order, and then as a fill that replaces what the input holds:
// "replaces" for such a fill, "appends" for one whose text lands after what a new input took back, nothing selected,
// and "lost" for one whose text lands nowhere, as with no input focused.
function inputHolding(held: string, landings: ("replaces" | "appends" | "lost")[] = []) {
  const input: SearchInput & { held: string; fills: string[] } = {
    held,
    fills: [],
    fill: async (text: string) => {
      const landing = landings.shift() ?? "replaces";

      input.fills.push(text);
      if (landing === "replaces") input.held = text;
      if (landing === "appends") input.held += text;
    },
    inputValue: async () => input.held,
  };

  return input;
}

// A clock that each reading moves by a second.
function clock() {
  let time = 0;

  return () => {
    time += 1000;
    return time;
  };
}

describe("the write of the search of a list", () => {
  it("fills once when the input then holds the text", async () => {
    const input = inputHolding("");

    expect(await writeSearch(input, "freelens-capi-healthy")).toBe(1);
    expect(input.held).toBe("freelens-capi-healthy");
    expect(input.fills).toEqual(["freelens-capi-healthy"]);
  });

  it("fills again when the text landed after the search that a new input took back", async () => {
    const input = inputHolding("freelens-capi-healthy", ["appends"]);

    expect(await writeSearch(input, "freelens-capi-healthy")).toBe(2);
    expect(input.held).toBe("freelens-capi-healthy");
  });

  it("fills again when an empty text left the search that a new input took back", async () => {
    const input = inputHolding("freelens-capi-healthy", ["lost"]);

    expect(await writeSearch(input, "")).toBe(2);
    expect(input.held).toBe("");
  });

  it("fails with what the input holds once the time is over", async () => {
    const input = inputHolding("paused", ["appends", "appends", "appends", "appends"]);

    await expect(writeSearch(input, "x", { timeout: 2500, now: clock() })).rejects.toThrow(
      'The search holds "pausedxxx" after 3 fills with "x"',
    );
  });
});

// The row of a Cluster of the fixtures, in the namespace of its name, with its class.
function rowOf(name: string, { namespace = name, cluster = "N/A" } = {}): ListedRow {
  return { address: `${namespace}/${name}`, cells: [name, namespace, "1/1", cluster, "Healthy"] };
}

const STATES = rowOf("freelens-capi-topology-states", { cluster: "topology-full" });
const SHARED = rowOf("freelens-capi-topology-shared-class", {
  cluster: "freelens-capi-topology-states/topology-full",
});
const HEALTHY = rowOf("freelens-capi-healthy");

// A list that shows, at each read, the rows given next, and the last ones from then on.
function listShowing(...reads: (readonly ListedRow[])[]) {
  let read = 0;

  return { read: async () => reads[Math.min(read++, reads.length - 1)] ?? [], reads: () => read };
}

// A wait of ten reads at most, whose failure says what is wrong with the rows of the last one.
const tenReads = () => ({ timeout: 10 * 1000, now: clock() });

describe("the wait for the row that a search was written for", () => {
  it("lasts while the list still shows a row that does not hold the name, the one asked among them or not", async () => {
    const list = listShowing([HEALTHY, STATES], [HEALTHY], [], [STATES]);

    await waitForRow(list.read, "freelens-capi-topology-states", {}, tenReads());
    expect(list.reads()).toBe(4);
  });

  it("ends with the rows that the search keeps for another cell, as the Cluster of topology-shared-class for its class (SPEC-0012, P15)", async () => {
    const list = listShowing([STATES, SHARED, HEALTHY], [STATES, SHARED]);

    await waitForRow(list.read, "freelens-capi-topology-states", {}, tenReads());
    expect(list.reads()).toBe(2);
    expect(searchProblems([STATES, SHARED], "freelens-capi-topology-shared-class")).toEqual([
      "the row of freelens-capi-topology-states/freelens-capi-topology-states, which does not hold freelens-capi-topology-shared-class",
    ]);
  });

  it("takes a row whose name only holds the name asked for another row", async () => {
    const held = rowOf("freelens-capi-scaling-up-held");
    const list = listShowing([held], [rowOf("freelens-capi-scaling-up"), held]);

    await waitForRow(list.read, "freelens-capi-scaling-up", {}, tenReads());
    expect(list.reads()).toBe(2);
  });

  it("asks for the namespace of a name that two namespaces hold", () => {
    const rows = [rowOf("one", { namespace: "a" }), rowOf("one", { namespace: "b" })];

    expect(searchProblems(rows, "one")).toEqual(["2 rows of one, a/one, b/one"]);
    expect(searchProblems(rows, "b/one")).toEqual([]);
  });

  it("takes the word that the search reads and the list has no column for from the session, of its own row alone", () => {
    const shared = { address: SHARED.address, cells: ["freelens-capi-topology-shared-class", "Healthy"] };
    const classes = { [SHARED.address]: "freelens-capi-topology-states/topology-full" };

    expect(searchProblems([STATES, shared], STATES.address, classes)).toEqual([]);
    expect(searchProblems([STATES, shared, HEALTHY], STATES.address, classes)).toEqual([
      "the row of freelens-capi-healthy/freelens-capi-healthy, which does not hold freelens-capi-topology-states",
    ]);
    expect(searchProblems([STATES, shared], STATES.address)).toHaveLength(1);
  });

  it("reads the rows again after a read that fails, and fails with it once the time is over", async () => {
    const reads = [Promise.reject(new Error("the frame loads")), Promise.resolve([STATES])];

    await waitForRow(() => reads.shift() as Promise<ListedRow[]>, STATES.address, {}, tenReads());
    expect(reads).toHaveLength(0);
    await expect(
      waitForRow(() => Promise.reject(new Error("the frame loads")), "one", {}, { timeout: 500, now: clock() }),
    ).rejects.toThrow("The search of one left the list with no row read: the frame loads");
  });

  it("fails with what is wrong with the rows once the time is over", async () => {
    const list = listShowing([HEALTHY]);

    await expect(waitForRow(list.read, "freelens-capi-paused", {}, { timeout: 1500, now: clock() })).rejects.toThrow(
      "The search of freelens-capi-paused left the list with 0 rows of freelens-capi-paused; the row of freelens-capi-healthy/freelens-capi-healthy, which does not hold freelens-capi-paused",
    );
    expect(list.reads()).toBe(2);
  });
});

describe("the head of a list as a session waits for it", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("is that of the list alone, with the tables of the details open over it", () => {
    document.body.innerHTML = `
      <div data-testid="capi-cluster-classes-page">
        <div class="ItemListLayout"><div class="VirtualList"><div class="TableHead">Name</div></div></div>
        <div class="Drawer"><div class="TableHead">Variable</div><div class="TableHead">Patch</div></div>
      </div>`;

    expect([...document.querySelectorAll(LIST_HEAD)].map((head) => head.textContent)).toEqual(["Name"]);
  });
});

describe("the rows of a list as a session reads them", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  // The document of the case as the list of a page.
  const list = locatorOf(document.body);

  it("are those whose name carries an address, each with the text of all its cells", async () => {
    document.body.innerHTML = `
      <div class="TableHead"><div class="TableCell">Name</div></div>
      <div class="TableRow">
        <div class="TableCell"><span><button data-capi-cluster="b/one"> one </button></span></div>
        <div class="TableCell">c/<b>class</b></div>
        <div class="TableCell"></div>
      </div>
      <div class="TableRow"><div class="TableCell">cluster-api</div></div>
      <div class="TableRow"><div class="TableCell"><button data-capi-machine="b/one-x">one-x</button></div></div>
      <div class="TableRow"><div class="TableCell"><button data-capi-machine-pool="b/one-p">one-p</button></div></div>
      <div class="TableRow"><div class="TableCell"><button data-capi-cluster-class="b/one-c">one-c</button></div></div>`;

    expect(await listedRows(list, "data-capi-cluster")).toEqual([{ address: "b/one", cells: ["one", "c/class", ""] }]);
    expect(await listedRows(list, "data-capi-machine")).toEqual([{ address: "b/one-x", cells: ["one-x"] }]);
    expect(await listedRows(list, "data-capi-machine-pool")).toEqual([{ address: "b/one-p", cells: ["one-p"] }]);
    expect(await listedRows(list, "data-capi-cluster-class")).toEqual([{ address: "b/one-c", cells: ["one-c"] }]);
  });
});

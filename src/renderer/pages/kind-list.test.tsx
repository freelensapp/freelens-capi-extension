// @vitest-environment jsdom

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { runInAction } from "mobx";
import { observer } from "mobx-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAPTURE } from "../../../test/fixture-sets";
import { host } from "../../../test/freelens-extensions";
import { APIS, DEV_CLUSTERS, hostObject, serve } from "../../../test/host-stores";
import { namespaceRead } from "../../common/views/read-state";
import { storeKey, storesKey } from "../reads/page-reads";
import headStyles from "./column-head.module.scss";
import {
  ActivityCellView,
  ClusterCellView,
  ClusterChip,
  FilterEmptyWords,
  head,
  KindChip,
  KindListModel,
  kindAvailabilityWords,
  LinesCellView,
  ReferenceCellView,
  useKindListReads,
} from "./kind-list";

import type { ApiName } from "../../../test/host-stores";
import type { PageStore } from "../reads/page-stores";

// What a page of a list does with its reads while it is mounted, the part that no case of the pages holds: it follows
// the namespace filter of the host, forgets what a store that leaves its layout loaded, and evaluates its rows again at
// the time that a result of the status model names. And three of the parts that the lists draw alike, each of which
// takes what is of a kind from its page: the chip of a filter, for the two kinds that it names (SPEC-0008, P2;
// SPEC-0012, P4), the cell of an object that a row names, whose Cluster is one, and the cell of a text with the lines
// of its tooltip. Of the read of the definitions, which the same hook starts, the case of an API that the host registers
// later; the others of it, the read of the providers and what else the lists draw alike are cases of the pages.

type Needs = Parameters<typeof useKindListReads>[1];

const served = () => serve() as unknown as Record<ApiName, PageStore>;

// The hook as a page of the Machines calls it, with the renders of that page counted.
function mounted(machines: PageStore, needs: Partial<Needs> = {}) {
  const model = new KindListModel(machines);
  const renders = vi.fn();
  const initial: Needs = { layoutKey: model.key, referenceIds: [], next: undefined, ...needs };
  const hook = renderHook(
    (props: Needs) => {
      renders();
      useKindListReads(model, props);
    },
    { initialProps: initial },
  );

  return {
    model,
    renders,
    unmount: hook.unmount,
    needs: (next: Partial<Needs>) => hook.rerender({ ...initial, ...next }),
  };
}

function select(namespaces: string[]) {
  runInAction(() => {
    host.context.contextNamespaces = namespaces;
  });
}

beforeEach(() => {
  host.reset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("what a state before the list says (SPEC-0004, P20)", () => {
  const wordsOf = (...asked: Parameters<typeof kindAvailabilityWords>) => {
    const { container, unmount } = render(<div>{kindAvailabilityWords(...asked)}</div>);
    const said = { text: container.textContent, served: container.querySelector("code")?.textContent };

    unmount();
    return said;
  };

  it.each([
    [undefined, "cluster.x-k8s.io/v1beta2"],
    ["ipam.cluster.x-k8s.io", "ipam.cluster.x-k8s.io/v1beta2"],
  ])(
    "names the group of the kind, that of the Clusters when the page gives none: %s (SPEC-0015, Two pages)",
    (group, served) => {
      expect(wordsOf({ state: "not-installed" }, "Kind", "Kinds", group)).toEqual({
        text: `Cluster API is not installed in this cluster: it serves no Kind at ${served}`,
        served,
      });
      expect(wordsOf({ state: "older", versions: ["v1beta1", "v1alpha1"] }, "Kind", "Kinds", group)).toEqual({
        text: `This cluster serves Kinds at v1beta1, v1alpha1 alone, which this extension does not read: it reads ${served}, which came with Cluster API v1.11`,
        served,
      });
    },
  );
});

describe("the title of a column (SPEC-0010, Notes and deviations)", () => {
  const PAGES = join(import.meta.dirname);
  const sheet = readFileSync(join(PAGES, "column-head.module.scss"), "utf8");

  it("stands in the box of the view that leaves the arrow of the sort its room, in the column that is sorted alone", () => {
    render(<>{head("Cluster", "a-head")}</>);

    const badge = screen.getByTestId("a-head");

    expect(badge.textContent).toBe("Cluster");
    expect(badge.parentElement?.className).toBe(headStyles.title);
    // The box of the arrow, 21 px that end 10 px before the edge of the cell, less the 8 px of padding of the cell.
    expect(sheet.replace(/^\/\/.*$/gm, "").trim()).toBe(
      `:global(.TableCell):has(> :global(.sortIcon.enabled)) .title {\n  margin-right: ${21 + 10 - 8}px;\n}`,
    );
  });

  it("is the same in every page with a list: none draws a title of its own", () => {
    const pages = readdirSync(PAGES).filter((file) => file.endsWith(".tsx") && !file.includes(".test."));
    const heads = pages.filter((file) => /\bfunction head\(/.test(readFileSync(join(PAGES, file), "utf8")));

    expect(heads.length).toBeGreaterThan(12);
    for (const file of heads.filter((each) => each !== "kind-list.tsx")) {
      expect(readFileSync(join(PAGES, file), "utf8"), file).toMatch(
        /function head\(title: string\) \{\n {2}return columnHead\(title, [^\n]+\);\n\}/,
      );
    }
  });
});

describe("the reads of the page of a list", () => {
  it("follow the namespace filter of the host while the page is mounted, and no longer (SPEC-0004, P19)", () => {
    const { model, unmount } = mounted(served().machines);

    select(["one", "two"]);
    expect(model.reads.state.filter?.namespaces).toEqual(["one", "two"]);

    unmount();
    select(["three"]);
    expect(model.reads.state.filter?.namespaces).toEqual(["one", "two"]);
  });

  it("forget what a store that leaves the layout loaded, and keep what the others loaded (SPEC-0004, P19)", async () => {
    const { clusters, machines, machineSets } = served();
    const layout = [clusters, machines, machineSets];
    const { model, needs } = mounted(machines, { layoutKey: storesKey(layout) });
    const states = () => layout.map((store) => namespaceRead(model.reads.state, storeKey(store), "default").state);

    await Promise.all(layout.map((store) => model.reads.adapterOf(store).loadAll({ namespaces: ["default"] })));
    expect(states()).toEqual(["read", "read", "read"]);

    needs({ layoutKey: storesKey([clusters, machines]) });
    expect(states()).toEqual(["read", "read", "pending"]);
  });

  it("give of each store of the page the objects of the namespaces that it loaded of that kind alone, though the store holds those of others, and none for a kind with no store (SPEC-0004, P19)", async () => {
    const stores = serve();
    const { clusters, machines } = stores as unknown as Record<ApiName, PageStore>;
    const inNamespaces = (kind: string) =>
      ["one", "two"].map((namespace) => hostObject({ kind, metadata: { name: `of-${namespace}`, namespace } }));

    select(["one", "two"]);
    stores.clusters?.set(inNamespaces("Cluster"));
    stores.machines?.set(inNamespaces("Machine"));

    const { model } = mounted(machines);
    const namespacesOf = (store: PageStore | undefined) => model.loadedOf(store).map((object) => object.getNs());

    expect(namespacesOf(machines)).toEqual([]);

    await model.reads.adapterOf(machines).loadAll({ namespaces: ["one"] });
    await model.reads.adapterOf(clusters).loadAll({ namespaces: ["two"] });

    expect(namespacesOf(machines)).toEqual(["one"]);
    expect(model.items.map((machine) => machine.getNs())).toEqual(["one"]);
    expect(namespacesOf(clusters)).toEqual(["two"]);
    expect(namespacesOf(undefined)).toEqual([]);
  });

  it("send one GET of a definition for a kind whose API the host registers after the page mounted, and none more at its renders (SPEC-0004, P3)", async () => {
    const model = new KindListModel(served().machines);
    const [group, kind] = ["infrastructure.cluster.x-k8s.io", "DevCluster"];
    // The page of a list, which follows what it reads as it renders.
    const View = observer(({ next }: { next: number }) => {
      useKindListReads(model, { layoutKey: model.key, referenceIds: [`${group}/${kind}`], next });
      return <p>{model.definitions.readOf(group, kind).state}</p>;
    });

    host.crdGet.mockResolvedValue(DEV_CLUSTERS);
    runInAction(() => {
      host.crdStore.failedLoading = true;
      host.apis.delete(APIS.devClusters.apiBase);
    });

    const { container, rerender } = render(<View next={CAPTURE} />);

    await act(async () => undefined);
    expect(container.textContent).toBe("not-served");
    expect(host.crdGet).not.toHaveBeenCalled();

    await act(async () => host.registerApi(APIS.devClusters));
    for (const next of [1, 2, 3]) await act(async () => rerender(<View next={CAPTURE + next * 60_000} />));

    expect(container.textContent).toBe("read");
    expect(host.crdGet.mock.calls).toEqual([["devclusters.infrastructure.cluster.x-k8s.io"]]);
  });

  it("render the page again once, at the time that a result names, and not at one that it named before", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(CAPTURE);

    const { renders, needs } = mounted(served().machines, { next: CAPTURE + 60_000 });

    needs({ next: CAPTURE + 120_000 });
    renders.mockClear();
    act(() => {
      vi.advanceTimersByTime(119_999);
    });
    expect(renders).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(renders).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(3_600_000);
    });
    expect(renders).toHaveBeenCalledTimes(1);
  });
});

describe("the chip of a filter by an object of one kind (SPEC-0008, P2; SPEC-0012, P4)", () => {
  const chip = () => screen.getByTestId("a-chip") as HTMLButtonElement;

  it("names the kind and the object in its words, and what it removes in its label", () => {
    const { unmount } = render(<ClusterChip cluster="quick" onRemove={vi.fn()} testId="a-chip" />);

    expect(chip().type).toBe("button");
    expect(chip().textContent).toBe("Cluster quick");
    expect(chip().getAttribute("aria-label")).toBe("Remove the filter by Cluster quick");

    unmount();
    render(<KindChip kind="ClusterClass" name="quick-start" onRemove={vi.fn()} testId="a-chip" />);

    expect(chip().type).toBe("button");
    expect(chip().textContent).toBe("ClusterClass quick-start");
    expect(chip().getAttribute("aria-label")).toBe("Remove the filter by ClusterClass quick-start");
  });

  it("tells the page on a click, once, whether it held the focus", () => {
    const onRemove = vi.fn();

    render(<KindChip kind="ClusterClass" name="quick-start" onRemove={onRemove} testId="a-chip" />);

    fireEvent.click(chip());
    expect(onRemove.mock.calls).toEqual([[false]]);

    chip().focus();
    fireEvent.click(chip());
    expect(onRemove.mock.calls).toEqual([[false], [true]]);
  });
});

describe("the words in the place of the rows (SPEC-0008, Empty; SPEC-0011, The states that are not the happy one)", () => {
  const words = (props: Partial<Parameters<typeof FilterEmptyWords>[0]>) => {
    render(
      <FilterEmptyWords
        filter={{ state: "cluster", namespace: "a", name: "one" }}
        read="read"
        noun="control planes"
        testIdPrefix="list"
        classes={{ state: "" }}
        {...props}
      />,
    );
    return screen.getByRole("status").textContent;
  };

  it("say the singular under the filter by Cluster for a kind of which a Cluster has one at most, and the plural for another", () => {
    expect(words({ one: "control plane" })).toBe("No control plane of one in a");
    cleanup();
    expect(words({ noun: "Machines" })).toBe("No Machines of one in a");
  });

  it("say the plural with no filter, and of a namespace that is not selected or that is held back, whatever the singular", () => {
    expect(words({ one: "control plane", filter: { state: "closed" } })).toBe(
      "No control planes in the selected namespaces",
    );
    cleanup();
    expect(words({ one: "control plane", read: "outside" })).toContain("has not read its control planes.");
    cleanup();
    expect(words({ one: "control plane", read: "held" })).toMatch(/^The control planes of the namespace a could not/);
  });
});

describe("the cell of an object that a row names (SPEC-0004, P6, P18)", () => {
  const CLASSES = { nameButton: "name-button", link: "link" };

  it("is a link, a button in the color of the links, that opens the object and stops the click, so that the row opens nothing", () => {
    const open = vi.fn();
    const onRow = vi.fn();

    render(
      <div onClick={onRow}>
        <ReferenceCellView
          cell={{ text: "md-0", link: true, tooltip: "the whole name" }}
          open={open}
          testId="the-owner"
          classes={CLASSES}
        />
      </div>,
    );

    const link = screen.getByTestId("the-owner-link");

    expect(link.tagName).toBe("BUTTON");
    expect(link.getAttribute("type")).toBe("button");
    expect(link.className).toBe("name-button link");
    expect(link.textContent).toBe("md-0");
    expect(screen.getByTestId("the-owner-tooltip").textContent).toBe("the whole name");
    fireEvent.click(link);
    expect(open).toHaveBeenCalledTimes(1);
    expect(onRow).not.toHaveBeenCalled();
  });

  it("is text, with why in the tooltip, for an object that the view did not read", () => {
    render(
      <ReferenceCellView
        cell={{ text: "md-0", link: false, tooltip: "still loading" }}
        open={vi.fn()}
        testId="the-owner"
        classes={CLASSES}
      />,
    );

    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByTestId("the-owner").textContent).toContain("md-0");
    expect(screen.getByTestId("the-owner-tooltip").textContent).toBe("still loading");
  });

  it("has the test ids of the column Cluster in the cells of a row for the Cluster", () => {
    render(
      <ClusterCellView
        cell={{ text: "c", link: true, tooltip: undefined }}
        open={vi.fn()}
        cellTestId="capi-kind"
        classes={CLASSES}
      />,
    );

    expect(screen.getByTestId("capi-kind-cluster")).toBeDefined();
    expect(screen.getByTestId("capi-kind-cluster-link").textContent).toBe("c");
    expect(screen.queryByTestId("capi-kind-cluster-tooltip")).toBeNull();
  });
});

describe("the cell of a text with the lines of its tooltip (SPEC-0009, P3, P4; SPEC-0011, P8; SPEC-0012, The list)", () => {
  const CLASSES = { tooltip: "tooltip" };

  it("shows its text, or the link that the list gives in its place, with each line on a line of its own in the tooltip", () => {
    const cell = { text: "3", tooltip: ["2 Healthy", "1 Unknown"] };
    const { unmount } = render(<LinesCellView cell={cell} testId="the-cell" classes={CLASSES} />);
    const lines = () =>
      [...screen.getByTestId("the-cell-tooltip").querySelectorAll(".tooltip > div")].map((line) => line.textContent);

    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByTestId("the-cell").firstChild?.textContent).toBe("3");
    expect(lines()).toEqual(["2 Healthy", "1 Unknown"]);

    unmount();
    render(
      <LinesCellView cell={cell} testId="the-cell" classes={CLASSES}>
        <button type="button">3 of them</button>
      </LinesCellView>,
    );

    expect(screen.getByRole("button").textContent).toBe("3 of them");
    expect(screen.getByTestId("the-cell").firstChild).toBe(screen.getByRole("button"));
    expect(lines()).toEqual(["2 Healthy", "1 Unknown"]);
  });

  it("gives the host no tooltip when it has no line, so that the host shows its text whole", () => {
    render(<LinesCellView cell={{ text: "None", tooltip: [] }} testId="the-cell" classes={CLASSES} />);

    expect(screen.getByTestId("the-cell").textContent).toBe("None");
    expect(screen.queryByTestId("the-cell-tooltip")).toBeNull();
  });
});

describe("the cell of the activities", () => {
  it("adds in its tooltip, after a line for each activity, what its page gives it, and nothing with none (SPEC-0016, P5)", () => {
    const cell = { marks: [{ word: "Idle", tone: "vague" }], sort: 0 } as const;

    render(
      <ActivityCellView cell={cell} cellTestId="a-kind">
        <p>of each object</p>
      </ActivityCellView>,
    );
    expect(screen.getByTestId("a-kind-activities").textContent).toBe("Idle");
    expect(screen.getByTestId("a-kind-activities-tooltip").textContent).toBe("Idleof each object");
    cleanup();

    render(<ActivityCellView cell={cell} cellTestId="a-kind" />);
    expect(screen.getByTestId("a-kind-activities-tooltip").textContent).toBe("Idle");
  });
});

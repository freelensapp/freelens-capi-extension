// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAPTURE } from "../../../test/fixture-sets";
import { host } from "../../../test/freelens-extensions";
import { hostObject, serve } from "../../../test/host-stores";
import { namespaceRead } from "../../common/views/read-state";
import { storeKey, storesKey } from "../reads/page-reads";
import { ClusterChip, KindChip, KindListModel, useKindListReads } from "./kind-list";

import type { ApiName } from "../../../test/host-stores";
import type { PageStore } from "../reads/page-stores";

// What a page of a list does with its reads while it is mounted, the part that no case of the pages holds: it follows
// the namespace filter of the host, forgets what a store that leaves its layout loaded, and evaluates its rows again at
// the time that a result of the status model names. The read of the providers and that of the definitions, which the
// same hook starts, and what the lists draw alike, are cases of the pages, but the chip of a filter, which is here too
// for the two kinds that it names (SPEC-0008, P2; SPEC-0012, P4).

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

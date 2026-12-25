// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAPTURE } from "../../../test/fixture-sets";
import { host } from "../../../test/freelens-extensions";
import { serve } from "../../../test/host-stores";
import { namespaceRead } from "../../common/views/read-state";
import { storeKey, storesKey } from "../reads/page-reads";
import { KindListModel, nextChangeOf, useKindListReads } from "./kind-list";

import type { ApiName } from "../../../test/host-stores";
import type { ObjectStatus } from "../../common/status/index";
import type { PageStore } from "../reads/page-stores";

// What a page of a list does with its reads while it is mounted, the part that no case of the pages holds: it follows
// the namespace filter of the host, forgets what a store that leaves its layout loaded, and evaluates its rows again at
// the time that a result of the status model names. The read of the providers and that of the definitions, which the
// same hook starts, and what the lists draw alike, are cases of the pages.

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

describe("the time at which a list evaluates its rows again", () => {
  const at = (changesAt: number | undefined) => ({ changesAt }) as ObjectStatus;

  it("is the earliest one after now that a result names, or none", () => {
    expect(nextChangeOf([at(4000), at(undefined), at(2000), at(500), at(3000)], 1000)).toBe(2000);
    expect(nextChangeOf([at(1000), at(undefined)], 1000)).toBeUndefined();
  });
});

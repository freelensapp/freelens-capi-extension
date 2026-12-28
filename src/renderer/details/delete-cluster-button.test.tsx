// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAPTURE } from "../../../test/fixture-sets";
import { host } from "../../../test/freelens-extensions";
import { objectsOfStates, sourceOf } from "../../../test/view-sources";
import { deletionPlanOf, deletionReadsOf } from "../../common/views/cluster-deletion";
import { StatusMemo } from "../../common/views/context";
import { closeAction, openAction, openedAction } from "../writes/action-state";
import { DELETE_CLUSTER, DeleteClusterButton, deleteClusterActionOf } from "./delete-cluster-button";

import type { SourceOptions } from "../../../test/view-sources";
import type { DeletionReads } from "../../common/views/cluster-deletion";
import type * as ActionState from "../writes/action-state";

// The bin of a Cluster and the action that it opens (SPEC-0026, P1 to P3, P5; U3), over the sets of the fixtures. Each
// refusal and each line of the plan are the cases of `cluster-deletion.test.ts`; the confirmation itself, with what
// leaves the frame, those of `delete-cluster-confirmation.test.tsx`.

vi.mock("../writes/action-state", async (importOriginal) => {
  const actual = await importOriginal<typeof ActionState>();

  return { ...actual, openAction: vi.fn(actual.openAction) };
});

const HEALTHY = "freelens-capi-healthy";

function readsOf(state: string, options: SourceOptions = {}): DeletionReads {
  const name = `freelens-capi-${state}`;

  return deletionReadsOf(sourceOf(objectsOfStates([state]), options), name, name, CAPTURE, new StatusMemo());
}

// What the stores hold, which a case changes under the button.
const now = observable.box<DeletionReads>({ state: "not-read" }, { deep: false });
const source = () => now.get();
const becomes = (reads: DeletionReads) => act(() => runInAction(() => now.set(reads)));

const bin = () => screen.queryByTestId<HTMLButtonElement>(DELETE_CLUSTER);
const why = () => document.getElementById(bin()?.getAttribute("aria-describedby") ?? "")?.textContent;

function show(reads: DeletionReads) {
  runInAction(() => now.set(reads));
  render(<DeleteClusterButton source={source} />);
}

beforeEach(() => {
  host.reset();
  vi.mocked(openAction).mockClear();
});

afterEach(() => {
  act(() => closeAction());
  cleanup();
});

describe("the bin (P1, P2)", () => {
  it("is on for a Cluster that can go, with the icon and the name of the spec, and asks nothing of the cluster", () => {
    show(readsOf("healthy"));
    expect(screen.getByRole("button", { name: "Delete this Cluster" })).toBe(bin());
    expect(bin()?.querySelector("[data-icon]")?.getAttribute("data-icon")).toBe("delete");
    expect(bin()?.hasAttribute("aria-disabled")).toBe(false);
    expect(host.requests).toEqual([]);
  });

  it.each<[string, DeletionReads]>([
    ["is loading or was never read", { state: "not-read" }],
    ["is not there", { state: "gone" }],
  ])("is not there while its Cluster %s", (_what, reads) => {
    show(reads);
    expect(bin()).toBeNull();
  });

  it.each<[string, () => DeletionReads, string]>([
    ["being deleted", () => readsOf("deleting"), "It is already being deleted."],
    [
      "paused",
      () => readsOf("paused"),
      "This Cluster is paused: its deletion would wait, and start by itself when somebody resumes it. Resume it first, in the toolbar of its details.",
    ],
    [
      "one whose last refresh failed",
      () => readsOf("healthy", { refreshes: { clusters: { refused: false, message: "timeout" } } }),
      "This Cluster could not be read again: whether it is paused or being deleted now is not known.",
    ],
  ])("is off for a Cluster that is %s, says why, and opens nothing", (_what, reads, words) => {
    show(reads());
    expect(bin()?.getAttribute("aria-disabled")).toBe("true");
    expect(why()).toBe(words);
    fireEvent.click(bin() as HTMLElement);
    expect(openAction).not.toHaveBeenCalled();
  });

  it("follows the stores: off once somebody else asked for the deletion, and gone with the Cluster", () => {
    show(readsOf("healthy"));
    becomes(readsOf("deleting"));
    expect(why()).toBe("It is already being deleted.");
    becomes({ state: "gone" });
    expect(bin()).toBeNull();
  });

  it("looks again at the press, and opens nothing for a Cluster that was paused since it was drawn", () => {
    // Not observable: the button does not draw itself again.
    let reads = readsOf("healthy");

    render(<DeleteClusterButton source={() => reads} />);
    reads = readsOf("paused");
    fireEvent.click(bin() as HTMLElement);
    expect(openAction).not.toHaveBeenCalled();
  });

  it("opens the action on the Cluster of now, and gives the button that has the focus again", () => {
    show(readsOf("healthy"));
    fireEvent.click(bin() as HTMLElement);

    expect(openAction).toHaveBeenCalledTimes(1);

    const [action, opener] = vi.mocked(openAction).mock.calls[0];

    expect(opener).toBe(bin());
    expect(openedAction()?.action).toBe(action);
    expect(action.title).toBe(`Delete Cluster ${HEALTHY}`);
  });
});

describe("the action (P3, P5, P7)", () => {
  // The same objects in every case, so that the Cluster keeps its uid.
  const reads = readsOf("healthy");

  function target() {
    if (reads.state !== "read") throw new Error("healthy was not read");
    return {
      group: "cluster.x-k8s.io",
      version: "v1beta2",
      resource: "clusters",
      kind: "Cluster",
      namespace: HEALTHY,
      name: HEALTHY,
      uid: (reads.cluster.metadata as { uid: string }).uid,
    };
  }

  it("names the object with its uid, and no Cluster beside it, and has no form", () => {
    const { plan, opened, ...rest } = deleteClusterActionOf(target(), source);

    expect(rest).toEqual({
      title: `Delete Cluster ${HEALTHY}`,
      object: { kind: "Cluster", namespace: HEALTHY, name: HEALTHY, cluster: undefined, uid: target().uid },
      initial: undefined,
    });
    expect([typeof plan, typeof opened]).toEqual(["function", "function"]);
  });

  it("has the plan of what the stores hold at each render, with the target of the opening", () => {
    const { plan } = deleteClusterActionOf(target(), source);

    runInAction(() => now.set(reads));
    expect(plan(undefined)).toEqual(deletionPlanOf(target(), now.get(), { state: "reading" }));
    runInAction(() => now.set({ state: "gone" }));
    expect(plan(undefined)).toMatchObject({
      gone: "The Cluster is not there any more.",
      writes: [{ verb: "delete", target: target() }],
    });
  });

  it("lists the Nodes as it is opened and not before, once for each opening, and its plan reads the answer", async () => {
    runInAction(() => now.set(reads));
    host.answer.mockResolvedValue({
      status: 200,
      body: {
        items: [
          {
            metadata: {
              name: "node-1",
              annotations: {
                "cluster.x-k8s.io/cluster-name": HEALTHY,
                "cluster.x-k8s.io/cluster-namespace": HEALTHY,
              },
            },
          },
        ],
      },
    });

    const first = deleteClusterActionOf(target(), source);
    const second = deleteClusterActionOf(target(), source);

    expect(first.plan(undefined).waiting).toBe("Looking whether this is the cluster that you are in.");
    expect(host.requests).toEqual([]);
    await act(async () => first.opened?.(new AbortController().signal));
    expect(host.requests.map(({ method, url }) => `${method} ${url}`)).toEqual(["GET /api/v1/nodes"]);
    expect(first.plan(undefined).waiting).toBeUndefined();
    expect(first.plan(undefined).lists?.[0]).toEqual({
      title: "Look at this first",
      tone: "warning",
      lines: [
        "This may be the cluster that you are in: the Node node-1 is marked as a machine of it. If it is, the deletion stops halfway and leaves the rest at your provider.",
      ],
    });
    // Nothing is kept from one opening to the next.
    expect(second.plan(undefined).waiting).toBe("Looking whether this is the cluster that you are in.");
    await act(async () => second.opened?.(new AbortController().signal));
    expect(host.requests).toHaveLength(2);
  });
});

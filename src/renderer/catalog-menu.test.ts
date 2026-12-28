// @vitest-environment jsdom

import { Common } from "@freelensapp/extensions";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../test/freelens-extensions";
import { installCatalogMenu, tellDroppedClusters } from "./catalog-menu";
import { MainChannel } from "./writes/cluster-writes";

import type { Renderer } from "@freelensapp/extensions";

import type { ReactElement } from "react";

// U4 of SPEC-0022, the menu of the catalog (P12, P13), and the word on the clusters that main dropped (P8). The words
// are written by hand.

const LABELS = {
  "cluster-api/management": "gone-from-the-catalog",
  "cluster-api/namespace": "default",
  "cluster-api/cluster": "md",
  "cluster-api/uid": "uid-md",
  "cluster-api/server": "10.10.0.20:6443",
  "cluster-api/credential": "token",
};

function menuOf({
  source = "cluster-api",
  labels = LABELS as Record<string, string | undefined>,
  name = "md (default)",
} = {}) {
  const entity = new Common.Catalog.KubernetesCluster({
    metadata: { uid: "entry-id", name, source, labels },
    status: { phase: "disconnected" },
    spec: { kubeconfigPath: "/data/entry-id.yaml", kubeconfigContext: "md" },
  });
  const navigate = vi.fn<(path: string) => void>();
  const menuItems: Common.Catalog.CatalogEntityContextMenu[] = [];

  Common.Catalog.kubernetesClusterCategory.emit("contextMenuOpen", entity, { menuItems, navigate });
  return { navigate, menuItems };
}

const titlesOf = ({ menuItems }: ReturnType<typeof menuOf>) => menuItems.map(({ title, icon }) => ({ title, icon }));

// Opens the menu, takes "Remove from Freelens" and gives the dialog of the host that it opened.
function removalDialog() {
  const item = menuOf().menuItems.find(({ title }) => title === "Remove from Freelens");

  void item?.onClick();
  expect(host.confirmDialogs).toHaveLength(1);
  return host.confirmDialogs[0];
}

let takeAway: () => void;

beforeEach(() => {
  host.reset();
  MainChannel.createInstance({} as Renderer.LensExtension);
  takeAway = installCatalogMenu();
});

afterEach(() => {
  cleanup();
  takeAway();
  MainChannel.resetInstance();
  vi.useRealTimers();
});

describe("the menu of an entry in the catalog (SPEC-0022, P12, P13)", () => {
  it("gains Settings and Remove from Freelens, each with an icon, without which the toolbar leaves it out", () => {
    expect(titlesOf(menuOf())).toEqual([
      { title: "Settings", icon: "settings" },
      { title: "Remove from Freelens", icon: "delete" },
    ]);
  });

  it.each([
    ["of a kubeconfig file", { source: "local", labels: {} }],
    ["of a kubeconfig file, with labels of these names", { source: "local" }],
    ["of this source with no label of an entry", { labels: {} }],
    ["of this source with a label that is not set", { labels: { ...LABELS, "cluster-api/uid": undefined } }],
  ])("gains nothing for a cluster %s, whose event comes too", (_what, entity) => {
    expect(titlesOf(menuOf(entity))).toEqual([]);
  });

  it("gains nothing once the extension took it away, and is taken away alone", () => {
    const other = vi.fn();

    Common.Catalog.kubernetesClusterCategory.on("contextMenuOpen", other);
    takeAway();
    expect(titlesOf(menuOf())).toEqual([]);
    expect(other).toHaveBeenCalledTimes(1);
  });

  it("opens the page of the host with its preferences", () => {
    const { menuItems, navigate } = menuOf();

    void menuItems[0].onClick();
    expect(navigate.mock.calls).toEqual([["/entity/entry-id/settings"]]);
  });
});

describe("a removal from the catalog (SPEC-0022, P12)", () => {
  it("asks first, in the words of the shared confirmation, and hands nothing to main meanwhile", () => {
    const { message, labelOk } = removalDialog();
    const { container } = render(message as ReactElement);

    expect([...container.querySelectorAll("p")].map((line) => line.textContent)).toEqual([
      "Remove md (default) from Freelens",
      "What is read and written",
      "The file of its kubeconfig, on this computer: deleted",
      "What happens then",
      "md (default) is disconnected and leaves the catalog. The workload cluster is not touched.",
      "Keep in mind",
      "Its credential still works until it ends, for who has another copy.",
    ]);
    expect(labelOk).toBe("Remove");
    expect(host.invoke).not.toHaveBeenCalled();
  });

  it("hands main the labels of the entry, and says that it is done", async () => {
    host.invoke.mockResolvedValue({ state: "removed" });
    await removalDialog().ok?.();
    expect(host.invoke.mock.calls).toEqual([
      [
        "kubeconfig",
        {
          verb: "kubeconfig",
          act: "remove",
          management: "gone-from-the-catalog",
          namespace: "default",
          name: "md",
          uid: "uid-md",
        },
      ],
    ]);
    expect(host.requests).toEqual([]);
    expect(host.notifications).toEqual([{ kind: "ok", message: "The cluster md (default) is no longer in Freelens." }]);
  });

  it("tells the path of a file that stayed, as an error", async () => {
    host.invoke.mockResolvedValue({ state: "removed", left: "/data/entry-id.yaml" });
    await removalDialog().ok?.();
    expect(host.notifications).toEqual([
      {
        kind: "error",
        message: "It could not delete /data/entry-id.yaml, which holds a credential: delete it yourself.",
      },
    ]);
  });

  // The dialog of the host shows a rejection in words of its own (SPEC-0018, H5).
  it.each([
    [
      "is busy",
      () => Promise.resolve({ state: "busy" }),
      "Freelens is still busy with another kubeconfig, or its window to choose a file is open. End that first, then try again.",
    ],
    [
      "does not answer",
      () => Promise.reject(new Error("a part of a credential")),
      "Freelens did not answer: look at the section Access before you try again.",
    ],
  ])("never rejects, and tells by itself that main %s", async (_what, answer, words) => {
    host.invoke.mockImplementation(answer);
    await expect(Promise.resolve(removalDialog().ok?.())).resolves.toBeUndefined();
    expect(host.notifications).toEqual([{ kind: "error", message: `Remove md (default) from Freelens: ${words}` }]);
  });
});

describe("the clusters that main dropped as it started (SPEC-0022, P8)", () => {
  it("are told in one notification each, by their names, an error but for what only stayed behind", async () => {
    host.invoke.mockResolvedValue({
      state: "dropped",
      copies: [
        { name: "md", was: "entry" },
        { name: "", was: "entry" },
        { name: "md", was: "file" },
      ],
    });
    await tellDroppedClusters();
    expect(host.notifications).toEqual([
      {
        kind: "error",
        message:
          "The cluster md left Freelens: what was kept about it could not be read, so its kubeconfig was deleted. Add it again from its details.",
      },
      {
        kind: "error",
        message:
          "A cluster that was added from its details left Freelens: what was kept about it could not be read, so its kubeconfig was deleted. Add it again.",
      },
      {
        kind: "ok",
        message: "The kubeconfig of md was still on this computer, with no entry in Freelens: it is deleted now.",
      },
    ]);
    expect(host.invoke).toHaveBeenCalledTimes(1);
  });

  it("are nothing to say when there is none", async () => {
    host.invoke.mockResolvedValue({ state: "dropped", copies: [] });
    await tellDroppedClusters();
    expect(host.notifications).toEqual([]);
    expect(host.invoke).toHaveBeenCalledTimes(1);
  });

  it("are asked for once more after 5 seconds, when main had no channel yet", async () => {
    vi.useFakeTimers();
    host.invoke.mockRejectedValueOnce(new Error("No handler registered"));
    host.invoke.mockResolvedValueOnce({ state: "dropped", copies: [{ name: "md", was: "entry" }] });

    const told = tellDroppedClusters();

    await vi.advanceTimersByTimeAsync(4999);
    expect(host.invoke).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await told;
    expect(host.invoke).toHaveBeenCalledTimes(2);
    expect(host.notifications).toHaveLength(1);
  });

  it("are left to main, in silence, when it does not answer the second time either", async () => {
    vi.useFakeTimers();
    host.invoke.mockRejectedValue(new Error("No handler registered"));

    const told = tellDroppedClusters();

    await vi.advanceTimersByTimeAsync(60_000);
    await expect(told).resolves.toBeUndefined();
    expect(host.invoke).toHaveBeenCalledTimes(2);
    expect(host.notifications).toEqual([]);
  });
});

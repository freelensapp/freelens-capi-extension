import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../test/freelens-extensions";
import { ENTRY_LABELS } from "../common/kubeconfig/messages";
import { handleVisits } from "./visits";

import type { Main } from "@freelensapp/extensions";

import type { StubCluster } from "../../test/freelens-extensions";
import type { NodeIdentity } from "../common/views/node-identity";
import type { Visit } from "../common/visits/messages";

// Main's side of a visit (SPEC-0023, "Going there", 1, 2; P6, P7, P10): what it refuses with nothing done, and the one
// visit that it keeps, for the frame of its cluster alone, once.

const LABELS = {
  [ENTRY_LABELS.management]: "management",
  [ENTRY_LABELS.namespace]: "default",
  [ENTRY_LABELS.cluster]: "workload",
  [ENTRY_LABELS.uid]: "uid-cluster",
};
const PROVE: NodeIdentity = {
  kind: "Machine",
  namespace: "default",
  name: "md-0-abc",
  cluster: { namespace: "default", name: "workload", uid: "uid-cluster" },
  node: "node-1",
  providerID: "docker:////node-1",
  machineID: "machine-id",
};
const TO_WORKLOAD: Visit = { cluster: "workload", target: { kind: "Node", name: "node-1" } };
const TO_MANAGEMENT: Visit = {
  cluster: "management",
  target: { kind: "Machine", namespace: "default", name: "md-0-abc" },
};

const entry = (id: string, status: StubCluster["status"], labels: StubCluster["labels"] = {}): StubCluster => ({
  id,
  name: `${id}-entry`,
  status,
  labels,
});
// What a frame gets for a message to main, called as the host calls a handler.
const call = async (channel: string, message?: unknown) => await host.ipc.handlers.get(channel)?.({}, message);
const visit = (message: unknown) => call("visit", message);
const take = (cluster: unknown) => call("take", cluster);

// Nothing was done: the window stays, no frame is told, and no visit waits for either cluster.
async function expectNothingDone() {
  expect(host.navigateWindow).not.toHaveBeenCalled();
  expect(host.ipc.sent).toEqual([]);
  expect(await take("workload")).toBeUndefined();
  expect(await take("management")).toBeUndefined();
}

beforeEach(() => {
  vi.useFakeTimers();
  host.reset();
  host.setClusters([entry("management", "connected"), entry("workload", "connected")]);
  handleVisits({} as Main.LensExtension);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("a visit that main accepts (SPEC-0023, Going there, 1)", () => {
  it("moves the window to the cluster, tells every frame with no argument, and is kept", async () => {
    expect([...host.ipc.handlers.keys()]).toEqual(["visit", "take"]);
    expect(await visit(TO_WORKLOAD)).toBe("opened");
    expect(host.navigateWindow.mock.calls).toEqual([["/cluster/workload"]]);
    expect(host.ipc.sent).toEqual([{ way: "broadcast", channel: "arrive", args: [] }]);
    expect(await take("workload")).toEqual({ visit: TO_WORKLOAD, late: false });
  });

  it("is kept before the window moves, for a frame that is quicker than the answer", async () => {
    let taken: unknown;

    host.navigateWindow.mockImplementation(async () => void take("workload").then((answer) => (taken = answer)));
    await visit(TO_WORKLOAD);

    expect(taken).toEqual({ visit: TO_WORKLOAD, late: false });
  });

  it("is not kept when the window does not move, so that nothing opens later by itself, and the frame hears of it", async () => {
    host.navigateWindow.mockImplementation(() => {
      throw new Error("no window");
    });

    await expect(visit(TO_WORKLOAD)).rejects.toThrow("no window");
    expect(host.ipc.sent).toEqual([]);
    expect(await take("workload")).toBeUndefined();
  });

  it("connects an entry that SPEC-0022 made for the Cluster of the proof", async () => {
    host.setClusters([entry("workload", "disconnected", LABELS)]);

    expect(await visit({ ...TO_WORKLOAD, prove: PROVE })).toBe("opened");
    expect(host.navigateWindow.mock.calls).toEqual([["/cluster/workload"]]);
    expect(await take("workload")).toEqual({ visit: { ...TO_WORKLOAD, prove: PROVE }, late: false });
  });
});

describe("a visit that main refuses, with nothing done (SPEC-0023, P6)", () => {
  it.each(["connecting", "disconnected", "disconnecting"] as const)(
    "goes to no entry that is %s, when nothing asks to connect it",
    async (status) => {
      host.setClusters([entry("workload", status, LABELS)]);

      expect(await visit(TO_WORKLOAD)).toBe("not-connected");
      await expectNothingDone();
    },
  );

  it("goes to no entry that left the catalog, with a proof or not", async () => {
    host.setClusters([]);

    expect(await visit(TO_WORKLOAD)).toBe("not-connected");
    expect(await visit({ ...TO_WORKLOAD, prove: PROVE })).toBe("not-connected");
    await expectNothingDone();
  });

  it.each<[string, StubCluster["labels"]]>([
    ["no label, which the user added by hand", {}],
    ["no label of the management cluster", { ...LABELS, [ENTRY_LABELS.management]: "" }],
    ["no label of the namespace", without(ENTRY_LABELS.namespace)],
    ["no label of the Cluster", without(ENTRY_LABELS.cluster)],
    ["no label of the uid", without(ENTRY_LABELS.uid)],
    ["the label of another namespace", { ...LABELS, [ENTRY_LABELS.namespace]: "other" }],
    ["the label of another Cluster", { ...LABELS, [ENTRY_LABELS.cluster]: "other" }],
    ["the uid of an earlier Cluster of the same name", { ...LABELS, [ENTRY_LABELS.uid]: "uid-earlier" }],
  ])("connects no entry with %s", async (_what, labels) => {
    host.setClusters([entry("workload", "disconnected", labels)]);

    expect(await visit({ ...TO_WORKLOAD, prove: PROVE })).toBe("not-connected");
    await expectNothingDone();
  });

  it("connects no entry for a proof that does not know the uid of its Cluster, even one with no label of it", async () => {
    const prove = { ...PROVE, cluster: { namespace: "default", name: "workload" } };

    for (const labels of [LABELS, without(ENTRY_LABELS.uid)]) {
      host.setClusters([entry("workload", "disconnected", labels)]);
      expect(await visit({ ...TO_WORKLOAD, prove })).toBe("not-connected");
    }
    await expectNothingDone();
  });

  it.each<[string, unknown]>([
    ["a key more", { ...TO_WORKLOAD, url: "/settings" }],
    ["a namespace on a Node", { cluster: "workload", target: { kind: "Node", namespace: "a", name: "node-1" } }],
    ["a name that is a path", { cluster: "workload", target: { kind: "Node", name: "../x" } }],
    ["nothing in it", undefined],
  ])("throws on a message with %s, a defect", async (_what, message) => {
    await expect(visit(message)).rejects.toThrow("Not a visit");
    await expectNothingDone();
  });
});

describe("the visit that waits (SPEC-0023, Going there, 2)", () => {
  it("is given once", async () => {
    await visit(TO_WORKLOAD);

    expect(await take("workload")).toEqual({ visit: TO_WORKLOAD, late: false });
    expect(await take("workload")).toBeUndefined();
  });

  it("is given to its own cluster alone, and stays for it when another asks", async () => {
    await visit(TO_WORKLOAD);

    expect(await take("management")).toBeUndefined();
    expect(await take("workload")).toEqual({ visit: TO_WORKLOAD, late: false });
  });

  it("gives its place to the next one", async () => {
    await visit(TO_WORKLOAD);
    await visit(TO_MANAGEMENT);

    expect(await take("workload")).toBeUndefined();
    expect(await take("management")).toEqual({ visit: TO_MANAGEMENT, late: false });
  });

  it("stays when a later one is refused", async () => {
    await visit(TO_WORKLOAD);
    await visit({ ...TO_WORKLOAD, cluster: "gone" });

    expect(await take("workload")).toEqual({ visit: TO_WORKLOAD, late: false });
  });

  it.each([
    [120_000, false],
    [120_001, true],
  ])("after %i ms is late: %s", async (milliseconds, late) => {
    await visit(TO_WORKLOAD);
    vi.advanceTimersByTime(milliseconds);

    expect(await take("workload")).toEqual({ visit: TO_WORKLOAD, late });
  });

  it("is not given for what is no id, a defect", async () => {
    await visit(TO_WORKLOAD);

    await expect(take(undefined)).rejects.toThrow("Not the id of a cluster");
    await expect(take({ cluster: "workload" })).rejects.toThrow("Not the id of a cluster");
    expect(await take("workload")).toEqual({ visit: TO_WORKLOAD, late: false });
  });
});

function without(label: string): StubCluster["labels"] {
  return Object.fromEntries(Object.entries(LABELS).filter(([key]) => key !== label));
}

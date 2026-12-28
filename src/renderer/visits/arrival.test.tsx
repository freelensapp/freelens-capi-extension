// @vitest-environment jsdom

import { act, cleanup, render } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { ENTRY_LABELS } from "../../common/kubeconfig/messages";
import { handleVisits } from "../../main/visits";
import { VisitArrival } from "./arrival";
import { sendVisit, startVisits } from "./channel";
import { openTarget } from "./open-target";

import type { Main, Renderer } from "@freelensapp/extensions";

import type { StubCluster } from "../../../test/freelens-extensions";
import type { NodeIdentity } from "../../common/views/node-identity";
import type { Visit } from "../../common/visits/messages";

// A visit from the frame that sends it to the frame that opens it, with main between them, on one stub of the channel
// (SPEC-0023, "Going there"; P7, P8, P10; U5).

const PROVE: NodeIdentity = {
  kind: "Machine",
  namespace: "default",
  name: "md-0-abc",
  cluster: { namespace: "default", name: "workload", uid: "uid-cluster" },
  node: "node-1",
  providerID: "docker:////node-1",
  machineID: "machine-id",
  systemUUID: "system-uuid",
};
const POOL_PROVE: NodeIdentity = {
  kind: "MachinePool",
  namespace: "default",
  name: "mp-0",
  cluster: PROVE.cluster,
  node: "node-1",
  nodeUid: "uid-node",
};
const NODE = {
  apiVersion: "v1",
  kind: "Node",
  metadata: { name: "node-1", uid: "uid-node" },
  spec: { providerID: "docker:////node-1" },
  status: { nodeInfo: { machineID: "machine-id", systemUUID: "system-uuid" } },
};
const TO_NODE: Visit = { cluster: "workload", target: { kind: "Node", name: "node-1" } };
const TO_MACHINE: Visit = {
  cluster: "management",
  target: { kind: "Machine", namespace: "default", name: "md-0-abc" },
};
const TO_POOL: Visit = {
  cluster: "management",
  target: { kind: "MachinePool", namespace: "default", name: "mp-0" },
};

const doors = { openMachine: vi.fn(), openMachinePool: vi.fn() };

const entry = (id: string, status: StubCluster["status"], labels: StubCluster["labels"] = {}): StubCluster => ({
  id,
  name: `${id}-entry`,
  status,
  labels,
});
const ADDED = {
  [ENTRY_LABELS.management]: "management",
  [ENTRY_LABELS.namespace]: "default",
  [ENTRY_LABELS.cluster]: "workload",
  [ENTRY_LABELS.uid]: "uid-cluster",
};

// The frame of a cluster comes: what it mounts asks for the visit of that cluster. The active cluster of the stub is
// one for every frame, so a case has one frame that is there at a time, or gives each its cluster in turn.
function comeFrame(cluster: string, { strict = false } = {}) {
  host.activeCluster = { id: cluster, name: `${cluster}-entry` };
  return render(<VisitArrival doors={doors} />, strict ? { wrapper: StrictMode } : undefined);
}

const settle = (milliseconds = 0) => act(() => vi.advanceTimersByTimeAsync(milliseconds));
const invoked = (channel: string) => host.ipc.sent.filter((each) => each.channel === channel).map((each) => each.args);

function expectNothingOpened() {
  expect(host.showDetails).not.toHaveBeenCalled();
  expect(doors.openMachine).not.toHaveBeenCalled();
  expect(doors.openMachinePool).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.useFakeTimers();
  host.reset();
  doors.openMachine.mockReset();
  doors.openMachinePool.mockReset();
  host.setClusters([entry("management", "connected"), entry("workload", "connected", ADDED)]);
  host.getResource.mockResolvedValue(NODE);
  globalThis.history.replaceState(undefined, "", "/overview");
  handleVisits({} as Main.LensExtension);
  startVisits({} as Renderer.LensExtension);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("a visit to the frame of another cluster (SPEC-0023, P7)", () => {
  it("opens the Node in the details of the host, in a frame that is there, and asks that cluster nothing", async () => {
    comeFrame("workload");
    await settle();
    expectNothingOpened();

    expect(await sendVisit(TO_NODE)).toBe("opened");
    await settle();

    expect(host.showDetails.mock.calls).toEqual([["/api/v1/nodes/node-1", undefined]]);
    expect(host.getResource).not.toHaveBeenCalled();
    expect(host.notifications).toEqual([]);
  });

  it("waits for a frame that comes later", async () => {
    await sendVisit(TO_NODE);
    await settle(9_000);
    expectNothingOpened();

    comeFrame("workload");
    await settle();

    expect(host.showDetails).toHaveBeenCalledTimes(1);
  });

  it.each([
    [TO_MACHINE, doors.openMachine, ["default", "md-0-abc"]],
    [TO_POOL, doors.openMachinePool, ["default", "mp-0"]],
  ])("opens %o through its door", async (visit, door, address) => {
    comeFrame("management");
    await sendVisit(visit);
    await settle();

    expect(door.mock.calls).toEqual([address]);
    expect(doors.openMachine.mock.calls.length + doors.openMachinePool.mock.calls.length).toBe(1);
    expect(host.showDetails).not.toHaveBeenCalled();
  });

  it("opens nothing in the frame of another cluster, which hears of it too", async () => {
    comeFrame("management");
    await sendVisit(TO_NODE);
    await settle();
    expect(invoked("take")).toEqual([["management"], ["management"]]);
    expectNothingOpened();

    comeFrame("workload");
    await settle();
    expect(host.showDetails).toHaveBeenCalledTimes(1);
  });

  it("opens the second alone, when it came in the place of the first", async () => {
    await sendVisit(TO_NODE);
    await sendVisit({ cluster: "workload", target: { kind: "Node", name: "node-2" } });
    comeFrame("workload");
    await settle();

    expect(host.showDetails.mock.calls).toEqual([["/api/v1/nodes/node-2", undefined]]);
  });

  it("is refused for a cluster that disconnected, or left the catalog, meanwhile", async () => {
    comeFrame("workload");
    host.setClusters([entry("workload", "disconnected", ADDED)]);
    expect(await sendVisit(TO_NODE)).toBe("not-connected");
    host.setClusters([]);
    expect(await sendVisit(TO_NODE)).toBe("not-connected");
    await settle();

    expect(host.navigateWindow).not.toHaveBeenCalled();
    expectNothingOpened();
  });

  it("waits until the frame has its start page, which would close the details (H5)", async () => {
    globalThis.history.replaceState(undefined, "", "/");
    comeFrame("workload");
    await sendVisit(TO_NODE);
    await settle(5_000);
    expectNothingOpened();

    globalThis.history.replaceState(undefined, "", "/overview");
    await settle(100);
    expect(host.showDetails).toHaveBeenCalledTimes(1);
  });

  it("sends messages of the fields of the spec alone, and tells the frames with no argument (P10)", async () => {
    comeFrame("workload");
    await sendVisit({ ...TO_NODE, prove: PROVE });
    await settle();

    expect(host.ipc.sent).toEqual([
      { way: "invoke", channel: "take", args: ["workload"] },
      {
        way: "invoke",
        channel: "visit",
        args: [
          {
            cluster: "workload",
            target: { kind: "Node", name: "node-1" },
            prove: {
              kind: "Machine",
              namespace: "default",
              name: "md-0-abc",
              cluster: { namespace: "default", name: "workload", uid: "uid-cluster" },
              node: "node-1",
              providerID: "docker:////node-1",
              machineID: "machine-id",
              systemUUID: "system-uuid",
            },
          },
        ],
      },
      { way: "broadcast", channel: "arrive", args: [] },
      { way: "invoke", channel: "take", args: ["workload"] },
    ]);
  });
});

describe("the mount that takes a visit (SPEC-0023, Going there, 2)", () => {
  it("opens it once where the effects run twice, though the first of them takes it", async () => {
    await sendVisit(TO_NODE);
    comeFrame("workload", { strict: true });
    await settle();

    expect(invoked("take")).toEqual([["workload"], ["workload"]]);
    expect(host.showDetails).toHaveBeenCalledTimes(1);
  });

  it("opens it though the component goes while the answer is on its way", async () => {
    await sendVisit(TO_NODE);
    comeFrame("workload").unmount();
    await settle();

    expect(host.showDetails).toHaveBeenCalledTimes(1);
  });

  it("hears of no visit once it is gone", async () => {
    comeFrame("workload").unmount();
    await settle();
    await sendVisit(TO_NODE);
    await settle();

    expect(host.ipc.listeners.size).toBe(0);
    expect(invoked("take")).toHaveLength(1);
  });

  it("asks nothing again when it is drawn again, and opens with the doors of then", async () => {
    const later = { openMachine: vi.fn(), openMachinePool: vi.fn() };
    const { rerender } = comeFrame("management");

    rerender(<VisitArrival doors={later} />);
    await settle();
    expect(invoked("take")).toHaveLength(1);

    await sendVisit(TO_MACHINE);
    await settle();
    expect(later.openMachine.mock.calls).toEqual([["default", "md-0-abc"]]);
    expect(doors.openMachine).not.toHaveBeenCalled();
  });

  it("says nothing when main does not answer, not as an uncaught error either, nor in a frame with no cluster", async () => {
    const uncaught = vi.fn();

    process.on("unhandledRejection", uncaught);
    host.ipc.handlers.clear();
    host.invoke.mockRejectedValue(new Error("No handler registered for 'take'"));
    comeFrame("workload");
    await settle();
    host.activeCluster = undefined;
    render(<VisitArrival doors={doors} />);
    await settle();

    // Node tells of a rejection that nobody took after the microtasks, and the clock of these cases is not the real one.
    vi.useRealTimers();
    await new Promise((resolve) => setTimeout(resolve, 0));
    process.off("unhandledRejection", uncaught);

    expect(uncaught).not.toHaveBeenCalled();
    expect(invoked("take")).toHaveLength(1);
    expect(host.notifications).toEqual([]);
    expectNothingOpened();
  });
});

describe("a late visit (SPEC-0023, Going there, 3)", () => {
  it.each<[Visit, string, string]>([
    [TO_NODE, "workload", "workload-entry is connected. Open the Node again."],
    [{ ...TO_NODE, prove: PROVE }, "workload", "workload-entry is connected. Open the Node again from its Machine."],
    [
      { ...TO_NODE, prove: POOL_PROVE },
      "workload",
      "workload-entry is connected. Open the Node again from its MachinePool.",
    ],
    [TO_MACHINE, "management", "management-entry is connected. Open the Machine again from its Node."],
    [TO_POOL, "management", "management-entry is connected. Open the MachinePool again from its Node."],
  ])("opens nothing and says so: %o", async (visit, cluster, message) => {
    await sendVisit(visit);
    await settle(120_001);
    comeFrame(cluster);
    await settle();

    expect(host.notifications).toEqual([{ kind: "info", message }]);
    expect(host.getResource).not.toHaveBeenCalled();
    expectNothingOpened();
  });

  it("is one too whose frame has no start page two minutes after", async () => {
    globalThis.history.replaceState(undefined, "", "/");
    comeFrame("workload");
    await sendVisit(TO_NODE);
    await settle(119_900);
    expect(host.notifications).toEqual([]);
    await settle(200);

    expect(host.notifications).toEqual([
      { kind: "info", message: "workload-entry is connected. Open the Node again." },
    ]);
    expectNothingOpened();
  });
});

describe("the proof as a visit arrives after Connect and open (SPEC-0023, P3, P5, P8)", () => {
  // The entry connects as the window goes to it.
  const connect = async (prove: NodeIdentity = PROVE) => {
    host.setClusters([entry("workload", "disconnected", ADDED)]);
    expect(await sendVisit({ ...TO_NODE, prove })).toBe("opened");
    host.setClusters([entry("workload", "connected", ADDED)]);
    comeFrame("workload");
    await settle();
  };

  it.each([PROVE, POOL_PROVE])("sends one GET to the cluster of the frame, and opens the Node of %o", async (prove) => {
    await connect(prove);

    expect(host.getResource.mock.calls).toEqual([["workload", { apiVersion: "v1", kind: "Node", name: "node-1" }]]);
    expect(host.showDetails.mock.calls).toEqual([["/api/v1/nodes/node-1", undefined]]);
    expect(host.notifications).toEqual([]);
  });

  it.each<[string, () => Promise<unknown>, string]>([
    [
      "another Node of that name",
      async () => ({ ...NODE, spec: { providerID: "docker:////other" } }),
      "workload-entry has a Node node-1, but not the one of this Machine: its provider ID differs.",
    ],
    ["no Node of that name", async () => null, "workload-entry has no Node node-1 now."],
    [
      "a refusal",
      async () => Promise.reject(new Error('nodes "node-1" is forbidden')),
      'workload-entry could not say: nodes "node-1" is forbidden',
    ],
  ])("opens nothing with %s, and says it", async (_what, answer, message) => {
    host.getResource.mockImplementation(answer);
    await connect();

    expect(host.notifications).toEqual([{ kind: "error", message }]);
    expect(host.getResource).toHaveBeenCalledTimes(1);
    expectNothingOpened();
  });

  it("opens nothing with no answer in 10 seconds, and says it", async () => {
    host.getResource.mockReturnValue(new Promise(() => undefined));
    await connect();
    expect(host.notifications).toEqual([]);
    await settle(10_000);

    expect(host.notifications).toEqual([{ kind: "error", message: "workload-entry did not answer in 10 seconds." }]);
    expectNothingOpened();
  });

  it("waits for a catalog that says connecting a moment more, and not for ever", async () => {
    await sendVisit({ ...TO_NODE, prove: PROVE });
    host.setClusters([entry("workload", "connecting", ADDED)]);
    comeFrame("workload");
    await settle(1_000);
    expect(host.getResource).not.toHaveBeenCalled();
    host.setClusters([entry("workload", "connected", ADDED)]);
    await settle(100);
    expect(host.showDetails).toHaveBeenCalledTimes(1);

    await sendVisit({ ...TO_NODE, prove: PROVE });
    host.setClusters([entry("workload", "connecting", ADDED)]);
    await settle(10_100);
    expect(host.notifications).toEqual([
      {
        kind: "error",
        message: "workload-entry could not say: Cluster not available. Ensure cluster is connected.",
      },
    ]);
    expect(host.showDetails).toHaveBeenCalledTimes(1);
  });
});

describe("the opening of an object in its own frame (SPEC-0023, P7)", () => {
  it("needs a door for a Machine and none for a Node", () => {
    openTarget({ kind: "Node", name: "node-1" });
    expect(host.showDetails).toHaveBeenCalledTimes(1);
    expect(() => openTarget(TO_MACHINE.target)).toThrow("No door to a Machine");
  });
});

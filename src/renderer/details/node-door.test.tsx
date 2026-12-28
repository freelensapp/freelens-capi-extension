// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { ENTRY_LABELS } from "../../common/kubeconfig/messages";
import { VISIT_CHANNEL } from "../../common/visits/messages";
import { startVisits } from "../visits/channel";
import { NODE_DOOR, NODE_DOOR_CHOICE, NODE_DOOR_CONNECT, NODE_DOOR_LINE, NodeDoor } from "./node-door";

import type { StubCluster } from "../../../test/freelens-extensions";
import type { NodeFacts, NodeIdentity } from "../../common/views/node-identity";
import type { SearchFrom } from "../../common/views/node-search";
import type { Visit } from "../../common/visits/messages";
import type { NodeDoorProps } from "./node-door";

// The name that opens an object in whichever cluster it is, with its line (SPEC-0023, P1, P3, P6, P8; U3), over the
// search, the read and the channel as they are: what leaves the frame is what the stub of the host was asked for. Which
// cluster is asked, and each line, are the cases of `node-search.test.ts`.

const HERE = "frame-cluster";
const MACHINE: NodeIdentity = {
  kind: "Machine",
  namespace: "default",
  name: "md-0-x7k2p-9vq4d",
  cluster: { namespace: "default", name: "md", uid: "uid-of-md" },
  node: "worker-0",
  providerID: "docker:////worker-0",
  machineID: "machine-id",
  systemUUID: "system-uuid",
};
const FROM_MACHINE: SearchFrom = { side: "owner", identity: MACHINE };
const NODE: NodeFacts = {
  name: "worker-0",
  uid: "uid-of-worker-0",
  providerID: "docker:////worker-0",
  machineID: "machine-id",
  systemUUID: "system-uuid",
  clusterName: "md",
  clusterNamespace: "default",
  machine: MACHINE.name,
};
const FROM_NODE: SearchFrom = { side: "node", node: NODE };

const NODE_OBJECT = {
  apiVersion: "v1",
  kind: "Node",
  metadata: {
    name: "worker-0",
    uid: "uid-of-worker-0",
    annotations: {
      "cluster.x-k8s.io/cluster-name": "md",
      "cluster.x-k8s.io/cluster-namespace": "default",
      "cluster.x-k8s.io/machine": MACHINE.name,
    },
  },
  spec: { providerID: "docker:////worker-0" },
  status: { nodeInfo: { machineID: "machine-id", systemUUID: "system-uuid" } },
};

const machineObject = (uid: string) => ({
  apiVersion: "cluster.x-k8s.io/v1beta2",
  kind: "Machine",
  metadata: { namespace: "default", name: MACHINE.name, uid },
  spec: { clusterName: "md", providerID: "docker:////worker-0" },
  status: {
    nodeRef: { name: "worker-0" },
    nodeInfo: { machineID: "machine-id", systemUUID: "system-uuid" },
  },
});

function entry(id: string, status: StubCluster["status"] = "connected", labels: StubCluster["labels"] = {}) {
  return { id, name: `the ${id}`, status, labels };
}

// The entry that SPEC-0022 made for the Cluster of the Machine.
const made = (status: StubCluster["status"]) =>
  entry("workload", status, { [ENTRY_LABELS.uid]: "uid-of-md", [ENTRY_LABELS.management]: HERE });

const openCluster = vi.fn<NodeDoorProps["openCluster"]>();
const doors = { openMachine: vi.fn(), openMachinePool: vi.fn() };
// What holds the control, as the row of a list or the frame of a drawer: it hears no click of it.
const around = vi.fn();

function viewOf(props: Partial<NodeDoorProps> = {}) {
  return (
    <div onClick={around}>
      <NodeDoor name="worker-0" from={FROM_MACHINE} openCluster={openCluster} doors={doors} {...props} />
    </div>
  );
}

const button = () => screen.getByTestId<HTMLButtonElement>(NODE_DOOR);
const line = () => screen.getByRole("status");
const lines = () => [...line().children].map((each) => each.textContent);
const described = () => document.getElementById(button().getAttribute("aria-describedby") ?? "")?.textContent;
const press = (element: HTMLElement = button()) => act(async () => fireEvent.click(element));
const visits = () => host.ipc.sent.map(({ channel, args }) => ({ channel, args }));

// An answer that a case gives when it wants, for each cluster asked.
function heldAnswers() {
  const answers = new Map<string, (object: unknown) => void>();

  host.getResource.mockImplementation((cluster) => new Promise((resolve) => void answers.set(cluster, resolve)));
  return (cluster: string, object: unknown) => act(async () => answers.get(cluster)?.(object));
}

const main = vi.fn<(visit: Visit) => Promise<string>>();

beforeEach(() => {
  host.reset();
  main.mockReset().mockResolvedValue("opened");
  host.ipc.handlers.set(VISIT_CHANNEL, (_event, visit) => main(visit as Visit));
  startVisits({} as never);
  openCluster.mockReset();
  doors.openMachine.mockReset();
  doors.openMachinePool.mockReset();
  around.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the name, before a press (SPEC-0023, P1, P3, P4, P9)", () => {
  it("is a button with the name alone in its first span, described by the tooltip, with an empty live region, and asks for nothing", () => {
    host.setClusters([entry(HERE), made("connected")]);
    const { container } = render(viewOf());

    expect(button().type).toBe("button");
    expect(button().textContent).toBe("worker-0");
    expect(container.querySelector("span")?.textContent).toBe("worker-0");
    // The walk of the pass follows the buttons that say what they open, and this one opens nothing of the frame.
    expect(button().hasAttribute("data-capi-opens")).toBe(false);
    expect(button().disabled).toBe(false);
    expect(button().getAttribute("aria-busy")).toBe("false");
    expect(described()).toBe("Opens this Node in the workload.");
    expect(line()).toBe(screen.getByTestId(NODE_DOOR_LINE));
    expect(line().textContent).toBe("");
    expect(host.getResource).not.toHaveBeenCalled();
    expect(host.ipc.sent).toEqual([]);
    expect(host.requests).toEqual([]);
  });

  it("shows the tooltip on the focus of the keyboard too, and takes it away with the focus", () => {
    host.setClusters([entry(HERE)]);
    render(viewOf());

    expect(screen.queryByRole("tooltip")).toBeNull();
    act(() => button().focus());
    expect(screen.getByRole("tooltip").textContent).toBe(
      "Looks for this Node in the connected clusters of Freelens, and opens it there.",
    );
    act(() => button().blur());
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("has a tooltip that follows a cluster that connects, and one that comes", () => {
    host.setClusters([entry(HERE)]);
    render(viewOf());
    expect(described()).toMatch(/^Looks for this Node/);

    act(() => host.setClusters([entry(HERE), made("disconnected")]));
    expect(described()).toBe("Opens this Node in the workload, which is not connected yet.");

    act(() => host.setClusters([entry(HERE), made("connected")]));
    expect(described()).toBe("Opens this Node in the workload.");
    expect(host.getResource).not.toHaveBeenCalled();
  });

  it.each([
    ["a pool that names a Node ../x", { side: "owner", identity: { ...MACHINE, node: "../x" } }],
    ["a Node that claims a Machine ../../secrets/x", { side: "node", node: { ...NODE, machine: "../../secrets/x" } }],
    ["a Node that claims an empty Machine", { side: "node", node: { ...NODE, machine: "" } }],
  ] satisfies [string, SearchFrom][])("is text with no button for %s, with what stands beside it", (_which, from) => {
    const nameRef = { current: null as HTMLSpanElement | null };

    host.setClusters([entry(HERE)]);
    render(viewOf({ name: "the claim", from, nameRef, children: <i>copy</i> }));

    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(nameRef.current?.textContent).toBe("the claim");
    expect(screen.getByText("copy")).toBeDefined();
  });

  it("holds what stands beside it between the name and the line, and gives the element of the name", () => {
    const nameRef = { current: null as HTMLSpanElement | null };

    render(viewOf({ nameRef, children: <i>copy</i> }));

    const beside = screen.getByText("copy");

    expect(nameRef.current?.textContent).toBe("worker-0");
    expect(button().compareDocumentPosition(beside) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(beside.compareDocumentPosition(line()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("a press (SPEC-0023, P3, P7, P8)", () => {
  it("in the cluster of the frame opens the details of the host here, with no visit", async () => {
    host.setClusters([entry(HERE)]);
    host.getResource.mockResolvedValue(NODE_OBJECT);
    render(viewOf());

    await press();

    expect(host.getResource.mock.calls).toEqual([[HERE, { apiVersion: "v1", kind: "Node", name: "worker-0" }]]);
    expect(host.showDetails.mock.calls.map(([path]) => path)).toEqual(["/api/v1/nodes/worker-0"]);
    expect(host.ipc.sent).toEqual([]);
    expect(line().textContent).toBe("");
    expect(button().getAttribute("aria-busy")).toBe("false");
    // As every button of the details, it keeps its click from what holds it.
    expect(around).not.toHaveBeenCalled();
  });

  it("from a Node in the cluster of the frame opens the Machine through the doors of the extension", async () => {
    host.setClusters([entry(HERE)]);
    host.getResource.mockResolvedValue(machineObject("uid-1"));
    render(viewOf({ name: MACHINE.name, from: FROM_NODE }));

    await press();

    expect(doors.openMachine.mock.calls).toEqual([["default", MACHINE.name]]);
    expect(host.showDetails).not.toHaveBeenCalled();
    expect(host.ipc.sent).toEqual([]);
  });

  it("in another cluster sends one visit, its keys whole, with nothing to prove, and leaves no line", async () => {
    host.setClusters([entry(HERE), made("connected")]);
    host.getResource.mockResolvedValue(NODE_OBJECT);
    render(viewOf());

    await press();

    expect(visits()).toEqual([
      { channel: VISIT_CHANNEL, args: [{ cluster: "workload", target: { kind: "Node", name: "worker-0" } }] },
    ]);
    expect(host.showDetails).not.toHaveBeenCalled();
    expect(line().textContent).toBe("");
  });

  it("says where it looks, keeps the focus with aria-busy, and a second press does nothing meanwhile, not in the same moment either", async () => {
    const answer = heldAnswers();

    host.setClusters([entry(HERE), made("connected")]);
    render(viewOf());
    button().focus();

    await act(async () => {
      fireEvent.click(button());
      fireEvent.click(button());
    });
    expect(lines()).toEqual(["Looking for this Node in the workload."]);
    expect(button().getAttribute("aria-busy")).toBe("true");
    expect(button().disabled).toBe(false);
    expect(document.activeElement).toBe(button());

    await press();
    expect(host.getResource).toHaveBeenCalledTimes(1);

    await answer("workload", null);
    expect(lines()).toEqual(["the workload has no Node worker-0 now."]);
    expect(button().getAttribute("aria-busy")).toBe("false");
    expect(document.activeElement).toBe(button());
    expect(host.ipc.sent).toEqual([]);

    // The line stays until the next press, which looks again.
    await press();
    expect(host.getResource).toHaveBeenCalledTimes(2);
    expect(lines()).toEqual(["Looking for this Node in the workload."]);
  });

  it("asks the clusters of the moment of the press, in StrictMode too, which mounts the control twice", async () => {
    host.setClusters([entry(HERE)]);
    host.getResource.mockResolvedValue(NODE_OBJECT);
    render(<StrictMode>{viewOf()}</StrictMode>);
    act(() => host.setClusters([entry(HERE), made("connected")]));

    await press();

    expect(host.getResource.mock.calls.map(([cluster]) => cluster)).toEqual(["workload"]);
    expect(visits()).toHaveLength(1);
  });

  it("with nothing found shows a line for each thing to say, and the name of the Cluster in the last as a button to its details", async () => {
    host.setClusters([entry(HERE), entry("other")]);
    host.getResource.mockImplementation(async (cluster) => {
      if (cluster === "other") throw new Error('nodes "worker-0" is forbidden');
      return null;
    });
    render(viewOf());

    await press();

    expect(lines()).toEqual([
      "No cluster that answered has this Node.",
      'the other could not say: nodes "worker-0" is forbidden',
      "Connect the workload cluster md, or add it to Freelens, then try again.",
    ]);

    const cluster = screen.getByRole("button", { name: "md" });

    expect(line().contains(cluster)).toBe(true);
    expect(cluster.getAttribute("data-capi-opens")).toBe("cluster:default/md");
    fireEvent.click(cluster);
    expect(openCluster.mock.calls).toEqual([["default", "md"]]);
    expect(around).not.toHaveBeenCalled();
  });

  it("says what the button of the Cluster opens in the words of the view that gives them", async () => {
    host.setClusters([entry(HERE)]);
    host.getResource.mockResolvedValue(null);
    render(viewOf({ opensCluster: (_namespace, name) => `node:the/root/${name}` }));

    await press();

    expect(screen.getByRole("button", { name: "md" }).getAttribute("data-capi-opens")).toBe("node:the/root/md");
  });

  it.each([
    [
      "refuses the visit",
      () => main.mockResolvedValue("not-connected"),
      "the workload is not connected any more. Connect it, then try again.",
    ],
    [
      "fails",
      () => main.mockRejectedValue(new Error("no window")),
      "Freelens could not go to the workload. Try again.",
    ],
  ])("says why nothing opened when main %s, and looks again at the next press", async (_what, set, words) => {
    set();
    host.setClusters([entry(HERE), made("connected")]);
    host.getResource.mockResolvedValue(NODE_OBJECT);
    render(viewOf());

    await press();
    expect(lines()).toEqual([words]);
    expect(button().getAttribute("aria-busy")).toBe("false");

    main.mockResolvedValue("opened");
    await press();
    expect(host.getResource).toHaveBeenCalledTimes(2);
    expect(line().textContent).toBe("");
  });
});

describe("a search that is dropped (SPEC-0023, The requests)", () => {
  it("by the close of the details opens nothing when its answer comes", async () => {
    const answer = heldAnswers();

    host.setClusters([entry(HERE), made("connected")]);
    const { unmount } = render(viewOf());

    await press();
    unmount();
    await answer("workload", NODE_OBJECT);

    expect(host.ipc.sent).toEqual([]);
    expect(host.showDetails).not.toHaveBeenCalled();
  });

  it("by a press on another name of the same list, which alone opens and has its line", async () => {
    const answers = new Map<string, (object: unknown) => void>();
    const poolDoor = (name: string) => (
      <li data-testid={name}>
        <NodeDoor
          name={name}
          from={{
            side: "owner",
            identity: {
              kind: "MachinePool",
              namespace: "default",
              name: "mp-0",
              cluster: MACHINE.cluster,
              node: name,
              nodeUid: `uid-of-${name}`,
            },
          }}
          openCluster={openCluster}
        />
      </li>
    );
    const buttonOf = (name: string) => within(screen.getByTestId(name)).getByTestId(NODE_DOOR);
    const lineOf = (name: string) => within(screen.getByTestId(name)).getByRole("status").textContent;
    const answer = (name: string) =>
      act(async () => answers.get(name)?.({ ...NODE_OBJECT, metadata: { name, uid: `uid-of-${name}` } }));

    host.setClusters([entry(HERE), made("connected")]);
    host.getResource.mockImplementation(
      (_cluster, { name }) => new Promise((resolve) => void answers.set(name ?? "", resolve)),
    );
    render(
      <ul>
        {poolDoor("node-0")}
        {poolDoor("node-1")}
        {poolDoor("node-2")}
      </ul>,
    );

    await press(buttonOf("node-0"));
    await press(buttonOf("node-1"));
    expect(lineOf("node-0")).toBe("");
    expect(buttonOf("node-0").getAttribute("aria-busy")).toBe("false");
    expect(lineOf("node-1")).toBe("Looking for this Node in the workload.");
    expect(buttonOf("node-1").getAttribute("aria-busy")).toBe("true");

    // The end of the first does not end the second: it still ignores a second press, and a third name drops it.
    await press(buttonOf("node-1"));
    expect(host.getResource).toHaveBeenCalledTimes(2);
    await press(buttonOf("node-2"));
    expect(lineOf("node-1")).toBe("");
    await answer("node-0");
    await answer("node-1");
    expect(visits()).toEqual([]);
    await answer("node-2");

    expect(visits()).toEqual([
      { channel: VISIT_CHANNEL, args: [{ cluster: "workload", target: { kind: "Node", name: "node-2" } }] },
    ]);

    // And the first one works again.
    await press(buttonOf("node-0"));
    await answer("node-0");
    expect(visits()).toHaveLength(2);
  });

  it("by another object in the same place says nothing under its name and opens nothing", async () => {
    const answer = heldAnswers();

    host.setClusters([entry(HERE), made("connected")]);
    const { rerender } = render(viewOf());

    await press();
    rerender(viewOf({ name: "worker-1", from: { side: "owner", identity: { ...MACHINE, node: "worker-1" } } }));
    expect(button().textContent).toBe("worker-1");
    expect(line().textContent).toBe("");
    expect(button().getAttribute("aria-busy")).toBe("false");
    await answer("workload", NODE_OBJECT);
    expect(host.ipc.sent).toEqual([]);
    expect(line().textContent).toBe("");

    // From a Node, the Node is the place: another Node that claims the same Machine is another.
    rerender(viewOf({ name: MACHINE.name, from: FROM_NODE }));
    await press();
    expect(line().textContent).not.toBe("");
    rerender(viewOf({ name: MACHINE.name, from: { side: "node", node: { ...NODE, name: "worker-9" } } }));
    expect(line().textContent).toBe("");
  });

  it("not by a new version of the same object, which keeps the line", async () => {
    host.setClusters([entry(HERE), made("connected")]);
    host.getResource.mockResolvedValue(null);
    const { rerender } = render(viewOf());

    await press();
    rerender(viewOf({ from: { side: "owner", identity: { ...MACHINE, machineID: "another" } } }));

    expect(lines()).toEqual(["the workload has no Node worker-0 now."]);
  });
});

describe('"Connect and open" (SPEC-0023, P6; Scenario 2)', () => {
  const question =
    "the workload is not connected. Freelens connects it, then opens the Node. Nothing is changed in either cluster.";

  it("asks before it connects, with nothing sent, and sends one visit that holds what the arrival proves, also when it is pressed twice", async () => {
    let connected: (outcome: string) => void = () => undefined;

    main.mockImplementation(() => new Promise((resolve) => void (connected = resolve)));
    host.setClusters([entry(HERE), made("disconnected")]);
    render(viewOf());

    await press();
    expect(lines()).toEqual([question]);
    expect(host.getResource).not.toHaveBeenCalled();
    expect(host.ipc.sent).toEqual([]);

    const connect = screen.getByTestId(NODE_DOOR_CONNECT);

    expect(connect.textContent).toBe("Connect and open");
    // The line is the question alone, as a screen reader says it.
    expect(line().contains(connect)).toBe(false);
    connect.focus();
    await act(async () => {
      fireEvent.click(connect);
      fireEvent.click(connect);
    });

    const visit = { cluster: "workload", target: { kind: "Node", name: "worker-0" }, prove: MACHINE };

    expect(visits()).toEqual([{ channel: VISIT_CHANNEL, args: [visit] }]);
    // Its button is gone, so the focus is on the name, which works until main answers.
    expect(screen.queryByTestId(NODE_DOOR_CONNECT)).toBeNull();
    expect(document.activeElement).toBe(button());
    expect(button().getAttribute("aria-busy")).toBe("true");
    expect(lines()).toEqual([question]);
    await press();
    expect(visits()).toHaveLength(1);

    await act(async () => connected("opened"));
    expect(line().textContent).toBe("");
    expect(button().getAttribute("aria-busy")).toBe("false");
    expect(host.getResource).not.toHaveBeenCalled();
    expect(around).not.toHaveBeenCalled();
  });

  it("says that main refuses the visit", async () => {
    main.mockResolvedValue("not-connected");
    host.setClusters([entry(HERE), made("disconnected")]);
    render(viewOf());

    await press();
    await press(screen.getByTestId(NODE_DOOR_CONNECT));

    expect(lines()).toEqual(["the workload is not connected any more. Connect it, then try again."]);
    expect(screen.queryByTestId(NODE_DOOR_CONNECT)).toBeNull();
  });
});

describe("more than one cluster with the proof (SPEC-0023, F6)", () => {
  it("offers a button for each entry, and opens the one that is pressed, with nothing to prove", async () => {
    host.setClusters([entry(HERE), entry("first"), entry("second")]);
    host.getResource.mockImplementation(async (cluster) => (cluster === HERE ? null : machineObject(`uid-${cluster}`)));
    render(viewOf({ name: MACHINE.name, from: FROM_NODE }));

    await press();
    expect(lines()).toEqual(["2 clusters have a Machine that matches this Node. Open the one in:"]);
    expect(host.ipc.sent).toEqual([]);

    const choices = screen.getAllByTestId(NODE_DOOR_CHOICE);

    expect(choices.map((choice) => choice.textContent)).toEqual(["the first", "the second"]);
    expect(choices.some((choice) => line().contains(choice))).toBe(false);
    await press(choices[1]);

    const target = { kind: "Machine", namespace: "default", name: MACHINE.name };

    expect(visits()).toEqual([{ channel: VISIT_CHANNEL, args: [{ cluster: "second", target }] }]);
    expect(screen.queryAllByTestId(NODE_DOOR_CHOICE)).toEqual([]);
    expect(line().textContent).toBe("");
    expect(document.activeElement).toBe(button());
    expect(around).not.toHaveBeenCalled();
  });
});

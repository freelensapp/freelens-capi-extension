// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { viewHostOfMocks } from "../../../test/view-host";
import { NODE_DOOR } from "./node-door";
import { NODE_PANEL, NodePanel } from "./node-panel";

import type { NodePanelProps } from "./node-panel";

// The section "Cluster API" in the details of a Node of the host (SPEC-0023, P2, P3, P9; U4).

const PREFIX = "cluster.x-k8s.io";
const CLUSTER = { "cluster-name": "freelens-capi-md", "cluster-namespace": "default" };
const OF_MACHINE = { ...CLUSTER, machine: "md-0-x7k2p-9vq4d", "owner-kind": "MachineSet", "owner-name": "md-0-x7k2p" };
const OF_POOL = { ...CLUSTER, "owner-kind": "MachinePool", "owner-name": "mp-0" };

function nodeWith(annotations: Record<string, string> | undefined) {
  return {
    apiVersion: "v1",
    kind: "Node",
    metadata: {
      name: "worker-0",
      uid: "uid-of-worker-0",
      annotations:
        annotations === undefined
          ? undefined
          : Object.fromEntries(Object.entries(annotations).map(([key, value]) => [`${PREFIX}/${key}`, value])),
    },
    spec: { providerID: "docker:////worker-0" },
    status: { nodeInfo: { machineID: "machine-id", systemUUID: "system-uuid" } },
  } as unknown as NodePanelProps["object"];
}

function panelOf(annotations: Record<string, string> | undefined) {
  const viewHost = viewHostOfMocks();

  return { viewHost, ...render(<NodePanel object={nodeWith(annotations)} {...viewHost} />) };
}

// The rows, each by the end of its test id, its name and its value with no hidden text.
function rows() {
  return [...screen.getByTestId(NODE_PANEL).querySelectorAll<HTMLElement>("[data-drawer-item]")].map((row) => {
    const value = row.querySelector(".value")?.cloneNode(true) as HTMLElement;

    for (const hidden of value.querySelectorAll("[hidden]")) hidden.remove();
    return [
      row.dataset.testid?.slice(NODE_PANEL.length + 1),
      row.querySelector("[data-drawer-item-name]")?.textContent,
      value.textContent,
    ];
  });
}

beforeEach(() => {
  host.reset();
  host.setClusters([{ id: "frame-cluster", name: "workload", status: "connected", labels: {} }]);
});
afterEach(cleanup);

describe("the section Cluster API on a Node (SPEC-0023, P2)", () => {
  it.each([
    ["with no annotation at all", undefined],
    ["of no Cluster", { machine: "md-0-x7k2p-9vq4d" }],
    ["with the name of a Cluster alone", { ...OF_MACHINE, "cluster-namespace": undefined as unknown as string }],
    ["with the namespace of a Cluster alone", { ...OF_MACHINE, "cluster-name": undefined as unknown as string }],
    ["with an empty name of a Cluster", { ...OF_MACHINE, "cluster-name": "" }],
  ])("draws nothing, not even a title, on a Node %s", (_which, annotations) => {
    const { container } = panelOf(annotations);

    expect(container.innerHTML).toBe("");
  });

  it("shows the Cluster and the owner as text and the Machine as a button, and sends nothing as it is drawn", () => {
    panelOf(OF_MACHINE);

    expect(within(screen.getByTestId(NODE_PANEL)).getByText("Cluster API")).toBeDefined();
    expect(rows()).toEqual([
      ["cluster", "Cluster", "default/freelens-capi-md"],
      ["machine", "Machine", "md-0-x7k2p-9vq4d"],
      ["owner", "Owner", "MachineSet md-0-x7k2p"],
    ]);
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["md-0-x7k2p-9vq4d"]);
    expect(host.getResource).not.toHaveBeenCalled();
    expect(host.ipc.sent).toEqual([]);
    expect(host.requests).toEqual([]);
  });

  it("shows the Machine pool in the place of the last two for a Node of a MachinePool with no Machine", () => {
    panelOf(OF_POOL);

    expect(rows()).toEqual([
      ["cluster", "Cluster", "default/freelens-capi-md"],
      ["machine-pool", "Machine pool", "mp-0"],
    ]);
    expect(screen.getByTestId(NODE_DOOR).textContent).toBe("mp-0");
  });

  it("shows the Machine and its owner for a Node of a MachinePool with a Machine", () => {
    panelOf({ ...OF_POOL, machine: "mp-0-worker" });

    expect(rows().slice(1)).toEqual([
      ["machine", "Machine", "mp-0-worker"],
      ["owner", "Owner", "MachinePool mp-0"],
    ]);
  });

  it.each([
    ["with neither", CLUSTER, []],
    ["with an owner of another kind and no Machine", { ...OF_POOL, "owner-kind": "MachineSet" }, []],
    ["with a MachinePool of no name", { ...CLUSTER, "owner-kind": "MachinePool" }, []],
    ["with an empty Machine, which is a claim and names none", { ...OF_POOL, machine: "" }, []],
    ["with a Machine and the kind of its owner alone", { ...CLUSTER, machine: "m", "owner-kind": "x" }, ["machine"]],
    ["with a Machine and the name of its owner alone", { ...CLUSTER, machine: "m", "owner-name": "x" }, ["machine"]],
  ])("shows the Cluster, and no row of what the Node does not name, %s", (_which, annotations, others) => {
    panelOf(annotations);

    expect(rows().map(([row]) => row)).toEqual(["cluster", ...others]);
  });

  it("draws a claim that is no name as text, with no button (P9)", () => {
    panelOf({ ...OF_MACHINE, machine: "../../secrets/x" });

    expect(rows()[1]).toEqual(["machine", "Machine", "../../secrets/x"]);
    expect(screen.queryByRole("button")).toBeNull();
    cleanup();

    panelOf({ ...OF_MACHINE, "cluster-namespace": "kube-system/secrets" });
    expect(rows()[1]).toEqual(["machine", "Machine", "md-0-x7k2p-9vq4d"]);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it.each([
    ["Machine", OF_MACHINE, "openMachine", "md-0-x7k2p-9vq4d"],
    ["MachinePool", OF_POOL, "openMachinePool", "mp-0"],
  ] as const)(
    "opens the %s of a cluster that manages itself by the door of its page (Scenario 7)",
    async (kind, annotations, open, name) => {
      host.getResource.mockResolvedValue({
        apiVersion: "cluster.x-k8s.io/v1beta2",
        kind,
        metadata: { namespace: "default", name, uid: "uid-of-the-owner" },
        spec: { clusterName: "freelens-capi-md", providerID: "docker:////worker-0" },
        status: {
          nodeRef: { name: "worker-0" },
          nodeInfo: { machineID: "machine-id", systemUUID: "system-uuid" },
          nodeRefs: [{ name: "worker-0", uid: "uid-of-worker-0" }],
        },
      });

      const { viewHost } = panelOf(annotations);

      await act(async () => fireEvent.click(screen.getByTestId(NODE_DOOR)));

      expect(host.getResource.mock.calls).toEqual([
        ["frame-cluster", { apiVersion: "cluster.x-k8s.io/v1beta2", kind, namespace: "default", name }],
      ]);
      expect(viewHost[open].mock.calls).toEqual([["default", name]]);
      expect(host.ipc.sent).toEqual([]);
    },
  );
});

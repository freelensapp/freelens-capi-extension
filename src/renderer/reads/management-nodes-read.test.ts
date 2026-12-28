import { Renderer } from "@freelensapp/extensions";
import { autorun } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { managementNodesRead, NODES_SECONDS } from "./management-nodes-read";

import type { StubAnswer } from "../../../test/freelens-extensions";
import type { ManagementNodes } from "../../common/views/self-managed";

// The one list of the Nodes of the management cluster (SPEC-0026, P5, P11; U4), over the client of the stub: what leaves
// the frame, what is kept of the answer, and what the confirmation reads of it at each second.

const ONE = {
  kind: "Node",
  apiVersion: "v1",
  metadata: {
    name: "md-0-abcde",
    uid: "uid-node",
    labels: { "kubernetes.io/hostname": "md-0-abcde" },
    annotations: {
      "cluster.x-k8s.io/cluster-name": "md",
      "cluster.x-k8s.io/cluster-namespace": "default",
      "cluster.x-k8s.io/machine": "md-0-abcde-m",
    },
  },
  spec: { podCIDR: "10.244.0.0/24", providerID: "docker:////md-0-abcde" },
  status: { addresses: [{ type: "InternalIP", address: "172.18.0.4" }], nodeInfo: { kubeletVersion: "v1.37.0" } },
};
const OTHER = { metadata: { name: "management-control-plane" }, spec: {} };
const LIST: StubAnswer = { status: 200, body: { kind: "NodeList", apiVersion: "v1", items: [ONE, OTHER] } };
const READ: ManagementNodes = {
  state: "read",
  nodes: [
    { name: "md-0-abcde", clusterName: "md", clusterNamespace: "default", providerID: "docker:////md-0-abcde" },
    { name: "management-control-plane" },
  ],
};

// An answer that comes when the case says.
function held() {
  let answer: (answer: StubAnswer) => void = () => undefined;

  host.answer.mockImplementation(
    () =>
      new Promise<StubAnswer>((resolve) => {
        answer = resolve;
      }),
  );
  return async (given: StubAnswer) => {
    answer(given);
    await pass(0);
  };
}

const pass = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000);

// A read that an observer follows, as the open confirmation does, with each state that it saw.
function started(closing = new AbortController()) {
  const read = managementNodesRead();
  const seen: ManagementNodes[] = [];

  stops.push(autorun(() => seen.push(read.nodes())));
  read.start(closing.signal);
  return { read, seen, closing };
}

let stops: (() => void)[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  host.reset();
});

afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("the list of the Nodes of the management cluster", () => {
  it("is not asked for before the confirmation opens", async () => {
    const read = managementNodesRead();

    await pass(60);
    expect(read.nodes()).toEqual({ state: "reading" });
    expect(host.requests).toEqual([]);
  });

  it("is one GET of the cluster of the frame, with nothing in its query and no body", async () => {
    host.answer.mockResolvedValue(LIST);
    host.activeCluster = { id: "another-frame", name: "another" };
    started();
    await pass(0);

    expect(host.requests).toEqual([
      {
        cluster: "another-frame",
        method: "GET",
        url: "/api/v1/nodes",
        headers: { "content-type": "application/json" },
      },
    ]);
  });

  it("is sent once, however many times it is started", async () => {
    host.answer.mockResolvedValue(LIST);

    const { read, closing } = started();

    read.start(closing.signal);
    await pass(0);
    read.start(new AbortController().signal);
    await pass(60);
    expect(host.requests).toHaveLength(1);
  });

  it("keeps of each Node its name, its two annotations and its provider ID, and nothing else, and says when it was read", async () => {
    host.answer.mockResolvedValue(LIST);

    const { seen } = started();

    await pass(0);
    expect(seen).toEqual([{ state: "reading" }, READ]);
  });

  it("is late after 5 seconds with no answer, and not before, and an answer at the seventh still counts", async () => {
    const answer = held();
    const { read, seen } = started();

    expect(NODES_SECONDS).toBe(5);
    await pass(4.999);
    expect(read.nodes()).toEqual({ state: "reading" });
    await pass(0.001);
    expect(read.nodes()).toEqual({ state: "late" });
    await pass(2);
    await answer(LIST);
    expect(seen).toEqual([{ state: "reading" }, { state: "late" }, READ]);
  });

  it("is not late any more once it was answered in time", async () => {
    host.answer.mockResolvedValue(LIST);

    const { read } = started();

    await pass(0);
    expect(vi.getTimerCount()).toBe(0);
    await pass(60);
    expect(read.nodes()).toEqual(READ);
  });
});

describe("a list that could not be read", () => {
  it.each<[string, StubAnswer, string]>([
    [
      "a refusal, with the words of the cluster",
      {
        status: 403,
        body: {
          kind: "Status",
          code: 403,
          message: 'nodes is forbidden: User "someone" cannot list resource "nodes" at the cluster scope',
        },
      },
      'nodes is forbidden: User "someone" cannot list resource "nodes" at the cluster scope',
    ],
    [
      "another code, with its words",
      { status: 500, body: { message: "etcdserver: request timed out" } },
      "etcdserver: request timed out",
    ],
    ["an answer that holds no list", { status: 200, body: { kind: "Status" } }, ""],
    ["an answer whose items are no list", { status: 200, body: { kind: "NodeList", items: null } }, ""],
    ["an empty answer", { status: 200, body: "" }, ""],
  ])("fails on %s", async (_what, answer, message) => {
    host.answer.mockResolvedValue(answer);

    const { seen } = started();

    await pass(0);
    expect(seen).toEqual([{ state: "reading" }, { state: "failed", message }]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("fails, and sends nothing, in a frame with no cluster", async () => {
    host.activeCluster = undefined;

    const { read } = started();

    await pass(0);
    expect(read.nodes()).toEqual({ state: "failed", message: "This frame has no cluster." });
    expect(host.requests).toEqual([]);
  });

  it("fails after it was late too", async () => {
    const answer = held();
    const { seen } = started();

    await pass(6);
    await answer({ status: 500, body: { message: "too late" } });
    expect(seen).toEqual([{ state: "reading" }, { state: "late" }, { state: "failed", message: "too late" }]);
  });
});

describe("the closing of the confirmation", () => {
  it("ends the GET itself, and not what is told of it alone", async () => {
    const get = vi.fn(async (_path: string, _params: unknown, _init: { signal: AbortSignal }) => LIST.body);
    const client = { get } as unknown as ReturnType<typeof Renderer.K8sApi.KubeJsonApi.forCluster>;

    vi.spyOn(Renderer.K8sApi.KubeJsonApi, "forCluster").mockReturnValue(client);

    const { closing } = started();

    expect(get.mock.calls.map(([, , init]) => init.signal?.aborted)).toEqual([false]);
    closing.abort();
    expect(get.mock.calls.map(([, , init]) => init.signal?.aborted)).toEqual([true]);
    await pass(0);
  });

  it("ends the request and its timer, and tells nothing after it", async () => {
    const answer = held();
    const { seen, closing } = started();

    await pass(1);
    closing.abort();
    await pass(0);
    expect(vi.getTimerCount()).toBe(0);
    await answer(LIST);
    await pass(60);
    expect(seen).toEqual([{ state: "reading" }]);
  });

  it("ends the timer at once, before the client ends its request", () => {
    held();

    const { closing } = started();

    expect(vi.getTimerCount()).toBe(1);
    closing.abort();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("sends nothing when it came first", async () => {
    const closing = new AbortController();

    closing.abort();
    started(closing);
    await pass(60);
    expect(host.requests).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { ANSWER_MILLISECONDS, askOtherCluster } from "./other-cluster-read";

import type { StubCluster } from "../../../test/freelens-extensions";
import type { VisitTarget } from "../../common/visits/messages";

// The one GET of another cluster (SPEC-0023, "The requests", P3, P9; U1): what it sends, whole, when it sends nothing,
// and what each answer of the host is (H2).

const NODE: VisitTarget = { kind: "Node", name: "node-1" };
const NOT_CONNECTED = "Cluster not available. Ensure cluster is connected.";

const entry = (status: StubCluster["status"]): StubCluster => ({
  id: "other",
  name: "other-entry",
  status,
  labels: {},
});
const ask = (target: VisitTarget = NODE, signal = new AbortController().signal) =>
  askOtherCluster("other", target, signal);

beforeEach(() => {
  vi.useFakeTimers();
  host.reset();
  host.setClusters([entry("connected")]);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("the request to another cluster (SPEC-0023, The requests, P3)", () => {
  it.each<[VisitTarget, object]>([
    [NODE, { apiVersion: "v1", kind: "Node", name: "node-1" }],
    [
      { kind: "Machine", namespace: "default", name: "md-0-abc" },
      { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Machine", namespace: "default", name: "md-0-abc" },
    ],
    [
      { kind: "MachinePool", namespace: "default", name: "mp-0" },
      { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "MachinePool", namespace: "default", name: "mp-0" },
    ],
  ])("for %o is one GET by its name", async (target, query) => {
    host.getResource.mockResolvedValue(null);
    await ask(target);

    expect(host.getResource.mock.calls).toEqual([["other", query]]);
  });

  it.each(["connecting", "disconnected", "disconnecting"] as const)(
    "is not sent to a cluster that is %s, and answers as the host would",
    async (status) => {
      host.setClusters([entry(status)]);

      expect(await ask()).toEqual({ state: "refused", words: NOT_CONNECTED });
      expect(host.getResource).not.toHaveBeenCalled();
    },
  );

  it("is not sent to a cluster that is not in the catalog", async () => {
    host.setClusters([]);

    expect(await ask()).toEqual({ state: "refused", words: NOT_CONNECTED });
    expect(host.getResource).not.toHaveBeenCalled();
  });

  it.each<[VisitTarget]>([
    [{ kind: "Node", name: "../x" }],
    [{ kind: "Node", name: "" }],
    [{ kind: "Machine", namespace: "default", name: "../../secrets/x" }],
    [{ kind: "Machine", namespace: "../x", name: "md-0-abc" }],
  ])("is not sent for %o, whose name is no DNS name (P9)", async (target) => {
    await expect(ask(target)).rejects.toThrow("Not a DNS name");
    expect(host.getResource).not.toHaveBeenCalled();
  });
});

describe("the answer of another cluster (SPEC-0023, H2)", () => {
  const object = { apiVersion: "v1", kind: "Node", metadata: { name: "node-1" } };

  it.each<[string, () => Promise<unknown>, object]>([
    ["the object", async () => object, { state: "object", object }],
    ["none", async () => null, { state: "none" }],
    ["no object at all", async () => "<html>", { state: "unnamed" }],
    [
      "a refusal, in the words of the server",
      async () => Promise.reject(new Error('nodes "node-1" is forbidden')),
      { state: "refused", words: 'nodes "node-1" is forbidden' },
    ],
    [
      "no answer of the server",
      async () => Promise.reject(new Error("fetch failed")),
      { state: "refused", words: "fetch failed" },
    ],
    [
      "an error that the host does not name",
      async () => Promise.reject(new Error("Unknown error")),
      { state: "unnamed" },
    ],
    ["an error with no words", async () => Promise.reject(new Error("")), { state: "unnamed" }],
  ])("is told when it is %s, and leaves no timer", async (_what, answer, expected) => {
    host.getResource.mockImplementation(answer);

    expect(await ask()).toEqual(expected);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("is late after 10 seconds and not before, and one that comes then changes nothing", async () => {
    const answer = Promise.withResolvers<unknown>();
    const told = vi.fn();

    host.getResource.mockReturnValue(answer.promise);
    void ask().then(told);

    await vi.advanceTimersByTimeAsync(9_999);
    expect(told).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(told.mock.calls).toEqual([[{ state: "late" }]]);
    expect(ANSWER_MILLISECONDS).toBe(10_000);

    answer.resolve(object);
    await vi.advanceTimersByTimeAsync(0);
    expect(told).toHaveBeenCalledTimes(1);
    expect(host.getResource).toHaveBeenCalledTimes(1);
  });

  it("is dropped as soon as the signal is aborted, with its timer", async () => {
    const controller = new AbortController();
    const answer = Promise.withResolvers<unknown>();

    host.getResource.mockReturnValue(answer.promise);

    const asked = expect(ask(NODE, controller.signal)).rejects.toThrow("closed");

    controller.abort(new Error("closed"));
    await asked;
    expect(vi.getTimerCount()).toBe(0);
    answer.reject(new Error("too late"));
    await vi.advanceTimersByTimeAsync(0);
  });

  it("is not asked for with a signal that is aborted already", async () => {
    await expect(ask(NODE, AbortSignal.abort(new Error("closed")))).rejects.toThrow("closed");
    expect(host.getResource).not.toHaveBeenCalled();
  });
});

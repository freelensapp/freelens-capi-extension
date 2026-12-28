import { describe, expect, it } from "vitest";
import { CAPTURE } from "../../../test/fixture-sets";
import { clusterViewOf } from "./cluster-view";
import { NO_READS, reduceReads, WHOLE_CLUSTER } from "./read-state";

import type { KubeObjectData } from "../status/index";
import type { ReadEvent, ReadFailure, ReadsState } from "./read-state";

// The state of a view of one Cluster (SPEC-0004, P25, P31, "The states that are not the happy one"), from the reads of
// the namespace of its Cluster: loading, found, not found, and a namespace that could not be read, or read again.

const KEY = "/apis/cluster.x-k8s.io/v1beta2/clusters#1";
const NAMESPACE = "freelens-capi-healthy";

const cluster = {
  apiVersion: "cluster.x-k8s.io/v1beta2",
  kind: "Cluster",
  metadata: { name: "freelens-capi-healthy", namespace: NAMESPACE },
};
const elsewhere = { ...cluster, metadata: { name: "freelens-capi-healthy", namespace: "freelens-capi-paused" } };

const refused: ReadFailure = { refused: true, message: `clusters.cluster.x-k8s.io is forbidden in "${NAMESPACE}"` };
const failed: ReadFailure = { refused: false, message: "the connection was reset" };

function readsOf(...events: ReadEvent[]): ReadsState {
  return [{ type: "filter-changed", namespaces: [NAMESPACE], selectedAll: false } as ReadEvent, ...events].reduce(
    reduceReads,
    NO_READS,
  );
}

const started: ReadEvent = { type: "load-started", kind: KEY, id: 1, namespaces: [NAMESPACE] };
const ended: ReadEvent = { type: "load-ended", kind: KEY, id: 1, overWholeCluster: false, followed: true, at: CAPTURE };

describe("the state of a view of one Cluster", () => {
  it("is loading until the read of the namespace of its Cluster has ended", () => {
    expect(clusterViewOf(readsOf(started), { key: KEY, items: [cluster] }, NAMESPACE, cluster.metadata.name)).toEqual({
      state: "pending",
    });
  });

  it("finds the Cluster by its namespace and its name, in a namespace that was read", () => {
    const view = clusterViewOf(
      readsOf(started, ended),
      { key: KEY, items: [elsewhere, cluster] },
      NAMESPACE,
      "freelens-capi-healthy",
    );

    expect(view).toEqual({ state: "found", cluster });
  });

  it("finds no Cluster of that name in its namespace, which was read", () => {
    expect(
      clusterViewOf(readsOf(started, ended), { key: KEY, items: [elsewhere] }, NAMESPACE, "freelens-capi-healthy"),
    ).toEqual({
      state: "not-found",
    });
  });

  it("says that its namespace was refused, with the failure, never that the Cluster is not there", () => {
    const view = clusterViewOf(
      readsOf(started, { type: "load-failed", kind: KEY, id: 1, failure: refused }, ended),
      { key: KEY, items: [] },
      NAMESPACE,
      "freelens-capi-healthy",
    );

    expect(view).toMatchObject({ state: "not-read", refused: true, refresh: undefined });
    expect(view.state === "not-read" && view.load?.failures).toEqual([refused]);
  });

  it("says that its namespace failed, not refused, when one failure is not a refusal", () => {
    const view = clusterViewOf(
      readsOf(started, { type: "load-failed", kind: KEY, id: 1, failure: failed }, ended),
      { key: KEY, items: [] },
      NAMESPACE,
      "freelens-capi-healthy",
    );

    expect(view).toMatchObject({ state: "not-read", refused: false });
  });

  it("finds a Cluster that is in the store while a load refused in another namespace holds the Clusters back (Partial)", () => {
    const both = [NAMESPACE, "freelens-capi-paused"];
    const reads = [
      { type: "filter-changed", namespaces: both, selectedAll: false } as ReadEvent,
      { type: "load-started", kind: KEY, id: 1, namespaces: both } as ReadEvent,
      {
        type: "load-failed",
        kind: KEY,
        id: 1,
        failure: { refused: true, message: 'clusters.cluster.x-k8s.io is forbidden in "freelens-capi-paused"' },
      } as ReadEvent,
      { type: "load-ended", kind: KEY, id: 1, overWholeCluster: false, followed: true, at: CAPTURE } as ReadEvent,
    ].reduce(reduceReads, NO_READS);

    // The host empties the namespace whose list failed, so the store holds the Clusters of the other one alone.
    expect(clusterViewOf(reads, { key: KEY, items: [cluster] }, NAMESPACE, cluster.metadata.name)).toEqual({
      state: "found",
      cluster,
    });
    expect(clusterViewOf(reads, { key: KEY, items: [cluster] }, "freelens-capi-paused", "a-cluster")).toMatchObject({
      state: "not-read",
      refused: true,
    });
  });

  it("finds a Cluster that is in the store after a refresh of the Clusters failed, and says why another is not there", () => {
    const reads = readsOf(started, ended, { type: "refresh-failed", kind: KEY, failure: failed, at: CAPTURE + 1000 });

    expect(clusterViewOf(reads, { key: KEY, items: [cluster] }, NAMESPACE, cluster.metadata.name)).toEqual({
      state: "found",
      cluster,
    });
    expect(clusterViewOf(reads, { key: KEY, items: [cluster] }, NAMESPACE, "another")).toMatchObject({
      state: "not-read",
    });
  });

  it("says that the Clusters of its namespace could not be read again, with the time of the refresh", () => {
    const view = clusterViewOf(
      readsOf(started, ended, { type: "refresh-failed", kind: KEY, failure: failed, at: CAPTURE + 1000 }),
      { key: KEY, items: [] },
      NAMESPACE,
      "freelens-capi-healthy",
    );

    expect(view).toMatchObject({
      state: "not-read",
      load: undefined,
      refresh: { at: CAPTURE + 1000, failures: [failed] },
    });
  });

  it("says why in a namespace that the filter adds while it selects every one, after a load or a refresh over the whole cluster that failed (P25)", () => {
    const every = (...namespaces: string[]): ReadEvent => ({ type: "filter-changed", namespaces, selectedAll: true });
    const whole: ReadEvent = {
      type: "load-ended",
      kind: KEY,
      id: 1,
      overWholeCluster: true,
      followed: true,
      at: CAPTURE,
    };
    const viewOf = (...events: ReadEvent[]) =>
      clusterViewOf(
        readsOf(every("a"), { ...started, namespaces: ["a"] } as ReadEvent, ...events, every("a", NAMESPACE)),
        { key: KEY, items: [] },
        NAMESPACE,
        cluster.metadata.name,
      );

    expect(viewOf({ type: "load-failed", kind: KEY, id: 1, failure: refused }, whole)).toMatchObject({
      state: "not-read",
      refused: true,
      load: { failures: [refused] },
      refresh: undefined,
    });
    expect(viewOf(whole, { type: "refresh-failed", kind: KEY, failure: failed, at: CAPTURE + 1000 })).toMatchObject({
      state: "not-read",
      refused: false,
      load: undefined,
      refresh: { at: CAPTURE + 1000, failures: [failed] },
    });
  });
});

// An ExtensionConfig (SPEC-0015, "What the views read"), whose read the state holds under the namespace "".
describe("the state of a view of one object of a kind with no namespace", () => {
  const extension = {
    apiVersion: "runtime.cluster.x-k8s.io/v1beta2",
    kind: "ExtensionConfig",
    metadata: { name: "discovered" },
  };
  const read = (...events: ReadEvent[]) =>
    readsOf({ type: "load-started", kind: KEY, id: 1, namespaces: [WHOLE_CLUSTER] }, ...events);
  const viewOf = (reads: ReadsState, name = "discovered", items: readonly KubeObjectData[] = [cluster, extension]) =>
    clusterViewOf(reads, { key: KEY, items }, WHOLE_CLUSTER, name);

  it("is loading, then finds it by its name alone, and never an object of a namespace", () => {
    expect(viewOf(read())).toEqual({ state: "pending" });
    expect(viewOf(read(ended))).toEqual({ state: "found", cluster: extension });
    expect(viewOf(read(ended), cluster.metadata.name)).toEqual({ state: "not-found" });
  });

  it("says a read of the whole cluster that was refused", () => {
    expect(viewOf(read({ type: "load-failed", kind: KEY, id: 1, failure: refused }, ended), "discovered", [])).toEqual({
      state: "not-read",
      refused: true,
      load: expect.objectContaining({ failures: [refused] }),
      refresh: undefined,
    });
  });
});

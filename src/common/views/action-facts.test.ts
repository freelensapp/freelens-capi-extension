import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { withCondition } from "../../../test/status-objects";
import { treeSourceOf } from "../../../test/tree-sources";
import { clusterStatusesOf, drainWords, isDeleting, isDoing, topologyFactsOf, writeTargetOf } from "./action-facts";
import { indexContext, StatusMemo } from "./context";

import type { ClusterObject, KubeObjectData, ObjectStatus } from "../status/index";

// The cases of what the actions on an object with Machines share (SPEC-0018, F14; SPEC-0020, P2, P5).

const objectOf = (fields: object) => fields as unknown as KubeObjectData;

describe("the object of a request", () => {
  it("is named by its own apiVersion, with the plural and the kind that the caller gives", () => {
    const metadata = { namespace: "some-namespace", name: "some", uid: "of-some" };

    expect(
      writeTargetOf(objectOf({ apiVersion: "cluster.x-k8s.io/v1beta2", metadata }), "MachineDeployment", "plural"),
    ).toEqual({
      group: "cluster.x-k8s.io",
      version: "v1beta2",
      resource: "plural",
      kind: "MachineDeployment",
      namespace: "some-namespace",
      name: "some",
      uid: "of-some",
    });
  });

  it("is deleting from its deletion timestamp on", () => {
    expect(isDeleting(objectOf({ metadata: {} }))).toBe(false);
    expect(isDeleting(objectOf({ metadata: { deletionTimestamp: "2026-01-01T00:00:00Z" } }))).toBe(true);
  });
});

describe("what the model says of it", () => {
  const statusOf = (activities: unknown) => ({ activities }) as ObjectStatus;

  it("is an activity in any state, and none while it was not read", () => {
    for (const state of ["Progressing", "Blocked", "Unknown"]) {
      const status = statusOf({ state: "read", activities: [{ name: "Upgrading", state }] });

      expect(isDoing(status, "Upgrading")).toBe(true);
      expect(isDoing(status, "Paused")).toBe(false);
    }
    expect(isDoing(statusOf({ state: "none" }), "Upgrading")).toBe(false);
    expect(isDoing(undefined, "Upgrading")).toBe(false);
  });

  const objects = fixtureSet("upgrading") as unknown as KubeObjectData[];
  const cluster = objects.find(({ kind }) => kind === "Cluster") as unknown as ClusterObject;
  const source = treeSourceOf(objects, { providers: READ_NO_DEPLOYMENT });
  const read = {
    index: indexContext({ ...source.objects, clusters: source.clusters }),
    now: CAPTURE,
    memo: new StatusMemo(),
  };

  it("holds its Cluster and the control plane of it, from the reads of the view", () => {
    const { cluster: ofCluster, controlPlane } = clusterStatusesOf(read, { object: cluster });

    expect(ofCluster?.object).toMatchObject({ kind: "Cluster", name: cluster.metadata.name });
    expect(isDoing(ofCluster, "Upgrading")).toBe(true);
    expect(controlPlane?.object).toMatchObject({ kind: "KubeadmControlPlane" });
  });

  it("takes in the tree that of the node of the Cluster", () => {
    const status = statusOf({ state: "none" });
    const asked: string[] = [];
    const statusOfNode = (node: string) => {
      asked.push(node);
      return { status };
    };

    expect(clusterStatusesOf({ ...read, statusOf: statusOfNode }, { object: cluster }).cluster).toBe(status);
    expect(asked).toEqual([`cluster.x-k8s.io/Cluster/${cluster.metadata.name}`]);
  });

  it("holds none of a Cluster that was not read", () => {
    for (const state of ["pending", "not-found"] as const) {
      expect(clusterStatusesOf(read, state)).toEqual({ cluster: undefined, controlPlane: undefined });
    }
  });
});

// The states of the fixtures, with their pauses, are in `scaling.test.ts`, by the number that they hold back.
describe("what holds back a number of the topology (SPEC-0018, F8, F13)", () => {
  const NONE = { paused: false, upgrading: false, deferred: false, failing: false };
  const clusterIn = (state: string) =>
    (fixtureSet(state) as unknown as ClusterObject[]).find(({ kind }) => kind === "Cluster") as ClusterObject;
  const doing = (...activities: object[]) => ({ activities: { state: "read", activities } }) as unknown as ObjectStatus;
  const factsOf = (...activities: object[]) => topologyFactsOf(clusterIn("healthy"), doing(...activities));

  it("is nothing of a Cluster that does nothing, or whose status is not there", () => {
    expect(factsOf()).toEqual(NONE);
    expect(topologyFactsOf(clusterIn("topology-failed"), undefined)).toEqual(NONE);
  });

  it("is an upgrade, deferred when it is Blocked by one of the two reasons, and by no message", () => {
    const upgrading = (state: string, reason: string, message = "") => ({
      name: "Upgrading",
      state,
      condition: { type: "TopologyReconciled", reason, message },
    });

    for (const reason of ["MachineDeploymentsUpgradeDeferred", "MachinePoolsUpgradeDeferred"]) {
      expect(factsOf(upgrading("Blocked", reason))).toEqual({ ...NONE, upgrading: true, deferred: true });
      expect(factsOf(upgrading("Progressing", reason)).deferred).toBe(false);
    }
    // One that waits for a hook is Blocked too.
    expect(factsOf(upgrading("Blocked", "ClusterUpgrading", "MachineDeploymentsUpgradeDeferred"))).toEqual({
      ...NONE,
      upgrading: true,
    });
    expect(factsOf({ name: "Upgrading", state: "Blocked" })).toEqual({ ...NONE, upgrading: true });
    expect(factsOf({ ...upgrading("Blocked", "MachinePoolsUpgradeDeferred"), name: "Rolling out" })).toEqual(NONE);
  });

  it("is a topology that fails, by the condition TopologyReconciled that is False with its reason alone", () => {
    const failed = clusterIn("topology-failed");
    const failing = (cluster: ClusterObject) => topologyFactsOf(cluster, doing()).failing;

    expect(failing(failed)).toBe(true);
    expect(failing(withCondition(failed, "TopologyReconciled", { status: "Unknown" }))).toBe(false);
    expect(failing(withCondition(failed, "TopologyReconciled", { reason: "ClusterUpgrading" }))).toBe(false);
    expect(failing(withCondition(failed, "TopologyReconciled", { type: "Available" }))).toBe(false);
  });
});

describe("the words of the drain (SPEC-0018, F14)", () => {
  it.each([
    [undefined, "with no limit of time."],
    [0, "with no limit of time."],
    [1, "for 1 second at most."],
    [90, "for 90 seconds at most."],
    [60, "for 1 minute at most."],
    [600, "for 10 minutes at most."],
  ])("of %s seconds end in: %s", (seconds, end) => {
    expect(drainWords(seconds)).toBe(`The Node of each is drained first, ${end}`);
  });
});

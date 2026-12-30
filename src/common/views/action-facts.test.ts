import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { withCondition } from "../../../test/status-objects";
import { treeSourceOf } from "../../../test/tree-sources";
import {
  clusterStatusesOf,
  drainWords,
  fieldOfControlPlane,
  fieldOfEntry,
  isDeleting,
  isDoing,
  topologyFactsOf,
  writeTargetOf,
} from "./action-facts";
import { indexContext, StatusMemo } from "./context";
import { MACHINE_DEPLOYMENT_WORKERS, MACHINE_POOL_WORKERS } from "./replica-cells";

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

describe("a field in the topology of a Cluster (SPEC-0018, G2; SPEC-0020, P2)", () => {
  const WORKERS = "/spec/topology/workers";
  const DATE = "2026-01-01T00:00:00Z";
  const clusterOf = (topology?: object) =>
    objectOf({
      apiVersion: "cluster.x-k8s.io/v1beta2",
      metadata: { namespace: "some-namespace", name: "some", uid: "of-some" },
      spec: { topology },
    });
  const target = {
    group: "cluster.x-k8s.io",
    version: "v1beta2",
    resource: "clusters",
    kind: "Cluster",
    namespace: "some-namespace",
    name: "some",
    uid: "of-some",
  };
  const ofEntry = (name: string) =>
    objectOf({ metadata: { labels: { [MACHINE_DEPLOYMENT_WORKERS.nameLabel]: name } } });
  const dateOf = (cluster: KubeObjectData, object = ofEntry("md-0")) =>
    fieldOfEntry(object, MACHINE_DEPLOYMENT_WORKERS, cluster, "/rollout/after");
  const own = { name: "md-0", rollout: { after: DATE } };
  const other = { name: "md-9", rollout: { after: "2025-01-01T00:00:00Z" } };

  it("is that of the entry of the name, by the index that it has now, with one label", () => {
    const at = (index: number) => ({
      target,
      place: {
        guards: [{ path: `${WORKERS}/machineDeployments/${index}/name`, value: "md-0" }],
        path: `${WORKERS}/machineDeployments/${index}/rollout/after`,
        label: "spec.topology.workers.machineDeployments[md-0].rollout.after",
      },
      value: DATE,
    });

    expect(dateOf(clusterOf({ workers: { machineDeployments: [own, other] } }))).toEqual(at(0));
    expect(dateOf(clusterOf({ workers: { machineDeployments: [other, own] } }))).toEqual(at(1));
  });

  it("is in the list of the workers that are asked, with a name as it is in the label", () => {
    const name = "mp.a/b";
    const pool = objectOf({ metadata: { labels: { [MACHINE_POOL_WORKERS.nameLabel]: name } } });

    expect(
      fieldOfEntry(
        pool,
        MACHINE_POOL_WORKERS,
        clusterOf({ workers: { machinePools: [{ name, replicas: 3 }] } }),
        "/replicas",
      ),
    ).toEqual({
      target,
      place: {
        guards: [{ path: `${WORKERS}/machinePools/0/name`, value: name }],
        path: `${WORKERS}/machinePools/0/replicas`,
        label: "spec.topology.workers.machinePools[mp.a/b].replicas",
      },
      value: 3,
    });
  });

  it("is not there without the label, the entry, its list or a topology", () => {
    expect(
      dateOf(clusterOf({ workers: { machineDeployments: [own] } }), objectOf({ metadata: { labels: {} } })),
    ).toBeUndefined();
    for (const topology of [
      { workers: { machineDeployments: [other] } },
      { workers: { machinePools: [own] } },
      { workers: {} },
      {},
      undefined,
    ]) {
      expect(dateOf(clusterOf(topology))).toBeUndefined();
    }
  });

  it("has null for a value that is not set, its place all the same", () => {
    for (const entry of [{ name: "md-0" }, { name: "md-0", rollout: {} }]) {
      expect(dateOf(clusterOf({ workers: { machineDeployments: [entry] } }))).toMatchObject({
        place: { path: `${WORKERS}/machineDeployments/0/rollout/after` },
        value: null,
      });
    }
  });

  it("is, of the control plane, with no guard, also of a topology that does not write it", () => {
    const place = {
      guards: [],
      path: "/spec/topology/controlPlane/rollout/after",
      label: "spec.topology.controlPlane.rollout.after",
    };

    expect(fieldOfControlPlane(clusterOf({ controlPlane: { rollout: { after: DATE } } }), "/rollout/after")).toEqual({
      target,
      place,
      value: DATE,
    });
    expect(fieldOfControlPlane(clusterOf({}), "/rollout/after")).toEqual({ target, place, value: null });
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

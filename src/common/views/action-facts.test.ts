import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, STATES } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { withCondition } from "../../../test/status-objects";
import { ObjectSet } from "../../../test/status-views";
import { treeSourceOf } from "../../../test/tree-sources";
import { SKIP_PREFLIGHT_CHECKS_ANNOTATION } from "../parsers/list-annotation";
import {
  clusterStatusesOf,
  drainWords,
  fieldOfControlPlane,
  fieldOfEntry,
  isDeleting,
  isDoing,
  newMachineHoldOf,
  topologyFactsOf,
  writeTargetOf,
} from "./action-facts";
import { UPGRADE_STEP } from "./cluster-topology";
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

// Which check of a MachineSet is the first to fail, on the sets of the fixtures and on objects made for the case.
describe("what holds a new Machine back (SPEC-0018, F11, F12; SPEC-0021, F5)", () => {
  const statusOf = (...names: string[]) =>
    ({
      activities: { state: "read", activities: names.map((name) => ({ name, state: "Progressing" })) },
    }) as unknown as ObjectStatus;
  const holdsIn = (kind: "KubeadmControlPlane" | "MachineSet" | "MachineDeployment") =>
    Object.fromEntries(
      STATES.flatMap((state) => {
        const set = new ObjectSet(state, fixtureSet(state));

        return set.objects
          .filter((object) => object.kind === kind)
          .flatMap((object) => {
            const cluster = set.clusterOf(object);
            const named = cluster?.spec?.controlPlaneRef as { kind: string; name: string } | undefined;
            const plane = named && set.named(named.kind, named.name);
            const hold = newMachineHoldOf(
              cluster as unknown as KubeObjectData | undefined,
              plane && { object: plane as unknown as KubeObjectData, status: set.statusOf(plane, CAPTURE) },
              object as unknown as KubeObjectData,
            );

            return hold === undefined ? [] : [[object.metadata.name.replace("freelens-capi-", ""), hold]];
          });
      }),
    );
  const versions = (own: string, plane: string) => ({ state: "versions", own, plane });

  it("is, of the MachineSets of the fixtures, that of these alone", () => {
    expect(holdsIn("MachineSet")).toEqual({
      "kamaji-upgrading-md-0-s75j7": "upgrading",
      "kamaji-version-refused-md-0-nmk5k": "upgrading",
      // Its control plane has no status.
      "no-status-set": "provisioning",
      "scaling-up-held-md-0-fn7vm-v7kvn": "upgrading",
      // The control plane has the version of the topology, and these come after it.
      "topology-deferred-md-1-h4dxw-z6rqk": versions("v1.36.4", "v1.37.0"),
      "topology-deferred-md-2-r9gpz-l7csb": versions("v1.36.4", "v1.37.0"),
      "topology-hook-blocked-md-0-5z68p-lg7kt": { state: "upgrade-waits", to: "v1.37.0" },
      "topology-pending-md-0-j8xwd-r5vcl": "upgrading",
      "topology-pending-md-1-q2lpv-n7dbj": "upgrading",
      "topology-pending-md-2-v5nqr-m8jxc": "upgrading",
      "topology-pending-md-3-d9krs-h5qgt": "upgrading",
      "topology-pending-md-4-t4zdj-k9lhb": "upgrading",
      // The control plane has the version of the step, though not yet that of the topology.
      "topology-states-md-0-rz8kw-5xcjq": versions("v1.35.2", "v1.36.4"),
      "topology-states-md-1-jd5hr-c8wtn": versions("v1.35.2", "v1.36.4"),
      "upgrading-md-0-82krw-g5cdv": "upgrading",
    });
  });

  it("is, of the KubeadmControlPlanes of the fixtures, that of the one that waits for its upgrade", () => {
    expect(holdsIn("KubeadmControlPlane")).toEqual({
      "topology-hook-blocked-tgp7l": { state: "upgrade-waits", to: "v1.37.0" },
    });
  });

  const clusterOf = (version?: string, step?: string) =>
    objectOf({
      metadata: { annotations: step === undefined ? {} : { [UPGRADE_STEP]: step } },
      spec: version === undefined ? {} : { topology: { version } },
    });
  const planeOf = (version: unknown, { reports = { versions: [{ version }] }, doing = [] as string[] } = {}) => ({
    object: objectOf({
      apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
      kind: "KubeadmControlPlane",
      metadata: { annotations: { [SKIP_PREFLIGHT_CHECKS_ANNOTATION]: "All" } },
      spec: { version },
      status: reports,
    }),
    status: statusOf(...doing),
  });
  const KUBEADM = { apiGroup: "bootstrap.cluster.x-k8s.io", kind: "KubeadmConfigTemplate", name: "some" };
  const OTHER = { ...KUBEADM, kind: "SomeConfigTemplate" };
  const setOf = (version?: string, configRef: object | undefined = KUBEADM, skip?: string) =>
    objectOf({
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "MachineSet",
      metadata: { annotations: skip === undefined ? {} : { [SKIP_PREFLIGHT_CHECKS_ANNOTATION]: skip } },
      spec: { template: { spec: { version, bootstrap: { configRef } } } },
    });

  it("is an upgrade that waits, to the version of the step when there is one", () => {
    const waits = (to: string) => ({ state: "upgrade-waits", to });
    const holdOf = (asked: string, step?: string) =>
      newMachineHoldOf(clusterOf(asked, step), planeOf("v1.36.4"), setOf("v1.36.4"));

    expect(holdOf("v1.37.0")).toEqual(waits("v1.37.0"));
    expect(holdOf("v1.37.0", "")).toEqual(waits("v1.37.0"));
    expect(holdOf("v1.38.0", "v1.37.0")).toEqual(waits("v1.37.0"));
    expect(holdOf("v1.36.4")).toBeUndefined();
    // The control plane has the step, or the end, whatever the other says.
    expect(holdOf("v1.38.0", "v1.36.4")).toBeUndefined();
    expect(holdOf("v1.36.4", "v1.35.0")).toBeUndefined();
  });

  it("is a control plane that says no version yet, and not one of whose Machines one is provisioning", () => {
    const holdOf = (reports?: object, doing: string[] = []) =>
      newMachineHoldOf(clusterOf(), planeOf("v1.37.0", { reports, doing } as never), setOf("v1.37.0"));

    for (const reports of [{}, { versions: [] }, { version: "" }]) expect(holdOf(reports)).toBe("provisioning");
    expect(holdOf({ version: "v1.37.0" })).toBeUndefined();
    expect(holdOf({ versions: [{ version: "v1.37.0" }] }, ["Provisioning"])).toBeUndefined();
  });

  it("is a control plane that is upgrading, as the model has it", () => {
    expect(
      newMachineHoldOf(clusterOf(), planeOf("v1.37.0", { doing: ["Rolling out", "Upgrading"] }), setOf("v1.37.0")),
    ).toBe("upgrading");
  });

  it("is the first of them that holds", () => {
    const busy = { reports: {} as never, doing: ["Upgrading"] };

    expect(newMachineHoldOf(clusterOf("v1.38.0"), planeOf("v1.37.0", busy), setOf("v1.36.4"))).toMatchObject({
      state: "upgrade-waits",
    });
    expect(newMachineHoldOf(clusterOf("v1.37.0"), planeOf("v1.37.0", busy), setOf("v1.36.4"))).toBe("provisioning");
    expect(newMachineHoldOf(clusterOf("v1.37.0"), planeOf("v1.37.0", { doing: ["Upgrading"] }), setOf("v1.36.4"))).toBe(
      "upgrading",
    );
  });

  it.each<[own: string | undefined, plane: string, configRef: object | undefined, topology: boolean, held: boolean]>([
    // Of a topology, any other version, whatever the bootstrap.
    ["v1.37.0", "v1.37.1", OTHER, true, true],
    ["v1.37.1", "v1.37.1", KUBEADM, true, false],
    // Without one, another minor with kubeadm.
    ["v1.37.0", "v1.37.1", KUBEADM, false, false],
    ["v1.36.4", "v1.37.0", KUBEADM, false, true],
    // And with any other a higher minor, or more than three behind.
    ["v1.36.4", "v1.37.0", OTHER, false, false],
    ["v1.34.9", "v1.37.0", OTHER, false, false],
    ["v1.33.9", "v1.37.0", OTHER, false, true],
    ["v1.38.0", "v1.37.0", undefined, false, true],
    ["v1.36.4", "v1.37.0", undefined, false, false],
    // Of what says no version, or one that cannot be read, nothing is known.
    [undefined, "v1.37.0", KUBEADM, true, false],
    ["", "v1.37.0", KUBEADM, true, false],
    ["latest", "v1.37.0", KUBEADM, false, false],
    ["v1.36.4", "latest", KUBEADM, false, false],
  ])(
    "is two versions that a check refuses: %s of the one, %s of the control plane, %o, %s",
    (own, plane, ref, topology, held) => {
      expect(newMachineHoldOf(clusterOf(topology ? plane : undefined), planeOf(plane), setOf(own, ref ?? {}))).toEqual(
        held ? versions(own as string, plane) : undefined,
      );
    },
  );

  it("is not that of a check that its annotation skips", () => {
    const waiting = (skip: string, own = "v1.36.4") =>
      newMachineHoldOf(clusterOf("v1.37.0"), planeOf("v1.36.4"), setOf(own, KUBEADM, skip));
    const differing = (skip: string, own = "v1.36.4") =>
      newMachineHoldOf(clusterOf("v1.37.0"), planeOf("v1.37.0"), setOf(own, KUBEADM, skip));

    for (const none of ["", "KubeadmVersionSkew,KubernetesVersionSkew", "ControlPlaneStable", "all"]) {
      expect(waiting(none)).toMatchObject({ state: "upgrade-waits" });
    }
    for (const its of ["All", "ControlPlaneIsStable", "KubeadmVersionSkew, ControlPlaneIsStable"]) {
      expect(waiting(its)).toBeUndefined();
    }
    // The checks of the versions go on, each by its own name.
    expect(waiting("ControlPlaneIsStable", "v1.35.2")).toEqual(versions("v1.35.2", "v1.36.4"));
    expect(differing("ControlPlaneVersionSkew")).toEqual(versions("v1.36.4", "v1.37.0"));
    expect(differing("KubeadmVersionSkew")).toEqual(versions("v1.36.4", "v1.37.0"));
    expect(differing("ControlPlaneVersionSkew,KubeadmVersionSkew")).toBeUndefined();
    expect(differing("ControlPlaneVersionSkew,KubeadmVersionSkew", "v1.33.9")).toEqual(versions("v1.33.9", "v1.37.0"));
    expect(differing("ControlPlaneVersionSkew,KubeadmVersionSkew,KubernetesVersionSkew", "v1.33.9")).toBeUndefined();
    expect(differing("All")).toBeUndefined();
  });

  it("is, of a KubeadmControlPlane that makes one itself, the upgrade alone, once it has a Machine", () => {
    const own = (asked: string | undefined, plane: ReturnType<typeof planeOf>) =>
      newMachineHoldOf(clusterOf(asked), plane, plane.object);

    // It has no annotation to skip its check.
    expect(own("v1.37.0", planeOf("v1.36.4"))).toEqual({ state: "upgrade-waits", to: "v1.37.0" });
    expect(own("v1.36.4", planeOf("v1.36.4", { doing: ["Upgrading"] }))).toBeUndefined();
    expect(own(undefined, planeOf("v1.36.4"))).toBeUndefined();
    // Its first Machine is made with no check.
    expect(own("v1.37.0", planeOf("v1.36.4", { reports: {} as never }))).toBeUndefined();
    expect(own("v1.36.4", planeOf("v1.36.4", { reports: {} as never }))).toBeUndefined();
  });

  it("is nothing that was not read, and nothing of a control plane with no version", () => {
    const [cluster, plane, set] = [clusterOf("v1.37.0"), planeOf("v1.36.4"), setOf("v1.35.0")];

    expect(newMachineHoldOf(cluster, plane, set)).toBeDefined();
    expect(newMachineHoldOf(undefined, plane, set)).toBeUndefined();
    expect(newMachineHoldOf(cluster, undefined, set)).toBeUndefined();
    expect(newMachineHoldOf(cluster, plane, undefined)).toBeUndefined();
    for (const version of [undefined, ""]) expect(newMachineHoldOf(cluster, planeOf(version), set)).toBeUndefined();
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

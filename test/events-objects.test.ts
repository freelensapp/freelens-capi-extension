// The objects and the Events of the session of the events (SPEC-0017, "Tests", "In Freelens, on the definitions"), with
// no cluster: the objects that it makes, those of `healthy`, a MachinePool and an IPAddressClaim, and finds among those
// of its namespace, the Events of the table of the spec, by the rules that the API server has for them, and the rows
// that the session expects, written by hand in `events-objects.ts`, against what the code of the views gives the same
// Events, so that a session that does not find them in the page finds a fault of the page; and the warnings of the
// large Cluster.

import { describe, expect, it } from "vitest";
import { ownNamespaceProblem } from "../e2e/scripts/commands.mts";
import { creationLevels, fixtureResourcesOn } from "../e2e/scripts/fixtures.mts";
import { SET_STATES } from "../e2e/scripts/sets.mts";
import {
  addedWarning,
  EVENTS_NAMESPACE,
  eventSubjects,
  LARGE_WARNINGS,
  largeWarnings,
  MADE_UP_CONTENT,
  MESSAGE_NOT_SHOWN,
  manifestOf,
  nodeIdOf,
  plannedEvents,
  selfLinkOf,
  sessionObjects,
} from "../integration/__tests__/events-objects";
import { movedTo } from "../integration/__tests__/large-cluster";
import { eventRowsOf } from "../src/common/views/events";
import { fixtureSet } from "./fixture-sets";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { SubjectId } from "../integration/__tests__/events-objects";
import type { KubeObjectData } from "../src/common/status/index";

type Fields = Record<string, any>;

const NOW = Date.parse("2026-12-26T10:00:00.750Z");
const MINUTE = 60 * 1000;

// The objects that the session applies, and as the cluster holds them, each with a `uid`.
const applied = movedTo(
  sessionObjects(fixtureSet("healthy"), fixtureSet("machine-pool-without-machines"), fixtureSet("no-status")),
  EVENTS_NAMESPACE,
);
const objects = applied.map((object, index) => ({ ...object, metadata: { ...object.metadata, uid: `uid-${index}` } }));
const subjects = eventSubjects(objects);
const { events, rows } = plannedEvents(subjects, NOW);
const IDS = Object.keys(subjects) as SubjectId[];

const about = (event: KubeObject) => event.involvedObject as Fields;
const ofUid = (uid: string) => events.filter((event) => about(event).uid === uid);
const without = (left: (object: KubeObject) => boolean) => objects.filter((object) => !left(object));

describe("the objects of the session of the events", () => {
  it("are in a namespace of the scripts that is that of no state", () => {
    expect(ownNamespaceProblem(EVENTS_NAMESPACE)).toBeUndefined();
    expect(SET_STATES.map((state) => state.namespace)).not.toContain(EVENTS_NAMESPACE);
  });

  it("are those of healthy, and beside them the MachinePool and the IPAddressClaim of the sets that are given, each alone and with no owner, which the scripts apply", () => {
    const healthy = fixtureSet("healthy");
    const withPool = fixtureSet("machine-pool-without-machines");
    const withClaim = fixtureSet("no-status");
    const pool = withPool.find((object) => object.kind === "MachinePool") as KubeObject;
    const claim = withClaim.find((object) => object.kind === "IPAddressClaim") as KubeObject;
    // A claim that has an owner, as every one of a Machine.
    const owned = fixtureSet("ip-addresses").find(
      (object) => object.kind === "IPAddressClaim" && object.metadata.ownerReferences !== undefined,
    ) as KubeObject;

    expect(applied.slice(0, -2)).toEqual(movedTo(healthy, EVENTS_NAMESPACE));
    expect(applied.at(-2)).toMatchObject({ kind: "MachinePool", spec: pool.spec, status: pool.status });
    expect(applied.at(-1)).toMatchObject({ kind: "IPAddressClaim", spec: claim.spec });
    // The scripts create an object after its owners, and refuse one whose owner is not there, as that of the set.
    expect(() => creationLevels(applied)).not.toThrow();
    for (const [object, alone] of [
      [pool, applied.at(-2)],
      [owned, sessionObjects(healthy, withPool, [owned]).at(-1)],
    ] as const) {
      expect(alone?.metadata.name).toBe(object.metadata.name);
      expect(alone?.metadata).not.toHaveProperty("ownerReferences");
      expect(() => creationLevels([...healthy, object])).toThrow(/is owned by .*, which the fixture does not hold/);
    }
    expect(() => sessionObjects(healthy, healthy, withClaim)).toThrow(/holds 0 MachinePools/);
    expect(() => sessionObjects(healthy, [...withPool, pool], withClaim)).toThrow(/holds 2 MachinePools/);
    expect(() => sessionObjects(healthy, withPool, healthy)).toThrow(/holds 0 IPAddressClaims/);
    expect(() => sessionObjects(healthy, withPool, [...withClaim, claim])).toThrow(/holds 2 IPAddressClaims/);
  });

  it("are one of each row of the table, the workers in the order of their names, with the KubeadmConfig of each", () => {
    expect(Object.fromEntries(IDS.map((id) => [id, `${subjects[id].kind} ${subjects[id].name}`]))).toEqual({
      worker: "Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
      controlPlaneMachine: "Machine freelens-capi-healthy-d2lgq-zqlcx",
      controlPlane: "KubeadmControlPlane freelens-capi-healthy-d2lgq",
      controlPlaneTemplate: "KubeadmControlPlaneTemplate quick-start-control-plane",
      cluster: "Cluster freelens-capi-healthy",
      clusterClass: "ClusterClass quick-start",
      clusterResourceSet: "ClusterResourceSet cni-kindnet",
      machineDeployment: "MachineDeployment freelens-capi-healthy-md-0-m9x7h",
      machineSet: "MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb",
      machinePool: "MachinePool freelens-capi-pool-without-machines-mp-0-th24z",
      ipAddressClaim: "IPAddressClaim freelens-capi-no-status",
      kubeadmConfig: "KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9",
      quietKubeadmConfig: "KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
    });
    // The same with the objects in another order.
    expect(eventSubjects([...objects].reverse())).toEqual(subjects);
  });

  it("have the identity of their node and the address of their details", () => {
    expect(nodeIdOf(subjects.controlPlane)).toBe(
      "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-healthy-d2lgq",
    );
    expect(selfLinkOf(subjects.machineSet)).toBe(
      "/apis/cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-events/machinesets/freelens-capi-healthy-md-0-m9x7h-m5gtb",
    );
    // Each names a resource that the scripts read on this cluster, the plural of the ClusterClass among them.
    for (const id of IDS) {
      const [, , group, version, , , resource] = selfLinkOf(subjects[id]).split("/");

      expect(fixtureResourcesOn("definitions"), id).toContain(`${resource}.${version}.${group}`);
    }
  });

  it.each([
    ["one worker", without((each) => each.metadata.name === subjects.worker.name), /finds 1 worker Machines/],
    ["no MachineSet", without((each) => each.kind === "MachineSet"), /finds no MachineSet/],
    ["no MachinePool", without((each) => each.kind === "MachinePool"), /finds no MachinePool/],
    ["no ClusterResourceSet", without((each) => each.kind === "ClusterResourceSet"), /finds no ClusterResourceSet/],
    ["no IPAddressClaim", without((each) => each.kind === "IPAddressClaim"), /finds no IPAddressClaim/],
    [
      "no KubeadmControlPlaneTemplate",
      without((each) => each.kind === "KubeadmControlPlaneTemplate"),
      /finds no KubeadmControlPlaneTemplate/,
    ],
    [
      "no control plane Machine",
      without((each) => each.metadata.name === subjects.controlPlaneMachine.name),
      /finds no control plane Machine/,
    ],
    [
      "no KubeadmConfig of a worker",
      without((each) => each.kind === "KubeadmConfig" && each.metadata.name === subjects.kubeadmConfig.name),
      /finds no KubeadmConfig of freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9/,
    ],
    [
      "two Clusters",
      [...objects, ...objects.filter((each) => each.kind === "Cluster")],
      /finds 2 objects of the kind Cluster/,
    ],
    ["the files, which have no uid", fixtureSet("healthy"), /has no uid/],
  ])("are refused with %s, which the error names", (_case, given, error) => {
    expect(() => eventSubjects(given)).toThrow(error);
  });
});

describe("the Events of the session", () => {
  it("are those of the table of the spec and of its notes, 42 in all, each of its own name", () => {
    expect(Object.fromEntries(IDS.map((id) => [id, ofUid(subjects[id].uid).length]))).toEqual({
      ...{ worker: 2, controlPlaneMachine: 2, controlPlane: 4, controlPlaneTemplate: 0, cluster: 3, clusterClass: 0 },
      ...{ machineDeployment: 0, machineSet: 25, machinePool: 1, ipAddressClaim: 1 },
      ...{ clusterResourceSet: 0 },
      ...{ kubeadmConfig: 1, quietKubeadmConfig: 0 },
    });
    expect(events).toHaveLength(42);
    expect(new Set(events.map((event) => event.metadata.name)).size).toBe(42);
  });

  it("are about an object of the session, but for a Pod, a former Machine of the name of the worker and a former KubeadmConfig of the name of the one with none", () => {
    const uids = new Set(IDS.map((id) => subjects[id].uid));
    const others = events.filter((event) => !uids.has(about(event).uid));

    expect(others.map((event) => [about(event).kind, about(event).name, event.type])).toEqual([
      ["Pod", "made-up-pod", "Warning"],
      ["Machine", subjects.worker.name, "Warning"],
      ["KubeadmConfig", subjects.quietKubeadmConfig.name, "Warning"],
    ]);
  });

  it("follow the rules of the API server: the namespace of their object, and of the newer shape the writer, the action and a message of 1024 characters at most", () => {
    const newer = events.filter((event) => event.eventTime !== undefined);

    for (const event of [...events, addedWarning(subjects.machineDeployment, NOW)]) {
      expect(event.metadata.namespace).toBe(about(event).namespace);
      expect(event.metadata.namespace).toBe(EVENTS_NAMESPACE);
      expect(event.metadata.labels).toEqual({ "test-environment.freelens.app/session": "events" });
    }
    expect(newer).toHaveLength(1);
    for (const event of newer) {
      expect(event.reportingComponent).toMatch(/^[a-z0-9.-]+\/[A-Za-z0-9_.-]+$/);
      expect(event.reportingInstance).toBeTruthy();
      expect(event.action).toBeTruthy();
      expect(event.reason).toBeTruthy();
      expect(String(event.message).length).toBeLessThanOrEqual(1024);
      expect(event.eventTime).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/);
      expect((event.series as Fields).lastObservedTime).toMatch(/\.\d{6}Z$/);
      // The fields of the older shape, which the writers of the newer one leave empty (E5).
      expect(event).not.toHaveProperty("source");
      expect(event).not.toHaveProperty("lastTimestamp");
      expect(event).not.toHaveProperty("count");
    }
  });

  it("were last seen within the last 50 minutes, at whole seconds, each at its own but for two of the Cluster", () => {
    const times = (id: SubjectId) => rows[id].map((row) => row.lastSeen);

    for (const id of IDS) {
      for (const at of times(id)) {
        expect(at % 1000).toBe(0);
        expect(NOW - at).toBeGreaterThan(0);
        expect(NOW - at).toBeLessThan(50 * MINUTE);
      }
      expect(times(id).length - new Set(times(id)).size, id).toBe(id === "cluster" ? 1 : 0);
    }
  });

  it("give the rows that the session expects, in their order, by the code of the section", () => {
    for (const id of IDS) {
      const given = eventRowsOf(events as unknown as readonly KubeObjectData[], subjects[id].uid);

      expect(
        given.map((row) => ({
          type: row.type ?? null,
          reason: row.reason,
          message: row.message,
          subObject: row.fieldPath === undefined ? null : `Sub-object: ${row.fieldPath}`,
          source: row.source,
          count: String(row.count),
          name: row.name,
          lastSeen: row.lastSeen?.state === "written" ? Date.parse(row.lastSeen.text) : undefined,
        })),
        id,
      ).toEqual(rows[id]);
    }
  });

  it("have two of the Cluster at one second, told apart by their names, and a Sub-object in one row", () => {
    expect(rows.cluster.map((row) => row.name)).toEqual([
      "capi-events-cluster-3",
      "capi-events-cluster-1",
      "capi-events-cluster-2",
    ]);
    expect(rows.cluster[1].lastSeen).toBe(rows.cluster[2].lastSeen);
    expect(IDS.flatMap((id) => rows[id]).filter((row) => row.subObject !== null)).toHaveLength(1);
  });

  it("hold the made-up content in the message of FailedScaleUp alone, and no row holds it", () => {
    const holding = events.filter((event) => JSON.stringify(event).includes(MADE_UP_CONTENT));

    expect(holding.map((event) => event.reason)).toEqual(["FailedScaleUp"]);
    expect(JSON.stringify(rows)).not.toContain(MADE_UP_CONTENT);
    expect(rows.controlPlane[0].message).toBe(MESSAGE_NOT_SHOWN);
  });

  it("are written as one list, and the Warning that comes later is about the object that has none", () => {
    const added = addedWarning(subjects.machineDeployment, NOW);
    const manifest = JSON.parse(manifestOf([...events, added])) as Fields;

    expect(manifest).toMatchObject({ apiVersion: "v1", kind: "List" });
    expect(manifest.items).toHaveLength(43);
    expect(added).toMatchObject({ type: "Warning", lastTimestamp: "2026-12-26T10:00:00Z" });
    expect(about(added).uid).toBe(subjects.machineDeployment.uid);
    expect(ofUid(subjects.machineDeployment.uid)).toEqual([]);
    expect(events.map((event) => event.metadata.name)).not.toContain(added.metadata.name);
  });
});

describe("the warnings of the large Cluster", () => {
  const workers = Array.from({ length: 300 }, (_, index) => ({ ...subjects.worker, uid: `worker-${index}` }));
  const warnings = largeWarnings(workers, NOW);

  it("are 501, one more than a page of the host, every one a Warning of its own name in the namespace of the objects", () => {
    expect(LARGE_WARNINGS).toBe(501);
    expect(warnings).toHaveLength(501);
    expect(new Set(warnings.map((event) => event.type))).toEqual(new Set(["Warning"]));
    expect(new Set(warnings.map((event) => event.metadata.namespace))).toEqual(new Set([EVENTS_NAMESPACE]));
    expect(new Set(warnings.map((event) => event.metadata.name)).size).toBe(501);
  });

  it("are about every object in turn, each at a time of its own within the last 50 minutes", () => {
    const times = warnings.map((event) => Date.parse(String(event.lastTimestamp)));

    expect(new Set(warnings.map((event) => about(event).uid)).size).toBe(300);
    expect(about(warnings[300]).uid).toBe("worker-0");
    expect(new Set(times).size).toBe(501);
    expect(NOW - Math.min(...times)).toBeLessThan(50 * MINUTE);
  });

  it("are refused with no object to be about", () => {
    expect(() => largeWarnings([], NOW)).toThrow(/no object/);
  });
});

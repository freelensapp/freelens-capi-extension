/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the steps of a restart whose date the topology of the Cluster sets make, name and read back (SPEC-0020, "Tests",
// D2 to D4, R2), with no cluster: the date that `kubectl` puts and takes away, the request, against the one that the code
// under test makes, and the problems of what a restart left.

import { describe, expect, it } from "vitest";
import { ownNamespaceProblem } from "../e2e/scripts/commands.mts";
import { SET_STATES } from "../e2e/scripts/sets.mts";
import { ACTIONS_NAMESPACE } from "../integration/__tests__/actions-objects";
import {
  CLASS_STRATEGY,
  classStrategyOperations,
  labelOfDate,
  restartTopologyNamespaceOf,
  topologyDateOf,
  topologyDateOperations,
  topologyDateProblems,
  topologyRestartOf,
} from "../integration/__tests__/restart-topology-checks";
import {
  DEPLOYMENT_ENTRY,
  placeOfEntry,
  SCALING_CLUSTERS,
  topologyScalingNamespaceOf,
} from "../integration/__tests__/topology-scaling-objects";
import { upgradeNamespaceOf } from "../integration/__tests__/upgrade-objects";
import { dateSetByOf, restartOf, restartPlanOf, strategyOf } from "../src/common/views/restarting";
import { jsonPatchOf } from "../src/common/views/write-requests";
import { fixtureSet } from "./fixture-sets";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { TopologyPlace } from "../integration/__tests__/topology-scaling-objects";
import type { ObjectStatus } from "../src/common/status/index";
import type { MachineClusterInput } from "../src/common/views/context";
import type { RestartedKind } from "../src/common/views/restarting";

type Fields = Record<string, any>;

const HEALTHY = fixtureSet("healthy");
const FROM = "2026-12-28T14:20:31Z";
const TO = "2026-12-28T15:20:31Z";
const ENTRY: TopologyPlace = { list: "machineDeployments", index: 0, name: DEPLOYMENT_ENTRY };
const PLACES = [
  { what: "an entry", place: ENTRY, kind: "MachineDeployment" },
  { what: "the control plane", place: "controlPlane", kind: "KubeadmControlPlane" },
] as const;

function only(kind: string): KubeObject {
  const found = HEALTHY.filter((object) => object.kind === kind);

  if (found.length !== 1) throw new Error(`${found.length} objects of healthy are a ${kind}, not one`);
  return found[0];
}

// The Cluster of `healthy` as the API server gives it back, with a uid, changed.
function clusterWith(change: (topology: Fields, spec: Fields) => void = () => undefined): KubeObject {
  const copy = structuredClone(only("Cluster"));

  (copy.metadata as Fields).uid = "u-1";
  change((copy.spec as Fields).topology, copy.spec as Fields);
  return copy;
}

const holderOf = (topology: Fields, place: TopologyPlace): Fields =>
  place === "controlPlane" ? topology.controlPlane : topology.workers[place.list][place.index];
const dated = (place: TopologyPlace, after: string, more: Fields = {}) =>
  clusterWith((topology) => {
    holderOf(topology, place).rollout = { after, ...more };
  });

// What a manager holds of a topology: a date, or a number, at a place.
function fieldsOf(place: TopologyPlace, fields: Fields): Fields {
  return {
    "f:spec": {
      "f:topology":
        place === "controlPlane"
          ? { "f:controlPlane": fields }
          : { "f:workers": { [`f:${place.list}`]: { [`k:{"name":"${place.name}"}`]: { ".": {}, ...fields } } } },
    },
  };
}
const DATED = { "f:rollout": { "f:after": {} } };

function managed(cluster: KubeObject, ...entries: readonly (readonly [manager: string, time: string, Fields])[]) {
  const copy = structuredClone(cluster);

  (copy.metadata as Fields).managedFields = entries.map(([manager, time, fieldsV1]) => ({ manager, time, fieldsV1 }));
  return copy;
}

// The operations of a JSON patch of one kind, `add` or `remove`, as the API server carries them out.
function patched(cluster: KubeObject, operations: ReturnType<typeof topologyDateOperations>): KubeObject {
  const copy = structuredClone(cluster) as unknown as Fields;

  for (const { op, path, value } of operations) {
    const keys = path.slice(1).split("/");
    const last = String(keys.pop());
    const parent = keys.reduce<Fields>((at, key) => at[key], copy);

    if (op === "test") expect(parent[last], path).toEqual(value);
    else if (op === "remove") delete parent[last];
    else parent[last] = value;
  }
  return copy as unknown as KubeObject;
}

describe("the objects of the steps", () => {
  it("go to a namespace that the scripts take, which is that of no state and of no other steps", () => {
    const namespace = restartTopologyNamespaceOf(ACTIONS_NAMESPACE);

    expect(namespace).toBe("freelens-capi-actions-restart");
    expect(ownNamespaceProblem(namespace)).toBeUndefined();
    expect(SET_STATES.map((state) => state.namespace)).not.toContain(namespace);
    expect([
      ACTIONS_NAMESPACE,
      upgradeNamespaceOf(ACTIONS_NAMESPACE),
      topologyScalingNamespaceOf(ACTIONS_NAMESPACE),
    ]).not.toContain(namespace);
  });

  it("are a Cluster whose topology has no date, with a MachineDeployment of 2 and a control plane of one that have none", () => {
    const cluster = clusterWith();

    expect(cluster.metadata.name).toBe(SCALING_CLUSTERS.healthy);
    expect(placeOfEntry(cluster, "machineDeployments", DEPLOYMENT_ENTRY)).toEqual(ENTRY);
    for (const { place } of PLACES) expect(topologyDateOf(cluster, place)).toBeNull();
    expect(
      ["MachineDeployment", "KubeadmControlPlane"].map(only).map(({ spec }) => {
        const { replicas, rollout } = spec as Fields;

        return [replicas, rollout.after];
      }),
    ).toEqual([
      [2, undefined],
      [1, undefined],
    ]);
    expect((cluster.spec as Fields).controlPlaneRef.name).toBe(only("KubeadmControlPlane").metadata.name);
  });
});

describe("the date that kubectl puts in a topology and takes away", () => {
  it.each(PLACES)("is read back at $what, and leaves the topology as it was once it is taken away", ({ place }) => {
    const cluster = clusterWith();
    const given = patched(cluster, topologyDateOperations(cluster, place, FROM));

    expect(given).toEqual(dated(place, FROM));
    expect(topologyDateOf(given, place)).toBe(FROM);

    const changed = patched(given, topologyDateOperations(given, place, TO));

    expect(topologyDateOf(changed, place)).toBe(TO);
    expect(patched(changed, topologyDateOperations(changed, place, null))).toEqual(cluster);
    expect(topologyDateOperations(cluster, place, null)).toEqual([]);
  });

  it("tests the name of an entry first, and has nothing to test for a control plane", () => {
    const base = "/spec/topology/workers/machineDeployments/0";
    const named = { op: "test", path: `${base}/name`, value: "md-0" };

    expect(topologyDateOperations(clusterWith(), ENTRY, FROM)).toEqual([
      named,
      { op: "add", path: `${base}/rollout`, value: { after: FROM } },
    ]);
    expect(topologyDateOperations(dated(ENTRY, FROM), ENTRY, TO)).toEqual([
      named,
      { op: "add", path: `${base}/rollout/after`, value: TO },
    ]);
    expect(topologyDateOperations(dated(ENTRY, FROM), ENTRY, null)).toEqual([
      named,
      { op: "remove", path: `${base}/rollout` },
    ]);
    expect(topologyDateOperations(dated("controlPlane", FROM), "controlPlane", null)).toEqual([
      { op: "remove", path: "/spec/topology/controlPlane/rollout" },
    ]);
  });

  it("keeps a strategy that is beside it, and never takes one away with it", () => {
    const strategy = { type: "OnDelete" };
    const cluster = dated(ENTRY, FROM, { strategy });

    expect(patched(cluster, topologyDateOperations(cluster, ENTRY, TO))).toEqual(dated(ENTRY, TO, { strategy }));
    expect(() => topologyDateOperations(cluster, ENTRY, null)).toThrow("holds strategy too");
  });

  it("is never that of another entry at that index, nor of one that is not there", () => {
    const other = clusterWith((topology) => {
      topology.workers.machineDeployments[0].name = "md-first";
    });

    expect(() => topologyDateOf(other, ENTRY)).toThrow("has the entry md-first at");
    expect(() => topologyDateOperations(other, ENTRY, FROM)).toThrow("has the entry md-first at");
    expect(() => topologyDateOf(clusterWith(), { ...ENTRY, index: 1 })).toThrow("has nothing at");
  });
});

describe("the strategy that kubectl gives the class and takes away (R2, S10)", () => {
  const WORKERS = "default-worker";
  const withRollout = (rollout?: Fields) => {
    const copy = structuredClone(only("ClusterClass"));
    const entries: Fields[] = (copy.spec as Fields).workers.machineDeployments;

    entries.unshift({ ...structuredClone(entries[0]), class: "another" });
    if (rollout !== undefined) entries[1].rollout = rollout;
    return copy;
  };
  const given = withRollout({ strategy: CLASS_STRATEGY });

  it("is on the class of that name alone, and leaves the ClusterClass as it was once it is taken away", () => {
    const put = classStrategyOperations(withRollout(), WORKERS, true);

    expect(put[0]).toEqual({ op: "test", path: "/spec/workers/machineDeployments/1/class", value: WORKERS });
    expect(patched(withRollout(), put)).toEqual(given);
    expect(patched(given, classStrategyOperations(given, WORKERS, false))).toEqual(withRollout());
  });

  it("is written once, and never over a rollout of the class itself", () => {
    expect(classStrategyOperations(given, WORKERS, true)).toEqual([]);
    expect(classStrategyOperations(withRollout(), WORKERS, false)).toEqual([]);
    for (const isGiven of [true, false]) {
      expect(() => classStrategyOperations(withRollout({ strategy: { type: "OnDelete" } }), WORKERS, isGiven)).toThrow(
        "has a rollout of its own",
      );
      expect(() => classStrategyOperations(given, "missing", isGiven)).toThrow("has no class missing");
    }
  });

  it("is not what a MachineDeployment has without one, and goes as that does for its 2 Machines", () => {
    const deployment = only("MachineDeployment");
    const { strategy } = (deployment.spec as Fields).rollout;
    const changed = structuredClone(deployment);

    Object.assign((changed.spec as Fields).rollout.strategy.rollingUpdate, CLASS_STRATEGY.rollingUpdate);
    expect(strategy.rollingUpdate.maxSurge).toBe(1);
    expect((changed.spec as Fields).rollout.strategy).not.toEqual(strategy);
    expect(strategyOf(changed, "MachineDeployment")).toEqual(strategyOf(deployment, "MachineDeployment"));
  });
});

describe("the request of a restart in a topology", () => {
  it("tests the uid, the name of the entry and the date shown, then replaces it, at the path of the Cluster", () => {
    const base = "/spec/topology/workers/machineDeployments/1";

    expect(topologyRestartOf(clusterWith(), { ...ENTRY, index: 1 }, FROM, TO)).toEqual({
      method: "PATCH",
      path: "/api-kube/apis/cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-healthy/clusters/freelens-capi-healthy",
      query: "",
      body: [
        { op: "test", path: "/metadata/uid", value: "u-1" },
        { op: "test", path: `${base}/name`, value: "md-0" },
        { op: "test", path: `${base}/rollout/after`, value: FROM },
        { op: "replace", path: `${base}/rollout/after`, value: TO },
      ],
    });
    expect(topologyRestartOf(clusterWith(), "controlPlane", FROM, TO).body).toEqual([
      { op: "test", path: "/metadata/uid", value: "u-1" },
      { op: "test", path: "/spec/topology/controlPlane/rollout/after", value: FROM },
      { op: "replace", path: "/spec/topology/controlPlane/rollout/after", value: TO },
    ]);
  });

  it("is none for a topology that sets no date, whose restart is of the object", () => {
    expect(() => topologyRestartOf(clusterWith(), ENTRY, null, TO)).toThrow(
      "sets no spec.topology.workers.machineDeployments[md-0].rollout.after",
    );
  });

  // The write of the plan of the code under test, for an object of `healthy` whose topology is the one given.
  function writeOf(kind: RestartedKind, cluster: KubeObject) {
    const object = only(kind);
    const input = { object: cluster } as unknown as MachineClusterInput;
    const status = {
      health: { health: "Healthy" },
      activities: { state: "read", activities: [] },
    } as unknown as ObjectStatus;
    const row = {
      kind,
      status,
      setBy: dateSetByOf(object, kind, input),
      clusterStatus: undefined,
      controlPlane: undefined,
    };
    const { writes } = restartPlanOf(restartOf(object, row, input, "not-read", Date.parse(TO)), "server");

    expect(writes).toHaveLength(1);
    return { label: writes[0].label, body: jsonPatchOf({ ...writes[0], to: TO }) };
  }

  it.each(PLACES)("is the one that the code under test makes for $what, with its label", ({ place, kind }) => {
    const cluster = dated(place, FROM);

    expect(writeOf(kind, cluster)).toEqual({
      label: labelOfDate(place),
      body: topologyRestartOf(cluster, place, topologyDateOf(cluster, place), TO).body,
    });
  });

  it("follows an entry to its new index, under the same label", () => {
    const moved = dated(ENTRY, FROM);

    (moved.spec as Fields).topology.workers.machineDeployments.unshift({ class: "default-worker", name: "md-first" });

    const place = placeOfEntry(moved, "machineDeployments", DEPLOYMENT_ENTRY) as TopologyPlace;

    expect(place).toMatchObject({ index: 1 });
    expect(writeOf("MachineDeployment", moved)).toEqual({
      label: labelOfDate(ENTRY),
      body: topologyRestartOf(moved, place, FROM, TO).body,
    });
  });
});

describe("what a restart left of a topology", () => {
  it.each(PLACES)("has no problem for $what with the date of Freelens alone, within five seconds", ({ place }) => {
    const before = managed(dated(place, FROM), ["another-tool", FROM, fieldsOf(place, DATED)]);

    for (const time of ["2026-12-28T15:20:26Z", TO, "2026-12-28T15:20:36Z"]) {
      const after = managed(
        dated(place, TO),
        // It keeps what it wrote beside the date.
        ["another-tool", FROM, fieldsOf(place, { "f:replicas": {} })],
        ["Freelens", time, fieldsOf(place, DATED)],
      );

      expect(topologyDateProblems(before, after, place), time).toEqual([]);
    }
  });

  it.each(PLACES)("names each problem of the date of $what", ({ place }) => {
    const before = dated(place, FROM);
    const left = (after: string, ...entries: Parameters<typeof managed>[1][]) =>
      topologyDateProblems(before, managed(dated(place, after), ...entries), place);
    const by = (manager: string, time: string) => [manager, time, fieldsOf(place, DATED)] as const;

    expect(left(TO, by("Freelens", "2026-12-28T15:20:37Z"))).toEqual([
      `${TO} is 6 s from the time of its write, 2026-12-28T15:20:37Z`,
    ]);
    expect(left("2026-12-28T15:20:31.250Z", by("Freelens", TO))).toEqual([
      "2026-12-28T15:20:31.250Z is not of whole seconds in UTC",
    ]);
    expect(left("2026-12-28T16:20:31+01:00", by("Freelens", TO))).toEqual([
      "2026-12-28T16:20:31+01:00 is not of whole seconds in UTC",
    ]);
    expect(left(TO, by("another-tool", TO))).toEqual(["another-tool wrote the date, not Freelens"]);
    expect(left(TO, by("Freelens", TO), by("another-tool", TO))).toEqual(["another-tool wrote the date, not Freelens"]);
    expect(left(TO)).toEqual([`nobody is the manager of the date ${TO}`]);
    expect(topologyDateProblems(before, clusterWith(), place)).toContain(`${labelOfDate(place)} is not set`);
  });

  it("takes for the manager of a date no one of another field, of another entry, or of the control plane", () => {
    const nobody = [`nobody is the manager of the date ${TO}`];
    const heldBy = (place: TopologyPlace, fields: Fields) =>
      topologyDateProblems(dated(place, FROM), managed(dated(place, TO), ["Freelens", TO, fields]), place);

    expect(heldBy(ENTRY, fieldsOf(ENTRY, { "f:replicas": {} }))).toEqual(nobody);
    expect(heldBy(ENTRY, fieldsOf({ ...ENTRY, name: "md-00" } as TopologyPlace, DATED))).toEqual(nobody);
    expect(heldBy(ENTRY, fieldsOf({ ...ENTRY, list: "machinePools" } as TopologyPlace, DATED))).toEqual(nobody);
    expect(heldBy(ENTRY, fieldsOf("controlPlane", DATED))).toEqual(nobody);
    expect(heldBy("controlPlane", fieldsOf(ENTRY, DATED))).toEqual(nobody);
    // The date of the object itself, which is that of no Cluster.
    expect(heldBy("controlPlane", { "f:spec": DATED })).toEqual(nobody);
  });

  it("names every other field that changed, a strategy beside the date and another entry among them", () => {
    const before = dated(ENTRY, FROM);
    const freelens = ["Freelens", TO, fieldsOf(ENTRY, DATED)] as const;
    const left = (change: Parameters<typeof clusterWith>[0] & {}) => {
      const after = clusterWith((topology, spec) => {
        topology.workers.machineDeployments[0].rollout = { after: TO };
        change(topology, spec);
      });

      return topologyDateProblems(before, managed(after, freelens), ENTRY);
    };

    expect(left(() => undefined)).toEqual([]);
    expect(left((_topology, spec) => (spec.paused = true))).toEqual(["spec.paused changed"]);
    expect(left((topology) => (topology.version = "v1.37.1"))).toEqual(["spec.topology.version changed"]);
    expect(left((topology) => (topology.controlPlane.rollout = { after: TO }))).toEqual([
      "spec.topology.controlPlane.rollout.after changed",
    ]);
    for (const change of [
      (topology: Fields) => (topology.workers.machineDeployments[0].rollout.strategy = { type: "OnDelete" }),
      (topology: Fields) => topology.workers.machineDeployments.push({ class: "default-worker", name: "md-1" }),
    ]) {
      expect(left(change)).toEqual(["spec.topology.workers.machineDeployments changed"]);
    }
  });
});

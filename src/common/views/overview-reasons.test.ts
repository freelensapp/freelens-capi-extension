// The cases of SPEC-0006, "Tests", "Unit", `overview-reasons.test.ts` (P8): the groups of "Why" of the states of the
// fixtures, against the expectations that `overview-expectations.ts` writes by hand; what a group rests on for each form
// of a health; one group for one cause on several Clusters, never one for each message; the order, worst first and the
// larger groups first within a tone; eight groups, then all; the id of a group read back; and the tooltip. Each object is
// evaluated by the model with the context of `test/status-views.ts`, at the capture of the fixtures.

import { describe, expect, it } from "vitest";
import { EXPECTED_REASONS } from "../../../integration/__tests__/overview-expectations";
import { CAPTURE, fixtureSet, STATES } from "../../../test/fixture-sets";
import { ObjectSet, path } from "../../../test/status-views";
import { pausedByAnnotation } from "./cluster-tree";
import {
  FIRST_REASONS,
  parseReasonId,
  reasonNamed,
  reasonsOf,
  shownReasons,
  TOOLTIP_OBJECTS,
} from "./overview-reasons";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { KubeObjectData } from "../status/index";
import type { ReasonGroup, ReasonObject } from "./overview-reasons";

// The kinds whose objects the overview reads and looks at (P5): the Clusters, their control planes, their parts, their
// Machines, their MachineHealthChecks, their infrastructure clusters and their ClusterClasses.
const KINDS = [
  "Cluster",
  "KubeadmControlPlane",
  "KamajiControlPlane",
  "MachineDeployment",
  "MachinePool",
  "MachineSet",
  "Machine",
  "MachineHealthCheck",
  "DevCluster",
  "ClusterClass",
];

function setOf(state: string): ObjectSet {
  return new ObjectSet(state, fixtureSet(state));
}

// An object of a set as "Why" reads it, with the Cluster that holds it, its own for a Cluster.
function reasonObject(set: ObjectSet, object: KubeObject, cluster = set.clusterOf(object) ?? object): ReasonObject {
  return {
    kind: object.kind,
    name: object.metadata.name,
    namespace: object.metadata.namespace ?? "",
    cluster: `${cluster.metadata.namespace}/${cluster.metadata.name}`,
    read: {
      state: "read",
      status: set.statusOf(object, CAPTURE),
      pausedByAnnotation: pausedByAnnotation(object as unknown as KubeObjectData),
    },
  };
}

// A ClusterClass is an object of the overview only when a Cluster read names it in its class reference (P4, P5): the
// ClusterClass of `no-status`, which its Cluster, with no topology, does not name, is in no group.
function namedClass(set: ObjectSet, object: KubeObject): boolean {
  return (
    object.kind !== "ClusterClass" ||
    set
      .ofKind("Cluster")
      .some((cluster) => path(cluster, "spec", "topology", "classRef", "name") === object.metadata.name)
  );
}

function objectsOf(set: ObjectSet, kinds: readonly string[] = KINDS): ReasonObject[] {
  return set.objects
    .filter((object) => kinds.includes(object.kind) && namedClass(set, object))
    .map((object) => reasonObject(set, object));
}

// A group as the expectations write it: `<kind> | <group of P4> | <what it rests on> | <objects> | <Clusters>`.
function written(group: ReasonGroup): string {
  return `${group.kind} | ${group.group.words} | ${group.restsOn} | ${group.objects} | ${group.clusters.length}`;
}

// An object of a set changed by a case: a copy with its fields replaced along the path given.
function changed(object: KubeObject, change: (copy: Record<string, unknown>) => void): KubeObject {
  const copy = structuredClone(object) as unknown as Record<string, unknown>;

  change(copy);
  return copy as unknown as KubeObject;
}

describe("the groups of Why, on the states of the fixtures", () => {
  for (const [state, expected] of Object.entries(EXPECTED_REASONS)) {
    it(`are those of the expectations on ${state}`, () => {
      const reasons = reasonsOf(objectsOf(setOf(state)));

      expect(reasons.pending).toBe(false);
      expect(reasons.groups.map(written)).toEqual(expected);
    });
  }

  it("are written for every state of the fixtures, and for no other", () => {
    expect(Object.keys(EXPECTED_REASONS).sort()).toEqual([...STATES].sort());
  });

  it("put a deletion past its 15 minutes in the group with no health past its threshold, resting on its stage, as on deleting a quarter of an hour later", () => {
    const set = setOf("deleting");
    const later = CAPTURE + (15 * 60 + 14) * 1000;
    const deleting = set.objects
      .filter((object) => object.kind === "Cluster" || object.kind === "MachineDeployment")
      .map((object): ReasonObject => {
        const read = reasonObject(set, object);

        return read.read.state === "read"
          ? { ...read, read: { ...read.read, status: set.statusOf(object, later) } }
          : read;
      });

    expect(reasonsOf(deleting).groups.map(written)).toEqual([
      "Cluster | With no health, past its threshold | Deleting past its threshold, from Deleting True WaitingForWorkersDeletion | 1 | 1",
      "MachineDeployment | With no health, past its threshold | Deleting past its threshold, from Deleting True Deleting | 1 | 1",
    ]);
    // Within its 15 minutes, the same deletion needs no look.
    expect(reasonsOf(objectsOf(set, ["Cluster", "MachineDeployment"])).groups).toEqual([]);
  });

  it("wait while an object waits for an input, the groups made of the others", () => {
    const set = setOf("machine-without-node");
    const waiting: ReasonObject = {
      kind: "Machine",
      name: "waiting",
      namespace: "freelens-capi-machine-without-node",
      cluster: "freelens-capi-machine-without-node/freelens-capi-machine-without-node",
      read: { state: "pending" },
    };
    const reasons = reasonsOf([...objectsOf(set), waiting]);

    expect(reasons.pending).toBe(true);
    expect(reasons.groups.map(written)).toEqual(EXPECTED_REASONS["machine-without-node"]);
  });
});

describe("what a group rests on", () => {
  it("is the condition that makes a health Degraded, its type, its status and its reason, as on kamaji-version-refused", () => {
    const [group] = reasonsOf(objectsOf(setOf("kamaji-version-refused"))).groups;

    expect(group?.kind).toBe("KamajiControlPlane");
    expect(group?.restsOn).toBe("TenantControlPlaneCreated False Pending");
    expect(group?.tooltip.objects[0]?.headline).toContain("admission webhook");
  });

  it("is the words of SPEC-0005, P10 without their numbers for a kind that no condition sums up, two MachineSets of different numbers in one group", () => {
    const without = setOf("machine-without-node");
    const rolling = setOf("rolling-out");
    const failing = rolling
      .ofKind("MachineSet")
      .find((each) => path(each, "status", "availableReplicas") === 0) as KubeObject;
    const scaled = changed(failing, (copy) => {
      (copy.spec as Record<string, unknown>).replicas = 3;
    });
    const rolled = rolling.with(failing, scaled);
    const sets = [
      reasonObject(
        without,
        without
          .ofKind("MachineSet")
          .find((each) => without.statusOf(each, CAPTURE).health.health === "Unhealthy") as KubeObject,
      ),
      reasonObject(rolled, scaled),
    ];
    const bases = sets.map((each) =>
      each.read.state === "read" && each.read.status.health.health !== "none"
        ? each.read.status.health.restsOn
        : undefined,
    );

    expect(bases[0]).not.toEqual(bases[1]);

    const { groups } = reasonsOf(sets);

    expect(groups.map(written)).toEqual([
      "MachineSet | Unhealthy, in progress | Machines available of the replicas | 2 | 2",
    ]);
  });

  it("is the reason of SPEC-0004, P18 for an object that cannot be read, or that is not found", () => {
    const unread = (name: string, cluster: string, state: "not read" | "not found", reason: string): ReasonObject => ({
      kind: "DevCluster",
      name,
      namespace: cluster,
      cluster: `${cluster}/${cluster}`,
      read: { state, reason },
    });
    const notRead = "Not read. The definition of its kind could not be read.";
    const { groups } = reasonsOf([
      unread("a", "one", "not read", notRead),
      unread("b", "two", "not read", notRead),
      unread("c", "three", "not found", "No such object is in the namespace three."),
    ]);

    expect(groups.map(written)).toEqual([
      `DevCluster | Not read | ${notRead} | 2 | 2`,
      "DevCluster | Not found | No such object is in the namespace three. | 1 | 1",
    ]);
  });

  it("is the cause of the mark for a stale health with nothing else to look at, as Older generation", () => {
    const set = setOf("healthy");
    const cluster = set.ofKind("Cluster")[0] as KubeObject;
    const older = changed(cluster, (copy) => {
      (copy.metadata as Record<string, unknown>).generation = 99;
    });
    const { groups } = reasonsOf([reasonObject(set.with(cluster, older), older)]);

    expect(groups.map(written)).toEqual(["Cluster | Healthy, stale | Older generation | 1 | 1"]);
  });
});

// The Machine of `machine-without-node`, copied into another Cluster, its name, its Cluster and its message changed, so
// that each copy names its own object, as the project writes it (R2.89 to R2.93).
function copiesOfMachine(count: number): ReasonObject[] {
  const set = setOf("machine-without-node");
  const machine = set
    .ofKind("Machine")
    .find(
      (each) =>
        path(each, "status", "nodeRef") === undefined &&
        each.metadata.labels?.["cluster.x-k8s.io/control-plane"] === undefined,
    ) as KubeObject;
  const original = machine.metadata.name;

  return Array.from({ length: count }, (_, index) => {
    const name = `copy-${index}`;
    const copy = changed(machine, (fields) => {
      const text = JSON.stringify(fields).replaceAll(original, name);

      Object.assign(fields, JSON.parse(text));
    });

    return { ...reasonObject(set.with(machine, copy), copy), cluster: `cluster-${index}/cluster-${index}` };
  });
}

describe("one cause on several Clusters", () => {
  it("is one group for the Machine of machine-without-node copied into three Clusters, never one for each message", () => {
    const copies = copiesOfMachine(3);
    const headlines = copies.map((copy) => reasonsOf([copy]).groups[0]?.tooltip.objects[0]?.headline);

    expect(new Set(headlines).size).toBe(3);

    const { groups } = reasonsOf(copies);

    expect(groups.map(written)).toEqual(["Machine | Unknown | Ready Unknown ReadyUnknown | 3 | 3"]);
  });

  it("gives the Clusters of a group sorted, whatever the order of its objects", () => {
    const [group] = reasonsOf([...copiesOfMachine(3)].reverse()).groups;

    expect(group?.clusters).toEqual(["cluster-0/cluster-0", "cluster-1/cluster-1", "cluster-2/cluster-2"]);
  });

  it("names each object in its tooltip with the headline of its condition, else its reason where its message is empty", () => {
    const set = setOf("kamaji-scaling");
    const cluster = set.ofKind("Cluster")[0] as KubeObject;
    const silent = changed(cluster, (copy) => {
      const conditions = (copy.status as { conditions: Record<string, unknown>[] }).conditions;

      for (const condition of conditions) if (condition.type === "Available") condition.message = "";
    });
    const [group] = reasonsOf([reasonObject(set.with(cluster, silent), silent)]).groups;

    expect(group === undefined ? undefined : written(group)).toBe(
      "Cluster | Unhealthy | Available False NotAvailable | 1 | 1",
    );
    expect(group?.tooltip.objects).toEqual([
      { name: `${cluster.metadata.namespace}/${cluster.metadata.name}`, headline: "NotAvailable" },
    ]);
  });

  it("counts a ClusterClass once and names it once however many Clusters name it, as its panel does, and counts each of those Clusters", () => {
    const named = (name: string, cluster: string): ReasonObject => ({
      kind: "ClusterClass",
      name,
      namespace: "classes",
      cluster,
      read: { state: "not found", reason: "No such object." },
    });
    const { groups } = reasonsOf([
      named("shared", "classes/one"),
      named("shared", "classes/two"),
      named("alone", "classes/three"),
      named("shared", "classes/three"),
      { ...named("shared", "others/four"), namespace: "others" },
    ]);

    expect(groups.map(written)).toEqual(["ClusterClass | Not found | No such object. | 3 | 4"]);
    expect(groups[0]?.tooltip).toEqual({
      objects: ["classes/alone", "classes/shared", "others/shared"].map((name) => ({ name, headline: undefined })),
      more: 0,
    });
  });

  it("names twenty objects at most in its tooltip, then how many more", () => {
    const [group] = reasonsOf(copiesOfMachine(TOOLTIP_OBJECTS + 5)).groups;

    expect(group?.objects).toBe(25);
    expect(group?.tooltip.objects).toHaveLength(20);
    expect(group?.tooltip.more).toBe(5);
  });
});

describe("the order and the number of the groups", () => {
  it("is worst first, and the larger groups first within a tone", () => {
    const scaling = setOf("kamaji-scaling");
    const refused = setOf("kamaji-version-refused");
    const pools = setOf("machine-pools");
    const without = setOf("machine-without-node");
    const { groups } = reasonsOf([
      ...objectsOf(scaling),
      ...objectsOf(refused),
      ...objectsOf(pools, ["Machine", "Cluster"]),
      ...objectsOf(without, ["MachineSet", "Machine"]),
    ]);

    expect(groups.map((group) => `${group.kind} | ${group.group.words} | ${group.objects}`)).toEqual([
      "Cluster | Unhealthy | 1",
      "KamajiControlPlane | Unhealthy | 1",
      "KamajiControlPlane | Degraded, past its threshold | 1",
      "Machine | Unhealthy, in progress | 2",
      "Cluster | Degraded, in progress | 1",
      "MachineSet | Unhealthy, in progress | 1",
      "Machine | Unknown | 1",
    ]);
  });

  it("is that of the groups of P4 from the last, the group with no health before Healthy, stale, whose token is that of Unknown", () => {
    const healthy = setOf("healthy");
    const cluster = healthy.ofKind("Cluster")[0] as KubeObject;
    const older = changed(cluster, (copy) => {
      (copy.metadata as Record<string, unknown>).generation = 99;
    });
    const deleting = setOf("kamaji-deleting");
    const { groups } = reasonsOf([
      reasonObject(healthy.with(cluster, older), older),
      ...objectsOf(deleting, ["KamajiControlPlane"]),
    ]);

    expect(groups.map(written)).toEqual([
      "KamajiControlPlane | With no health | Older generation | 1 | 1",
      "Cluster | Healthy, stale | Older generation | 1 | 1",
    ]);
  });

  it("is eight at first, then every group", () => {
    // The groups of two states, more than eight together.
    const reasons = reasonsOf([...objectsOf(setOf("no-status")), ...objectsOf(setOf("provisioning"))]);

    expect(reasons.groups.length).toBeGreaterThan(FIRST_REASONS);
    expect(shownReasons(reasons, false).shown).toEqual(reasons.groups.slice(0, 8));
    expect(shownReasons(reasons, false).more).toBe(reasons.groups.length - 8);
    expect(shownReasons(reasons, true)).toEqual({ shown: reasons.groups, more: 0 });
  });
});

describe("the id of a group", () => {
  it("joins its parts, each encoded, by a semicolon, and reads back to the same group, also for a reason of a provider that holds a semicolon", () => {
    const set = setOf("kamaji-version-refused");
    const control = set.ofKind("KamajiControlPlane", "controlplane.cluster.x-k8s.io/v1alpha2")[0] as KubeObject;
    const semicolon = changed(control, (copy) => {
      const conditions = path(copy, "status", "conditions") as { type: string; reason?: string }[];

      for (const condition of conditions) {
        if (condition.type === "TenantControlPlaneCreated") condition.reason = "Pending;Refused";
      }
    });
    const refused = set.with(control, semicolon);
    const reasons = reasonsOf([reasonObject(refused, semicolon)]);
    const [group] = reasons.groups;

    expect(group?.id).toBe(
      "KamajiControlPlane;degraded-past-its-threshold;TenantControlPlaneCreated;False;Pending%3BRefused",
    );
    expect(parseReasonId(group?.id ?? "")).toEqual({
      kind: "KamajiControlPlane",
      group: "degraded-past-its-threshold",
      parts: ["TenantControlPlaneCreated", "False", "Pending;Refused"],
    });
    expect(reasonNamed(reasons, group?.id ?? "")).toBe(group);
    expect(parseReasonId("Machine;no-such-group;Ready")).toBeUndefined();
  });

  it("is the one of the example of P8 for a Machine that a Node no longer reaches", () => {
    const set = setOf("machine-pools");
    const machine = set.ofKind("Machine")[0] as KubeObject;
    const [group] = reasonsOf([reasonObject(set, machine)]).groups;

    expect(group?.id).toBe("Machine;unhealthy-in-progress;Ready;False;NotReady");
  });
});

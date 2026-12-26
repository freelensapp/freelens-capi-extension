// The objects `add-on-states` (SPEC-0014, "The fixtures"), with no cluster: what they are, that the scripts that apply
// them accept them, and that each ClusterResourceSet is in the state of its name, by a table written by hand from the
// spec and read through the status model with what `reachOf` says of each binding.

import { describe, expect, it } from "vitest";
import { ownNamespaceProblem } from "../e2e/scripts/commands.mts";
import { applyPlan, creationLevels } from "../e2e/scripts/fixtures.mts";
import { ADD_ON_CLUSTERS, ADD_ON_NAMESPACE, ADD_ON_SETS, addOnObjects } from "../integration/__tests__/add-on-objects";
import { statusOf } from "../src/common/status/index";
import { bindingInputsOf } from "../src/common/views/add-on-reach";
import { ofKind } from "./fixture-sets";
import { CAPTURE, contextOf } from "./status-objects";

import type { ClusterObject, ClusterResourceSetBindingObject, KubeObjectData } from "../src/common/status/index";

const objects = addOnObjects();
const clusters = ofKind<ClusterObject>(objects, "Cluster");
const sets = ofKind<KubeObjectData>(objects, "ClusterResourceSet");
const bindings = ofKind<ClusterResourceSetBindingObject>(objects, "ClusterResourceSetBinding");

const nameOf = (object: KubeObjectData) => object.metadata.name;
const names = (list: readonly KubeObjectData[]) => list.map(nameOf);

function statusOfSet(name: string) {
  const set = sets.find((each) => nameOf(each) === name);

  if (set === undefined) throw new Error(`No ClusterResourceSet ${name}`);
  return statusOf(set, contextOf({ bindings: bindingInputsOf(set, bindings, clusters, true) }));
}

// What a status says: its health, its issues, its notes and what the binding of each Cluster records.
function reading(name: string) {
  const { health, notes } = statusOfSet(name);
  const basis = health.health === "none" || health.restsOn.form !== "bindings" ? undefined : health.restsOn;

  return {
    health: health.health,
    issues:
      health.health === "none" ? [] : health.issues.map((issue) => (issue.form === "resource" ? issue.state : "")),
    notes: notes.map((note) => (note.code === "deprecated-reason" ? note.reason : note.code)),
    clusters: Object.fromEntries(
      (basis?.clusters ?? []).map(({ cluster, resources }) => [
        cluster,
        resources.map(({ kind, name: resource, state }) => `${kind} ${resource}: ${state}`),
      ]),
    ),
  };
}

const { a, b, c } = ADD_ON_CLUSTERS;
const NETWORK = "ConfigMap network-manifests";
const STORAGE = "ConfigMap storage-manifests";
const REGISTRY = "Secret registry-manifests";

const EXPECTED: Record<(typeof ADD_ON_SETS)[number], ReturnType<typeof reading>> = {
  complete: {
    health: "Healthy",
    issues: [],
    notes: [],
    clusters: {
      [a]: [`${NETWORK}: applied`, `${REGISTRY}: applied`],
      [b]: [`${NETWORK}: applied`, `${REGISTRY}: applied`],
    },
  },
  missing: {
    health: "Degraded",
    issues: ["missing", "missing"],
    notes: [],
    clusters: {
      [a]: [`${NETWORK}: applied`, `${STORAGE}: missing`],
      [b]: [`${NETWORK}: applied`, `${STORAGE}: missing`],
    },
  },
  "apply-failed": {
    health: "Unhealthy",
    issues: ["not applied"],
    notes: ["ApplyFailed"],
    clusters: { [a]: [`${NETWORK}: applied`], [b]: [`${NETWORK}: not applied`] },
  },
  unreadable: {
    health: "Unknown",
    issues: ["not applied", "not applied"],
    notes: [],
    clusters: { [a]: [`${STORAGE}: content not read`], [b]: [`${STORAGE}: content not read`] },
  },
  "wrong-type": { health: "Unhealthy", issues: [], notes: ["WrongSecretType"], clusters: {} },
  "read-failed": { health: "Unhealthy", issues: [], notes: ["RetrievingResourceFailed"], clusters: {} },
  unreachable: {
    health: "Unhealthy",
    issues: ["missing"],
    notes: ["RemoteClusterClientFailed"],
    clusters: { [b]: [`${NETWORK}: missing`] },
  },
  "left-behind": { health: "Unhealthy", issues: [], notes: ["RemoteClusterClientFailed"], clusters: {} },
  stale: {
    health: "Healthy",
    issues: [],
    notes: [],
    clusters: { [a]: [`${NETWORK}: applied`], [c]: [`${NETWORK}: missing`, `${STORAGE}: no longer named`] },
  },
  "no-selector": { health: "Unknown", issues: [], notes: ["applied-to-no-cluster"], clusters: {} },
  paused: { health: "Unknown", issues: [], notes: ["applied-to-no-cluster"], clusters: {} },
  reconcile: {
    health: "Healthy",
    issues: [],
    notes: [],
    clusters: { [a]: [`${NETWORK}: applied`], [b]: [`${NETWORK}: applied`] },
  },
  deleting: { health: "none", issues: [], notes: [], clusters: {} },
};

describe("the objects add-on-states (SPEC-0014, The fixtures)", () => {
  it("are three Clusters, thirteen ClusterResourceSets and the binding of each Cluster, in one namespace, and nothing else", () => {
    expect(names(clusters)).toEqual([a, b, c]);
    expect(names(sets)).toEqual([...ADD_ON_SETS]);
    expect(names(bindings)).toEqual([a, b, c]);
    expect(objects).toHaveLength(3 + 13 + 3);
    expect(new Set(objects.map((object) => object.kind))).toEqual(
      new Set(["Cluster", "ClusterResourceSet", "ClusterResourceSetBinding"]),
    );
    expect(new Set(objects.map((object) => object.metadata.namespace))).toEqual(new Set([ADD_ON_NAMESPACE]));
  });

  it("go to a namespace of the scripts that no state holds, and the scripts accept them", () => {
    expect(ownNamespaceProblem(ADD_ON_NAMESPACE)).toBeUndefined();
    // The owners of the bindings, which are among the objects, come before them.
    expect(creationLevels(objects).map((level) => level.length)).toEqual([16, 3]);
    expect(objects.filter((object) => applyPlan(object, 0).deleting).map((object) => object.metadata.name)).toEqual([
      "deleting",
    ]);
    expect(objects.flatMap((object) => applyPlan(object, 0).changes)).toEqual([]);
  });

  it("are new at each call", () => {
    const [first] = addOnObjects();
    const again = addOnObjects();

    first.metadata.name = "changed";
    (first.status?.conditions as unknown[]).length = 0;
    expect(again).toEqual(objects);
    expect(addOnObjects()).toEqual(objects);

    // No two objects of one call share a value, so a change of one ClusterResourceSet changes no other.
    const [complete, missing] = ofKind<{ spec: { resources: { name: string }[] } }>(again, "ClusterResourceSet");

    complete.spec.resources[0].name = "changed";
    expect(missing.spec.resources[0].name).toBe("network-manifests");
  });

  it("hold Clusters past their first provisioning, available and Healthy", () => {
    for (const cluster of clusters) {
      const status = statusOf(cluster, contextOf({ machines: [], machinePools: [], healthChecks: [] }));

      expect(status.health).toMatchObject({ health: "Healthy" });
      expect(cluster.status?.conditions).toContainEqual(
        expect.objectContaining({ type: "ControlPlaneInitialized", status: "True" }),
      );
    }
  });

  it("have a row of the table for each ClusterResourceSet", () => {
    expect(Object.keys(EXPECTED)).toEqual([...ADD_ON_SETS]);
  });

  it.each([...ADD_ON_SETS])("%s is in the state of its name", (name) => {
    expect(reading(name)).toEqual(EXPECTED[name]);
  });

  it("tell the four states that the health does not name: deleting, paused, reconcile and an empty selector", () => {
    const setOf = (name: string) => sets.find((each) => nameOf(each) === name) as KubeObjectData;

    expect(statusOfSet("deleting").health).toEqual({ health: "none", because: "deleting" });
    expect(statusOfSet("paused").freshness).toMatchObject([{ cause: "Paused" }]);
    // The controller has not reconciled `deleting` since its deletion raised its generation.
    expect(sets.filter((set) => statusOfSet(nameOf(set) ?? "").freshness.length > 0).map(nameOf)).toEqual([
      "paused",
      "deleting",
    ]);
    expect(sets.filter((set) => (set.spec as { strategy: string }).strategy === "Reconcile").map(nameOf)).toEqual([
      "reconcile",
    ]);
    expect(setOf("no-selector").spec).toMatchObject({ clusterSelector: {} });
  });

  it("have bindings that name their Cluster, and ClusterResourceSets that exist and own them", () => {
    for (const binding of bindings) {
      const entries = (binding.spec?.bindings ?? []).map((entry) => entry.clusterResourceSetName);
      const owners = (binding.metadata as { ownerReferences?: { kind: string; name: string }[] }).ownerReferences ?? [];

      expect(binding.spec?.clusterName).toBe(nameOf(binding));
      expect(owners.map((owner) => `${owner.kind} ${owner.name}`)).toEqual(
        entries.map((entry) => `ClusterResourceSet ${entry}`),
      );
      expect(names(sets)).toEqual(expect.arrayContaining(entries));
    }
  });

  it("hold a mark in each deprecated message, a different one, and nowhere else, and the model gives none", () => {
    const marks = sets.flatMap((set) => {
      const { status } = set as { status?: { deprecated?: { v1beta1?: { conditions?: { message?: string }[] } } } };
      const messages = (status?.deprecated?.v1beta1?.conditions ?? []).flatMap(({ message }) => message ?? []);

      expect(messages.every((message) => message.endsWith(`never-shown-${nameOf(set)}`))).toBe(true);
      return messages;
    });

    expect(marks).toHaveLength(5);
    expect(JSON.stringify(objects).match(/never-shown-/g)).toHaveLength(marks.length);
    for (const name of ADD_ON_SETS) expect(JSON.stringify(statusOfSet(name))).not.toMatch(/never-shown-|sha256:/);
  });

  it("hold no time after the capture", () => {
    const times = JSON.stringify(objects).match(/\d{4}-\d{2}-\d{2}T[\d:]+Z/g) ?? [];

    expect(times.length).toBeGreaterThan(50);
    expect(times.filter((time) => Date.parse(time) >= CAPTURE)).toEqual([]);
  });
});

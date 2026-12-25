import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind } from "../../../test/fixture-sets";
import { isOfCluster, listedOf } from "./cluster-filter";
import { parseDetailsAddress } from "./details-address";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { KubeObjectData } from "../status/index";

// The rule of the filter by Cluster of the lists and of the number of a door (SPEC-0009, P5): an object is of a Cluster
// by its `spec.clusterName` and its namespace. The objects are those of the fixtures of SPEC-0002, and one that the
// fixtures do not hold is a copy of theirs with one field changed.

type Fields = Record<string, any>;

const HEALTHY = "freelens-capi-healthy";

const KINDS = ["Machine", "MachineDeployment", "MachinePool"] as const;

// The objects of the three kinds with a list, of three Clusters, each in a namespace of its own.
const OBJECTS = ["healthy", "rolling-out", "machine-pools"].flatMap((state) =>
  KINDS.flatMap((kind) => ofKind<KubeObject>(fixtureSet(state), kind)),
);

// The MachineDeployment of the Cluster of `healthy`, changed by a function of a copy of it.
function deployment(change: (object: Fields) => void = () => undefined): KubeObjectData {
  const [object] = ofKind<KubeObject>(fixtureSet("healthy"), "MachineDeployment");
  const copy = structuredClone(object) as unknown as Fields;

  change(copy);
  return copy as unknown as KubeObjectData;
}

const namesOf = (objects: readonly KubeObject[]) => objects.map((object) => `${object.kind} ${object.metadata.name}`);

describe("whether an object is of a Cluster (SPEC-0009, P5)", () => {
  it("is said by its spec.clusterName in the namespace of the Cluster", () => {
    expect(isOfCluster(deployment(), HEALTHY, HEALTHY)).toBe(true);
    expect(isOfCluster(deployment(), HEALTHY, "freelens-capi-rolling-out")).toBe(false);
  });

  it("is no for an object of another namespace that names the same Cluster", () => {
    const elsewhere = deployment((object) => {
      object.metadata.namespace = "freelens-capi-rolling-out";
    });

    expect(isOfCluster(elsewhere, HEALTHY, HEALTHY)).toBe(false);
  });

  it("is not said by the label of the Cluster, which an object may carry with no spec.clusterName, or lack beside one", () => {
    const labelled = deployment((object) => {
      delete object.spec.clusterName;
    });
    const unlabelled = deployment((object) => {
      delete object.metadata.labels;
    });

    expect(labelled.metadata.labels?.["cluster.x-k8s.io/cluster-name"]).toBe(HEALTHY);
    expect(isOfCluster(labelled, HEALTHY, HEALTHY)).toBe(false);
    expect(isOfCluster(unlabelled, HEALTHY, HEALTHY)).toBe(true);
  });
});

describe("the objects that a list shows (SPEC-0009, P5; SPEC-0008, P2)", () => {
  it("are all those that the page read, in their order, with no filter", () => {
    expect(OBJECTS.length).toBeGreaterThan(KINDS.length);
    expect(listedOf(OBJECTS, parseDetailsAddress(undefined))).toEqual(OBJECTS);
    expect(listedOf(OBJECTS, parseDetailsAddress(""))).toEqual(OBJECTS);
  });

  it("are those of the Cluster of the filter alone, whatever their kind", () => {
    const listed = listedOf(OBJECTS, parseDetailsAddress(`${HEALTHY}/${HEALTHY}`));

    expect(namesOf(listed)).toEqual(namesOf(KINDS.flatMap((kind) => ofKind<KubeObject>(fixtureSet("healthy"), kind))));
    expect(listed.length).toBeGreaterThan(0);
    // A Cluster that no object names, in a value of the right form.
    expect(listedOf(OBJECTS, parseDetailsAddress(`${HEALTHY}/no-such-cluster`))).toEqual([]);
  });

  it("are none for a value of another form than <namespace>/<name>", () => {
    for (const value of [HEALTHY, `${HEALTHY}/`, `${HEALTHY}/${HEALTHY}/x`]) {
      expect(parseDetailsAddress(value).state, value).toBe("invalid");
      expect(listedOf(OBJECTS, parseDetailsAddress(value)), value).toEqual([]);
    }
  });
});

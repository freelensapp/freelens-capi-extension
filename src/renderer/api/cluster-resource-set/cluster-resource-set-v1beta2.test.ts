import { describe, expect, it } from "vitest";
import { addOnObjects } from "../../../../integration/__tests__/add-on-objects";
import { fixtureSet, ofKind, STATES } from "../../../../test/fixture-sets";
import { ClusterResourceSet } from "./cluster-resource-set-v1beta2";

import type { ClusterResourceSetObject } from "../../../common/status/index";
import type { Condition, LabelSelector, V1Beta1Condition } from "../types";
import type { ClusterResourceSetSpec, ClusterResourceSetStatus, ResourceRef } from "./cluster-resource-set-v1beta2";

// The cases of SPEC-0014, "Tests", for the model of a ClusterResourceSet (P1): its static metadata, and its types, read
// against every set of the fixtures and against those of `add-on-states`
// (core/config/crd/bases/addons.cluster.x-k8s.io_clusterresourcesets.yaml, at v1.15.1), and their fit with the input of
// its rule of SPEC-0003.

// The fields of an interface, checked against it by the type check: every key, with whether the interface requires it.
type FieldsOf<T> = { readonly [K in keyof T]-?: {} extends Pick<T, K> ? "optional" : "required" };

const SPEC: FieldsOf<ClusterResourceSetSpec> = {
  clusterSelector: "required",
  resources: "required",
  strategy: "optional",
};
const SELECTOR: FieldsOf<LabelSelector> = { matchLabels: "optional", matchExpressions: "optional" };
const RESOURCE: FieldsOf<ResourceRef> = { kind: "required", name: "required" };
const STATUS: FieldsOf<ClusterResourceSetStatus> = {
  conditions: "optional",
  observedGeneration: "optional",
  deprecated: "optional",
};
const CONDITION: FieldsOf<Condition> = {
  type: "required",
  status: "required",
  observedGeneration: "optional",
  lastTransitionTime: "required",
  reason: "required",
  message: "required",
};
const DEPRECATED: FieldsOf<V1Beta1Condition> = {
  type: "required",
  status: "required",
  severity: "optional",
  lastTransitionTime: "required",
  reason: "optional",
  message: "optional",
};

// The fields of an object that the interface does not declare, and those that it requires and the object has not.
function misfits(value: object, shape: Readonly<Record<string, "optional" | "required">>): string[] {
  return [
    ...Object.keys(value).filter((key) => !(key in shape)),
    ...Object.keys(shape).filter((key) => shape[key] === "required" && !(key in value)),
  ];
}

interface Fixture {
  readonly apiVersion: string;
  readonly metadata: { readonly name: string };
  readonly spec: ClusterResourceSetSpec;
  readonly status?: ClusterResourceSetStatus;
}

const OF_FIXTURES = STATES.flatMap((state) => ofKind<Fixture>(fixtureSet(state), "ClusterResourceSet"));
const OF_ADD_ONS = addOnObjects().filter(({ kind }) => kind === "ClusterResourceSet") as unknown as Fixture[];

describe("the model of a ClusterResourceSet at v1beta2", () => {
  it("has the static metadata of the definition, and the title of the page (SPEC-0014, P1)", () => {
    expect(ClusterResourceSet.kind).toBe("ClusterResourceSet");
    expect(ClusterResourceSet.namespaced).toBe(true);
    expect(ClusterResourceSet.apiBase).toBe("/apis/addons.cluster.x-k8s.io/v1beta2/clusterresourcesets");
    expect(ClusterResourceSet.crd).toEqual({
      apiVersions: ["addons.cluster.x-k8s.io/v1beta2"],
      plural: "clusterresourcesets",
      singular: "clusterresourceset",
      title: "Cluster Resource Sets",
    });
  });

  it.each([
    ["of the fixtures", OF_FIXTURES],
    ["of add-on-states", OF_ADD_ONS],
  ])("types every field of the sets %s, and requires none that one leaves out", (_which, sets) => {
    expect(sets.length).toBeGreaterThan(0);
    for (const { apiVersion, metadata, spec, status } of sets) {
      expect(apiVersion).toBe(ClusterResourceSet.crd.apiVersions[0]);
      expect(misfits(spec, SPEC), metadata.name).toEqual([]);
      expect(misfits(spec.clusterSelector, SELECTOR), metadata.name).toEqual([]);
      for (const resource of spec.resources) {
        expect(misfits(resource, RESOURCE), metadata.name).toEqual([]);
        expect(["Secret", "ConfigMap"]).toContain(resource.kind);
      }
      if (status === undefined) continue;
      expect(misfits(status, STATUS), metadata.name).toEqual([]);
      for (const condition of status.conditions ?? []) expect(misfits(condition, CONDITION)).toEqual([]);
      for (const condition of status.deprecated?.v1beta1?.conditions ?? []) {
        expect(misfits(condition, DEPRECATED)).toEqual([]);
      }
    }
  });

  it("fits the input of the status model, and refuses a resource of another kind and another strategy", () => {
    const asInput = (set: ClusterResourceSet): ClusterResourceSetObject => set;
    // @ts-expect-error: a set names a Secret or a ConfigMap alone (crd, `spec.resources.items.kind.enum`)
    const another: ResourceRef = { kind: "Deployment", name: "network" };
    // @ts-expect-error: the strategy is one of two words (crd, `spec.strategy.enum`)
    const strategy: ClusterResourceSetSpec["strategy"] = "Always";
    // @ts-expect-error: a set names its resources (crd, `spec.required`)
    const noResources: ClusterResourceSetSpec = { clusterSelector: {} };

    expect([typeof asInput, another, strategy, noResources]).toHaveLength(4);
  });
});

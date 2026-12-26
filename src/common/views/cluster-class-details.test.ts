import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind } from "../../../test/fixture-sets";
import { classTemplateOf } from "./cluster-class-details";

// The cases of SPEC-0012, "Tests", "Unit", `cluster-class-details.test.ts`, the part of the second pull request: the
// template that a part of a class names (facts 2 and 16).

const REFERENCE = { apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2", kind: "DevClusterTemplate", name: "a" };

describe("the template that a part of a class names (SPEC-0012, facts 2 and 16)", () => {
  it("is the reference of the part, with its kind, its name and its version", () => {
    const [{ spec }] = ofKind<{ spec: { controlPlane: { machineInfrastructure: unknown } } }>(
      fixtureSet("healthy"),
      "ClusterClass",
    );

    expect(classTemplateOf(spec.controlPlane)).toEqual({
      form: "reference",
      kind: "KubeadmControlPlaneTemplate",
      name: "quick-start-control-plane",
      apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
    });
    expect(classTemplateOf(spec.controlPlane.machineInfrastructure)).toMatchObject({ kind: "DevMachineTemplate" });
  });

  it("is the inline template where there is no reference, by its kind and its version alone, with nothing else of it", () => {
    const template = {
      apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
      kind: "DevClusterTemplate",
      spec: { template: { spec: { files: [{ content: "not read" }] } } },
    };

    expect(classTemplateOf({ template })).toEqual({
      form: "inline",
      kind: "DevClusterTemplate",
      apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
    });
    expect(classTemplateOf({ template: { kind: "DevClusterTemplate" } })).toEqual({
      form: "inline",
      kind: "DevClusterTemplate",
      apiVersion: undefined,
    });
  });

  it("is the reference of a part that has both, and the inline template beside a reference with a field missing or empty", () => {
    const template = { apiVersion: "example.com/v1", kind: "InlineTemplate" };

    expect(classTemplateOf({ templateRef: REFERENCE, template })).toEqual({ form: "reference", ...REFERENCE });
    for (const name of ["apiVersion", "kind", "name"] as const) {
      expect(classTemplateOf({ templateRef: { ...REFERENCE, [name]: "" }, template })?.form).toBe("inline");
      expect(classTemplateOf({ templateRef: { ...REFERENCE, [name]: undefined }, template })?.form).toBe("inline");
    }
  });

  it("is none for a part with neither, or that is not of the kind that the schema declares", () => {
    for (const part of [
      undefined,
      null,
      "text",
      {},
      { templateRef: "a" },
      { templateRef: { ...REFERENCE, name: 1 } },
      { template: {} },
      { template: { kind: "" } },
      { template: ["a"] },
    ]) {
      expect(classTemplateOf(part)).toBeUndefined();
    }
  });
});

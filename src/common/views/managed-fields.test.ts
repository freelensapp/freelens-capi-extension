import { describe, expect, it } from "vitest";
import { holdsKubeadmConfiguration, managersOf } from "./managed-fields";

import type { KubeObjectData } from "../status/index";

// The cases of the managed fields of an object that holds a kubeadm configuration (SPEC-0011, P4).

const BOOTSTRAP = "bootstrap.cluster.x-k8s.io";
const CONTROL_PLANE = "controlplane.cluster.x-k8s.io";

const objectOf = (group: string, kind: string, managedFields?: unknown) =>
  ({ apiVersion: `${group}/v1beta2`, kind, metadata: { name: "some", managedFields } }) as unknown as KubeObjectData;

describe("the kinds whose spec holds a kubeadm configuration (SPEC-0011, P4)", () => {
  it.each([
    [BOOTSTRAP, "KubeadmConfig"],
    [BOOTSTRAP, "KubeadmConfigTemplate"],
    [CONTROL_PLANE, "KubeadmControlPlane"],
    [CONTROL_PLANE, "KubeadmControlPlaneTemplate"],
  ])("are, in %s, the %s", (group, kind) => {
    expect(holdsKubeadmConfiguration(group, kind)).toBe(true);
    expect(managersOf(objectOf(group, kind, []))).toEqual([]);
  });

  it.each([
    ["cluster.x-k8s.io", "Machine"],
    [CONTROL_PLANE, "KamajiControlPlane"],
    ["example.com", "KubeadmConfig"],
    ["example.com", "KubeadmConfigTemplate"],
  ])("are not, in %s, the %s, whose managed fields the host shows", (group, kind) => {
    expect(holdsKubeadmConfiguration(group, kind)).toBe(false);
    expect(managersOf(objectOf(group, kind, [{ manager: "kubectl", operation: "Apply" }]))).toBeUndefined();
  });
});

describe("the managers of such an object (SPEC-0011, P4)", () => {
  it("are in the words of the host, in the order of the object, with no field and no entry that names no one", () => {
    const fieldsV1 = { 'k:{"name":"a","value":"marked"}': {} };

    expect(
      managersOf(
        objectOf(CONTROL_PLANE, "KubeadmControlPlane", [
          { manager: "kubectl", operation: "Apply", fieldsV1 },
          { manager: "manager", operation: "Update", subresource: "status", fieldsV1 },
          { manager: "", operation: "Update", fieldsV1 },
          { manager: "of-no-operation", fieldsV1 },
          "marked",
        ]),
      ),
    ).toEqual(["kubectl: Apply", "manager: Update (status)"]);
  });

  it("are none for an object with no managed fields", () => {
    expect(managersOf(objectOf(BOOTSTRAP, "KubeadmConfig"))).toEqual([]);
  });
});

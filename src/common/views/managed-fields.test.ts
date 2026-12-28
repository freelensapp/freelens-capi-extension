import { describe, expect, it } from "vitest";
import { holdsKubeadmConfiguration, lastManagerOfReplicas, managersOf } from "./managed-fields";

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

describe("the manager that wrote the replicas last (SPEC-0018, G3)", () => {
  const REPLICAS = { "f:spec": { "f:replicas": {} } };
  const lastOf = (managedFields?: unknown) =>
    lastManagerOfReplicas(objectOf("cluster.x-k8s.io", "MachineDeployment", managedFields));
  const wrote = (manager: string, time?: string, fieldsV1: unknown = REPLICAS) => ({
    manager,
    operation: "Update",
    fieldsV1,
    ...(time === undefined ? { subresource: "scale" } : { time }),
  });

  it("is none for an object with no managed fields, or with none that a cluster writes", () => {
    expect(lastOf()).toBeUndefined();
    expect(lastOf("another-tool")).toBeUndefined();
    expect(lastOf(["another-tool", null, { fieldsV1: REPLICAS }, wrote("")])).toBeUndefined();
  });

  it.each(["manager", "capi-topology", "capi-machinedeployment", "Freelens", "kubectl", "kubectl-patch"])(
    "is none when it is %s, also after another tool",
    (manager) => {
      expect(lastOf([wrote(manager, "2026-01-01T00:00:02Z")])).toBeUndefined();
      expect(
        lastOf([wrote("another-tool", "2026-01-01T00:00:01Z"), wrote(manager, "2026-01-01T00:00:02Z")]),
      ).toBeUndefined();
    },
  );

  it.each(["another-tool", "managers", "capi", "Freelens-other", "my-kubectl"])(
    "is %s, a name of another",
    (manager) => {
      expect(lastOf([wrote(manager, "2026-01-01T00:00:02Z")])).toBe(manager);
    },
  );

  it("is the last by its time, in either order of the list, and the last of the list at the same time", () => {
    const entries = [wrote("first", "2026-01-01T00:00:09Z"), wrote("second", "2026-01-01T00:00:10Z")];

    expect(lastOf(entries)).toBe("second");
    expect(lastOf([...entries].reverse())).toBe("second");
    expect(lastOf([wrote("one", "2026-01-01T00:00:09Z"), wrote("other", "2026-01-01T00:00:09Z")])).toBe("other");
  });

  it("is one with no time, as that of the scale subresource, only beside none that has one", () => {
    expect(lastOf([wrote("scaler")])).toBe("scaler");
    expect(lastOf([wrote("scaler"), wrote("another")])).toBe("another");
    for (const other of [wrote("scaler"), wrote("scaler", "no time")]) {
      expect(lastOf([wrote("timed", "2026-01-01T00:00:09Z"), other])).toBe("timed");
      expect(lastOf([other, wrote("timed", "2026-01-01T00:00:09Z")])).toBe("timed");
    }
  });

  it("follows the keys to the replicas of the spec alone, and no word elsewhere", () => {
    for (const fieldsV1 of [
      { "f:status": { "f:replicas": {} } },
      { "f:spec": { "f:template": { "f:replicas": {} } } },
      { "f:spec": { 'k:{"name":"f:replicas"}': {} } },
      { "f:metadata": { "f:annotations": { "f:replicas": {} } } },
      undefined,
    ]) {
      expect(lastOf([wrote("another-tool", "2026-01-01T00:00:01Z", fieldsV1 ?? null)])).toBeUndefined();
    }
  });
});

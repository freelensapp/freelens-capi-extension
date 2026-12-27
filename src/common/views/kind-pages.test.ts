import { describe, expect, it } from "vitest";
import { KIND_PAGES, kindPageOf } from "./kind-pages";

// The pages of the kinds, for the section Kinds of the details of a provider (SPEC-0016, P8, P14). That the table holds
// every kind of `customResources` with a page, and no page that is not registered, is a case of
// `src/renderer/index.test.tsx`.

describe("the page that lists a kind (SPEC-0016, P8, P14)", () => {
  const PAGES = [
    ["cluster.x-k8s.io", "Cluster", "clusters"],
    ["cluster.x-k8s.io", "Machine", "machines"],
    ["cluster.x-k8s.io", "MachineDeployment", "machine-deployments"],
    ["cluster.x-k8s.io", "MachineSet", "machine-sets"],
    ["cluster.x-k8s.io", "MachinePool", "machine-pools"],
    ["cluster.x-k8s.io", "ClusterClass", "cluster-classes"],
    ["cluster.x-k8s.io", "MachineHealthCheck", "machine-health-checks"],
    ["cluster.x-k8s.io", "MachineDrainRule", "machine-drain-rules"],
    ["addons.cluster.x-k8s.io", "ClusterResourceSet", "cluster-resource-sets"],
    ["controlplane.cluster.x-k8s.io", "KubeadmControlPlane", "control-planes"],
    ["controlplane.cluster.x-k8s.io", "KamajiControlPlane", "control-planes"],
    ["ipam.cluster.x-k8s.io", "IPAddressClaim", "ip-addresses"],
    ["ipam.cluster.x-k8s.io", "IPAddress", "ip-addresses"],
    ["runtime.cluster.x-k8s.io", "ExtensionConfig", "runtime-extensions"],
  ] as const;

  it.each(PAGES)("is, for %s %s, %s", (group, kind, page) => {
    expect(kindPageOf(group, kind)).toBe(page);
  });

  it("has a case above for each line of the table", () => {
    expect(Object.keys(KIND_PAGES).sort()).toEqual(PAGES.map(([group, kind]) => `${group}/${kind}`).sort());
  });

  it("is none for a kind of the same name in another group", () => {
    expect(kindPageOf("cluster.x-k8s.io", "IPAddress")).toBeUndefined();
    expect(kindPageOf("machine.example.io", "Machine")).toBeUndefined();
  });

  it("is none for a kind that no page lists", () => {
    expect(kindPageOf("bootstrap.cluster.x-k8s.io", "KubeadmConfig")).toBeUndefined();
    expect(kindPageOf("controlplane.cluster.x-k8s.io", "KubeadmControlPlaneTemplate")).toBeUndefined();
  });
});

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The pages of the extension that list a kind, by the group and the kind, for the section Kinds of the details of a
// provider (SPEC-0016, P8, P14). A kind that gets a page adds its line here: a case of `src/renderer/index.test.tsx`
// holds the table against `customResources` and against the pages registered.

// The ids of those pages (`src/renderer/pages/page-ids.ts`).
export type KindPage =
  | "clusters"
  | "machines"
  | "machine-deployments"
  | "machine-sets"
  | "machine-pools"
  | "control-planes"
  | "cluster-classes"
  | "machine-health-checks"
  | "machine-drain-rules"
  | "cluster-resource-sets"
  | "ip-addresses"
  | "runtime-extensions";

export const KIND_PAGES: Readonly<Record<string, KindPage>> = {
  "cluster.x-k8s.io/Cluster": "clusters",
  "cluster.x-k8s.io/Machine": "machines",
  "cluster.x-k8s.io/MachineDeployment": "machine-deployments",
  "cluster.x-k8s.io/MachineSet": "machine-sets",
  "cluster.x-k8s.io/MachinePool": "machine-pools",
  "cluster.x-k8s.io/ClusterClass": "cluster-classes",
  "cluster.x-k8s.io/MachineHealthCheck": "machine-health-checks",
  "cluster.x-k8s.io/MachineDrainRule": "machine-drain-rules",
  "addons.cluster.x-k8s.io/ClusterResourceSet": "cluster-resource-sets",
  // The kinds of `customResources` alone: the page also lists the control planes of another provider that a Cluster
  // names (SPEC-0011, P1), and their kind is text here (SPEC-0016, "Notes and deviations").
  "controlplane.cluster.x-k8s.io/KubeadmControlPlane": "control-planes",
  "controlplane.cluster.x-k8s.io/KamajiControlPlane": "control-planes",
  // The page of the IP addresses lists the claims, and the addresses that no claim names (SPEC-0015, "Two pages").
  "ipam.cluster.x-k8s.io/IPAddressClaim": "ip-addresses",
  "ipam.cluster.x-k8s.io/IPAddress": "ip-addresses",
  "runtime.cluster.x-k8s.io/ExtensionConfig": "runtime-extensions",
};

// The page that lists a kind; undefined for a kind with none, which is text.
export function kindPageOf(group: string, kind: string): KindPage | undefined {
  const key = `${group}/${kind}`;

  return Object.hasOwn(KIND_PAGES, key) ? KIND_PAGES[key] : undefined;
}

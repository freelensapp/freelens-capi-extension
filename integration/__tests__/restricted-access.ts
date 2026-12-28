/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The second identity of the restricted session (SPEC-0004, P23), as pure data and functions, which its unit test
// checks with no cluster: a ServiceAccount in a namespace of its own on the cluster of the definitions, what each step
// of a case lets it read, the objects of RBAC that grant it, the permissions that the session asks the cluster about
// until it answers as the step says, the refusals that a step expects, and the kubeconfig that holds its token. Its
// name does not match `*.tests.ts`, so Vitest does not collect it as a session.
//
// What an identity may read is said as an access: in `default` and in the namespaces of the fixtures, every kind that
// the page of the Clusters, the tree of a Cluster, the page of the Machines (SPEC-0008), those of the
// MachineDeployments and of the MachineSets (SPEC-0009), that of the MachinePools (SPEC-0010), that of the
// ClusterClasses (SPEC-0012), that of the control planes (SPEC-0011) and that of the IP addresses (SPEC-0015) read, and
// the events, which the details of an
// object and the tree of a Cluster read in its namespace (SPEC-0017, P2, P8), but those that the access refuses there,
// or every such kind over the whole cluster; the ExtensionConfigs, which have no namespace, over the whole cluster in an
// access that says so alone (SPEC-0015, "The states that are not the happy one"); the definitions,
// listed, or read by their names alone; the kinds of the
// read of the providers, which every view makes over the whole cluster (SPEC-0006, P3, P20), granted apart, over the
// whole cluster or in some namespaces, and by default nowhere but what the start page of the host reads; and in every
// access, the namespaces over the whole cluster, as the frame of a cluster lists them, and what the start page of the
// host reads in `default`, so that no other read of the session is refused. Every role grants `get`, `list` and `watch`
// alone.

import { IDENTITY_NAMESPACE } from "../../e2e/scripts/commands.mts";
import { printedObjects } from "../../e2e/scripts/fixtures.mts";
import { statesOf } from "../../e2e/scripts/sets.mts";

// The objects of the identity on the cluster of the definitions, the name of its kubeconfig file, and the label of
// every object that the session makes, by which it finds them again, also those that a run that was killed left.
export const IDENTITY = {
  // The scripts refuse to fill or to remove it as the namespace of the objects of a session (`ownNamespaceProblem`).
  namespace: IDENTITY_NAMESPACE,
  serviceAccount: "freelens-capi-restricted",
  // The name of the cluster, of the user and of the context of its kubeconfig: the name of the cluster in the catalog
  // of Freelens.
  context: "freelens-capi-restricted",
  file: "freelens-capi-restricted.kubeconfig",
  // The second kubeconfig of case 14 of SPEC-0006, whose context names the namespace of healthy from its first write:
  // a cluster of its own in the catalog, which the host connects first with that namespace (H13).
  namespacedContext: "freelens-capi-restricted-namespaced",
  namespacedFile: "freelens-capi-restricted-namespaced.kubeconfig",
  label: "test-environment.freelens.app/session",
  labelValue: "restricted",
} as const;

// The user that the cluster sees in a request of the identity, which names it in a refusal.
export const IDENTITY_USER = `system:serviceaccount:${IDENTITY.namespace}:${IDENTITY.serviceAccount}`;

// A kind that the identity reads: its group, the version at which a view lists it, and its plural.
export interface Kind {
  readonly group: string;
  readonly version: string;
  readonly plural: string;
  // Set for a kind that has no namespace, which is listed over the whole cluster whatever the filter selects.
  readonly scope?: "cluster";
}

const CORE = "cluster.x-k8s.io";
const OPERATOR = "operator.cluster.x-k8s.io";

// The kinds that the page of the Clusters reads in the namespaces of the filter, and a view of one Cluster in its
// namespace (SPEC-0004, "What the view reads"): the Clusters and the kinds of the context, at the versions that the view
// reads. The seven kinds of the operator left them for the read of the providers (SPEC-0006, P20).
export const PAGE_KINDS: readonly Kind[] = [
  { group: CORE, version: "v1beta2", plural: "clusters" },
  { group: CORE, version: "v1beta2", plural: "machines" },
  { group: CORE, version: "v1beta2", plural: "machinesets" },
  { group: CORE, version: "v1beta2", plural: "machinedeployments" },
  { group: CORE, version: "v1beta2", plural: "machinepools" },
  { group: "controlplane.cluster.x-k8s.io", version: "v1beta2", plural: "kubeadmcontrolplanes" },
  { group: CORE, version: "v1beta2", plural: "machinehealthchecks" },
  { group: CORE, version: "v1beta2", plural: "clusterclasses" },
];

// The kinds of the read of the providers, which every view makes over the whole cluster, and, after a refusal there,
// in the namespaces of the filter (SPEC-0006, P3, P20): the Deployments, by the selector of the label of a provider,
// the seven kinds of the operator, with no selector, and the `Provider` objects of `clusterctl`, the inventory, which
// the read reads while the overview or the page of the providers holds it (SPEC-0016, P13), with no selector either.
export const DEPLOYMENTS: Kind = { group: "apps", version: "v1", plural: "deployments" };
export const PROVIDER_LABEL_SELECTOR = "cluster.x-k8s.io/provider";
export const OPERATOR_KINDS: readonly Kind[] = [
  "coreproviders",
  "bootstrapproviders",
  "controlplaneproviders",
  "infrastructureproviders",
  "addonproviders",
  "ipamproviders",
  "runtimeextensionproviders",
].map((plural) => ({ group: OPERATOR, version: "v1alpha2", plural }));
export const INVENTORY: Kind = { group: "clusterctl.cluster.x-k8s.io", version: "v1alpha3", plural: "providers" };
export const PROVIDERS_READ_KINDS: readonly Kind[] = [DEPLOYMENTS, ...OPERATOR_KINDS, INVENTORY];

// The kinds that the tree of a Cluster reads beside them, through its models, in the namespace of its Cluster
// (SPEC-0005, "What the tree reads", P6), at the versions that it reads.
export const TREE_KINDS: readonly Kind[] = [
  { group: "bootstrap.cluster.x-k8s.io", version: "v1beta2", plural: "kubeadmconfigs" },
  { group: "bootstrap.cluster.x-k8s.io", version: "v1beta2", plural: "kubeadmconfigtemplates" },
  { group: "addons.cluster.x-k8s.io", version: "v1beta2", plural: "clusterresourcesets" },
  { group: "addons.cluster.x-k8s.io", version: "v1beta2", plural: "clusterresourcesetbindings" },
  { group: "ipam.cluster.x-k8s.io", version: "v1beta2", plural: "ipaddressclaims" },
  { group: "ipam.cluster.x-k8s.io", version: "v1beta2", plural: "ipaddresses" },
];

const DEVELOPMENT = "infrastructure.cluster.x-k8s.io";

// The infrastructure cluster of the fixtures, a DevCluster of the development provider, which the page and the
// details read for the references of the Clusters at the version of its contract label (P3; SPEC-0001, R1.19).
export const INFRASTRUCTURE: Kind = { group: DEVELOPMENT, version: "v1beta2", plural: "devclusters" };

// The control plane of the Kamaji Clusters of the fixtures, which the page, the details and the tree read for the
// references of those Clusters at the version of its contract label, `v1alpha2` (SPEC-0028, K1, K2, P8).
export const KAMAJI_CONTROL_PLANE: Kind = {
  group: "controlplane.cluster.x-k8s.io",
  version: "v1alpha2",
  plural: "kamajicontrolplanes",
};

// The infrastructure machine of every Machine of the fixtures, a DevMachine of the development provider, which the tree
// and the page of the Machines read for the references of the Machines at the version of its contract label
// (SPEC-0005, P6; SPEC-0008, P8).
export const INFRASTRUCTURE_MACHINE: Kind = { group: DEVELOPMENT, version: "v1beta2", plural: "devmachines" };

// The infrastructure pool of every MachinePool of the fixtures, a DevMachinePool of the development provider, which the
// tree and the page of the MachinePools read for the references of the pools at the version of its contract label
// (SPEC-0005, P6; SPEC-0010, P6).
export const INFRASTRUCTURE_POOL: Kind = { group: DEVELOPMENT, version: "v1beta2", plural: "devmachinepools" };

// The kinds of the providers of the fixtures that the tree reads, through the references of the objects of a Cluster,
// at the version of their contract label: its infrastructure cluster, and the infrastructure machines, their templates
// and the infrastructure machine pools of the development provider (SPEC-0005, P6), and the control plane of the
// Kamaji Clusters (SPEC-0028, "Tests").
export const PROVIDER_KINDS: readonly Kind[] = [
  INFRASTRUCTURE,
  INFRASTRUCTURE_MACHINE,
  { group: DEVELOPMENT, version: "v1beta2", plural: "devmachinetemplates" },
  INFRASTRUCTURE_POOL,
  KAMAJI_CONTROL_PLANE,
];

// The templates of the development provider that the ClusterClasses of the fixtures name beside those of the
// infrastructure machines, which the page of the ClusterClasses reads at the version of each reference and no other view
// does (SPEC-0012, P13).
export const CLUSTER_TEMPLATE: Kind = { group: DEVELOPMENT, version: "v1beta2", plural: "devclustertemplates" };
export const CLASS_TEMPLATE_KINDS: readonly Kind[] = [
  CLUSTER_TEMPLATE,
  { group: DEVELOPMENT, version: "v1beta2", plural: "devmachinepooltemplates" },
];

// The events of the core group, which the details of an object and the tree of a Cluster list and watch in its
// namespace (SPEC-0017, P2, P8), and which the details of the host, open over a page, list too: those of each namespace
// of the filter, for their store, and those of their object alone, by a field selector, in its namespace
// (freelens:packages/core/src/renderer/components/events/kube-event-details.tsx:103-106, 157-161).
export const EVENTS: Kind = { group: "", version: "v1", plural: "events" };

// The MachineDrainRules, which the page of the Machines and that of the drain rules read, and neither the page of the
// Clusters nor the tree (SPEC-0013, P13).
export const MACHINE_DRAIN_RULES: Kind = { group: CORE, version: "v1beta2", plural: "machinedrainrules" };

// The template that a KubeadmControlPlane was made from, one of which the page of the control planes gets by its name
// when its details open, and which no view lists or watches (SPEC-0011, P13, "Safety"). An access grants or refuses it as
// every other kind, by the same three verbs, so that a refusal is that of the `get` too.
export const CONTROL_PLANE_TEMPLATE: Kind = {
  group: "controlplane.cluster.x-k8s.io",
  version: "v1beta2",
  plural: "kubeadmcontrolplanetemplates",
};

// The two kinds of pool of the test environment, which the IPAddressClaims and the IPAddresses of the fixtures name and the
// page of the IP addresses reads, each at the version that its definition gives: the AddressPool by its contract label,
// the PrefixPool, which has none, by its storage version, which is served (SPEC-0015, P4, P15).
export const POOL_KINDS: readonly Kind[] = ["addresspools", "prefixpools"].map((plural) => ({
  group: "ipam.test-environment.freelens.app",
  version: "v1alpha1",
  plural,
}));

// The ExtensionConfigs, which have no namespace: a role of the cluster alone grants them, so an access that reads them
// says it apart (`Access.extensionConfigs`), and no page but that of the runtime extensions, with the panel of one in the
// details of the host, reads them (SPEC-0015, P10, P14).
export const EXTENSION_CONFIGS: Kind = {
  group: "runtime.cluster.x-k8s.io",
  version: "v1beta2",
  plural: "extensionconfigs",
  scope: "cluster",
};

// Every kind that an access grants or refuses in a namespace.
export const READ_KINDS: readonly Kind[] = [
  ...PAGE_KINDS,
  MACHINE_DRAIN_RULES,
  ...TREE_KINDS,
  ...PROVIDER_KINDS,
  ...CLASS_TEMPLATE_KINDS,
  CONTROL_PLANE_TEMPLATE,
  ...POOL_KINDS,
  EVENTS,
];

// What the start page of the host reads in the namespace that the filter selects for a cluster opened for the first
// time, `default`: the overview of the workloads, for a user who may not list the Nodes
// (freelens:packages/core/src/renderer/components/workloads-overview/overview.tsx:71-80;
// freelens:packages/core/src/renderer/frames/cluster-frame/start-url.injectable.ts:20-26). The events are read in the
// namespaces of the fixtures too, by the details of an object (`EVENTS`).
export const START_PAGE_RULES = [
  { apiGroups: [""], resources: ["events", "pods"] },
  { apiGroups: ["apps"], resources: ["daemonsets", "deployments", "replicasets", "statefulsets"] },
  { apiGroups: ["batch"], resources: ["cronjobs", "jobs"] },
] as const;

// The definitions that a view reads by their names when the host may not list them (P3): those of the kinds that a
// Cluster of the fixtures names, its control plane, a KubeadmControlPlane or a KamajiControlPlane (SPEC-0028, "Tests"),
// and its infrastructure cluster; those that the tree of the Cluster of `healthy` reads beside them, of its
// infrastructure machines and of their templates (SPEC-0005, P6); and that of the infrastructure pools that the page of
// the MachinePools reads (SPEC-0010, P6).
export const CONTROL_PLANE_DEFINITION = "kubeadmcontrolplanes.controlplane.cluster.x-k8s.io";
export const KAMAJI_CONTROL_PLANE_DEFINITION = "kamajicontrolplanes.controlplane.cluster.x-k8s.io";
export const INFRASTRUCTURE_DEFINITION = "devclusters.infrastructure.cluster.x-k8s.io";
export const MACHINE_DEFINITION = "devmachines.infrastructure.cluster.x-k8s.io";
export const MACHINE_TEMPLATE_DEFINITION = "devmachinetemplates.infrastructure.cluster.x-k8s.io";
export const MACHINE_POOL_DEFINITION = "devmachinepools.infrastructure.cluster.x-k8s.io";
export const NAMED_DEFINITIONS = [
  CONTROL_PLANE_DEFINITION,
  KAMAJI_CONTROL_PLANE_DEFINITION,
  INFRASTRUCTURE_DEFINITION,
  MACHINE_DEFINITION,
  MACHINE_TEMPLATE_DEFINITION,
  MACHINE_POOL_DEFINITION,
] as const;

// The heading of the part of the providers of the overview, "Providers (<n>)", its first line.
const PROVIDERS_HEADING = '[data-testid="capi-overview-providers"] > h6';

// The notice of the section Events, the last of the details of an object (SPEC-0017, P6).
const EVENTS_NOTICE = '[data-testid="capi-events-notice"]';

// The screenshots of the session whose state the page tells away from its top, by their names, and the element that
// tells it, which the session scrolls into view before the screenshot and keeps there, read back by `settle` from its top
// to its bottom (SPEC-0007, P12): the notice that the case of the Clusters refused over the whole cluster waits for,
// under the notices of the other kinds, scrolled as little as it needs; and the heading of the part of the providers of
// the overview, where cases 10, 11 and 12 say their refusals, scrolled to the top of the window (`start`), under the
// strip of the tabs, so that the three show the part from its heading, whatever its length; and the notice of the section
// Events, at the end of the details that case 30 opens, scrolled as little as it needs.
export const SHOTS_KEPT_IN_VIEW: Readonly<Record<string, { readonly selector: string; readonly start: boolean }>> = {
  "clusters-restricted": { selector: '[data-testid="capi-notice-list-restricted"]', start: false },
  "overview-inventory-refused": { selector: PROVIDERS_HEADING, start: true },
  "overview-definitions-refused": { selector: PROVIDERS_HEADING, start: true },
  "overview-providers-refused": { selector: PROVIDERS_HEADING, start: true },
  "events-refused": { selector: EVENTS_NOTICE, start: false },
  "events-not-followed": { selector: EVENTS_NOTICE, start: false },
};

// What the overview reads of the Clusters (SPEC-0006, P3): the kinds of the page of the Clusters, the infrastructure
// cluster and the KamajiControlPlane of the fixtures. It never reads the two kinds of the section Add-ons (SPEC-0014, P3).
export const OVERVIEW_KINDS: readonly Kind[] = [...PAGE_KINDS, INFRASTRUCTURE, KAMAJI_CONTROL_PLANE];

// What the page of the Clusters reads, that of SPEC-0004 with the ClusterResourceSets and their bindings of the section
// Add-ons of its details (SPEC-0014, P3), the last that it reads, so that they are the first that it does not follow
// past the budget of its watches; and the definitions of the control planes and of the infrastructure cluster by their
// names. Its cases leave out the refusals of these alone, so that a read of another kind or of a definition of the tree
// of a Cluster, which that page never makes, is never a refusal that one of them leaves out.
export const CLUSTERS_PAGE_KINDS: readonly Kind[] = [
  ...OVERVIEW_KINDS,
  ...TREE_KINDS.filter((kind) => ["clusterresourcesets", "clusterresourcesetbindings"].includes(kind.plural)),
];
export const CLUSTERS_PAGE_DEFINITIONS: readonly string[] = [
  CONTROL_PLANE_DEFINITION,
  KAMAJI_CONTROL_PLANE_DEFINITION,
  INFRASTRUCTURE_DEFINITION,
];

// What the page of the Machines reads (SPEC-0008, "What the view reads", P8): the Machines, the Clusters, the owners of a
// Machine, the control planes that the Clusters of the fixtures name, KubeadmControlPlanes and KamajiControlPlanes, at
// the versions of their contracts, the MachineHealthChecks, the MachineDrainRules (SPEC-0013, P13), and the DevMachines
// that the Machines of the fixtures name; and, by their names, the definitions of those control planes and of the
// DevMachines. Never the ClusterClasses, nor the KubeadmConfigs or their definition: the page and the details of a
// Machine open a KubeadmConfig at its node in the tree of its Cluster with no read of it (decided by the maintainer on
// 2026-12-08), so the identity needs no grant on them for this page. Its cases leave out the refusals of these alone,
// as those of the page of the Clusters do.
export const MACHINES_PAGE_KINDS: readonly Kind[] = [
  ...PAGE_KINDS.filter((kind) => kind.plural !== "clusterclasses"),
  MACHINE_DRAIN_RULES,
  KAMAJI_CONTROL_PLANE,
  INFRASTRUCTURE_MACHINE,
];
export const MACHINES_PAGE_DEFINITIONS: readonly string[] = [
  CONTROL_PLANE_DEFINITION,
  KAMAJI_CONTROL_PLANE_DEFINITION,
  MACHINE_DEFINITION,
];

// What the page of the MachinePools reads (SPEC-0010, "The reads"): the MachinePools, their Clusters, their Machines, the
// MachineHealthChecks, and the DevMachinePools that the pools of the fixtures name; and, by its name, the definition of
// the DevMachinePools. Never the KubeadmConfigs or their definition: the page opens one at its node in the tree, with no
// read of it (P11). Its cases leave out the refusals of these alone, as those of the page of the Machines do.
export const MACHINE_POOLS_PAGE_KINDS: readonly Kind[] = [
  ...PAGE_KINDS.filter((kind) => ["clusters", "machines", "machinepools", "machinehealthchecks"].includes(kind.plural)),
  INFRASTRUCTURE_POOL,
];
export const MACHINE_POOLS_PAGE_DEFINITIONS: readonly string[] = [MACHINE_POOL_DEFINITION];

// What the page of the ClusterClasses reads (SPEC-0012, "The reads", P13): the ClusterClasses, the Clusters that use them
// and the templates of the development provider that the classes of the fixtures name. Never the two templates of the
// kubeadm providers, nor a definition by its name: the versions of the references tell the page which API of the host
// lists each kind. Its cases leave out the refusals of these alone, as those of the page of the Machines do.
export const CLUSTER_CLASSES_PAGE_KINDS: readonly Kind[] = [
  ...PAGE_KINDS.filter((kind) => ["clusters", "clusterclasses"].includes(kind.plural)),
  ...PROVIDER_KINDS.filter((kind) => kind.plural === "devmachinetemplates"),
  ...CLASS_TEMPLATE_KINDS,
];

// What the page of the ClusterResourceSets reads (SPEC-0014, "What the views read"): the ClusterResourceSets, their
// bindings and the Clusters. Never a Secret or a ConfigMap that a set names, nor a definition by its name. Its cases leave
// out the refusals of these alone, as those of the page of the Machines do.
export const CLUSTER_RESOURCE_SETS_PAGE_KINDS: readonly Kind[] = [
  ...TREE_KINDS.filter((kind) => ["clusterresourcesets", "clusterresourcesetbindings"].includes(kind.plural)),
  ...PAGE_KINDS.filter((kind) => kind.plural === "clusters"),
];

// What the pages of the health checks and of the drain rules read (SPEC-0013, P13): the rows of each, the Clusters and the
// Machines. Never a Node, a Pod, a remediation template or a request made from one, nor a definition by its name. Their
// cases leave out the refusals of these alone, as those of the page of the Machines do.
export const HEALTH_CHECKS_PAGE_KINDS: readonly Kind[] = PAGE_KINDS.filter((kind) =>
  ["clusters", "machines", "machinehealthchecks"].includes(kind.plural),
);
export const DRAIN_RULES_PAGE_KINDS: readonly Kind[] = [
  ...PAGE_KINDS.filter((kind) => ["clusters", "machines"].includes(kind.plural)),
  MACHINE_DRAIN_RULES,
];

// What the page of the IP addresses reads (SPEC-0015, "What the views read"): the IPAddressClaims, the IPAddresses, the
// Clusters, the Machines, one of which names the owner of a claim, and the two kinds of pool that the claims of the
// fixtures name. Never a DevMachine, the owner of a claim, whose definition alone it reads, nor a definition by its name
// while the host lists them. Its cases leave out the refusals of these alone, as those of the page of the Machines do.
export const IP_ADDRESSES_PAGE_KINDS: readonly Kind[] = [
  ...TREE_KINDS.filter((kind) => ["ipaddressclaims", "ipaddresses"].includes(kind.plural)),
  ...PAGE_KINDS.filter((kind) => ["clusters", "machines"].includes(kind.plural)),
  ...POOL_KINDS,
];

// What the page of the runtime extensions reads (SPEC-0015, "What the views read"): the ExtensionConfigs, and the
// ClusterClasses, for "Used by" alone. Never the Secret that the annotation of the CA names, nor the Service of an
// endpoint. Its cases leave out the refusals of these alone.
export const RUNTIME_EXTENSIONS_PAGE_KINDS: readonly Kind[] = [
  EXTENSION_CONFIGS,
  ...PAGE_KINDS.filter((kind) => kind.plural === "clusterclasses"),
];

// What the pages of the MachineDeployments and of the MachineSets read (SPEC-0009, "What the view reads"), the same
// kinds for both: the two kinds, their Clusters, their Machines, the MachineHealthChecks, and the DevMachineTemplates
// that the templates of the fixtures name; and, by its name, the definition of the DevMachineTemplates. Never the
// KubeadmConfigTemplates or their definition: each page opens one at its node in the tree, with no read of it (P12).
// Their cases leave out the refusals of these alone, as those of the page of the Machines do.
export const MACHINE_DEPLOYMENTS_PAGE_KINDS: readonly Kind[] = [
  ...PAGE_KINDS.filter((kind) =>
    ["clusters", "machines", "machinesets", "machinedeployments", "machinehealthchecks"].includes(kind.plural),
  ),
  ...PROVIDER_KINDS.filter((kind) => kind.plural === "devmachinetemplates"),
];
export const MACHINE_DEPLOYMENTS_PAGE_DEFINITIONS: readonly string[] = [MACHINE_TEMPLATE_DEFINITION];

// What the page of the control planes reads (SPEC-0011, "The reads"): the Clusters, which name the control planes of the
// other providers, the KubeadmControlPlanes, the KamajiControlPlanes that the Clusters of the fixtures name, the
// Machines, the MachineHealthChecks, and the DevMachineTemplates that those control planes name; and, by their names, the
// definitions of the KamajiControlPlanes and of the DevMachineTemplates, never that of the KubeadmControlPlanes, whose
// version the extension knows. Never a KubeadmControlPlaneTemplate, which its details get by its name alone, nor a
// TenantControlPlane, which no view of this session reads, since it installs no Kamaji extension (SPEC-0028, "Tests").
// Its cases leave out the refusals of these alone, as those of the page of the Machines do.
export const CONTROL_PLANES_PAGE_KINDS: readonly Kind[] = [
  ...PAGE_KINDS.filter((kind) =>
    ["clusters", "kubeadmcontrolplanes", "machines", "machinehealthchecks"].includes(kind.plural),
  ),
  ...PROVIDER_KINDS.filter((kind) => kind.plural === "devmachinetemplates"),
  KAMAJI_CONTROL_PLANE,
];
export const CONTROL_PLANES_PAGE_DEFINITIONS: readonly string[] = [
  KAMAJI_CONTROL_PLANE_DEFINITION,
  MACHINE_TEMPLATE_DEFINITION,
];

// What the page of the providers reads beside the read of the providers (SPEC-0016, P13): the Clusters and the Machines,
// for the Clusters that a provider serves. Its cases leave out the refusals of these alone, as those of the page of the
// Machines do; those of the read of the providers are left out for the whole session.
export const PROVIDERS_PAGE_KINDS: readonly Kind[] = PAGE_KINDS.filter((kind) =>
  ["clusters", "machines"].includes(kind.plural),
);

// The path of the list of the definitions, which the host makes as the frame of a cluster starts.
export const DEFINITIONS_PATH = "/apis/apiextensions.k8s.io/v1/customresourcedefinitions";

// `default`, which the page reads first, and the namespaces of the fixtures of every state.
export const NAMESPACES: readonly string[] = ["default", ...statesOf(["all"]).map((state) => state.namespace)];

// A kind that an access refuses in a namespace.
export interface Refusal {
  readonly plural: string;
  readonly namespace: string;
}

// What the read of the providers may read (SPEC-0006, P3): its kinds over the whole cluster, but those that `but` names
// by their plurals, as the `Provider` of `clusterctl` that case 10 refuses, or in some namespaces; by default nothing,
// but the Deployments of `default`, which the start page of the host reads.
export type ProvidersGrant =
  | { readonly scope: "cluster"; readonly but?: readonly string[] }
  | { readonly scope: "namespaces"; readonly namespaces: readonly string[] };

// What an identity may read, beside the start page of the host, which every access grants, and the namespaces, which every
// access grants but one that sets `namespaces` false, the access of case 14 (SPEC-0006, "With a restricted identity").
export type Access = (
  | {
      readonly scope: "namespaces";
      readonly refused: readonly Refusal[];
      // The kinds that the identity may get and list in a namespace and not watch there (SPEC-0017, P6, P12, Not
      // followed); none by default.
      readonly unwatched?: readonly Refusal[];
      // Listed, or read by these names alone.
      readonly definitions: "list" | readonly string[];
    }
  | { readonly scope: "cluster" }
) & {
  // The grant of the read of the providers; none by default.
  readonly providers?: ProvidersGrant;
  // Whether the identity may list the namespaces; true by default.
  readonly namespaces?: boolean;
  // Whether the identity may read the ExtensionConfigs, which have no namespace (SPEC-0015); false by default, but in an
  // access over the whole cluster, which reads every kind.
  readonly extensionConfigs?: boolean;
  // The namespaces where the identity may read what the start page of the host reads; `default` by default, and the
  // namespace of the context of its kubeconfig too where it may not list the namespaces, since a frame that knows that
  // namespace alone shows the start page there (case 14; H13).
  readonly startPage?: readonly string[];
};

// Whether an access lets the identity list a kind, in a namespace, or over the whole cluster with none. A kind that has no
// namespace is the ExtensionConfig alone, whose answer is the same in every namespace.
export function allows(access: Access, kind: Kind, namespace: string | undefined): boolean {
  if (access.scope === "cluster") return true;
  if (kind.scope === "cluster") return access.extensionConfigs === true;
  if (namespace === undefined || !NAMESPACES.includes(namespace)) return false;
  return !access.refused.some((refusal) => refusal.plural === kind.plural && refusal.namespace === namespace);
}

// Whether an access lets the identity list a kind of the read of the providers, in a namespace, or over the whole
// cluster with none: by its grant, and the Deployments of `default`, which every access lets it read for the start page
// of the host.
export function allowsProviders(access: Access, kind: Kind, namespace: string | undefined): boolean {
  const grant = access.providers;

  if (kind.plural === DEPLOYMENTS.plural && kind.group === DEPLOYMENTS.group && namespace === "default") return true;
  if (grant === undefined) return false;
  if (grant.scope === "cluster") return !(grant.but ?? []).includes(kind.plural);
  return namespace !== undefined && grant.namespaces.includes(namespace);
}

// The namespaces where an access may grant the read of the providers, beside those of the kinds of the views.
function providersNamespaces(access: Access): string[] {
  return access.providers?.scope === "namespaces"
    ? access.providers.namespaces.filter((namespace) => !NAMESPACES.includes(namespace))
    : [];
}

// Whether an access lets the identity list the definitions, with no name, or get the one of a name.
export function allowsDefinitions(access: Access, name?: string): boolean {
  if (access.scope === "cluster" || access.definitions === "list") return true;
  return name !== undefined && access.definitions.includes(name);
}

// The namespace of `healthy`, whose Machines the cases of the page of the Machines read.
const HEALTHY_NAMESPACE = statesOf(["healthy"])[0].namespace;

// The owners of a Machine, its MachineSet or its MachinePool and its control plane, with the MachineDeployments, and
// the MachineHealthChecks: the kinds of the page of the Machines that feed its rows through the model of a Machine
// alone, or the section Place of its details (SPEC-0008, "What the view reads").
export const MACHINE_OWNER_KINDS: readonly string[] = [
  "machinesets",
  "machinedeployments",
  "machinepools",
  "kubeadmcontrolplanes",
  "machinehealthchecks",
];

function refusedInHealthy(plurals: readonly string[]): Refusal[] {
  return plurals.map((plural) => ({ plural, namespace: HEALTHY_NAMESPACE }));
}

// The accesses of the cases of the page of the Machines (SPEC-0008, "Tests", the restricted identity), each refusing
// in the namespace of `healthy` what its case names, with every other kind of the views read in `default` and in the
// namespaces of the fixtures, and the read of the providers granted nowhere, as in every case that grants it nothing:
// case 16, the Machines; case 17, the owners of a Machine and the MachineHealthChecks, then the Clusters too; case 18,
// in the frame that may not list the definitions, the definitions read by their names but that of the DevMachines,
// then every one of them, with the KubeadmConfigs refused in both, which the page never reads; case 19, nothing of the
// views, the read of the providers refused as in every case.
export const MACHINES_ACCESSES: Readonly<
  Record<
    | "machinesRefused"
    | "ownersRefused"
    | "ownersAndClustersRefused"
    | "definitionRefused"
    | "definitionGiven"
    | "providersRefused",
    Access
  >
> = {
  machinesRefused: { scope: "namespaces", refused: refusedInHealthy(["machines"]), definitions: "list" },
  ownersRefused: { scope: "namespaces", refused: refusedInHealthy(MACHINE_OWNER_KINDS), definitions: "list" },
  ownersAndClustersRefused: {
    scope: "namespaces",
    refused: refusedInHealthy([...MACHINE_OWNER_KINDS, "clusters"]),
    definitions: "list",
  },
  definitionRefused: {
    scope: "namespaces",
    refused: refusedInHealthy(["kubeadmconfigs"]),
    definitions: NAMED_DEFINITIONS.filter((name) => name !== MACHINE_DEFINITION),
  },
  definitionGiven: {
    scope: "namespaces",
    refused: refusedInHealthy(["kubeadmconfigs"]),
    definitions: [...NAMED_DEFINITIONS],
  },
  providersRefused: { scope: "namespaces", refused: [], definitions: "list" },
};

// The namespaces of the cases of the page of the MachinePools: that of `machine-pools`, whose provider keeps Machines,
// and that of `machine-pool-without-machines`, whose provider keeps none (SPEC-0010, "Tests", the restricted identity).
export const MACHINE_POOL_NAMESPACES: readonly string[] = statesOf([
  "machine-pools",
  "machine-pool-without-machines",
]).map((state) => state.namespace);

function refusedToPools(plural: string, namespaces: readonly string[]): Refusal[] {
  return namespaces.map((namespace) => ({ plural, namespace }));
}

// The accesses of the cases of the page of the MachinePools, each refusing one thing, as those of the page of the
// Machines: case 20, the MachinePools in the namespace of `machine-pools` alone; case 21, the Machines in both
// namespaces, so that the counters are read in both their words; case 22, the Clusters in that of `machine-pools`; case
// 23, in the frame that may not list the definitions, every definition by its name but that of the DevMachinePools; and
// case 24, nothing of the views, the read of the providers refused as in every case that grants it nothing.
export const MACHINE_POOLS_ACCESSES: Readonly<
  Record<
    "machinePoolsRefused" | "machinesRefused" | "clustersRefused" | "definitionRefused" | "providersRefused",
    Access
  >
> = {
  machinePoolsRefused: {
    scope: "namespaces",
    refused: refusedToPools("machinepools", MACHINE_POOL_NAMESPACES.slice(0, 1)),
    definitions: "list",
  },
  machinesRefused: {
    scope: "namespaces",
    refused: refusedToPools("machines", MACHINE_POOL_NAMESPACES),
    definitions: "list",
  },
  clustersRefused: {
    scope: "namespaces",
    refused: refusedToPools("clusters", MACHINE_POOL_NAMESPACES.slice(0, 1)),
    definitions: "list",
  },
  definitionRefused: {
    scope: "namespaces",
    refused: [],
    definitions: NAMED_DEFINITIONS.filter((name) => name !== MACHINE_POOL_DEFINITION),
  },
  providersRefused: { scope: "namespaces", refused: [], definitions: "list" },
};

// The namespaces of the cases of the page of the ClusterClasses: that of `healthy`, where each case refuses what it names,
// and that of `paused`, whose class stands beside it (SPEC-0012, "Tests", the restricted identity).
export const CLUSTER_CLASS_NAMESPACES: readonly string[] = statesOf(["healthy", "paused"]).map(
  (state) => state.namespace,
);

// The accesses of the cases of the page of the ClusterClasses, each refusing one thing in the namespace of `healthy`:
// case 25, the ClusterClasses; case 26, the Clusters; case 27, the DevClusterTemplates; case 28, in the frame that may
// not list the definitions, nothing of what the page reads, or, for its planted run, the DevClusterTemplates; and case
// 29, nothing of the views, the read of the providers refused as in every case that grants it nothing.
export const CLUSTER_CLASSES_ACCESSES: Readonly<
  Record<
    | "classesRefused"
    | "clustersRefused"
    | "templatesRefused"
    | "templatesGiven"
    | "templatesNotGiven"
    | "providersRefused",
    Access
  >
> = {
  classesRefused: { scope: "namespaces", refused: refusedInHealthy(["clusterclasses"]), definitions: "list" },
  clustersRefused: { scope: "namespaces", refused: refusedInHealthy(["clusters"]), definitions: "list" },
  templatesRefused: {
    scope: "namespaces",
    refused: refusedInHealthy([CLUSTER_TEMPLATE.plural]),
    definitions: "list",
  },
  templatesGiven: { scope: "namespaces", refused: [], definitions: [...NAMED_DEFINITIONS] },
  templatesNotGiven: {
    scope: "namespaces",
    refused: refusedInHealthy([CLUSTER_TEMPLATE.plural]),
    definitions: [...NAMED_DEFINITIONS],
  },
  providersRefused: { scope: "namespaces", refused: [], definitions: "list" },
};

// The accesses of the case of the events (SPEC-0017, "In Freelens", 4), in the namespace of `healthy`: `list` and `watch`
// refused, then `list` alone given, with every other kind of the views read there.
export const EVENTS_ACCESSES: Readonly<Record<"refused" | "unwatched", Access>> = {
  refused: { scope: "namespaces", refused: refusedInHealthy([EVENTS.plural]), definitions: "list" },
  unwatched: {
    scope: "namespaces",
    refused: [],
    unwatched: refusedInHealthy([EVENTS.plural]),
    definitions: "list",
  },
};

// The namespaces of the cases of the page of the ClusterResourceSets: that of `healthy`, where each case refuses what it
// names, and that of `paused`, which hold one ClusterResourceSet each, applied to its Cluster (SPEC-0014, "In Freelens",
// case 3).
export const CLUSTER_RESOURCE_SET_NAMESPACES: readonly string[] = statesOf(["healthy", "paused"]).map(
  (state) => state.namespace,
);

// The accesses of the cases of the page of the ClusterResourceSets: case 31, the bindings refused in the namespace of
// `healthy`; case 32, the Clusters; and case 33, the ClusterResourceSets there, then in both namespaces. Case 48 takes the
// access of case 31 and case 49 that of case 32; case 50, a set outside the filter, takes one with nothing refused.
export const CLUSTER_RESOURCE_SETS_ACCESSES: Readonly<
  Record<"bindingsRefused" | "clustersRefused" | "setsRefused" | "setsRefusedInBoth" | "nothingRefused", Access>
> = {
  bindingsRefused: {
    scope: "namespaces",
    refused: refusedInHealthy(["clusterresourcesetbindings"]),
    definitions: "list",
  },
  clustersRefused: { scope: "namespaces", refused: refusedInHealthy(["clusters"]), definitions: "list" },
  setsRefused: { scope: "namespaces", refused: refusedInHealthy(["clusterresourcesets"]), definitions: "list" },
  setsRefusedInBoth: {
    scope: "namespaces",
    refused: CLUSTER_RESOURCE_SET_NAMESPACES.map((namespace) => ({ plural: "clusterresourcesets", namespace })),
    definitions: "list",
  },
  nothingRefused: { scope: "namespaces", refused: [], definitions: "list" },
};

// The namespaces of the cases of the pages of the health checks and of the drain rules (SPEC-0013, "The states that are not
// the happy one"): that of `healthy`, where cases 51 to 53 refuse what they name, with that of `paused`, whose checks stand
// beside its own; and that of `health-check-states`, where cases 54 and 55 do, with that of `no-status`, since these two
// alone of the fixtures hold drain rules.
export const HEALTH_CHECK_NAMESPACES: readonly string[] = statesOf(["healthy", "paused"]).map(
  (state) => state.namespace,
);
export const DRAIN_RULE_NAMESPACES: readonly string[] = statesOf(["health-check-states", "no-status"]).map(
  (state) => state.namespace,
);

// The accesses of those cases: case 51, the MachineHealthChecks; case 52, the Machines; case 53, the Clusters; case 54,
// the MachineDrainRules; and case 55, the Machines, then the Clusters.
const refusedToRules = (plural: string): Access => ({
  scope: "namespaces",
  refused: [{ plural, namespace: DRAIN_RULE_NAMESPACES[0] }],
  definitions: "list",
});
export const HEALTH_CHECKS_ACCESSES: Readonly<
  Record<
    | "checksRefused"
    | "machinesRefused"
    | "clustersRefused"
    | "rulesRefused"
    | "machinesOfRulesRefused"
    | "clustersOfRulesRefused",
    Access
  >
> = {
  checksRefused: { scope: "namespaces", refused: refusedInHealthy(["machinehealthchecks"]), definitions: "list" },
  machinesRefused: { scope: "namespaces", refused: refusedInHealthy(["machines"]), definitions: "list" },
  clustersRefused: { scope: "namespaces", refused: refusedInHealthy(["clusters"]), definitions: "list" },
  rulesRefused: refusedToRules(MACHINE_DRAIN_RULES.plural),
  machinesOfRulesRefused: refusedToRules("machines"),
  clustersOfRulesRefused: refusedToRules("clusters"),
};

// The namespaces of the cases of the pages of the MachineDeployments and of the MachineSets: that of `healthy`, where
// each case refuses what it names, and that of `paused`, whose objects stand beside them (SPEC-0009, "Tests", the
// restricted identity).
export const MACHINE_DEPLOYMENT_NAMESPACES: readonly string[] = statesOf(["healthy", "paused"]).map(
  (state) => state.namespace,
);

// The accesses of the cases of the pages of the MachineDeployments and of the MachineSets: case 34, the
// MachineDeployments refused in the namespace of `healthy`; case 35, the MachineSets and the Machines there; case 36,
// the Clusters there; case 37, in the frame that may not list the definitions, every definition by its name but that of
// the DevMachineTemplates; and case 38, every kind of the views over the whole cluster, with no watch of every resource
// of the core group and with the read of the providers refused, as in every case that grants it nothing.
export const MACHINE_DEPLOYMENTS_ACCESSES: Readonly<
  Record<
    | "deploymentsRefused"
    | "setsAndMachinesRefused"
    | "clustersRefused"
    | "definitionRefused"
    | "providersRefusedOverTheCluster",
    Access
  >
> = {
  deploymentsRefused: {
    scope: "namespaces",
    refused: refusedInHealthy(["machinedeployments"]),
    definitions: "list",
  },
  setsAndMachinesRefused: {
    scope: "namespaces",
    refused: refusedInHealthy(["machinesets", "machines"]),
    definitions: "list",
  },
  clustersRefused: { scope: "namespaces", refused: refusedInHealthy(["clusters"]), definitions: "list" },
  definitionRefused: {
    scope: "namespaces",
    refused: [],
    definitions: NAMED_DEFINITIONS.filter((name) => name !== MACHINE_TEMPLATE_DEFINITION),
  },
  providersRefusedOverTheCluster: { scope: "cluster" },
};

// The namespaces of the cases of the page of the control planes: that of `healthy`, where each case refuses what it names,
// and that of `paused`, whose KubeadmControlPlane stands beside it (SPEC-0011, "Tests", the restricted identity).
export const CONTROL_PLANE_NAMESPACES: readonly string[] = statesOf(["healthy", "paused"]).map(
  (state) => state.namespace,
);

// The accesses of the cases of the page of the control planes, each refusing one thing in the namespace of `healthy`:
// case 39, the Clusters; case 40, the KubeadmControlPlanes; case 41, the Machines; case 42, the template that the
// control plane there was made from; and case 43, in a frame that may not list the definitions, the definition of the
// KamajiControlPlanes, then given.
export const CONTROL_PLANES_ACCESSES: Readonly<
  Record<
    | "clustersRefused"
    | "controlPlanesRefused"
    | "machinesRefused"
    | "templateRefused"
    | "definitionRefused"
    | "definitionGiven",
    Access
  >
> = {
  clustersRefused: { scope: "namespaces", refused: refusedInHealthy(["clusters"]), definitions: "list" },
  controlPlanesRefused: {
    scope: "namespaces",
    refused: refusedInHealthy(["kubeadmcontrolplanes"]),
    definitions: "list",
  },
  machinesRefused: { scope: "namespaces", refused: refusedInHealthy(["machines"]), definitions: "list" },
  templateRefused: {
    scope: "namespaces",
    refused: refusedInHealthy([CONTROL_PLANE_TEMPLATE.plural]),
    definitions: "list",
  },
  definitionRefused: {
    scope: "namespaces",
    refused: [],
    definitions: NAMED_DEFINITIONS.filter((name) => name !== KAMAJI_CONTROL_PLANE_DEFINITION),
  },
  definitionGiven: { scope: "namespaces", refused: [], definitions: [...NAMED_DEFINITIONS] },
};

// The namespaces of the cases of the pages of the IP addresses and of the runtime extensions: that of `ip-addresses`, the
// claims of which name the pools, the Machine and the addresses, and which holds the class whose upgrade plan names an
// extension, and that of `no-status`, whose one claim stands beside them (SPEC-0015, "Tests", the restricted identity).
export const IP_ADDRESS_NAMESPACES: readonly string[] = statesOf(["ip-addresses", "no-status"]).map(
  (state) => state.namespace,
);

function refusedToAddresses(kinds: readonly string[], namespaces: readonly string[]): Refusal[] {
  return namespaces.flatMap((namespace) => kinds.map((plural) => ({ plural, namespace })));
}

// The accesses of the cases of the page of the IP addresses, in the namespace of `ip-addresses`: case 58, the
// IPAddressClaims there, then in both namespaces; case 59, the IPAddresses; and case 60, the two kinds of pool and the
// Machines.
export const IP_ADDRESSES_ACCESSES: Readonly<
  Record<"claimsRefused" | "claimsRefusedInBoth" | "addressesRefused" | "poolsAndMachinesRefused", Access>
> = {
  claimsRefused: {
    scope: "namespaces",
    refused: refusedToAddresses(["ipaddressclaims"], IP_ADDRESS_NAMESPACES.slice(0, 1)),
    definitions: "list",
  },
  claimsRefusedInBoth: {
    scope: "namespaces",
    refused: refusedToAddresses(["ipaddressclaims"], IP_ADDRESS_NAMESPACES),
    definitions: "list",
  },
  addressesRefused: {
    scope: "namespaces",
    refused: refusedToAddresses(["ipaddresses"], IP_ADDRESS_NAMESPACES.slice(0, 1)),
    definitions: "list",
  },
  poolsAndMachinesRefused: {
    scope: "namespaces",
    refused: refusedToAddresses(
      [...POOL_KINDS.map((kind) => kind.plural), "machines"],
      IP_ADDRESS_NAMESPACES.slice(0, 1),
    ),
    definitions: "list",
  },
};

// The accesses of the cases of the page of the runtime extensions: case 61, the ExtensionConfigs, as every access of some
// namespaces that does not grant them; and case 62, those granted, and the ClusterClasses refused in the namespace of
// `no-status`, which the frame of case 61 never reads, so that case 62 needs no load of its own.
export const RUNTIME_EXTENSIONS_ACCESSES: Readonly<Record<"extensionConfigsRefused" | "classesRefused", Access>> = {
  extensionConfigsRefused: { scope: "namespaces", refused: [], definitions: "list" },
  classesRefused: {
    scope: "namespaces",
    refused: refusedToAddresses(["clusterclasses"], IP_ADDRESS_NAMESPACES.slice(1)),
    definitions: "list",
    extensionConfigs: true,
  },
};

// An access of a case of the page of the Machines, of that of the MachinePools, of that of the ClusterClasses, of that
// of the ClusterResourceSets, of that of the control planes, of those of the MachineDeployments and of the MachineSets,
// of those of the health checks and of the drain rules, of that of the IP addresses or of the events with nothing that
// the case counts on refused: no kind, the definitions listed when it lists them and every one that a view reads by its
// name otherwise, so that a frame that may not list them stays so, and the read of the providers granted in the
// namespaces that the case reads, that of `healthy` unless they are given. With TEST_PLANT_MACHINES_GRANTED each case
// of the first page takes it in the place of its own, with TEST_PLANT_MACHINE_POOLS_GRANTED each case of the second,
// with TEST_PLANT_CLUSTER_CLASSES_GRANTED each case of the third that refuses something, with
// TEST_PLANT_CLUSTER_RESOURCE_SETS_GRANTED each case of the fourth, with TEST_PLANT_CONTROL_PLANES_GRANTED each case of
// the fifth, with TEST_PLANT_MACHINE_DEPLOYMENTS_GRANTED each case of the sixth and of the seventh, with
// TEST_PLANT_HEALTH_CHECKS_GRANTED each case of the eighth and of the ninth, with TEST_PLANT_IP_ADDRESSES_GRANTED each
// case of the tenth, and with TEST_PLANT_EVENTS_GRANTED that of the events, so that its first check of what a refusal
// shows fails with its words: the planted run of the checks of those cases.
export function grantedWhole(access: Access, namespaces: readonly string[] = [HEALTHY_NAMESPACE]): Access {
  return {
    scope: "namespaces",
    refused: [],
    definitions: access.scope === "namespaces" && access.definitions !== "list" ? [...NAMED_DEFINITIONS] : "list",
    providers: { scope: "namespaces", namespaces },
  };
}

// The same for a case of the page of the providers, with the read of the providers over the whole cluster: granted in
// some namespaces alone, it leaves each provider Not known on that page, as the refusal that the case counts on does
// (SPEC-0016, P11). With TEST_PLANT_PROVIDERS_GRANTED each of cases 44 to 46 takes it in the place of its own access.
export function grantedToProviders(access: Access): Access {
  return { ...grantedWhole(access), providers: { scope: "cluster" } };
}

// The same for a case of the page of the runtime extensions, with the ExtensionConfigs. With
// TEST_PLANT_RUNTIME_EXTENSIONS_GRANTED each of cases 61 and 62 takes it in the place of its own access.
export function grantedToExtensions(access: Access): Access {
  return { ...grantedWhole(access, IP_ADDRESS_NAMESPACES), extensionConfigs: true };
}

type Manifest = Record<string, unknown>;

const LABELS = { [IDENTITY.label]: IDENTITY.labelValue };
const READ_VERBS = ["get", "list", "watch"];
const SUBJECTS = [{ kind: "ServiceAccount", name: IDENTITY.serviceAccount, namespace: IDENTITY.namespace }];
const PREFIX = IDENTITY.serviceAccount;

function metadata(name: string, namespace?: string): Manifest {
  return { name, ...(namespace === undefined ? {} : { namespace }), labels: LABELS };
}

// The rules that grant reading kinds, one for each group, in the order of the kinds: with get, list and watch, or with
// the verbs given.
function readRules(kinds: readonly Kind[], verbs: readonly string[] = READ_VERBS): Manifest[] {
  const groups = new Map<string, string[]>();

  for (const kind of kinds) groups.set(kind.group, [...(groups.get(kind.group) ?? []), kind.plural]);
  return [...groups].map(([group, resources]) => ({ apiGroups: [group], resources, verbs }));
}

function clusterRole(name: string, rules: readonly unknown[]): Manifest {
  return { apiVersion: "rbac.authorization.k8s.io/v1", kind: "ClusterRole", metadata: metadata(name), rules };
}

// A binding to a ClusterRole, in a namespace or over the whole cluster, named as its role: the role that a binding
// names cannot change, so a binding to another role is another binding.
function binding(role: string, namespace?: string): Manifest {
  return {
    apiVersion: "rbac.authorization.k8s.io/v1",
    kind: namespace === undefined ? "ClusterRoleBinding" : "RoleBinding",
    metadata: metadata(role, namespace),
    roleRef: { apiGroup: "rbac.authorization.k8s.io", kind: "ClusterRole", name: role },
    subjects: SUBJECTS,
  };
}

// The namespace of the identity and its ServiceAccount, which the session makes once.
export function identityObjects(): Manifest[] {
  return [
    { apiVersion: "v1", kind: "Namespace", metadata: metadata(IDENTITY.namespace) },
    { apiVersion: "v1", kind: "ServiceAccount", metadata: metadata(IDENTITY.serviceAccount, IDENTITY.namespace) },
  ];
}

// The role that lets the identity read every kind but those refused, and get and list those unwatched with no watch,
// named after both, so that two namespaces share a role only when they are read alike.
function readsRole(refused: readonly string[], unwatched: readonly string[] = []): string {
  return [
    `${PREFIX}-reads`,
    ...(refused.length === 0 ? [] : ["but", ...[...refused].sort()]),
    ...(unwatched.length === 0 ? [] : ["unwatched", ...[...unwatched].sort()]),
  ].join("-");
}

// The plurals of the kinds that an access names in a namespace.
function pluralsIn(refusals: readonly Refusal[], namespace: string): string[] {
  return refusals.filter((refusal) => refusal.namespace === namespace).map((refusal) => refusal.plural);
}

// The objects of RBAC of the grant of the read of the providers (SPEC-0006, P21, "With a restricted identity"): one role
// of the cluster that reads its kinds, bound over the whole cluster or in each namespace of the grant.
function providersObjects(grant: ProvidersGrant | undefined): Manifest[] {
  if (grant === undefined) return [];

  const role = `${PREFIX}-providers`;
  const refused = grant.scope === "cluster" ? (grant.but ?? []) : [];

  return [
    clusterRole(role, readRules(PROVIDERS_READ_KINDS.filter((kind) => !refused.includes(kind.plural)))),
    ...(grant.scope === "cluster" ? [binding(role)] : grant.namespaces.map((namespace) => binding(role, namespace))),
  ];
}

// The objects of RBAC that grant an access, each with the label of the session.
export function accessObjects(access: Access): Manifest[] {
  const common = [
    ...(access.namespaces === false
      ? []
      : [
          clusterRole(`${PREFIX}-namespaces`, [{ apiGroups: [""], resources: ["namespaces"], verbs: READ_VERBS }]),
          binding(`${PREFIX}-namespaces`),
        ]),
    clusterRole(
      `${PREFIX}-start-page`,
      START_PAGE_RULES.map((rule) => ({ ...rule, verbs: READ_VERBS })),
    ),
    ...(access.startPage ?? ["default"]).map((namespace) => binding(`${PREFIX}-start-page`, namespace)),
    ...providersObjects(access.providers),
    // The ExtensionConfigs, by a role of their own over the whole cluster, the one grant of a kind with no namespace.
    ...(allows(access, EXTENSION_CONFIGS, undefined)
      ? [
          clusterRole(`${PREFIX}-extension-configs`, readRules([EXTENSION_CONFIGS])),
          binding(`${PREFIX}-extension-configs`),
        ]
      : []),
  ];

  if (access.scope === "cluster") {
    return [
      ...common,
      clusterRole(`${PREFIX}-definitions`, [
        { apiGroups: ["apiextensions.k8s.io"], resources: ["customresourcedefinitions"], verbs: READ_VERBS },
      ]),
      binding(`${PREFIX}-definitions`),
      clusterRole(readsRole([]), readRules(READ_KINDS)),
      binding(readsRole([])),
    ];
  }

  const definitions =
    access.definitions === "list"
      ? { apiGroups: ["apiextensions.k8s.io"], resources: ["customresourcedefinitions"], verbs: READ_VERBS }
      : {
          apiGroups: ["apiextensions.k8s.io"],
          resources: ["customresourcedefinitions"],
          resourceNames: [...access.definitions],
          verbs: ["get"],
        };
  const roles = new Map<string, { refused: readonly string[]; unwatched: readonly string[] }>();
  const bindings = NAMESPACES.map((namespace) => {
    const refused = pluralsIn(access.refused, namespace);
    const unwatched = pluralsIn(access.unwatched ?? [], namespace);
    const role = readsRole(refused, unwatched);

    roles.set(role, { refused, unwatched });
    return binding(role, namespace);
  });

  return [
    ...common,
    clusterRole(`${PREFIX}-definitions`, [definitions]),
    binding(`${PREFIX}-definitions`),
    ...[...roles].map(([role, { refused, unwatched }]) =>
      clusterRole(role, [
        ...readRules(READ_KINDS.filter((kind) => ![...refused, ...unwatched].includes(kind.plural))),
        ...readRules(
          READ_KINDS.filter((kind) => unwatched.includes(kind.plural)),
          ["get", "list"],
        ),
      ]),
    ),
    ...bindings,
  ];
}

// An object of the session, by its kind, its namespace, empty for one over the whole cluster, and its name, as the
// session lists them and `extraObjects` compares them.
export interface ObjectKey {
  readonly kind: string;
  readonly namespace: string;
  readonly name: string;
}

export function keyOf(object: Manifest): ObjectKey {
  const meta = object.metadata as { name: string; namespace?: string };

  return { kind: String(object.kind), namespace: meta.namespace ?? "", name: meta.name };
}

// The objects of RBAC of the session that the next access does not have: those that the session deletes once it has
// applied the next.
export function extraObjects(existing: readonly ObjectKey[], next: readonly Manifest[]): ObjectKey[] {
  const kept = new Set(next.map(keyOf).map((key) => `${key.kind}/${key.namespace}/${key.name}`));

  return existing.filter((key) => !kept.has(`${key.kind}/${key.namespace}/${key.name}`));
}

// A permission of the identity and the answer that an access gives it: the list of a kind in a namespace, or over the
// whole cluster with none, the watch of a kind that an access leaves unwatched there, the list of the definitions, or
// the get of one of them by its name.
export interface Permission {
  readonly verb: "list" | "get" | "watch";
  readonly group: string;
  readonly resource: string;
  readonly namespace?: string;
  readonly name?: string;
  readonly allowed: boolean;
}

// Every permission that an access decides, with its answer: what the session asks the cluster until it answers the
// same, before the identity reads again.
export function permissionsOf(access: Access): Permission[] {
  return [
    { verb: "list", group: "", resource: "namespaces", allowed: access.namespaces !== false },
    ...PROVIDERS_READ_KINDS.flatMap((kind) =>
      [...NAMESPACES, ...providersNamespaces(access), undefined].map(
        (namespace): Permission => ({
          verb: "list",
          group: kind.group,
          resource: kind.plural,
          ...(namespace === undefined ? {} : { namespace }),
          allowed: allowsProviders(access, kind, namespace),
        }),
      ),
    ),
    ...READ_KINDS.flatMap((kind) =>
      [...NAMESPACES, undefined].map(
        (namespace): Permission => ({
          verb: "list",
          group: kind.group,
          resource: kind.plural,
          ...(namespace === undefined ? {} : { namespace }),
          allowed: allows(access, kind, namespace),
        }),
      ),
    ),
    // One permission of the ExtensionConfigs, which have no namespace.
    {
      verb: "list",
      group: EXTENSION_CONFIGS.group,
      resource: EXTENSION_CONFIGS.plural,
      allowed: allows(access, EXTENSION_CONFIGS, undefined),
    },
    // The watch that an access refuses beside a list that it allows, asked too: the binding of the access before it,
    // which allowed that watch, may still count (SPEC-0017, "In Freelens", 4).
    ...(access.scope === "namespaces" ? (access.unwatched ?? []) : []).flatMap(({ plural, namespace }) =>
      READ_KINDS.filter((kind) => kind.plural === plural).map(
        (kind): Permission => ({ verb: "watch", group: kind.group, resource: plural, namespace, allowed: false }),
      ),
    ),
    ...[undefined, ...NAMED_DEFINITIONS].map(
      (name): Permission => ({
        verb: name === undefined ? "list" : "get",
        group: "apiextensions.k8s.io",
        resource: "customresourcedefinitions",
        ...(name === undefined ? {} : { name }),
        allowed: allowsDefinitions(access, name),
      }),
    ),
  ];
}

// The groups that the cluster gives a token of a ServiceAccount, which a review of its access names with its user.
const IDENTITY_GROUPS = [
  "system:serviceaccounts",
  `system:serviceaccounts:${IDENTITY.namespace}`,
  "system:authenticated",
];

// A SubjectAccessReview of each permission, which asks the cluster what it answers the identity, and stores nothing.
export function accessReviews(permissions: readonly Permission[]): Manifest[] {
  return permissions.map(({ verb, group, resource, namespace, name }) => ({
    apiVersion: "authorization.k8s.io/v1",
    kind: "SubjectAccessReview",
    spec: {
      user: IDENTITY_USER,
      groups: IDENTITY_GROUPS,
      resourceAttributes: {
        verb,
        group,
        resource,
        ...(namespace === undefined ? {} : { namespace }),
        ...(name === undefined ? {} : { name }),
      },
    },
  }));
}

// The permissions that the cluster answered otherwise than the access, from the reviews that it gave back as kubectl
// prints the objects of a list that it creates, one after the other (`printedObjects` of the scripts), in the order of
// the permissions, each said as `verb resource.group in namespace`.
export function wrongAnswers(permissions: readonly Permission[], printed: string): string[] {
  const items = printedObjects(printed);

  if (items.length !== permissions.length) {
    return [`The cluster answered ${items.length} reviews of ${permissions.length}`];
  }
  return permissions
    .filter((permission, index) => (items[index].status?.allowed === true) !== permission.allowed)
    .map(
      ({ verb, group, resource, namespace, name, allowed }) =>
        `${allowed ? "not allowed" : "allowed"}: ${verb} ${resource}.${group}${name === undefined ? "" : `/${name}`} ${namespace === undefined ? "over the whole cluster" : `in ${namespace}`}`,
    );
}

// The path of the list of a kind, in a namespace or over the whole cluster with none: under `/api` for the core group,
// whose name is empty, and under `/apis` for every other.
export function listPath(kind: Kind, namespace?: string): string {
  const version = kind.group === "" ? `/api/${kind.version}` : `/apis/${kind.group}/${kind.version}`;

  return `${version}/${namespace === undefined ? "" : `namespaces/${namespace}/`}${kind.plural}`;
}

// The refusals that a page expects when it reads its kinds, every kind that an access grants or refuses unless they are
// given, in these namespaces, or over the whole cluster with every namespace selected: the list of each kind that the
// access refuses there, that of a kind with no namespace once, whatever the namespaces.
export function refusedLists(
  access: Access,
  namespaces: readonly string[] | "every",
  kinds: readonly Kind[] = READ_KINDS,
): string[] {
  return kinds.flatMap((kind) =>
    namespaces === "every" || kind.scope === "cluster"
      ? allows(access, kind, undefined)
        ? []
        : [listPath(kind)]
      : namespaces
          .filter((namespace) => !allows(access, kind, namespace))
          .map((namespace) => listPath(kind, namespace)),
  );
}

// A refusal of the read of the providers: the path of a list, with the selector of the label of a provider for the
// Deployments, which every list of them carries (SPEC-0006, H15).
export interface ProvidersRefusal {
  readonly path: string;
  readonly labelSelector?: string;
}

function providersRefusal(kind: Kind, namespace?: string): ProvidersRefusal {
  return {
    path: listPath(kind, namespace),
    ...(kind === DEPLOYMENTS ? { labelSelector: PROVIDER_LABEL_SELECTOR } : {}),
  };
}

// The refusals that the read of the providers gives an access (SPEC-0006, P3, "With a restricted identity"): the list of
// each of its kinds over the whole cluster that the access refuses there, and, since a load of the namespaces of the
// filter follows such a refusal, the list of that kind in each of these namespaces that the access refuses: those that
// the filter of a case may select, `default` and the namespaces of the fixtures by default.
export function refusedProviderReads(access: Access, namespaces: readonly string[] = NAMESPACES): ProvidersRefusal[] {
  return PROVIDERS_READ_KINDS.flatMap((kind) =>
    allowsProviders(access, kind, undefined)
      ? []
      : [
          providersRefusal(kind),
          ...namespaces
            .filter((namespace) => !allowsProviders(access, kind, namespace))
            .map((namespace) => providersRefusal(kind, namespace)),
        ],
  );
}

// The refusals of the definitions that an access expects: the list that the host makes as the frame of a cluster
// starts, and the get of each definition that a view reads by its name, those of every view unless they are given,
// and that the access does not name.
export function refusedDefinitions(access: Access, names: readonly string[] = NAMED_DEFINITIONS): string[] {
  return [
    ...(allowsDefinitions(access) ? [] : [DEFINITIONS_PATH]),
    ...names.filter((name) => !allowsDefinitions(access, name)).map((name) => `${DEFINITIONS_PATH}/${name}`),
  ];
}

// The kubeconfig of the identity, as JSON, which a kubeconfig file may hold: one cluster, the API server of the
// kubeconfig of the scripts verified with the authority that kind generated, one user with the token of the
// identity, and one context of the name of the identity, or of the name given, which is current, and names a namespace
// when one is given, as the second kubeconfig of case 14 has it (SPEC-0006, "With a restricted identity"; H13).
export function kubeconfigOf(
  server: string,
  certificateAuthorityData: string,
  token: string,
  namespace?: string,
  name: string = IDENTITY.context,
): string {
  return `${JSON.stringify(
    {
      apiVersion: "v1",
      kind: "Config",
      clusters: [{ name, cluster: { server, "certificate-authority-data": certificateAuthorityData } }],
      users: [{ name, user: { token } }],
      contexts: [{ name, context: { cluster: name, user: name, ...(namespace === undefined ? {} : { namespace }) } }],
      "current-context": name,
      preferences: {},
    },
    null,
    2,
  )}\n`;
}

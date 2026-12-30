/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The references that a Cluster makes (SPEC-0004, P3, P18): a reference of the contract names a group, a kind and a
// name, and the version at which the object is read is the one that the contract label of the definition of its kind
// gives, with the parser of SPEC-0003, never guessed; its plural is that of the definition. A reference that cannot
// be resolved says why: its definition cannot be read, it names no version that the parser knows, or the cluster
// serves no such kind. The reference to a ClusterClass names its namespace, or none for that of the Cluster. The
// target of a reference is shown as a link only when the view read it, and otherwise says why it is not (P18): one of
// those reasons, its kind could not be read in the namespace of the Cluster, or the object does not exist there.
//
// The tree of a Cluster follows more references (SPEC-0005, P6, P7): those of its Machines, the templates of its
// MachineDeployments, MachineSets and MachinePools, the bootstrap config and the infrastructure machine pool of a
// MachinePool, and the template of the Machines of each of its control planes, at `v1beta1` an object reference from
// whose `apiVersion` the tree takes the group alone. It follows no other reference (P8): not the remediation template
// of a MachineHealthCheck, the pool of an IPAddressClaim, the Node of a Machine, or the templates of a ClusterClass.
// One function, `followedReferencesOf`, says what an object names, for the reads of the tree and for the tree, and
// `followedObjectsOf` gives the reads the objects of a Cluster by which the tree places what they name.

import { CONTRACT_LABELS, compareApiVersions, parseContractLabel } from "../parsers/contract-label";
import { CLUSTER_NAME_LABEL } from "../status/index";
import { fieldsOf, groupOf, listOf, namespaceOf, textOf } from "./objects";
import { valueAt } from "./write-requests";

import type { ContractVersion } from "../parsers/contract-label";
import type { KubeObjectData, ProviderRole } from "../status/index";
import type { NamespaceRead, ReadFailure } from "./read-state";

// The label of the definition of a kind of a provider that names the provider, by its manifest label
// (SPEC-0003, P24).
export const PROVIDER_LABEL = "cluster.x-k8s.io/provider";

export interface ContractReference {
  readonly apiGroup: string;
  readonly kind: string;
  readonly name: string;
}

// A definition of a kind, as the views read it, from the store of definitions of the host or from a GET of it by
// its name.
export interface DefinitionData {
  readonly name: string;
  readonly group: string;
  readonly kind: string;
  readonly plural: string;
  readonly labels: Readonly<Record<string, unknown>> | undefined;
  // The versions of the kind, in the order of the definition, for the version of a pool alone (SPEC-0015, P4).
  readonly versions: readonly DefinitionVersion[];
  // Whether the objects of the kind have a namespace (SPEC-0015, P4, "Notes and deviations").
  readonly namespaced: boolean;
}

export interface DefinitionVersion {
  readonly name: string;
  readonly served: boolean;
  readonly storage: boolean;
  // Its scale writes `.spec.replicas` (SPEC-0018, F16); absent for a version with no scale, or with another path.
  readonly scalesReplicas?: true;
}

// The read of the definition of the kind that a reference names.
export type DefinitionRead =
  // Not read yet: the store of definitions of the host has not loaded, or the GET of it runs.
  | { readonly state: "pending" }
  | { readonly state: "read"; readonly definition: DefinitionData }
  // The cluster serves no such kind: its definitions, or its discovery, have none.
  | { readonly state: "not-served" }
  // The read was refused or failed.
  | { readonly state: "refused" | "failed"; readonly failure: ReadFailure };

export type ResolvedReference =
  | { readonly state: "pending"; readonly reference: ContractReference }
  | {
      readonly state: "resolved";
      readonly reference: ContractReference;
      // The version of the group to read the object at, as `group/version`, and the plural of the definition.
      readonly apiVersion: string;
      readonly plural: string;
      readonly contract: ContractVersion;
      // The manifest label of the provider that serves the kind, when its definition names one (SPEC-0003, P24).
      readonly provider: string | undefined;
      // That version has a scale whose number is `spec.replicas` (SPEC-0018, P1); absent for any other.
      readonly scalesReplicas?: true;
    }
  | {
      readonly state: "unresolved";
      readonly reference: ContractReference;
      readonly reason:
        | "definition-refused"
        | "definition-failed"
        | "no-known-version"
        | "not-served"
        | "kubeadm-configuration";
      readonly failure: ReadFailure | undefined;
    };

// The resolution of the reference to a pool (SPEC-0015, P4): that of any other reference, but that its definition may
// carry no contract label, and then gives no contract, or no version at all when the cluster serves none of its versions,
// and that its kind may have no namespace.
export type ResolvedPool =
  | Exclude<ResolvedReference, { readonly state: "resolved" }>
  | {
      readonly state: "unresolved";
      readonly reference: ContractReference;
      readonly reason: "version-not-served";
      readonly failure: undefined;
    }
  | (Omit<Extract<ResolvedReference, { readonly state: "resolved" }>, "contract"> & {
      readonly contract: ContractVersion | undefined;
      readonly namespaced: boolean;
    });

// A definition, from the object that the host or a GET hands the view; undefined for one that it cannot read.
export function definitionOf(object: KubeObjectData): DefinitionData | undefined {
  const spec = fieldsOf(object.spec);
  const names = fieldsOf(spec?.names);
  const name = textOf(fieldsOf(object.metadata)?.name);
  const group = textOf(spec?.group);
  const kind = textOf(names?.kind);
  const plural = textOf(names?.plural);

  if (name === undefined || group === undefined || kind === undefined || plural === undefined) return undefined;
  return {
    name,
    group,
    kind,
    plural,
    labels: fieldsOf(fieldsOf(object.metadata)?.labels),
    versions: listOf(spec?.versions).flatMap((entry) => {
      const version = fieldsOf(entry);
      const name = textOf(version?.name);

      if (name === undefined) return [];
      return [
        {
          name,
          served: version?.served === true,
          storage: version?.storage === true,
          ...(valueAt(version, "/subresources/scale/specReplicasPath") === ".spec.replicas"
            ? { scalesReplicas: true as const }
            : {}),
        },
      ];
    }),
    namespaced: spec?.scope !== "Cluster",
  };
}

// The definition of a group and a kind among those of the store of definitions.
export function findDefinition(
  definitions: readonly DefinitionData[],
  group: string,
  kind: string,
): DefinitionData | undefined {
  return definitions.find((definition) => definition.group === group && definition.kind === kind);
}

// A reference of the contract, from the field of a spec that holds it; undefined when it is not set.
export function contractReferenceOf(value: unknown): ContractReference | undefined {
  const fields = fieldsOf(value);
  const apiGroup = textOf(fields?.apiGroup);
  const kind = textOf(fields?.kind);
  const name = textOf(fields?.name);

  if (apiGroup === undefined || kind === undefined || name === undefined) return undefined;
  if (apiGroup === "" || kind === "" || name === "") return undefined;
  return { apiGroup, kind, name };
}

// A reference of the `v1beta1` contract of a control plane to the template of its Machines, an object reference with
// `apiVersion`, `kind` and `name` (internal/contract/references.go:52-69): its group is the part of `apiVersion` before
// its `/`, and its version is never taken from it, but from the contract label of the definition of its kind
// (SPEC-0001, A2; SPEC-0005, P6). Undefined when a field is missing or empty, or for the core group.
export function objectReferenceOf(value: unknown): ContractReference | undefined {
  const fields = fieldsOf(value);
  const apiVersion = textOf(fields?.apiVersion);

  return apiVersion === undefined
    ? undefined
    : contractReferenceOf({ apiGroup: groupOf(apiVersion), kind: fields?.kind, name: fields?.name });
}

// The kinds of Cluster API at v1.14.4, as SPEC-0001, R1 lists them, the `Provider` of `clusterctl` and the seven kinds
// of the operator included (SPEC-0001, A12; SPEC-0005, P5): every kind of the group `cluster.x-k8s.io`, and these of the
// other groups. Any other kind is of a provider, one in those groups included, since the kinds of a provider are known
// only at run time (SPEC-0001, R1.15).
const CLUSTER_API_GROUP = "cluster.x-k8s.io";
const KUBEADM_CONTROL_PLANE_GROUP = "controlplane.cluster.x-k8s.io";
const CLUSTER_API_KINDS: ReadonlySet<string> = new Set([
  "addons.cluster.x-k8s.io/ClusterResourceSet",
  "addons.cluster.x-k8s.io/ClusterResourceSetBinding",
  "bootstrap.cluster.x-k8s.io/KubeadmConfig",
  "bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate",
  "controlplane.cluster.x-k8s.io/KubeadmControlPlane",
  "controlplane.cluster.x-k8s.io/KubeadmControlPlaneTemplate",
  "ipam.cluster.x-k8s.io/IPAddress",
  "ipam.cluster.x-k8s.io/IPAddressClaim",
  "runtime.cluster.x-k8s.io/ExtensionConfig",
  "clusterctl.cluster.x-k8s.io/Provider",
  "operator.cluster.x-k8s.io/CoreProvider",
  "operator.cluster.x-k8s.io/BootstrapProvider",
  "operator.cluster.x-k8s.io/ControlPlaneProvider",
  "operator.cluster.x-k8s.io/InfrastructureProvider",
  "operator.cluster.x-k8s.io/AddonProvider",
  "operator.cluster.x-k8s.io/IPAMProvider",
  "operator.cluster.x-k8s.io/RuntimeExtensionProvider",
]);

export function isClusterApiKind(group: string, kind: string): boolean {
  return group === CLUSTER_API_GROUP || CLUSTER_API_KINDS.has(`${group}/${kind}`);
}

// The KubeadmControlPlane, the one control plane that is a kind of Cluster API itself, so that its kind says what it is:
// its template is another kind, and an object of any other kind is a control plane only by the reference of the Cluster
// that names it (SPEC-0001, R1.15; SPEC-0003, P15; SPEC-0011, P1).
export function isKubeadmControlPlane(group: string, kind: string): boolean {
  return group === KUBEADM_CONTROL_PLANE_GROUP && kind === "KubeadmControlPlane";
}

// The template of a KubeadmControlPlane, a kind of Cluster API too, which no page lists and whose details open by its
// address on the page of the control planes (SPEC-0011, P7, P13).
export const CONTROL_PLANE_TEMPLATE = {
  group: KUBEADM_CONTROL_PLANE_GROUP,
  kind: "KubeadmControlPlaneTemplate",
} as const;

export function isKubeadmControlPlaneTemplate(group: string, kind: string): boolean {
  return group === CONTROL_PLANE_TEMPLATE.group && kind === CONTROL_PLANE_TEMPLATE.kind;
}

// The fields by which the tree finds an object through a reference of another (SPEC-0005, P7).
export type ReferenceField =
  | "spec.infrastructureRef"
  | "spec.controlPlaneRef"
  | "spec.bootstrap.configRef"
  | "spec.template.spec.infrastructureRef"
  | "spec.template.spec.bootstrap.configRef"
  | "spec.machineTemplate.spec.infrastructureRef"
  | "spec.machineTemplate.infrastructureRef";

// The role that a reference gives the object that it names (SPEC-0001, R1.15; SPEC-0003, P15): the roles of the
// objects that the tree places through references, a role of `ProviderRole`. An object of Cluster API keeps its kind as
// its role, which the tree tells by `isClusterApiKind`.
export type ReferenceRole = Exclude<ProviderRole, "ipam-pool" | "remediation-request">;

// A reference that the tree follows, from the object that holds it, by the field that holds it, with the role that it
// gives its object (SPEC-0005, P6, P7).
export interface FollowedReference {
  readonly reference: ContractReference;
  readonly from: KubeObjectData;
  readonly field: ReferenceField;
  readonly role: ReferenceRole;
}

// A template is a kind whose name ends in `Template`, as the controllers of the project tell one
// (core/reconcilers/machineset/machineset_controller.go:1860; SPEC-0005, P7).
export function isTemplateKind(kind: string): boolean {
  return kind.endsWith("Template");
}

function followed(
  from: KubeObjectData,
  field: ReferenceField,
  role: ReferenceRole,
  value: unknown,
  read: (value: unknown) => ContractReference | undefined = contractReferenceOf,
): FollowedReference[] {
  const reference = read(value);

  return reference === undefined ? [] : [{ reference, from, field, role }];
}

// The references of a Cluster: its infrastructure cluster and its control plane (SPEC-0004, P3).
export function clusterReferencesOf(cluster: KubeObjectData): FollowedReference[] {
  const spec = fieldsOf(cluster.spec);

  return [
    ...followed(cluster, "spec.infrastructureRef", "infrastructure-cluster", spec?.infrastructureRef),
    ...followed(cluster, "spec.controlPlaneRef", "control-plane", spec?.controlPlaneRef),
  ];
}

// The references of a Machine: its infrastructure machine and its bootstrap config (SPEC-0005, P7).
export function machineReferencesOf(machine: KubeObjectData): FollowedReference[] {
  const spec = fieldsOf(machine.spec);

  return [
    ...followed(machine, "spec.infrastructureRef", "infrastructure-machine", spec?.infrastructureRef),
    ...followed(machine, "spec.bootstrap.configRef", "bootstrap-config", fieldsOf(spec?.bootstrap)?.configRef),
  ];
}

// The KubeadmConfig, the bootstrap object of Cluster API for a Machine or a MachinePool: every view opens it at its node
// in the tree of its Cluster, and never at the details of the host, whose edit, delete and whole content, the join
// tokens among it, the extension does not offer; the tree is the one view that lists the kind, until a spec gives it a
// page of its own (SPEC-0008, "Notes and deviations", decided by the maintainer on 2026-12-08; SPEC-0005, P5, P6).
export function isKubeadmConfig(group: string, kind: string): boolean {
  return group === "bootstrap.cluster.x-k8s.io" && kind === "KubeadmConfig";
}

// The KubeadmConfigTemplate, from which a MachineDeployment and a MachineSet make the KubeadmConfig of each Machine: a
// kind of the same group, whose spec holds the same configuration (SPEC-0001, A3).
export function isKubeadmConfigTemplate(group: string, kind: string): boolean {
  return group === "bootstrap.cluster.x-k8s.io" && kind === "KubeadmConfigTemplate";
}

// The bootstrap objects of Cluster API that only the tree lists, a KubeadmConfig and the KubeadmConfigTemplate of a
// MachineDeployment or of a MachineSet: every view opens them at their node in the tree (SPEC-0009, P11, P12).
export function opensInTree(group: string, kind: string): boolean {
  return isKubeadmConfig(group, kind) || isKubeadmConfigTemplate(group, kind);
}

// The kinds of Cluster API whose spec holds the configuration of kubeadm, the content of files among it (SPEC-0001, A3),
// but the KubeadmControlPlane, the one of them that a reference names rightly: the list of each returns that content in
// clear, so no reference makes a view read one of them. The tree lists the KubeadmConfigs and their templates by the
// models of its own, and the details of a KubeadmControlPlaneTemplate read one by its address (SPEC-0011, P13).
function holdsKubeadmConfiguration(group: string, kind: string): boolean {
  return opensInTree(group, kind) || isKubeadmControlPlaneTemplate(group, kind);
}

// The references of a Machine whose objects a view of Machines reads, the page of the Machines and the read of one
// Machine, for the links of the sections Bootstrap and Infrastructure (SPEC-0008, P7, P8): every one but a
// KubeadmConfig, which those sections open in the tree with no read of it. The tree reads its KubeadmConfigs through
// its model, and finds them by `machineReferencesOf`.
export function machineObjectReferencesOf(machine: KubeObjectData): FollowedReference[] {
  return machineReferencesOf(machine).filter(({ reference }) => !isKubeadmConfig(reference.apiGroup, reference.kind));
}

// The references of a MachinePool whose objects a view of MachinePools reads, the page of the MachinePools and the read
// of one MachinePool (SPEC-0010, P6, P11, P15, "The reads"), by the field that holds each and whatever its kind is
// named: its infrastructure pool, the object of `spec.template.spec.infrastructureRef`, which the controller reads by
// that field and whose `status.infrastructureMachineKind` words the counters of the pool (P6), and its bootstrap
// config, the object of `spec.template.spec.bootstrap.configRef`, for the link, the mark and the issues of the section
// Bootstrap of its details (P11, P15). A KubeadmConfig is not among them, whichever of the two fields names it: no view
// but the tree lists the kind, and the details open it at its node in the tree with no read of it (P11; decided by the
// maintainer on 2026-12-08). A kind whose name ends in `Template` is not left out here: the tree keeps its own rule,
// `templateReferencesOf`.
export function machinePoolObjectReferencesOf(pool: KubeObjectData): FollowedReference[] {
  const spec = fieldsOf(fieldsOf(fieldsOf(pool.spec)?.template)?.spec);

  return [
    ...followed(pool, "spec.template.spec.infrastructureRef", "infrastructure-machine-pool", spec?.infrastructureRef),
    ...followed(
      pool,
      "spec.template.spec.bootstrap.configRef",
      "bootstrap-config",
      fieldsOf(spec?.bootstrap)?.configRef,
    ),
  ].filter(({ reference }) => !isKubeadmConfig(reference.apiGroup, reference.kind));
}

// The template references of a MachineDeployment, a MachineSet or a MachinePool, in the spec of the template of their
// Machines: a reference to a kind whose name ends in `Template` names a template; of a MachinePool, a reference to any
// other kind names its infrastructure machine pool or its bootstrap config (SPEC-0005, P7). A MachineDeployment or a
// MachineSet that names a kind that is no template names nothing that the tree places by that reference.
export function templateReferencesOf(owner: KubeObjectData): FollowedReference[] {
  const spec = fieldsOf(fieldsOf(fieldsOf(owner.spec)?.template)?.spec);
  const pool = textOf(owner.kind) === "MachinePool";
  const all = [
    ...followed(owner, "spec.template.spec.infrastructureRef", "infrastructure-machine-pool", spec?.infrastructureRef),
    ...followed(
      owner,
      "spec.template.spec.bootstrap.configRef",
      "bootstrap-config",
      fieldsOf(spec?.bootstrap)?.configRef,
    ),
  ];

  return all.flatMap((entry) => {
    if (isTemplateKind(entry.reference.kind)) return [{ ...entry, role: "template" as const }];
    return pool ? [entry] : [];
  });
}

// The templates of a provider that a MachineDeployment or a MachineSet names, whose objects its page reads (SPEC-0009,
// "What the view reads", "The reads"): that of the infrastructure machines and that of the bootstrap objects of its
// Machines, each through its definition at the version of its contract. A template of Cluster API, the
// KubeadmConfigTemplate, is never among them: the tree alone lists the kind, whose spec can hold the password of a
// user, and the details open it at its node there (SPEC-0009, P11, P12; SPEC-0001, A3, R3.35).
export function providerTemplateReferencesOf(owner: KubeObjectData): FollowedReference[] {
  return templateReferencesOf(owner).filter(({ reference }) => !isClusterApiKind(reference.apiGroup, reference.kind));
}

// The reference of a control plane to the template of its Machines, by the field that its contract names
// (internal/contract/controlplane.go:466-477; SPEC-0005, P6): at `v1beta2`, `spec.machineTemplate.spec.infrastructureRef`,
// a reference of the contract; at `v1beta1`, `spec.machineTemplate.infrastructureRef`, an object reference. A kind of
// Cluster API, as the KubeadmControlPlane, follows the contract at `v1beta2`. It names a template.
export function controlPlaneTemplateOf(
  controlPlane: KubeObjectData,
  contract: ContractVersion | undefined,
): FollowedReference[] {
  const template = fieldsOf(fieldsOf(controlPlane.spec)?.machineTemplate);
  const entries =
    contract === "v1beta1"
      ? followed(
          controlPlane,
          "spec.machineTemplate.infrastructureRef",
          "template",
          template?.infrastructureRef,
          objectReferenceOf,
        )
      : followed(
          controlPlane,
          "spec.machineTemplate.spec.infrastructureRef",
          "template",
          fieldsOf(template?.spec)?.infrastructureRef,
        );

  return entries.filter((entry) => isTemplateKind(entry.reference.kind));
}

// The template of the infrastructure machines that a KubeadmControlPlane names, whose object its page and the read of its
// details outside the filter read (SPEC-0011, "The reads", P15), through its definition at the version of its contract. A
// kind of Cluster API is never read for it, whatever the reference names (SPEC-0011, P13, "Safety").
export function kubeadmTemplateReferencesOf(controlPlane: KubeObjectData): FollowedReference[] {
  return providerTemplateOfControlPlane(controlPlane, "v1beta2");
}

// The same of a control plane of any provider, by the field of its contract (SPEC-0011, P8, P14, "The reads").
export function providerTemplateOfControlPlane(
  controlPlane: KubeObjectData,
  contract: ContractVersion | undefined,
): FollowedReference[] {
  return controlPlaneTemplateOf(controlPlane, contract).filter(
    ({ reference }) => !isClusterApiKind(reference.apiGroup, reference.kind),
  );
}

// What an object names that the tree of a Cluster follows (SPEC-0005, P6, P7, P8), the one function that says it for
// the reads of the tree and for the tree itself: of a Cluster, its infrastructure cluster and its control plane; of a
// Machine, its infrastructure machine and its bootstrap config; of a MachineDeployment, a MachineSet and a MachinePool,
// the references of the spec of the template of their Machines; of a control plane, the template of its Machines by the
// field of its contract: a KubeadmControlPlane at `v1beta2`, which needs no definition, and a control plane of a
// provider, which the reference of its Cluster tells, at the contract that its definition gives. It follows no other
// (P8): not the remediation template that a MachineHealthCheck names, the pool of an IPAddressClaim or of an
// IPAddress, the Node of a Machine, nor the templates of a ClusterClass, whose class is one node.
export function followedReferencesOf(
  object: KubeObjectData,
  controlPlane?: { readonly contract: ContractVersion },
): FollowedReference[] {
  const group = groupOf(textOf(object.apiVersion) ?? "");
  const kind = textOf(object.kind);

  if (controlPlane !== undefined) return controlPlaneTemplateOf(object, controlPlane.contract);
  if (kind !== undefined && isKubeadmControlPlane(group, kind)) return controlPlaneTemplateOf(object, "v1beta2");
  if (group !== CLUSTER_API_GROUP) return [];
  switch (kind) {
    case "Cluster":
      return clusterReferencesOf(object);
    case "Machine":
      return machineReferencesOf(object);
    case "MachineDeployment":
    case "MachineSet":
    case "MachinePool":
      return templateReferencesOf(object);
    default:
      return [];
  }
}

// The label with the name of the Cluster of an object, as the model has it (SPEC-0001, R3.1; SPEC-0015, P5).
export { CLUSTER_NAME_LABEL };

// The names of the Clusters that an object names, by the label of the name of its Cluster or by `spec.clusterName`,
// which give the objects of a Cluster to its tree (SPEC-0005, P7).
export function clusterNamesOf(object: KubeObjectData): string[] {
  const labels = fieldsOf(fieldsOf(object.metadata)?.labels);
  const label =
    labels !== undefined && Object.hasOwn(labels, CLUSTER_NAME_LABEL) ? textOf(labels[CLUSTER_NAME_LABEL]) : undefined;
  const named = textOf(fieldsOf(object.spec)?.clusterName);

  return [...new Set([label, named].filter((name): name is string => name !== undefined && name !== ""))];
}

// The objects that the reads of the tree of a Cluster read for what they name, by the kind of their store.
export interface TreeSources {
  readonly machines: readonly KubeObjectData[];
  readonly machineDeployments: readonly KubeObjectData[];
  readonly machineSets: readonly KubeObjectData[];
  readonly machinePools: readonly KubeObjectData[];
  readonly kubeadmControlPlanes: readonly KubeObjectData[];
  // The objects of the kind of a provider that the control plane reference of the Cluster names, with the contract of
  // its definition, once that resolves.
  readonly controlPlanes?: { readonly objects: readonly KubeObjectData[]; readonly contract: ContractVersion };
}

// An object whose references the tree follows, and, for a control plane, the contract by whose field it names the
// template of its Machines.
export interface FollowedObject {
  readonly object: KubeObjectData;
  readonly controlPlane: { readonly contract: ContractVersion } | undefined;
}

// The objects of a Cluster whose references the reads of its tree follow, beside the Cluster itself, to learn the
// kinds of the providers that the tree reads (SPEC-0005, P6), the objects by which the tree places what they name
// (P7), so that the reads and the tree follow the same references: the Machines, the MachineDeployments, the
// MachineSets and the MachinePools that their label or their `spec.clusterName` gives the Cluster, in its namespace;
// and its control planes, the one that its reference names and any other that its label gives it, a
// KubeadmControlPlane at `v1beta2` with no definition, and an object of the kind of a provider that the Cluster names
// as its control plane at the contract of its definition, once that resolves.
export function followedObjectsOf(cluster: KubeObjectData, sources: TreeSources): FollowedObject[] {
  const namespace = namespaceOf(cluster);
  const name = textOf(fieldsOf(cluster.metadata)?.name) ?? "";
  const named = contractReferenceOf(fieldsOf(cluster.spec)?.controlPlaneRef);
  const ofCluster = (object: KubeObjectData) =>
    namespaceOf(object) === namespace && clusterNamesOf(object).includes(name);
  const isControlPlane = (object: KubeObjectData) =>
    ofCluster(object) ||
    (named !== undefined &&
      namespaceOf(object) === namespace &&
      groupOf(textOf(object.apiVersion) ?? "") === named.apiGroup &&
      textOf(object.kind) === named.kind &&
      textOf(fieldsOf(object.metadata)?.name) === named.name);
  const { controlPlanes } = sources;
  const ofProvider =
    controlPlanes === undefined
      ? []
      : controlPlanes.objects
          .filter(isControlPlane)
          .map((object) => ({ object, controlPlane: { contract: controlPlanes.contract } }));

  return [
    ...[...sources.machines, ...sources.machineDeployments, ...sources.machineSets, ...sources.machinePools]
      .filter(ofCluster)
      .map((object) => ({ object, controlPlane: undefined })),
    ...sources.kubeadmControlPlanes
      .filter(isControlPlane)
      .map((object) => ({ object, controlPlane: { contract: "v1beta2" as const } })),
    ...ofProvider,
  ];
}

// The version and the plural of the kind that a reference names, from the read of its definition; none for the kinds of
// `holdsKubeadmConfiguration`, whatever their definition says, so that a Cluster that names one as its control plane or
// as its infrastructure cluster, which Cluster API never writes, makes no view list the kind (SPEC-0004, "Safety").
export function resolveReference(reference: ContractReference, read: DefinitionRead): ResolvedReference {
  if (holdsKubeadmConfiguration(reference.apiGroup, reference.kind)) {
    return { state: "unresolved", reference, reason: "kubeadm-configuration", failure: undefined };
  }
  switch (read.state) {
    case "pending":
      return { state: "pending", reference };
    case "not-served":
      return { state: "unresolved", reference, reason: "not-served", failure: undefined };
    case "refused":
      return { state: "unresolved", reference, reason: "definition-refused", failure: read.failure };
    case "failed":
      return { state: "unresolved", reference, reason: "definition-failed", failure: read.failure };
  }

  const { definition } = read;
  const contract = parseContractLabel(definition.labels);

  if (contract.state === "unknown") {
    return { state: "unresolved", reference, reason: "no-known-version", failure: undefined };
  }

  return {
    state: "resolved",
    reference,
    apiVersion: `${definition.group}/${contract.version}`,
    plural: definition.plural,
    contract: contract.contract,
    provider: providerOf(definition),
    ...scaleOf(definition.versions.find(({ name }) => name === contract.version)),
  };
}

// The scale of the version that a reference resolved to, in no member for one that writes no `spec.replicas`.
export function scaleOf(
  version: Pick<DefinitionVersion, "scalesReplicas"> | undefined,
): Pick<DefinitionVersion, "scalesReplicas"> {
  return version?.scalesReplicas === true ? { scalesReplicas: true } : {};
}

function providerOf(definition: DefinitionData): string | undefined {
  const provider = definition.labels === undefined ? undefined : textOf(definition.labels[PROVIDER_LABEL]);

  return provider === "" ? undefined : provider;
}

// The reference of an IPAddressClaim or of an IPAddress to its pool, whose objects the page of the IP addresses reads;
// undefined for one with an empty group, which names no kind (SPEC-0015, P4, fact 6).
export function poolReferenceOf(object: KubeObjectData): ContractReference | undefined {
  return contractReferenceOf(fieldsOf(object.spec)?.poolRef);
}

// The version and the plural of the kind of a pool, from the read of its definition: by its contract label, as every
// other reference, and, for a definition that carries none, its storage version when it is served, else the served
// version of the highest priority (SPEC-0015, P4). The rule reaches no kind but a pool.
export function resolvePool(reference: ContractReference, read: DefinitionRead): ResolvedPool {
  if (read.state !== "read" || hasContractLabel(read.definition)) {
    const resolution = resolveReference(reference, read);

    return resolution.state === "resolved"
      ? { ...resolution, namespaced: read.state !== "read" || read.definition.namespaced }
      : resolution;
  }

  const { definition } = read;
  const served = definition.versions.filter((version) => version.served);
  const [version] = [
    ...served.filter((each) => each.storage),
    ...served.toSorted((one, other) => compareApiVersions(one.name, other.name)),
  ];

  if (version === undefined) {
    return { state: "unresolved", reference, reason: "version-not-served", failure: undefined };
  }
  return {
    state: "resolved",
    reference,
    apiVersion: `${definition.group}/${version.name}`,
    plural: definition.plural,
    contract: undefined,
    provider: providerOf(definition),
    ...scaleOf(version),
    namespaced: definition.namespaced,
  };
}

// Whether a definition carries a contract label that the parser reads: one that is empty is none there, and so is the
// label of any other contract (SPEC-0003, P26).
function hasContractLabel(definition: DefinitionData): boolean {
  return Object.values(CONTRACT_LABELS).some((label) => {
    const value = definition.labels?.[label];

    return value !== undefined && value !== "";
  });
}

// The ClusterClass of a Cluster with a managed topology: its name, and its namespace, that of the Cluster when the
// reference names none (SPEC-0001, R3.12).
export interface ClassReference {
  readonly name: string;
  readonly namespace: string | undefined;
  // Whether the reference names another namespace than that of the Cluster.
  readonly elsewhere: boolean;
}

export function classReferenceOf(cluster: KubeObjectData): ClassReference | undefined {
  const reference = fieldsOf(fieldsOf(fieldsOf(cluster.spec)?.topology)?.classRef);
  const name = textOf(reference?.name);
  const named = textOf(reference?.namespace);
  const own = namespaceOf(cluster);

  if (name === undefined || name === "") return undefined;

  const namespace = named === undefined || named === "" ? own : named;

  return { name, namespace, elsewhere: namespace !== own };
}

// Why the target of a reference is not shown as a link (P18): its definition refused or failed, a definition that names
// no version that the parser knows, a kind that the cluster does not serve, a kind whose definition the cluster has
// and whose version of the contract it does not serve, its kind not read in the namespace of the Cluster, or no such
// object in that namespace, which was read.
export type UnreadReason =
  | Extract<ResolvedReference, { readonly state: "unresolved" }>["reason"]
  | "version-not-served"
  | "kind-not-read"
  | "not-found";

export type TargetRead =
  | { readonly state: "found" }
  // Its definition, or its kind in the namespace of the Cluster, is still being read.
  | { readonly state: "pending" }
  | { readonly state: "unread"; readonly reason: UnreadReason; readonly failures: readonly ReadFailure[] };

// How the target of a reference was read: from the resolution of the reference, the read of its kind in the namespace
// of the Cluster, which is `not-served` for a kind with no store, the failures that hold that kind back there, and
// whether the object is in the store.
export function targetReadOf(
  resolution: ResolvedReference | ResolvedPool | undefined,
  kindRead: NamespaceRead | "not-served",
  held: readonly ReadFailure[],
  found: boolean,
): TargetRead {
  if (found) return { state: "found" };
  if (resolution === undefined || resolution.state === "pending") return { state: "pending" };
  if (resolution.state === "unresolved") {
    return {
      state: "unread",
      reason: resolution.reason,
      failures: resolution.failure === undefined ? [] : [resolution.failure],
    };
  }
  // The definition names a version that the host registered no API for: the cluster has the kind, not at that version.
  if (kindRead === "not-served") return { state: "unread", reason: "version-not-served", failures: [] };
  if (kindRead.state === "held") return { state: "unread", reason: "kind-not-read", failures: held };
  if (kindRead.state !== "read") return { state: "pending" };
  return { state: "unread", reason: "not-found", failures: [] };
}

// How a view shows a template that a class names, by its group and its kind (SPEC-0012, P8): a link to the details of
// the host for a kind of a provider, text for the two kinds of the kubeadm providers, each with words of its own, and
// text for any other kind of Cluster API.
export type ClassTemplateRule = "provider" | "bootstrap-template" | "control-plane-template" | "cluster-api";

export function classTemplateRuleOf(apiVersion: string, kind: string): ClassTemplateRule {
  const group = groupOf(apiVersion);

  if (isKubeadmConfigTemplate(group, kind)) return "bootstrap-template";
  if (isKubeadmControlPlaneTemplate(group, kind)) return "control-plane-template";
  return isClusterApiKind(group, kind) ? "cluster-api" : "provider";
}

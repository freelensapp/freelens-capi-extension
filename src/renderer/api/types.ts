/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The types that the models of the kinds of Cluster API share (AGENTS.md, "Adding an API"), written from the Go types
// of Cluster API v1.14.4, `api/core/v1beta2/`, and from the schemas of its definitions, which settle what each field
// requires. A field is optional where the schema does not require it, and an enumeration of the schema is a union of
// its values.

import type { Renderer } from "@freelensapp/extensions";

// The `crd` of a model that has a page: the fields of the host, and the title of the page (SPEC-0004, P4).
export interface ClusterApiKubeObjectCRD extends Renderer.K8sApi.LensExtensionKubeObjectCRD {
  title: string;
}

// A condition at v1beta2, as every kind of Cluster API writes it (metav1.Condition;
// core/config/crd/bases/cluster.x-k8s.io_clusters.yaml:3501-3561).
export type ConditionStatus = "True" | "False" | "Unknown";

export interface Condition {
  type: string;
  status: ConditionStatus;
  observedGeneration?: number;
  lastTransitionTime: string;
  reason: string;
  message: string;
}

// A condition of v1beta1, which the deprecated part of a status keeps (api/core/v1beta2/condition_types.go:56-98). Its
// severity has no enumeration in the schema.
export interface V1Beta1Condition {
  type: string;
  status: string;
  severity?: string;
  lastTransitionTime: string;
  reason?: string;
  message?: string;
}

// The pool that an IPAddressClaim and an IPAddress name, in their namespace: its name, its kind and its group, with no
// version (api/ipam/v1beta2/ipaddress_types.go:63-88).
export interface IPPoolReference {
  name: string;
  kind: string;
  apiGroup: string;
}

// The polarity of a condition that a gate names (api/core/v1beta2/cluster_types.go:524-536).
export type ConditionPolarity = "Positive" | "Negative";

// A condition that counts in the availability of a Cluster, which the Cluster names or, for a Cluster of a topology
// that names none, its ClusterClass (api/core/v1beta2/cluster_types.go:538-555;
// api/core/v1beta2/clusterclass_types.go:106; SPEC-0012, "The model of a ClusterClass").
export interface ClusterAvailabilityGate {
  conditionType: string;
  polarity?: ConditionPolarity;
}

// A reference to an object of a provider, by its group, kind and name; its version is the one that the contract
// label of the definition of its kind gives (api/core/v1beta2/common_types.go:391-417).
export interface ContractVersionedObjectReference {
  kind: string;
  name: string;
  apiGroup: string;
}

// The version of Kubernetes that a number of Machines runs, and a version of an upgrade plan
// (api/core/v1beta2/common_types.go:271-291).
export interface StatusVersion {
  version: string;
  replicas?: number;
}

export interface StatusUpgradePlanVersion {
  version: string;
}

// The labels and annotations that a topology gives the objects it makes, and those that the template of the Machines
// of a MachineSet, a MachineDeployment and a MachinePool gives its Machines (api/core/v1beta2/common_types.go:361-375).
export interface ObjectMeta {
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
}

// A taint that Cluster API keeps on the Nodes of its Machines (api/core/v1beta2/common_types.go:436-489).
export type TaintEffect = "NoSchedule" | "PreferNoSchedule" | "NoExecute";

export type MachineTaintPropagation = "Always" | "OnInitialization";

export interface MachineTaint {
  key: string;
  value?: string;
  effect: TaintEffect;
  propagation: MachineTaintPropagation;
}

// A condition of a Machine counted in its readiness (api/core/v1beta2/machine_types.go:535-551).
export interface MachineReadinessGate {
  conditionType: string;
  polarity?: ConditionPolarity;
}

// The conditions after which a health check takes a Node or a Machine for unhealthy, and the template of its
// remediation (api/core/v1beta2/machinehealthcheck_types.go:169-262). The status of a condition of a Node has no
// enumeration in the schema; that of a condition of a Machine has.
export interface UnhealthyNodeCondition {
  type: string;
  status: string;
  timeoutSeconds: number;
}

export interface UnhealthyMachineCondition {
  type: string;
  status: ConditionStatus;
  timeoutSeconds: number;
}

// An expression of CEL after which a health check takes a Machine for unhealthy, with the message that says so, from
// v1.15 on (cluster-api-v1.15.1:api/core/v1beta2/machinehealthcheck_types.go:283-319).
export interface UnhealthyExpression {
  expression: string;
  message: string;
}

export interface MachineHealthCheckRemediationTemplateReference {
  kind: string;
  name: string;
  apiVersion: string;
}

// A number or a percentage, as Kubernetes writes an `IntOrString`.
export type IntOrString = number | string;

// The bootstrap of a Machine (api/core/v1beta2/machine_types.go:781-795), of which the tree follows the reference to
// its config (SPEC-0005, P6). `dataSecretName` names the object that holds the bootstrap data: the view reads the name
// alone, never what it names (SPEC-0001, A3).
export interface Bootstrap {
  configRef?: ContractVersionedObjectReference;
  dataSecretName?: string;
}

// The spec of a Machine, whole (SPEC-0008, "The model of a Machine"; SPEC-0001, A4;
// api/core/v1beta2/machine_types.go:416-500), shared with the template of the Machines of a MachineSet, a
// MachineDeployment and a MachinePool, which carries the same struct: the Cluster it belongs to, the references to its
// bootstrap config and to its infrastructure machine, its version, its provider ID, its failure domain, the seconds
// before it counts as available, its readiness gates, the limits of its deletion and its taints. The tree follows its
// references and its version (SPEC-0005, P6).
export interface MachineSpec {
  clusterName: string;
  bootstrap: Bootstrap;
  infrastructureRef: ContractVersionedObjectReference;
  version?: string;
  providerID?: string;
  failureDomain?: string;
  minReadySeconds?: number;
  readinessGates?: MachineReadinessGate[];
  deletion?: MachineDeletionSpec;
  taints?: MachineTaint[];
}

// The limits of the deletion of a Machine, in seconds (api/core/v1beta2/machine_types.go:512-531).
export interface MachineDeletionSpec {
  nodeDrainTimeoutSeconds?: number;
  nodeVolumeDetachTimeoutSeconds?: number;
  nodeDeletionTimeoutSeconds?: number;
}

// An address of a Machine, copied from its infrastructure machine, with its type
// (api/core/v1beta2/common_types.go:308-335).
export type MachineAddressType = "Hostname" | "ExternalIP" | "InternalIP" | "ExternalDNS" | "InternalDNS";

export interface MachineAddress {
  type: MachineAddressType;
  address: string;
}

// The template of the Machines of a MachineDeployment, a MachineSet and a MachinePool
// (api/core/v1beta2/machineset_types.go:259-270), whole: its metadata, the labels and the annotations that its Machines
// take, which the schema does not require, and its spec, the spec of a Machine, of which the tree follows the
// references and the version (SPEC-0010, "The model of a MachinePool"; SPEC-0005, P6).
export interface MachineTemplateSpec {
  metadata?: ObjectMeta;
  spec: MachineSpec;
}

// How a MachineDeployment and a MachineSet name their Machines (api/core/v1beta2/machinedeployment_types.go:386-411,
// 285; api/core/v1beta2/machineset_types.go:105; SPEC-0009, "The models of the two kinds"): the pattern of the name,
// with the variables of the project as written.
export interface MachineNamingSpec {
  template?: string;
}

// A label selector of Kubernetes (metav1.LabelSelector), as a ClusterResourceSet selects its Clusters. The operator of
// a requirement has no enumeration in the schema
// (core/config/crd/bases/addons.cluster.x-k8s.io_clusterresourcesets.yaml, spec.clusterSelector).
export interface LabelSelector {
  matchLabels?: Record<string, string>;
  matchExpressions?: LabelSelectorRequirement[];
}

export interface LabelSelectorRequirement {
  key: string;
  operator: string;
  values?: string[];
}

// The order in which a MachineSet deletes its Machines, and the strategy of the rollout of a MachineDeployment
// (api/core/v1beta2/machineset_types.go:275; api/core/v1beta2/machinedeployment_types.go:36).
export type MachineSetDeletionOrder = "Random" | "Newest" | "Oldest";

export type MachineDeploymentRolloutStrategyType = "RollingUpdate" | "OnDelete";

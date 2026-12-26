/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The model of a ClusterClass of Cluster API at v1beta2 (SPEC-0012, "The model of a ClusterClass"), with its types,
// written from the Go types of Cluster API v1.14.4, `api/core/v1beta2/clusterclass_types.go`, one interface for each
// struct, the fields under their JSON names, optional where the schema of the definition does not require them
// (core/config/crd/bases/cluster.x-k8s.io_clusterclasses.yaml). It replaces the model of the context that SPEC-0004, P1
// gave the status model, and is listed in `customResources`, since the kind has a page (SPEC-0001, A7). What other
// kinds carry too lives in `../types` (AGENTS.md, "Adding an API", step 1).
//
// The variables and the patches of a class are the one exception: the types leave out both lists of its spec and the
// list of its status, and declare no interface for the structs that only they reach, since a schema, a value and a
// patch can carry the fields that SPEC-0001, A3 never shows and whatever a user writes there (SPEC-0012, P1). One
// function of the views reads them, for their names alone, and the check of Safety finds their names in no other
// module of the view, read or declared (SPEC-0005, "Notes and deviations", the names of the variables and of the
// patches).
//
// From v1.15 on a part of a class has a reference to its template or an inline template, never both, so that neither is
// required (cluster-api-v1.15.1:api/core/v1beta2/clusterclass_types.go:156-171, 1554-1620, 1670-1687); the schema of
// v1.14.4 requires the reference. The views read the two as plain data, through `classTemplateOf`
// (src/common/views/cluster-class-details.ts).
//
// The host hands the extension objects of its own store, instances of its `KubeObject`, so the class has no method of
// its own (AGENTS.md, "CRD KubeObject Pattern"). The status of a ClusterClass is the status model's (SPEC-0003, P4): the
// views read it through `statusOf` and `conditionsOf`, never from these fields alone; the spec and the status of the
// model fit the plain-data types that the status model reads of a ClusterClass, which a type case of the test of the
// model holds, so that the objects of the store of the host feed `statusOf` unchanged.

import { Renderer } from "@freelensapp/extensions";

import type {
  ClusterApiKubeObjectCRD,
  ClusterAvailabilityGate,
  Condition,
  IntOrString,
  MachineDeploymentRolloutStrategyType,
  MachineHealthCheckRemediationTemplateReference,
  MachineReadinessGate,
  MachineSetDeletionOrder,
  MachineTaint,
  ObjectMeta,
  UnhealthyExpression,
  UnhealthyMachineCondition,
  UnhealthyNodeCondition,
  V1Beta1Condition,
} from "../types";

// The spec (api/core/v1beta2/clusterclass_types.go:94-154), without its variables and its patches (SPEC-0012, P1).
export interface ClusterClassSpec {
  availabilityGates?: ClusterAvailabilityGate[];
  infrastructure: InfrastructureClass;
  controlPlane: ControlPlaneClass;
  workers?: WorkersClass;
  upgrade?: ClusterClassUpgrade;
  kubernetesVersions?: string[];
}

// A reference to a template, which names its version, unlike the references of a Cluster
// (api/core/v1beta2/clusterclass_types.go:1559-1582).
export interface ClusterClassTemplateReference {
  kind: string;
  name: string;
  apiVersion: string;
}

// An inline template, its version and its kind alone (cluster-api-v1.15.1:api/core/v1beta2/clusterclass_types.go:
// 1670-1687).
export interface ClusterClassTemplate {
  apiVersion: string;
  kind: string;
}

// The infrastructure cluster of the Clusters of the class (api/core/v1beta2/clusterclass_types.go:157-165, 400-413).
export interface InfrastructureClass {
  templateRef?: ClusterClassTemplateReference;
  template?: ClusterClassTemplate;
  naming?: InfrastructureClassNamingSpec;
}

export interface InfrastructureClassNamingSpec {
  template?: string;
}

// The control plane (api/core/v1beta2/clusterclass_types.go:168-239, 384-397, 1524-1528).
export interface ControlPlaneClass {
  metadata?: ObjectMeta;
  templateRef?: ClusterClassTemplateReference;
  template?: ClusterClassTemplate;
  machineInfrastructure?: ControlPlaneClassMachineInfrastructureTemplate;
  healthCheck?: ControlPlaneClassHealthCheck;
  naming?: ControlPlaneClassNamingSpec;
  deletion?: ControlPlaneClassMachineDeletionSpec;
  taints?: MachineTaint[];
  readinessGates?: MachineReadinessGate[];
}

export interface ControlPlaneClassMachineInfrastructureTemplate {
  templateRef?: ClusterClassTemplateReference;
  template?: ClusterClassTemplate;
}

export interface ControlPlaneClassNamingSpec {
  template?: string;
}

// The health check of the Machines of the control plane (api/core/v1beta2/clusterclass_types.go:242-354), with the
// expressions of v1.15 (cluster-api-v1.15.1:api/core/v1beta2/clusterclass_types.go:322-330).
export interface ControlPlaneClassHealthCheck {
  checks?: ControlPlaneClassHealthCheckChecks;
  remediation?: ControlPlaneClassHealthCheckRemediation;
}

export interface ControlPlaneClassHealthCheckChecks {
  nodeStartupTimeoutSeconds?: number;
  unhealthyNodeConditions?: UnhealthyNodeCondition[];
  unhealthyMachineConditions?: UnhealthyMachineCondition[];
  unhealthyExpressions?: UnhealthyExpression[];
}

export interface ControlPlaneClassHealthCheckRemediation {
  triggerIf?: ControlPlaneClassHealthCheckRemediationTriggerIf;
  templateRef?: MachineHealthCheckRemediationTemplateReference;
}

export interface ControlPlaneClassHealthCheckRemediationTriggerIf {
  unhealthyLessThanOrEqualTo?: IntOrString;
  unhealthyInRange?: string;
}

// The limits of the deletion of the Machines of the control plane, in seconds
// (api/core/v1beta2/clusterclass_types.go:357-381).
export interface ControlPlaneClassMachineDeletionSpec {
  nodeDrainTimeoutSeconds?: number;
  nodeVolumeDetachTimeoutSeconds?: number;
  nodeDeletionTimeoutSeconds?: number;
}

// The classes of workers (api/core/v1beta2/clusterclass_types.go:416-434).
export interface WorkersClass {
  machineDeployments?: MachineDeploymentClass[];
  machinePools?: MachinePoolClass[];
}

// A class of MachineDeployments (api/core/v1beta2/clusterclass_types.go:438-527, 695-709, 1531-1542).
export interface MachineDeploymentClass {
  metadata?: ObjectMeta;
  class: string;
  bootstrap: MachineDeploymentClassBootstrapTemplate;
  infrastructure: MachineDeploymentClassInfrastructureTemplate;
  healthCheck?: MachineDeploymentClassHealthCheck;
  failureDomain?: string;
  naming?: MachineDeploymentClassNamingSpec;
  deletion?: MachineDeploymentClassMachineDeletionSpec;
  taints?: MachineTaint[];
  minReadySeconds?: number;
  readinessGates?: MachineReadinessGate[];
  rollout?: MachineDeploymentClassRolloutSpec;
}

export interface MachineDeploymentClassBootstrapTemplate {
  templateRef?: ClusterClassTemplateReference;
  template?: ClusterClassTemplate;
}

export interface MachineDeploymentClassInfrastructureTemplate {
  templateRef?: ClusterClassTemplateReference;
  template?: ClusterClassTemplate;
}

export interface MachineDeploymentClassNamingSpec {
  template?: string;
}

// The health check of its Machines (api/core/v1beta2/clusterclass_types.go:530-660), with the expressions of v1.15
// (cluster-api-v1.15.1:api/core/v1beta2/clusterclass_types.go:620-628).
export interface MachineDeploymentClassHealthCheck {
  checks?: MachineDeploymentClassHealthCheckChecks;
  remediation?: MachineDeploymentClassHealthCheckRemediation;
}

export interface MachineDeploymentClassHealthCheckChecks {
  nodeStartupTimeoutSeconds?: number;
  unhealthyNodeConditions?: UnhealthyNodeCondition[];
  unhealthyMachineConditions?: UnhealthyMachineCondition[];
  unhealthyExpressions?: UnhealthyExpression[];
}

export interface MachineDeploymentClassHealthCheckRemediation {
  maxInFlight?: IntOrString;
  triggerIf?: MachineDeploymentClassHealthCheckRemediationTriggerIf;
  templateRef?: MachineHealthCheckRemediationTemplateReference;
}

export interface MachineDeploymentClassHealthCheckRemediationTriggerIf {
  unhealthyLessThanOrEqualTo?: IntOrString;
  unhealthyInRange?: string;
}

// The order and the limits of the deletion of its Machines (api/core/v1beta2/clusterclass_types.go:663-692).
export interface MachineDeploymentClassMachineDeletionSpec {
  order?: MachineSetDeletionOrder;
  nodeDrainTimeoutSeconds?: number;
  nodeVolumeDetachTimeoutSeconds?: number;
  nodeDeletionTimeoutSeconds?: number;
}

// Its rollout, whose strategy names its type (api/core/v1beta2/clusterclass_types.go:712-767).
export interface MachineDeploymentClassRolloutSpec {
  strategy?: MachineDeploymentClassRolloutStrategy;
}

export interface MachineDeploymentClassRolloutStrategy {
  type: MachineDeploymentRolloutStrategyType;
  rollingUpdate?: MachineDeploymentClassRolloutStrategyRollingUpdate;
}

export interface MachineDeploymentClassRolloutStrategyRollingUpdate {
  maxUnavailable?: IntOrString;
  maxSurge?: IntOrString;
}

// A class of MachinePools, with no health check, no readiness gate and no rollout
// (api/core/v1beta2/clusterclass_types.go:770-880, 1545-1556).
export interface MachinePoolClass {
  metadata?: ObjectMeta;
  class: string;
  bootstrap: MachinePoolClassBootstrapTemplate;
  infrastructure: MachinePoolClassInfrastructureTemplate;
  failureDomains?: string[];
  naming?: MachinePoolClassNamingSpec;
  deletion?: MachinePoolClassMachineDeletionSpec;
  taints?: MachineTaint[];
  minReadySeconds?: number;
}

export interface MachinePoolClassBootstrapTemplate {
  templateRef?: ClusterClassTemplateReference;
  template?: ClusterClassTemplate;
}

export interface MachinePoolClassInfrastructureTemplate {
  templateRef?: ClusterClassTemplateReference;
  template?: ClusterClassTemplate;
}

export interface MachinePoolClassNamingSpec {
  template?: string;
}

export interface MachinePoolClassMachineDeletionSpec {
  nodeDrainTimeoutSeconds?: number;
  nodeVolumeDetachTimeoutSeconds?: number;
  nodeDeletionTimeoutSeconds?: number;
}

// Who makes the plan of an upgrade (api/core/v1beta2/clusterclass_types.go:1332-1345).
export interface ClusterClassUpgrade {
  external?: ClusterClassUpgradeExternal;
}

export interface ClusterClassUpgradeExternal {
  generateUpgradePlanExtension?: string;
}

// The status (api/core/v1beta2/clusterclass_types.go:1613-1637), without its variables (SPEC-0012, P1). The views show
// none of its deprecated part.
export interface ClusterClassStatus {
  conditions?: Condition[];
  observedGeneration?: number;
  deprecated?: ClusterClassDeprecatedStatus;
}

// The deprecated part of the status, which holds one block, that of v1beta1, with its conditions alone
// (api/core/v1beta2/clusterclass_types.go:1640-1654).
export interface ClusterClassDeprecatedStatus {
  v1beta1?: ClusterClassV1Beta1DeprecatedStatus;
}

export interface ClusterClassV1Beta1DeprecatedStatus {
  conditions?: V1Beta1Condition[];
}

export class ClusterClass extends Renderer.K8sApi.LensExtensionKubeObject<
  Renderer.K8sApi.NamespaceScopedMetadata,
  ClusterClassStatus,
  ClusterClassSpec
> {
  declare kind: "ClusterClass";
  declare apiVersion: "cluster.x-k8s.io/v1beta2";

  static readonly kind = "ClusterClass";
  static readonly namespaced = true;
  static readonly apiBase = "/apis/cluster.x-k8s.io/v1beta2/clusterclasses";

  // The title of the page and of its sidebar entry (SPEC-0012, P3; SPEC-0004, P4).
  static readonly crd: ClusterApiKubeObjectCRD = {
    apiVersions: ["cluster.x-k8s.io/v1beta2"],
    plural: "clusterclasses",
    singular: "clusterclass",
    shortNames: ["cc"],
    title: "Cluster Classes",
  };
}

// The list of the page is typed with this API, and it reads the store that the host keeps for ClusterClasses at
// v1beta2, through `ClusterClass.getStore()`. Neither is instantiated here: the read of one Cluster builds a store of
// this class for the ClusterClasses of the namespace that its topology names, with the API that the host registered,
// and never registers it with the API manager of the host (SPEC-0004, P31).
export class ClusterClassApi extends Renderer.K8sApi.KubeApi<ClusterClass> {}
export class ClusterClassStore extends Renderer.K8sApi.KubeObjectStore<ClusterClass, ClusterClassApi> {}

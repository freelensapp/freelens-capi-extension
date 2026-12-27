/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The model of a MachineHealthCheck of Cluster API at v1beta2 (SPEC-0013, P13), with its types, written from the Go types
// of Cluster API v1.15.1, `api/core/v1beta2/machinehealthcheck_types.go`, one interface for each struct, the fields under
// their JSON names, optional where the schema of the definition does not require them
// (core/config/crd/bases/cluster.x-k8s.io_machinehealthchecks.yaml). It is that of v1.14.4 but for the expressions, which
// came with v1.15, and which an object of v1.14 does not have. It replaces the model that SPEC-0005, P6 gave the tree, and
// is listed in `customResources`, since the kind has a page (SPEC-0001, A7). What a ClusterClass and the topology of a
// Cluster carry too lives in `../types` (AGENTS.md, "Adding an API", step 1).
//
// The host hands the extension objects of its own store, instances of its `KubeObject`, so the class has no method of
// its own (AGENTS.md, "CRD KubeObject Pattern"). The status of a check is the status model's (SPEC-0003, P11; SPEC-0013,
// P5): the views read it through `statusOf`, `conditionsOf` and `healthCheckOf`, never from these fields alone.

import { Renderer } from "@freelensapp/extensions";

import type {
  ClusterApiKubeObjectCRD,
  Condition,
  IntOrString,
  LabelSelector,
  MachineHealthCheckRemediationTemplateReference,
  UnhealthyExpression,
  UnhealthyMachineCondition,
  UnhealthyNodeCondition,
  V1Beta1Condition,
} from "../types";

// The spec (api/core/v1beta2/machinehealthcheck_types.go): the Cluster whose Machines it watches, the selector of those
// Machines, what makes one unhealthy, and when and how one is remediated.
export interface MachineHealthCheckSpec {
  clusterName: string;
  selector: LabelSelector;
  checks?: MachineHealthCheckChecks;
  remediation?: MachineHealthCheckRemediation;
}

export interface MachineHealthCheckChecks {
  nodeStartupTimeoutSeconds?: number;
  unhealthyNodeConditions?: UnhealthyNodeCondition[];
  unhealthyMachineConditions?: UnhealthyMachineCondition[];
  // From v1.15 on.
  unhealthyExpressions?: UnhealthyExpression[];
}

export interface MachineHealthCheckRemediation {
  triggerIf?: MachineHealthCheckRemediationTriggerIf;
  templateRef?: MachineHealthCheckRemediationTemplateReference;
}

export interface MachineHealthCheckRemediationTriggerIf {
  unhealthyLessThanOrEqualTo?: IntOrString;
  unhealthyInRange?: string;
}

export interface MachineHealthCheckStatus {
  conditions?: Condition[];
  expectedMachines?: number;
  currentHealthy?: number;
  remediationsAllowed?: number;
  observedGeneration?: number;
  // The names of the Machines that it watches, in its namespace.
  targets?: string[];
  deprecated?: MachineHealthCheckDeprecatedStatus;
}

// The deprecated part of the status, which holds one block, that of v1beta1. The views show none of it (SPEC-0001, A2).
export interface MachineHealthCheckDeprecatedStatus {
  v1beta1?: MachineHealthCheckV1Beta1DeprecatedStatus;
}

export interface MachineHealthCheckV1Beta1DeprecatedStatus {
  conditions?: V1Beta1Condition[];
}

export class MachineHealthCheck extends Renderer.K8sApi.LensExtensionKubeObject<
  Renderer.K8sApi.NamespaceScopedMetadata,
  MachineHealthCheckStatus,
  MachineHealthCheckSpec
> {
  declare kind: "MachineHealthCheck";
  declare apiVersion: "cluster.x-k8s.io/v1beta2";

  static readonly kind = "MachineHealthCheck";
  static readonly namespaced = true;
  static readonly apiBase = "/apis/cluster.x-k8s.io/v1beta2/machinehealthchecks";

  // The title of the page and of its sidebar entry (SPEC-0013, P1).
  static readonly crd: ClusterApiKubeObjectCRD = {
    apiVersions: ["cluster.x-k8s.io/v1beta2"],
    plural: "machinehealthchecks",
    singular: "machinehealthcheck",
    shortNames: ["mhc", "mhcs"],
    title: "Machine Health Checks",
  };
}

export class MachineHealthCheckApi extends Renderer.K8sApi.KubeApi<MachineHealthCheck> {}
export class MachineHealthCheckStore extends Renderer.K8sApi.KubeObjectStore<
  MachineHealthCheck,
  MachineHealthCheckApi
> {}

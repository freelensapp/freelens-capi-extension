/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The model of a MachineDeployment of Cluster API at v1beta2 (SPEC-0009, "The models of the two kinds"), with its
// types, written from the Go types of Cluster API v1.14.4, `api/core/v1beta2/machinedeployment_types.go`, one interface
// for each struct, the fields under their JSON names, optional where the schema of the definition does not require them
// (core/config/crd/bases/cluster.x-k8s.io_machinedeployments.yaml). It replaces the model of the context that SPEC-0004,
// P1 gave the status model (SPEC-0009, "Changes to the approved specs"), and is listed in `customResources`, since the
// kind has a page (SPEC-0001, A7). What other kinds carry too lives in `../types` (AGENTS.md, "Adding an API", step 1):
// the template of its Machines, `MachineTemplateSpec`, with the whole spec of a Machine, the naming of its Machines,
// `MachineNamingSpec`, which a MachineSet has too, the label selector, `StatusVersion`, a version with its count, and
// the order of a deletion and the type of the strategy, which the topology of a Cluster sets as well.
//
// The host hands the extension objects of its own store, instances of its `KubeObject`, so the class has no method of
// its own (AGENTS.md, "CRD KubeObject Pattern"). The status of a MachineDeployment is the status model's (SPEC-0003,
// P4): the views read it through `statusOf` and `conditionsOf`, never from these fields alone; the spec and the status
// of the model fit the plain-data types that the status model reads of a MachineDeployment (SPEC-0003, "Where it
// lives"), which a type case of the test of the model holds, so that the objects of the store of the host feed
// `statusOf` unchanged.

import { Renderer } from "@freelensapp/extensions";

import type {
  ClusterApiKubeObjectCRD,
  Condition,
  IntOrString,
  LabelSelector,
  MachineDeploymentRolloutStrategyType,
  MachineNamingSpec,
  MachineSetDeletionOrder,
  MachineTemplateSpec,
  StatusVersion,
  V1Beta1Condition,
} from "../types";

// The spec (api/core/v1beta2/machinedeployment_types.go:236-296): the Cluster it belongs to, the replicas asked, how it
// rolls its Machines out, the selector of its MachineSets, the template and the naming of its Machines, how many of
// them it remediates at a time, the order in which it deletes them, and whether its rollout is paused.
export interface MachineDeploymentSpec {
  clusterName: string;
  replicas?: number;
  rollout?: MachineDeploymentRolloutSpec;
  selector: LabelSelector;
  template: MachineTemplateSpec;
  machineNaming?: MachineNamingSpec;
  remediation?: MachineDeploymentRemediationSpec;
  deletion?: MachineDeploymentDeletionSpec;
  paused?: boolean;
}

// The rollout: the time after which it replaces its Machines with no change of its spec, and its strategy
// (api/core/v1beta2/machinedeployment_types.go:299-313).
export interface MachineDeploymentRolloutSpec {
  after?: string;
  strategy?: MachineDeploymentRolloutStrategy;
}

// The strategy of a rollout, whose type the schema requires, and whose limits are those of a RollingUpdate alone
// (api/core/v1beta2/machinedeployment_types.go:317-328).
export interface MachineDeploymentRolloutStrategy {
  type: MachineDeploymentRolloutStrategyType;
  rollingUpdate?: MachineDeploymentRolloutStrategyRollingUpdate;
}

// The limits of a RollingUpdate, each a number or a percentage of the replicas asked, as written
// (api/core/v1beta2/machinedeployment_types.go:331-362).
export interface MachineDeploymentRolloutStrategyRollingUpdate {
  maxUnavailable?: IntOrString;
  maxSurge?: IntOrString;
}

// How many of its Machines it remediates at the same time, a number or a percentage of the replicas asked, as written
// (api/core/v1beta2/machinedeployment_types.go:366-384).
export interface MachineDeploymentRemediationSpec {
  maxInFlight?: IntOrString;
}

// The order in which it deletes its Machines as it scales down (api/core/v1beta2/machinedeployment_types.go:415-420).
export interface MachineDeploymentDeletionSpec {
  order?: MachineSetDeletionOrder;
}

// The phase, a value of the enumeration of the schema (api/core/v1beta2/machinedeployment_types.go:466-469, 535-556).
export type MachineDeploymentPhase = "ScalingUp" | "ScalingDown" | "Running" | "Failed" | "Unknown";

// The status (api/core/v1beta2/machinedeployment_types.go:424-474), of which the schema asks for one field at least.
export interface MachineDeploymentStatus {
  conditions?: Condition[];
  observedGeneration?: number;
  selector?: string;
  replicas?: number;
  readyReplicas?: number;
  availableReplicas?: number;
  upToDateReplicas?: number;
  versions?: StatusVersion[];
  phase?: MachineDeploymentPhase;
  deprecated?: MachineDeploymentDeprecatedStatus;
}

// The deprecated part of the status, which holds one block, that of v1beta1
// (api/core/v1beta2/machinedeployment_types.go:483-487).
export interface MachineDeploymentDeprecatedStatus {
  v1beta1?: MachineDeploymentV1Beta1DeprecatedStatus;
}

// What the status keeps of v1beta1 (api/core/v1beta2/machinedeployment_types.go:491-532): the conditions and the four
// counters of v1beta1. It holds no failure reason and no failure message, unlike that of a MachineSet. The views show
// none of it.
export interface MachineDeploymentV1Beta1DeprecatedStatus {
  conditions?: V1Beta1Condition[];
  updatedReplicas?: number;
  readyReplicas?: number;
  availableReplicas?: number;
  unavailableReplicas?: number;
}

export class MachineDeployment extends Renderer.K8sApi.LensExtensionKubeObject<
  Renderer.K8sApi.NamespaceScopedMetadata,
  MachineDeploymentStatus,
  MachineDeploymentSpec
> {
  declare kind: "MachineDeployment";
  declare apiVersion: "cluster.x-k8s.io/v1beta2";

  static readonly kind = "MachineDeployment";
  static readonly namespaced = true;
  static readonly apiBase = "/apis/cluster.x-k8s.io/v1beta2/machinedeployments";

  // The title of the page and of its sidebar entry (SPEC-0009, P1, "The pages and their sidebar entries"; SPEC-0004,
  // P4).
  static readonly crd: ClusterApiKubeObjectCRD = {
    apiVersions: ["cluster.x-k8s.io/v1beta2"],
    plural: "machinedeployments",
    singular: "machinedeployment",
    shortNames: ["md"],
    title: "Machine Deployments",
  };
}

// The list of the page is typed with this API, and it reads the store that the host keeps for MachineDeployments at
// v1beta2, through `MachineDeployment.getStore()`. Neither is instantiated here: the read of one Cluster and that of one
// Machine build a store of this class for the MachineDeployments of their namespace, with the API that the host
// registered, and never register it with the API manager of the host (SPEC-0004, P31; SPEC-0008, P7).
export class MachineDeploymentApi extends Renderer.K8sApi.KubeApi<MachineDeployment> {}
export class MachineDeploymentStore extends Renderer.K8sApi.KubeObjectStore<MachineDeployment, MachineDeploymentApi> {}

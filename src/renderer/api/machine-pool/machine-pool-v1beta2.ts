/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The model of a MachinePool of Cluster API at v1beta2 (SPEC-0010, "The model of a MachinePool"), with its types,
// written from the Go types of Cluster API v1.14.4, `api/core/v1beta2/machinepool_types.go`, one interface for each
// struct, the fields under their JSON names, optional where the schema of the definition does not require them
// (core/config/crd/bases/cluster.x-k8s.io_machinepools.yaml). It replaces the model of the context that SPEC-0004, P1
// gave the status model (SPEC-0010, "Changes to the approved specs"), and is listed in `customResources`, since the
// kind has a page (SPEC-0001, A7). Three of its types live in `../types`, since other kinds carry them (AGENTS.md,
// "Adding an API", step 1): the template of its Machines, `MachineTemplateSpec`, with the whole spec of a Machine,
// which a MachineSet and a MachineDeployment carry too, and `StatusVersion`, a version with its count.
//
// The host hands the extension objects of its own store, instances of its `KubeObject`, so the class has no method of
// its own (AGENTS.md, "CRD KubeObject Pattern"). The status of a MachinePool is the status model's (SPEC-0003, P10):
// the views read it through `statusOf` and `conditionsOf`, never from these fields alone; the spec and the status of
// the model fit the plain-data types that the status model reads of a MachinePool (SPEC-0003, "Where it lives"), which
// a type case of the test of the model holds, so that the objects of the store of the host feed `statusOf` unchanged. The deprecated block is typed, and shown
// only where SPEC-0003 reads it, the `Ready` of P10 and the failure fields, and where SPEC-0010, P15 and P16 show the
// conditions that `Ready` sums and the counters of the readiness of the Nodes.

import { Renderer } from "@freelensapp/extensions";

import type {
  ClusterApiKubeObjectCRD,
  Condition,
  MachineTemplateSpec,
  StatusVersion,
  V1Beta1Condition,
} from "../types";

// The spec (api/core/v1beta2/machinepool_types.go:67-100): the Cluster it belongs to, the replicas asked, the template
// of its Machines, the provider IDs of its instances, which the controller copies from the infrastructure pool, up to
// 10,000, and the failure domains that it may use (SPEC-0010, fact 7).
export interface MachinePoolSpec {
  clusterName: string;
  replicas?: number;
  template: MachineTemplateSpec;
  providerIDList?: string[];
  failureDomains?: string[];
}

// The phase, which no software should take for the state of the MachinePool; `Failed` is deprecated and no controller
// sets it any more (api/core/v1beta2/machinepool_types.go:243-301; crd, `status.phase`).
export type MachinePoolPhase =
  | "Pending"
  | "Provisioning"
  | "Provisioned"
  | "Running"
  | "ScalingUp"
  | "ScalingDown"
  | "Scaling"
  | "Deleting"
  | "Failed"
  | "Unknown";

// The status (api/core/v1beta2/machinepool_types.go:102-161). The schema requires at least one of its fields. At
// v1beta2 the controller writes one condition alone, `Paused` (SPEC-0001, R2.69).
export interface MachinePoolStatus {
  conditions?: Condition[];
  initialization?: MachinePoolInitializationStatus;
  nodeRefs?: MachinePoolNodeReference[];
  replicas?: number;
  readyReplicas?: number;
  availableReplicas?: number;
  upToDateReplicas?: number;
  versions?: StatusVersion[];
  phase?: MachinePoolPhase;
  observedGeneration?: number;
  deprecated?: MachinePoolDeprecatedStatus;
}

// What the two providers reported of the first provisioning, never updated after it
// (api/core/v1beta2/machinepool_types.go:163-178).
export interface MachinePoolInitializationStatus {
  infrastructureProvisioned?: boolean;
  bootstrapDataSecretCreated?: boolean;
}

// A Node of the workload cluster that carries a provider ID of the pool, up to 10,000 of them
// (api/core/v1beta2/machinepool_types.go:119-123). The field is an object reference of Kubernetes, of which the model
// types the four fields that the controller writes, each optional as the schema has it (SPEC-0010, fact 7, "The model
// of a MachinePool").
export interface MachinePoolNodeReference {
  apiVersion?: string;
  kind?: string;
  name?: string;
  uid?: string;
}

// The deprecated part of the status, which holds one block, that of v1beta1
// (api/core/v1beta2/machinepool_types.go:181-187; SPEC-0010, "The model of a MachinePool").
export interface MachinePoolDeprecatedStatus {
  v1beta1?: MachinePoolV1Beta1DeprecatedStatus;
}

// What the status keeps of v1beta1 (api/core/v1beta2/machinepool_types.go:180-241): the conditions of v1beta1, whose
// `Ready` the status model reads (SPEC-0003, P10), the failure reason and message, and the three counters that the
// controller writes from the Nodes of `nodeRefs`, each left out at 0 (SPEC-0010, fact 7, P16). The views show them with
// the label "deprecated" (SPEC-0001, A5).
export interface MachinePoolV1Beta1DeprecatedStatus {
  conditions?: V1Beta1Condition[];
  failureReason?: string;
  failureMessage?: string;
  readyReplicas?: number;
  availableReplicas?: number;
  unavailableReplicas?: number;
}

export class MachinePool extends Renderer.K8sApi.LensExtensionKubeObject<
  Renderer.K8sApi.NamespaceScopedMetadata,
  MachinePoolStatus,
  MachinePoolSpec
> {
  declare kind: "MachinePool";
  declare apiVersion: "cluster.x-k8s.io/v1beta2";

  static readonly kind = "MachinePool";
  static readonly namespaced = true;
  static readonly apiBase = "/apis/cluster.x-k8s.io/v1beta2/machinepools";

  // The title of the page and of its sidebar entry (SPEC-0010, P10; SPEC-0004, P4).
  static readonly crd: ClusterApiKubeObjectCRD = {
    apiVersions: ["cluster.x-k8s.io/v1beta2"],
    plural: "machinepools",
    singular: "machinepool",
    shortNames: ["mp"],
    title: "Machine Pools",
  };
}

// The list of the page is typed with this API, and it reads the store that the host keeps for MachinePools at
// v1beta2, through `MachinePool.getStore()`. Neither is instantiated here: the read of one Cluster builds a store of
// this class for the MachinePools of its namespace, with the API that the host registered, and never loads, registers
// or subscribes it with the API manager of the host (SPEC-0004, P31).
export class MachinePoolApi extends Renderer.K8sApi.KubeApi<MachinePool> {}
export class MachinePoolStore extends Renderer.K8sApi.KubeObjectStore<MachinePool, MachinePoolApi> {}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The model of a Machine of Cluster API at v1beta2 (SPEC-0008, "The model of a Machine"), with its types, written from
// the Go types of Cluster API v1.14.4, `api/core/v1beta2/machine_types.go`, one interface for each struct, the fields
// under their JSON names, optional where the schema of the definition does not require them
// (core/config/crd/bases/cluster.x-k8s.io_machines.yaml). It replaces the model of the context that SPEC-0004, P1 gave
// the status model (SPEC-0008, "Changes to the approved specs"), and is listed in `customResources`, since the kind has
// a page (SPEC-0001, A7). Its spec, `MachineSpec`, lives in `../types`: the templates of a MachineSet, a
// MachineDeployment and a MachinePool carry the same struct, and a type that several kinds share goes there (AGENTS.md,
// "Adding an API", step 1; SPEC-0008, "Notes and deviations").
//
// The host hands the extension objects of its own store, instances of its `KubeObject`, so the class has no method of
// its own (AGENTS.md, "CRD KubeObject Pattern"). The status of a Machine is the status model's (SPEC-0003): the views
// read it through `statusOf` and `conditionsOf`, never from these fields alone; the spec and the status of the model
// extend the plain-data types that the status model reads of a Machine (SPEC-0003, "Where it lives"), so that the
// objects of the store of the host feed `statusOf` unchanged. The deprecated block is typed, and shown only where
// SPEC-0003 reads its failure fields (SPEC-0003, "The rule of each kind").

import { Renderer } from "@freelensapp/extensions";

import type { ClusterApiKubeObjectCRD, Condition, MachineAddress, MachineSpec, V1Beta1Condition } from "../types";

// The phase, which no software should take for the state of the Machine
// (api/core/v1beta2/machine_phase_types.go:29-73).
export type MachinePhase =
  "Pending" | "Provisioning" | "Provisioned" | "Running" | "Updating" | "Deleting" | "Deleted" | "Failed" | "Unknown";

// The status (api/core/v1beta2/machine_types.go:556-621). The schema requires at least one of its fields. `version`, the
// one that the Machine runs, is there from Cluster API v1.15 on (cluster-api-v1.15.1:api/core/v1beta2/machine_types.go:
// 604-609).
export interface MachineStatus {
  conditions?: Condition[];
  initialization?: MachineInitializationStatus;
  nodeRef?: MachineNodeReference;
  nodeInfo?: NodeSystemInfo;
  version?: string;
  lastUpdated?: string;
  addresses?: MachineAddress[];
  failureDomain?: string;
  phase?: MachinePhase;
  certificatesExpiryDate?: string;
  observedGeneration?: number;
  deletion?: MachineDeletionStatus;
  deprecated?: MachineDeprecatedStatus;
}

// The Node of the workload cluster that the Machine became, by its name, set once and never cleared (SPEC-0008, fact 4;
// api/core/v1beta2/machine_types.go:624-633).
export interface MachineNodeReference {
  name: string;
}

// What the two providers reported of the first provisioning, never updated after it
// (api/core/v1beta2/machine_types.go:645-659).
export interface MachineInitializationStatus {
  infrastructureProvisioned?: boolean;
  bootstrapDataSecretCreated?: boolean;
}

// What the Node reports of itself, copied by the controller as it is (SPEC-0001, R2.39; SPEC-0008, fact 4): the eleven
// fields of the schema, ten of them required, `swap` optional (crd:1377-1441), and `runningInUserNamespace`, optional,
// from v1.15 on (cluster-api-v1.15.1:core/config/crd/bases/cluster.x-k8s.io_machines.yaml:1437-1439). The schema
// describes `kubeProxyVersion` as deprecated (SPEC-0001, A5).
export interface NodeSystemInfo {
  architecture: string;
  bootID: string;
  containerRuntimeVersion: string;
  kernelVersion: string;
  kubeProxyVersion: string;
  kubeletVersion: string;
  machineID: string;
  operatingSystem: string;
  osImage: string;
  runningInUserNamespace?: boolean;
  swap?: NodeSwapStatus;
  systemUUID: string;
}

export interface NodeSwapStatus {
  capacity?: number;
}

// When each stage of the deletion started, present only while the Machine is deleting and that stage has begun
// (api/core/v1beta2/machine_types.go:728-755).
export interface MachineDeletionStatus {
  nodeDrainStartTime?: string;
  waitForNodeVolumeDetachStartTime?: string;
  waitForPreDrainHookStartTime?: string;
  waitForPreTerminateHookStartTime?: string;
}

export interface MachineDeprecatedStatus {
  v1beta1?: MachineV1Beta1DeprecatedStatus;
}

// What the status keeps of v1beta1: the failure reason and message, which the details show with the label "deprecated"
// (SPEC-0001, A5), and the conditions of v1beta1, which no view reads (SPEC-0001, A2;
// api/core/v1beta2/machine_types.go:661-725).
export interface MachineV1Beta1DeprecatedStatus {
  conditions?: V1Beta1Condition[];
  failureReason?: string;
  failureMessage?: string;
}

export class Machine extends Renderer.K8sApi.LensExtensionKubeObject<
  Renderer.K8sApi.NamespaceScopedMetadata,
  MachineStatus,
  MachineSpec
> {
  declare kind: "Machine";
  declare apiVersion: "cluster.x-k8s.io/v1beta2";

  static readonly kind = "Machine";
  static readonly namespaced = true;
  static readonly apiBase = "/apis/cluster.x-k8s.io/v1beta2/machines";

  // The title of the page and of its sidebar entry (SPEC-0008, P10; SPEC-0004, P4).
  static readonly crd: ClusterApiKubeObjectCRD = {
    apiVersions: ["cluster.x-k8s.io/v1beta2"],
    plural: "machines",
    singular: "machine",
    shortNames: ["ma"],
    title: "Machines",
  };
}

// The list of the page is typed with this API, and it reads the store that the host keeps for Machines at v1beta2,
// through `Machine.getStore()`. Neither is instantiated here (SPEC-0008, "Notes and deviations"): the read of one
// Cluster builds a store of this class for the Machines of its namespace, with the API that the host registered, and
// never loads, registers or subscribes it with the API manager of the host (SPEC-0004, P31).
export class MachineApi extends Renderer.K8sApi.KubeApi<Machine> {}
export class MachineStore extends Renderer.K8sApi.KubeObjectStore<Machine, MachineApi> {}

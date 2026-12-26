/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The model of a MachineSet of Cluster API at v1beta2 (SPEC-0009, "The models of the two kinds"), with its types,
// written from the Go types of Cluster API v1.14.4, `api/core/v1beta2/machineset_types.go`, one interface for each
// struct, the fields under their JSON names, optional where the schema of the definition does not require them
// (core/config/crd/bases/cluster.x-k8s.io_machinesets.yaml). It replaces the model of the context that SPEC-0004, P1
// gave the status model (SPEC-0009, "Changes to the approved specs"), and is listed in `customResources` with the page
// of its kind (SPEC-0001, A7). What other kinds carry too lives in `../types` (AGENTS.md, "Adding an API", step 1): the
// template of its Machines, `MachineTemplateSpec`, with the whole spec of a Machine, the naming of its Machines,
// `MachineNamingSpec`, the label selector, `StatusVersion`, a version with its count, and the order of a deletion.
//
// The host hands the extension objects of its own store, instances of its `KubeObject`, so the class has no method of
// its own (AGENTS.md, "CRD KubeObject Pattern"). The status of a MachineSet is the status model's (SPEC-0003, P9): the
// views read it through `statusOf` and `conditionsOf`, never from these fields alone; the spec and the status of the
// model fit the plain-data types that the status model reads of a MachineSet (SPEC-0003, "Where it lives"), which a
// type case of the test of the model holds, so that the objects of the store of the host feed `statusOf` unchanged.

import { Renderer } from "@freelensapp/extensions";

import type {
  ClusterApiKubeObjectCRD,
  Condition,
  LabelSelector,
  MachineNamingSpec,
  MachineSetDeletionOrder,
  MachineTemplateSpec,
  StatusVersion,
  V1Beta1Condition,
} from "../types";

// The spec (api/core/v1beta2/machineset_types.go:62-110): the Cluster it belongs to, the replicas asked, the selector,
// the template and the naming of its Machines, and the order in which it deletes them.
export interface MachineSetSpec {
  clusterName: string;
  replicas?: number;
  selector: LabelSelector;
  template: MachineTemplateSpec;
  machineNaming?: MachineNamingSpec;
  deletion?: MachineSetDeletionSpec;
}

// The order in which it deletes its Machines as it scales down (api/core/v1beta2/machineset_types.go:114-119).
export interface MachineSetDeletionSpec {
  order?: MachineSetDeletionOrder;
}

// The status (api/core/v1beta2/machineset_types.go:302-351), of which the schema asks for one field at least. It holds
// no phase and no condition that sums the object up (SPEC-0001, R2.56, R2.57).
export interface MachineSetStatus {
  conditions?: Condition[];
  selector?: string;
  replicas?: number;
  readyReplicas?: number;
  availableReplicas?: number;
  upToDateReplicas?: number;
  versions?: StatusVersion[];
  observedGeneration?: number;
  deprecated?: MachineSetDeprecatedStatus;
}

// The deprecated part of the status, which holds one block, that of v1beta1
// (api/core/v1beta2/machineset_types.go:355-359).
export interface MachineSetDeprecatedStatus {
  v1beta1?: MachineSetV1Beta1DeprecatedStatus;
}

// What the status keeps of v1beta1 (api/core/v1beta2/machineset_types.go:363-430): its conditions, the failure that a
// controller cannot recover from, and three counters. The schema requires none of them, the counters included, which
// the Go types always write. The views show the failure reason and the failure message alone, with the label
// "deprecated", as the status model gives them (SPEC-0001, A5; SPEC-0003, P6).
export interface MachineSetV1Beta1DeprecatedStatus {
  conditions?: V1Beta1Condition[];
  failureReason?: string;
  failureMessage?: string;
  fullyLabeledReplicas?: number;
  readyReplicas?: number;
  availableReplicas?: number;
}

export class MachineSet extends Renderer.K8sApi.LensExtensionKubeObject<
  Renderer.K8sApi.NamespaceScopedMetadata,
  MachineSetStatus,
  MachineSetSpec
> {
  declare kind: "MachineSet";
  declare apiVersion: "cluster.x-k8s.io/v1beta2";

  static readonly kind = "MachineSet";
  static readonly namespaced = true;
  static readonly apiBase = "/apis/cluster.x-k8s.io/v1beta2/machinesets";

  // The title of the page and of its sidebar entry (SPEC-0009, P1, "The pages and their sidebar entries"; SPEC-0004,
  // P4).
  static readonly crd: ClusterApiKubeObjectCRD = {
    apiVersions: ["cluster.x-k8s.io/v1beta2"],
    plural: "machinesets",
    singular: "machineset",
    shortNames: ["ms"],
    title: "Machine Sets",
  };
}

// The list of the page is typed with this API, and it reads the store that the host keeps for MachineSets at v1beta2,
// through `MachineSet.getStore()`. Neither is instantiated here: the read of one Cluster and that of one Machine build
// a store of this class for the MachineSets of their namespace, with the API that the host registered, and never
// register it with the API manager of the host (SPEC-0004, P31; SPEC-0008, P7).
export class MachineSetApi extends Renderer.K8sApi.KubeApi<MachineSet> {}
export class MachineSetStore extends Renderer.K8sApi.KubeObjectStore<MachineSet, MachineSetApi> {}

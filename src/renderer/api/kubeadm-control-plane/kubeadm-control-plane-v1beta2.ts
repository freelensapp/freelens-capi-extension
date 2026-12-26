/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The model of a KubeadmControlPlane of Cluster API at v1beta2 (SPEC-0011, "The models", P3), with its types, written
// from the Go types of Cluster API v1.14.4, `api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go`, one
// interface for each struct, the fields under their JSON names, optional where the schema of the definition does not
// require them (controlplane/kubeadm/config/crd/bases/controlplane.cluster.x-k8s.io_kubeadmcontrolplanes.yaml). It
// replaces the model of the context that SPEC-0004, P1 gave the status model (SPEC-0011, "Changes to the approved
// specs"), and is listed in `customResources`, since the kind has a page (SPEC-0001, A7).
//
// It types the whole status and every field of the spec but one, the kubeadm configuration, `kubeadmConfigSpec`, which
// holds in clear the content of files, tokens and the credentials of a discovery, and the hashes of passwords: this
// extension never types, reads or shows any field of it (SPEC-0011, P4; SPEC-0001, A3, R3.36). A list of the kind
// returns it all the same, and the store of the host keeps it.
//
// The host hands the extension objects of its own store, instances of its `KubeObject`, so the class has no method of
// its own (AGENTS.md, "CRD KubeObject Pattern"). The status of a KubeadmControlPlane is the status model's (SPEC-0003,
// P6): the views read it through `statusOf` and `conditionsOf`, never from these fields alone; the spec and the status
// of the model fit the plain-data types that the status model reads of a KubeadmControlPlane (SPEC-0003, "Where it
// lives"), which a type case of the test of the model holds, so that the objects of the store of the host feed
// `statusOf` unchanged. The deprecated block is typed, and shown only where SPEC-0003 reads its failure fields
// (SPEC-0003, P6); `status.version` shows with the label "deprecated" (SPEC-0011, P3; SPEC-0001, A5).

import { Renderer } from "@freelensapp/extensions";

import type {
  ClusterApiKubeObjectCRD,
  Condition,
  ContractVersionedObjectReference,
  IntOrString,
  MachineReadinessGate,
  MachineTaint,
  ObjectMeta,
  StatusVersion,
  V1Beta1Condition,
} from "../types";

// The spec (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:443-480): the Machines asked, the version
// of Kubernetes, the template of the Machines, and how they are rolled, remediated and named. The kubeadm
// configuration, the one field more of the struct, is left out (P4).
export interface KubeadmControlPlaneSpec {
  replicas?: number;
  version: string;
  machineTemplate: KubeadmControlPlaneMachineTemplate;
  rollout?: KubeadmControlPlaneRolloutSpec;
  remediation?: KubeadmControlPlaneRemediationSpec;
  machineNaming?: MachineNamingSpec;
}

// The template of the Machines: the labels and the annotations that they take, and their spec
// (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:482-494).
export interface KubeadmControlPlaneMachineTemplate {
  metadata?: ObjectMeta;
  spec: KubeadmControlPlaneMachineTemplateSpec;
}

// The reference to the template of the infrastructure machines, which the tree follows (SPEC-0005, P6), the readiness
// gates beside those that the controller adds, the limits of the deletion of a Machine and the taints of its Node
// (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:496-539).
export interface KubeadmControlPlaneMachineTemplateSpec {
  infrastructureRef: ContractVersionedObjectReference;
  readinessGates?: MachineReadinessGate[];
  deletion?: KubeadmControlPlaneMachineTemplateDeletionSpec;
  taints?: MachineTaint[];
}

// The limits of the deletion of a Machine of the control plane, in seconds
// (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:541-563).
export interface KubeadmControlPlaneMachineTemplateDeletionSpec {
  nodeDrainTimeoutSeconds?: number;
  nodeVolumeDetachTimeoutSeconds?: number;
  nodeDeletionTimeoutSeconds?: number;
}

// The rollout: what makes the control plane replace its Machines beside a change of its spec, and how it replaces them
// (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:565-587).
export interface KubeadmControlPlaneRolloutSpec {
  before?: KubeadmControlPlaneRolloutBeforeSpec;
  after?: string;
  strategy?: KubeadmControlPlaneRolloutStrategy;
}

// The days before the expiry of the certificates of a Machine at which its control plane rolls it, 7 at least, with no
// default: a control plane that sets none rolls nothing for the certificates (SPEC-0008, fact 8, P5, which typed the
// field first; api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:589-598).
export interface KubeadmControlPlaneRolloutBeforeSpec {
  certificatesExpiryDays?: number;
}

// The strategy of the rollout, whose type the schema gives one value
// (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:28-36, 600-614).
export type KubeadmControlPlaneRolloutStrategyType = "RollingUpdate";

export interface KubeadmControlPlaneRolloutStrategy {
  type: KubeadmControlPlaneRolloutStrategyType;
  rollingUpdate?: KubeadmControlPlaneRolloutStrategyRollingUpdate;
}

// The Machines that the control plane may have over those asked while it replaces them, 1 by default
// (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:616-627).
export interface KubeadmControlPlaneRolloutStrategyRollingUpdate {
  maxSurge?: IntOrString;
}

// How the control plane replaces a Machine that is not healthy: the retries, without end when it is not set, the time
// before a retry and the time after which a failure is not a retry any more, in seconds
// (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:629-674).
export interface KubeadmControlPlaneRemediationSpec {
  maxRetry?: number;
  retryPeriodSeconds?: number;
  minHealthyPeriodSeconds?: number;
}

// The template of the names of the Machines (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:676-694).
// The struct is that of the control plane provider, so it stays in this module: the package of the kinds of Cluster API
// has another of the same name, that of a MachineDeployment (api/core/v1beta2/machinedeployment_types.go:390).
export interface MachineNamingSpec {
  template?: string;
}

// The status (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:696-770). The schema requires at least
// one of its fields. `version` is the lowest version of the Machines, deprecated in favor of `versions`.
export interface KubeadmControlPlaneStatus {
  conditions?: Condition[];
  initialization?: KubeadmControlPlaneInitializationStatus;
  selector?: string;
  replicas?: number;
  readyReplicas?: number;
  availableReplicas?: number;
  upToDateReplicas?: number;
  versions?: StatusVersion[];
  version?: string;
  observedGeneration?: number;
  lastRemediation?: LastRemediationStatus;
  deprecated?: KubeadmControlPlaneDeprecatedStatus;
}

// Whether the control plane can accept requests, a field of the contract of Cluster API
// (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:772-781).
export interface KubeadmControlPlaneInitializationStatus {
  controlPlaneInitialized?: boolean;
}

// The deprecated part of the status, which holds one block, that of v1beta1
// (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:783-789).
export interface KubeadmControlPlaneDeprecatedStatus {
  v1beta1?: KubeadmControlPlaneV1Beta1DeprecatedStatus;
}

// What the status keeps of v1beta1: its conditions, the failure reason and message, and its three counters
// (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:791-845). The counters have no `omitempty` in the
// struct, so the controller writes them at 0 too, and the schema does not require them.
export interface KubeadmControlPlaneV1Beta1DeprecatedStatus {
  conditions?: V1Beta1Condition[];
  failureReason?: string;
  failureMessage?: string;
  updatedReplicas?: number;
  readyReplicas?: number;
  unavailableReplicas?: number;
}

// The last remediation: the Machine by its name, the time and the retries of it
// (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:847-866).
export interface LastRemediationStatus {
  machine: string;
  time: string;
  retryCount: number;
}

export class KubeadmControlPlane extends Renderer.K8sApi.LensExtensionKubeObject<
  Renderer.K8sApi.NamespaceScopedMetadata,
  KubeadmControlPlaneStatus,
  KubeadmControlPlaneSpec
> {
  declare kind: "KubeadmControlPlane";
  declare apiVersion: "controlplane.cluster.x-k8s.io/v1beta2";

  static readonly kind = "KubeadmControlPlane";
  static readonly namespaced = true;
  static readonly apiBase = "/apis/controlplane.cluster.x-k8s.io/v1beta2/kubeadmcontrolplanes";

  // The title of the page and of its sidebar entry, which list the control planes of every provider (SPEC-0011, P1,
  // P6; SPEC-0004, P4).
  static readonly crd: ClusterApiKubeObjectCRD = {
    apiVersions: ["controlplane.cluster.x-k8s.io/v1beta2"],
    plural: "kubeadmcontrolplanes",
    singular: "kubeadmcontrolplane",
    shortNames: ["kcp"],
    title: "Control Planes",
  };
}

// The pages read the store that the host keeps for KubeadmControlPlanes at v1beta2, through
// `KubeadmControlPlane.getStore()`. Neither class is instantiated here: the read of one Cluster builds a store of this
// class for the KubeadmControlPlanes of its namespace, with the API that the host registered, and never registers it
// with the API manager of the host (SPEC-0004, P31).
export class KubeadmControlPlaneApi extends Renderer.K8sApi.KubeApi<KubeadmControlPlane> {}
export class KubeadmControlPlaneStore extends Renderer.K8sApi.KubeObjectStore<
  KubeadmControlPlane,
  KubeadmControlPlaneApi
> {}

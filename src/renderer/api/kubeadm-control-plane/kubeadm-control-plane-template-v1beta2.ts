/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The model of a KubeadmControlPlaneTemplate of Cluster API at v1beta2 (SPEC-0011, "The models", P3), with its types,
// written from the Go types of Cluster API v1.14.4, `api/controlplane/kubeadm/v1beta2/kubeadmcontrolplanetemplate_types.go`,
// one interface for each struct, the fields under their JSON names, optional where the schema of the definition does not
// require them (controlplane/kubeadm/config/crd/bases/controlplane.cluster.x-k8s.io_kubeadmcontrolplanetemplates.yaml).
// The types that the two kinds share are those of the KubeadmControlPlane, declared once in its model. The definition of
// v1.15.1 differs inside the kubeadm configuration alone
// (cluster-api-v1.15.1:controlplane/kubeadm/config/crd/bases/controlplane.cluster.x-k8s.io_kubeadmcontrolplanetemplates.yaml).
//
// It types every field of the spec but one, the kubeadm configuration, which holds in clear the content of files, tokens
// and the hashes of passwords: this extension never types, reads or shows any field of it (SPEC-0011, P4; SPEC-0001, A3,
// R3.36). The `get` of a template returns it all the same.
//
// The kind has no page, so the model is in no `customResources` (P13), and it has no class of an API and none of a store:
// one template is read by its name, with one `get`, in `src/renderer/reads/control-plane-template-read.ts` alone, and the
// kind is never listed, watched or kept in a store (P15, "Safety"; `src/renderer/read-only.test.ts`).

import { Renderer } from "@freelensapp/extensions";

import type { ClusterApiKubeObjectCRD, MachineTaint, ObjectMeta } from "../types";
import type {
  KubeadmControlPlaneRemediationSpec,
  KubeadmControlPlaneRolloutSpec,
  MachineNamingSpec,
} from "./kubeadm-control-plane-v1beta2";

// The spec (api/controlplane/kubeadm/v1beta2/kubeadmcontrolplanetemplate_types.go:26-31).
export interface KubeadmControlPlaneTemplateSpec {
  template: KubeadmControlPlaneTemplateResource;
}

// What a control plane made from the template starts from: labels and annotations, and its spec
// (api/controlplane/kubeadm/v1beta2/kubeadmcontrolplanetemplate_types.go:70-81).
export interface KubeadmControlPlaneTemplateResource {
  metadata?: ObjectMeta;
  spec?: KubeadmControlPlaneTemplateResourceSpec;
}

// The spec of a KubeadmControlPlane without the replicas and the version, which the topology of a Cluster writes. The
// kubeadm configuration, the one field more of the struct, is left out (P4)
// (api/controlplane/kubeadm/v1beta2/kubeadmcontrolplanetemplate_types.go:83-114).
export interface KubeadmControlPlaneTemplateResourceSpec {
  machineTemplate?: KubeadmControlPlaneTemplateMachineTemplate;
  rollout?: KubeadmControlPlaneRolloutSpec;
  remediation?: KubeadmControlPlaneRemediationSpec;
  machineNaming?: MachineNamingSpec;
}

// The template of the Machines, with no reference to the template of the infrastructure machines, which the topology
// writes. The comment of the struct says that it leaves the metadata out, and the struct holds it (SPEC-0011, fact 14;
// api/controlplane/kubeadm/v1beta2/kubeadmcontrolplanetemplate_types.go:116-133).
export interface KubeadmControlPlaneTemplateMachineTemplate {
  metadata?: ObjectMeta;
  spec?: KubeadmControlPlaneTemplateMachineTemplateSpec;
}

// The limits of the deletion of a Machine and the taints of its Node
// (api/controlplane/kubeadm/v1beta2/kubeadmcontrolplanetemplate_types.go:135-159).
export interface KubeadmControlPlaneTemplateMachineTemplateSpec {
  deletion?: KubeadmControlPlaneTemplateMachineTemplateDeletionSpec;
  taints?: MachineTaint[];
}

// The limits of the deletion of a Machine, in seconds
// (api/controlplane/kubeadm/v1beta2/kubeadmcontrolplanetemplate_types.go:162-183).
export interface KubeadmControlPlaneTemplateMachineTemplateDeletionSpec {
  nodeDrainTimeoutSeconds?: number;
  nodeVolumeDetachTimeoutSeconds?: number;
  nodeDeletionTimeoutSeconds?: number;
}

export class KubeadmControlPlaneTemplate extends Renderer.K8sApi.LensExtensionKubeObject<
  Renderer.K8sApi.NamespaceScopedMetadata,
  // The kind has no status (fact 1).
  never,
  KubeadmControlPlaneTemplateSpec
> {
  declare kind: "KubeadmControlPlaneTemplate";
  declare apiVersion: "controlplane.cluster.x-k8s.io/v1beta2";

  static readonly kind = "KubeadmControlPlaneTemplate";
  static readonly namespaced = true;
  static readonly apiBase = "/apis/controlplane.cluster.x-k8s.io/v1beta2/kubeadmcontrolplanetemplates";

  static readonly crd: ClusterApiKubeObjectCRD = {
    apiVersions: ["controlplane.cluster.x-k8s.io/v1beta2"],
    plural: "kubeadmcontrolplanetemplates",
    singular: "kubeadmcontrolplanetemplate",
    shortNames: [],
    title: "Kubeadm Control Plane Templates",
  };
}

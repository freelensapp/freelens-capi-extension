/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The model of a ClusterResourceSet of Cluster API at v1beta2 (SPEC-0014, "The page and its sidebar entry", P1), with its
// types, written from the Go types of Cluster API v1.15.1, `api/addons/v1beta2/clusterresourceset_types.go`, one
// interface for each struct, the fields under their JSON names, optional where the schema of the definition does not
// require them. It replaces the model that SPEC-0005, P6 gave the tree, and is listed in `customResources`, since the
// kind has a page (SPEC-0001, A7); its binding, which has none, stays among the models of the tree
// (`../context/context-models.ts`).
//
// The host hands the extension objects of its own store, instances of its `KubeObject`, so the class has no method of
// its own (AGENTS.md, "CRD KubeObject Pattern"). The status of a ClusterResourceSet is the status model's (SPEC-0003,
// P12; SPEC-0014, P6): the views read it through `statusOf` and `conditionsOf`, never from these fields alone. No view
// reads an object that `resources` names: each is a Secret or a ConfigMap (SPEC-0014, "Safety").

import { Renderer } from "@freelensapp/extensions";

import type { ResourceKind } from "../../../common/status/index";
import type { ClusterApiKubeObjectCRD, Condition, LabelSelector, V1Beta1Condition } from "../types";

// The spec (api/addons/v1beta2/clusterresourceset_types.go:56-79): the selector of its Clusters, the resources that it
// applies to them, and its strategy, which the project sets when it is left out (SPEC-0014, fact 9).
export interface ClusterResourceSetSpec {
  clusterSelector: LabelSelector;
  resources: ResourceRef[];
  strategy?: "ApplyOnce" | "Reconcile";
}

// A resource, a Secret or a ConfigMap of the namespace of the ClusterResourceSet, by its kind and its name. The two kinds
// are those of the status model: no module of the views names the kind of a Secret (SPEC-0028, "Safety").
export interface ResourceRef {
  kind: ResourceKind;
  name: string;
}

// The status, which the controller writes.
export interface ClusterResourceSetStatus {
  conditions?: Condition[];
  observedGeneration?: number;
  deprecated?: ClusterResourceSetDeprecatedStatus;
}

// The deprecated part of the status, which holds one block, that of v1beta1. The views show none of it but the reason
// of its `ResourcesApplied`, in words of their own, as the status model gives it (SPEC-0014, P6, fact 8).
export interface ClusterResourceSetDeprecatedStatus {
  v1beta1?: ClusterResourceSetV1Beta1DeprecatedStatus;
}

export interface ClusterResourceSetV1Beta1DeprecatedStatus {
  conditions?: V1Beta1Condition[];
}

export class ClusterResourceSet extends Renderer.K8sApi.LensExtensionKubeObject<
  Renderer.K8sApi.NamespaceScopedMetadata,
  ClusterResourceSetStatus,
  ClusterResourceSetSpec
> {
  declare kind: "ClusterResourceSet";
  declare apiVersion: "addons.cluster.x-k8s.io/v1beta2";

  static readonly kind = "ClusterResourceSet";
  static readonly namespaced = true;
  static readonly apiBase = "/apis/addons.cluster.x-k8s.io/v1beta2/clusterresourcesets";

  static readonly crd: ClusterApiKubeObjectCRD = {
    apiVersions: ["addons.cluster.x-k8s.io/v1beta2"],
    plural: "clusterresourcesets",
    singular: "clusterresourceset",
    title: "Cluster Resource Sets",
  };
}

export class ClusterResourceSetApi extends Renderer.K8sApi.KubeApi<ClusterResourceSet> {}
export class ClusterResourceSetStore extends Renderer.K8sApi.KubeObjectStore<
  ClusterResourceSet,
  ClusterResourceSetApi
> {}

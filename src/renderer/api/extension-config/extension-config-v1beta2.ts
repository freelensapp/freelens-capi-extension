/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The model of an ExtensionConfig of Cluster API at v1beta2 (SPEC-0015, "The page \"Runtime Extensions\"", facts 7 to
// 11), with its types, written from the Go types of Cluster API v1.15.1, `api/runtime/v1beta2/extensionconfig_types.go`,
// the fields under their JSON names, optional where the schema of the definition does not require them. The kind has no
// namespace.
//
// The spec declares its selector of namespaces alone: the endpoint and the settings are free text that can hold a
// credential, and one module reads them, `src/common/parsers/extension-config.ts` (SPEC-0015, P14). The status is the
// status model's (SPEC-0003): the views read it through `statusOf` and `conditionsOf`, never from these fields alone.

import { Renderer } from "@freelensapp/extensions";

import type { ClusterApiKubeObjectCRD, Condition, LabelSelector, V1Beta1Condition } from "../types";

// The part of the spec that a view reads itself (api/runtime/v1beta2/extensionconfig_types.go:25-44).
export interface ExtensionConfigSpec {
  namespaceSelector?: LabelSelector;
}

// The hook that a handler answers, with the group and the version of the hook.
export interface GroupVersionHook {
  apiVersion: string;
  hook: string;
}

// A handler that the last discovery that worked found.
export interface ExtensionHandler {
  name: string;
  requestHook: GroupVersionHook;
  timeoutSeconds?: number;
  failurePolicy?: "Ignore" | "Fail";
}

// The status, which the controller writes.
export interface ExtensionConfigStatus {
  conditions?: Condition[];
  handlers?: ExtensionHandler[];
  deprecated?: { v1beta1?: { conditions?: V1Beta1Condition[] } };
}

export class ExtensionConfig extends Renderer.K8sApi.LensExtensionKubeObject<
  Renderer.K8sApi.ClusterScopedMetadata,
  ExtensionConfigStatus,
  ExtensionConfigSpec
> {
  declare kind: "ExtensionConfig";
  declare apiVersion: "runtime.cluster.x-k8s.io/v1beta2";

  static readonly kind = "ExtensionConfig";
  static readonly namespaced = false;
  static readonly apiBase = "/apis/runtime.cluster.x-k8s.io/v1beta2/extensionconfigs";

  static readonly crd: ClusterApiKubeObjectCRD = {
    apiVersions: ["runtime.cluster.x-k8s.io/v1beta2"],
    plural: "extensionconfigs",
    singular: "extensionconfig",
    title: "Runtime Extensions",
  };
}

export class ExtensionConfigApi extends Renderer.K8sApi.KubeApi<ExtensionConfig> {}
export class ExtensionConfigStore extends Renderer.K8sApi.KubeObjectStore<ExtensionConfig, ExtensionConfigApi> {}

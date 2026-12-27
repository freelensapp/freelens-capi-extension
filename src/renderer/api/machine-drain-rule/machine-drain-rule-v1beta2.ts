/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The model of a MachineDrainRule of Cluster API at v1beta2 (SPEC-0013, P13), with its types, written from the Go types
// of Cluster API v1.15.1, `api/core/v1beta2/machinedrainrules_types.go`, one interface for each struct, the fields under
// their JSON names, optional where the schema of the definition does not require them; it is that of v1.14.4. The kind has
// no status (SPEC-0003, P16). It is listed in `customResources`, since the kind has a page (SPEC-0001, A7). The host hands
// the extension objects of its own store, instances of its `KubeObject`, so the class has no method of its own (AGENTS.md,
// "CRD KubeObject Pattern").

import { Renderer } from "@freelensapp/extensions";

import type { ClusterApiKubeObjectCRD, LabelSelector } from "../types";

// The spec: what a drain does with the Pods, of which Machines, and which Pods.
export interface MachineDrainRuleSpec {
  drain: MachineDrainRuleDrainConfig;
  machines?: MachineDrainRuleMachineSelector[];
  pods?: MachineDrainRulePodSelector[];
}

export type MachineDrainRuleDrainBehavior = "Drain" | "Skip" | "WaitCompleted";

export interface MachineDrainRuleDrainConfig {
  behavior: MachineDrainRuleDrainBehavior;
  // Of a rule that drains alone; unset, 0.
  order?: number;
}

export interface MachineDrainRuleMachineSelector {
  selector?: LabelSelector;
  clusterSelector?: LabelSelector;
}

export interface MachineDrainRulePodSelector {
  selector?: LabelSelector;
  namespaceSelector?: LabelSelector;
}

export class MachineDrainRule extends Renderer.K8sApi.LensExtensionKubeObject<
  Renderer.K8sApi.NamespaceScopedMetadata,
  undefined,
  MachineDrainRuleSpec
> {
  declare kind: "MachineDrainRule";
  declare apiVersion: "cluster.x-k8s.io/v1beta2";

  static readonly kind = "MachineDrainRule";
  static readonly namespaced = true;
  static readonly apiBase = "/apis/cluster.x-k8s.io/v1beta2/machinedrainrules";

  // The title of the page and of its sidebar entry (SPEC-0013, P1).
  static readonly crd: ClusterApiKubeObjectCRD = {
    apiVersions: ["cluster.x-k8s.io/v1beta2"],
    plural: "machinedrainrules",
    singular: "machinedrainrule",
    shortNames: [],
    title: "Machine Drain Rules",
  };
}

export class MachineDrainRuleApi extends Renderer.K8sApi.KubeApi<MachineDrainRule> {}
export class MachineDrainRuleStore extends Renderer.K8sApi.KubeObjectStore<MachineDrainRule, MachineDrainRuleApi> {}

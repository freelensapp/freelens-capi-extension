/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The model of an IPAddress of Cluster API at v1beta2 (SPEC-0015, "Scope"), with its types, written from the Go types of
// Cluster API v1.15.1, `api/ipam/v1beta2/ipaddress_types.go`, the same as at v1.14.4. It replaces the model that
// SPEC-0005, P6 gave the tree. The kind has no page, its addresses are joined in the rows of the claims, so the model is
// not in `customResources`, and the Custom Resources tree of the host keeps listing the kind (SPEC-0015, P1; SPEC-0001,
// A7).

import { Renderer } from "@freelensapp/extensions";

import type { IPPoolReference } from "../types";

// The spec (api/ipam/v1beta2/ipaddress_types.go:24-50): the claim that the address was made for, its pool, the address,
// its prefix and its gateway, which may be left out. The kind has no status (SPEC-0001, R3.18).
export interface IPAddressSpec {
  claimRef: IPAddressClaimReference;
  poolRef: IPPoolReference;
  address: string;
  prefix: number;
  gateway?: string;
}

// The claim, in the namespace of the address (api/ipam/v1beta2/ipaddress_types.go:52-61).
export interface IPAddressClaimReference {
  name: string;
}

export class IPAddress extends Renderer.K8sApi.LensExtensionKubeObject<
  Renderer.K8sApi.NamespaceScopedMetadata,
  never,
  IPAddressSpec
> {
  declare kind: "IPAddress";
  declare apiVersion: "ipam.cluster.x-k8s.io/v1beta2";

  static readonly kind = "IPAddress";
  static readonly namespaced = true;
  static readonly apiBase = "/apis/ipam.cluster.x-k8s.io/v1beta2/ipaddresses";

  static readonly crd: Renderer.K8sApi.LensExtensionKubeObjectCRD = {
    apiVersions: ["ipam.cluster.x-k8s.io/v1beta2"],
    plural: "ipaddresses",
    singular: "ipaddress",
  };
}

export class IPAddressApi extends Renderer.K8sApi.KubeApi<IPAddress> {}
export class IPAddressStore extends Renderer.K8sApi.KubeObjectStore<IPAddress, IPAddressApi> {}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The model of an IPAddressClaim of Cluster API at v1beta2 (SPEC-0015, "Scope"), with its types, written from the Go
// types of Cluster API v1.15.1, `api/ipam/v1beta2/ipaddressclaim_types.go`, the same as at v1.14.4, one interface for
// each struct, the fields under their JSON names, optional where the schema of the definition does not require them
// (core/config/crd/bases/ipam.cluster.x-k8s.io_ipaddressclaims.yaml). It replaces the model that SPEC-0005, P6 gave the
// tree, and is listed in `customResources`, since the kind has a page (SPEC-0001, A7). What an IPAddress carries too, the
// reference to a pool, lives in `../types` (AGENTS.md, "Adding an API", step 1).
//
// The host hands the extension objects of its own store, instances of its `KubeObject`, so the class has no method of
// its own (AGENTS.md, "CRD KubeObject Pattern"). The status of a claim is the status model's (SPEC-0003, P13, P34;
// SPEC-0015, P6): the views read it through `statusOf`, `conditionsOf` and `claimAddress`, never from these fields
// alone.

import { Renderer } from "@freelensapp/extensions";

import type { ClusterApiKubeObjectCRD, Condition, IPPoolReference, V1Beta1Condition } from "../types";

// The spec (api/ipam/v1beta2/ipaddressclaim_types.go:45-57): the Cluster that the claim belongs to, which may be left
// out, and the pool that it takes its address from.
export interface IPAddressClaimSpec {
  clusterName?: string;
  poolRef: IPPoolReference;
}

// The status (api/ipam/v1beta2/ipaddressclaim_types.go:59-79), which its IPAM provider writes (SPEC-0015, fact 2).
export interface IPAddressClaimStatus {
  conditions?: Condition[];
  addressRef?: IPAddressReference;
  deprecated?: IPAddressClaimDeprecatedStatus;
}

// The IPAddress that was made for the claim, in its namespace (api/ipam/v1beta2/ipaddressclaim_types.go:81-90).
export interface IPAddressReference {
  name: string;
}

// The deprecated part of the status, which holds one block, that of v1beta1. The views show none of it (SPEC-0001, A2;
// SPEC-0015, fact 2).
export interface IPAddressClaimDeprecatedStatus {
  v1beta1?: IPAddressClaimV1Beta1DeprecatedStatus;
}

export interface IPAddressClaimV1Beta1DeprecatedStatus {
  conditions?: V1Beta1Condition[];
}

export class IPAddressClaim extends Renderer.K8sApi.LensExtensionKubeObject<
  Renderer.K8sApi.NamespaceScopedMetadata,
  IPAddressClaimStatus,
  IPAddressClaimSpec
> {
  declare kind: "IPAddressClaim";
  declare apiVersion: "ipam.cluster.x-k8s.io/v1beta2";

  static readonly kind = "IPAddressClaim";
  static readonly namespaced = true;
  static readonly apiBase = "/apis/ipam.cluster.x-k8s.io/v1beta2/ipaddressclaims";

  // The title of the page and of its sidebar entry, which lists the claims with the address of each (SPEC-0015, P1,
  // "Two pages").
  static readonly crd: ClusterApiKubeObjectCRD = {
    apiVersions: ["ipam.cluster.x-k8s.io/v1beta2"],
    plural: "ipaddressclaims",
    singular: "ipaddressclaim",
    title: "IP Addresses",
  };
}

export class IPAddressClaimApi extends Renderer.K8sApi.KubeApi<IPAddressClaim> {}
export class IPAddressClaimStore extends Renderer.K8sApi.KubeObjectStore<IPAddressClaim, IPAddressClaimApi> {}

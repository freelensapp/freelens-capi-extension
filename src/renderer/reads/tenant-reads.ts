/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What a view reads of the host before it reads a TenantControlPlane of Kamaji (SPEC-0028, P15, P16): whether the
// Kamaji extension is enabled, from the list of the enabled extensions of the extension API, which is observable, so
// that a view that reads it while it renders, in an observer, follows an extension enabled, disabled or uninstalled
// with no reload; whether the cluster serves the kind at its one version, from the store of definitions of the host,
// or, when that store cannot be read, from the APIs that the host registers from the discovery of the cluster; and the
// API that the host registered for the kind, looked up in its registry. None of them sends a request, and nothing of
// `kamaji.clastix.io` is requested while the Kamaji extension is not enabled.

import { Common, Renderer } from "@freelensapp/extensions";
import {
  KAMAJI_EXTENSION,
  TENANT_API_VERSION,
  TENANT_GROUP,
  TENANT_KIND,
  TENANT_VERSION,
} from "../../common/views/tenant";

import type { TenantGate } from "../../common/views/tenant";
import type { DefinitionReads } from "./definitions";

// Whether the Kamaji extension is enabled (P15): "enabled" is what the row Tenant needs, not "installed".
export function kamajiExtensionEnabled(): boolean {
  return Common.App.getEnabledExtensions().includes(KAMAJI_EXTENSION);
}

// The API that the host registered for the TenantControlPlanes at `v1alpha1`, from its definition or from the
// discovery of the cluster; undefined when it registered none.
export function tenantApi(): ReturnType<typeof Renderer.K8sApi.apiManager.getApiByKind> {
  return Renderer.K8sApi.apiManager.getApiByKind(TENANT_KIND, TENANT_API_VERSION);
}

// The gate of the read of the TenantControlPlanes (P15 to P17). The definitions that serve the kind, read, are
// followed by the API that the host registers from them: until it has, the gate stays pending, and no store is built.
export function tenantGate(definitions: DefinitionReads): TenantGate {
  if (!kamajiExtensionEnabled()) return "not-enabled";

  const served = definitions.servedOf(TENANT_GROUP, TENANT_KIND, TENANT_VERSION);

  if (served === "pending") return "pending";
  if (served === "not-served") return "not-served";
  if (served === "not-listed") return tenantApi() === undefined ? "not-in-discovery" : "served";
  return tenantApi() === undefined ? "pending" : "served";
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The tenant of a KamajiControlPlane (SPEC-0028, P14 to P17), as pure functions of the control plane, of the
// TenantControlPlanes that a view read and of the state of its reads: how a view finds the tenant, and the row Tenant
// that the details of a Cluster and of the node of its control plane show, in the first case of P17 that holds.
//
// The tenant is the TenantControlPlane of `kamaji.clastix.io` with the name of the KamajiControlPlane, in its namespace,
// whose owner reference with the flag of controller names that KamajiControlPlane by its group, its kind and its name
// (P14). A view reads the TenantControlPlanes only while the Kamaji extension is enabled, for their name, their
// namespace and their owner references, and never their Secrets (P16; SPEC-0001, "Notes and deviations"). Of the spec
// of a KamajiControlPlane, this module reads the presence of `spec.deployment.externalClusterReference` alone, from
// its parent, and no field under it: those name a Secret and its namespace (SPEC-0001, A3).

import { holdsOf } from "./cluster-view";
import { fieldsOf, nameOf, namespaceOf, ownersOf, textOf } from "./objects";
import { namespaceRead } from "./read-state";

import type { KubeObjectData } from "../status/index";
import type { ReadFailure, ReadsState } from "./read-state";

// The Kamaji extension of the organization, by the name of its package, as the host lists the enabled extensions (P15).
export const KAMAJI_EXTENSION = "@freelensapp/kamaji-extension";

export const KAMAJI_CONTROL_PLANE_GROUP = "controlplane.cluster.x-k8s.io";
export const KAMAJI_CONTROL_PLANE_KIND = "KamajiControlPlane";

// The one kind of another project that the extension reads, at its one version (P16).
export const TENANT_GROUP = "kamaji.clastix.io";
export const TENANT_VERSION = "v1alpha1";
export const TENANT_KIND = "TenantControlPlane";
export const TENANT_RESOURCE = "tenantcontrolplanes";
export const TENANT_API_VERSION = `${TENANT_GROUP}/${TENANT_VERSION}`;

// The permission that a read of the TenantControlPlanes of a namespace takes (P16).
export const TENANT_PERMISSION = `get, list and watch on ${TENANT_RESOURCE} of ${TENANT_GROUP}`;

export function isKamajiControlPlane(group: string, kind: string): boolean {
  return group === KAMAJI_CONTROL_PLANE_GROUP && kind === KAMAJI_CONTROL_PLANE_KIND;
}

// Whether a view may read the TenantControlPlanes, and whether the cluster serves them (P15 to P17).
export type TenantGate =
  // The Kamaji extension is not enabled: nothing of the kind is read.
  | "not-enabled"
  // Enabled, and the definitions of the cluster still load: no store is built yet.
  | "pending"
  // Enabled, and the definitions, read, serve no TenantControlPlane at `v1alpha1`.
  | "not-served"
  // Enabled, the definitions not listed, and no API of the kind at `v1alpha1` among those that the host registers from
  // the discovery of the cluster.
  | "not-in-discovery"
  | "served";

// The TenantControlPlanes as a view read them: the gate of their read, the key under which the reads of the view follow
// their store, undefined while the view has built none, and the items of that store.
export interface TenantObjects {
  readonly gate: TenantGate;
  readonly key: string | undefined;
  readonly items: readonly KubeObjectData[];
}

// Whether a definition serves a kind of a group at a version: read from the object of the definition as the store of
// definitions of the host holds it, its group, its kind and the names of the versions that it serves.
export function servesVersion(definition: KubeObjectData, group: string, kind: string, version: string): boolean {
  const spec = fieldsOf(definition.spec);

  if (textOf(spec?.group) !== group || textOf(fieldsOf(spec?.names)?.kind) !== kind) return false;
  return (Array.isArray(spec?.versions) ? spec.versions : []).some((entry) => {
    const served = fieldsOf(entry);

    return textOf(served?.name) === version && served?.served === true;
  });
}

// The field of the spec of a KamajiControlPlane that names a cluster of its own for its tenant (K3, K9).
const ELSEWHERE = "externalClusterReference";

// Whether a KamajiControlPlane names a cluster of its own for its tenant (K9; P14): the presence of the field, read from
// its parent with `Object.hasOwn`, never its value, and nothing under it.
export function tenantIsElsewhere(controlPlane: KubeObjectData): boolean {
  const deployment = fieldsOf(fieldsOf(controlPlane.spec)?.deployment);

  return deployment !== undefined && Object.hasOwn(deployment, ELSEWHERE);
}

// The tenant of a KamajiControlPlane among the TenantControlPlanes that a view read (P14): the one of its name, in its
// namespace, that it controls. The name finds it; the owner reference tells it from a TenantControlPlane of the same
// name that the provider did not make.
export function tenantOf(controlPlane: KubeObjectData, tenants: readonly KubeObjectData[]): KubeObjectData | undefined {
  const name = nameOf(controlPlane);
  const namespace = namespaceOf(controlPlane);

  if (name === undefined) return undefined;
  return tenants.find(
    (tenant) =>
      nameOf(tenant) === name &&
      namespaceOf(tenant) === namespace &&
      ownersOf(tenant).some(
        (owner) =>
          owner.controller &&
          owner.group === KAMAJI_CONTROL_PLANE_GROUP &&
          owner.kind === KAMAJI_CONTROL_PLANE_KIND &&
          owner.name === name,
      ),
  );
}

// The address of the details of the host for a TenantControlPlane: its `selfLink`, as the host writes it, built from its
// namespace and its name, which a view reads of it, and never read from its object (P16, P17).
export function tenantSelfLink(namespace: string, name: string): string {
  return `/apis/${TENANT_API_VERSION}/namespaces/${namespace}/${TENANT_RESOURCE}/${name}`;
}

// The row Tenant, in the first case of P17 that holds.
export type TenantRow =
  // The control plane names a cluster of its own for its tenant: no tenant is looked for.
  | { readonly state: "elsewhere" }
  | { readonly state: "not-enabled" }
  // The definitions of the cluster, or the kind in the namespace, still load: the spinner of the host.
  | { readonly state: "pending" }
  // The cluster serves no TenantControlPlane at `v1alpha1`, as its definitions say, or its discovery.
  | { readonly state: "not-served"; readonly from: "definitions" | "discovery" }
  | { readonly state: "not-read"; readonly failures: readonly ReadFailure[] }
  | { readonly state: "not-found"; readonly name: string }
  | { readonly state: "found"; readonly name: string; readonly selfLink: string };

// The row Tenant of a KamajiControlPlane that the view read (P17), from the TenantControlPlanes of the view, none when
// it reads none, and the state of its reads.
export function tenantRowOf(
  controlPlane: KubeObjectData,
  tenants: TenantObjects | undefined,
  reads: ReadsState,
): TenantRow {
  if (tenantIsElsewhere(controlPlane)) return { state: "elsewhere" };

  const gate = tenants?.gate ?? "not-enabled";

  if (gate === "not-enabled") return { state: "not-enabled" };
  if (gate === "pending") return { state: "pending" };
  if (gate === "not-served") return { state: "not-served", from: "definitions" };
  if (gate === "not-in-discovery") return { state: "not-served", from: "discovery" };

  const key = tenants?.key;
  const namespace = namespaceOf(controlPlane) ?? "";
  const name = nameOf(controlPlane) ?? "";

  // Served, and the store of the view not built yet: its load is still to start.
  if (key === undefined) return { state: "pending" };

  const read = namespaceRead(reads, key, namespace).state;

  if (read === "held") {
    const holds = holdsOf(reads, key, namespace);

    return { state: "not-read", failures: [...(holds.load?.failures ?? []), ...(holds.refresh?.failures ?? [])] };
  }
  if (read !== "read") return { state: "pending" };

  const tenant = tenantOf(controlPlane, tenants?.items ?? []);

  if (tenant === undefined) return { state: "not-found", name };
  return { state: "found", name, selfLink: tenantSelfLink(namespace, name) };
}

// The words of a row Tenant that is text (P17), each a whole sentence, the name of the package in the text itself. A
// read that failed says the permission that it takes when an answer is a refusal, as a reference that cannot be read
// and the notice of the kind say it (SPEC-0004, P18), and its reason alone otherwise.
export function tenantWords(row: Exclude<TenantRow, { readonly state: "pending" | "found" }>): string {
  switch (row.state) {
    case "elsewhere":
      return "This control plane names a cluster of its own for its tenant, which this view does not follow.";
    case "not-enabled":
      return `Its tenant shows in the Kamaji extension, ${KAMAJI_EXTENSION}, which is not enabled here. The Extensions page of Freelens installs and enables it.`;
    case "not-served":
      return row.from === "definitions"
        ? `This cluster serves no ${TENANT_KIND} at ${TENANT_API_VERSION}.`
        : `This cluster serves no ${TENANT_KIND} at ${TENANT_API_VERSION}, as its discovery lists the kinds that it serves: its definitions are not listed here.`;
    case "not-read":
      return row.failures.some((failure) => failure.refused)
        ? `Not read. Its kind could not be read in the namespace of the control plane: reading it takes ${TENANT_PERMISSION} in that namespace.`
        : "Not read. Its kind could not be read in the namespace of the control plane.";
    case "not-found":
      return `No ${TENANT_KIND} of this control plane is in its namespace, which was read.`;
  }
}

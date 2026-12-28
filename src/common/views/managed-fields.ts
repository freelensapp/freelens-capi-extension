/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The managed fields of an object whose spec holds a kubeadm configuration (SPEC-0011, P4): who wrote the object, and
// never what. The host opens each entry to the names of the fields that it holds, and there the names hold values: the
// API server writes the entry of a list that is keyed by its fields with those fields, and the extra arguments of
// kubeadm are keyed by their name and their value (cluster-api:api/bootstrap/kubeadm/v1beta2/kubeadm_types.go:242-244,
// 411-413, 534-536). An extra argument is free text that can carry a credential, as P4 says.

import { fieldsOf, groupOf, listOf, textOf } from "./objects";
import {
  isKubeadmConfig,
  isKubeadmConfigTemplate,
  isKubeadmControlPlane,
  isKubeadmControlPlaneTemplate,
} from "./references";

import type { KubeObjectData } from "../status/index";

export const MANAGED_FIELDS_NOT_SHOWN =
  "The fields that each wrote are not shown, since their names can hold values of the kubeadm configuration.";

// Whether the spec of an object of this kind holds a kubeadm configuration: the KubeadmConfig, the KubeadmControlPlane
// and the template of each.
export function holdsKubeadmConfiguration(group: string, kind: string): boolean {
  return (
    isKubeadmConfig(group, kind) ||
    isKubeadmConfigTemplate(group, kind) ||
    isKubeadmControlPlane(group, kind) ||
    isKubeadmControlPlaneTemplate(group, kind)
  );
}

// The managers of such an object, each in the words of the host, "<manager>: <operation> (<subresource>)", in the order
// of the object; undefined for an object of any other kind, whose managed fields the host shows.
export function managersOf(object: KubeObjectData): readonly string[] | undefined {
  if (!holdsKubeadmConfiguration(groupOf(textOf(object.apiVersion) ?? ""), textOf(object.kind) ?? "")) return undefined;
  return listOf(fieldsOf(object.metadata)?.managedFields).flatMap((entry) => {
    const { manager, operation, subresource } = fieldsOf(entry) ?? {};
    const [by, how, part] = [textOf(manager), textOf(operation), textOf(subresource)];

    return by && how ? [`${by}: ${how}${part ? ` (${part})` : ""}`] : [];
  });
}

// The manager that wrote `spec.replicas` last, when it is neither of the project, nor this host, nor kubectl, which the
// confirmation of a scaling names (SPEC-0018, G3): the one key of `managedFields` that a name leaves by.
// It follows the keys to `f:replicas` alone, and no word elsewhere in an entry counts. The last is the last by its time:
// the API server writes no time for a write of the scale subresource, whose entry counts as older than any with one, and
// among entries of one time, or of none, the last of the list is taken.
export function lastManagerOfReplicas(object: KubeObjectData): string | undefined {
  let last: { readonly manager: string; readonly time: number } | undefined;

  for (const item of listOf(fieldsOf(object.metadata)?.managedFields)) {
    const entry = fieldsOf(item);
    const spec = fieldsOf(fieldsOf(entry?.fieldsV1)?.["f:spec"]);
    const manager = textOf(entry?.manager);

    if (!manager || spec === undefined || !Object.hasOwn(spec, "f:replicas")) continue;

    const parsed = Date.parse(textOf(entry?.time) ?? "");
    const time = Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed;

    if (last === undefined || time >= last.time) last = { manager, time };
  }
  return last === undefined || isExpectedManager(last.manager) ? undefined : last.manager;
}

// The controllers of the project (`manager`, or a name that starts with `capi-`), this host and kubectl, which the
// confirmation of a scaling does not name (SPEC-0018, G3).
function isExpectedManager(manager: string): boolean {
  return (
    manager === "manager" || manager === "Freelens" || manager.startsWith("capi-") || manager.startsWith("kubectl")
  );
}

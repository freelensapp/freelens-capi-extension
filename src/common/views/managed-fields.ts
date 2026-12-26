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

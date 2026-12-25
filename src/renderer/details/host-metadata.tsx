/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The metadata of an object in a drawer of the extension that has no section of its own for the owners yet, that of a
// MachinePool (SPEC-0010, "Pull requests", 1) and that of a control plane (SPEC-0011, "Pull requests", 1): the metadata
// of the host, with the namespace as the namespace badge of the host and the owners as text, each where the host puts
// it (SPEC-0004, P32), and the annotations in a row of their own, after the labels, so that the one that
// `kubectl apply` writes, a copy of the spec of the object, is never shown (SPEC-0005, P20): that of a
// KubeadmControlPlane holds its kubeadm configuration (SPEC-0011, P4).

import { Renderer } from "@freelensapp/extensions";
import { annotationsOf } from "../../common/views/annotations";
import { AnnotationsRow, HostMeta } from "./cluster-details-v1beta2";

import type { KubeObjectData } from "../../common/status/index";

const {
  Component: { DrawerItem, NamespaceSelectBadge },
} = Renderer;

export function MetadataView({ object }: { object: Renderer.K8sApi.KubeObject }) {
  const owners = object.getOwnerRefs();
  const namespace = object.getNs();

  return (
    <div data-testid="capi-details-section-metadata">
      <HostMeta object={object} shown={["creationTimestamp", "deletionTimestamp", "name"]} />
      {namespace === undefined ? null : (
        <DrawerItem name="Namespace" data-testid="capi-details-namespace">
          <NamespaceSelectBadge namespace={namespace} />
        </DrawerItem>
      )}
      <HostMeta object={object} shown={["labels"]} />
      <AnnotationsRow annotations={annotationsOf(object as unknown as KubeObjectData)} />
      <HostMeta object={object} shown={["finalizers"]} />
      {owners.length === 0 ? null : (
        <DrawerItem name="Controlled By" data-testid="capi-details-owners">
          {owners.map((owner) => (
            <p key={`${owner.kind}/${owner.name}`}>{`${owner.kind} ${owner.name}`}</p>
          ))}
        </DrawerItem>
      )}
      <HostMeta object={object} shown={["managedFields"]} />
    </div>
  );
}

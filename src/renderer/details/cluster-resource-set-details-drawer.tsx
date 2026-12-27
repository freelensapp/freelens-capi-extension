/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a ClusterResourceSet over the list (SPEC-0014, "The details of a ClusterResourceSet"), in the drawer
// that the page of the ClusterResourceSets shares with those of the other kinds (`replica-details-drawer.tsx`), open
// while the parameter `details` of the page names a set (SPEC-0004, P6).

import { SourcedClusterResourceSetView } from "./cluster-resource-set-details";
import { ReplicaDetailsDrawer } from "./replica-details-drawer";

import type { ClusterResourceSetSource } from "./cluster-resource-set-details";
import type { ReplicaDrawerProps } from "./replica-details-drawer";

export function ClusterResourceSetDetailsDrawer(props: ReplicaDrawerProps<ClusterResourceSetSource>) {
  return (
    <ReplicaDetailsDrawer
      {...props}
      kind="ClusterResourceSet"
      testId="capi-cluster-resource-set-details"
      View={SourcedClusterResourceSetView}
    />
  );
}

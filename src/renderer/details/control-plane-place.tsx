/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The section Place of a control plane of any provider on the page and in the panel (SPEC-0011, P2, P5, P14): its title and
// its Cluster, with the words that other Clusters name the control plane too, then the rows of its kind, the `children`.

import { Renderer } from "@freelensapp/extensions";
import styles from "./cluster-details.module.scss";
import { OF_CONTROL_PLANE, TEST_IDS } from "./control-plane-rollout";
import { ClusterValue } from "./reference-sections";

import type { ReactElement, ReactNode } from "react";

import type { ControlPlaneClusterPlace } from "../../common/views/control-plane-details";
import type { ReplicasTarget } from "./replica-sections";

const {
  Component: { DrawerItem, DrawerTitle },
} = Renderer;

export function ControlPlanePlaceView({
  place: { cluster, cell, others },
  cluster: doorOf,
  children,
}: {
  place: Pick<ControlPlaneClusterPlace, "cluster" | "cell" | "others">;
  // What the Cluster opens, which the caller gives.
  cluster: (namespace: string, name: string) => ReplicasTarget;
  children: ReactNode;
}): ReactElement {
  return (
    <div data-testid={`${TEST_IDS}-section-place`}>
      <DrawerTitle>Place</DrawerTitle>
      <DrawerItem name="Cluster" data-testid={`${TEST_IDS}-place-cluster`}>
        <ClusterValue
          cluster={cluster}
          cell={cell}
          door={doorOf(cluster.namespace, cluster.name)}
          of={OF_CONTROL_PLANE}
        />
        {/* That other Clusters name the control plane too (P2). */}
        {others === undefined ? null : (
          <p className={styles.remark} data-testid={`${TEST_IDS}-place-other-clusters`}>
            {others}
          </p>
        )}
      </DrawerItem>
      {children}
    </div>
  );
}

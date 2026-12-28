/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The section "Cluster API" in the details of a Node of the host (SPEC-0023, P2, "Where the control is"): which Cluster
// and which Machine the Node says that it is of. The annotations of a Node are claims, which whoever may write the Node
// may write: they are drawn as text, and a name that is no DNS name has no button (P9). What a press of a button finds is
// opened after the proof alone (P5).

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { nodeFactsOf } from "../../common/views/node-identity";
import { NODE_WORDS } from "../../common/views/node-words";
import styles from "./cluster-details.module.scss";
import { NodeDoor } from "./node-door";

import type { KubeObjectData } from "../../common/status/index";
import type { SearchFrom } from "../../common/views/node-search";
import type { ViewHost } from "./cluster-details-v1beta2";

const {
  Component: { DrawerItem, DrawerTitle },
} = Renderer;

/** The test id of the section, and of its rows after it: `-cluster`, `-machine`, `-machine-pool`, `-owner`. */
export const NODE_PANEL = "capi-node-panel";

export interface NodePanelProps extends Renderer.Component.KubeObjectDetailsProps<Renderer.K8sApi.Node>, ViewHost {}

/** Nothing at all on a Node with no annotation of a Cluster, or with one of the two; it sends no request (P2, P3). */
export const NodePanel = observer(({ object, openCluster, openMachine, openMachinePool }: NodePanelProps) => {
  const node = nodeFactsOf(object as unknown as KubeObjectData);
  const { clusterName, clusterNamespace, machine, ownerKind, ownerName } = node;

  if (!clusterName || !clusterNamespace) return null;

  const from: SearchFrom = { side: "node", node };
  const door = (name: string) => (
    <NodeDoor name={name} from={from} openCluster={openCluster} doors={{ openMachine, openMachinePool }} />
  );

  return (
    <div className={styles.details} data-testid={NODE_PANEL}>
      <DrawerTitle>{NODE_WORDS.section}</DrawerTitle>
      <DrawerItem name={NODE_WORDS.cluster} data-testid={`${NODE_PANEL}-cluster`}>
        {`${clusterNamespace}/${clusterName}`}
      </DrawerItem>
      {machine ? (
        <DrawerItem name={NODE_WORDS.machine} data-testid={`${NODE_PANEL}-machine`}>
          {door(machine)}
        </DrawerItem>
      ) : null}
      {machine && ownerKind && ownerName ? (
        <DrawerItem name={NODE_WORDS.owner} data-testid={`${NODE_PANEL}-owner`}>
          {`${ownerKind} ${ownerName}`}
        </DrawerItem>
      ) : null}
      {machine === undefined && ownerKind === "MachinePool" && ownerName ? (
        <DrawerItem name={NODE_WORDS.machinePool} data-testid={`${NODE_PANEL}-machine-pool`}>
          {door(ownerName)}
        </DrawerItem>
      ) : null}
    </div>
  );
});

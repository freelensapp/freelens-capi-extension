/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a MachineDeployment over the list of its page (SPEC-0009, "The details", P7): the drawer that the two
// kinds share (`replica-details-drawer.tsx`), with the view of one MachineDeployment of
// `machine-deployment-details.tsx`.

import { SourcedMachineDeploymentView } from "./machine-deployment-details";
import { ReplicaDetailsDrawer } from "./replica-details-drawer";

import type { MachineDeploymentSource } from "./machine-deployment-details";
import type { ReplicaDrawerProps } from "./replica-details-drawer";

export function MachineDeploymentDetailsDrawer(props: ReplicaDrawerProps<MachineDeploymentSource>) {
  return (
    <ReplicaDetailsDrawer
      {...props}
      kind="MachineDeployment"
      testId="capi-machine-deployment-details"
      View={SourcedMachineDeploymentView}
    />
  );
}

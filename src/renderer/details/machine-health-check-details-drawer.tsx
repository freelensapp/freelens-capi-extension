/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a MachineHealthCheck over the list of its page (SPEC-0013, P6): the drawer of the details of one object
// (`replica-details-drawer.tsx`), with the view of one check of `machine-health-check-details.tsx`.

import { SourcedMachineHealthCheckView } from "./machine-health-check-details";
import { ReplicaDetailsDrawer } from "./replica-details-drawer";

import type { MachineHealthCheckSource } from "./machine-health-check-details";
import type { ReplicaDrawerProps } from "./replica-details-drawer";

export function MachineHealthCheckDetailsDrawer(props: ReplicaDrawerProps<MachineHealthCheckSource>) {
  return (
    <ReplicaDetailsDrawer
      {...props}
      kind="MachineHealthCheck"
      testId="capi-machine-health-check-details"
      View={SourcedMachineHealthCheckView}
    />
  );
}

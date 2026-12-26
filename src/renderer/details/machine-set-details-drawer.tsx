/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a MachineSet over the list of its page (SPEC-0009, "The details", P7): the drawer that the two kinds
// share (`replica-details-drawer.tsx`), with the view of one MachineSet of `machine-set-details.tsx`.

import { SourcedMachineSetView } from "./machine-set-details";
import { ReplicaDetailsDrawer } from "./replica-details-drawer";

import type { MachineSetSource } from "./machine-set-details";
import type { ReplicaDrawerProps } from "./replica-details-drawer";

export function MachineSetDetailsDrawer(props: ReplicaDrawerProps<MachineSetSource>) {
  return (
    <ReplicaDetailsDrawer {...props} kind="MachineSet" testId="capi-machine-set-details" View={SourcedMachineSetView} />
  );
}

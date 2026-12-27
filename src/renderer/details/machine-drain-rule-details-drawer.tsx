/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a MachineDrainRule over the list of its page (SPEC-0013, P10): the drawer of the details of one object
// (`replica-details-drawer.tsx`), with the view of one rule of `machine-drain-rule-details.tsx`.

import { SourcedMachineDrainRuleView } from "./machine-drain-rule-details";
import { ReplicaDetailsDrawer } from "./replica-details-drawer";

import type { MachineDrainRuleSource } from "./machine-drain-rule-details";
import type { ReplicaDrawerProps } from "./replica-details-drawer";

export function MachineDrainRuleDetailsDrawer(props: ReplicaDrawerProps<MachineDrainRuleSource>) {
  return (
    <ReplicaDetailsDrawer
      {...props}
      kind="MachineDrainRule"
      testId="capi-machine-drain-rule-details"
      View={SourcedMachineDrainRuleView}
    />
  );
}

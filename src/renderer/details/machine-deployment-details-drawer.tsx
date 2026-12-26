/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a MachineDeployment of the second pull request of SPEC-0009 (SPEC-0009, "Pull requests", 2): the shell
// of `kind-details-drawer.tsx`, which shows from the row of the page alone the metadata of the host, the states of the
// address and the MachineDeployment that is not there any more, with the Status section that the tree of a Cluster
// shows for the same object: the health, what it rests on and the source of its tone, the activities, the marks of
// freshness, the condition `Available` with its message nested, the issues, the notes, with the lines of the read of
// the providers after them (SPEC-0006, P20), and the phase (SPEC-0004, P10), as the shell draws it. The sections of
// SPEC-0009, "The details", come with the fourth pull request, with the stores that read a MachineDeployment of a
// namespace that the filter does not select (P13).

import { machineDeploymentStatusSection } from "../../common/views/node-details";
import { MachineDeployment } from "../api/machine-deployment/machine-deployment-v1beta2";
import { KindDetailsDrawer, RowStatusView } from "./kind-details-drawer";

import type { MachineDeploymentRow } from "../../common/views/context";
import type { KindDetailsDrawerProps } from "./kind-details-drawer";

const DETAILS_TEST_ID = "capi-machine-deployment-details";

// A MachineDeployment as the page read it: the object of the host and its row.
interface ShownMachineDeployment {
  readonly object: MachineDeployment;
  readonly row: MachineDeploymentRow;
}

type MachineDeploymentDetailsDrawerProps = Pick<
  KindDetailsDrawerProps<ShownMachineDeployment>,
  "address" | "state" | "close" | "focusName"
>;

export function MachineDeploymentDetailsDrawer(props: MachineDeploymentDetailsDrawerProps) {
  return (
    <KindDetailsDrawer
      {...props}
      kind={MachineDeployment.kind}
      noun="MachineDeployments"
      testId={DETAILS_TEST_ID}
      viewTestId={`${DETAILS_TEST_ID}-view`}
    >
      {({ row }) => <RowStatusView section={machineDeploymentStatusSection(row)} />}
    </KindDetailsDrawer>
  );
}

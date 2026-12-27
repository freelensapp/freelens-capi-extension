/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a MachineHealthCheck of the second pull request of SPEC-0013 (SPEC-0013, "Pull requests", 2): the shell
// of `kind-details-drawer.tsx`, which shows from the row of the page alone the metadata of the host, the states of the
// address, the events and the check that is not there any more, with its Status section (P6, 2), the names in its messages
// as text. The other sections of P6 come with the third pull request.

import { healthCheckStatusSection } from "../../common/views/node-details";
import { MachineHealthCheck } from "../api/machine-health-check/machine-health-check-v1beta2";
import { KindDetailsDrawer, kindDrawerStateOf, RowStatusView } from "./kind-details-drawer";

import type { HealthCheckRow } from "../../common/views/context";
import type { KindDetailsDrawerProps, KindDrawerState } from "./kind-details-drawer";

const DETAILS_TEST_ID = "capi-machine-health-check-details";

// A check as the page read it: the object of the host and its row.
export interface ShownMachineHealthCheck {
  readonly object: MachineHealthCheck;
  readonly row: HealthCheckRow;
}

// What the drawer shows for the address of the page, as the shell gives it to every kind.
export type MachineHealthCheckDrawerState = KindDrawerState<ShownMachineHealthCheck>;

export const machineHealthCheckDrawerStateOf = kindDrawerStateOf<ShownMachineHealthCheck>;

export type MachineHealthCheckDetailsDrawerProps = Pick<
  KindDetailsDrawerProps<ShownMachineHealthCheck>,
  "address" | "state" | "close" | "focusName"
>;

export function MachineHealthCheckDetailsDrawer(props: MachineHealthCheckDetailsDrawerProps) {
  return (
    <KindDetailsDrawer
      {...props}
      kind={MachineHealthCheck.kind}
      noun="MachineHealthChecks"
      testId={DETAILS_TEST_ID}
      viewTestId={`${DETAILS_TEST_ID}-view`}
    >
      {({ row }) => <RowStatusView section={healthCheckStatusSection(row)} />}
    </KindDetailsDrawer>
  );
}

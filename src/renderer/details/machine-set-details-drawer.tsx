/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a MachineSet of the third pull request of SPEC-0009 (SPEC-0009, "Pull requests", 3): the shell of
// `kind-details-drawer.tsx`, which shows from the row of the page alone the metadata of the host, the states of the
// address and the MachineSet that is not there any more, with the Status section that the tree of a Cluster shows for
// the same object: the health and what it rests on, how many of its Machines are available, the activities, the marks
// of freshness, the issues and the notes, with the lines of the read of the providers after them (SPEC-0006, P20), as
// the shell draws it. A MachineSet has no `Available` and no phase. The sections of SPEC-0009, "The details", come with
// the fifth pull request, with the stores that read a MachineSet of a namespace that the filter does not select (P13).

import { machineSetStatusSection } from "../../common/views/node-details";
import { MachineSet } from "../api/machine-set/machine-set-v1beta2";
import { KindDetailsDrawer, RowStatusView } from "./kind-details-drawer";

import type { MachineSetRow } from "../../common/views/context";
import type { KindDetailsDrawerProps } from "./kind-details-drawer";

const DETAILS_TEST_ID = "capi-machine-set-details";

// A MachineSet as the page read it: the object of the host and its row.
interface ShownMachineSet {
  readonly object: MachineSet;
  readonly row: MachineSetRow;
}

type MachineSetDetailsDrawerProps = Pick<
  KindDetailsDrawerProps<ShownMachineSet>,
  "address" | "state" | "close" | "focusName"
>;

export function MachineSetDetailsDrawer(props: MachineSetDetailsDrawerProps) {
  return (
    <KindDetailsDrawer
      {...props}
      kind={MachineSet.kind}
      noun="MachineSets"
      testId={DETAILS_TEST_ID}
      viewTestId={`${DETAILS_TEST_ID}-view`}
    >
      {({ row }) => <RowStatusView section={machineSetStatusSection(row)} />}
    </KindDetailsDrawer>
  );
}

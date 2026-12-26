/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a MachineDeployment (SPEC-0009, "The details", P7): a drawer over the list of its page, in the frame
// that the details of every kind share (`details-drawer.tsx`; SPEC-0004, P15), open while the parameter `details` of the
// page names a MachineDeployment (SPEC-0004, P6).
//
// Its content is the view of one MachineDeployment of `machine-deployment-details.tsx`, with the metadata of the host:
// from the reads of the page when the page reads the namespace of the object, and otherwise through stores of its own,
// so that a MachineDeployment opened by its address outside the namespaces of the filter shows as any other (P13). The
// view says the states that are not the happy one, an object that is not there any more among them, which keeps what it
// showed. A value of the parameter that is not `<namespace>/<name>` is said here, as written.

import { observer } from "mobx-react";
import { detailsAddressOf } from "../../common/views/details-address";
import { DetailsDrawer, drawerTitleOf, InvalidAddress } from "./details-drawer";
import { SourcedMachineDeploymentView } from "./machine-deployment-details";

import type { DetailsAddress } from "../../common/views/details-address";
import type { ViewHost } from "./cluster-details-v1beta2";
import type { MachineDeploymentSource } from "./machine-deployment-details";

const KIND = "MachineDeployment";

export interface MachineDeploymentDetailsDrawerProps {
  readonly address: DetailsAddress;
  // The reads of the page, which the details take when the page reads the namespace of the MachineDeployment.
  readonly page: MachineDeploymentSource;
  readonly host: ViewHost;
  // Clears the parameter of the page.
  readonly close: () => void;
  // Gives the focus to the name of a MachineDeployment in the list, by its address.
  readonly focusName: (address: string) => void;
}

export const MachineDeploymentDetailsDrawer = observer(
  ({ address, page, host, close, focusName }: MachineDeploymentDetailsDrawerProps) => (
    <DetailsDrawer
      testId="capi-machine-deployment-details"
      open={address.state !== "closed"}
      title={drawerTitleOf(address, KIND)}
      address={address.state === "cluster" ? detailsAddressOf(address.namespace, address.name) : undefined}
      close={close}
      focusName={focusName}
    >
      {address.state === "cluster" ? (
        <SourcedMachineDeploymentView
          page={page}
          namespace={address.namespace}
          name={address.name}
          host={host}
          metadata={true}
        />
      ) : address.state === "invalid" ? (
        <InvalidAddress kind={KIND} value={address.value} />
      ) : null}
    </DetailsDrawer>
  ),
);

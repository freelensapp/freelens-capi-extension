/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of the extension of a MachinePool (SPEC-0010, "The details"; SPEC-0004, P15), in the frame that the
// drawers of the kinds share (`details-drawer.tsx`), which the page of the MachinePools renders over its list, open
// while the parameter `details` of the page names a MachinePool (SPEC-0004, P6).
//
// Its content is the view of one MachinePool of `machine-pool-details.tsx`, with the metadata of the host: from the
// reads of the page when the page reads the namespace of the pool, and otherwise through stores of its own, so that a
// pool opened by its address outside the namespaces of the filter shows as any other (SPEC-0010, "The reads"). The view
// says the states that are not the happy one, a pool that is not there any more among them, which keeps what it showed.
// A value of the parameter that is not `<namespace>/<name>` is said here, as written.

import { observer } from "mobx-react";
import { detailsAddressOf } from "../../common/views/details-address";
import { DetailsDrawer, drawerTitleOf, InvalidAddress } from "./details-drawer";
import { SourcedMachinePoolView } from "./machine-pool-details";

import type { DetailsAddress } from "../../common/views/details-address";
import type { ViewHost } from "./cluster-details-v1beta2";
import type { MachinePoolSource } from "./machine-pool-details";

const KIND = "MachinePool";

export interface MachinePoolDetailsDrawerProps {
  readonly address: DetailsAddress;
  // The reads of the page, which the details take when the page reads the namespace of the MachinePool.
  readonly page: MachinePoolSource;
  readonly host: ViewHost;
  // Clears the parameter of the page.
  readonly close: () => void;
  // Gives the focus to the name of a MachinePool in the list, by its address.
  readonly focusName: (address: string) => void;
}

export const MachinePoolDetailsDrawer = observer(
  ({ address, page, host, close, focusName }: MachinePoolDetailsDrawerProps) => (
    <DetailsDrawer
      testId="capi-machine-pool-details"
      open={address.state !== "closed"}
      title={drawerTitleOf(address, KIND)}
      address={address.state === "cluster" ? detailsAddressOf(address.namespace, address.name) : undefined}
      close={close}
      focusName={focusName}
    >
      {address.state === "cluster" ? (
        <SourcedMachinePoolView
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

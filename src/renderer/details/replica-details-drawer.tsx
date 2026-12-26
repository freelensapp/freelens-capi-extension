/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a MachineDeployment or of a MachineSet (SPEC-0009, "The details", P7): a drawer over the list of its
// page, in the frame that the details of every kind share (`details-drawer.tsx`; SPEC-0004, P15), open while the
// parameter `details` of the page names an object (SPEC-0004, P6). The two drawers are one, and each kind gives it its
// name, its test id and its view.
//
// Its content is the view of one object of `replica-details.tsx`, with the metadata of the host: from the reads of the
// page when the page reads the namespace of the object, and otherwise through stores of its own, so that an object
// opened by its address outside the namespaces of the filter shows as any other (P13). The view says the states that are
// not the happy one, an object that is not there any more among them, which keeps what it showed. A value of the
// parameter that is not `<namespace>/<name>` is said here, as written.

import { observer } from "mobx-react";
import { detailsAddressOf } from "../../common/views/details-address";
import { DetailsDrawer, drawerTitleOf, InvalidAddress } from "./details-drawer";

import type { ComponentType } from "react";

import type { DetailsAddress } from "../../common/views/details-address";
import type { ViewHost } from "./cluster-details-v1beta2";
import type { ReplicaSource, SourcedReplicaViewProps } from "./replica-details";

// What a page gives the drawer of its kind.
export interface ReplicaDrawerProps<Source extends ReplicaSource> {
  readonly address: DetailsAddress;
  // The reads of the page, which the details take when the page reads the namespace of the object.
  readonly page: Source;
  readonly host: ViewHost;
  // Clears the parameter of the page.
  readonly close: () => void;
  // Gives the focus to the name of an object in the list, by its address.
  readonly focusName: (address: string) => void;
}

export interface ReplicaDetailsDrawerProps<Source extends ReplicaSource> extends ReplicaDrawerProps<Source> {
  readonly kind: string;
  // The test id of the drawer, from which that of its closing icon comes.
  readonly testId: string;
  readonly View: ComponentType<SourcedReplicaViewProps<Source>>;
}

export const ReplicaDetailsDrawer = observer(
  <Source extends ReplicaSource>({
    kind,
    testId,
    View,
    address,
    page,
    host,
    close,
    focusName,
  }: ReplicaDetailsDrawerProps<Source>) => (
    <DetailsDrawer
      testId={testId}
      open={address.state !== "closed"}
      title={drawerTitleOf(address, kind)}
      address={address.state === "cluster" ? detailsAddressOf(address.namespace, address.name) : undefined}
      close={close}
      focusName={focusName}
    >
      {address.state === "cluster" ? (
        <View page={page} namespace={address.namespace} name={address.name} host={host} metadata={true} />
      ) : address.state === "invalid" ? (
        <InvalidAddress kind={kind} value={address.value} />
      ) : null}
    </DetailsDrawer>
  ),
);

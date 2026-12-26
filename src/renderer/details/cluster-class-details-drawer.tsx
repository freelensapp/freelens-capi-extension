/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a ClusterClass in the extension (SPEC-0012, "The details of a ClusterClass"), in the frame of
// `details-drawer.tsx`: the `Drawer` of the host that the page of the ClusterClasses renders as a child, open while the
// parameter `details` of the page names a ClusterClass (SPEC-0004, P6).
//
// Its content is the view of one ClusterClass of `cluster-class-details.tsx`, with the metadata of the host, and with
// the events of the class around its sections (SPEC-0017, P1): from the reads of the page when the page reads the
// namespace of the class and follows every kind that it reads (SPEC-0004, P19, P34), and otherwise through stores of its
// own, so that a class opened by its address outside the namespaces of the filter, as the ClusterClass column of the
// page of the Clusters opens one, shows as any other (SPEC-0012, P9, P14). The view says the states that are not the
// happy one, a class that is not there any more among them, which keeps what it showed. A value of the parameter that is
// not `<namespace>/<name>` is said here, as written.

import { observer } from "mobx-react";
import { detailsAddressOf } from "../../common/views/details-address";
import { SourcedClusterClassView } from "./cluster-class-details";
import { DetailsDrawer, drawerTitleOf, InvalidAddress } from "./details-drawer";

import type { DetailsAddress } from "../../common/views/details-address";
import type { ClusterClassSource } from "./cluster-class-details";
import type { ViewHost } from "./cluster-details-v1beta2";

const KIND = "ClusterClass";

export interface ClusterClassDetailsDrawerProps {
  readonly address: DetailsAddress;
  // The reads of the page, which the details take when the page reads the namespace of the ClusterClass and follows
  // every kind that it reads.
  readonly page: ClusterClassSource;
  readonly host: ViewHost;
  // Clears the parameter of the page.
  readonly close: () => void;
  // Gives the focus to the name of a ClusterClass in the list, by its address.
  readonly focusName: (address: string) => void;
}

export const ClusterClassDetailsDrawer = observer(
  ({ address, page, host, close, focusName }: ClusterClassDetailsDrawerProps) => (
    <DetailsDrawer
      testId="capi-cluster-class-details"
      open={address.state !== "closed"}
      title={drawerTitleOf(address, KIND)}
      address={address.state === "cluster" ? detailsAddressOf(address.namespace, address.name) : undefined}
      close={close}
      focusName={focusName}
    >
      {address.state === "cluster" ? (
        <SourcedClusterClassView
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

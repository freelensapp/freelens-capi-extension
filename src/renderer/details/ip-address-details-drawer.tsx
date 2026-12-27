/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of an IPAddressClaim or of an IPAddress over the list of the page of the IP addresses (SPEC-0015, P1,
// P7): one drawer for the two, whose address says the kind, with the view of one object of `ip-address-details.tsx`
// from the reads of the page. Its frame is that of every kind (`details-drawer.tsx`).

import { observer } from "mobx-react";
import { detailsAddressOf, ipAddressDetailsAddressOf } from "../../common/views/details-address";
import { IP_ADDRESS_WORDS } from "../../common/views/words";
import styles from "./cluster-details.module.scss";
import { DetailsDrawer } from "./details-drawer";
import { SourcedIPAddressClaimView, SourcedIPAddressView } from "./ip-address-details";

import type { IPAddressesAddress } from "../../common/views/details-address";
import type { ViewHost } from "./cluster-details-v1beta2";
import type { IPAddressSource } from "./ip-address-details";

export interface IPAddressDetailsDrawerProps {
  readonly address: IPAddressesAddress;
  // The reads of the page, which the details take when the page reads the namespace of the object.
  readonly page: IPAddressSource;
  readonly host: ViewHost;
  // Clears the parameter of the page.
  readonly close: () => void;
  // Gives the focus back to what opened the details, a name, an address of the list or an entry of the notice, by the
  // value of the parameter.
  readonly focusName: (address: string) => void;
}

// The title of the details: the kind and the name of the object, or the kind of the rows for a value that names none.
function titleOf(address: IPAddressesAddress): string {
  if (address.state === "object") return `${address.kind}: ${address.name}`;
  return address.state === "invalid" ? "IPAddressClaim" : "";
}

// The value of the parameter of the page for the object that the address names; none for a value that names none.
function valueOf(address: IPAddressesAddress): string | undefined {
  if (address.state !== "object") return undefined;

  const { kind, namespace, name } = address;

  return kind === "IPAddress" ? ipAddressDetailsAddressOf(namespace, name) : detailsAddressOf(namespace, name);
}

export const IPAddressDetailsDrawer = observer(
  ({ address, page, host, close, focusName }: IPAddressDetailsDrawerProps) => {
    const View =
      address.state === "object" && address.kind === "IPAddress" ? SourcedIPAddressView : SourcedIPAddressClaimView;

    return (
      <DetailsDrawer
        testId="capi-ip-address-claim-details"
        open={address.state !== "closed"}
        title={titleOf(address)}
        address={valueOf(address)}
        close={close}
        focusName={focusName}
      >
        {address.state === "object" ? (
          <View page={page} namespace={address.namespace} name={address.name} host={host} metadata={true} />
        ) : address.state === "invalid" ? (
          <div className={styles.state} role="status" data-testid="capi-details-invalid">
            {IP_ADDRESS_WORDS.addressInvalid(address.value)}
          </div>
        ) : null}
      </DetailsDrawer>
    );
  },
);

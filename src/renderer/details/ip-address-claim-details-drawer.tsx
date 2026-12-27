/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of an IPAddressClaim of the second pull request of SPEC-0015 (SPEC-0015, "Pull requests", 2): the shell of
// `kind-details-drawer.tsx`, which shows from the row of the page alone the metadata of the host, the states of the
// address, the events and the claim that is not there any more, with the Status section that the tree of a Cluster shows
// for the same object, the names in its messages as text. The sections of P7 and their links come with the third pull
// request.

import { ipAddressClaimStatusSection } from "../../common/views/node-details";
import { IPAddressClaim } from "../api/ip-address-claim/ip-address-claim-v1beta2";
import { KindDetailsDrawer, kindDrawerStateOf, RowStatusView } from "./kind-details-drawer";

import type { IPAddressClaimRow } from "../../common/views/context";
import type { KindDetailsDrawerProps, KindDrawerState } from "./kind-details-drawer";

const DETAILS_TEST_ID = "capi-ip-address-claim-details";

// A claim as the page read it: the object of the host and its row.
export interface ShownIPAddressClaim {
  readonly object: IPAddressClaim;
  readonly row: IPAddressClaimRow;
}

// What the drawer shows for the address of the page, as the shell gives it to every kind.
export type IPAddressClaimDrawerState = KindDrawerState<ShownIPAddressClaim>;

export const ipAddressClaimDrawerStateOf = kindDrawerStateOf<ShownIPAddressClaim>;

export type IPAddressClaimDetailsDrawerProps = Pick<
  KindDetailsDrawerProps<ShownIPAddressClaim>,
  "address" | "state" | "close" | "focusName"
> & {
  // The way to the details of a provider, for the cause Controller not available (SPEC-0016, P14).
  readonly openProvider: (label: string) => void;
};

export function IPAddressClaimDetailsDrawer({ openProvider, ...props }: IPAddressClaimDetailsDrawerProps) {
  return (
    <KindDetailsDrawer
      {...props}
      kind={IPAddressClaim.kind}
      noun="IPAddressClaims"
      testId={DETAILS_TEST_ID}
      viewTestId={`${DETAILS_TEST_ID}-view`}
    >
      {({ row }) => <RowStatusView section={ipAddressClaimStatusSection(row)} openProvider={openProvider} />}
    </KindDetailsDrawer>
  );
}

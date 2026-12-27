/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a ClusterResourceSet of the second pull request of SPEC-0014 ("Pull requests", 2): the shell of
// `kind-details-drawer.tsx`, which shows from the row of the page alone the metadata of the host, the states of the
// address, the events and the set that is not there any more, with the Status section and the Conditions, the names in
// its messages as text. The sections Selection, Clusters and Resources (P5, P7, P8) and the links come with the third
// pull request.

import { conditionViews } from "../../common/views/cluster-details";
import { clusterResourceSetStatusSection } from "../../common/views/node-details";
import { ClusterResourceSet } from "../api/cluster-resource-set/cluster-resource-set-v1beta2";
import { ConditionsView } from "./cluster-details-v1beta2";
import { KindDetailsDrawer, kindDrawerStateOf, NO_LINKS, RowStatusView } from "./kind-details-drawer";

import type { ClusterResourceSetRow } from "../../common/views/context";
import type { KindDetailsDrawerProps, KindDrawerState } from "./kind-details-drawer";

const DETAILS_TEST_ID = "capi-cluster-resource-set-details";

// A ClusterResourceSet as the page read it: the object of the host and its row.
export interface ShownClusterResourceSet {
  readonly object: ClusterResourceSet;
  readonly row: ClusterResourceSetRow;
}

// What the drawer shows for the address of the page, as the shell gives it to every kind.
export type ClusterResourceSetDrawerState = KindDrawerState<ShownClusterResourceSet>;

export const clusterResourceSetDrawerStateOf = kindDrawerStateOf<ShownClusterResourceSet>;

export type ClusterResourceSetDetailsDrawerProps = Pick<
  KindDetailsDrawerProps<ShownClusterResourceSet>,
  "address" | "state" | "close" | "focusName"
> & {
  // The way to the details of a provider, for the cause Controller not available (SPEC-0016, P14).
  readonly openProvider: (label: string) => void;
};

// The sections of a set between its metadata and its events, the whole of what the third pull request replaces: the
// Status section, then the Conditions, which a set with none, or whose conditions could not be read, does not have.
function ClusterResourceSetSections({
  row,
  openProvider,
}: {
  row: ClusterResourceSetRow;
  openProvider: (label: string) => void;
}) {
  const conditions = conditionViews(row.conditions);

  return (
    <>
      <RowStatusView section={clusterResourceSetStatusSection(row)} openProvider={openProvider} />
      {conditions === undefined ? null : <ConditionsView conditions={conditions} links={NO_LINKS} />}
    </>
  );
}

export function ClusterResourceSetDetailsDrawer({ openProvider, ...props }: ClusterResourceSetDetailsDrawerProps) {
  return (
    <KindDetailsDrawer
      {...props}
      kind={ClusterResourceSet.kind}
      noun="ClusterResourceSets"
      testId={DETAILS_TEST_ID}
      viewTestId={`${DETAILS_TEST_ID}-view`}
    >
      {({ row }) => <ClusterResourceSetSections row={row} openProvider={openProvider} />}
    </KindDetailsDrawer>
  );
}

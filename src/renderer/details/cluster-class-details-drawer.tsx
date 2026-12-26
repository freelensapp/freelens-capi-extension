/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a ClusterClass of the second pull request of SPEC-0012 (SPEC-0012, "Pull requests", 2): the shell of
// `kind-details-drawer.tsx`, which shows from the row of the page alone the metadata of the host, the states of the
// address and the ClusterClass that is not there any more, with its Status section: the health, what it rests on and
// the source of its tone, the activities, the marks of freshness, the condition `VariablesReady` with its message
// nested, the issues and the notes, with the lines of the read of the providers after them (SPEC-0006, P20), and with
// the events of the class, which the shell reads and draws for every kind that it holds (SPEC-0017, P1). The sections of
// SPEC-0012, "The details of a ClusterClass", come with the third pull request, with the stores that read a class of a
// namespace that the filter does not select (P14).

import { clusterClassStatusSection } from "../../common/views/node-details";
import { providersLines } from "../../common/views/providers";
import { readOnceAt } from "../../common/views/read-state";
import { ClusterClass } from "../api/cluster-class/cluster-class-v1beta2";
import { providersObjects } from "../reads/providers-read";
import { KindDetailsDrawer, kindDrawerStateOf } from "./kind-details-drawer";
import { NodeStatusView } from "./node-status";

import type { ClusterClassRow } from "../../common/views/context";
import type { MessageLinks } from "./cluster-details-v1beta2";
import type { KindDetailsDrawerProps, KindDrawerState } from "./kind-details-drawer";

const DETAILS_TEST_ID = "capi-cluster-class-details";

// A ClusterClass as the page read it: the object of the host and its row.
export interface ShownClusterClass {
  readonly object: ClusterClass;
  readonly row: ClusterClassRow;
}

// What the drawer shows for the address of the page, and its props, as the shell gives them to every kind.
export type ClusterClassDrawerState = KindDrawerState<ShownClusterClass>;

export const clusterClassDrawerStateOf = kindDrawerStateOf<ShownClusterClass>;

export type ClusterClassDetailsDrawerProps = Pick<
  KindDetailsDrawerProps<ShownClusterClass>,
  "address" | "state" | "close" | "focusName"
>;

// The messages of the details of this pull request open nothing: a name in them is text.
const NO_LINKS: MessageLinks = {
  target: () => ({ form: "text" }),
  openCluster: () => undefined,
  openNode: () => undefined,
};

export function ClusterClassDetailsDrawer(props: ClusterClassDetailsDrawerProps) {
  return (
    <KindDetailsDrawer
      {...props}
      kind={ClusterClass.kind}
      noun="ClusterClasses"
      testId={DETAILS_TEST_ID}
      viewTestId={`${DETAILS_TEST_ID}-view`}
    >
      {({ row }) => {
        // The read of the providers, which the page holds (SPEC-0006, P20).
        const providers = providersObjects();

        return (
          <NodeStatusView
            status={clusterClassStatusSection(row)}
            links={NO_LINKS}
            providers={{ lines: providersLines(providers), readOnce: readOnceAt(providers) }}
            testId="capi-details-section-status"
          />
        );
      }}
    </KindDetailsDrawer>
  );
}

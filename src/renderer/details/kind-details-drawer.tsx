/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The shell of the details of an object that its page shows from the row of its list alone, for a kind that has no view
// of its own, or whose whole details are not there yet: the MachineHealthChecks, until the third pull request of their
// spec (SPEC-0013, "Pull requests", 2, 3), and the IPAddressClaims, until the third of theirs (SPEC-0015, "Pull
// requests", 2, 3), in the frame that the drawers of the kinds share (`details-drawer.tsx`). It holds what the address
// shows, the words of each state and the metadata of the host, with the owners as text (SPEC-0004, P32), and the events
// of the object, under the line of the newest Warning and after every other section (SPEC-0017, P1, P4). The sections of
// the kind are its children, a function of what the page showed of the object; the Status section, drawn from the row,
// is `RowStatusView`.
//
// An object of a namespace that the filter does not select is said so, and nothing is read for it. An object that is
// not there any more keeps what it showed, with a line that says so, until the details close (SPEC-0009, "The states
// that are not the happy one").

import { observer } from "mobx-react";
import { useRef } from "react";
import { detailsAddressOf } from "../../common/views/details-address";
import { providersLines } from "../../common/views/providers";
import { namespaceRead, readOnceAt } from "../../common/views/read-state";
import { providersObjects } from "../reads/providers-read";
import styles from "./cluster-details.module.scss";
import { Pending } from "./cluster-details-v1beta2";
import { DetailsDrawer, drawerTitleOf, InvalidAddress } from "./details-drawer";
import { ObjectEvents } from "./events-section";
import { NodeStatusView } from "./node-status";
import { MetadataView } from "./reference-sections";

import type { Renderer } from "@freelensapp/extensions";

import type { ReactNode } from "react";

import type { KubeObjectData } from "../../common/status/index";
import type { DetailsAddress } from "../../common/views/details-address";
import type { NodeStatusSection } from "../../common/views/node-details";
import type { ReadsState } from "../../common/views/read-state";
import type { MessageLinks } from "./cluster-details-v1beta2";

type HostObject = Renderer.K8sApi.KubeObject;

// What the drawer shows for the address of the page (SPEC-0004, P6): nothing, an address that names no object as
// written, the spinner while the objects of the namespace load, a namespace that the filter does not select, a
// namespace held back after a read that failed (SPEC-0004, P25), an object not found in its namespace, which was read,
// or the object, with what the page showed of it.
export type KindDrawerState<Shown> =
  | { readonly state: "closed" }
  | { readonly state: "invalid"; readonly value: string }
  | { readonly state: "pending" }
  | { readonly state: "outside"; readonly namespace: string }
  | { readonly state: "held"; readonly namespace: string }
  | { readonly state: "not-found"; readonly namespace: string; readonly name: string }
  | { readonly state: "shown"; readonly shown: Shown };

export function kindDrawerStateOf<Shown>(
  address: DetailsAddress,
  reads: ReadsState,
  // The key of the reads of the store of the kind.
  key: string,
  // The object of a namespace and a name among those that the page read, with what the page shows of it.
  lookup: (namespace: string, name: string) => Shown | undefined,
): KindDrawerState<Shown> {
  if (address.state === "closed") return { state: "closed" };
  if (address.state === "invalid") return { state: "invalid", value: address.value };

  const { namespace, name } = address;
  const shown = lookup(namespace, name);

  if (shown !== undefined) return { state: "shown", shown };

  const read = namespaceRead(reads, key, namespace).state;

  if (read === "outside") return { state: "outside", namespace };
  if (read === "held") return { state: "held", namespace };
  if (read === "read") return { state: "not-found", namespace, name };
  return { state: "pending" };
}

// The words of a state that shows no object, in the kind and its plural.
function StateWords({
  state,
  kind,
  noun,
}: {
  state: Exclude<KindDrawerState<unknown>, { state: "closed" | "shown" }>;
  kind: string;
  noun: string;
}) {
  switch (state.state) {
    case "invalid":
      return <InvalidAddress kind={kind} value={state.value} />;
    case "pending":
      return <Pending />;
    case "outside":
      return (
        <div className={styles.state} role="status" data-testid="capi-details-outside">
          {`The namespace ${state.namespace} is not selected in the namespace filter, so the page has not read it.`}
        </div>
      );
    case "held":
      return (
        <div className={styles.state} role="status" data-testid="capi-details-not-read">
          {`The ${noun} of the namespace ${state.namespace} could not be read, and are held back until a load of them ends well.`}
        </div>
      );
    case "not-found":
      return (
        <div className={styles.state} role="status" data-testid="capi-details-not-found">
          {`No ${kind} ${detailsAddressOf(state.namespace, state.name)} is in the namespace ${state.namespace}, which was read.`}
        </div>
      );
  }
}

// The names in the messages of details that have no links yet open nothing: each is text. The links come with the
// sections of each kind (SPEC-0009, P11), and for a control plane of another provider, whose drawer takes these too,
// with the seventh pull request of its spec (SPEC-0011, P14, "Pull requests"). The details of a ClusterClass take them
// to stay, since what a class names opens from its rows (SPEC-0012, P8), and so does a message in the tooltip of a cell,
// which holds no control (SPEC-0011, P10).
export const NO_LINKS: MessageLinks = {
  target: () => ({ form: "text" }),
  openCluster: () => undefined,
  openNode: () => undefined,
};

// The Status section of an object from its row, with the lines of the read of the providers, which the page holds
// (SPEC-0006, P20): that of a kind of this shell, of a control plane of another provider, whose drawer is
// `control-plane-details-drawer.tsx`, and of an object of the operator, in the drawer of its provider,
// `provider-details-drawer.tsx`.
export const RowStatusView = observer(({ section }: { section: NodeStatusSection }) => {
  const providers = providersObjects();

  return (
    <NodeStatusView
      status={section}
      links={NO_LINKS}
      providers={{ lines: providersLines(providers), readOnce: readOnceAt(providers) }}
      testId="capi-details-section-status"
    />
  );
});

// The sections of the kind, made as React renders them inside the error boundary of the details, and not as the drawer
// renders: an error in the making of them leaves the list too.
const Sections = observer(<Shown,>({ shown, children }: { shown: Shown; children: (shown: Shown) => ReactNode }) => (
  <>{children(shown)}</>
));

export interface KindDetailsDrawerProps<Shown extends { readonly object: HostObject }> {
  // The kind, as the project writes it, which the title and the words name, and its plural.
  readonly kind: string;
  readonly noun: string;
  // The test id of the drawer, from which that of its closing icon comes, and that of its content.
  readonly testId: string;
  readonly viewTestId: string;
  readonly address: DetailsAddress;
  readonly state: KindDrawerState<Shown>;
  // Clears the parameter of the page.
  readonly close: () => void;
  // Gives the focus to the name of an object in the list, by its address.
  readonly focusName: (address: string) => void;
  // The sections of the kind, after the metadata, from what the page showed of the object.
  readonly children: (shown: Shown) => ReactNode;
}

export const KindDetailsDrawer = observer(
  <Shown extends { readonly object: HostObject }>({
    kind,
    noun,
    testId,
    viewTestId,
    address,
    state,
    close,
    focusName,
    children,
  }: KindDetailsDrawerProps<Shown>) => {
    const key = address.state === "cluster" ? detailsAddressOf(address.namespace, address.name) : undefined;
    // The last object shown, kept while the details stay open on its address, for one that is not there any more.
    const kept = useRef<{ readonly key: string; readonly shown: Shown } | undefined>(undefined);

    if (state.state === "shown" && key !== undefined) kept.current = { key, shown: state.shown };
    if (key === undefined || kept.current?.key !== key) kept.current = undefined;

    // An object that is not there any more keeps what it showed.
    const view =
      state.state === "shown"
        ? { shown: state.shown, gone: false }
        : state.state === "not-found" && kept.current !== undefined
          ? { shown: kept.current.shown, gone: true }
          : undefined;

    return (
      <DetailsDrawer
        testId={testId}
        open={address.state !== "closed"}
        title={drawerTitleOf(address, kind)}
        address={key}
        close={close}
        focusName={focusName}
      >
        {view !== undefined ? (
          <div className={styles.details} data-testid={viewTestId}>
            <ObjectEvents object={view.shown.object as unknown as KubeObjectData}>
              {view.gone ? (
                <div className={styles.state} role="status" data-testid="capi-details-gone">
                  {`This ${kind} is not there any more: what it showed is kept until the details close.`}
                </div>
              ) : null}
              <MetadataView object={view.shown.object} />
              <Sections shown={view.shown}>{children}</Sections>
            </ObjectEvents>
          </div>
        ) : state.state === "closed" || state.state === "shown" ? null : (
          <StateWords state={state} kind={kind} noun={noun} />
        )}
      </DetailsDrawer>
    );
  },
);

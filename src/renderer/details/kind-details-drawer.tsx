/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The shell of the details of an object that its page shows from the row of its list alone, in one place for the
// MachineDeployments (SPEC-0009, "Pull requests", 2) and the MachinePools (SPEC-0010, "Pull requests", 1): the `Drawer`
// of the host, which the page renders over its list, open while the parameter `details` of the page names an object
// (SPEC-0004, P6). It holds what the address shows, the title, the words of each state, the metadata of the host, with
// the owners as text and the namespace as the namespace badge (SPEC-0004, P32), and the focus that closing gives back.
// The sections of the kind are its children, a function of what the page showed of the object.
//
// An object of a namespace that the filter does not select is said so, and nothing is read for it. An object that is
// not there any more keeps what it showed, with a line that says so, until the details close (SPEC-0009, SPEC-0010,
// "The states that are not the happy one").
//
// Its title, "<kind>: <name>", the copy of the name, its width and its closing are those of the host: it closes on its
// icon, on Escape, through a listener on the window, and on a click anywhere outside every drawer, which a click on a
// row does not reach, since the row stops the click as it handles it. The content renders inside an error boundary of
// its own, keyed by the address of the object, so that an error in the details leaves the list. Closing them by their
// icon or by Escape gives the focus back to the name of the object in the list, and a click outside only while the
// focus is still in the details or on the body of the page (SPEC-0004, P15); the rules are those of `drawer-focus.ts`,
// which the drawers of the extension share.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useRef } from "react";
import { annotationsOf } from "../../common/views/annotations";
import { detailsAddressOf } from "../../common/views/details-address";
import { namespaceRead } from "../../common/views/read-state";
import { ErrorBoundary } from "../components/error-boundary";
import styles from "./cluster-details.module.scss";
import { AnnotationsRow, HostMeta, Pending } from "./cluster-details-v1beta2";
import { focusBackLater, useDrawerClose } from "./drawer-focus";

import type { ReactNode } from "react";

import type { KubeObjectData } from "../../common/status/index";
import type { DetailsAddress } from "../../common/views/details-address";
import type { ReadsState } from "../../common/views/read-state";

const {
  Component: { Drawer, DrawerItem, NamespaceSelectBadge },
} = Renderer;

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

// The metadata of the host, with the namespace as its badge, the owners as text, each where the host puts it
// (SPEC-0004, P32), and the annotations in a row of their own, after the labels (SPEC-0005, P20).
export function KindMetadataView({ object }: { object: HostObject }) {
  const owners = object.getOwnerRefs();
  const namespace = object.getNs();

  return (
    <div data-testid="capi-details-section-metadata">
      <HostMeta object={object} shown={["creationTimestamp", "deletionTimestamp", "name"]} />
      {namespace === undefined ? null : (
        <DrawerItem name="Namespace" data-testid="capi-details-namespace">
          <NamespaceSelectBadge namespace={namespace} />
        </DrawerItem>
      )}
      <HostMeta object={object} shown={["labels"]} />
      <AnnotationsRow annotations={annotationsOf(object as unknown as KubeObjectData)} />
      <HostMeta object={object} shown={["finalizers"]} />
      {owners.length === 0 ? null : (
        <DrawerItem name="Controlled By" data-testid="capi-details-owners">
          {owners.map((owner) => (
            <p key={`${owner.kind}/${owner.name}`}>{`${owner.kind} ${owner.name}`}</p>
          ))}
        </DrawerItem>
      )}
      <HostMeta object={object} shown={["managedFields"]} />
    </div>
  );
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
      return (
        <div className={styles.state} role="status" data-testid="capi-details-invalid">
          {`The address names no ${kind}: the value of details is "${state.value}", which is not <namespace>/<name>.`}
        </div>
      );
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

function titleOf(address: DetailsAddress, kind: string): string {
  if (address.state === "cluster") return `${kind}: ${address.name}`;
  return address.state === "invalid" ? kind : "";
}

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
  readonly extension: Renderer.LensExtension;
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
    extension,
    close,
    focusName,
    children,
  }: KindDetailsDrawerProps<Shown>) => {
    const open = address.state !== "closed";
    const key = address.state === "cluster" ? detailsAddressOf(address.namespace, address.name) : undefined;
    // The last object shown, kept while the details stay open on its address, for one that is not there any more.
    const kept = useRef<{ readonly key: string; readonly shown: Shown } | undefined>(undefined);
    // What cancels the focus still to give back, once the details of the host have closed too (SPEC-0028, P17).
    const again = useRef<(() => void) | undefined>(undefined);

    if (state.state === "shown" && key !== undefined) kept.current = { key, shown: state.shown };
    if (key === undefined || kept.current?.key !== key) kept.current = undefined;

    useEffect(() => () => again.current?.(), []);

    const onClose = useDrawerClose(open, testId, ({ back, outside }) => {
      close();
      if (!back || address.state !== "cluster") return;

      const name = detailsAddressOf(address.namespace, address.name);

      focusName(name);
      // After a click outside the name takes the focus once, as the details close.
      if (outside) return;
      again.current?.();
      again.current = focusBackLater(() => focusName(name));
    });

    // An object that is not there any more keeps what it showed.
    const view =
      state.state === "shown"
        ? { shown: state.shown, gone: false }
        : state.state === "not-found" && kept.current !== undefined
          ? { shown: kept.current.shown, gone: true }
          : undefined;

    return (
      <Drawer
        open={open}
        title={titleOf(address, kind)}
        onClose={onClose}
        data-testid={testId}
        testIdForClose={`${testId}-close`}
      >
        {view !== undefined && key !== undefined ? (
          <ErrorBoundary extension={extension} resetKey={key}>
            <div className={styles.details} data-testid={viewTestId}>
              {view.gone ? (
                <div className={styles.state} role="status" data-testid="capi-details-gone">
                  {`This ${kind} is not there any more: what it showed is kept until the details close.`}
                </div>
              ) : null}
              <KindMetadataView object={view.shown.object} />
              <Sections shown={view.shown}>{children}</Sections>
            </div>
          </ErrorBoundary>
        ) : state.state === "closed" || state.state === "shown" ? null : (
          <StateWords state={state} kind={kind} noun={noun} />
        )}
      </Drawer>
    );
  },
);

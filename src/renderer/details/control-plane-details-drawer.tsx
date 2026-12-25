/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a control plane of the first pull request of SPEC-0011 (SPEC-0011, "Pull requests", 1): the `Drawer`
// of the host, which the page of the control planes renders over its list, open while the parameter `details` of the
// page names a control plane, `<group>/<Kind>/<namespace>/<name>` (P7). It shows, from the row of the page alone, the
// metadata of the host, with the owners as text, and the Status section, the one that a node of the tree and a Machine
// share (`node-status.tsx`), so that the later pull requests, which bring the sections of "The details of a
// KubeadmControlPlane" and those of a control plane of another provider (P14), add to this body and keep its shell.
//
// A value that opens no control plane says which of the cases of P7 it is: a value of another form, for which nothing
// is read; a kind of another provider, a KubeadmControlPlaneTemplate until its own pull request among them, that no
// Cluster of its namespace, which was read, names as its control plane, since the reference of a Cluster alone tells
// that kind (P1), or a kind of Cluster API that a Cluster names and that is no control plane, which the page does not
// read ("Notes and deviations"); and an object that is not there. What the page has not read is none of these: a
// namespace that the filter does not select, for which nothing is read until the sixth pull request; a read that is
// held back; a kind that the cluster does not serve; and a definition that could not be read. A control plane that is
// not there any more, or that no Cluster names any more, keeps what it showed, with a line that says so, until the
// details close (SPEC-0011, "The states that are not the happy one", "Notes and deviations").
//
// Its title, "<Kind>: <name>" (P6), the copy of the name, its width and its closing are those of the host: it closes
// on its icon, on Escape, through a listener on the window, and on a click anywhere outside every drawer, which a click
// on a row does not reach, since the row stops the click as it handles it. The content renders inside an error boundary
// of its own, keyed by the address of the control plane, so that an error in the details leaves the list. Closing them
// by their icon or by Escape gives the focus back to the name of the control plane in the list, and a click outside
// only while the focus is still in the details or on the body of the page (SPEC-0004, P15); the rules are those of
// `drawer-focus.ts`, which the drawers of the extension share.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useRef } from "react";
import { UNREAD_WORDS } from "../../common/views/cluster-details";
import { objectAddressOf } from "../../common/views/details-address";
import { controlPlaneStatusSection } from "../../common/views/node-details";
import { providersLines } from "../../common/views/providers";
import { isLoaded, namespaceRead, readOnceAt } from "../../common/views/read-state";
import { isKubeadmControlPlane } from "../../common/views/references";
import { KubeadmControlPlane } from "../api/kubeadm-control-plane/kubeadm-control-plane-v1beta2";
import { storeKey } from "../reads/page-reads";
import { providersObjects } from "../reads/providers-read";
import styles from "./cluster-details.module.scss";
import { Pending } from "./cluster-details-v1beta2";
import { focusBackLater, useDrawerClose } from "./drawer-focus";
import { MetadataView } from "./host-metadata";
import { NodeStatusView } from "./node-status";

import type { Availability } from "../../common/views/availability";
import type { ContextIndex, ControlPlaneRow } from "../../common/views/context";
import type { ObjectAddress } from "../../common/views/details-address";
import type { ControlPlanePageKinds, ReadKind } from "../reads/page-stores";
import type { MessageLinks } from "./cluster-details-v1beta2";

const {
  Component: { Drawer, ErrorBoundary },
} = Renderer;

const DETAILS_TEST_ID = "capi-control-plane-details";

// A control plane as the page read it: the object of the host and its row.
export interface ShownControlPlane {
  readonly object: Renderer.K8sApi.KubeObject;
  readonly row: ControlPlaneRow;
}

type AddressOfObject = Extract<ObjectAddress, { state: "object" }>;

// What the drawer shows for the address of the page (P7): nothing; a value of another form, as written; the spinner
// while what tells the rest loads; a namespace that the filter does not select; the Clusters, or the objects of the
// kind, held back after a read that failed (SPEC-0004, P25); a KubeadmControlPlane in a cluster that serves none at
// `v1beta2`; an object of another kind that no Cluster names as its control plane; one that a Cluster names and that is
// of a kind of Cluster API which is none; one whose kind could not be read, with why and the message of the answer; an
// object that is not there; or the control plane with its row.
export type ControlPlaneDrawerState =
  | { readonly state: "closed" }
  | { readonly state: "invalid"; readonly value: string }
  | { readonly state: "pending" }
  | { readonly state: "outside"; readonly namespace: string }
  | { readonly state: "held"; readonly of: ReadKind; readonly namespace: string }
  | { readonly state: "not-served" }
  | { readonly state: "unnamed"; readonly address: AddressOfObject }
  | { readonly state: "no-control-plane"; readonly address: AddressOfObject }
  | {
      readonly state: "unread";
      readonly address: AddressOfObject;
      readonly reason: keyof typeof UNREAD_WORDS;
      readonly message: string | undefined;
    }
  | { readonly state: "not-found"; readonly address: AddressOfObject }
  | ({ readonly state: "control-plane" } & ShownControlPlane);

// What the page read, as the state of the drawer takes it: its kinds, whether the cluster serves the
// KubeadmControlPlanes, and the indexes of the context, with the reads and with the Clusters by the control plane that
// each names.
export interface ControlPlanePageReads {
  readonly kinds: Pick<ControlPlanePageKinds, "clusters" | "controlPlanes">;
  readonly kubeadm: Availability;
  readonly index: ContextIndex;
}

// Why the page shows no object of a kind that it reads in a namespace: still loading, not selected in the filter, or
// held back; undefined for a namespace that it read. A load that fails in one namespace holds the kind back in every
// namespace of the load, and empties those whose list failed alone, and the reload of a watch that fails empties none,
// so an object of the kind in the store proves that its namespace was read (SPEC-0004, P25, "Notes and deviations"),
// while the page counts that namespace as loaded, as it does for the rows: the store keeps the objects of a namespace
// that the filter drops too, over which the hold lasts until the next load of the kind ends. A kind with no store has
// nothing to read.
function notReadYet(index: ContextIndex, kind: ReadKind, namespace: string): ControlPlaneDrawerState | undefined {
  if (kind.store === undefined) return undefined;

  const { reads } = index.objects;
  const key = storeKey(kind.store);
  const read = namespaceRead(reads, key, namespace).state;

  if (read === "outside") return { state: "outside", namespace };
  if (read === "held") {
    const proven = isLoaded(reads, key, namespace) && kind.store.items.some((item) => item.getNs() === namespace);

    return proven ? undefined : { state: "held", of: kind, namespace };
  }
  return read === "read" ? undefined : { state: "pending" };
}

export function controlPlaneDrawerStateOf(
  address: ObjectAddress,
  { kinds, kubeadm, index }: ControlPlanePageReads,
  // The control plane of an address among the rows of the page.
  lookup: (address: string) => ShownControlPlane | undefined,
): ControlPlaneDrawerState {
  if (address.state !== "object") return address;

  const shown = lookup(objectAddressOf(address));

  if (shown !== undefined) return { state: "control-plane", ...shown };

  const { group, kind, namespace, name } = address;
  const id = `${group}/${kind}`;
  const ofKind = kinds.controlPlanes.get(id);

  if (isKubeadmControlPlane(group, kind)) {
    if (ofKind?.store === undefined) {
      // The host registers the store of an API with the API: until then, it is still checking (SPEC-0004, P20).
      return { state: kubeadm.state === "not-installed" || kubeadm.state === "older" ? "not-served" : "pending" };
    }
    return notReadYet(index, ofKind, namespace) ?? { state: "not-found", address };
  }

  // The reference of a Cluster alone tells the kind of another provider as that of a control plane, so the Clusters of
  // the namespace answer first (P7): one that names it, among those that make the rows (P1), else, once they were read,
  // that none does.
  if (index.clustersByControlPlane.get(id)?.has(`${namespace}/${name}`) !== true) {
    return notReadYet(index, kinds.clusters, namespace) ?? { state: "unnamed", address };
  }
  // The page reads every kind that a Cluster names but those of Cluster API that are no control plane.
  if (ofKind === undefined) return { state: "no-control-plane", address };

  const { resolution, store } = ofKind;

  if (resolution.state === "pending") return { state: "pending" };
  if (resolution.state === "unresolved") {
    return { state: "unread", address, reason: resolution.reason, message: resolution.failure?.message };
  }
  if (store === undefined) return { state: "unread", address, reason: "version-not-served", message: undefined };
  return notReadYet(index, ofKind, namespace) ?? { state: "not-found", address };
}

export interface ControlPlaneDetailsDrawerProps {
  readonly address: ObjectAddress;
  readonly state: ControlPlaneDrawerState;
  // Clears the parameter of the page.
  readonly close: () => void;
  // Gives the focus to the name of a control plane in the list, by its address.
  readonly focusName: (address: string) => void;
}

function titleOf(address: ObjectAddress): string {
  if (address.state === "object") return `${address.kind}: ${address.name}`;
  return address.state === "invalid" ? "Control plane" : "";
}

// The messages of the details of this pull request open nothing: a name in them is text (the links come with the
// fourth pull request, SPEC-0011, "Pull requests").
const NO_LINKS: MessageLinks = {
  target: () => ({ form: "text" }),
  openCluster: () => undefined,
  openNode: () => undefined,
};

// The Status section of a control plane, from its row, with what its health needs of the read of the providers
// (SPEC-0006, P20), as the details of a Machine show theirs.
const StatusSectionView = observer(({ row }: { row: ControlPlaneRow }) => {
  const providers = providersObjects();

  return (
    <NodeStatusView
      status={controlPlaneStatusSection(row)}
      links={NO_LINKS}
      providers={{ lines: providersLines(providers), readOnce: readOnceAt(providers) }}
      testId="capi-details-section-status"
    />
  );
});

// The words of a state with no control plane, with the test id of each. Of the sentences on an address that names none,
// three are those of P7, as the spec writes them; the fourth, on a kind of Cluster API that a Cluster names and that is
// none, is that of its "Notes and deviations".
function wordsOf(state: Exclude<ControlPlaneDrawerState, { state: "closed" | "pending" | "control-plane" }>): {
  readonly testId: string;
  readonly lines: readonly string[];
} {
  switch (state.state) {
    case "invalid":
      return {
        testId: "capi-details-invalid",
        lines: [
          `The address names no control plane: the value of details is "${state.value}", which is not <group>/<Kind>/<namespace>/<name>.`,
        ],
      };
    case "outside":
      return {
        testId: "capi-details-outside",
        lines: [
          `The namespace ${state.namespace} is not selected in the namespace filter, so the page has not read it.`,
        ],
      };
    case "held": {
      const why =
        state.of.feeds === "control-plane-clusters" ? ", which name the control planes of other providers," : "";

      return {
        testId: "capi-details-not-read",
        lines: [
          `The ${state.of.noun} of the namespace ${state.namespace}${why} could not be read, and are held back until a load of them ends well.`,
        ],
      };
    }
    case "not-served":
      return {
        testId: "capi-details-not-served",
        lines: [`This cluster serves no ${KubeadmControlPlane.kind} at ${KubeadmControlPlane.crd.apiVersions[0]}.`],
      };
    case "unnamed": {
      const { kind, namespace, name } = state.address;

      return {
        testId: "capi-details-unnamed",
        lines: [
          `The address names no control plane: no Cluster of the namespace ${namespace}, which was read, names ${kind} ${name} as its control plane.`,
        ],
      };
    }
    case "no-control-plane": {
      const { kind, namespace, name } = state.address;

      return {
        testId: "capi-details-no-control-plane",
        lines: [
          `The address names no control plane: a Cluster of the namespace ${namespace} names ${kind} ${name} as its control plane, but a ${kind} is none, so the page does not read it.`,
        ],
      };
    }
    case "unread": {
      const { kind, namespace, name } = state.address;

      return {
        testId: "capi-details-unread",
        lines: [
          `The ${kind} ${name} of the namespace ${namespace}, which a Cluster names as its control plane, could not be read.`,
          ...(state.message === undefined ? [] : [state.message]),
          UNREAD_WORDS[state.reason],
        ],
      };
    }
    case "not-found": {
      const { kind, namespace, name } = state.address;

      return {
        testId: "capi-details-not-found",
        lines: [
          `The address names no control plane that the view read: no ${kind} ${name} in the namespace ${namespace}, which it read.`,
        ],
      };
    }
  }
}

function StateWords({ state }: { state: Exclude<ControlPlaneDrawerState, { state: "closed" | "control-plane" }> }) {
  if (state.state === "pending") return <Pending />;

  const { testId, lines } = wordsOf(state);

  return (
    <div className={styles.state} role="status" data-testid={testId}>
      {lines.map((line) => (
        <div key={line}>{line}</div>
      ))}
    </div>
  );
}

export const ControlPlaneDetailsDrawer = observer(
  ({ address, state, close, focusName }: ControlPlaneDetailsDrawerProps) => {
    const open = address.state !== "closed";
    const key = address.state === "object" ? objectAddressOf(address) : undefined;
    // The last control plane shown, kept while the details stay open on its address, for one that is not there any more
    // or that no Cluster names any more.
    const kept = useRef<({ readonly key: string } & ShownControlPlane) | undefined>(undefined);
    // What cancels the focus still to give back, once the details of the host have closed too (SPEC-0028, P17).
    const again = useRef<(() => void) | undefined>(undefined);

    if (state.state === "control-plane" && key !== undefined) {
      kept.current = { key, object: state.object, row: state.row };
    }
    if (key === undefined || kept.current?.key !== key) kept.current = undefined;

    useEffect(() => () => again.current?.(), []);

    const onClose = useDrawerClose(open, DETAILS_TEST_ID, ({ back, outside }) => {
      close();
      if (!back || key === undefined) return;

      focusName(key);
      // After a click outside the name takes the focus once, as the details close.
      if (outside) return;
      again.current?.();
      again.current = focusBackLater(() => focusName(key));
    });

    // A control plane that the page shows no more keeps what it showed, with why.
    const shown = state.state === "control-plane" ? state : kept.current;
    const gone =
      state.state === "not-found"
        ? `This ${state.address.kind} is not there any more: what it showed is kept until the details close.`
        : state.state === "unnamed"
          ? `No Cluster that the view read names this ${state.address.kind} any more: what it showed is kept until the details close.`
          : undefined;

    return (
      <Drawer
        open={open}
        title={titleOf(address)}
        onClose={onClose}
        data-testid={DETAILS_TEST_ID}
        testIdForClose={`${DETAILS_TEST_ID}-close`}
      >
        {shown !== undefined && (state.state === "control-plane" || gone !== undefined) ? (
          <ErrorBoundary resetKey={key}>
            <div className={styles.details} data-testid={`${DETAILS_TEST_ID}-view`}>
              {gone === undefined ? null : (
                <div className={styles.state} role="status" data-testid="capi-details-gone">
                  {gone}
                </div>
              )}
              <MetadataView object={shown.object} />
              <StatusSectionView row={shown.row} />
            </div>
          </ErrorBoundary>
        ) : state.state === "closed" || state.state === "control-plane" ? null : (
          <StateWords state={state} />
        )}
      </Drawer>
    );
  },
);

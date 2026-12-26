/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a control plane on the page of the control planes (SPEC-0011, "The details of a KubeadmControlPlane"),
// in the frame that the drawers of the kinds share (`details-drawer.tsx`), which the page renders over its list, open
// while the parameter `details` of the page names a control plane, `<group>/<Kind>/<namespace>/<name>` (P7). A
// KubeadmControlPlane shows the metadata of the host, with the Cluster among its owners a link to its details
// (SPEC-0004, P6, P32), and the sections that every place shares (`control-plane-details.tsx`, P5), from its row and
// from what the page read. A control plane of another provider shows, from its row alone, the metadata, with the owners
// as text, and the Status section (`node-status.tsx`), until the pull request that brings its own sections (P14). The
// events of the control plane, of whichever provider, are around them all: the line of the newest Warning first and the
// section Events last, read while the details show it (SPEC-0017, P1, P2, P4).
//
// The address of a KubeadmControlPlaneTemplate opens the details of that template, which are of another module
// (`control-plane-template-details-drawer.tsx`; P13): a template is no row of the page, and its details read it
// themselves, by one `get`, whatever the filter selects and whatever the Clusters name (P15, "Notes and deviations").
//
// A value that opens no control plane says which of the cases of P7 it is: a value of another form, for which nothing
// is read; a kind of another provider that no Cluster of its namespace, which was read, names as its control plane,
// since the reference of a Cluster alone tells that kind (P1), or a kind of Cluster API that a Cluster names and that is
// no control plane, which the page does not read ("Notes and deviations"); an object that is not there; and a template
// that is not there, which its own details say. What the page has not read is none of these: a
// namespace that the filter does not select, for which nothing is read until the sixth pull request; a read that is
// held back; a kind that the cluster does not serve; and a definition that could not be read. A control plane that is
// not there any more, or that no Cluster names any more, keeps what it showed, with a line that says so, until the
// details close (SPEC-0011, "The states that are not the happy one", "Notes and deviations"); its events stay with it,
// still live, since they outlive their object (SPEC-0017, P6).
//
// The words of a value that names none, the kind in the address and the two cases of a control plane that is gone are of
// this page alone, so the shell of `kind-details-drawer.tsx`, whose address is `<namespace>/<name>`, does not serve it;
// its Status section from a row does.
// The title is "<Kind>: <name>" (P6).

import { observer } from "mobx-react";
import { useRef, useState } from "react";
import { UNREAD_WORDS } from "../../common/views/cluster-details";
import { StatusMemo } from "../../common/views/context";
import { controlPlaneDetailsOf } from "../../common/views/control-plane-details";
import { memberSubjectTarget } from "../../common/views/control-plane-members";
import { detailsAddressOf, objectAddressOf } from "../../common/views/details-address";
import { controlPlaneStatusSection } from "../../common/views/node-details";
import { nameOf, namespaceOf, versionOf } from "../../common/views/objects";
import { ownerAddressOf } from "../../common/views/owner-address";
import { providersLines } from "../../common/views/providers";
import { isLoaded, namespaceRead, readOnceAt } from "../../common/views/read-state";
import { isKubeadmControlPlane, isKubeadmControlPlaneTemplate } from "../../common/views/references";
import { KubeadmControlPlane } from "../api/kubeadm-control-plane/kubeadm-control-plane-v1beta2";
import { storeKey } from "../reads/page-reads";
import { providersObjects } from "../reads/providers-read";
import styles from "./cluster-details.module.scss";
import { Pending, Section } from "./cluster-details-v1beta2";
import { KubeadmControlPlaneSections } from "./control-plane-details";
import { ControlPlaneTemplateDrawerBody } from "./control-plane-template-details-drawer";
import { DetailsDrawer } from "./details-drawer";
import { ObjectEvents } from "./events-section";
import { NO_LINKS, RowStatusView } from "./kind-details-drawer";
import { clusterOwnerNameOf, KeptAt, MetadataView, useClock } from "./reference-sections";
import { templateDoorOf } from "./template-door";

import type { Renderer } from "@freelensapp/extensions";

import type { Availability } from "../../common/views/availability";
import type { ContextIndex, ControlPlaneRow, ProviderKindObjects } from "../../common/views/context";
import type { ControlPlaneDetails } from "../../common/views/control-plane-details";
import type { ObjectAddress } from "../../common/views/details-address";
import type { ControlPlanePageKinds, ReadKind } from "../reads/page-stores";
import type { ViewHost } from "./cluster-details-v1beta2";
import type { ControlPlaneLinks } from "./control-plane-details";
import type { ReplicasTarget } from "./replica-sections";

const DETAILS_TEST_ID = "capi-control-plane-details";

// A control plane as the page read it: the object of the host and its row.
export interface ShownControlPlane {
  readonly object: Renderer.K8sApi.KubeObject;
  readonly row: ControlPlaneRow;
}

type AddressOfObject = Extract<ObjectAddress, { state: "object" }>;

// What the drawer shows for the address of the page (P7): nothing; a value of another form, as written; the spinner
// while what tells the rest loads; a namespace that the filter does not select; the Clusters, or the objects of the
// kind, held back after a read that failed (SPEC-0004, P25); a KubeadmControlPlane, or its template, in a cluster that
// serves none at `v1beta2`; an object of another kind that no Cluster names as its control plane; one that a Cluster
// names and that is of a kind of Cluster API which is none; one whose kind could not be read, with why and the message
// of the answer; an object that is not there; or the control plane with its row.
export type ControlPlaneDrawerState =
  | { readonly state: "closed" }
  | { readonly state: "invalid"; readonly value: string }
  | { readonly state: "pending" }
  // A KubeadmControlPlaneTemplate, which is no row of the page: its details read it themselves (P13, P15).
  | { readonly state: "template"; readonly address: AddressOfObject }
  | { readonly state: "outside"; readonly namespace: string }
  | { readonly state: "held"; readonly of: ReadKind; readonly namespace: string }
  | { readonly state: "not-served"; readonly address: AddressOfObject }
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

// What the details of a KubeadmControlPlane, or of its template, show while the page has no store of the
// KubeadmControlPlanes: that the cluster serves none at `v1beta2`, or the spinner while the host has not registered their
// API yet (SPEC-0004, P20). One provider serves the two kinds, at the same versions.
function unservedState(kubeadm: Availability, address: AddressOfObject): ControlPlaneDrawerState {
  return kubeadm.state === "not-installed" || kubeadm.state === "older"
    ? { state: "not-served", address }
    : { state: "pending" };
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

  // The address of a template wins over what a Cluster names: its details read it by its name (P13, P15).
  if (isKubeadmControlPlaneTemplate(group, kind)) {
    return kubeadm.state === "list" ? { state: "template", address } : unservedState(kubeadm, address);
  }

  const id = `${group}/${kind}`;
  const ofKind = kinds.controlPlanes.get(id);

  if (isKubeadmControlPlane(group, kind)) {
    // The host registers the store of an API with the API.
    if (ofKind?.store === undefined) return unservedState(kubeadm, address);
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
  // The indexes of the context of the page, and the kinds of the templates of the infrastructure machines that it read,
  // by `group/kind`, which the sections of a KubeadmControlPlane take.
  readonly index: ContextIndex;
  readonly templates: ReadonlyMap<string, ProviderKindObjects>;
  // The ways to the other views: the details of the Cluster (SPEC-0004, P6), those of a Machine, and the page of the
  // Machines with the filter by the control plane (P11); those of the template that it was made from, on this page (P13),
  // and those of the ClusterClass that owns a template (SPEC-0012, P9).
  readonly host: Pick<
    ViewHost,
    "openCluster" | "openMachine" | "openOwnedMachines" | "openControlPlane" | "openClusterClass"
  >;
  // Clears the parameter of the page.
  readonly close: () => void;
  // Gives the focus to the name of a control plane in the list, by its address.
  readonly focusName: (address: string) => void;
}

function titleOf(address: ObjectAddress): string {
  if (address.state === "object") return `${address.kind}: ${address.name}`;
  return address.state === "invalid" ? "Control plane" : "";
}

// The words of a state with no control plane, with the test id of each. Of the sentences on an address that names none,
// three are those of P7, as the spec writes them; the fourth, on a kind of Cluster API that a Cluster names and that is
// none, is that of its "Notes and deviations".
function wordsOf(
  state: Exclude<ControlPlaneDrawerState, { state: "closed" | "pending" | "template" | "control-plane" }>,
): {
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
        lines: [`This cluster serves no ${state.address.kind} at ${KubeadmControlPlane.crd.apiVersions[0]}.`],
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

function StateWords({
  state,
}: {
  state: Exclude<ControlPlaneDrawerState, { state: "closed" | "template" | "control-plane" }>;
}) {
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

// What the body kept of the last control plane that it showed: the object, its row, and, for a KubeadmControlPlane, its
// details.
interface Kept extends ShownControlPlane {
  readonly details: ControlPlaneDetails | undefined;
  // The instant of that computation, at which a control plane that is gone says the words that follow the clock.
  readonly at: number;
}

type BodyProps = Pick<ControlPlaneDetailsDrawerProps, "index" | "templates" | "host"> & {
  readonly state: Exclude<ControlPlaneDrawerState, { state: "closed" | "template" }>;
};

// What the drawer holds for its address. The details are computed here, inside the error boundary of the drawer, so that
// an error in them leaves the list, and the last ones are kept here, since the body stays mounted while the details are
// open on one address, its key: for a control plane that is not there any more, or that no Cluster names any more ("The
// states that are not the happy one"). An observer: the templates of the infrastructure machines are read as the details
// are computed, and no index of the page holds them. They are computed again at the earliest time that they name, as that
// at which the model says something else of a member, whose Machine is no row of the page (SPEC-0003, "How a view uses
// it").
const DrawerBody = observer(({ state, index, templates, host }: BodyProps) => {
  const kept = useRef<Kept | undefined>(undefined);
  const [memo] = useState(() => new StatusMemo());
  const providers = providersObjects();
  const now = Date.now();
  const there = state.state === "control-plane";

  if (state.state === "control-plane") {
    const { object, row } = state;

    memo.sweep();

    const details = isKubeadmControlPlane(row.group, row.kind)
      ? controlPlaneDetailsOf({ index, row, kinds: templates, now, memo })
      : undefined;

    kept.current = { object, row, details, at: now };
  }

  const gone =
    state.state === "not-found"
      ? `This ${state.address.kind} is not there any more: what it showed is kept until the details close.`
      : state.state === "unnamed"
        ? `No Cluster that the view read names this ${state.address.kind} any more: what it showed is kept until the details close.`
        : undefined;
  // A control plane that the page shows no more keeps what it showed, with why.
  const shown = there || gone !== undefined ? kept.current : undefined;

  // A control plane that is gone changes no more: what it showed is kept as it was, with no clock.
  useClock(there ? shown?.details?.nextChange : undefined, there);

  if (shown === undefined) return state.state === "control-plane" ? null : <StateWords state={state} />;

  const { object, row, details, at } = shown;
  const ofProviders = { lines: providersLines(providers), readOnce: readOnceAt(providers) };
  const clusterDoor = (namespace: string, name: string): ReplicasTarget => ({
    open: () => host.openCluster(namespace, name),
    opens: `cluster:${detailsAddressOf(namespace, name)}`,
  });
  const { group, kind, object: plane } = row;
  const owner = { group, kind, namespace: namespaceOf(plane) ?? "", name: nameOf(plane) ?? "" };
  const links: ControlPlaneLinks = {
    cluster: clusterDoor,
    template: (template) => templateDoorOf(host.openControlPlane, template),
    openNode: NO_LINKS.openNode,
    // The Machines of a control plane are in its namespace (P10, P11).
    machines: { open: () => host.openOwnedMachines(owner), opens: `owner:${ownerAddressOf(owner)}` },
    machine: (machine) => ({
      open: () => host.openMachine(owner.namespace, machine),
      opens: `machine:${detailsAddressOf(owner.namespace, machine)}`,
    }),
    messages: {
      ...NO_LINKS,
      target: (subject, name) => memberSubjectTarget(index, plane, subject, name),
      openMachine: host.openMachine,
    },
  };

  return (
    <div className={styles.details} data-testid={`${DETAILS_TEST_ID}-view`}>
      <KeptAt.Provider value={there ? undefined : at}>
        <ObjectEvents object={row.object}>
          {gone === undefined ? null : (
            <div className={styles.state} role="status" data-testid="capi-details-gone">
              {gone}
            </div>
          )}
          {details === undefined ? (
            // A control plane of another provider, whose sections come with the seventh pull request (P14).
            <>
              <MetadataView object={object} />
              <RowStatusView section={controlPlaneStatusSection(row)} />
            </>
          ) : (
            <>
              <Section resetKey={versionOf(details.object)}>
                <MetadataView
                  object={object}
                  ownerName={clusterOwnerNameOf(
                    details.place.cluster,
                    clusterDoor(details.place.cluster.namespace, details.place.cluster.name),
                  )}
                />
              </Section>
              <KubeadmControlPlaneSections details={details} links={links} inTree={false} providers={ofProviders} />
            </>
          )}
        </ObjectEvents>
      </KeptAt.Provider>
    </div>
  );
});

export function ControlPlaneDetailsDrawer({
  address,
  state,
  close,
  focusName,
  ...reads
}: ControlPlaneDetailsDrawerProps) {
  const key = address.state === "object" ? objectAddressOf(address) : undefined;

  return (
    <DetailsDrawer
      testId={DETAILS_TEST_ID}
      open={address.state !== "closed"}
      title={titleOf(address)}
      address={key}
      close={close}
      focusName={focusName}
    >
      {state.state === "closed" ? null : state.state === "template" ? (
        <ControlPlaneTemplateDrawerBody key={key} address={state.address} host={reads.host} />
      ) : (
        <DrawerBody key={key} state={state} {...reads} />
      )}
    </DetailsDrawer>
  );
}

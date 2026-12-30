/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a control plane, in the page of the control planes and in the details of the host (SPEC-0011, "The
// details of a KubeadmControlPlane", P14). `ControlPlaneDetailsDrawer` is the drawer of the page, in the frame that the
// drawers of the kinds share (`details-drawer.tsx`), which the page renders over its list, open while the parameter
// `details` of the page names a control plane, `<group>/<Kind>/<namespace>/<name>` (P7). It shows the metadata of the
// host, with the Cluster among its owners a link to its details (SPEC-0004, P6, P32), and, from its row and from what the
// page read, the sections of its kind, which the tree shares: those of a KubeadmControlPlane (`control-plane-details.tsx`,
// P5), or those of a control plane of another provider, the fields of its contract (`other-control-plane-details.tsx`,
// P14). The events of the control plane, of whichever provider, are around them all: the line of the newest Warning first
// and the section Events last, read while the details show it (SPEC-0017, P1, P2, P4).
//
// A control plane whose namespace the page does not read, or reads with a kind that it does not follow (SPEC-0004, P19,
// P34), is read through stores of the view's own, in its namespace alone, while its details are open (P15;
// `cluster-namespace-read.ts`): `controlPlaneViewKindsOf` gives the kinds that they read, and those of a control plane of
// another provider read the Clusters first, and nothing more until one names it. `ControlPlanePanel` is the panel of a
// KubeadmControlPlane in the details of the host (SPEC-0004, P16): the same sections, from the reads of the page of the
// control planes when it is mounted and reads the namespace, otherwise from stores of its own, without the metadata and
// the events, which the host shows there (SPEC-0017, P7). The drawer mounts the view over stores of its own, and that
// view the body of the drawer, so the three stand in one module: two would import each other.
//
// The address of a KubeadmControlPlaneTemplate opens the details of that template, which are of another module
// (`control-plane-template-details-drawer.tsx`; P13): a template is no row of the page, and its details read it
// themselves, by one `get`, whatever the filter selects and whatever the Clusters name (P15, "Notes and deviations").
//
// A value that opens no control plane says which of the cases of P7 it is: a value of another form, for which nothing
// is read; a kind of another provider that no Cluster of its namespace, which was read, names as its control plane,
// since the reference of a Cluster alone tells that kind (P1), or a kind of Cluster API that a Cluster names and that is
// no control plane, which the page does not read ("Notes and deviations"); an object that is not there; and a template
// that is not there, which its own details say. What was not read is none of these: a read that is held back, or that
// was refused, of the kind or of the Clusters that tell it; a kind that the cluster does not serve; and a definition that
// could not be read. A control plane that is
// not there any more, or that no Cluster names any more, keeps what it showed, with a line that says so, until the
// details close (SPEC-0011, "The states that are not the happy one", "Notes and deviations"); its events stay with it,
// still live, since they outlive their object (SPEC-0017, P6).
//
// The words of a value that names none, the kind in the address and the two cases of a control plane that is gone are of
// this page alone, so the shell of `kind-details-drawer.tsx`, whose address is `<namespace>/<name>`, does not serve it.
// The title is "<Kind>: <name>" (P6).

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useRef, useState } from "react";
import { readFailuresOf, UNREAD_WORDS } from "../../common/views/cluster-details";
import { clusterViewOf } from "../../common/views/cluster-view";
import { controlPlaneRowOf, listedControlPlanesOf, StatusMemo } from "../../common/views/context";
import { controlPlaneDetailsOf } from "../../common/views/control-plane-details";
import { memberSubjectTarget } from "../../common/views/control-plane-members";
import { detailsAddressOf, objectAddressOf } from "../../common/views/details-address";
import { nextChangeOf } from "../../common/views/next-change";
import { nameOf, namespaceOf, versionOf } from "../../common/views/objects";
import { otherControlPlaneDetailsOf } from "../../common/views/other-control-plane-details";
import { providersLines } from "../../common/views/providers";
import { isLoaded, namespaceRead, readOnceAt } from "../../common/views/read-state";
import { isClusterApiKind, isKubeadmControlPlane, isKubeadmControlPlaneTemplate } from "../../common/views/references";
import { KubeadmControlPlane } from "../api/kubeadm-control-plane/kubeadm-control-plane-v1beta2";
import {
  ClusterNamespaceRead,
  controlPlaneViewKindsOf,
  KUBEADM_CONTROL_PLANE_VIEW_KINDS,
} from "../reads/cluster-namespace-read";
import { mountedPageSource, readsNamespace } from "../reads/cluster-source";
import { storeKey } from "../reads/page-reads";
import { KUBEADM_CONTROL_PLANE } from "../reads/page-stores";
import { providersObjects } from "../reads/providers-read";
import { serverAhead } from "../writes/server-clock";
import styles from "./cluster-details.module.scss";
import { Pending, Section, ViewState, viewHostOf } from "./cluster-details-v1beta2";
import { KubeadmControlPlaneSections, scaleOfControlPlane } from "./control-plane-details";
import { ControlPlaneTemplateDrawerBody } from "./control-plane-template-details-drawer";
import { DetailsDrawer } from "./details-drawer";
import { ObjectEvents } from "./events-section";
import { NO_LINKS } from "./kind-details-drawer";
import { OtherControlPlaneSections } from "./other-control-plane-details";
import { clusterOwnerNameOf, KeptAt, MetadataView, useClock } from "./reference-sections";
import { ownedMachinesDoorOf } from "./replica-sections";
import { templateDoorOf } from "./template-door";

import type { ReactElement } from "react";

import type { KubeObjectData } from "../../common/status/index";
import type { Availability } from "../../common/views/availability";
import type { ReadFailureView } from "../../common/views/cluster-details";
import type { ClusterViewState } from "../../common/views/cluster-view";
import type { ContextIndex, ControlPlaneRow, ProviderKindObjects } from "../../common/views/context";
import type { ControlPlaneDetails } from "../../common/views/control-plane-details";
import type { ObjectAddress } from "../../common/views/details-address";
import type { OtherControlPlaneDetails } from "../../common/views/other-control-plane-details";
import type { ResolvedReference } from "../../common/views/references";
import type { Scaling } from "../../common/views/scaling";
import type { ViewKinds } from "../reads/cluster-namespace-read";
import type { ClusterSource } from "../reads/cluster-source";
import type { ControlPlanePageKinds, ReadKind } from "../reads/page-stores";
import type { ViewHost, ViewKindWords } from "./cluster-details-v1beta2";
import type { ControlPlaneLinks } from "./control-plane-details";
import type { ReplicasTarget } from "./replica-sections";

const {
  Component: { ErrorBoundary },
} = Renderer;

const DETAILS_TEST_ID = "capi-control-plane-details";

// The words of a view of one KubeadmControlPlane whose namespace could not be read, with the permission that it takes
// (SPEC-0011, "The states that are not the happy one", Restricted), and, in the panel, of one that is not there.
const KUBEADM_VIEW: ViewKindWords = {
  kind: KubeadmControlPlane.kind,
  plural: "KubeadmControlPlanes",
  permission: "get, list and watch on kubeadmcontrolplanes of controlplane.cluster.x-k8s.io",
};

// The same of a view of one control plane of another provider: of the Clusters, which it reads first, since their
// references alone tell its kind (P1, P15), and of that kind, whose plural its definition gives.
const NAMING_CLUSTERS: ViewKindWords = {
  kind: "Cluster",
  plural: "Clusters",
  permission: "get, list and watch on clusters of cluster.x-k8s.io",
  notRead: "The Clusters of the namespace, which name the control planes of other providers, could not be read.",
};

function otherViewWords(group: string, kind: string, plural: string): ViewKindWords {
  return { kind, plural: `${kind} objects`, permission: `get, list and watch on ${plural} of ${group}` };
}

// A control plane as the page read it: the object of the host and its row.
export interface ShownControlPlane {
  readonly object: Renderer.K8sApi.KubeObject;
  readonly row: ControlPlaneRow;
}

type AddressOfObject = Extract<ObjectAddress, { state: "object" }>;

// The namespace of a view that could not be read, with why (`clusterViewOf`).
type NotRead = Extract<ClusterViewState<KubeObjectData>, { state: "not-read" }>;

// The reads that a view of one control plane takes: those of every source, with the kinds of control plane and the kinds
// of the templates of the infrastructure machines that it read, both by `group/kind` (P15). The page of the control planes
// and the stores of a view of its own give them alike.
export interface ControlPlaneSource extends ClusterSource {
  controlPlanes(): ReadonlyMap<string, ProviderKindObjects>;
  providerObjects(): ReadonlyMap<string, ProviderKindObjects>;
}

// What the drawer shows for the address of the page (P7): nothing; a value of another form, as written; a view over
// stores of its own, of the kinds that it reads (P15), which gives its body one of the others; the spinner while what
// tells the rest loads; the Clusters, or the objects of the kind, held back after a read that failed (SPEC-0004, P25),
// under the notice of the page; the same of a view that has no such notice above it, with the answer and the permission,
// in the words of the kind that was not read; a KubeadmControlPlane, or its template, in a cluster that
// serves none at `v1beta2`; an object of another kind that no Cluster names as its control plane; one that a Cluster
// names and that is of a kind of Cluster API which is none; one whose kind could not be read, with why and the message
// of the answer; an object that is not there; or the control plane with its row.
export type ControlPlaneDrawerState =
  | { readonly state: "closed" }
  | { readonly state: "invalid"; readonly value: string }
  // A KubeadmControlPlaneTemplate, which is no row of the page: its details read it themselves (P13, P15).
  | { readonly state: "template"; readonly address: AddressOfObject }
  | { readonly state: "own"; readonly address: AddressOfObject; readonly kinds: ViewKinds }
  | { readonly state: "pending" }
  | { readonly state: "held"; readonly of: ReadKind; readonly namespace: string }
  | {
      readonly state: "not-read";
      readonly address: AddressOfObject;
      readonly view: NotRead;
      readonly of: ViewKindWords;
    }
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
// KubeadmControlPlanes, the indexes of the context, with the reads and with the Clusters by the control plane that each
// names, and whether it reads a namespace and follows every kind there (`readsNamespace`).
export interface ControlPlanePageReads {
  readonly kinds: Pick<ControlPlanePageKinds, "clusters" | "controlPlanes">;
  readonly kubeadm: Availability;
  readonly index: ContextIndex;
  readonly readsNamespace: (namespace: string) => boolean;
}

// Why the page shows no object of a kind that it reads in a namespace: still loading, or held back; undefined for a
// namespace that it read. A load that fails in one namespace holds the kind back in every namespace of the load, and
// empties those whose list failed alone, and the reload of a watch that fails empties none, so an object of the kind in
// the store proves that its namespace was read (SPEC-0004, P25, "Notes and deviations"), while the page counts that
// namespace as loaded, as it does for the rows: the store keeps the objects of a namespace that the filter drops too,
// over which the hold lasts until the next load of the kind ends. A kind with no store has nothing to read. A namespace
// that the filter does not select never comes here: its details have stores of their own.
function notReadYet(index: ContextIndex, kind: ReadKind, namespace: string): ControlPlaneDrawerState | undefined {
  if (kind.store === undefined) return undefined;

  const { reads } = index.objects;
  const key = storeKey(kind.store);
  const read = namespaceRead(reads, key, namespace).state;

  if (read === "held") {
    const proven = isLoaded(reads, key, namespace) && kind.store.items.some((item) => item.getNs() === namespace);

    return proven ? undefined : { state: "held", of: kind, namespace };
  }
  return read === "read" ? undefined : { state: "pending" };
}

// What the details of a KubeadmControlPlane, or of its template, show while the page has no store of the
// KubeadmControlPlanes: that the cluster serves none at `v1beta2`, or the spinner while the host has not registered their
// API yet (SPEC-0004, P20). One provider serves the two kinds, at the same versions.
function unservedState(
  kubeadm: Availability,
  address: AddressOfObject,
): Extract<ControlPlaneDrawerState, { state: "pending" | "not-served" }> {
  return kubeadm.state === "not-installed" || kubeadm.state === "older"
    ? { state: "not-served", address }
    : { state: "pending" };
}

// Why the kind of a control plane of another provider, which a Cluster names, gives no object, from its resolution (P7;
// SPEC-0004, P3, P18): its definition is still being read, could not be read, or gives a version that the cluster does
// not serve; undefined for a kind that is read, whose store answers then. One rule for the reads of the page, for those
// of a view of its own and for the words of the filter of the page.
function unreadKindState(
  resolution: ResolvedReference,
  served: boolean,
  address: AddressOfObject,
): Extract<ControlPlaneDrawerState, { state: "pending" | "unread" }> | undefined {
  if (resolution.state === "pending") return { state: "pending" };
  if (resolution.state === "unresolved") {
    return { state: "unread", address, reason: resolution.reason, message: resolution.failure?.message };
  }
  return served ? undefined : { state: "unread", address, reason: "version-not-served", message: undefined };
}

export function controlPlaneDrawerStateOf(
  address: ObjectAddress,
  { kinds, kubeadm, index, readsNamespace }: ControlPlanePageReads,
  // The control plane of an address among the rows of the page.
  lookup: (address: string) => ShownControlPlane | undefined,
): ControlPlaneDrawerState {
  if (address.state !== "object") return address;

  const { group, kind, namespace, name } = address;

  // The address of a template wins over what a Cluster names: its details read it by its name (P13, P15).
  if (isKubeadmControlPlaneTemplate(group, kind)) {
    return kubeadm.state === "list" ? { state: "template", address } : unservedState(kubeadm, address);
  }

  const id = `${group}/${kind}`;
  const ofKind = kinds.controlPlanes.get(id);
  const ofKubeadm = isKubeadmControlPlane(group, kind);

  // The host registers the store of an API with the API.
  if (ofKubeadm && ofKind?.store === undefined) return unservedState(kubeadm, address);

  // Before the rows: past the budget of its watches the page holds the row, and does not follow every kind that its
  // details read (P15; SPEC-0004, P19, P34). The page knows its filter from its first render (`PageReads`), so it builds
  // no such stores for a namespace that it is about to read.
  if (!readsNamespace(namespace)) return { state: "own", address, kinds: controlPlaneViewKindsOf(group, kind) };

  const shown = lookup(objectAddressOf(address));

  if (shown !== undefined) return { state: "control-plane", ...shown };
  if (ofKubeadm && ofKind !== undefined) {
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

  return (
    unreadKindState(ofKind.resolution, ofKind.store !== undefined, address) ??
    notReadYet(index, ofKind, namespace) ?? { state: "not-found", address }
  );
}

export interface ControlPlaneDetailsDrawerProps {
  readonly address: ObjectAddress;
  readonly state: ControlPlaneDrawerState;
  // The indexes of the context of the page, and the kinds of the templates of the infrastructure machines that it read,
  // by `group/kind`, which the sections of a control plane take.
  readonly index: ContextIndex;
  readonly templates: ReadonlyMap<string, ProviderKindObjects>;
  // The ways to the other views: the details of the Cluster (SPEC-0004, P6), those of a Machine, and the page of the
  // Machines with the filter by the control plane (P11); those of the template that it was made from, on this page (P13),
  // and those of the ClusterClass that owns a template (SPEC-0012, P9).
  readonly host: Pick<
    ViewHost,
    "openCluster" | "openMachine" | "openOwnedMachines" | "openControlPlane" | "openClusterClass" | "openProvider"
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

// The states of the body: neither that of a closed drawer, nor that of a template, whose details have a body of their own,
// nor that of a view that gives the body its own.
type BodyState = Exclude<ControlPlaneDrawerState, { state: "closed" | "template" | "own" }>;
type StateOfWords = Exclude<BodyState, { state: "control-plane" }>;

// The words of a state with no control plane, with the test id of each. Of the sentences on an address that names none,
// three are those of P7, as the spec writes them; the fourth, on a kind of Cluster API that a Cluster names and that is
// none, is that of its "Notes and deviations".
function wordsOf(state: Exclude<StateOfWords, { state: "pending" | "not-read" }>): {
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

// Why the page has no store of the kind of a control plane that a Cluster names, in the words that its details have, for
// the filter by that Cluster; undefined while the host may still register it.
export function unreadControlPlaneLines(
  address: AddressOfObject,
  resolution: ResolvedReference,
  kubeadm: Availability,
): readonly string[] | undefined {
  const state = isKubeadmControlPlane(address.group, address.kind)
    ? unservedState(kubeadm, address)
    : unreadKindState(resolution, false, address);

  return state === undefined || state.state === "pending" ? undefined : wordsOf(state).lines;
}

// The words of P7 are of the address of the page: the panel, of a KubeadmControlPlane alone, which takes its object from
// the host and has none, says one that is not there as the panels of the other kinds do ("Notes and deviations").
function StateWords({ state, inPanel }: { state: StateOfWords; inPanel: boolean }) {
  if (state.state === "pending") return <Pending />;
  if (state.state === "not-read" || (state.state === "not-found" && inPanel)) {
    const { namespace, name } = state.address;
    const [view, of] = state.state === "not-read" ? [state.view, state.of] : [{ state: state.state }, KUBEADM_VIEW];

    return <ViewState namespace={namespace} name={name} view={view} of={of} />;
  }

  const { testId, lines } = wordsOf(state);

  return (
    <div className={styles.state} role="status" data-testid={testId}>
      {lines.map((line) => (
        <div key={line}>{line}</div>
      ))}
    </div>
  );
}

// The details of a control plane, by its kind: of a KubeadmControlPlane, or of a control plane of another provider (P14).
type DetailsOfKind =
  | { readonly of: "kubeadm"; readonly details: ControlPlaneDetails }
  | { readonly of: "other"; readonly details: OtherControlPlaneDetails };

// What the body kept of the last control plane that it showed: the object, its row, its details and its button Scale.
type Kept = ShownControlPlane &
  DetailsOfKind & {
    readonly scaling: Scaling | undefined;
    // The instant of that computation, at which a control plane that is gone says the words that follow the clock.
    readonly at: number;
  };

type BodyProps = Pick<ControlPlaneDetailsDrawerProps, "index" | "templates" | "host"> & {
  readonly state: BodyState;
  // Whether it shows the metadata and the events, which the panel leaves to the host (SPEC-0004, P16; SPEC-0017, P7).
  readonly metadata: boolean;
  // The reads of the kind of the control plane that failed, for a view with no notice of a list above it.
  readonly reads?: readonly ReadFailureView[];
};

// What a view shows of one address: the drawer over the reads of the page, and a view over stores of its own, in the
// drawer or in the panel. The details are computed here, inside the error boundary of the drawer, so that an error in
// them leaves the list, and the last ones are kept here, since the body stays mounted while the details are open on one
// address, its key: for a control plane that is not there any more, or that no Cluster names any more ("The states that
// are not the happy one"). An observer: the templates of the infrastructure machines and the TenantControlPlanes are read
// as the details are computed, and no index of the page follows them. They are computed again at the earliest time that
// they name, as that at which the model says something else of a member, whose Machine is no row of the page
// (SPEC-0003, "How a view uses it").
const DrawerBody = observer(({ state, index, templates, host, metadata, reads }: BodyProps) => {
  const kept = useRef<Kept | undefined>(undefined);
  const [memo] = useState(() => new StatusMemo());
  const providers = providersObjects();
  const now = Date.now();
  const there = state.state === "control-plane";

  if (state.state === "control-plane") {
    const { object, row } = state;

    memo.sweep();

    const input = { index, row, kinds: templates, now, ahead: serverAhead(), memo };
    const ofKind: DetailsOfKind = isKubeadmControlPlane(row.group, row.kind)
      ? { of: "kubeadm", details: controlPlaneDetailsOf(input) }
      : { of: "other", details: otherControlPlaneDetailsOf(input) };

    kept.current = { object, row, ...ofKind, scaling: scaleOfControlPlane(input, ofKind.details), at: now };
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
  useClock(there ? shown?.details.nextChange : undefined, there);

  if (shown === undefined) {
    return state.state === "control-plane" ? null : <StateWords state={state} inPanel={!metadata} />;
  }

  const { object, row, details, scaling, at } = shown;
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
    machines: ownedMachinesDoorOf(host.openOwnedMachines, owner),
    machine: (machine) => ({
      open: () => host.openMachine(owner.namespace, machine),
      opens: `machine:${detailsAddressOf(owner.namespace, machine)}`,
    }),
    messages: {
      ...NO_LINKS,
      target: (subject, name) => memberSubjectTarget(index, plane, subject, name),
      openMachine: host.openMachine,
      openProvider: host.openProvider,
    },
  };

  const sections = (
    <>
      {gone === undefined ? null : (
        <div className={styles.state} role="status" data-testid="capi-details-gone">
          {gone}
        </div>
      )}
      {metadata ? (
        <Section resetKey={versionOf(details.object)}>
          <MetadataView
            object={object}
            ownerName={clusterOwnerNameOf(
              details.place.cluster,
              clusterDoor(details.place.cluster.namespace, details.place.cluster.name),
            )}
          />
        </Section>
      ) : null}
      {shown.of === "kubeadm" ? (
        <KubeadmControlPlaneSections
          details={shown.details}
          scaling={scaling}
          links={links}
          inTree={false}
          providers={ofProviders}
          gone={gone !== undefined}
          reads={reads}
        />
      ) : (
        <OtherControlPlaneSections
          details={shown.details}
          scaling={scaling}
          links={links}
          inTree={false}
          providers={ofProviders}
          gone={state.state === "unnamed" ? "cluster" : gone === undefined ? undefined : "object"}
          reads={reads}
        />
      )}
    </>
  );

  return (
    <div className={styles.details} data-testid={`${DETAILS_TEST_ID}-view`}>
      <KeptAt.Provider value={there ? undefined : at}>
        {metadata ? <ObjectEvents object={row.object}>{sections}</ObjectEvents> : sections}
      </KeptAt.Provider>
    </div>
  );
});

interface ControlPlaneViewProps {
  readonly source: ControlPlaneSource;
  readonly address: AddressOfObject;
  readonly host: ControlPlaneDetailsDrawerProps["host"];
  readonly metadata: boolean;
}

// The view of one control plane from the reads of a source: its row among those of the source (P1), in the body that the
// drawer has, or the state of the read of its namespace, by the rule of a view of one Cluster (`clusterViewOf`; SPEC-0004,
// P25). One that its store still holds after a refresh that failed is shown as it was last read, and its Status says the
// refresh ("Notes and deviations").
const SourcedControlPlaneView = observer(({ source, address, host, metadata }: ControlPlaneViewProps) => {
  const [memo] = useState(() => new StatusMemo());
  const { group, kind, namespace, name } = address;
  const index = source.index();
  const planes = source.controlPlanes().get(`${group}/${kind}`);
  const now = Date.now();
  const listed = listedControlPlanesOf(index).find(
    ({ object, ...of }) =>
      of.group === group && of.kind === kind && namespaceOf(object) === namespace && nameOf(object) === name,
  );

  memo.sweep();

  const row = listed === undefined ? undefined : controlPlaneRowOf(index, listed, now, memo);

  // The row is computed here, so it turns here at the time that its result names; the body follows its details.
  useClock(row === undefined ? undefined : nextChangeOf([row.status], now), row !== undefined);

  // The kind of the control plane alone, as that of the rows of the view, whatever the page that gives the reads takes
  // from it: a load that failed in another namespace is not said of an object that is there. The kinds of the context are
  // said in the sections that need them.
  const kinds = source
    .kinds()
    .filter(({ key }) => key === planes?.key)
    .map((each) => ({ ...each, feeds: "rows" as const }));

  return (
    <DrawerBody
      state={
        row === undefined
          ? stateOfRead(source, index, planes, address)
          : { state: "control-plane", object: row.object as unknown as ShownControlPlane["object"], row }
      }
      index={index}
      templates={source.providerObjects()}
      host={host}
      metadata={metadata}
      reads={readFailuresOf(source.reads, kinds, namespace)}
    />
  );
});

// The state of a view of one control plane that its source does not list. The reference of a Cluster alone tells the kind
// of another provider as that of a control plane (P1, P15), so the Clusters answer first for one of these: not read yet,
// or not read, with why, else, once they were read, that none names it (P7); then its kind.
function stateOfRead(
  source: ControlPlaneSource,
  index: ContextIndex,
  planes: ProviderKindObjects | undefined,
  address: AddressOfObject,
): BodyState {
  const { reads } = source;
  const { group, kind, namespace, name } = address;
  let of = KUBEADM_VIEW;

  if (!isKubeadmControlPlane(group, kind)) {
    if (index.clustersByControlPlane.get(`${group}/${kind}`)?.has(`${namespace}/${name}`) !== true) {
      // The state of the read of the Clusters alone: no Cluster of the namespace is the one that is looked for.
      const clusters = clusterViewOf(reads, { key: source.clusters().key, items: [] }, namespace, name);

      if (clusters.state === "not-read") return { state: "not-read", address, view: clusters, of: NAMING_CLUSTERS };
      return clusters.state === "not-found" ? { state: "unnamed", address } : { state: "pending" };
    }
    if (isClusterApiKind(group, kind)) return { state: "no-control-plane", address };
    if (planes === undefined) return { state: "pending" };

    // The read builds the store in the change that resolves the kind, before anything renders ("Notes and deviations").
    const { resolution } = planes;
    const unread = unreadKindState(resolution, planes.key !== undefined, address);

    if (unread !== undefined) return unread;
    if (resolution.state === "resolved") of = otherViewWords(group, kind, resolution.plural);
  }

  const view = clusterViewOf(reads, { key: planes?.key, items: planes?.items ?? [] }, namespace, name);

  if (view.state === "not-read") return { state: "not-read", address, view, of };
  if (view.state === "not-found") return { state: "not-found", address };
  // Read, and not listed yet: the index of the source follows.
  return { state: "pending" };
}

// The view over stores of its own (P15; SPEC-0004, P31): the reads are made once for the view, and run while it is
// mounted, from the effect that it opens.
const OwnControlPlaneView = observer(
  ({ kinds, ...props }: Omit<ControlPlaneViewProps, "source"> & { kinds: ViewKinds }) => {
    const [read] = useState(() => new ClusterNamespaceRead(props.address.namespace, props.address.name, kinds));

    useEffect(() => read.start(), [read]);

    return <SourcedControlPlaneView {...props} source={read} />;
  },
);

// Whether the reads that a page published are those of the page of the control planes: the pages of the other kinds
// publish their own too, which hold no kind of control plane.
function isSourceOfControlPlanes(source: ClusterSource): source is ControlPlaneSource {
  return "controlPlanes" in source && "providerObjects" in source;
}

export interface ControlPlanePanelProps
  extends Renderer.Component.KubeObjectDetailsProps<KubeadmControlPlane>,
    ViewHost {}

// The panel of a KubeadmControlPlane in the details of the host (SPEC-0004, P16; SPEC-0011, P15): the same content, with
// neither the metadata nor the events, which are those of the host there (SPEC-0017, P7). It takes the namespace and the
// name of the object that the host hands it, never the object, and shows it from the reads of the page of the control
// planes when that page is mounted, reads the namespace and follows every kind, else from stores of its own. Keyed by the
// address, and its error boundary with it: what the panel holds of one control plane never passes to the next.
export const ControlPlanePanel = observer(({ object, ...props }: ControlPlanePanelProps): ReactElement => {
  const { apiGroup: group, kind } = KUBEADM_CONTROL_PLANE.reference;
  const address = { state: "object", group, kind, namespace: object.getNs() ?? "", name: object.getName() } as const;
  const key = objectAddressOf(address);
  const mounted = mountedPageSource();
  const view = { address, host: viewHostOf(props), metadata: false };

  return (
    <ErrorBoundary resetKey={key}>
      {mounted !== undefined && isSourceOfControlPlanes(mounted) && readsNamespace(mounted, address.namespace) ? (
        <SourcedControlPlaneView key={key} {...view} source={mounted} />
      ) : (
        <OwnControlPlaneView key={key} {...view} kinds={KUBEADM_CONTROL_PLANE_VIEW_KINDS} />
      )}
    </ErrorBoundary>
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

  // Each view keyed by the address: what one showed never passes to the next.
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
      ) : state.state === "own" ? (
        <OwnControlPlaneView key={key} address={state.address} kinds={state.kinds} host={reads.host} metadata />
      ) : (
        <DrawerBody key={key} state={state} {...reads} metadata />
      )}
    </DetailsDrawer>
  );
}

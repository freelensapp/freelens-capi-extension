/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a node of the tree of a Cluster (SPEC-0005, P17): the `Drawer` of the host, which the page of the tree
// renders over the tree, outside the box of its table, open while the parameter `details` of the page names a node
// (P2). Its title, `<Kind>: <name>`, the copy of the name, its width, which the details of the host share, and its
// closing are those of the host: it closes on its icon, on Escape, through a listener on the window, and on a click
// outside every drawer, which a click on a row does not reach, since the row stops the click as it handles it. Its
// toolbar has, for the root, the bin of the Cluster (SPEC-0026, P1), then Pause and Resume (SPEC-0019), and for the node
// of a Machine the actions on it (SPEC-0021, P1), each inside an error boundary of its own. Its content is computed and
// rendered inside one too, keyed by the node, so that an error in the details leaves the tree (P17, P19): the page hands
// it the function that computes what it shows, and its title comes from the address alone.
//
// The details of the root are those of a Cluster (SPEC-0004), from the read of the tree, with no row Tree; those of any
// other node, read or not, are those of `object-details.tsx`, which shows of the node of a Machine the sections that
// every view of a Machine shares, with the read of the tree (SPEC-0008, P1), and of the nodes of a MachinePool, of a
// MachineDeployment, of a MachineSet, of a KubeadmControlPlane, of a MachineHealthCheck and of a ClusterClass those
// that every view of their kind shares (SPEC-0010, P1; SPEC-0009, P7; SPEC-0011, P5; SPEC-0013, P6; SPEC-0012, P7), and of those of an IPAddressClaim and of an
// IPAddress the sections Pool and Address, whose data comes with the node (SPEC-0015, P7). A value that names no node
// says so, as written; a node that the tree does not hold says that no such object is in the tree of the Cluster, or
// that it is no longer, for one that was there, or that the tree does not read its kind in the namespace that the
// address names, or that the object is not read where the tree could not read its kind, with why and the notice of the
// kind, and shows the spinner while its kind loads in the namespace where the tree reads it (P12, P19, P23). The drawer
// stays open when the Cluster goes after the page showed its tree, and says that its node is gone with it, until the
// user closes it; the page shows none for a Cluster that it never found (P23).
//
// The host gives the focus nowhere when the drawer closes (H11): the page gives it back to the element of the tree
// once the row of the node is in view. A click outside closes the drawer from a listener on the window, after the press
// of the click has given the focus to the control under it: the focus goes back to the tree then only while it is
// still in the details or on the body of the page, so that a click on the search, or on any other control, keeps the
// focus where it landed, as the details of a Cluster do (SPEC-0004, P15), by the rules of `drawer-focus.ts`, which the
// drawers of the extension share.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useMemo } from "react";
import { reasonWords } from "../../common/views/cluster-tree";
import { contextVersions, indexContext } from "../../common/views/context";
import { detailsAddressOf } from "../../common/views/details-address";
import { providersLines } from "../../common/views/providers";
import { readOnceAt } from "../../common/views/read-state";
import { addressOf } from "../../common/views/tree-address";
import { NoticeView } from "../components/notice";
import { providersObjects } from "../reads/providers-read";
import styles from "./cluster-details.module.scss";
import { ClusterView } from "./cluster-details-v1beta2";
import { useDeletion } from "./delete-cluster-button";
import { useDrawerClose } from "./drawer-focus";
import { MachineToolbar } from "./machine-toolbar";
import { ObjectDetails } from "./object-details";
import { PauseToolbar } from "./pause-button";

import type { ReactElement } from "react";

import type { Unread } from "../../common/views/cluster-tree";
import type { ContextIndex } from "../../common/views/context";
import type { NodeDetails } from "../../common/views/node-details";
import type { PauseSource } from "../../common/views/pause";
import type { Notice } from "../../common/views/read-state";
import type { NodeAddress } from "../../common/views/tree-address";
import type { ClusterSource } from "../reads/cluster-source";
import type { MessageLinks, ViewHost } from "./cluster-details-v1beta2";
import type { DrawerDeletion } from "./delete-cluster-button";

const {
  Component: { Drawer, ErrorBoundary, Spinner },
} = Renderer;

const DETAILS_TEST_ID = "capi-tree-details";

// What the drawer shows of the node that the address names.
export type DrawerContent =
  // The tree is not shown yet, or the kind of the node is still being read.
  | { readonly state: "loading" }
  | { readonly state: "root" }
  | { readonly state: "node"; readonly details: NodeDetails }
  // The tree does not hold the node: never there, or no longer, for one that was there in this mount of the page; and,
  // for a node in a namespace where the tree does not read its kind, the noun of that kind and that namespace.
  | {
      readonly state: "absent";
      readonly gone: boolean;
      readonly notRead?: { readonly noun: string; readonly namespace: string };
    }
  // The tree holds no node of the object, since it could not read its kind in the namespace where it reads it: why, in
  // the words of the node of a reference (P12), and the notice of the kind over the tree, when the page shows one.
  | { readonly state: "unread"; readonly unread: Unread; readonly notice: Notice | undefined };

export interface TreeDetailsDrawerProps {
  readonly address: NodeAddress;
  // What the drawer shows of the node of the address, computed inside the error boundary of the drawer.
  readonly contentOf: () => DrawerContent;
  // The Cluster of the tree, by its namespace and its name.
  readonly namespace: string;
  readonly name: string;
  // The read of the tree, which the details of the root take (SPEC-0005, P6, P17).
  readonly source: ClusterSource;
  readonly host: ViewHost;
  readonly links: MessageLinks;
  readonly openNode: (node: string) => void;
  // What the tree read for the pause of its Cluster, whose actions and whose row the root alone has (SPEC-0019, P2, P6).
  readonly pause?: PauseSource;
  // Closes the details, with whether the focus goes back to the tree.
  readonly close: (focusBack: boolean) => void;
}

// The title of the host, `<Kind>: <name>`, as the address names the node, with its namespace for the class read in
// another namespace, as its row names it; "Details" for an address that names no node.
function titleOf(address: NodeAddress): string {
  if (address.state === "closed") return "";
  if (address.state === "invalid") return "Details";
  return `${address.kind}: ${address.namespace === undefined ? address.name : `${address.namespace}/${address.name}`}`;
}

// The kind and the name of the object that the address names, with the namespace of a class read in another namespace.
function objectOf(address: Extract<NodeAddress, { readonly state: "node" }>): string {
  return `${address.kind} ${address.namespace === undefined ? address.name : `${address.namespace}/${address.name}`}`;
}

type BodyProps = Omit<TreeDetailsDrawerProps, "close" | "address"> & {
  readonly address: Extract<NodeAddress, { readonly state: "node" }>;
  readonly onDeletion: DrawerDeletion["onDeletion"];
  // What the Machines of the tree take: the index of the read of the tree with its Clusters.
  readonly machines: Pick<ClusterSource, "index">;
};

// The index of the read of the tree holds no Cluster, as that of every view of one Cluster: what a control plane loses
// with one of its Machines starts from its Cluster (SPEC-0021, P5, P7), so the actions on a Machine and the stages of its
// deletion take the index with the Clusters that the tree read, built again only when what it holds changes.
function indexWithClusters(source: ClusterSource): Pick<ClusterSource, "index"> {
  let last: { readonly index: ContextIndex; readonly versions: string } | undefined;

  return {
    index: () => {
      const objects = { ...source.objects(), clusters: source.clusters() };
      const versions = contextVersions(objects);

      if (last === undefined || last.versions !== versions || last.index.objects.reads !== objects.reads) {
        last = { index: indexContext(objects), versions };
      }
      return last.index;
    },
  };
}

// What the drawer shows of the node of the address, computed here, inside the error boundary of the drawer: the
// spinner, that the node is not in the tree, the details of the root, or those of the node (P17, P19). An observer:
// the details follow what they read as they render, and the row Tenant of the details of the root reads the items of the
// store of the TenantControlPlanes, which no index of the tree holds, so that the tree does not render again when they
// change (SPEC-0028, P13, P17); that of the node of a control plane is in an observer of its own
// (`NodeControlPlaneSections`).
const DrawerBody = observer((props: BodyProps) => {
  const { address, contentOf, namespace, name, source, machines, host, links, openNode, pause, onDeletion } = props;
  const content = contentOf();

  switch (content.state) {
    case "loading":
      return <Spinner center data-testid="capi-tree-details-loading" />;
    case "absent": {
      const object = objectOf(address);

      return (
        <div className={styles.state} role="status" data-testid="capi-tree-details-absent">
          {content.gone
            ? `No such object is in the tree of the Cluster ${namespace}/${name} any longer: ${object} was there, and is gone.`
            : content.notRead === undefined
              ? `No such object is in the tree of the Cluster ${namespace}/${name}, which was read: ${object}.`
              : `Not read: the tree of the Cluster ${namespace}/${name} reads no ${content.notRead.noun} in the namespace ${content.notRead.namespace}: ${object}.`}
        </div>
      );
    }
    case "unread": {
      const object = objectOf(address);
      const { unread, notice } = content;

      // The words are the live region of the drawer. The notice is a copy of the one over the tree, which is the live
      // region of what it says: the copy has no role of a status, so that a change of the hold is announced once.
      return (
        <div className={styles.state} data-testid="capi-tree-details-unread">
          <p role="status" data-testid="capi-tree-details-unread-words">
            {`Not read in the tree of the Cluster ${namespace}/${name}: ${object}. ${reasonWords(unread)}`}
          </p>
          {notice === undefined ? (
            unread.failures.map((failure, index) => (
              <p key={`message-${index}`} className={styles.message}>
                {failure.message}
              </p>
            ))
          ) : (
            <NoticeView notice={notice} testId="capi-tree-details-notice" live={false} />
          )}
        </div>
      );
    }
    case "root":
      return (
        <ClusterView
          source={source}
          namespace={namespace}
          name={name}
          host={host}
          metadata={true}
          inTree
          pause={pause}
          onDeletion={onDeletion}
        />
      );
    case "node": {
      // The read of the providers of the frame, which the details of a node say after their notes (SPEC-0006, P20).
      const providers = providersObjects();
      // What the shared sections of a Machine take of the read of the tree (SPEC-0008, P1): the index of its context,
      // built again only when what it reads changes, and the kinds of P8 that the tree read, its kinds of a provider,
      // the infrastructure machines among them, whose items the sections read as they render (SPEC-0005, P6). Not the
      // KubeadmConfigs of its model: the section Bootstrap opens a KubeadmConfig at its node with no read of it
      // (decided by the maintainer on 2026-12-08). Those of a MachinePool take the same, the infrastructure pools among
      // the kinds; the mark and the issues of its KubeadmConfig are those of its node (SPEC-0010, P1, P11). Those of a
      // KubeadmControlPlane take them too, the template of its infrastructure machines among the kinds (SPEC-0011, P5),
      // and so do those of a MachineDeployment and of a MachineSet, their two templates among them (SPEC-0009, P7).
      // Those of a MachineHealthCheck take the index alone (SPEC-0013, P6).
      const { machine, machinePool, machineDeployment, machineSet, controlPlane, healthCheck } = content.details;
      const shared =
        machine === undefined &&
        machinePool === undefined &&
        machineDeployment === undefined &&
        machineSet === undefined &&
        controlPlane === undefined &&
        healthCheck === undefined
          ? undefined
          : { index: source.index(), objects: source.objects().tree?.providers };

      return (
        <ObjectDetails
          details={content.details}
          links={links}
          openNode={openNode}
          providers={{ lines: providersLines(providers), readOnce: readOnceAt(providers) }}
          machine={machine === undefined || shared === undefined ? undefined : { ...shared, index: machines.index() }}
          machinePool={machinePool === undefined ? undefined : shared}
          machineDeployment={machineDeployment === undefined ? undefined : shared}
          machineSet={machineSet === undefined ? undefined : shared}
          controlPlane={controlPlane === undefined ? undefined : shared}
          healthCheck={healthCheck === undefined ? undefined : shared}
        />
      );
    }
  }
});

// The actions on the Cluster of the tree, at its root and at no other node (SPEC-0018, G11; SPEC-0019, P2).
const RootToolbar = observer(({ contentOf, namespace, name, pause }: Omit<BodyProps, "onDeletion">) =>
  pause !== undefined && contentOf().state === "root" ? (
    <PauseToolbar cluster={{ namespace, name }} source={pause} />
  ) : null,
);

// The actions on the object of a node as a whole (SPEC-0018, G11), by its address alone, so that what the drawer shows is
// not computed twice. `bin` is that of the Cluster, which its view hands over.
function toolbarOf(props: Omit<BodyProps, "onDeletion">, bin: ReactElement | undefined): ReactElement | undefined {
  const { address, machines, namespace, name } = props;

  // No other node than the root is a Cluster.
  if (address.kind === "Cluster") {
    return (
      <>
        {bin}
        <ErrorBoundary resetKey={address.id}>
          <RootToolbar {...props} />
        </ErrorBoundary>
      </>
    );
  }
  if (address.id === addressOf("cluster.x-k8s.io", "Machine", address.name)) {
    return (
      <ErrorBoundary resetKey={address.id}>
        <MachineToolbar source={machines} namespace={namespace} name={address.name} cluster={name} />
      </ErrorBoundary>
    );
  }
  return undefined;
}

export const TreeDetailsDrawer = observer((props: TreeDetailsDrawerProps) => {
  const { address, close, ...rest } = props;
  const machines = useMemo(() => indexWithClusters(rest.source), [rest.source]);
  const body = { ...rest, machines };
  const open = address.state !== "closed";
  const onClose = useDrawerClose(open, DETAILS_TEST_ID, ({ back }) => close(back));
  const deletion = useDeletion(
    address.state === "node" ? `${detailsAddressOf(props.namespace, props.name)} ${address.id}` : "",
  );

  return (
    <Drawer
      open={open}
      title={titleOf(address)}
      onClose={onClose}
      toolbar={address.state === "node" ? toolbarOf({ ...body, address }, deletion.toolbar) : undefined}
      data-testid={DETAILS_TEST_ID}
      testIdForClose={`${DETAILS_TEST_ID}-close`}
    >
      {address.state === "invalid" ? (
        <div className={styles.state} role="status" data-testid="capi-tree-details-invalid">
          {`The address names no object: the value of details is "${address.value}", which is not <group>/<Kind>/<name>, or <group>/<Kind>/<namespace>/<name> for a class in another namespace.`}
        </div>
      ) : address.state === "closed" ? null : (
        <ErrorBoundary resetKey={address.id}>
          <DrawerBody {...body} address={address} onDeletion={deletion.onDeletion} />
        </ErrorBoundary>
      )}
    </Drawer>
  );
});

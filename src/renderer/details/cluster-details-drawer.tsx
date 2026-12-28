/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of the extension (SPEC-0004, P15): the `Drawer` of the host, which the page of the Clusters renders over
// its list, open while the parameter `details` of the page names a Cluster (P6). Its title, "Cluster: <name>", the
// copy of the name, its width, which the details of the host share, and its closing are those of the host: it closes
// on its icon, on Escape, through a listener on the window, and on a click anywhere outside every drawer, which a
// click on a row does not reach, since the row stops the click as it handles it. The content renders inside an error
// boundary of its own, so that an error in the details leaves the list.
//
// Its toolbar has, each in an error boundary of its own and from what the details read, the bin of the Cluster where the
// page asks for it (SPEC-0026, P1), while the view shows a Cluster that is there, then Pause and Resume (SPEC-0019).
//
// Closing them by their icon or by Escape gives the focus back to the name of the Cluster in the list, and a click
// outside only while the focus is still in the details or on the body of the page; one Escape closes the details of the
// host over these too, as the row Tenant or an object of a provider opens them (SPEC-0028, P17; SPEC-0004, P18), and
// the name gets the focus back once more when they have closed. The rules are those of `drawer-focus.ts`, which the
// drawers of the extension share.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { detailsAddressOf } from "../../common/views/details-address";
import styles from "./cluster-details.module.scss";
import { SourcedClusterView } from "./cluster-details-v1beta2";
import { useDeletion } from "./delete-cluster-button";
import { focusBackLater, useDrawerClose } from "./drawer-focus";
import { PauseToolbar } from "./pause-button";

import type { DetailsAddress } from "../../common/views/details-address";
import type { PauseSource } from "../../common/views/pause";
import type { ClusterSource } from "../reads/cluster-source";
import type { ViewHost } from "./cluster-details-v1beta2";

const {
  Component: { Drawer, ErrorBoundary },
} = Renderer;

const DETAILS_TEST_ID = "capi-cluster-details";

export interface ClusterDetailsDrawerProps {
  readonly address: DetailsAddress;
  // The reads of the page, which the details take when the page reads the namespace of the Cluster (P31).
  readonly page: ClusterSource;
  readonly host: ViewHost;
  // Clears the parameter of the page.
  readonly close: () => void;
  // Gives the focus to the name of a Cluster in the list, by its address.
  readonly focusName: (address: string) => void;
  // The bin of the toolbar, which the page of the Clusters alone gives: the overview, which opens the same details, has no
  // action (SPEC-0026, P1; SPEC-0018, G11).
  readonly deletes?: true;
}

function titleOf(address: DetailsAddress): string {
  if (address.state === "cluster") return `Cluster: ${address.name}`;
  return address.state === "invalid" ? "Cluster" : "";
}

export const ClusterDetailsDrawer = observer((props: ClusterDetailsDrawerProps) => {
  const { address, page, host, close, focusName, deletes } = props;
  const open = address.state !== "closed";
  const deletion = useDeletion(address.state === "cluster" ? detailsAddressOf(address.namespace, address.name) : "");
  // What cancels the focus still to give back, once the details of the host have closed too (SPEC-0028, P17).
  const again = useRef<(() => void) | undefined>(undefined);

  // What the details read for the pause, while they show a Cluster. A source is a function, which the setter would call.
  const [pause, setPause] = useState<PauseSource>();
  const onPause = useCallback((source: PauseSource | undefined) => setPause(() => source), []);

  useEffect(() => () => again.current?.(), []);

  const onClose = useDrawerClose(open, DETAILS_TEST_ID, ({ back, outside }) => {
    close();
    if (!back || address.state !== "cluster") return;

    const name = detailsAddressOf(address.namespace, address.name);

    focusName(name);
    // After a click outside the name takes the focus once, as the details close.
    if (outside) return;
    again.current?.();
    again.current = focusBackLater(() => focusName(name));
  });

  return (
    <Drawer
      open={open}
      title={titleOf(address)}
      onClose={onClose}
      toolbar={
        address.state === "cluster" ? (
          <>
            {deletion.toolbar}
            {pause === undefined ? null : (
              <ErrorBoundary resetKey={detailsAddressOf(address.namespace, address.name)}>
                <PauseToolbar cluster={{ namespace: address.namespace, name: address.name }} source={pause} />
              </ErrorBoundary>
            )}
          </>
        ) : undefined
      }
      data-testid={DETAILS_TEST_ID}
      testIdForClose={`${DETAILS_TEST_ID}-close`}
    >
      {address.state === "cluster" ? (
        <ErrorBoundary resetKey={detailsAddressOf(address.namespace, address.name)}>
          <SourcedClusterView
            page={page}
            namespace={address.namespace}
            name={address.name}
            host={host}
            metadata={true}
            onPause={onPause}
            onDeletion={deletes === true ? deletion.onDeletion : undefined}
          />
        </ErrorBoundary>
      ) : address.state === "invalid" ? (
        <div className={styles.state} role="status" data-testid="capi-details-invalid">
          {`The address names no Cluster: the value of details is "${address.value}", which is not <namespace>/<name>.`}
        </div>
      ) : null}
    </Drawer>
  );
});

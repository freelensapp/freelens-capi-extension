/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The frame of the details of an object that a page renders over its list (SPEC-0004, P15), in one place for the kinds
// whose drawer shows what the page read of the object (`kind-details-drawer.tsx`) and for those with a view or with
// words of their own (`machine-pool-details-drawer.tsx`, `replica-details-drawer.tsx`, which is that of the
// MachineDeployments and of the MachineSets, `cluster-class-details-drawer.tsx`, `control-plane-details-drawer.tsx`,
// and `provider-details-drawer.tsx`, whose provider is no one object): the `Drawer` of the host, open while the
// parameter `details` of the page holds a value (SPEC-0004, P6). It takes the address of the object as the page writes
// it, whatever its form, and what it holds as its children.
//
// The title, "<kind>: <name>", the copy of the name, the width and the closing are those of the host: it closes on its
// icon, on Escape, through a listener on the window, and on a click anywhere outside every drawer, which a click on a
// row does not reach, since the row stops the click as it handles it. The content renders inside an error boundary of
// its own, keyed by the address of the object, so that an error in the details leaves the list.
//
// Closing them by their icon or by Escape gives the focus back to the name of the object in the list, and a click
// outside only while the focus is still in the details or on the body of the page (SPEC-0004, P15); one Escape closes
// the details of the host over these too (SPEC-0028, P17), and the name gets the focus back once more when they have
// closed. The rules are those of `drawer-focus.ts`, which the drawers of the extension share.

import { Renderer } from "@freelensapp/extensions";
import { useEffect, useRef } from "react";
import styles from "./cluster-details.module.scss";
import { focusBackLater, useDrawerClose } from "./drawer-focus";

import type { ReactElement } from "react";

import type { DetailsAddress } from "../../common/views/details-address";

const {
  Component: { Drawer, ErrorBoundary },
} = Renderer;

// The title of the details for the address of their page: the kind and the name of the object, or the kind alone for a
// value that names none.
export function drawerTitleOf(address: DetailsAddress, kind: string): string {
  if (address.state === "cluster") return `${kind}: ${address.name}`;
  return address.state === "invalid" ? kind : "";
}

// The words of a value of the parameter that names no object, as written (SPEC-0004, P6).
export function InvalidAddress({ kind, value }: { kind: string; value: string }) {
  return (
    <div className={styles.state} role="status" data-testid="capi-details-invalid">
      {`The address names no ${kind}: the value of details is "${value}", which is not <namespace>/<name>.`}
    </div>
  );
}

export interface DetailsDrawerProps {
  // The test id of the drawer, from which that of its closing icon comes.
  readonly testId: string;
  // Whether the parameter of the page holds a value, whatever it names.
  readonly open: boolean;
  readonly title: string;
  // The address of the object, as its page writes it; none for a value that names none.
  readonly address: string | undefined;
  // Clears the parameter of the page.
  readonly close: () => void;
  // Gives the focus to the name of an object in the list, by its address.
  readonly focusName: (address: string) => void;
  // The actions on the object as a whole, before the closing icon (SPEC-0018, G11).
  readonly toolbar?: ReactElement;
  readonly children: ReactElement | null;
}

export function DetailsDrawer({
  testId,
  open,
  title,
  address,
  close,
  focusName,
  toolbar,
  children,
}: DetailsDrawerProps) {
  // What cancels the focus still to give back, once the details of the host have closed too (SPEC-0028, P17).
  const again = useRef<(() => void) | undefined>(undefined);

  useEffect(() => () => again.current?.(), []);

  const onClose = useDrawerClose(open, testId, ({ back, outside }) => {
    close();
    if (!back || address === undefined) return;
    focusName(address);
    // After a click outside the name takes the focus once, as the details close.
    if (outside) return;
    again.current?.();
    again.current = focusBackLater(() => focusName(address));
  });

  return (
    <Drawer
      open={open}
      title={title}
      onClose={onClose}
      toolbar={toolbar}
      data-testid={testId}
      testIdForClose={`${testId}-close`}
    >
      {address === undefined ? children : <ErrorBoundary resetKey={address}>{children}</ErrorBoundary>}
    </Drawer>
  );
}

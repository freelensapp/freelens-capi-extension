/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// How the drawers of the extension tell the way in which they close, and give the focus back (SPEC-0004, P15;
// SPEC-0005, P17; SPEC-0008, "Keyboard and focus"): the drawers of a Cluster, of a Machine and of a node of the tree
// share these rules with the frame of the drawers of the other kinds, `DetailsDrawer` of `details-drawer.tsx`.
//
// The `Drawer` of the host closes on its icon, on Escape, through a listener on the window, and on a click anywhere
// outside every drawer. A click outside closes it from a listener on the window, after the press of the click has
// given the focus to the control under it: the focus goes back to what opened the details then only while it is still
// in the details or on the body of the page, so that a click on the search, or on any other control, keeps the focus
// where it landed. A drawer tells a click outside from the other ways of closing it by the click that the window sees
// first, in its capture phase.
//
// One Escape closes the details of the host over the details of the extension too (SPEC-0028, P17; SPEC-0004, P18):
// each drawer closes through its own listener on the window, in the order in which the two mounted, which nothing
// settles. What opened the details gets the focus back as they close, and once more when every listener of that key
// has run, and so the details of the host have closed too, if the focus is then on nothing: whatever that order, and
// whatever the closing of the details of the host does to the focus.

import { useEffect, useRef } from "react";
import { hostDetailsOpen } from "./host-details";

// How a drawer is closing.
export interface DrawerClosing {
  // Whether the focus may go back to what opened the details: always but after a click outside that left the focus on
  // another control.
  readonly back: boolean;
  // A click outside the drawer closes it.
  readonly outside: boolean;
}

// The `onClose` of a drawer of the extension, by the test id of the drawer: while the drawer is open it records the
// target of the click that the window is dispatching, in the capture phase, and as the drawer closes it tells a click
// outside and whether the focus may go back.
export function useDrawerClose(open: boolean, testId: string, onClose: (closing: DrawerClosing) => void): () => void {
  // The target of the click that the window is dispatching, if any.
  const click = useRef<EventTarget | null>(null);

  useEffect(() => {
    if (!open) return undefined;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const record = (event: MouseEvent) => {
      click.current = event.target;
      clearTimeout(timer);
      // Once every listener of the click has run.
      timer = setTimeout(() => {
        click.current = null;
      });
    };

    window.addEventListener("click", record, true);
    return () => {
      window.removeEventListener("click", record, true);
      clearTimeout(timer);
      click.current = null;
    };
  }, [open]);

  return () => {
    const drawer = document.querySelector(`[data-testid="${testId}"]`);
    const target = click.current;
    const outside = target instanceof Node && !(drawer?.contains(target) ?? false);
    const active = document.activeElement;
    const back = !outside || active === null || active === document.body || (drawer?.contains(active) ?? false);

    onClose({ back, outside });
  };
}

// Gives the focus back once more, once every listener of the event that closed the details has run, and so the details
// of the host have closed too when the same Escape closes them: only if nothing holds the focus then, and never from a
// control that took it meanwhile, nor while the details of the host stay open. Returns what cancels it.
export function focusBackLater(focus: () => void): () => void {
  const timer = setTimeout(() => {
    const held = document.activeElement;

    if (!hostDetailsOpen() && (held === null || held === document.body || !held.isConnected)) focus();
  });

  return () => clearTimeout(timer);
}

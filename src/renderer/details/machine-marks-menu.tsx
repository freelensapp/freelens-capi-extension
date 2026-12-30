/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The menu "More actions" of the toolbar of a Machine, beside its icon Delete (SPEC-0021, P1, P2, "Where the controls
// are"): an item for each of the three marks, which sets it or takes it off. What is offered, written and said comes from
// `machine-marks.ts`; the confirmation and the write are those of `src/renderer/writes`: nothing is sent from here.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useId, useRef, useState } from "react";
import { StatusMemo } from "../../common/views/context";
import { machineActionsOf, machineIn } from "../../common/views/machine-actions";
import { markActionsOf, markLabelOf, markPlanOf, marksWithout } from "../../common/views/machine-marks";
import { MACHINE_MARK_WORDS } from "../../common/views/words";
import { openAction } from "../writes/action-state";
import styles from "./machine-marks-menu.module.scss";
import { duration } from "./reference-sections";
import toolbar from "./toolbar-icon.module.scss";

import type { KeyboardEvent, MouseEvent, ReactElement } from "react";

import type { MachineMark } from "../../common/status/index";
import type { FoundMachine } from "../../common/views/machine-actions";
import type { MachineMarkActions, MarkAsk, MarkItem } from "../../common/views/machine-marks";
import type { MachineToolbarProps } from "./machine-toolbar";

const {
  Component: { Icon, MenuActions, MenuItem, Tooltip },
} = Renderer;

/** The test ids that the sessions and the walk of the pass read: the button that opens the menu, and its items. */
export const MACHINE_MARKS_BUTTON = "capi-machine-marks";
export const MACHINE_MARK_ITEMS: Readonly<Record<MachineMark, string>> = {
  first: "capi-machine-mark-first",
  remediate: "capi-machine-mark-remediate",
  skip: "capi-machine-mark-skip",
};

// The menu of the host hears a key that comes from one of its items twice, on the window and on its list
// (freelens:packages/core/src/renderer/components/menu/menu.tsx:128,307-336,414, at v2.2.0): an arrow moves by two then,
// and never reaches the second of three items.
const ARROWS: readonly string[] = ["ArrowUp", "ArrowDown"];

/**
 * The menu of a Machine; nothing until its view read it. `MachineToolbar` mounts it, keyed by the address of the Machine,
 * and decides whether the Machine is one of the Cluster of the view.
 */
export const MachineMarksMenu = observer(({ source, namespace, name }: MachineToolbarProps): ReactElement | null => {
  const [memo] = useState(() => new StatusMemo());
  const kept = useRef<MachineMarkActions>(undefined);
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [focused, setFocused] = useState(false);
  // Whether the menu is open: as drawn, and as it is between two renders.
  const [drawnOpen, setDrawnOpen] = useState(false);
  const open = useRef(false);
  const closeOfHost = useRef<() => void>(undefined);
  const closedBy = useRef<Event>(undefined);

  // From the reads as they are at each call (P4). A Machine that is not held now has the items that it had, each off.
  const marksOf = (found: FoundMachine, before: MachineMarkActions | undefined): MachineMarkActions | undefined => {
    if (found.state !== "found") return before === undefined ? undefined : marksWithout(before, found.state);

    const now = Date.now();
    const index = source.index();

    return markActionsOf(machineActionsOf(index, found.machine, now, memo), index, found.machine, now, memo);
  };

  memo.sweep();

  const found = machineIn(source.index(), namespace, name);
  const marks = marksOf(found, kept.current);

  if (marks === undefined) return null;
  if (found.state === "found") kept.current = marks;

  const confirm = (item: MarkItem, opener: HTMLElement) => {
    const { object, target } = marks;
    const ask: MarkAsk = { mark: item.mark, set: item.value === null };

    openAction<undefined>(
      {
        title: MACHINE_MARK_WORDS.title(markLabelOf(ask), object.name),
        object,
        initial: undefined,
        plan: () =>
          markPlanOf(marksOf(machineIn(source.index(), namespace, name), marks) ?? marks, ask, target, duration),
      },
      opener,
    );
  };

  const press = (item: MarkItem) => (event: MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    if (item.offer.state === "off") {
      // The menu stays open, where the reason is read.
      event.preventDefault();
      return;
    }
    // One choice for each time that the menu opens: its items are there for a moment after it closed, and the host presses
    // one twice at an Enter that it hears twice.
    if (!open.current || button.current === null) return;
    open.current = false;
    // The button and not the item, which goes with the menu: it has the focus again as the confirmation closes.
    confirm(item, button.current);
  };

  // The menu closes by this alone, which takes the place of what the host would call and calls it.
  const close = () => {
    // The host closes it while it hears the key or the click: which one, for `keep`.
    closedBy.current = window.event;
    open.current = false;
    setDrawnOpen(false);
    closeOfHost.current?.();
  };

  const keep = (event: KeyboardEvent<HTMLElement>) => {
    // The host closed the menu on the window, as this Escape went down, and lets it go on to the drawer, which would close
    // on it too (H3). The next one finds the menu closed, and goes on.
    if (event.code === "Escape" && event.nativeEvent === closedBy.current) {
      event.stopPropagation();
      button.current?.focus();
      return;
    }
    // The window heard it already, and the list does not hear it after that.
    if (ARROWS.includes(event.code)) event.stopPropagation();
  };

  return (
    <div className={styles.marksMenu} onKeyDownCapture={keep}>
      <MenuActions
        id={id}
        className={styles.menu}
        // In the drawer, which closes on a click outside of it (H3).
        usePortal={false}
        onMenuReady={(controls) => {
          closeOfHost.current = controls.close;
        }}
        onOpen={() => {
          open.current = true;
          setDrawnOpen(true);
        }}
        close={close}
        triggerIcon={
          // The host gives it its `id` and opens the menu on its click. It has the look of the icons beside it.
          <button
            ref={button}
            type="button"
            className={toolbar.toolbarIcon}
            data-testid={MACHINE_MARKS_BUTTON}
            aria-label={MACHINE_MARK_WORDS.menu}
            aria-haspopup="menu"
            aria-expanded={drawnOpen}
            // As every button of the details, it keeps its click from what holds it.
            onClick={(event) => event.stopPropagation()}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
          >
            <Icon material="more_vert" aria-hidden />
          </button>
        }
      >
        {marks.items.map((item) => {
          const why = item.offer.state === "off" ? item.offer.why : undefined;
          const label = `${id}-${item.mark}`;
          const reason = `${label}-why`;

          return (
            // Direct children of the menu, which finds by their type those that the arrows reach. Never `disabled`, which
            // would take an item away from the keyboard with its reason.
            <MenuItem
              key={item.mark}
              className={styles.item}
              role="menuitem"
              data-testid={MACHINE_MARK_ITEMS[item.mark]}
              aria-labelledby={label}
              aria-disabled={why === undefined ? undefined : true}
              aria-describedby={why === undefined ? undefined : reason}
              onClick={press(item)}
            >
              <span id={label}>{item.label}</span>
              {why === undefined ? null : (
                <span id={reason} className={styles.reason}>
                  {why}
                </span>
              )}
            </MenuItem>
          );
        })}
      </MenuActions>
      {/* The tooltip of the host follows the pointer alone; over the open menu there is none. */}
      {drawnOpen ? null : (
        <Tooltip targetId={id} {...(focused ? { visible: true } : {})}>
          {MACHINE_MARK_WORDS.menu}
        </Tooltip>
      )}
    </div>
  );
});

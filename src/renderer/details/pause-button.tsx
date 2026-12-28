/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// Pause and Resume of a Cluster where the views offer them (SPEC-0019, "Where the actions are"): the icons of the toolbar
// of its drawer and the text button at the line that says how it is paused, over one `Action`; and the row "Paused
// objects". What each says and writes comes from `src/common/views/pause.ts`.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useRef } from "react";
import { pausedObjectsOf, pausePlanOf, pauseVerbsOf } from "../../common/views/pause";
import { PAUSE_ACTION_WORDS } from "../../common/views/words";
import { openAction, openedAction } from "../writes/action-state";
import styles from "./cluster-details.module.scss";
import { ToolbarIcon } from "./toolbar-icon";

import type { ReactElement } from "react";

import type { PausedCluster, PauseSource, PauseVerb } from "../../common/views/pause";
import type { Action } from "../writes/action-state";

const {
  Component: { DrawerItem, Spinner },
} = Renderer;

/** The test ids that the sessions and the walk of the pass read. */
export const PAUSE_ICON = "capi-pause";
export const RESUME_ICON = "capi-resume";
export const RESUME_TEXT = "capi-details-resume";
export const PAUSED_OBJECTS = "capi-details-paused-objects";

const ICONS = {
  pause: { material: "pause", tooltip: PAUSE_ACTION_WORDS.pauseTooltip, testId: PAUSE_ICON },
  resume: { material: "play_arrow", tooltip: PAUSE_ACTION_WORDS.resumeTooltip, testId: RESUME_ICON },
} as const;

export interface PauseProps {
  readonly cluster: PausedCluster;
  readonly source: PauseSource;
}

/** The action of a verb: its plan reads the source again at each render of the confirmation. */
export function pauseActionOf(verb: PauseVerb, { cluster, source }: PauseProps): Action<undefined> {
  const { namespace, name } = cluster;

  return {
    title: verb === "pause" ? PAUSE_ACTION_WORDS.pauseTitle(name) : PAUSE_ACTION_WORDS.resumeTitle(name),
    // The object is the Cluster itself, which the title names.
    object: { kind: "Cluster", namespace, name, cluster: undefined },
    initial: undefined,
    plan: () => ({ othersTitle: PAUSE_ACTION_WORDS.othersTitle, ...pausePlanOf(verb, cluster, source(), Date.now()) }),
  };
}

/** The icons of the toolbar, each while P2 offers its action. */
export const PauseToolbar = observer((props: PauseProps): ReactElement => {
  const verbs = pauseVerbsOf(props.source());
  // The icon that has the focus, or that had it as its confirmation opened.
  const held = useRef<PauseVerb>(undefined);
  const confirming = openedAction() !== undefined;

  // The icon that takes the place of the one that had the focus has it, once nothing else has (SPEC-0019, D1).
  useEffect(() => {
    const [next] = verbs;

    if (confirming || held.current === undefined || verbs.includes(held.current) || next === undefined) return;
    held.current = undefined;
    if (document.activeElement === null || document.activeElement === document.body) {
      document.querySelector<HTMLElement>(`[data-testid="${ICONS[next].testId}"]`)?.focus();
    }
  });

  return (
    <>
      {verbs.map((verb) => (
        <ToolbarIcon
          key={verb}
          testId={ICONS[verb].testId}
          icon={ICONS[verb].material}
          label={ICONS[verb].tooltip}
          onFocus={() => {
            held.current = verb;
          }}
          onBlur={() => {
            if (openedAction() === undefined) held.current = undefined;
          }}
          onPress={(opener) => openAction(pauseActionOf(verb, props), opener)}
        />
      ))}
    </>
  );
});

/** The button "Resume" that ends the line of the pause, while P2 offers it. */
export const ResumeButton = observer((props: PauseProps): ReactElement | null => {
  if (!pauseVerbsOf(props.source()).includes("resume")) return null;
  return (
    <button
      type="button"
      className={styles.textButton}
      aria-label={PAUSE_ACTION_WORDS.resumeTooltip}
      onClick={(event) => {
        event.stopPropagation();
        openAction(pauseActionOf("resume", props), event.currentTarget);
      }}
      data-testid={RESUME_TEXT}
    >
      {PAUSE_ACTION_WORDS.resumeText}
    </button>
  );
});

/** The row "Paused objects" of the section Status, under Activities. */
export const PausedObjectsRow = observer(({ source }: Pick<PauseProps, "source">): ReactElement | null => {
  const objects = pausedObjectsOf(source());

  if (objects === undefined) return null;
  return (
    <DrawerItem name={PAUSE_ACTION_WORDS.row} data-testid={PAUSED_OBJECTS}>
      {objects.state === "loading" ? (
        <Spinner data-testid="capi-details-spinner" />
      ) : (
        objects.lines.map((line) => <div key={line}>{line}</div>)
      )}
    </DrawerItem>
  );
});

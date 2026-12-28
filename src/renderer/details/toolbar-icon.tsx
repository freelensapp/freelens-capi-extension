/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// An action on the whole object in the toolbar of its drawer (SPEC-0018, G11; SPEC-0021, "Where the controls are"): a
// button of the extension around the icon of the host, so that it keeps its stop of Tab while it is off, with its reason
// as its tooltip and its description. It is of no kind: the actions on other objects use it too.

import { Renderer } from "@freelensapp/extensions";
import { useId, useState } from "react";
import styles from "./toolbar-icon.module.scss";

import type { MouseEvent, ReactElement } from "react";

const {
  Component: { Icon, Tooltip },
} = Renderer;

export interface ToolbarIconProps {
  readonly testId: string;
  /** The name of the icon of the host: `delete`. */
  readonly icon: string;
  /** The accessible name. */
  readonly label: string;
  /** The tooltip while it is on, where it is not the accessible name. */
  readonly tooltip?: string;
  /** Why it is off; absent while it is on. */
  readonly why?: string;
  /** Called while it is on alone, with the button, which has the focus again as the confirmation closes. */
  readonly onPress: (opener: HTMLElement) => void;
  /** Called as the button takes the focus and as it loses it. */
  readonly onFocus?: () => void;
  readonly onBlur?: () => void;
}

/** The button. It does nothing while it is off. */
export function ToolbarIcon({
  testId,
  icon,
  label,
  tooltip = label,
  why,
  onPress,
  onFocus,
  onBlur,
}: ToolbarIconProps): ReactElement {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const whyId = `${id}-why`;
  const off = why !== undefined;

  const press = (event: MouseEvent<HTMLButtonElement>) => {
    // As every button of the details, it keeps its click from what holds it.
    event.stopPropagation();
    if (!off) onPress(event.currentTarget);
  };

  return (
    <>
      {/* No `data-capi-opens`: it opens no object, and the walk of the pass follows those that do. */}
      <button
        type="button"
        id={id}
        className={styles.toolbarIcon}
        data-testid={testId}
        aria-label={label}
        // Off, it keeps its stop of Tab, where its reason is read, so it is never `disabled` (SPEC-0018, H8).
        aria-disabled={off ? true : undefined}
        aria-describedby={off ? whyId : undefined}
        onClick={press}
        onFocus={() => {
          setFocused(true);
          onFocus?.();
        }}
        onBlur={() => {
          setFocused(false);
          onBlur?.();
        }}
      >
        {/* Not `interactive`: the icon of the host would be a second stop of Tab inside the button. */}
        <Icon material={icon} disabled={off} aria-hidden />
      </button>
      {off ? (
        <span id={whyId} hidden>
          {why}
        </span>
      ) : null}
      {/* The tooltip of the host follows the pointer alone. */}
      <Tooltip targetId={id} formatters={{ narrow: off }} {...(focused ? { visible: true } : {})}>
        {why ?? tooltip}
      </Tooltip>
    </>
  );
}

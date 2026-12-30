/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// A button of an action beside the field that it writes (SPEC-0018, G11, P4, H8), for every action: on, or off with why
// in its tooltip and in its description, never `disabled`; and the confirmation that it opens, which follows the object
// as the mounted button has it at each render.

import { Renderer } from "@freelensapp/extensions";
import { compareStructural, observable, runInAction } from "mobx";
import { useEffect, useId, useRef, useState } from "react";
import { DatedText } from "../components/marks";
import { openAction } from "../writes/action-state";
import styles from "./cluster-details.module.scss";

import type { IObservableValue } from "mobx";
import type { MouseEvent, ReactElement, RefObject } from "react";

import type { Action } from "../writes/action-state";

const {
  Component: { Tooltip },
} = Renderer;

/** What the object has of the button at this render. */
export interface DrawnAction<Value, Input> {
  /** Its accessible name, which holds the kind and the name of the object. */
  readonly name: string;
  /** Why it is off; undefined while it is on. */
  readonly off: string | undefined;
  /** The action to open: `read` gives the value of now, observable. */
  readonly actionOf: (read: () => Value) => Action<Input>;
}

export interface ActionButtonProps<Value, Input> {
  /** The word on the button. */
  readonly label: string;
  readonly testId: string;
  /** Undefined where the object has none: nothing is drawn, and a confirmation that is open still follows the value. */
  readonly button: DrawnAction<Value, Input> | undefined;
  /** What the action rests on, as the view has it at this render. */
  readonly value: Value;
  /** Whether another value is of the same object; else `followed`, of a view whose confirmation outlives the button. */
  readonly isSame?: (one: Value, other: Value) => boolean;
  readonly followed?: Followed<Value>;
}

/** What the confirmation that was opened last reads, and the value that it was opened with. */
export type Followed<Value> = RefObject<
  { readonly read: IObservableValue<Value>; readonly first: Value } | undefined | null
>;

/** Has the open confirmation read, after each render, what `nowOf` gives for the value it was opened with, if any. */
export function useFollowed<Value>(nowOf: (first: Value) => Value | undefined): Followed<Value> {
  const live: Followed<Value> = useRef(undefined);

  useEffect(() => {
    const opened = live.current;
    const now = opened ? nowOf(opened.first) : undefined;

    if (opened && now !== undefined) runInAction(() => opened.read.set(now));
  });
  return live;
}

/** The button. It opens nothing while it is off. */
export function ActionButton<Value, Input>({
  label,
  testId,
  button,
  value,
  isSame,
  followed,
}: ActionButtonProps<Value, Input>): ReactElement | null {
  const id = useId();
  const [focused, setFocused] = useState(false);
  // The confirmation never passes to the object that the same place of the view shows next. Once the button has left the
  // view it stays as it was, and the `test` operations of the request tell the rest (G2).
  const own = useFollowed<Value>((first) => (isSame?.(value, first) === true ? value : undefined));
  const live = followed ?? own;

  if (button === undefined) return null;

  const { name, off, actionOf } = button;
  const whyId = `${id}-why`;

  const press = (event: MouseEvent<HTMLButtonElement>) => {
    // As every button of the details, it keeps its click from what holds it.
    event.stopPropagation();
    if (off !== undefined) return;

    // A new one for each action, equal while nothing of the object changes, so that the confirmation renders only when
    // it has something else to say.
    const read = observable.box<Value>(value, { deep: false, equals: compareStructural });

    live.current = { read, first: value };
    openAction(
      actionOf(() => read.get()),
      event.currentTarget,
    );
  };

  return (
    <>
      {" "}
      {/* No `data-capi-opens`: it opens no object, and the walk of the pass follows those that do. */}
      <button
        type="button"
        id={id}
        className={styles.actionButton}
        data-testid={testId}
        aria-label={name}
        // Off, it keeps its stop of Tab, where its reason is read, so it is never `disabled` (P4, H8).
        aria-disabled={off === undefined ? undefined : true}
        aria-describedby={off === undefined ? undefined : whyId}
        onClick={press}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      >
        {label}
      </button>
      {off === undefined ? null : (
        <>
          <span id={whyId} hidden>
            <DatedText text={off} />
          </span>
          {/* The tooltip of the host follows the pointer alone. */}
          <Tooltip targetId={id} formatters={{ narrow: true }} {...(focused ? { visible: true } : {})}>
            <DatedText text={off} />
          </Tooltip>
        </>
      )}
    </>
  );
}

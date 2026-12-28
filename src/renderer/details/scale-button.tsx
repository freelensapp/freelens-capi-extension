/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The button Scale of the row Desired, and the form of one number that its confirmation shows (SPEC-0018, P2, P4, P5).
// What may be scaled, what is written and what is said of it come from `scaling.ts`; the confirmation, the question
// about the permission and the write are those of `src/renderer/writes`: nothing is sent from here.

import { Renderer } from "@freelensapp/extensions";
import { compareStructural, observable, runInAction } from "mobx";
import { observer } from "mobx-react";
import { useEffect, useId, useRef, useState } from "react";
import { numberOfNow, scalePlanOf } from "../../common/views/scaling";
import { SCALE_WORDS } from "../../common/views/words";
import { openAction } from "../writes/action-state";
import styles from "./cluster-details.module.scss";
import scaleStyles from "./scale-button.module.scss";

import type { IObservableValue } from "mobx";
import type { ComponentType, MouseEvent, ReactElement } from "react";

import type { ScaledObject, Scaling } from "../../common/views/scaling";
import type { ActionFormProps } from "../writes/action-state";

const {
  Component: { DrawerItem, Input, Tooltip },
} = Renderer;

/** The test ids that the sessions and the walk of the pass read. */
export const SCALE_BUTTON = "capi-scale";
export const SCALE_FIELD = "capi-scale-replicas";
export const SCALE_NOW = "capi-scale-now";
export const SCALE_PROBLEM = "capi-scale-problem";

export interface ScaleButtonProps {
  /** Of the object as the view has it at this render: the open confirmation follows it. */
  readonly scaling: Scaling;
}

/** The button, on, or off with why; nothing where there is none (P4, G11). */
export function ScaleButton({ scaling }: ScaleButtonProps): ReactElement | null {
  const id = useId();
  const [focused, setFocused] = useState(false);
  // What the confirmation that this button opened last reads. Once the button is gone it stays as it was, and the
  // `test` operations of the request tell the rest (G2).
  const live = useRef<IObservableValue<Scaling>>(undefined);

  useEffect(() => {
    const read = live.current;

    if (read !== undefined && !isOfAnother(scaling, read.get())) runInAction(() => read.set(scaling));
  });

  if (scaling.state === "none") return null;

  const { object } = scaling;
  const title = SCALE_WORDS.title(object.kind, object.name);
  const why = scaling.state === "off" ? scaling.why : undefined;
  const whyId = `${id}-why`;

  const press = (event: MouseEvent<HTMLButtonElement>) => {
    // As every button of the details, it keeps its click from what holds it.
    event.stopPropagation();
    if (scaling.state !== "offered") return;

    // A new one for each action, equal while nothing of the object changes, so that the confirmation renders only when
    // it has something else to say.
    const read = observable.box<Scaling>(scaling, { deep: false, equals: compareStructural });

    live.current = read;
    openAction<string>(
      {
        title,
        object,
        initial: scaling.from === null ? "" : String(scaling.from),
        Form: formOf(read),
        plan: (typed) => scalePlanOf(read.get(), typed),
      },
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
        className={`${styles.textButton} ${scaleStyles.opener}`}
        data-testid={SCALE_BUTTON}
        aria-label={title}
        // Off, it keeps its stop of Tab, where its reason is read, so it is never `disabled` (P4, H8).
        aria-disabled={why === undefined ? undefined : true}
        aria-describedby={why === undefined ? undefined : whyId}
        onClick={press}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      >
        {SCALE_WORDS.button}
      </button>
      {why === undefined ? null : (
        <>
          <span id={whyId} hidden>
            {why}
          </span>
          {/* The tooltip of the host follows the pointer alone. */}
          <Tooltip targetId={id} formatters={{ narrow: true }} {...(focused ? { visible: true } : {})}>
            {why}
          </Tooltip>
        </>
      )}
    </>
  );
}

// The confirmation never passes to the object that the same place of the view shows next.
function isOfAnother(scaling: Scaling, opened: Scaling): boolean {
  return scaling.state !== "none" && opened.state !== "none" && !isSame(scaling.object, opened.object);
}

function isSame(one: ScaledObject, other: ScaledObject): boolean {
  return one.kind === other.kind && one.namespace === other.namespace && one.name === other.name;
}

// The form of one action, made with it, so that it stays one component as long as its confirmation is open.
function formOf(read: IObservableValue<Scaling>): ComponentType<ActionFormProps<string>> {
  return observer(({ input, change, problem }: ActionFormProps<string>) => {
    const id = useId();
    const [typed, setTyped] = useState(false);
    const scaling = read.get();
    // The form opens with the number of now, which it refuses: it says so only of what somebody typed. A button that
    // went off meanwhile says why at once.
    const said = typed || scaling.state !== "offered" ? problem : undefined;
    const nowId = `${id}-now`;
    const problemId = `${id}-problem`;
    const describedBy = [
      ...(scaling.state === "offered" ? [nowId] : []),
      ...(said === undefined ? [] : [problemId]),
    ].join(" ");

    return (
      <DrawerItem name={SCALE_WORDS.field}>
        <div className={scaleStyles.number}>
          <Input
            type="number"
            min={0}
            step={1}
            className={scaleStyles.field}
            value={input}
            onChange={(value) => {
              setTyped(true);
              change(value);
            }}
            // The dialog gives it the focus as it opens (P5).
            autoSelectOnFocus
            // An Enter confirms: it is the submit of the form.
            blurOnEnter={false}
            aria-label={SCALE_WORDS.field}
            aria-describedby={describedBy === "" ? undefined : describedBy}
            aria-invalid={said !== undefined}
            data-testid={SCALE_FIELD}
          />
          {scaling.state === "offered" ? (
            <span id={nowId} data-testid={SCALE_NOW}>
              {numberOfNow(scaling.from)}
            </span>
          ) : null}
        </div>
        <div role="status">
          {said === undefined ? null : (
            <p id={problemId} className={scaleStyles.problem} data-testid={SCALE_PROBLEM}>
              {said}
            </p>
          )}
        </div>
      </DrawerItem>
    );
  });
}

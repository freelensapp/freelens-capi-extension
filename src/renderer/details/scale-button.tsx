/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The button Scale of the row Desired and of an entry of the table Parts, and the form of one number that its
// confirmation shows (SPEC-0018, P2, P4, P5). What may be scaled, what is written and what is said of it come from
// `scaling.ts`; the confirmation, the question about the permission and the write are those of `src/renderer/writes`:
// nothing is sent from here.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useId, useState } from "react";
import { partNowOf } from "../../common/views/part-scaling";
import { isOfSameObject, numberOfNow, scalePlanOf, scalingFrom } from "../../common/views/scaling";
import { SCALE_WORDS } from "../../common/views/words";
import { ActionButton, useFollowed } from "./action-button";
import scaleStyles from "./scale-button.module.scss";

import type { ComponentType, ReactElement } from "react";

import type { PartScaling } from "../../common/views/part-scaling";
import type { Scaling } from "../../common/views/scaling";
import type { ActionFormProps } from "../writes/action-state";
import type { DrawnAction, Followed } from "./action-button";

const {
  Component: { DrawerItem, Input },
} = Renderer;

/** The test ids that the sessions and the walk of the pass read. */
export const SCALE_BUTTON = "capi-scale";
export const SCALE_FIELD = "capi-scale-replicas";
export const SCALE_NOW = "capi-scale-now";
export const SCALE_PROBLEM = "capi-scale-problem";
export const SCALE_HINT = "capi-scale-hint";

export interface ScaleButtonProps {
  /** Of the object as the view has it at this render: the open confirmation follows it. */
  readonly scaling: Scaling;
}

/** The button, on, or off with why; nothing where there is none (P4, G11). */
export function ScaleButton({ scaling }: ScaleButtonProps): ReactElement {
  // With no button too, the confirmation that is open follows the object.
  return (
    <ActionButton<Scaling, string>
      label={SCALE_WORDS.button}
      testId={SCALE_BUTTON}
      button={scaling.state === "none" ? undefined : buttonOf(scaling)}
      value={scaling}
      isSame={isOfSameObject}
    />
  );
}

/**
 * Has the confirmation that a button of the table Parts opened follow its entry through every render of the table, also
 * once the row of the entry, and its button with it, has left it (P4).
 */
export function useFollowedPart(scalings: readonly PartScaling[]): Followed<PartScaling> {
  return useFollowed((opened) => partNowOf(opened, scalings));
}

export interface PartScaleButtonProps {
  readonly scaling: PartScaling;
  /** Of the table, by `useFollowedPart`. */
  readonly followed: Followed<PartScaling>;
}

/** The button of an entry of the table Parts: that of its object, or off with why while it has none (P2, P4). */
export function PartScaleButton({ scaling, followed }: PartScaleButtonProps): ReactElement {
  // One button for both, which keeps the focus while an object is read again.
  return (
    <ActionButton<PartScaling, string>
      label={SCALE_WORDS.button}
      testId={SCALE_BUTTON}
      button={partButtonOf(scaling)}
      value={scaling}
      followed={followed}
    />
  );
}

function partButtonOf(part: PartScaling): DrawnAction<PartScaling, string> | undefined {
  if (part.state === "no-object") {
    return {
      name: part.name === "" ? SCALE_WORDS.button : `${SCALE_WORDS.button} ${part.name}`,
      off: part.why,
      actionOf: () => {
        throw new Error("an entry with no object opens no confirmation");
      },
    };
  }

  const { scaling } = part;

  if (scaling.state === "none") return undefined;

  const { actionOf, ...button } = buttonOf(scaling);

  return {
    ...button,
    // What it follows is of this object alone (`partNowOf`), so it is always one that was found.
    actionOf: (read) =>
      actionOf(() => {
        const now = read();

        return now.state === "of-object" ? now.scaling : scaling;
      }),
  };
}

function buttonOf(scaling: Exclude<Scaling, { readonly state: "none" }>): DrawnAction<Scaling, string> {
  const { object } = scaling;
  const title = SCALE_WORDS.title(object.kind, object.name);

  return {
    name: title,
    off: scaling.state === "off" ? scaling.why : undefined,
    actionOf: (read) => ({
      title,
      object,
      initial: scaling.state === "off" || scaling.from === null ? "" : String(scaling.from),
      Form: formOf(read),
      plan: (typed, now) => scalePlanOf(scalingFrom(read(), now), typed, scaling),
    }),
  };
}

// The form of one action, made with it, so that it stays one component as long as its confirmation is open.
function formOf(read: () => Scaling): ComponentType<ActionFormProps<string>> {
  return observer(({ input, change, problem, hint, now }: ActionFormProps<string>) => {
    const id = useId();
    const [typed, setTyped] = useState(false);
    const scaling = scalingFrom(read(), now);
    // The form opens with the number of now, which it refuses: it says so only of what somebody typed. A button that
    // went off meanwhile says why at once.
    const said = typed || scaling.state !== "offered" ? problem : undefined;
    const nowId = `${id}-now`;
    const problemId = `${id}-problem`;
    const hintId = `${id}-hint`;
    const describedBy = [
      ...(scaling.state === "offered" ? [nowId] : []),
      ...(said === undefined ? [] : [problemId]),
      ...(hint === undefined ? [] : [hintId]),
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
          {hint === undefined ? null : (
            // Of a number that the form takes: no error, so the field stays valid (P5).
            <p id={hintId} className={scaleStyles.problem} data-testid={SCALE_HINT}>
              {hint}
            </p>
          )}
        </div>
      </DrawerItem>
    );
  });
}

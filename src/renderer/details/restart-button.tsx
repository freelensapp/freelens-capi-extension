/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The button Restart rollout of the row Rollout after (SPEC-0020, P1, P4, P5): an action with no form. Who may be
// restarted, what is written and what is said of it come from `restarting.ts`.

import { restartFrom, restartPlanOf } from "../../common/views/restarting";
import { RESTART_WORDS } from "../../common/views/words";
import { serverAhead, serverNow } from "../writes/server-clock";
import { ActionButton } from "./action-button";

import type { ReactElement } from "react";

import type { Restart } from "../../common/views/restarting";
import type { DrawnAction } from "./action-button";

/** The test id that the sessions and the walk of the pass read. */
export const RESTART_BUTTON = "capi-restart-rollout";

export interface RestartButtonProps {
  /** Of the object as the view has it at this render: the open confirmation follows it. */
  readonly restarting: Restart;
}

/** The button, on, or off with why (P4). */
export function RestartButton({ restarting }: RestartButtonProps): ReactElement {
  return (
    <ActionButton<Restart, undefined>
      label={RESTART_WORDS.button}
      testId={RESTART_BUTTON}
      button={buttonOf(restarting)}
      value={restarting}
      isSame={isSame}
    />
  );
}

function buttonOf(restarting: Restart): DrawnAction<Restart, undefined> {
  const { object } = restarting;
  const title = RESTART_WORDS.title(object.kind, object.name);

  return {
    name: RESTART_WORDS.name(object.kind, object.name),
    off: restarting.state === "off" ? restarting.why : undefined,
    actionOf: (read) => ({
      title,
      object,
      initial: undefined,
      // The question about the permission brings the time of the API server, as the confirmation opens ("The clock").
      // The restart of the click tells one whose date is in another place by now (P2).
      plan: (_input, now) =>
        restartPlanOf(
          restartFrom(read(), now, serverNow()),
          serverAhead() === undefined ? "computer" : "server",
          restarting,
        ),
    }),
  };
}

function isSame(one: Restart, other: Restart): boolean {
  return (
    one.object.kind === other.object.kind &&
    one.object.namespace === other.object.namespace &&
    one.object.name === other.object.name
  );
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The row Rollouts of the section Rollout of a MachineDeployment, with its button "Pause rollouts" or "Resume rollouts"
// (SPEC-0019, P7, "Where the actions are"): an action with no form. What the row says, which action is
// offered, what is written and what is said of it come from `rollout-pause.ts`.

import { Renderer } from "@freelensapp/extensions";
import { rolloutsPlanOf } from "../../common/views/rollout-pause";
import { PAUSE_ACTION_WORDS, ROLLOUT_PAUSE_WORDS } from "../../common/views/words";
import { ActionButton } from "./action-button";
import styles from "./cluster-details.module.scss";

import type { ReactElement } from "react";

import type { RolloutsPause, RolloutsRow } from "../../common/views/rollout-pause";
import type { DrawnAction } from "./action-button";

const {
  Component: { DrawerItem },
} = Renderer;

/** The test ids that the sessions and the walk of the pass read: one button, by the action that it opens. */
export const PAUSE_ROLLOUTS = "capi-pause-rollouts";
export const RESUME_ROLLOUTS = "capi-resume-rollouts";

export interface RolloutsItemProps {
  readonly row: RolloutsRow;
  /** Of the object as the view has it at this render: the open confirmation follows it. */
  readonly pausing: RolloutsPause;
  /**
   * What begins the test ids: the row is `<testIds>-rollouts`, its words before the button end in `-value`, and those
   * under it, when there are, in `-remarks`.
   */
  readonly testIds: string;
}

/** The row, always there. Its button is one for the two actions, so that it keeps the focus as its word changes. */
export function RolloutsItem({ row, pausing, testIds }: RolloutsItemProps): ReactElement {
  const testId = `${testIds}-rollouts`;
  const pauses = pausing.verb === "pause";

  return (
    <DrawerItem name="Rollouts" data-testid={testId}>
      <span data-testid={`${testId}-value`}>{row.value}</span>
      <ActionButton<RolloutsPause, undefined>
        label={pauses ? ROLLOUT_PAUSE_WORDS.confirmPause : ROLLOUT_PAUSE_WORDS.confirmResume}
        testId={pauses ? PAUSE_ROLLOUTS : RESUME_ROLLOUTS}
        button={buttonOf(pausing)}
        value={pausing}
        isSame={isSame}
      />
      {row.remarks.length === 0 ? null : (
        <div data-testid={`${testId}-remarks`}>
          {row.remarks.map((remark) => (
            <p key={remark} className={styles.remark}>
              {remark}
            </p>
          ))}
        </div>
      )}
    </DrawerItem>
  );
}

function buttonOf(pausing: RolloutsPause): DrawnAction<RolloutsPause, undefined> {
  // An open confirmation keeps the action that it was opened for, whatever the button says meanwhile.
  const { verb, object } = pausing;
  const { name } = object;
  const pauses = verb === "pause";
  const title = pauses ? ROLLOUT_PAUSE_WORDS.pauseTitle(name) : ROLLOUT_PAUSE_WORDS.resumeTitle(name);

  return {
    name: pauses ? ROLLOUT_PAUSE_WORDS.pauseName(name) : ROLLOUT_PAUSE_WORDS.resumeName(name),
    off: pausing.state === "off" ? pausing.why : undefined,
    actionOf: (read) => ({
      title,
      object,
      initial: undefined,
      plan: () => ({ othersTitle: PAUSE_ACTION_WORDS.othersTitle, ...rolloutsPlanOf(verb, read()) }),
    }),
  };
}

function isSame(one: RolloutsPause, other: RolloutsPause): boolean {
  return one.object.namespace === other.object.namespace && one.object.name === other.object.name;
}

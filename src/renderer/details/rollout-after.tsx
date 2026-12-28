/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The row Rollout after of a MachineDeployment and of a KubeadmControlPlane (SPEC-0020, P1, P7, "The row"): the date,
// how many Machines were created since, the date that the topology asks, and the button. A template of a control plane
// has a row of its own.

import { Renderer } from "@freelensapp/extensions";
import { CONTROL_PLANE_DETAIL_WORDS, RESTART_WORDS } from "../../common/views/words";
import { Instant } from "../components/marks";
import styles from "./cluster-details.module.scss";
import { Words } from "./replica-sections";
import { RestartButton } from "./restart-button";

import type { ReactElement } from "react";

import type { Restart, RolloutAfterRow } from "../../common/views/restarting";

const {
  Component: { DrawerItem },
} = Renderer;

export interface RolloutAfterItemProps {
  readonly row: RolloutAfterRow;
  readonly restarting: Restart;
  /** What begins the test ids: the row is `<testIds>-rollout-after`, its words without the button end in `-value`. */
  readonly testIds: string;
}

export function RolloutAfterItem({ row, restarting, testIds }: RolloutAfterItemProps): ReactElement {
  const { asked, tooltip } = row;
  const testId = `${testIds}-rollout-after`;

  return (
    <DrawerItem name={CONTROL_PLANE_DETAIL_WORDS.rolloutAfter} data-testid={testId}>
      <span className={styles.whole}>
        <Words text={<DateWords row={row} />} lines={tooltip} testId={`${testId}-value`} />
      </span>
      {asked === undefined ? null : (
        <div data-testid={`${testId}-asked`}>
          {asked.before}
          <Instant since={asked.time} />
          {asked.after}
        </div>
      )}
      <RestartButton restarting={restarting} />
    </DrawerItem>
  );
}

// "<instant>, passed: 2 of 3 Machines created since", with no count of what was not read.
function DateWords({ row: { date, count } }: { row: RolloutAfterRow }): ReactElement {
  if (date === undefined) return <>{RESTART_WORDS.notSet}</>;
  return (
    <>
      <span className={styles.instant}>
        <Instant since={date.time} />
      </span>
      {date.passed ? `, ${RESTART_WORDS.passed}${count === undefined ? "" : `: ${count}`}` : ""}
    </>
  );
}

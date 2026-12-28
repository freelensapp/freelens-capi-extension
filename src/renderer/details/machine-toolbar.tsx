/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The actions on a Machine in the toolbar of the two drawers that show one, that of the page of the Machines and that of
// its node in the tree (SPEC-0021, P1; SPEC-0018, G11): the icon Delete. What is offered, written and said comes from
// `machine-actions.ts`; the confirmation and the write are those of `src/renderer/writes`: nothing is sent from here.

import { observer } from "mobx-react";
import { useRef, useState } from "react";
import { StatusMemo } from "../../common/views/context";
import { actionsWithout, deletionPlanOf, machineActionsOf, machineIn } from "../../common/views/machine-actions";
import { fieldsOf, textOf } from "../../common/views/objects";
import { MACHINE_ACTION_WORDS } from "../../common/views/words";
import { openAction } from "../writes/action-state";
import { duration } from "./reference-sections";
import { ToolbarIcon } from "./toolbar-icon";

import type { ReactElement } from "react";

import type { FoundMachine, MachineActions } from "../../common/views/machine-actions";
import type { ClusterSource } from "../reads/cluster-source";

/** The test id that the sessions and the walk of the pass read. */
export const MACHINE_DELETE = "capi-machine-delete";

export interface MachineToolbarProps {
  /** The reads of the view under it, whose stores the open confirmation follows. */
  readonly source: Pick<ClusterSource, "index">;
  readonly namespace: string;
  readonly name: string;
  /** The Cluster whose tree shows the Machine, which holds none of another; the page of the Machines names none. */
  readonly cluster?: string;
}

/** The toolbar of a Machine; nothing until its view read it. */
export function MachineToolbar(props: MachineToolbarProps): ReactElement {
  // Keyed by the address: what it showed of one Machine never passes to the one that the same drawer shows next.
  return <ToolbarOfOne key={`${props.namespace}/${props.name}`} {...props} />;
}

const ToolbarOfOne = observer(({ source, namespace, name, cluster }: MachineToolbarProps): ReactElement | null => {
  const [memo] = useState(() => new StatusMemo());
  const kept = useRef<MachineActions>(undefined);

  // From the reads as they are at each call (P4). A Machine that is not held now has the actions that it had, each off,
  // so that the icon that may have the focus stays.
  const actionsOf = (found: FoundMachine, before: MachineActions | undefined): MachineActions | undefined => {
    if (found.state === "found") return machineActionsOf(source.index(), found.machine, Date.now(), memo);
    return before === undefined ? undefined : actionsWithout(before, found.state);
  };

  memo.sweep();

  const found = machineIn(source.index(), namespace, name);

  if (found.state === "found" && cluster !== undefined && clusterNameOf(found) !== cluster) return null;

  const actions = actionsOf(found, kept.current);

  if (actions === undefined) return null;
  if (found.state === "found") kept.current = actions;

  const confirm = (opener: HTMLElement) => {
    const { object, target } = actions;

    openAction<undefined>(
      {
        title: MACHINE_ACTION_WORDS.deleteTitle(object.name),
        object,
        initial: undefined,
        plan: () =>
          deletionPlanOf(actionsOf(machineIn(source.index(), namespace, name), actions) ?? actions, target, duration),
      },
      opener,
    );
  };

  return (
    <ToolbarIcon
      testId={MACHINE_DELETE}
      icon="delete"
      label={MACHINE_ACTION_WORDS.deleteTitle(name)}
      tooltip={MACHINE_ACTION_WORDS.deleteLabel}
      why={actions.deletion.state === "off" ? actions.deletion.why : undefined}
      onPress={confirm}
    />
  );
});

function clusterNameOf({ machine }: Extract<FoundMachine, { readonly state: "found" }>): string | undefined {
  return textOf(fieldsOf(machine.spec)?.clusterName);
}

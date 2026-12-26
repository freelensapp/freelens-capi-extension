/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The cells of the list of the MachineDeployments (SPEC-0009, "The lists", P2, P3, P6, P8), as pure functions of a row
// of the page, a MachineDeployment with what the status model returns for it, as the cells of the Machines and of the
// MachinePools are (`machine-cells.ts`, `machine-pool-cells.ts`). A mark of state comes from `statusOf` and
// `conditionsOf` alone (SPEC-0003, "How a view uses it"), and so does what the tooltip of the column Up to date says of
// the Machines that wait for a rollout; the counters, the versions and who sets the replicas are facts of the spec and
// of the status, from the cells that every kind with replicas shares (`replica-cells.ts`). The phase is in no cell, as
// SPEC-0004, P10 has it: it reads `ScalingDown` during a rollout with a surge (fact 6).

import { activityCell, flatLinesOf, statusCell } from "./cluster-cells";
import { noteWords } from "./cluster-details";
import { fieldsOf } from "./objects";
import {
  clusterCell,
  countersOf,
  fractionOf,
  MACHINE_DEPLOYMENT_WORKERS,
  replicaHealthCell,
  replicaSearchWords,
  replicasCell,
  replicasSetByTopology,
  versionCell,
} from "./replica-cells";
import { MACHINE_DEPLOYMENT_WORDS } from "./words";

import type { Activity, ActivityName, ObjectStatus } from "../status/index";
import type { ActivityCell, FlatLine, HealthCell, StatusCell } from "./cluster-cells";
import type { MachineDeploymentRow } from "./context";
import type { ReplicaClusterCell, ReplicaHealthCell, ReplicasCell, ReplicaVersionCell } from "./replica-cells";

// The Replicas and the Condition of a MachineDeployment, those that the two kinds of the spec share (SPEC-0009, "The
// lists").
export type DeploymentReplicasCell = ReplicasCell;
export type DeploymentHealthCell = ReplicaHealthCell;

// A part of the tooltip of the column Up to date: what the model returns, under its own word, and the lines of the
// message that it carries, none for one that carries none; a sentence alone has no word over it.
export interface UpToDatePart {
  readonly head: string | undefined;
  readonly lines: readonly FlatLine[];
}

// The up-to-date Machines of the desired (P2), as `1/3`; in its tooltip the counters of the two that are not written,
// then why some Machines are not up to date, empty when both are written and the model returns nothing of them.
export interface UpToDateCell {
  readonly text: string;
  readonly sort: readonly [number, number];
  readonly tooltip: readonly UpToDatePart[];
}

function activityOf(status: ObjectStatus | undefined, name: ActivityName): Activity | undefined {
  const activities = status?.activities;

  return activities?.state === "read" ? activities.activities.find((activity) => activity.name === name) : undefined;
}

// The message that an activity carries, line by line: that of the condition that it comes from.
function messageOf(activity: Activity): FlatLine[] {
  const message = activity.condition?.parsedMessage;

  return message?.state === "read" ? flatLinesOf(message.lines) : [];
}

// The counters that the project has not written, each on its line with why ("The lists", Up to date, When missing).
function notWrittenOf(counters: ReturnType<typeof countersOf>): UpToDatePart[] {
  const lines = counters
    .filter(({ count }) => count === undefined)
    .map(({ label, value }) => ({ indentation: 0, text: `${label}: ${value}` }));

  return lines.length === 0 ? [] : [{ head: undefined, lines }];
}

// Why Machines are not up to date, as the status model returns it (P2), and never as the message of `RollingOut` read
// from the object says it: that message opens with the words that a rollout runs whenever a Machine is not up to date,
// also under `OnDelete` and with the rollouts paused, where the model reads no Rolling out (SPEC-0003, P4;
// core/reconcilers/machinedeployment/machinedeployment_status.go:221-235).
function upToDateTooltip(row: MachineDeploymentRow): UpToDatePart[] {
  const rolling = activityOf(row.status, "Rolling out");

  // Its whole message; then, while the model gives the current MachineSet the activity Scaling up, the message of that
  // one, which alone holds the preflight checks that hold a rollout (fact 7).
  if (rolling !== undefined) {
    const scaling = activityOf(row.current, "Scaling up");
    const held = scaling === undefined ? [] : messageOf(scaling);

    return [
      { head: rolling.name, lines: messageOf(rolling) },
      ...(held.length === 0 ? [] : [{ head: MACHINE_DEPLOYMENT_WORDS.currentMachineSet, lines: held }]),
    ];
  }

  const paused = activityOf(row.status, "Rollout paused");

  // The lines after the first, which is the line that a rollout runs: a cut of a text that the view shows, which
  // decides nothing (SPEC-0003, D4).
  if (paused !== undefined) return [{ head: paused.name, lines: messageOf(paused).slice(1) }];

  const note = row.status.notes.find((entry) => entry.code === "machines-differ-from-spec");
  const words = note === undefined ? undefined : noteWords(note);

  return words === undefined ? [] : [{ head: undefined, lines: [{ indentation: 0, text: words }] }];
}

// The words of a row that its columns show, which the search matches next to the fields that `getSearchFields()` of the
// host gives (P6): those that the two kinds of the spec share, and "paused by spec.paused" while `spec.paused` is true,
// whatever the model says, since a MachineDeployment whose rollouts are paused with no change pending reads Idle and
// Healthy. Who sets the replicas is not among them, which P6 does not name.
export function searchWords(cells: {
  readonly cluster: ReplicaClusterCell;
  readonly version: ReplicaVersionCell;
  readonly rolloutPaused: boolean;
  readonly state:
    | { readonly health: HealthCell; readonly activity: ActivityCell; readonly status: StatusCell }
    | undefined;
}): string[] {
  return [...replicaSearchWords(cells), ...(cells.rolloutPaused ? [MACHINE_DEPLOYMENT_WORDS.rolloutPaused] : [])];
}

// The cells of one row of the list, from the result of the model for its MachineDeployment. The sort of every column is
// a field of its cell; the page sorts the Version by `versionRanks` over `version.wanted`.
export interface MachineDeploymentRowCells {
  readonly cluster: ReplicaClusterCell;
  readonly replicas: DeploymentReplicasCell;
  readonly upToDate: UpToDateCell;
  readonly version: ReplicaVersionCell;
  readonly activity: ActivityCell;
  readonly health: DeploymentHealthCell;
  readonly status: StatusCell;
  readonly search: readonly string[];
  // An input of the model is not loaded yet: the marks of state show the spinner (SPEC-0004, P19).
  readonly pending: boolean;
}

export function rowCells(row: MachineDeploymentRow): MachineDeploymentRowCells {
  const { deployment, pending } = row;
  const [desired, , , , upToDate] = countersOf(deployment, "Machines");
  const cluster = clusterCell(deployment, row.cluster);
  const version = versionCell(deployment, "Machines");
  const activity = activityCell(row.status);
  const health = replicaHealthCell("MachineDeployment", row);
  const status = statusCell(row.conditions);

  return {
    cluster,
    replicas: replicasCell(
      deployment,
      "Machines",
      replicasSetByTopology(deployment, row.cluster, MACHINE_DEPLOYMENT_WORKERS),
    ),
    // The counters are facts of the object; what the model says of the Machines waits for every input of the row, since
    // it may yet say another thing.
    upToDate: {
      ...fractionOf(upToDate.count, desired.count),
      tooltip: [...notWrittenOf([upToDate, desired]), ...(pending ? [] : upToDateTooltip(row))],
    },
    version,
    activity,
    health,
    status,
    search: searchWords({
      cluster,
      version,
      rolloutPaused: fieldsOf(deployment.spec)?.paused === true,
      state: pending ? undefined : { health, activity, status },
    }),
    pending,
  };
}

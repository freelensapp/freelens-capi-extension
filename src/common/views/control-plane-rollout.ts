/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The sections Rollout, Remediation and Certificates of the details of a KubeadmControlPlane (SPEC-0011, P12), as pure
// functions of its row and of the Machines that it controls: what the object holds, in the words of the project, and
// nothing computed from a message. The members come once for the three, with how they are not read.

import { certificatesOf, certificatesThresholdOf, startOf } from "./certificates";
import { activityTone } from "./cluster-cells";
import { messageLines } from "./cluster-details";
import { compareText } from "./cluster-tree";
import { controlledMachinesOf, machineRowOf } from "./context";
import { machineVersionCell } from "./machine-cells";
import { conditionOf } from "./machine-details";
import { countOf, fieldsOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";
import { failuresOf, permissionOf, unreadWhy } from "./reference-sections";
import { rolloutAfterOf } from "./replica-sections";
import { addressOf } from "./tree-address";
import { CONTROL_PLANE_DETAIL_WORDS, REPLICA_DETAIL_WORDS, REPLICA_WORDS } from "./words";

import type { MachineObject, ObjectStatus } from "../status/index";
import type { CertificatesSection, CertificatesThreshold } from "./certificates";
import type { Mark, Time } from "./cluster-cells";
import type { MessageLineView } from "./cluster-details";
import type { ContextIndex, ControlPlaneRow, MachineRow, StatusMemo } from "./context";
import type { Fields } from "./objects";
import type { ReferenceResult, Refused } from "./reference-sections";
import type { RolloutAfter } from "./replica-sections";

export interface MemberResultsInput {
  readonly index: ContextIndex;
  readonly row: ControlPlaneRow;
  readonly now: number;
  readonly memo: StatusMemo;
  // In the tree, what it computed for each of its nodes, by the identity of the node.
  readonly statusOf?: (node: string) => ReferenceResult | undefined;
}

// A Machine that the control plane controls: its conditions, and what the model computes for it, that of its node in the
// tree, else that of its row on the page of the Machines.
export interface MemberResult {
  readonly name: string;
  readonly machine: MachineObject;
  readonly conditions: MachineRow["conditions"];
  readonly result: ReferenceResult;
}

// The rows of a section that has one for each member that it names: the spinner while the Machines load, or why they are
// not read, with the answers of the cluster and, after a refusal, the permission.
export type MemberRows<T> =
  | { readonly state: "pending" }
  | ({ readonly state: "not-read"; readonly why: string } & Refused)
  | { readonly state: "read"; readonly rows: readonly T[] };

// The words of a row, and the lines of its tooltip: why a number is N/A, then what the row means.
export interface RowWords {
  readonly text: string;
  readonly tooltip: readonly string[];
}

// Rollout ("The details", 6)

export interface ControlPlaneStrategy {
  // `spec.rollout.strategy.type` as written; undefined while unset.
  readonly type: string | undefined;
  // "max surge <n>"; undefined with no type.
  readonly surge: RowWords | undefined;
}

// A member whose `UpToDate` is `False`: the mark of SPEC-0008, P4, and the message, nested.
export interface NotUpToDateMember {
  readonly name: string;
  readonly mark: Mark;
  readonly lines: readonly MessageLineView[];
}

export interface ControlPlaneRollout {
  readonly strategy: ControlPlaneStrategy;
  // `spec.rollout.after`; undefined while unset: no row.
  readonly after: RolloutAfter | undefined;
  // "<n> of <m> Machines", N/A in the place of a number that is not written.
  readonly upToDate: RowWords;
  readonly notUpToDate: MemberRows<NotUpToDateMember>;
}

// Remediation ("The details", 7)

// The period of a remediation: a number of seconds, which the component writes as a duration of the host, or undefined
// while unset.
export interface RemediationPeriods {
  readonly retry: number | undefined;
  readonly minHealthy: number | undefined;
}

// `status.lastRemediation`.
export interface LastRemediation {
  readonly machine: string;
  // Whether a Machine of that name is among the members: its name is a button then, and text otherwise.
  readonly member: boolean;
  readonly time: Time | undefined;
  // "retry <n>" or "no retry"; undefined for a count that is not written.
  readonly retry: string | undefined;
}

// A member whose `OwnerRemediated` is present: its reason as written, the state that the model gives its remediation, and
// the message, nested.
export interface PendingRemediation {
  readonly name: string;
  readonly reason: string | undefined;
  // Undefined where the model gives that Machine no activity Remediating, as one that is deleting; "pending" while an
  // input of its result loads.
  readonly state: Mark | "pending" | undefined;
  readonly lines: readonly MessageLineView[];
}

export interface ControlPlaneRemediation {
  // As written, or "no bound".
  readonly maxRetry: string;
  readonly periods: RemediationPeriods;
  // Undefined while the status holds none: "none yet".
  readonly last: LastRemediation | undefined;
  readonly pending: MemberRows<PendingRemediation>;
}

// Certificates ("The details", 9)

export interface MemberCertificates {
  readonly name: string;
  readonly certificates: CertificatesSection;
}

export interface ControlPlaneCertificates {
  readonly threshold: Extract<CertificatesThreshold, { readonly state: "days" | "none" }>;
  // The earliest expiry first, a member that reports no valid date last, then by name.
  readonly members: MemberRows<MemberCertificates>;
}

const CORE = "cluster.x-k8s.io";

// A value as the object writes it: a number, or a text that is not empty; undefined while unset.
function asWritten(value: unknown): string | undefined {
  return typeof value === "number" ? String(value) : textOf(value) || undefined;
}

// Two instants in their order, one that is not known last.
function compareInstants(one: number | undefined, other: number | undefined): number {
  if (one === undefined || other === undefined) return Number(one === undefined) - Number(other === undefined);
  return one - other;
}

// The rows that a section makes of the members: those that `rowOf` gives one, in their order; and, while the members are
// not read, how they are not.
function rowsOf<T>(members: MemberRows<MemberResult>, rowOf: (member: MemberResult) => T | undefined): MemberRows<T> {
  if (members.state !== "read") return members;
  return {
    state: "read",
    rows: members.rows.flatMap((member) => {
      const row = rowOf(member);

      return row === undefined ? [] : [row];
    }),
  };
}

// The Machines that a control plane controls, with their results, the oldest first, then by name. They are those of its
// owner references, never of a label. How they are not read is told as the Machines of a MachinePool are (SPEC-0010, P9).
export function memberResultsOf({ index, row, now, memo, statusOf }: MemberResultsInput): MemberRows<MemberResult> {
  const namespace = namespaceOf(row.object) ?? "";
  const machines = controlledMachinesOf(index, row.object, row.group, namespace);

  if (machines === "pending") return { state: "pending" };
  if (machines === "held") {
    const failures = failuresOf(index.objects.reads, index.objects.machines.key, namespace);

    return {
      state: "not-read",
      why: unreadWhy("kind-not-read"),
      messages: failures.map((failure) => failure.message),
      permission: permissionOf("machines", CORE, failures),
    };
  }
  if (typeof machines === "string") {
    return { state: "not-read", why: REPLICA_DETAIL_WORDS.machinesOutside, messages: [], permission: undefined };
  }

  const createdAt = (machine: MachineObject) => startOf(metadataOf(machine)?.creationTimestamp)?.instant;

  return {
    state: "read",
    rows: machines
      .map((machine) => ({ machine, name: nameOf(machine) ?? "", created: createdAt(machine) }))
      .sort((one, other) => compareInstants(one.created, other.created) || compareText(one.name, other.name))
      .map(({ machine, name }) => {
        const own = machineRowOf(index, machine, now, memo);

        return {
          name,
          machine,
          conditions: own.conditions,
          result: statusOf?.(addressOf(CORE, "Machine", name)) ?? own,
        };
      }),
  };
}

// The strategy with its surge as written (fact 9). A type with no surge says N/A, never the default of the webhook.
function strategyOf(rollout: Fields | undefined): ControlPlaneStrategy {
  const strategy = fieldsOf(rollout?.strategy);
  const type = textOf(strategy?.type) || undefined;

  if (type === undefined) return { type, surge: undefined };

  const surge = asWritten(fieldsOf(strategy?.rollingUpdate)?.maxSurge);

  return {
    type,
    surge: {
      text: CONTROL_PLANE_DETAIL_WORDS.maxSurge(surge ?? "N/A"),
      tooltip: [...(surge === undefined ? [REPLICA_WORDS.notSet] : []), CONTROL_PLANE_DETAIL_WORDS.maxSurgeNote],
    },
  };
}

// How many of the desired Machines are up to date, each number N/A on its own, with why in the tooltip (DESIGN.md).
function upToDateOf(row: ControlPlaneRow): RowWords {
  const count = countOf(fieldsOf(row.object.status)?.upToDateReplicas);
  const desired = countOf(fieldsOf(row.object.spec)?.replicas);

  return {
    text: CONTROL_PLANE_DETAIL_WORDS.upToDateOf(String(count ?? "N/A"), String(desired ?? "N/A")),
    tooltip: [
      ...(count === undefined ? [REPLICA_WORDS.notWritten] : []),
      ...(desired === undefined ? [REPLICA_WORDS.notSet] : []),
      CONTROL_PLANE_DETAIL_WORDS.upToDateNote,
    ],
  };
}

export function rolloutSection(
  row: ControlPlaneRow,
  members: MemberRows<MemberResult>,
  now: number,
): ControlPlaneRollout {
  const rollout = fieldsOf(fieldsOf(row.object.spec)?.rollout);

  return {
    strategy: strategyOf(rollout),
    after: rolloutAfterOf(rollout, now),
    upToDate: upToDateOf(row),
    notUpToDate: rowsOf(members, ({ name, machine, conditions }) => {
      // The mark of `UpToDate` of the Versions of a Machine, which only one that is `False` has (SPEC-0008, P4).
      const { mark } = machineVersionCell(machine, conditions);
      const upToDate = conditionOf(conditions, "UpToDate");

      return mark === undefined || upToDate === undefined
        ? undefined
        : { name, mark, lines: messageLines(upToDate.parsedMessage) };
    }),
  };
}

function lastRemediationOf(row: ControlPlaneRow, members: MemberRows<MemberResult>): LastRemediation | undefined {
  const last = fieldsOf(fieldsOf(row.object.status)?.lastRemediation);
  const machine = textOf(last?.machine) || undefined;

  if (machine === undefined) return undefined;

  const count = countOf(last?.retryCount);

  return {
    machine,
    member: members.state === "read" && members.rows.some(({ name }) => name === machine),
    time: startOf(last?.time)?.time,
    retry: count === undefined ? undefined : CONTROL_PLANE_DETAIL_WORDS.retry(count),
  };
}

// The state that the model gives the remediation of a Machine that has `OwnerRemediated`, the condition that the model
// takes first (SPEC-0003, P21), never one read from its reason here: none for a Machine whose deletion is its one
// activity, as that of a remediation under way.
function remediationStateOf({ status, pending }: ReferenceResult): PendingRemediation["state"] {
  if (pending) return "pending";
  if (status.activities.state !== "read") return undefined;

  const activity = status.activities.activities.find(({ name }) => name === "Remediating");

  return activity === undefined ? undefined : { word: activity.state, tone: activityTone(activity) };
}

export function remediationSection(row: ControlPlaneRow, members: MemberRows<MemberResult>): ControlPlaneRemediation {
  const remediation = fieldsOf(fieldsOf(row.object.spec)?.remediation);

  return {
    maxRetry: asWritten(remediation?.maxRetry) ?? CONTROL_PLANE_DETAIL_WORDS.noBound,
    periods: {
      retry: countOf(remediation?.retryPeriodSeconds),
      minHealthy: countOf(remediation?.minHealthyPeriodSeconds),
    },
    last: lastRemediationOf(row, members),
    pending: rowsOf(members, ({ name, conditions, result }) => {
      // Present with any status: a Machine carries it only while a remediation is pending (SPEC-0003, P21).
      const condition = conditionOf(conditions, "OwnerRemediated");

      return condition === undefined
        ? undefined
        : {
            name,
            reason: condition.reason || undefined,
            state: remediationStateOf(result),
            lines: messageLines(condition.parsedMessage),
          };
    }),
  };
}

// Every member has its row, whatever its labels: the control plane controls it.
export function memberCertificatesSection(
  row: ControlPlaneRow,
  members: MemberRows<MemberResult>,
  now: number,
): ControlPlaneCertificates {
  const threshold = certificatesThresholdOf(row.object);
  const expiryOf = ({ machine }: MemberResult) => startOf(fieldsOf(machine.status)?.certificatesExpiryDate)?.instant;
  const sorted: MemberRows<MemberResult> =
    members.state !== "read"
      ? members
      : {
          state: "read",
          rows: [...members.rows].sort(
            (one, other) => compareInstants(expiryOf(one), expiryOf(other)) || compareText(one.name, other.name),
          ),
        };

  return {
    threshold,
    members: rowsOf(sorted, ({ name, machine }) => ({
      name,
      certificates: certificatesOf(machine, threshold, now),
    })),
  };
}

// The results of the model that these sections rest on, for the clock of the view.
export function memberStatusesOf(members: MemberRows<MemberResult>): readonly ObjectStatus[] {
  return members.state === "read" ? members.rows.map(({ result }) => result.status) : [];
}

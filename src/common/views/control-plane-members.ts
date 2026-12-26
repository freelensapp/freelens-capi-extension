/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The Members of a KubeadmControlPlane (SPEC-0011, P10), as pure functions of its row and of the index of the context,
// one content wherever its details open (P5): the Machines that it controls with what the model returns for them, which
// come once for this section and for those that name some of them (`control-plane-rollout.ts`, P12); the two conditions
// by which it sums up etcd and the components, those Machines counted by their health, and one row for each with what the
// control plane wrote on it. They give identities and never the target of a link. No health of a member is derived here:
// a mark of state is that of the model, by the cells of the list of the Machines (`machine-cells.ts`), and a weight that
// of `conditionsOf` (SPEC-0003, H3, D4). A Machine is a member by its owner references, never by a label.

import { parseTime } from "../parsers/time";
import { activityCell } from "./cluster-cells";
import { conditionViews, subjectKindsOf } from "./cluster-details";
import { controlledMachinesOf, inputStateOf, machineRowOf } from "./context";
import { conditionCell, machineVersionCell } from "./machine-cells";
import { countedMachines, unreadMachines } from "./machine-counts";
import { fieldsOf, metadataOf, nameOf, namespaceOf, textOf, versionOf } from "./objects";
import { gatesOf } from "./replica-sections";
import { addressOf } from "./tree-address";

import type { ConditionsResult, KubeObjectData, MachineObject, ObjectStatus } from "../status/index";
import type { ActivityCell } from "./cluster-cells";
import type { ConditionView, SubjectTarget } from "./cluster-details";
import type { NodeStatus } from "./cluster-tree";
import type { ContextIndex, ControlPlaneRow, StatusMemo } from "./context";
import type { ConditionCell, MachineVersionCell } from "./machine-cells";
import type { MachineCounts } from "./machine-counts";
import type { ReferenceResult } from "./reference-sections";

const CORE = "cluster.x-k8s.io";

export interface ControlPlaneMembersInput {
  readonly index: ContextIndex;
  readonly row: ControlPlaneRow;
  readonly now: number;
  readonly memo: StatusMemo;
  // In the tree, what it computed for each of its nodes, by the identity of the node, so that the marks of a member are
  // those of its row there; the page has none, and the model answers for the Machine as on the page of the Machines.
  readonly statusOf?: (node: string) => NodeStatus | undefined;
}

// The five conditions that have a column, in the order of the columns (fact 7).
export const MEMBER_CONDITIONS = [
  "APIServerPodHealthy",
  "ControllerManagerPodHealthy",
  "SchedulerPodHealthy",
  "EtcdPodHealthy",
  "EtcdMemberHealthy",
] as const;

export type MemberConditionType = (typeof MEMBER_CONDITIONS)[number];

// The two of etcd, which the control plane makes readiness gates of its Machines only when it manages etcd (fact 7).
export const ETCD_CONDITIONS: readonly MemberConditionType[] = ["EtcdPodHealthy", "EtcdMemberHealthy"];

// A condition by which the control plane sums up a part of its members: the row etcd or the row Components.
export interface MembersSummary {
  readonly id: "etcd" | "components";
  readonly type: "EtcdClusterHealthy" | "ControlPlaneComponentsHealthy";
  // Undefined for one that the control plane does not report: N/A, "not written yet".
  readonly condition: ConditionView | undefined;
  // The row etcd of a control plane whose Machines, one at least, carry no readiness gate of etcd: "not managed by this
  // control plane", before the condition that the object still holds; false on the row Components.
  readonly notManaged: boolean;
}

// One row of the table: a Machine that the control plane controls.
export interface ControlPlaneMember {
  readonly namespace: string;
  readonly name: string;
  // The address of its node in the tree of the Cluster (SPEC-0005, P2).
  readonly node: string;
  // The version of its Machine (`versionOf`), which tells the error view of the section that the Machine changed.
  readonly revision: string;
  // `status.nodeRef.name`; undefined for a member with no Node yet.
  readonly nodeName: string | undefined;
  readonly version: MachineVersionCell;
  // An input of the model of the Machine is not loaded yet: the spinner in the place of the marks of its State.
  readonly pending: boolean;
  // Its activities, with no word Idle, and after them its health.
  readonly activity: ActivityCell;
  readonly health: ConditionCell;
  // The conditions of the columns that show, by their type; undefined for one that the Machine does not report.
  readonly conditions: ReadonlyMap<MemberConditionType, ConditionView | undefined>;
}

export interface ControlPlaneMembers {
  // The row etcd, then the row Components.
  readonly summaries: readonly MembersSummary[];
  readonly machines: MachineCounts;
  // The oldest first, by the creation and then the name; empty with no table.
  readonly members: readonly ControlPlaneMember[];
  // The types of the columns of conditions that show: the five, or the first three when no Machine carries a gate of
  // etcd and the template of the control plane names none.
  readonly columns: readonly MemberConditionType[];
}

// A Machine that the control plane controls: its conditions, and what the model returns for it.
export interface MemberResult {
  readonly name: string;
  readonly machine: MachineObject;
  readonly conditions: ConditionsResult;
  readonly result: ReferenceResult;
}

// The members, or the rows that a section makes of them: the spinner while the Machines load, or why they are not read,
// with the answers of the cluster and, after a refusal, the permission.
export type MemberRows<T> =
  | Extract<MachineCounts, { readonly state: "pending" | "not-read" }>
  | { readonly state: "read"; readonly rows: readonly T[] };

// The result of a Machine: in the tree that of its node, so that the two agree, with the conditions of the same context,
// else that of its row on the page of the Machines (P5).
function resultOf({ index, now, memo, statusOf }: ControlPlaneMembersInput, machine: MachineObject): MemberResult {
  const name = nameOf(machine) ?? "";
  const given = statusOf?.(addressOf(CORE, "Machine", name));

  if (given !== undefined) {
    return { name, machine, conditions: memo.conditions(machine, given.context, given.key), result: given };
  }

  const own = machineRowOf(index, machine, now, memo);

  return { name, machine, conditions: own.conditions, result: own };
}

// The instant of the creation of a Machine; one that gives none, which the API server never writes, comes last.
function creationOf(machine: MachineObject): number {
  const created = parseTime(metadataOf(machine)?.creationTimestamp);

  return created.state === "accepted" ? created.instant : Number.POSITIVE_INFINITY;
}

// The oldest first, by the creation and then the name, compared as plain text (P10).
function byCreation(one: MachineObject, other: MachineObject): number {
  const [first, second] = [creationOf(one), creationOf(other)];

  if (first !== second) return first < second ? -1 : 1;
  return (nameOf(one) ?? "") < (nameOf(other) ?? "") ? -1 : 1;
}

// The Machines that a control plane controls, the oldest first, or how they are not read. They are those whose owner
// reference with `controller` set names it, never those of a label or of a name (P10).
export function memberResultsOf(input: ControlPlaneMembersInput): MemberRows<MemberResult> {
  const { index, row } = input;
  const namespace = namespaceOf(row.object) ?? "";
  const machines = controlledMachinesOf(index, row.object, row.group, namespace);

  if (typeof machines === "string") return unreadMachines(index, namespace, machines);
  return { state: "read", rows: [...machines].sort(byCreation).map((machine) => resultOf(input, machine)) };
}

// The results of the model behind the members, whose `changesAt` the view follows (`next-change.ts`).
export function memberStatusesOf(members: MemberRows<MemberResult>): readonly ObjectStatus[] {
  return members.state === "read" ? members.rows.map(({ result }) => result.status) : [];
}

function namesEtcd(readinessGates: unknown): boolean {
  return gatesOf(readinessGates).some(({ type }) => ETCD_CONDITIONS.some((each) => each === type));
}

// Whether the Machines tell that the control plane does not manage etcd (P10, fact 7): it has one at least and none
// carries a gate of etcd. A template that names such a gate itself puts it on every Machine whoever manages etcd, so
// nothing is concluded then, nor from Machines that are not read, of which there is none here.
function etcdNotManaged(controlPlane: KubeObjectData, members: readonly MemberResult[]): boolean {
  const template = fieldsOf(fieldsOf(fieldsOf(controlPlane.spec)?.machineTemplate)?.spec);

  if (namesEtcd(template?.readinessGates)) return false;
  return members.length > 0 && !members.some(({ machine }) => namesEtcd(fieldsOf(machine.spec)?.readinessGates));
}

function viewOf(views: readonly ConditionView[] | undefined, type: string): ConditionView | undefined {
  return views?.find(({ condition }) => condition.type === type);
}

function memberOf(
  row: ControlPlaneRow,
  { name, machine, conditions, result: { status, pending } }: MemberResult,
  columns: readonly MemberConditionType[],
): ControlPlaneMember {
  const views = conditionViews(conditions);
  const activity = activityCell(status);

  return {
    namespace: namespaceOf(machine) ?? "",
    name,
    node: addressOf(CORE, "Machine", name),
    revision: versionOf(machine),
    nodeName: textOf(fieldsOf(fieldsOf(machine.status)?.nodeRef)?.name) || undefined,
    version: machineVersionCell(machine, conditions),
    pending,
    // A member that does nothing shows its health alone (P10).
    activity: { ...activity, marks: activity.marks.filter(({ word }) => word !== "Idle") },
    // The one read of the controllers gives the time to the row of the control plane and to those of its Machines.
    health: conditionCell(status, conditions, row.controllersReadOnce),
    conditions: new Map(columns.map((type) => [type, viewOf(views, type)])),
  };
}

export function controlPlaneMembersOf(row: ControlPlaneRow, members: MemberRows<MemberResult>): ControlPlaneMembers {
  const read = members.state === "read" ? members.rows : [];
  const notManaged = etcdNotManaged(row.object, read);
  const columns = MEMBER_CONDITIONS.filter((type) => !notManaged || !ETCD_CONDITIONS.includes(type));
  // Those of the control plane itself, which stay when its Machines are not read (P10).
  const views = conditionViews(row.conditions);
  const summary = (id: MembersSummary["id"], type: MembersSummary["type"]): MembersSummary => ({
    id,
    type,
    condition: viewOf(views, type),
    notManaged: id === "etcd" && notManaged,
  });

  return {
    summaries: [summary("etcd", "EtcdClusterHealthy"), summary("components", "ControlPlaneComponentsHealthy")],
    machines: members.state === "read" ? countedMachines(members.rows.map(({ result }) => result)) : members,
    members: read.map((member) => memberOf(row, member, columns)),
    columns,
  };
}

// What a name in a message of a control plane opens from its page (P11; SPEC-0004, P18): a Machine that the view read in
// the namespace of the control plane, its details; every other name, that of the control plane itself too, is text.
export function memberSubjectTarget(
  index: ContextIndex,
  controlPlane: KubeObjectData,
  kind: string,
  name: string,
): SubjectTarget {
  const namespace = namespaceOf(controlPlane) ?? "";
  const { key, items } = index.objects.machines;
  const read =
    subjectKindsOf("Machine").includes(kind) &&
    inputStateOf(index.objects.reads, key, namespace) === "given" &&
    items.some((machine) => namespaceOf(machine) === namespace && nameOf(machine) === name);

  return read ? { form: "machine", namespace, name, node: addressOf(CORE, "Machine", name) } : { form: "text" };
}

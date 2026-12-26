/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The cells of the list of Machines (SPEC-0008, "The list", P3, P4), as pure functions of a row of the page, a Machine
// with what the status model returns for it, and of plain data, as the cells of the Clusters are (`cluster-cells.ts`).
// A mark of state comes from `statusOf` and `conditionsOf` alone (SPEC-0003, "How a view uses it"); the role, the name
// of the Node and the versions are facts of the spec and the status of the Machine, not states, and the words are those
// of the project as written (SPEC-0008, "Words"), never reworded.

import { activityCell, conditionOf, healthCell, statusCell } from "./cluster-cells";
import { fieldsOf, nameOf, textOf } from "./objects";
import { MACHINE_WORDS } from "./words";

import type { ConditionsResult, KubeObjectData, MachineObject, ObjectStatus } from "../status/index";
import type { ActivityCell, HealthCell, Mark, StatusCell } from "./cluster-cells";
import type { MachineClusterInput, MachineRow } from "./context";

// The label of a control plane Machine, present with an empty value (SPEC-0008, fact 3; api/core/v1beta2/machine_types.go:31).
const CONTROL_PLANE_LABEL = "cluster.x-k8s.io/control-plane";

// A name that sorts after every name, for a cell with none (SPEC-0004, P28).
const LAST = "\uffff";

export type Role = typeof MACHINE_WORDS.controlPlane | typeof MACHINE_WORDS.worker;

// The role of a Machine (SPEC-0008, "The list", Role; fact 3): Control plane when the label is present, whatever its
// value, else Worker.
export function roleOf(machine: KubeObjectData): Role {
  const labels = fieldsOf(fieldsOf(machine.metadata)?.labels);

  return labels !== undefined && Object.hasOwn(labels, CONTROL_PLANE_LABEL)
    ? MACHINE_WORDS.controlPlane
    : MACHINE_WORDS.worker;
}

export interface RoleCell {
  readonly text: Role;
  // Control plane first (SPEC-0008, "The list", Role).
  readonly sort: 0 | 1;
}

export function roleCell(machine: KubeObjectData): RoleCell {
  const text = roleOf(machine);

  return { text, sort: text === MACHINE_WORDS.controlPlane ? 0 : 1 };
}

// The Cluster of a Machine (SPEC-0008, "The list", Cluster): `spec.clusterName`, a link when the view read the Cluster,
// else text with why in the tooltip (SPEC-0004, P18); the sort is the triple of the Cluster, the Role and the name
// (P3), which the callback of the page returns as the counters of SPEC-0004, P28 return arrays, the role written as
// "0" or "1" so that the array holds one type.
export interface ClusterCell {
  readonly text: string;
  readonly link: boolean;
  readonly tooltip: string | undefined;
  readonly sort: readonly [string, string, string];
}

// Why an object of Cluster API that another names in its namespace is text and no link (SPEC-0004, P18), by the kind
// and its plural, from how the context gives that object: the Cluster of an object (SPEC-0008, "The list", Cluster),
// and the MachineDeployment of a MachineSet (SPEC-0009, P4, P11).
export function referenceWords(
  kind: string,
  noun: string,
  state: Exclude<MachineClusterInput, object>,
  name: string,
  namespace: string,
): string {
  switch (state) {
    case "pending":
      return `The ${noun} of this namespace are still loading.`;
    case "held":
      return `The ${noun} of this namespace could not be read, and are held back until a load of them ends well.`;
    case "not-read":
      return `The ${noun} of the namespace ${namespace} are not read: it is not selected in the namespace filter.`;
    case "not-found":
      return `No ${kind} named ${name} in the namespace ${namespace}, which was read.`;
    case "not-served":
      return `This cluster serves no ${kind} at cluster.x-k8s.io/v1beta2.`;
  }
}

// The same words of the Cluster that an object names; undefined for a Cluster that the view read. The lists of the
// Machines and of the kinds with replicas share it (SPEC-0009, "The lists", Cluster; SPEC-0010, "The list", Cluster).
export function clusterLinkWords(cluster: MachineClusterInput, name: string, namespace: string): string | undefined {
  return typeof cluster === "object" ? undefined : referenceWords("Cluster", "Clusters", cluster, name, namespace);
}

export function clusterCell(row: MachineRow): ClusterCell {
  const { machine } = row;
  const name = textOf(fieldsOf(machine.spec)?.clusterName);
  const namespace = textOf(fieldsOf(machine.metadata)?.namespace) ?? "";
  const link = typeof row.cluster === "object";

  // The schema requires `spec.clusterName`, so the N/A only guards an object stored before a definition that required
  // it (AGENTS.md, "Adding an API", step 1), a state that no rule of the spec names.
  return {
    text: name === undefined || name === "" ? "N/A" : name,
    link,
    tooltip:
      name === undefined || name === ""
        ? "spec.clusterName is not set"
        : clusterLinkWords(row.cluster, name, namespace),
    sort: [name ?? LAST, String(roleCell(machine).sort), nameOf(machine) ?? ""],
  };
}

// The Node of a Machine (SPEC-0008, "The list", Node): `status.nodeRef.name`; with the mark Gone once the Node was
// deleted, from `NodeHealthy` `False` `NodeDeleted` (SPEC-0001, R2.44), its message in the tooltip; N/A with the reason
// and the message of `NodeReady` while there is no Node (fact 5). Those with none sort last.
export interface NodeCell {
  readonly text: string;
  readonly gone: boolean;
  readonly tooltip: readonly string[];
  readonly sort: string;
}

export function nodeCell(machine: MachineObject, conditions: ConditionsResult): NodeCell {
  const name = textOf(fieldsOf(fieldsOf(machine.status)?.nodeRef)?.name);

  if (name === undefined || name === "") {
    const ready = conditionOf(conditions, "NodeReady");
    const tooltip =
      ready === undefined
        ? ["No Node: the Machine reports no NodeReady condition."]
        : [
            `No Node: NodeReady is ${ready.status ?? "not written"}${ready.reason === undefined ? "" : `, ${ready.reason}`}.`,
            ...(ready.message === undefined || ready.message === "" ? [] : [ready.message]),
          ];

    return { text: "N/A", gone: false, tooltip, sort: LAST };
  }

  const healthy = conditionOf(conditions, "NodeHealthy");
  const gone = healthy?.status === "False" && healthy.reason === "NodeDeleted";
  const tooltip = gone
    ? [
        `${MACHINE_WORDS.gone}: NodeHealthy is False, NodeDeleted.`,
        ...(healthy.message === undefined || healthy.message === "" ? [] : [healthy.message]),
      ]
    : [];

  return { text: name, gone, tooltip, sort: name };
}

// The version of a Machine (SPEC-0008, P4): `spec.version`, the version wanted; when the kubelet reports another,
// both, "wanted <a>, reported <b>"; with the mark of `UpToDate` when the Machine has it: Updating in the tone of
// progress while its writer says so, Not up to date in the tone of a warning for `False` with another reason, with the
// first line of its message in the tooltip, and none when it is `True` or absent (fact 7). N/A with "not set" when
// `spec.version` is unset. The list sorts on the version wanted, through `versionRanks` of `cluster-cells.ts`.
export interface MachineVersionCell {
  readonly text: string;
  readonly wanted: string | undefined;
  readonly reported: string | undefined;
  readonly mark: Mark | undefined;
  readonly tooltip: readonly string[];
}

function upToDateMark(conditions: ConditionsResult): { mark: Mark; line: string } | undefined {
  const upToDate = conditionOf(conditions, "UpToDate");

  if (upToDate === undefined || upToDate.status !== "False") return undefined;

  const word = upToDate.reason === "Updating" ? MACHINE_WORDS.updating : MACHINE_WORDS.notUpToDate;
  const first = (upToDate.message ?? "").split("\n")[0].trim();

  return {
    mark: { word, tone: word === MACHINE_WORDS.updating ? "info" : "warning" },
    line: first === "" ? word : `${word}: ${first}`,
  };
}

export function machineVersionCell(machine: MachineObject, conditions: ConditionsResult): MachineVersionCell {
  const written = textOf(fieldsOf(machine.spec)?.version);
  const wanted = written === undefined || written === "" ? undefined : written;
  const kubelet = textOf(fieldsOf(fieldsOf(machine.status)?.nodeInfo)?.kubeletVersion);
  const reported = kubelet === undefined || kubelet === "" ? undefined : kubelet;
  const upToDate = upToDateMark(conditions);
  const text =
    wanted === undefined
      ? "N/A"
      : reported === undefined || reported === wanted
        ? wanted
        : `${MACHINE_WORDS.wanted} ${wanted}, ${MACHINE_WORDS.reported} ${reported}`;

  return {
    text,
    wanted,
    reported,
    mark: upToDate?.mark,
    tooltip: [
      `Wanted: ${wanted ?? "not set"}`,
      `Reported: ${reported ?? "N/A, the Node has reported no kubelet version"}`,
      ...(upToDate === undefined ? [] : [upToDate.line]),
    ],
  };
}

// The Condition of a Machine (SPEC-0008, "The list", Condition; SPEC-0004, P12): the health as `healthCell` gives it;
// for a deleting Machine, to which the model gives no health, the stage of its deletion, the reason of the condition
// `Deleting` as written (fact 9), for the tooltip of its N/A.
export interface ConditionCell extends HealthCell {
  readonly deletingStage: string | undefined;
}

export function conditionCell(
  status: ObjectStatus,
  conditions: ConditionsResult,
  controllersReadOnce?: number,
): ConditionCell {
  const health = healthCell(status, controllersReadOnce);
  const deleting = health.none === "deleting" ? conditionOf(conditions, "Deleting") : undefined;

  return { ...health, deletingStage: deleting?.reason };
}

// Why a Machine has no health, for the tooltip of its N/A, in its list and among the Members of its control plane
// (SPEC-0008, "The list"; SPEC-0011, P10).
export function noHealthWords(cell: ConditionCell): string {
  if (cell.none !== "deleting") return "No health";
  return `No health: the Machine is deleting${cell.deletingStage === undefined ? "" : `, at the stage ${cell.deletingStage}`}`;
}

// The words of a row that its columns show, which the search matches next to the fields that `getSearchFields()` of
// the host gives (P3): the Cluster, the role, the Node and its mark Gone, the provider ID, the version wanted and the
// version reported with the mark of `UpToDate`, the health, stale, each activity with its state, and the headline of
// `Ready`. The marks of the domain columns are words too, beyond the letter of P3, so that typing one leaves the
// Machines that carry it, as typing a health does (decided while implementing, under the delegation for M2; SPEC-0008,
// "Notes and deviations"). The marks of state of a row whose inputs are still loading show the spinner, and give no word.
export function searchWords(cells: {
  readonly cluster: ClusterCell;
  readonly role: RoleCell;
  readonly node: NodeCell;
  readonly providerID: string | undefined;
  readonly version: MachineVersionCell;
  readonly health: ConditionCell | undefined;
  readonly activity: ActivityCell | undefined;
  readonly status: StatusCell;
}): string[] {
  return [
    ...(cells.cluster.text === "N/A" ? [] : [cells.cluster.text]),
    cells.role.text,
    ...(cells.node.text === "N/A" ? [] : [cells.node.text]),
    ...(cells.node.gone ? [MACHINE_WORDS.gone] : []),
    ...(cells.providerID === undefined ? [] : [cells.providerID]),
    ...(cells.version.wanted === undefined ? [] : [cells.version.wanted]),
    ...(cells.version.reported === undefined ? [] : [cells.version.reported]),
    ...(cells.version.mark === undefined ? [] : [cells.version.mark.word]),
    ...(cells.health?.mark === undefined ? [] : [cells.health.mark.word]),
    ...(cells.health !== undefined && cells.health.stale.length > 0 ? ["stale"] : []),
    ...(cells.activity?.marks ?? []).flatMap((mark) => [mark.word, ...(mark.state === undefined ? [] : [mark.state])]),
    ...(cells.status.reported ? [cells.status.text] : []),
  ];
}

// The cells of one row of the list, from the result of the model for its Machine.
export interface MachineRowCells {
  readonly cluster: ClusterCell;
  readonly role: RoleCell;
  readonly node: NodeCell;
  readonly version: MachineVersionCell;
  readonly activity: ActivityCell;
  readonly health: ConditionCell;
  readonly status: StatusCell;
  readonly search: readonly string[];
  // An input of the model is not loaded yet: the marks of state show the spinner (SPEC-0004, P19).
  readonly pending: boolean;
}

export function rowCells(row: MachineRow): MachineRowCells {
  const { machine, conditions } = row;
  const cluster = clusterCell(row);
  const role = roleCell(machine);
  const node = nodeCell(machine, conditions);
  const version = machineVersionCell(machine, conditions);
  const activity = activityCell(row.status);
  const health = conditionCell(row.status, conditions, row.controllersReadOnce);
  // The condition that sums a Machine up is `Ready` (SPEC-0004, P11, applied to Ready).
  const status = statusCell(conditions, "Ready");
  const providerID = textOf(fieldsOf(machine.spec)?.providerID);
  const words = { cluster, role, node, providerID, version, status };

  return {
    cluster,
    role,
    node,
    version,
    activity,
    health,
    status,
    search: row.pending
      ? searchWords({ ...words, health: undefined, activity: undefined })
      : searchWords({ ...words, health, activity }),
    pending: row.pending,
  };
}

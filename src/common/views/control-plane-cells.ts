/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The cells of the list of the control planes (SPEC-0011, "The list", P2, P8, P9), as pure functions of a row of the
// page, a control plane with what the status model returns for it, as the cells of the Machines and of the MachinePools
// are (`machine-cells.ts`, `machine-pool-cells.ts`). A mark of state comes from `statusOf` and `conditionsOf` alone
// (SPEC-0003, "How a view uses it"). The Cluster, the counters, the versions and Initialized are facts that the
// contract asks of a control plane of any provider (fact 15), read by the fields of the contract of the row (P8), and
// the words are those of the project as written (SPEC-0011, "Words"), never reworded. What another view shows of the
// same fact is its function, called here: the counters of the tree, the versions and the label of the topology of the
// kinds with replicas (`replica-cells.ts`), and the marks of the Clusters.

import { activityCell, healthCell, statusCell as summaryCell } from "./cluster-cells";
import { clusterLinkWords } from "./machine-cells";
import { fieldsOf, labelOf, nameOf, namespaceOf, textOf } from "./objects";
import { isKubeadmControlPlane } from "./references";
import { LAST, noVersionWords, numberOfTopology, setByAnswers, TOPOLOGY_OWNED, versionCellOf } from "./replica-cells";
import { controlPlaneNodeUnit, replicaCounters, replicasOf } from "./tree-cells";
import { CONTRACT_BASIS_WORDS, CONTROL_PLANE_WORDS, MACHINE_POOL_WORDS, REPLICA_WORDS } from "./words";

import type { ObjectStatus } from "../status/index";
import type { ActivityCell, HealthCell, StatusCell } from "./cluster-cells";
import type { ControlPlaneRow } from "./context";
import type { ObjectVersions, ReplicasAnswer, ReplicasSetBy, ReplicaVersionCell } from "./replica-cells";

// The Cluster of a control plane (P2): the Cluster that names it, a link to its details, with the names of the others
// that name it in the tooltip; else the value of the label of the name of its Cluster as text, or N/A with no such
// label, with why in the tooltip. It sorts by the pair of the Cluster and the name, which the callback of the page
// returns as an array, a control plane that no Cluster read names last.
export interface ControlPlaneClusterCell {
  readonly text: string;
  readonly link: boolean;
  readonly tooltip: readonly string[];
  readonly sort: readonly [string, string];
}

// Why the view has no Cluster for a control plane: none of its namespace, which was read, names it (P2); else in the
// words of the lists of the Machines and of the MachinePools for Clusters that the view did not read.
function noClusterWords({ cluster, object }: Pick<ControlPlaneRow, "cluster" | "object">): readonly string[] {
  const namespace = namespaceOf(object) ?? "";

  if (cluster.state === "named") return [];
  if (cluster.state === "unnamed") return [CONTROL_PLANE_WORDS.noCluster(namespace)];

  const why = clusterLinkWords(cluster.state, cluster.label ?? "", namespace);

  return why === undefined ? [] : [why];
}

export function clusterCell(row: ControlPlaneRow): ControlPlaneClusterCell {
  const { cluster } = row;
  const name = nameOf(row.object) ?? "";

  if (cluster.state === "named") {
    const text = nameOf(cluster.object) ?? "";

    return {
      text,
      link: true,
      tooltip: cluster.others.length === 0 ? [] : [CONTROL_PLANE_WORDS.otherClusters(cluster.others)],
      sort: [text, name],
    };
  }
  return {
    text: cluster.label ?? "N/A",
    link: false,
    tooltip: [
      ...noClusterWords(row),
      ...(cluster.label === undefined ? [] : [CONTROL_PLANE_WORDS.clusterLabel(cluster.label)]),
    ],
    sort: [LAST, name],
  };
}

// The kind of a control plane as written (P8), the one column that tells a KubeadmControlPlane from a control plane of
// another provider, with its group in the tooltip and, while the object reports so, a field that the project reads with
// no test of the contract (fact 15), that it is externally managed.
export interface ControlPlaneKindCell {
  readonly text: string;
  readonly tooltip: readonly string[];
  readonly externallyManaged: boolean;
  readonly sort: readonly [string, string];
}

export function kindCell({ group, kind, object }: ControlPlaneRow): ControlPlaneKindCell {
  const externallyManaged = fieldsOf(object.status)?.externalManagedControlPlane === true;

  return {
    text: kind,
    tooltip: [`${kind} of ${group}`, ...(externallyManaged ? [CONTROL_PLANE_WORDS.externallyManagedNote] : [])],
    externallyManaged,
    sort: [kind, nameOf(object) ?? ""],
  };
}

// Who sets `spec.replicas` of a control plane (P8; SPEC-0009, P8), for one that carries the label that a topology gives
// the objects that it owns, and nothing for any other: whether `spec.topology.controlPlane.replicas` of its Cluster is
// set, or that its Cluster has no topology; with no Cluster that the view read, "Not read." and why, never another
// answer; and "pending" while the Clusters load, the spinner of the host in its place. It is an answer of the kinds with
// replicas (`topologyAnswer` of `replica-cells.ts`), which look for the entry of an object in a list of the topology; a
// control plane is no entry of a list.
function topologyAnswerOf(row: Pick<ControlPlaneRow, "cluster" | "object">): ReplicasAnswer | "pending" | undefined {
  const { cluster } = row;

  if (labelOf(row.object, TOPOLOGY_OWNED) === undefined) return undefined;
  if (cluster.state === "pending") return "pending";
  if (cluster.state !== "named") return { text: REPLICA_WORDS.notRead, tooltip: noClusterWords(row) };

  const topology = fieldsOf(fieldsOf(cluster.object.spec)?.topology);

  if (topology === undefined) return { text: REPLICA_WORDS.noTopology, tooltip: [] };

  return numberOfTopology(fieldsOf(topology.controlPlane)?.replicas, row.object);
}

// Who sets the replicas of a control plane, for the row Desired of its details (P8): the answer above, its Cluster the
// target when the topology sets the number, and no bounds of an autoscaler.
export function replicasSetBy(row: Pick<ControlPlaneRow, "cluster" | "object">): ReplicasSetBy {
  return setByAnswers(topologyAnswerOf(row));
}

// The versions of a control plane, which its cell and the rows of its details take (P8; "The details", 8).
export function versionsOf(row: ControlPlaneRow): ObjectVersions {
  const status = fieldsOf(row.object.status);
  const word = controlPlaneNodeUnit(row);
  const deprecated = textOf(status?.version) || undefined;

  return {
    wanted: fieldsOf(row.object.spec)?.version,
    versions: status?.versions,
    word,
    noneWhy: noVersionWords(row.object, word),
    ...(deprecated === undefined ? {} : { deprecated }),
  };
}

// Whether a control plane is of a kind that keeps no replicas: of another provider, with neither `spec.replicas` nor a
// counter of its contract (P14, 4; fact 15), and with no scale on that field in its definition (SPEC-0018, P1).
export function keepsNoReplicas({ group, kind, object, contract, scalesReplicas }: ControlPlaneRow): boolean {
  return (
    !isKubeadmControlPlane(group, kind) &&
    scalesReplicas !== true &&
    replicaCounters(object, contract).every(({ count }) => count === undefined)
  );
}

// The Replicas of a control plane ("The list", Replicas; P8): the available of the desired, as `2/3`, and every counter
// in the tooltip in the word of what it counts, Machines or replicas (SPEC-0028, P10), by the fields of its contract,
// as the tree shows them; who sets the desired stands after it, on the first line, with why on the next. N/A alone,
// with "a kind that keeps no replicas", for a control plane of another provider that writes neither `spec.replicas` nor
// a counter (fact 15); a KubeadmControlPlane keeps them, and a kind whose definition gives it a scale (SPEC-0018, F16),
// so their numbers read "not written yet" (decided while implementing, under the delegation for M2). It sorts by the available, then the desired, a number not written last
// (SPEC-0004, P28).
export interface ControlPlaneReplicasCell {
  readonly text: string;
  readonly tooltip: readonly string[];
  // The words of who sets the desired, which the search matches (P9).
  readonly setBy: string | undefined;
  // The Clusters that would tell it still load: the page shows the spinner of the host after the first line.
  readonly setByPending: boolean;
  readonly sort: readonly [number, number];
}

export function replicasCell(row: ControlPlaneRow): ControlPlaneReplicasCell {
  const { object, contract } = row;
  const counters = replicaCounters(object, contract);
  const sort = [counters[3].count ?? Number.POSITIVE_INFINITY, counters[0].count ?? Number.POSITIVE_INFINITY] as const;

  if (keepsNoReplicas(row)) {
    return { text: "N/A", tooltip: [CONTROL_PLANE_WORDS.noReplicas], setBy: undefined, setByPending: false, sort };
  }

  const cell = replicasOf(object, contract, controlPlaneNodeUnit(row));
  const [desired, ...others] = cell.tooltip.map((line) => line.text);
  const answer = topologyAnswerOf(row);
  const setBy = answer === "pending" ? undefined : answer;

  return {
    text: cell.text,
    tooltip: [setBy === undefined ? desired : `${desired}, ${setBy.text}`, ...(setBy?.tooltip ?? []), ...others],
    setBy: setBy?.text,
    setByPending: answer === "pending",
    sort,
  };
}

// The Version of a control plane (P8), by the rule of SPEC-0010, P5, whose function gives it: `spec.version`, the
// version wanted, and, only when `status.versions` holds another, both, with the count of each in the tooltip in the
// word of the counters, or why none is reported, as of a MachineDeployment (SPEC-0009, "Notes and deviations"). A
// control plane that writes no `status.versions` gives the `status.version` that it writes,
// with the label "deprecated" in the tooltip (SPEC-0028, P11). It carries no mark of `UpToDate`, which is of a Machine.
// The list sorts on the version wanted, through `versionRanks` of `cluster-cells.ts`.
export type ControlPlaneVersionCell = ReplicaVersionCell;

export function versionCell(row: ControlPlaneRow): ControlPlaneVersionCell {
  const written = versionsOf(row);
  const cell = versionCellOf(written);

  if (cell.reported.length > 0 || written.deprecated === undefined) return cell;
  return {
    ...versionCellOf({ ...written, versions: [{ version: written.deprecated }] }),
    tooltip: [cell.tooltip[0], `Reported (${MACHINE_POOL_WORDS.deprecated}): ${written.deprecated}`],
  };
}

// Initialized (P8; SPEC-0004, P27), the one fact that the contract asks of every control plane (fact 15), from the
// field of its contract: Yes when it is true, No on an object with a status where it is not, and Unknown on an object
// with no status yet, which the tooltip says. It sorts No, then Unknown, then Yes.
export interface ControlPlaneInitializedCell {
  readonly text: "Yes" | "No" | "Unknown";
  readonly tooltip: string;
  readonly sort: 0 | 1 | 2;
}

export function initializedCell({ object, contract }: ControlPlaneRow): ControlPlaneInitializedCell {
  const status = fieldsOf(object.status);

  if (status === undefined) {
    return {
      text: "Unknown",
      tooltip: `${CONTROL_PLANE_WORDS.initialized("Unknown")}, ${CONTROL_PLANE_WORDS.noStatus}`,
      sort: 1,
    };
  }

  const initialized =
    contract === "v1beta1" ? status.initialized : fieldsOf(status.initialization)?.controlPlaneInitialized;

  return initialized === true
    ? { text: "Yes", tooltip: CONTROL_PLANE_WORDS.initialized("Yes"), sort: 2 }
    : { text: "No", tooltip: CONTROL_PLANE_WORDS.initialized("No"), sort: 0 };
}

// The Condition of a control plane ("The list", Condition; SPEC-0004, P12): the health as `healthCell` gives it, with
// the lines of its tooltip: the types of the issues that the model returns, as written (P9); for a deleting one, to
// which the model gives no health, that it is deleting and, where it writes a `Deleting`, its reason as written and the
// first line of its message (fact 13), from the activity of the model, which leaves out one that is still `False`,
// written before the deletion.
export interface ControlPlaneConditionCell extends HealthCell {
  readonly tooltip: readonly string[];
  // The types of the issues, which the search matches (P9).
  readonly issues: readonly string[];
}

function deletionLines({ activities }: ObjectStatus): readonly string[] {
  const deleting =
    activities.state === "read" ? activities.activities.find((activity) => activity.name === "Deleting") : undefined;
  const line = deleting?.condition?.message?.split("\n")[0].trim();

  return [deleting?.condition?.reason, line].filter((text): text is string => text !== undefined && text !== "");
}

export function conditionCell({ kind, status, controllersReadOnce }: ControlPlaneRow): ControlPlaneConditionCell {
  const cell = healthCell(status, controllersReadOnce);
  const { health } = status;
  const weighing = health.health === "none" ? [] : health.issues;
  const issues = [...new Set(weighing.flatMap((issue) => (issue.form === "condition" ? [issue.type] : [])))];

  if (cell.none === "deleting") {
    return { ...cell, tooltip: [REPLICA_WORDS.deleting(kind), ...deletionLines(status)], issues };
  }
  return {
    ...cell,
    tooltip: issues.length === 0 ? [] : [`${CONTROL_PLANE_WORDS.issues}: ${issues.join(", ")}`],
    issues,
  };
}

// The type of the condition that sums a control plane up ("The list", Status): `Available`, and, for a control plane of
// another provider, `Ready` when it writes no `Available` and writes that one, as the model sums such an object up
// (SPEC-0003, P15; `src/common/status/providers.ts`).
export function summaryTypeOf({ group, kind, conditions }: ControlPlaneRow): "Available" | "Ready" {
  const writes = (type: string) =>
    conditions.state === "read" && conditions.conditions.some((condition) => condition.type === type);

  return !isKubeadmControlPlane(group, kind) && !writes("Available") && writes("Ready") ? "Ready" : "Available";
}

// The Status of a control plane ("The list", Status; SPEC-0004, P11): the headline of the message of the condition that
// sums it up, else its reason, with the whole message for the tooltip. While it writes none, that it is ready by its
// contract, when the model says so of one of another provider (SPEC-0003, P15), else N/A with "not written yet".
export interface ControlPlaneStatusCell extends StatusCell {
  // Why it is N/A; undefined for a condition that is written, whose lines are those of its message.
  readonly none: string | undefined;
}

export function statusCell(row: ControlPlaneRow): ControlPlaneStatusCell {
  const { health } = row.status;

  if (health.health !== "none" && health.restsOn.form === "contract") {
    const lines = CONTRACT_BASIS_WORDS.why(health.restsOn.field).map((text) => ({ indentation: 0, text }));

    return { text: CONTRACT_BASIS_WORDS.ready, lines, reported: true, none: undefined };
  }

  const cell = summaryCell(row.conditions, summaryTypeOf(row));

  return { ...cell, none: cell.reported ? undefined : REPLICA_WORDS.notWritten };
}

// The words of a row that its columns show, each once, which the search matches next to the fields that
// `getSearchFields()` of the host gives (P9): the Cluster, the kind and its group, the version wanted and the versions
// reported, "Initialized: <word>", "externally managed", the health, stale, each activity with its state, the text of
// the Status, the types of the issues, and who sets the replicas. The Unknown of the Activity is among them, as in the
// list of the Clusters, since here it tells one control plane from another. They are made at each call, since they
// change while the control plane keeps its version: with its Cluster, its Machines, the health checks and the
// controllers. The marks of state of a row whose inputs are still loading show the spinner, and give no word; the
// Status, which the model reads from the conditions of the object alone, gives its text.
export function searchWords(
  row: ControlPlaneRow,
  cells: Omit<ControlPlaneRowCells, "search" | "pending">,
): readonly string[] {
  const { cluster, kind, replicas, version, initialized, activity, condition, status } = cells;
  const marks = row.pending
    ? []
    : [
        // The word stale stands beside the health: a cell with none reads N/A alone.
        ...(condition.mark === undefined
          ? []
          : [condition.mark.word, ...(condition.stale.length > 0 ? ["stale"] : [])]),
        ...activity.marks.flatMap((mark) => [mark.word, ...(mark.state === undefined ? [] : [mark.state])]),
        ...condition.issues,
      ];

  return [
    ...new Set([
      ...(cluster.text === "N/A" ? [] : [cluster.text]),
      kind.text,
      row.group,
      ...(version.wanted === undefined ? [] : [version.wanted]),
      ...version.reported,
      CONTROL_PLANE_WORDS.initialized(initialized.text),
      ...(kind.externallyManaged ? [CONTROL_PLANE_WORDS.externallyManaged] : []),
      ...marks,
      ...(status.reported && status.text !== "N/A" ? [status.text] : []),
      ...(replicas.setBy === undefined ? [] : [replicas.setBy]),
    ]),
  ];
}

// The cells of one row of the list, from the row alone. The sort of every column but the Version, the Name, the
// Namespace and the Age is a field of its cell, that of the Status its text; the page sorts the Version by
// `versionRanks` over `version.wanted`.
export interface ControlPlaneRowCells {
  readonly cluster: ControlPlaneClusterCell;
  readonly kind: ControlPlaneKindCell;
  readonly replicas: ControlPlaneReplicasCell;
  readonly version: ControlPlaneVersionCell;
  readonly initialized: ControlPlaneInitializedCell;
  readonly activity: ActivityCell;
  readonly condition: ControlPlaneConditionCell;
  readonly status: ControlPlaneStatusCell;
  readonly search: readonly string[];
  // An input of the model is not loaded yet: the marks of state show the spinner (SPEC-0004, P19).
  readonly pending: boolean;
}

export function rowCells(row: ControlPlaneRow): ControlPlaneRowCells {
  const cells = {
    cluster: clusterCell(row),
    kind: kindCell(row),
    replicas: replicasCell(row),
    version: versionCell(row),
    initialized: initializedCell(row),
    activity: activityCell(row.status),
    condition: conditionCell(row),
    status: statusCell(row),
  };

  return { ...cells, search: searchWords(row, cells), pending: row.pending };
}

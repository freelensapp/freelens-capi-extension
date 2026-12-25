/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The cells that the lists of the kinds with replicas share (SPEC-0009, "The lists", P3, P8; SPEC-0010, "The list",
// P5, P7), as pure functions of the plain data of an object and of how the view read its Cluster: the counters, a
// number of a desired one, who sets the replicas from the topology of the Cluster with the bounds of an autoscaler,
// the version wanted with the versions reported, and the Cluster of the object. They are facts of the spec and of the
// status, never a state: no health, no activity and no tone comes from here (SPEC-0003, "How a view uses it"). What a
// kind alone has stays with its own cells, as the field that gives the word of the counters of a MachinePool and "set
// outside Cluster API" do (`machine-pool-cells.ts`).

import { countIn } from "./cluster-cells";
import { clusterLinkWords } from "./machine-cells";
import { annotationOf, countOf, fieldsOf, labelOf, listOf, nameOf, namespaceOf, textOf } from "./objects";
import { MACHINE_WORDS, REPLICA_WORDS } from "./words";

import type { KubeObjectData } from "../status/index";
import type { CountedUnit } from "./cluster-cells";
import type { MachineClusterInput } from "./context";
import type { ClusterCell } from "./machine-cells";

// A name that sorts after every name, for a cell with none (SPEC-0004, P28).
const LAST = "\uffff";

// The label that a topology gives what it owns (SPEC-0001, R4.50 to R4.52), and the two annotations of the bounds of an
// autoscaler (api/core/v1beta2/common_types.go:33, 195, 205).
const TOPOLOGY_OWNED = "topology.cluster.x-k8s.io/owned";
const AUTOSCALER_MIN = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size";
const AUTOSCALER_MAX = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size";

// Who sets the replicas (SPEC-0009, P8; SPEC-0010, P7)

// The workers of a topology that make the objects of a kind: the kind, the list of `spec.topology.workers` that holds
// their entries, and the label that names the entry of an object.
export interface TopologyWorkers {
  readonly kind: string;
  readonly list: "machineDeployments" | "machinePools";
  readonly nameLabel: string;
}

// The workers of the MachineDeployments (SPEC-0009, P8; api/core/v1beta2/common_types.go:37).
export const MACHINE_DEPLOYMENT_WORKERS: TopologyWorkers = {
  kind: "MachineDeployment",
  list: "machineDeployments",
  nameLabel: "topology.cluster.x-k8s.io/deployment-name",
};

// Who sets `spec.replicas` of an object: the answers, that of the topology first, each a link to the details of the
// Cluster or text; their text, joined by a comma; the lines of their tooltip; the bounds of an autoscaler; and the
// words that a search may match (SPEC-0010, P13). While the Clusters of an object that a topology owns still load, the
// answer of the topology is pending: the view says nothing of it, and the spinner of the host stands in its place,
// never "Not read.", which is an answer.
export interface ReplicasSetBy {
  readonly answers: readonly { readonly text: string; readonly cluster: boolean }[];
  readonly text: string | undefined;
  readonly tooltip: readonly string[];
  readonly bounds: { readonly text: string; readonly tooltip: string } | undefined;
  readonly search: readonly string[];
  readonly pending: boolean;
}

interface TopologyAnswer {
  readonly text: string;
  readonly cluster: boolean;
  readonly tooltip: readonly string[];
}

// The answer of the topology for an object that carries `topology.cluster.x-k8s.io/owned` (SPEC-0009, P8; SPEC-0010,
// P7): from the entry of the workers of its Cluster whose `name` is the label of the object, whether it sets
// `replicas`; with no such entry, which of the three holds; with the Cluster not read, "Not read." and why, never
// another answer; "pending" while the Clusters load.
function topologyAnswer(
  object: KubeObjectData,
  cluster: MachineClusterInput,
  workers: TopologyWorkers,
): TopologyAnswer | "pending" | undefined {
  if (labelOf(object, TOPOLOGY_OWNED) === undefined) return undefined;
  if (cluster === "pending") return "pending";

  if (typeof cluster === "string") {
    const name = textOf(fieldsOf(object.spec)?.clusterName) ?? "";
    const why = clusterLinkWords(cluster, name, namespaceOf(object) ?? "");

    return { text: REPLICA_WORDS.notRead, cluster: false, tooltip: why === undefined ? [] : [why] };
  }

  const none = (why: string): TopologyAnswer => ({
    text: REPLICA_WORDS.noTopologyEntry,
    cluster: false,
    tooltip: [why],
  });
  const topology = fieldsOf(fieldsOf(cluster.object.spec)?.topology);

  if (topology === undefined) return none("Its Cluster has no topology.");

  const name = labelOf(object, workers.nameLabel);

  if (name === undefined) return none(`The ${workers.kind} carries no label ${workers.nameLabel}.`);

  const entry = listOf(fieldsOf(topology.workers)?.[workers.list])
    .map(fieldsOf)
    .find((item) => textOf(item?.name) === name);

  if (entry === undefined) {
    return none(`No item of spec.topology.workers.${workers.list} of its Cluster is named ${name}.`);
  }
  return entry.replicas === undefined || entry.replicas === null
    ? { text: REPLICA_WORDS.notSetByTopology, cluster: false, tooltip: [] }
    : { text: REPLICA_WORDS.setByTopology, cluster: true, tooltip: [] };
}

// Who sets the replicas of an object, as the topology of its Cluster and the annotations of the autoscaler say it: the
// one answer of the topology, or none for an object that no topology owns, and the bounds, each value as written.
export function replicasSetByTopology(
  object: KubeObjectData,
  cluster: MachineClusterInput,
  workers: TopologyWorkers,
): ReplicasSetBy {
  const topology = topologyAnswer(object, cluster, workers);
  const pending = topology === "pending";
  const answer = topology === "pending" ? undefined : topology;
  const min = annotationOf(object, AUTOSCALER_MIN);
  const max = annotationOf(object, AUTOSCALER_MAX);
  const bounds =
    min === undefined && max === undefined
      ? undefined
      : { text: REPLICA_WORDS.autoscalerBounds(min, max), tooltip: REPLICA_WORDS.autoscalerBoundsNote };

  return {
    answers: answer === undefined ? [] : [{ text: answer.text, cluster: answer.cluster }],
    text: answer?.text,
    tooltip: answer?.tooltip ?? [],
    bounds,
    search: [...(answer === undefined ? [] : [answer.text]), ...(bounds === undefined ? [] : [bounds.text])],
    pending,
  };
}

// The counters (SPEC-0004, P8; SPEC-0009, "The lists"; SPEC-0010, "The list", Replicas)

// What a counter that the project has not written shows, with why.
export const NOT_WRITTEN = `N/A, ${REPLICA_WORDS.notWritten}`;

// The counters of an object with replicas, by the fields of the project at `v1beta2`, the desired from the spec.
const COUNTERS = [
  ["Desired", "spec", "replicas"],
  ["Current", "status", "replicas"],
  ["Ready", "status", "readyReplicas"],
  ["Available", "status", "availableReplicas"],
  ["Up to date", "status", "upToDateReplicas"],
] as const;

// Every counter of an object, each with its number, undefined while it is not written, and with that number in the
// unit of what it counts, or N/A with why.
export function countersOf(
  object: KubeObjectData,
  unit: CountedUnit,
): { readonly label: string; readonly count: number | undefined; readonly value: string }[] {
  return COUNTERS.map(([label, part, field]) => {
    const count = countOf(fieldsOf(object[part])?.[field]);

    return { label, count, value: count === undefined ? NOT_WRITTEN : countIn(count, unit) };
  });
}

// A number of the desired one, as `2/3`, N/A in the place of one that is not written, and N/A alone with neither. It
// sorts by the number, then by the desired, one that is not written last (SPEC-0004, P28).
export function fractionOf(
  part: number | undefined,
  desired: number | undefined,
): { readonly text: string; readonly sort: readonly [number, number] } {
  return {
    text: part === undefined && desired === undefined ? "N/A" : `${part ?? "N/A"}/${desired ?? "N/A"}`,
    sort: [part ?? Number.POSITIVE_INFINITY, desired ?? Number.POSITIVE_INFINITY],
  };
}

// The version (SPEC-0009, P3; SPEC-0010, P5)

// The version of an object with replicas: `spec.template.spec.version`, the version wanted, and, only when
// `status.versions` holds a version other than it, both, "wanted <a>, reported <b>", the versions reported joined by
// commas in the order of the status, as written and never sorted again; two versions are compared by their text alone,
// so a version reported with build metadata always shows both. The count of each is in the tooltip, in the unit of the
// counters, the number alone while that unit is pending, and with no version reported the tooltip says why. It carries
// no mark of `UpToDate`. N/A with "not set" when no version is wanted. The lists sort on the version wanted, through
// `versionRanks` of `cluster-cells.ts`.
export interface ReplicaVersionCell {
  readonly text: string;
  readonly wanted: string | undefined;
  readonly reported: readonly string[];
  readonly tooltip: readonly string[];
}

// Why no version is reported (SPEC-0009, "Notes and deviations"), told by Current, `status.replicas`: not written yet
// while the project has written no Current; at 0, that nothing of what the counters count reports one, since the project
// computes no version from no Machine (internal/util/version/version.go:65-68); past 0, that the field is not written,
// and never that no Machine reports one, since before Cluster API v1.14 the status has no such field.
function noVersionWords(object: KubeObjectData, unit: CountedUnit | "pending"): string {
  const current = countOf(fieldsOf(object.status)?.replicas);

  if (current === undefined) return NOT_WRITTEN;
  return `N/A, ${current === 0 ? REPLICA_WORDS.noVersion[unit] : REPLICA_WORDS.versionsNotWritten}`;
}

export function versionCell(object: KubeObjectData, unit: CountedUnit | "pending"): ReplicaVersionCell {
  const written = textOf(fieldsOf(fieldsOf(fieldsOf(object.spec)?.template)?.spec)?.version);
  const wanted = written === undefined || written === "" ? undefined : written;
  const entries = listOf(fieldsOf(object.status)?.versions).flatMap((entry) => {
    const version = textOf(fieldsOf(entry)?.version);

    return version === undefined || version === "" ? [] : [{ version, replicas: countOf(fieldsOf(entry)?.replicas) }];
  });
  const reported = entries.map((entry) => entry.version);
  const differs = reported.some((version) => version !== wanted);
  const counted = entries.map(({ version, replicas }) =>
    replicas === undefined ? version : `${version}: ${unit === "pending" ? replicas : countIn(replicas, unit)}`,
  );

  return {
    text:
      wanted === undefined
        ? "N/A"
        : differs
          ? `${MACHINE_WORDS.wanted} ${wanted}, ${MACHINE_WORDS.reported} ${reported.join(", ")}`
          : wanted,
    wanted,
    reported,
    tooltip: [
      `Wanted: ${wanted ?? REPLICA_WORDS.notSet}`,
      `Reported: ${counted.length === 0 ? noVersionWords(object, unit) : counted.join(", ")}`,
    ],
  };
}

// The Cluster (SPEC-0009, "The lists"; SPEC-0010, "The list")

// The Cluster of an object: `spec.clusterName`, a link when the view read the Cluster, else text with why in the
// tooltip (SPEC-0004, P18), as the same column of the Machines; the sort is the pair of the Cluster and the name, which
// the callback of the page returns as an array.
export interface ReplicaClusterCell extends Omit<ClusterCell, "sort"> {
  readonly sort: readonly [string, string];
}

export function clusterCell(object: KubeObjectData, cluster: MachineClusterInput): ReplicaClusterCell {
  const name = textOf(fieldsOf(object.spec)?.clusterName);
  const unset = name === undefined || name === "";

  // The schema requires `spec.clusterName`, so the N/A only guards an object stored before a definition that required
  // it (AGENTS.md, "Adding an API", step 1).
  return {
    text: unset ? "N/A" : name,
    link: typeof cluster === "object",
    tooltip: unset ? "spec.clusterName is not set" : clusterLinkWords(cluster, name, namespaceOf(object) ?? ""),
    sort: [unset ? LAST : name, nameOf(object) ?? ""],
  };
}

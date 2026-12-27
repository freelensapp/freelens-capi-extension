/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the topology of a Cluster says of the health check of one of its parts (SPEC-0013, F9): the part that a Machine or
// the selector of a check names by its labels, whether `healthCheck.enabled` turns the check off, and whether the values
// are set in the Cluster or in its ClusterClass. One reading for the row Set by of a check (P6, 3) and for the row Health
// checks of a Machine (P12).

import { CONTROL_PLANE_LABEL } from "../status/index";
import { fieldsOf, isFields, listOf, textOf } from "./objects";
import { classReferenceOf } from "./references";
import { MACHINE_DEPLOYMENT_WORKERS } from "./replica-cells";

import type { ClusterObject } from "../status/index";
import type { Fields } from "./objects";

// The part of a topology that has a health check: its control plane, or a MachineDeployment of its workers, by the name
// that `topology.cluster.x-k8s.io/deployment-name` holds. A MachinePool has none.
export type TopologyPartName =
  { readonly of: "control-plane" } | { readonly of: "machine-deployment"; readonly name: string };

export interface TopologyHealthCheck {
  // The path of `healthCheck` of the part in the Cluster, as `spec.topology.controlPlane.healthCheck`.
  readonly path: string;
  // `checks` or `remediation` is set there, so that no value is of the class.
  readonly setInCluster: boolean;
  // `enabled` is `false` there.
  readonly off: boolean;
  // The name of the ClusterClass of the Cluster; undefined for a Cluster that names none.
  readonly clusterClass: string | undefined;
}

// The part that some labels name, those of a Machine or the `matchLabels` of a selector; undefined for neither.
export function topologyPartOf(labels: unknown): TopologyPartName | undefined {
  const written = fieldsOf(labels) ?? {};

  // The label of a control plane is written with no value.
  if (typeof written[CONTROL_PLANE_LABEL] === "string") return { of: "control-plane" };

  const name = textOf(written[MACHINE_DEPLOYMENT_WORKERS.nameLabel]);

  return name === undefined || name === "" ? undefined : { of: "machine-deployment", name };
}

// Whether a part of a health check says something: the project takes a struct with every field at its zero for one that
// is not set (api/core/v1beta2/cluster_types.go:747-749, 1024-1026).
function says(value: unknown): boolean {
  return isFields(value) ? Object.values(value).some(says) : value !== undefined && value !== null && value !== "";
}

// What the Cluster says of the health check of a part; undefined for a Cluster with no topology.
export function topologyHealthCheckOf(cluster: ClusterObject, part: TopologyPartName): TopologyHealthCheck | undefined {
  const topology = fieldsOf(fieldsOf(cluster.spec)?.topology);

  if (topology === undefined) return undefined;

  // The entry of a MachineDeployment is named by its name, since its index changes with the list.
  const [path, entry]: [string, Fields | undefined] =
    part.of === "control-plane"
      ? ["spec.topology.controlPlane", fieldsOf(topology.controlPlane)]
      : [
          `spec.topology.workers.machineDeployments[name=${part.name}]`,
          listOf(fieldsOf(topology.workers)?.machineDeployments)
            .map(fieldsOf)
            .find((each) => each?.name === part.name),
        ];
  const healthCheck = fieldsOf(entry?.healthCheck);

  return {
    path: `${path}.healthCheck`,
    setInCluster: says(healthCheck?.checks) || says(healthCheck?.remediation),
    off: healthCheck?.enabled === false,
    clusterClass: classReferenceOf(cluster)?.name,
  };
}

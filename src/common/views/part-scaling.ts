/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The scaling of each entry of the table Parts of the section Topology (SPEC-0018, P1, P2, P4): the same answers as the
// row Desired of the object of the entry, from the reads that the details of the Cluster have. `cluster-details-v1beta2.tsx`
// draws them.

import { replicasSetBy as controlPlaneSetBy } from "./control-plane-cells";
import { replicasSetBy as poolSetBy } from "./machine-pool-cells";
import { MACHINE_DEPLOYMENT_WORKERS, MACHINE_POOL_WORKERS, replicasSetByTopology } from "./replica-cells";
import { controlPlaneScalingOf, scalingOf } from "./scaling";
import { controlPlaneNodeUnit } from "./tree-cells";
import { objectOfPart } from "./upgrading";
import { SCALE_WORDS } from "./words";

import type { ClusterDetails } from "./cluster-details";
import type { TopologyPart, TopologySection } from "./cluster-topology";
import type { ClusterParts, ContextIndex, Part } from "./context";
import type { Scaling } from "./scaling";

/** The button of an entry: that of its object, or off with why and with nothing to open; undefined for none. */
export type PartScaling =
  | { readonly state: "of-object"; readonly scaling: Scaling }
  | { readonly state: "no-object"; readonly name: string; readonly why: string };

/**
 * One for each of `section.parts`, in its order; undefined for a control plane whose kind has no number. `gone`: the
 * store of the Cluster has it no more, so that every button is off and says so of the Cluster.
 */
export function partScalingsOf(
  section: TopologySection,
  details: ClusterDetails,
  parts: ClusterParts,
  index: ContextIndex,
  gone: boolean,
): readonly (PartScaling | undefined)[] {
  return section.parts.map((part) => {
    const found = objectOfPart(part, details, parts);

    if (found === undefined) {
      const why = gone ? SCALE_WORDS.gone("Cluster") : (whyNoObject(part) ?? SCALE_WORDS.noObjectYet);

      return { state: "no-object", name: part.name ?? part.kind ?? "", why };
    }

    const scaling =
      part.role === "control-plane"
        ? controlPlaneOf(found, details, parts, index)
        : workersOf(found, part.kind === MACHINE_POOL_WORKERS.kind ? "MachinePool" : "MachineDeployment", parts);

    if (scaling.state === "none") return undefined;
    return {
      state: "of-object",
      scaling: gone ? { state: "off", object: scaling.object, why: SCALE_WORDS.gone("Cluster"), gone: true } : scaling,
    };
  });
}

// As the drawer of the control plane has it, from the reference of the Cluster, which names it.
function controlPlaneOf(
  { object, status }: Part,
  details: ClusterDetails,
  { row: { cluster, status: clusterStatus } }: ClusterParts,
  index: ContextIndex,
): Scaling {
  const { group = "", kind = "" } = details.controlPlane?.reference ?? {};
  const row = { group, kind, object, status, cluster: { state: "named", object: cluster, others: [] } } as const;

  return controlPlaneScalingOf(row, {
    setBy: controlPlaneSetBy(row),
    unit: controlPlaneNodeUnit(row),
    clusterStatus,
    resolution: index.objects.controlPlanes.get(`${group}/${kind}`)?.resolution,
    gone: false,
  });
}

// As the drawer of the object has it.
function workersOf(
  { object, status }: Part,
  kind: "MachineDeployment" | "MachinePool",
  { row: { cluster, status: clusterStatus, controlPlane } }: ClusterParts,
): Scaling {
  const read = { object: cluster };
  const shared = { status, clusterStatus, gone: false };

  if (kind === "MachinePool") {
    // The details of a Cluster read no infrastructure pool, which says whether the pool has Machines (SPEC-0010, P4).
    const unit = "replicas";

    return scalingOf(object, { ...shared, kind, setBy: poolSetBy(object, read), unit, controlPlane: undefined }, read);
  }
  return scalingOf(
    object,
    {
      ...shared,
      kind,
      setBy: replicasSetByTopology(object, read, MACHINE_DEPLOYMENT_WORKERS),
      unit: "Machines",
      controlPlane: typeof controlPlane === "object" ? controlPlane.status : undefined,
    },
    read,
  );
}

/** Why an entry whose object is not there, loads or was not read has its button off (P4); undefined for one found. */
export function whyNoObject({ object }: Pick<TopologyPart, "object">): string | undefined {
  switch (object.state) {
    case "no-object":
      return SCALE_WORDS.noObjectYet;
    case "not-read":
      return SCALE_WORDS.objectNotRead;
    case "pending":
      return SCALE_WORDS.objectLoading;
    default:
      return undefined;
  }
}

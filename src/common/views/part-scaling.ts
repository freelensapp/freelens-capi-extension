/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The scaling of each entry of the table Parts of the section Topology (SPEC-0018, P1, P2, P4): the same answers as the
// row Desired of the object of the entry, from the reads that the details of the Cluster have. `cluster-details-v1beta2.tsx`
// draws them.

import { controlledSetsOf } from "./context";
import { replicasSetBy as controlPlaneSetBy } from "./control-plane-cells";
import { replicasSetBy as poolSetBy } from "./machine-pool-cells";
import { namespaceOf } from "./objects";
import { MACHINE_DEPLOYMENT_WORKERS, MACHINE_POOL_WORKERS, replicasSetByTopology } from "./replica-cells";
import { controlPlaneScalingOf, goneScaling, isOfSameObject, scalingOf } from "./scaling";
import { controlPlaneNodeUnit } from "./tree-cells";
import { objectOfPart } from "./upgrading";
import { SCALE_WORDS } from "./words";

import type { ClusterDetails } from "./cluster-details";
import type { TopologyPart, TopologySection } from "./cluster-topology";
import type { ClusterParts, ContextIndex, Part } from "./context";
import type { Scaling } from "./scaling";

/** The button of an entry, of its key: that of its object, or off with why and with nothing to open. */
export type PartScaling = { readonly entry: string } & (
  | { readonly state: "of-object"; readonly scaling: Scaling }
  | { readonly state: "no-object"; readonly name: string; readonly why: string }
);

/** What tells an entry from the others, whatever its place and its object: two lists can have the same name. */
export function entryOfPart({ role, kind, name }: Pick<TopologyPart, "role" | "kind" | "name">): string {
  return role === "control-plane" ? role : `${kind}/${name}`;
}

/** One for each of `section.parts`, in its order. */
export function partScalingsOf(
  section: TopologySection,
  details: ClusterDetails,
  parts: ClusterParts,
  index: ContextIndex,
): readonly PartScaling[] {
  return section.parts.map((part) => {
    const entry = entryOfPart(part);
    const found = objectOfPart(part, details, parts);

    if (found === undefined) {
      const why = whyNoObject(part) ?? SCALE_WORDS.noObjectYet;

      return { entry, state: "no-object", name: part.name ?? part.kind ?? "", why };
    }

    const scaling =
      part.role === "control-plane"
        ? controlPlaneOf(found, details, parts, index)
        : workersOf(found, part.kind === MACHINE_POOL_WORKERS.kind ? "MachinePool" : "MachineDeployment", parts, index);

    return { entry, state: "of-object", scaling };
  });
}

/** The same once the store of the Cluster has it no more: every button is off, and says so of the Cluster (P4). */
export function goneParts(scalings: readonly PartScaling[]): readonly PartScaling[] {
  return scalings.map((part) =>
    part.state === "of-object"
      ? { ...part, scaling: goneScaling(part.scaling, "Cluster") }
      : { ...part, why: SCALE_WORDS.gone("Cluster") },
  );
}

/**
 * What the confirmation that an entry opened rests on now, found by the entry in `scalings`, those of the table of now:
 * its button is off once the topology has the entry no more, or while the entry has no object (P4), and it never passes
 * to another object, which the entry can have by now.
 */
export function partNowOf(opened: PartScaling, scalings: readonly PartScaling[]): PartScaling {
  // An entry with no object opens nothing.
  if (opened.state !== "of-object") return opened;

  const now = scalings.find(({ entry }) => entry === opened.entry);
  const { object } = opened.scaling;

  if (now?.state !== "of-object") {
    const why = now === undefined ? SCALE_WORDS.noTopologyEntry : now.why;

    return { ...opened, scaling: { state: "off", object, why, gone: why === SCALE_WORDS.gone("Cluster") } };
  }
  return isOfSameObject(now.scaling, opened.scaling) ? now : { ...opened, scaling: goneScaling(opened.scaling) };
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
  index: ContextIndex,
): Scaling {
  const read = { object: cluster };
  const shared = { status, clusterStatus, gone: false };

  if (kind === "MachinePool") {
    // The details of a Cluster read no infrastructure pool, which says whether the pool has Machines (SPEC-0010, P4).
    const unit = "replicas";

    return scalingOf(object, { ...shared, kind, setBy: poolSetBy(object, read), unit, controlPlane: undefined }, read);
  }

  const { machineSets } = controlledSetsOf(index, object, namespaceOf(object) ?? "");

  return scalingOf(
    object,
    {
      ...shared,
      kind,
      setBy: replicasSetByTopology(object, read, MACHINE_DEPLOYMENT_WORKERS),
      unit: "Machines",
      controlPlane: typeof controlPlane === "object" ? controlPlane : undefined,
      sets: typeof machineSets === "string" ? machineSets : machineSets.map((set) => ({ set })),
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

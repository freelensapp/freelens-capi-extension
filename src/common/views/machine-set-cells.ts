/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The cells of the list of the MachineSets (SPEC-0009, "The lists", P3, P4, P6, P8), as pure functions of a row of the
// page, a MachineSet with what the status model returns for it and with the MachineDeployment that controls it, as the
// cells of the MachineDeployments are (`machine-deployment-cells.ts`). A mark of state comes from the status model
// alone (SPEC-0003, "How a view uses it"); the MachineDeployment, the revision, the counters, the versions and who sets
// the replicas are facts of the objects. Current and Old are words, with no tone: neither is a state (P4).

import { activityCell } from "./cluster-cells";
import { referenceWords } from "./machine-cells";
import { fieldsOf, labelOf, nameOf, namespaceOf, ownersOf, textOf } from "./objects";
import {
  clusterCell,
  LAST,
  replicaHealthCell,
  replicaSearchWords,
  replicasCell,
  replicasSetByOwner,
  replicasStatusCell,
  versionCell,
} from "./replica-cells";
import { isCurrent, revisionOf, revisionSort } from "./revisions";
import { MACHINE_SET_WORDS, REPLICA_WORDS } from "./words";

import type { MachineSetObject } from "../status/index";
import type { ActivityCell, StatusCell } from "./cluster-cells";
import type { MachineSetOwner, MachineSetRow } from "./context";
import type { ReplicaClusterCell, ReplicaHealthCell, ReplicasCell, ReplicaVersionCell } from "./replica-cells";

// The label that names the MachineDeployment of a MachineSet (api/core/v1beta2/machine_types.go:44).
export const DEPLOYMENT_NAME_LABEL = "cluster.x-k8s.io/deployment-name";

// The Cluster of a MachineSet, whose sort gives the list its default order (P6): the Cluster, the MachineDeployment,
// Stand-alone last, the revision, the highest first, then the name, so that the MachineSets of one MachineDeployment
// read together, which the callback of the page returns as an array.
export interface MachineSetClusterCell extends Omit<ReplicaClusterCell, "sort"> {
  readonly sort: readonly [string, string, number, string];
}

// The MachineDeployment that controls a MachineSet (P4, P11): its name, a link when the view read it, else text, with
// the whole name and why in the tooltip; or Stand-alone, a word of this view, with why no MachineDeployment controls
// it. It sorts by the name, Stand-alone last.
export interface OwnerCell {
  readonly text: string;
  readonly link: boolean;
  readonly tooltip: readonly string[];
  readonly sort: string;
}

// The revision of a MachineSet (P4): `text` is the whole cell, the annotation as written, N/A for a missing or an empty
// one, followed by the word Current or Old, which `word` holds alone, none when the MachineDeployment was not read or
// when none controls the MachineSet. It sorts by the number, the highest first, one that is no number last.
export interface RevisionCell {
  readonly text: string;
  readonly word: typeof MACHINE_SET_WORDS.current | typeof MACHINE_SET_WORDS.old | undefined;
  readonly tooltip: readonly string[];
  readonly sort: number;
}

// Why no MachineDeployment controls a MachineSet, from its owner references as they are (P4): the object that does, no
// owner yet, or its Cluster, which its controller makes its owner and not its controller (fact 3).
function notControlledWords(set: MachineSetObject): string {
  const owners = ownersOf(set);
  const controller = owners.find((owner) => owner.controller);
  const cluster = textOf(fieldsOf(set.spec)?.clusterName);

  if (controller !== undefined) return MACHINE_SET_WORDS.controlledBy(controller);
  if (owners.length === 0) return MACHINE_SET_WORDS.noOwner;
  return owners.some(
    (owner) => owner.group === "cluster.x-k8s.io" && owner.kind === "Cluster" && owner.name === cluster,
  )
    ? MACHINE_SET_WORDS.ownedByCluster
    : MACHINE_SET_WORDS.notControlled;
}

// The MachineDeployment of a MachineSet that the view did not read, and why.
type UnreadOwner = Exclude<MachineSetOwner, { readonly state: "given" } | { readonly state: "stand-alone" }>;

function unreadOwnerWords(set: MachineSetObject, owner: UnreadOwner): string {
  return referenceWords("MachineDeployment", "MachineDeployments", owner.state, owner.name, namespaceOf(set) ?? "");
}

// The list of the MachineSets and the row MachineDeployment of the section Place of the details take it (P4, P11).
export function ownerCell(set: MachineSetObject, owner: MachineSetOwner): OwnerCell {
  if (owner.state === "stand-alone") {
    const label = labelOf(set, DEPLOYMENT_NAME_LABEL);

    return {
      text: MACHINE_SET_WORDS.standAlone,
      link: false,
      tooltip: [
        notControlledWords(set),
        ...(label === undefined || label === "" ? [] : [MACHINE_SET_WORDS.notAdopted(label)]),
      ],
      sort: LAST,
    };
  }

  const { name } = owner;

  return owner.state === "given"
    ? { text: name, link: true, tooltip: [name], sort: name }
    : { text: name, link: false, tooltip: [name, unreadOwnerWords(set, owner)], sort: name };
}

// The word of a revision and the lines of its tooltip, in the cases of the table of P4: the word by the test of the
// MachineSet controller, which `isCurrent` holds.
function revisionWords(set: MachineSetObject, owner: MachineSetOwner): Pick<RevisionCell, "word" | "tooltip"> {
  if (owner.state === "stand-alone") return { word: undefined, tooltip: [MACHINE_SET_WORDS.notControlled] };

  const missing = revisionOf(set) === "";
  const notWritten = missing ? [REPLICA_WORDS.notWritten] : [];

  if (owner.state !== "given") return { word: undefined, tooltip: [...notWritten, unreadOwnerWords(set, owner)] };
  if (isCurrent(set, owner.object)) {
    return {
      word: MACHINE_SET_WORDS.current,
      tooltip: [missing ? MACHINE_SET_WORDS.noRevisionOnEither : MACHINE_SET_WORDS.sameRevision],
    };
  }

  const its = revisionOf(owner.object);

  return {
    word: MACHINE_SET_WORDS.old,
    tooltip: [...notWritten, its === "" ? MACHINE_SET_WORDS.noRevisionOnOwner : MACHINE_SET_WORDS.otherRevision(its)],
  };
}

// The list of the MachineSets and the Rollout section of the details of a MachineDeployment (P9) take it, so that a
// MachineSet has the same words in both.
export function revisionCell(set: MachineSetObject, owner: MachineSetOwner): RevisionCell {
  const written = revisionOf(set);
  const number = written === "" ? "N/A" : written;
  const { word, tooltip } = revisionWords(set, owner);

  return { text: word === undefined ? number : `${number} ${word}`, word, tooltip, sort: revisionSort(set) };
}

// The cells of one row of the list, from the result of the model for its MachineSet. The sort of every column is a
// field of its cell; the page sorts the Version by `versionRanks` over `version.wanted`.
export interface MachineSetRowCells {
  readonly cluster: MachineSetClusterCell;
  readonly machineDeployment: OwnerCell;
  readonly revision: RevisionCell;
  readonly replicas: ReplicasCell;
  readonly version: ReplicaVersionCell;
  readonly activity: ActivityCell;
  readonly health: ReplicaHealthCell;
  readonly status: StatusCell;
  readonly search: readonly string[];
  // An input of the model is not loaded yet: the marks of state show the spinner (SPEC-0004, P19).
  readonly pending: boolean;
}

export function rowCells(row: MachineSetRow): MachineSetRowCells {
  const { set, owner, pending } = row;
  const { sort, ...ofCluster } = clusterCell(set, row.cluster);
  const machineDeployment = ownerCell(set, owner);
  const revision = revisionCell(set, owner);
  const cluster = { ...ofCluster, sort: [sort[0], machineDeployment.sort, revision.sort, nameOf(set) ?? ""] as const };
  const version = versionCell(set, "Machines");
  const activity = activityCell(row.status);
  const health = replicaHealthCell("MachineSet", row);
  const status = replicasStatusCell(row.status, row.conditions);

  return {
    cluster,
    machineDeployment,
    revision,
    // From the reference alone, whatever the view read of the MachineDeployment (P8).
    replicas: replicasCell(set, "Machines", replicasSetByOwner(set, owner.state !== "stand-alone")),
    version,
    activity,
    health,
    status,
    // The words of every kind of the spec, then those of the two columns of the rollout (P6). Who sets the replicas is
    // not among them, which P6 does not name.
    search: [
      ...replicaSearchWords({ cluster, version, state: pending ? undefined : { health, activity, status } }),
      machineDeployment.text,
      ...(revision.word === undefined ? [] : [revision.word]),
    ],
    pending,
  };
}

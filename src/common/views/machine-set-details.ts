/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The sections of the details of a MachineSet (SPEC-0009, "The details", P7), as pure functions of its row, of the index
// of the context and of the kinds of a provider that the view read: one content over the list of its page, in the panel
// in the details of the host, and in the tree of its Cluster. What it shares with a MachineDeployment is in
// `replica-details.ts`. They return identities, never the target of a link, which the caller gives.

import { conditionViews } from "./cluster-details";
import { controlledMachinesOf, machineDeploymentNamed } from "./context";
import { referenceWords } from "./machine-cells";
import { DEPLOYMENT_NAME_LABEL, ownerCell, revisionCell } from "./machine-set-cells";
import { machineSetStatusSection } from "./node-details";
import { labelOf, namespaceOf } from "./objects";
import { clusterPlaceOf, failuresOf, permissionOf } from "./reference-sections";
import { MACHINE_DEPLOYMENT_WORKERS, replicasSetByOwner, TOPOLOGY_OWNED, versionsOf } from "./replica-cells";
import { boundOf, countersIn, machinesCounted, replicaSubjectTarget, selectorOf, templateOf } from "./replica-details";
import { topologyRow, versionRows } from "./replica-sections";
import { isCurrent } from "./revisions";
import { MACHINE_DEPLOYMENT_DETAIL_WORDS, MACHINE_SET_DETAIL_WORDS, REPLICA_WORDS } from "./words";

import type { KubeObjectData, MachineSetObject } from "../status/index";
import type { ConditionView, SubjectTarget } from "./cluster-details";
import type { ContextIndex, MachineSetOwner, MachineSetRow } from "./context";
import type { MachineCounts } from "./machine-counts";
import type { OwnerCell, RevisionCell } from "./machine-set-cells";
import type { NodeStatusSection } from "./node-details";
import type { ClusterPlace, Refused } from "./reference-sections";
import type { ReplicaCounter } from "./replica-cells";
import type { ReplicaDetailsInput, ReplicaReplicas, ReplicaTemplate } from "./replica-details";
import type { TopologyRow, VersionRows } from "./replica-sections";

const CORE = "cluster.x-k8s.io";

export interface MachineSetDetailsInput extends ReplicaDetailsInput {
  readonly row: MachineSetRow;
}

// The MachineDeployment of the section Place: the cell of the list, its name or Stand-alone with the lines of its
// tooltip (P4), with how the view read it, and the answers and the permission of a read that failed.
export interface MachineDeploymentPlaceOfSet extends Refused {
  readonly owner: MachineSetOwner;
  readonly cell: OwnerCell;
}

// Place ("The details"): the first two are left to the place of the node in the tree (P7).
export interface MachineSetPlace {
  readonly cluster: ClusterPlace;
  readonly machineDeployment: MachineDeploymentPlaceOfSet;
  readonly topology: TopologyRow;
  readonly selector: string | undefined;
  readonly revision: RevisionCell;
}

// Who writes the template: the MachineDeployment that controls the MachineSet, by its reference, or nobody, when the
// sentence says what a change does.
export interface MachineSetTemplate extends ReplicaTemplate {
  readonly writtenBy: Exclude<MachineSetOwner, { readonly state: "stand-alone" }> | undefined;
}

// Remediation, by the label `cluster.x-k8s.io/deployment-name`, as its controller does (fact 8).
export type MachineSetRemediation =
  | { readonly state: "pending" }
  // The label names a MachineDeployment, and those of its namespace were not read: neither is said.
  | ({ readonly state: "not-read"; readonly why: string } & Refused)
  // The bound, undefined for a MachineSet that remediates none, and whether it remediates.
  | { readonly state: "known"; readonly bound: string | undefined; readonly who: string };

export interface MachineSetDetails {
  readonly set: MachineSetObject;
  readonly status: NodeStatusSection;
  readonly place: MachineSetPlace;
  readonly replicas: ReplicaReplicas;
  readonly versions: VersionRows;
  readonly machines: MachineCounts;
  readonly template: MachineSetTemplate;
  readonly remediation: MachineSetRemediation;
  readonly conditions: readonly ConditionView[] | undefined;
}

// What the cluster answered to the read of the MachineDeployments of the namespace of a MachineSet, when the view holds
// them back.
function deploymentsRefusal(index: ContextIndex, state: MachineSetOwner["state"], namespace: string): Refused {
  const { reads, machineDeployments } = index.objects;
  const failures = state === "held" ? failuresOf(reads, machineDeployments.key, namespace) : [];

  return {
    messages: failures.map((failure) => failure.message),
    permission: permissionOf("machinedeployments", CORE, failures),
  };
}

// Place ("The details"; P4, P7)

function placeSection({ index, row: { set, cluster, owner } }: MachineSetDetailsInput): MachineSetPlace {
  return {
    cluster: clusterPlaceOf(index, set, cluster),
    machineDeployment: {
      owner,
      cell: ownerCell(set, owner),
      ...deploymentsRefusal(index, owner.state, namespaceOf(set) ?? ""),
    },
    // A MachineSet carries the two labels of the template of its MachineDeployment (fact 3).
    topology: topologyRow(
      labelOf(set, TOPOLOGY_OWNED) !== undefined,
      labelOf(set, MACHINE_DEPLOYMENT_WORKERS.nameLabel),
      MACHINE_DEPLOYMENT_WORKERS.nameLabel,
    ),
    selector: selectorOf(set),
    revision: revisionCell(set, owner),
  };
}

// Replicas (P8)

const COUNTS: Readonly<Record<ReplicaCounter["label"], string>> = {
  Desired: MACHINE_SET_DETAIL_WORDS.countsDesired,
  Current: MACHINE_SET_DETAIL_WORDS.countsCurrent,
  Ready: MACHINE_DEPLOYMENT_DETAIL_WORDS.countsReady,
  Available: MACHINE_DEPLOYMENT_DETAIL_WORDS.countsAvailable,
  "Up to date": MACHINE_DEPLOYMENT_DETAIL_WORDS.countsUpToDate,
};

function replicasSection({ set, owner }: MachineSetRow): ReplicaReplicas {
  // Why its MachineDeployment is not read, the last line of the tooltip of its cell, whose first is its name.
  const why = owner.state === "stand-alone" || owner.state === "given" ? [] : ownerCell(set, owner).tooltip.slice(-1);

  return {
    counters: countersIn(set, COUNTS),
    setBy: replicasSetByOwner(set, owner.state !== "stand-alone", why),
  };
}

// Remediation ("The details"; fact 8): by the label, which the controller of the MachineSet reads as a name in its
// namespace, and never by the owner references, which give the links alone.
function remediationSection({ index, row: { set } }: MachineSetDetailsInput): MachineSetRemediation {
  const words = MACHINE_SET_DETAIL_WORDS;
  const { noBound } = MACHINE_DEPLOYMENT_DETAIL_WORDS;
  const label = labelOf(set, DEPLOYMENT_NAME_LABEL);

  if (label === undefined) return { state: "known", bound: noBound, who: words.standAloneRemediates };
  // The reconcile ends with an error on a label with no name (machineset_controller.go:245-251, 1324-1328).
  if (label === "") return { state: "known", bound: undefined, who: words.labelEmpty };

  const namespace = namespaceOf(set) ?? "";
  const named = machineDeploymentNamed(index, namespace, label);

  switch (named.state) {
    case "given":
      // An old one remediates none, whatever the bound, which it would read beside its own denial.
      if (!isCurrent(set, named.object))
        return { state: "known", bound: undefined, who: words.oldRemediatesNone(label) };
      return {
        state: "known",
        bound: boundOf(named.object, words.boundOfDeployment),
        who: words.currentRemediates(label),
      };
    case "not-found":
      return { state: "known", bound: noBound, who: words.labelNamesNone(label) };
    case "pending":
      return { state: "pending" };
    default:
      return {
        state: "not-read",
        why: `${REPLICA_WORDS.notRead} ${referenceWords("MachineDeployment", "MachineDeployments", named.state, label, namespace)}`,
        ...deploymentsRefusal(index, named.state, namespace),
      };
  }
}

// The details of a MachineSet, every section of them.
export function machineSetDetailsOf(input: MachineSetDetailsInput): MachineSetDetails {
  const { index, row } = input;
  const { set, owner } = row;
  const namespace = namespaceOf(set) ?? "";

  return {
    set,
    status: machineSetStatusSection(row),
    place: placeSection(input),
    replicas: replicasSection(row),
    versions: versionRows(versionsOf(set, "Machines")),
    machines: machinesCounted(input, namespace, controlledMachinesOf(index, set, CORE, namespace)),
    template: {
      ...templateOf(input, set, row.cluster),
      writtenBy: owner.state === "stand-alone" ? undefined : owner,
    },
    remediation: remediationSection(input),
    conditions: conditionViews(row.conditions),
  };
}

// What a name in a message opens on the page of the MachineSets and in the panel (P11): a MachineDeployment that the view
// read in the namespace of the MachineSet, its details on the page of its kind; every other name is text.
export function setSubjectTarget(
  deployments: readonly KubeObjectData[],
  namespace: string,
  kind: string,
  name: string,
): SubjectTarget {
  return replicaSubjectTarget({ kind: "MachineDeployment", objects: deployments }, namespace, kind, name);
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The sections of the details of a KubeadmControlPlane that are the control plane's (SPEC-0011, P5, "The details of a
// KubeadmControlPlane"), as pure functions of its row and of the index of the context, one content wherever its details
// open: over the list of its page, and in the details of its node in the tree. They give identities and never the target
// of a link, which the caller gives the component (`src/renderer/details/control-plane-details.tsx`). What a cell of the
// list says of the same fact is its function, called here (`control-plane-cells.ts`); the counters, the versions and the
// template are those of the kinds with replicas (`replica-sections.ts`; SPEC-0010, P2); the Members, the Machines that it
// controls, are in `control-plane-members.ts` (P10), and the Rollout, the Remediation and the Certificates, which name
// some of them, in `control-plane-rollout.ts` (P12).
//
// Nothing here reads the kubeadm configuration of a control plane (P4): one row says that it is not shown.

import { conditionViews } from "./cluster-details";
import { clusterCell, replicasSetBy, versionsOf } from "./control-plane-cells";
import { controlPlaneMembersOf, memberResultsOf, memberStatusesOf } from "./control-plane-members";
import { memberCertificatesSection, remediationSection, rolloutSection } from "./control-plane-rollout";
import { nextChangeOf } from "./next-change";
import { controlPlaneStatusSection } from "./node-details";
import { annotationOf, fieldsOf, labelOf, nameOf, namespaceOf, textOf } from "./objects";
import { clusterRefusal, referenceView } from "./reference-sections";
import { controlPlaneTemplateOf } from "./references";
import { TOPOLOGY_OWNED } from "./replica-cells";
import { counterRows, templateFieldsOf, topologyRow, versionRows } from "./replica-sections";
import { controlPlaneNodeUnit, replicaCounters } from "./tree-cells";
import { CONTROL_PLANE_DETAIL_WORDS, CONTROL_PLANE_WORDS } from "./words";

import type { KubeObjectData } from "../status/index";
import type { ConditionView, MessageLineView } from "./cluster-details";
import type { ContextIndex, ControlPlaneRow, MachineClusterInput, ProviderKindObjects, StatusMemo } from "./context";
import type { ControlPlaneMembers, ControlPlaneMembersInput } from "./control-plane-members";
import type { ControlPlaneCertificates, ControlPlaneRemediation, ControlPlaneRollout } from "./control-plane-rollout";
import type { NodeStatusSection } from "./node-details";
import type { ClusterPlace, ObjectReference } from "./reference-sections";
import type { ReplicasSetBy } from "./replica-cells";
import type { CounterRow, TemplateFields, TopologyRow, VersionRows } from "./replica-sections";
import type { ReplicaCounter } from "./tree-cells";

export interface ControlPlaneDetailsInput {
  readonly index: ContextIndex;
  readonly row: ControlPlaneRow;
  // The kinds of a provider that the view read, by `group/kind`, the templates of the infrastructure machines among them.
  readonly kinds: ReadonlyMap<string, ProviderKindObjects> | undefined;
  // The time of the view, and its memo of the results of the model, for the Machines that the control plane controls.
  readonly now: number;
  readonly memo: StatusMemo;
  // In the tree, what it computed for each of its nodes, by the identity of the node.
  readonly statusOf?: ControlPlaneMembersInput["statusOf"];
}

// Place ("The details", 3)

// The template that a control plane was made from, by its two annotations (fact 3): its kind and its name, with its
// group; undefined for a value of the kind and the group with no dot, which shows whole.
export interface MadeFrom {
  readonly text: string;
  readonly group: string | undefined;
}

export interface ControlPlanePlace {
  // The Cluster by P2, the words of its cell in the list, and the lines under it, that other Clusters name the control
  // plane too among them.
  readonly cluster: ClusterPlace;
  readonly cell: { readonly text: string; readonly tooltip: string | undefined };
  readonly others: string | undefined;
  readonly topology: TopologyRow;
  // Undefined for a control plane that carries neither annotation: no row.
  readonly madeFrom: MadeFrom | undefined;
}

// Replicas ("The details", 4)

export interface ControlPlaneReplicas {
  readonly counters: readonly CounterRow[];
  readonly setBy: ReplicasSetBy;
}

// Template ("The details", 10)

export interface ControlPlaneTemplate {
  readonly fields: TemplateFields;
  // The template of the infrastructure machines, and the message of a `ScalingUp` that is `False`, nested under it (fact
  // 10); no line for one with no message.
  readonly infrastructure: ObjectReference | undefined;
  readonly infrastructureLines: readonly MessageLineView[];
  // `spec.machineNaming.template` as written.
  readonly machineNames: string | undefined;
}

export interface ControlPlaneDetails {
  readonly object: KubeObjectData;
  readonly status: NodeStatusSection;
  readonly place: ControlPlanePlace;
  readonly replicas: ControlPlaneReplicas;
  readonly members: ControlPlaneMembers;
  readonly rollout: ControlPlaneRollout;
  readonly remediation: ControlPlaneRemediation;
  readonly versions: VersionRows;
  readonly certificates: ControlPlaneCertificates;
  readonly template: ControlPlaneTemplate;
  readonly conditions: readonly ConditionView[] | undefined;
  // The earliest time after `now` at which one of the sections says something else, for the clock of the view.
  readonly nextChange: number | undefined;
}

const CLONED_FROM_GROUP_KIND = "cluster.x-k8s.io/cloned-from-groupkind";
const CLONED_FROM_NAME = "cluster.x-k8s.io/cloned-from-name";

// The template that the annotations of a control plane name ("The details", 3; fact 3). The first holds the kind and the
// group as one word, `<Kind>.<group>`, split at its first dot, since a kind has none and a group has some.
export function madeFromOf(object: KubeObjectData): MadeFrom | undefined {
  const written = annotationOf(object, CLONED_FROM_GROUP_KIND) ?? "";
  const dot = written.indexOf(".");
  const kind = dot === -1 ? written : written.slice(0, dot);
  const text = [kind, annotationOf(object, CLONED_FROM_NAME) ?? ""].filter((word) => word !== "").join(" ");

  return text === "" ? undefined : { text, group: dot === -1 ? undefined : written.slice(dot + 1) };
}

// How the view read the Cluster of a control plane, in the terms of the Cluster of every other kind (P2).
function clusterReadOf({ cluster }: ControlPlaneRow): MachineClusterInput {
  if (cluster.state === "named") return { object: cluster.object };
  return cluster.state === "unnamed" ? "not-found" : cluster.state;
}

function placeSection(index: ContextIndex, row: ControlPlaneRow): ControlPlanePlace {
  const { object, cluster } = row;
  const namespace = namespaceOf(object) ?? "";
  const read = clusterReadOf(row);
  const { text, tooltip } = clusterCell(row);

  return {
    cluster: {
      namespace,
      name: (cluster.state === "named" ? nameOf(cluster.object) : cluster.label) ?? "",
      read,
      ...clusterRefusal(index, read, namespace),
    },
    cell: { text, tooltip: tooltip.length === 0 ? undefined : tooltip.join(" ") },
    others:
      cluster.state === "named" && cluster.others.length > 0
        ? CONTROL_PLANE_WORDS.otherClusters(cluster.others)
        : undefined,
    topology: topologyRow(labelOf(object, TOPOLOGY_OWNED) !== undefined),
    madeFrom: madeFromOf(object),
  };
}

// The label of each counter, that of every kind with replicas, and what the project counts in it (fact 3).
const COUNTERS: Readonly<Record<ReplicaCounter["label"], readonly [string, string]>> = {
  desired: ["Desired", CONTROL_PLANE_DETAIL_WORDS.countsDesired],
  current: ["Current", CONTROL_PLANE_DETAIL_WORDS.countsCurrent],
  ready: ["Ready", CONTROL_PLANE_DETAIL_WORDS.countsReady],
  available: ["Available", CONTROL_PLANE_DETAIL_WORDS.countsAvailable],
  "up to date": ["Up to date", CONTROL_PLANE_DETAIL_WORDS.countsUpToDate],
};

function replicasSection(row: ControlPlaneRow): ControlPlaneReplicas {
  const counters = replicaCounters(row.object, row.contract).map(({ label, count }) => {
    const [shown, tooltip] = COUNTERS[label];

    return { label: shown, count, tooltip: [tooltip] };
  });

  return { counters: counterRows(counters, controlPlaneNodeUnit(row)), setBy: replicasSetBy(row) };
}

function templateSection(
  { index, row, kinds }: ControlPlaneDetailsInput,
  { cluster, cell }: ControlPlanePlace,
  conditions: readonly ConditionView[],
): ControlPlaneTemplate {
  const { object, contract } = row;
  const spec = fieldsOf(object.spec);
  const subject = { object, cluster: cluster.read, clusterWords: cell.tooltip, namespace: cluster.namespace };
  const held = conditions.find(({ condition }) => condition.type === "ScalingUp" && condition.status === "False");

  return {
    fields: templateFieldsOf(spec?.machineTemplate),
    infrastructure: referenceView(index, subject, kinds, controlPlaneTemplateOf(object, contract)[0]?.reference),
    infrastructureLines: held?.lines ?? [],
    machineNames: textOf(fieldsOf(spec?.machineNaming)?.template) || undefined,
  };
}

// Every section of the details of a KubeadmControlPlane that is its own, from its row (P5).
export function controlPlaneDetailsOf(input: ControlPlaneDetailsInput): ControlPlaneDetails {
  const { index, row, now } = input;
  const place = placeSection(index, row);
  const members = memberResultsOf(input);
  const rollout = rolloutSection(row, members, now);
  const conditions = conditionViews(row.conditions);

  return {
    object: row.object,
    status: controlPlaneStatusSection(row),
    place,
    replicas: replicasSection(row),
    members: controlPlaneMembersOf(row, members),
    rollout,
    remediation: remediationSection(row, members),
    versions: versionRows(versionsOf(row)),
    certificates: memberCertificatesSection(row, members, now),
    template: templateSection(input, place, conditions ?? []),
    conditions,
    nextChange: nextChangeOf([row.status, ...memberStatusesOf(members), { changesAt: rollout.after?.at }], now),
  };
}

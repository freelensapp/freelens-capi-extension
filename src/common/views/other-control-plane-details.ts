/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The sections of the details of a control plane of another provider (SPEC-0011, P14), as pure functions of its row and of
// the index of the context, one content over the list of its page, over stores of their own and in the details of its node
// in the tree: the fields of its contract and, for a KamajiControlPlane, its row Tenant (SPEC-0028, P17), and no field of
// its own spec. What a KubeadmControlPlane says of the same fact is its function, called here (`control-plane-cells.ts`,
// `control-plane-details.ts`).

import { hasMachineTemplate } from "./cluster-cells";
import { conditionViews, endpointTextOf } from "./cluster-details";
import { initializedCell, keepsNoReplicas, kindCell, replicasSetBy, versionsOf } from "./control-plane-cells";
import { clusterPlaceSection, REPLICA_COUNTER_LABELS } from "./control-plane-details";
import { memberResultsOf, memberStatusesOf } from "./control-plane-members";
import { countedMachines } from "./machine-counts";
import { nextChangeOf } from "./next-change";
import { controlPlaneStatusSection, selfLinkOf } from "./node-details";
import { fieldsOf, nameOf, versionOf } from "./objects";
import { referenceView } from "./reference-sections";
import { providerTemplateOfControlPlane } from "./references";
import { counterRows, versionRows } from "./replica-sections";
import { isKamajiControlPlane, tenantRowOf } from "./tenant";
import { controlPlaneNodeUnit, replicaCounters } from "./tree-cells";
import { OTHER_CONTROL_PLANE_WORDS } from "./words";

import type { KubeObjectData } from "../status/index";
import type { ConditionView } from "./cluster-details";
import type { ContextIndex, ControlPlaneRow } from "./context";
import type { ControlPlaneInitializedCell } from "./control-plane-cells";
import type { ControlPlaneClusterPlace, ControlPlaneDetailsInput, ControlPlaneReplicas } from "./control-plane-details";
import type { MemberResult, MemberRows } from "./control-plane-members";
import type { MachineCounts } from "./machine-counts";
import type { NodeStatusSection } from "./node-details";
import type { ObjectReference } from "./reference-sections";
import type { VersionRows } from "./replica-sections";
import type { TenantRow } from "./tenant";

// Place (P14, 3): the Cluster and the topology as of a KubeadmControlPlane, its kind and its group as written, the row
// Tenant of a KamajiControlPlane, undefined for any other, and the address of its details of the host.
export interface OtherControlPlanePlace extends ControlPlaneClusterPlace {
  readonly kind: { readonly kind: string; readonly group: string };
  readonly tenant: TenantRow | undefined;
  readonly host: { readonly text: string; readonly selfLink: string } | undefined;
}

// Contract (P14, 6): Initialized with its tooltip, the endpoint as `host:port`, undefined for none, and whether the
// object says that it is externally managed.
export interface OtherControlPlaneContract {
  readonly initialized: Pick<ControlPlaneInitializedCell, "text" | "tooltip">;
  readonly endpoint: string | undefined;
  readonly externallyManaged: boolean;
}

// Machines (P14, 7): those that it controls, counted by their health, and the template of their infrastructure.
export interface OtherControlPlaneMachines {
  readonly counts: MachineCounts;
  readonly infrastructure: ObjectReference | undefined;
}

export interface OtherControlPlaneDetails {
  readonly object: KubeObjectData;
  readonly status: NodeStatusSection;
  readonly place: OtherControlPlanePlace;
  // Undefined for a control plane that keeps no replicas: neither `spec.replicas` nor a counter,
  // nor a scale in its definition (P14, 4; SPEC-0018, P1).
  readonly replicas: ControlPlaneReplicas | undefined;
  readonly versions: VersionRows;
  readonly contract: OtherControlPlaneContract;
  // Undefined for an object with no `spec.machineTemplate`: no section.
  readonly machines: OtherControlPlaneMachines | undefined;
  readonly conditions: readonly ConditionView[] | undefined;
  // What tells the error view of the section Machines that one of them changed.
  readonly machinesRevision: string;
  // The earliest time after `now` at which one of the sections says something else, for the clock of the view.
  readonly nextChange: number | undefined;
}

function placeSection(index: ContextIndex, row: ControlPlaneRow): OtherControlPlanePlace {
  const { group, kind, object } = row;
  const { reads, tenants } = index.objects;
  const selfLink = selfLinkOf(object);

  return {
    ...clusterPlaceSection(index, row),
    kind: { kind, group },
    tenant: isKamajiControlPlane(group, kind) ? tenantRowOf(object, tenants, reads) : undefined,
    host: selfLink === undefined ? undefined : { text: `${kind} ${nameOf(object) ?? ""}`, selfLink },
  };
}

// The counters of its contract, with their label alone: the contract says no more of a counter than its name, and the
// words of a KubeadmControlPlane speak of Machines. The available of the contract `v1beta1` says how it is computed (P8).
function replicasSection(row: ControlPlaneRow): ControlPlaneReplicas | undefined {
  if (keepsNoReplicas(row)) return undefined;

  const counters = replicaCounters(row.object, row.contract).map(({ label, count, unavailable }) => ({
    label: REPLICA_COUNTER_LABELS[label],
    count,
    tooltip: unavailable === undefined ? [] : [OTHER_CONTROL_PLANE_WORDS.unavailable(unavailable)],
  }));

  return { counters: counterRows(counters, controlPlaneNodeUnit(row)), setBy: replicasSetBy(row) };
}

// Wanted and Reported; a version of the field that the contract deprecates names that field (SPEC-0028, P11).
function versionsSection(row: ControlPlaneRow): VersionRows {
  const versions = versionRows(versionsOf(row));

  return {
    ...versions,
    reported: versions.reported.map((entry) =>
      entry.deprecated === true
        ? { ...entry, text: OTHER_CONTROL_PLANE_WORDS.fromField(entry.text, "status.version") }
        : entry,
    ),
  };
}

function contractSection(row: ControlPlaneRow): OtherControlPlaneContract {
  const { text, tooltip } = initializedCell(row);

  return {
    initialized: { text, tooltip },
    endpoint: endpointTextOf(fieldsOf(row.object.spec)?.controlPlaneEndpoint),
    externallyManaged: kindCell(row).externallyManaged,
  };
}

function machinesSection(
  { index, row, kinds }: ControlPlaneDetailsInput,
  { cluster, cell }: OtherControlPlanePlace,
  members: MemberRows<MemberResult>,
): OtherControlPlaneMachines {
  const { object, contract } = row;
  const subject = { object, cluster: cluster.read, clusterWords: cell.tooltip, namespace: cluster.namespace };
  // A template of a kind of Cluster API, which nothing reads for it, is no reference here ("Safety").
  const [template] = providerTemplateOfControlPlane(object, contract);

  return {
    counts: members.state === "read" ? countedMachines(members.rows.map(({ result }) => result)) : members,
    infrastructure: referenceView(index, subject, kinds, template?.reference),
  };
}

// Every section of the details of a control plane of another provider, from its row (P14).
export function otherControlPlaneDetailsOf(input: ControlPlaneDetailsInput): OtherControlPlaneDetails {
  const { index, row, now } = input;
  const { object } = row;
  const place = placeSection(index, row);
  // An object that counts no Machines has no section of them, and none of its marks follows one (SPEC-0028, P10).
  const members = hasMachineTemplate(object) ? memberResultsOf(input) : undefined;
  const results = members?.state === "read" ? members.rows : [];

  return {
    object,
    status: controlPlaneStatusSection(row),
    place,
    replicas: replicasSection(row),
    versions: versionsSection(row),
    contract: contractSection(row),
    machines: members === undefined ? undefined : machinesSection(input, place, members),
    conditions: conditionViews(row.conditions),
    machinesRevision: results.map(({ machine }) => versionOf(machine)).join(" "),
    nextChange: nextChangeOf([row.status, ...(members === undefined ? [] : memberStatusesOf(members))], now),
  };
}

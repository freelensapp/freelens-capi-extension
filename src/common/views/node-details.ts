/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a node of the tree of a Cluster other than its root (SPEC-0005, P17, P20), as pure functions of the
// tree and of the result of the model for its object. The details of the root are those of a Cluster (SPEC-0004),
// which the page gives the reads of the tree. Each section is left out when it has nothing to show:
//
// 1. Metadata: those of the host, with the namespace as the namespace badge and the owners as links to their nodes,
//    when the tree holds them, else as text; for a KubeadmConfig, a KubeadmConfigTemplate, a KubeadmControlPlane, the
//    ClusterClass and every object of a provider, the annotations in a row of their own, every one but the one that
//    `kubectl apply` writes, whose presence alone they say (`annotations.ts`).
// 2. Place: its role among the objects of the Cluster, the object above it and the field by which the tree found it,
//    a link to that node; for one under Other objects, or under the row of an owner that cannot be read, why.
// 3. Status: from `statusOf` of the node, as the details of a Cluster show theirs: the health, what it rests on (P10)
//    and the source of its tone; the activities; the marks of freshness; the condition that sums it up, its message
//    nested; the issues; the notes of the model; the phase; the deprecated failure fields. For a node that cannot be
//    read, why, with the message of each answer (P12).
// 4. Its facts, those of its kind. A Machine has none here: the sections of the details of a Machine that are the
//    Machine's, its Status among them, are one content wherever its details open, the pure functions of
//    `machine-details.ts` (SPEC-0008, P1), and the details of its node give them the row of the Machine, with what
//    the tree computed for it, and the nodes of the tree of the two objects that it names. A MachinePool has none here
//    either: its sections are those of `machine-pool-details.ts`, by the same rule (SPEC-0010, P1). Nor has a
//    KubeadmControlPlane, whose sections are those of `control-plane-details.ts` (SPEC-0011, P5), nor a
//    MachineDeployment or a MachineSet, whose sections are those of `machine-deployment-details.ts` and of
//    `machine-set-details.ts` (SPEC-0009, P7), nor a control plane of another provider, whose sections are those of
//    `other-control-plane-details.ts` (SPEC-0011, P14), nor a MachineHealthCheck, whose sections are those of
//    `health-check-details.ts` (SPEC-0013, P6), nor a ClusterResourceSet, whose sections are those of
//    `cluster-resource-set-details.ts` (SPEC-0014, "The details of a ClusterResourceSet").
// 5. Conditions: each with its weight, its type, its status and its reason as written, the instant of its last
//    transition, a mark of an older generation, and its message, nested.
//
// An IPAddressClaim and an IPAddress have, in the place of facts, the sections Pool and Address that their details
// share with them (SPEC-0015, P7; `ip-address-details.ts`): the pool is a link by the definition of its kind, which the
// tree reads, and never the pool. A KubeadmConfig has the section Bootstrap data after its Status, and it and a
// KubeadmConfigTemplate have Kubeadm configuration after the facts of a template and before the conditions
// (SPEC-0014, P10, P11; `bootstrap-details.ts`): numbers and closed words, with no text of their specs. The node of a
// ClusterClass has no fact of its own: its variables and its patches are in the sections that every view of a class
// shares, with nothing of them but what SPEC-0012, P1 lists.

import { parseTime } from "../parsers/time";
import { deprecatedConditionsOf, readContractReady, readyFieldsOf } from "../status/index";
import { isDoing } from "./action-facts";
import { clustersOfSet } from "./add-on-reach";
import { annotationsOf } from "./annotations";
import { bootstrapDataOf, kubeadmConfigRowsOf } from "./bootstrap-details";
import { activityCell, conditionOf, healthCell } from "./cluster-cells";
import { conditionViews, messageLines, noteWords, parsedTimeOf, subjectKindsOf, toneSourceOf } from "./cluster-details";
import { lastFailureOf } from "./cluster-resource-set-cells";
import { pausedByAnnotation, poolDefinitionOf, unreadWords } from "./cluster-tree";
import { clusterLabelOf, inputStateOf } from "./context";
import { summaryTypeOf } from "./control-plane-cells";
import { targetsBasisText } from "./health-check-cells";
import { waitingLine } from "./ip-address-cells";
import { addressSectionOf, addressSectionOfClaim, poolSectionOfNode } from "./ip-address-details";
import { addressIndexOf, addressOfClaim } from "./ip-addresses";
import { poolActivityCell, statusCell as poolStatusCell } from "./machine-pool-cells";
import { fieldsOf, groupOf, listOf, metadataOf, nameOf, namespaceOf, ownersOf, textOf } from "./objects";
import { NO_READS, readOnceAt } from "./read-state";
import {
  CONTROL_PLANE_TEMPLATE,
  classReferenceOf,
  contractReferenceOf,
  controlPlaneTemplateOf,
  isClusterApiKind,
  isKubeadmConfig,
  isKubeadmConfigTemplate,
  isKubeadmControlPlane,
  scaleOf,
} from "./references";
import { replicasStatusCell } from "./replica-cells";
import { addressOf } from "./tree-address";
import { nameText, objectText, placeReasonWords, poolInfrastructureOf, treeCellsOf } from "./tree-cells";
import { VIRTUAL_NAMES } from "./tree-rows";
import {
  ADD_ON_DETAIL_WORDS,
  CONTRACT_BASIS_WORDS,
  CONTROL_PLANE_DETAIL_WORDS,
  EXTENSION_CONFIG_WORDS,
  IP_ADDRESS_WORDS,
  MACHINE_DEPLOYMENT_DETAIL_WORDS,
  MACHINE_SET_DETAIL_WORDS,
  ROLE_WORDS,
} from "./words";

import type {
  Activity,
  ClusterClassObject,
  ClusterObject,
  ClusterResourceSetObject,
  ConditionsResult,
  Issue,
  KubeObjectData,
  MachineDeploymentObject,
  MachineHealthCheckObject,
  MachineObject,
  MachinePoolObject,
  MachineSetObject,
  ObjectStatus,
} from "../status/index";
import type { ShownAnnotations } from "./annotations";
import type { BootstrapDataSection, KubeadmConfigRow } from "./bootstrap-details";
import type { ActivityCell, HealthCell, Mark, Time } from "./cluster-cells";
import type { Answer, ConditionView, MessageLineView, ToneSource } from "./cluster-details";
import type { ClusterTree, NodeStatus, ObjectNode, Placement, ReferenceNode, TreeNode } from "./cluster-tree";
import type {
  ClusterClassRow,
  ClusterResourceSetRow,
  ContextObjects,
  ControlPlaneClusterInput,
  ControlPlaneRow,
  ExtensionConfigRow,
  HealthCheckRow,
  IPAddressClaimRow,
  IPAddressRow,
  MachineDeploymentRow,
  MachinePoolRow,
  MachineRow,
  MachineSetRow,
} from "./context";
import type { AddressSection, PoolSection } from "./ip-address-details";
import type { InfrastructurePoolRead, MachineKindAnswer, PoolStatusCell } from "./machine-pool-cells";
import type { ProviderOperatorObject } from "./provider-rows";
import type { WordsCell } from "./tree-cells";
import type { TreeRow } from "./tree-rows";

const CORE = "cluster.x-k8s.io";
const ADDONS = "addons.cluster.x-k8s.io";
const IPAM = "ipam.cluster.x-k8s.io";
const OPERATOR = "operator.cluster.x-k8s.io";
const RUNTIME = "runtime.cluster.x-k8s.io";

// A link to a node of the tree, by its identity, with the words that it shows.
export interface NodeLink {
  readonly node: string;
  readonly text: string;
}

// An owner of an object: a link to its node when the tree holds it, an owner of Cluster API included; else text, its
// kind and its name, since the details of the host would hold the menu of the host for one of Cluster API (SPEC-0001,
// A7), and the tree has no version for the link of one of a provider whose kind it does not read (P5).
export interface OwnerView {
  readonly kind: string;
  readonly name: string;
  readonly node: string | undefined;
}

export interface MetadataView {
  // The namespace of the object, which the details show as the namespace badge of the host (SPEC-0004, P32).
  readonly namespace: string | undefined;
  readonly owners: readonly OwnerView[];
  // The annotations of the kinds of P20, which the details show in a row of their own, the metadata of the host
  // leaving them out; undefined for every other kind, whose annotations the host shows.
  readonly annotations: ShownAnnotations | undefined;
}

// The place of a node (P7, P17): its role, the object above it and how the tree found it, or why no rule placed it.
export interface PlaceView {
  // The role of an object of a provider, in the words of SPEC-0003; the kind of an object of Cluster API.
  readonly role: string;
  // The nearest object above it, the virtual nodes between them left out; a link to its node.
  readonly of: NodeLink | undefined;
  // The virtual node right above it, when there is one, as Workers or Other objects.
  readonly under: string | undefined;
  // How the tree found it, in words.
  readonly by: string | undefined;
  // Why it sits under Other objects, or under the row of an owner that cannot be read.
  readonly reason: string | undefined;
}

// The form of a pause of an object (SPEC-0003, P19): by its own annotation, which the tree tells by its presence; by
// `spec.paused` of its Cluster, which reaches every object of it whose controller honours it; or both.
export type NodePause = "own" | "cluster" | "both";

export interface NodeActivity {
  readonly mark: Mark;
  readonly name: string;
  readonly since: Time | undefined;
  // The stage of a deletion, the reason and the message of its condition (R2.25, R2.49, R2.81).
  readonly stage: { readonly reason: string | undefined; readonly lines: readonly MessageLineView[] } | undefined;
  readonly pause: NodePause | undefined;
  // The message of the condition of the activity, nested, and what the view says of the activity beside it; set on a
  // KubeadmControlPlane, on a MachineDeployment and on a MachineSet alone (SPEC-0011 and SPEC-0009, "The details", 2),
  // and, on an IPAddressClaim that waits, for what, and the line that says why (SPEC-0015, P7).
  readonly lines?: readonly MessageLineView[];
  readonly remark?: string;
  // The object that makes it hold, when it is another.
  readonly source: { readonly kind: string | undefined; readonly name: string | undefined } | undefined;
}

export interface NodeStatusSection {
  // An input of its model still loads: the marks show the spinner, never a mark computed without it.
  readonly pending: boolean;
  readonly health: HealthCell;
  // What the health rests on, in the words of its cell Status (P10).
  readonly restsOn: WordsCell;
  readonly toneSource: ToneSource | undefined;
  readonly activities: readonly NodeActivity[];
  // Idle or Unknown, when no activity holds or a source cannot be read.
  readonly otherActivities: readonly Mark[];
  // The condition that sums it up, when its health rests on one that is written.
  readonly summary:
    | {
        readonly type: string;
        readonly status: string | undefined;
        readonly reason: string | undefined;
        readonly since: Time | undefined;
        readonly lines: readonly MessageLineView[];
      }
    | undefined;
  readonly issues: readonly Issue[];
  // The issues counted in one line, in the place of a line for each; set on a ClusterResourceSet alone, with issues
  // (SPEC-0014, "The details of a ClusterResourceSet", 2).
  readonly issuesCounted?: string;
  // The row Last failure of a ClusterResourceSet, from the note of the status model (SPEC-0014, P6).
  readonly lastFailure?: { readonly words: string; readonly since: Time | undefined };
  readonly notes: readonly string[];
  // The first note of a MachinePool with no Machine waits for the read of the field that gives its words: the spinner
  // of the host stands in its place, before the notes (SPEC-0010, P4).
  readonly notePending?: true;
  // The conditions that the deprecated `Ready` of a MachinePool sums, each while it is `False`, with its status, its
  // reason and its message as written, after the notes, under the label "deprecated": nothing weighs them, so the
  // details show no weight of theirs (SPEC-0010, P15; SPEC-0001, A5).
  readonly deprecatedConditions?: readonly ConditionView[];
  // What follows from a workload cluster that cannot be reached, under that mark of freshness; set on a
  // KubeadmControlPlane alone (SPEC-0011, "The details", 2; fact 7).
  readonly unreachable?: string;
  // The phase as the project writes it, with the remark that the project tells no software to decide on it, where
  // the type of the phase says so (P17).
  readonly phase:
    | {
        readonly written: string;
        readonly deprecated: boolean;
        readonly remark: string | undefined;
        // The instant at which the phase of a Machine last changed, `status.lastUpdated` (SPEC-0008, "The details", 2;
        // SPEC-0001, R2.40).
        readonly since?: Time;
      }
    | undefined;
  readonly failure: { readonly reason: string | undefined; readonly message: string | undefined } | undefined;
}

// A fact of the kind of a node (P17).
export type Fact =
  // A deprecated field with its label (kit, "Status"; SPEC-0028, P11).
  | {
      readonly name: string;
      readonly form: "text";
      readonly text: string;
      readonly tooltip?: string;
      readonly deprecated?: boolean;
    }
  // Nodes of the tree, as links, each with the field that names it, when one does.
  | {
      readonly name: string;
      readonly form: "links";
      readonly links: readonly (NodeLink & { readonly field?: string })[];
    }
  // A field that the project writes only as true, in the three words of SPEC-0004, P27.
  | { readonly name: string; readonly form: "answer"; readonly answer: Answer; readonly field: string }
  // The link to the details of the host of an object of a provider, at the version of its contract (SPEC-0001, A6).
  | { readonly name: string; readonly form: "host"; readonly text: string; readonly selfLink: string }
  // Words, each on its line.
  | { readonly name: string; readonly form: "list"; readonly items: readonly string[] };

export interface NodeDetails {
  readonly node: ObjectNode | ReferenceNode;
  // The title of the drawer of the host, `<Kind>: <name>`.
  readonly title: string;
  readonly metadata: MetadataView | undefined;
  readonly place: PlaceView;
  readonly status: NodeStatusSection | undefined;
  // What a node that cannot be read says (P12), or undefined while its kind still loads.
  readonly unread: { readonly words: string; readonly messages: readonly string[] } | undefined;
  readonly loading: boolean;
  readonly facts: readonly Fact[];
  readonly conditions: readonly ConditionView[] | undefined;
  // For the node of a Machine that the tree read and evaluated: what the shared sections of its details take
  // (SPEC-0008, P1), in the place of its status, its facts and its conditions.
  readonly machine?: MachineOfNode;
  // For the node of a MachinePool that the tree read and evaluated: what the sections of its details that every view of
  // a MachinePool shares take, in the same place (SPEC-0010, P1).
  readonly machinePool?: MachinePoolOfNode;
  // For the node of a MachineDeployment that the tree read and evaluated, in the same place (SPEC-0009, P7).
  readonly machineDeployment?: MachineDeploymentOfNode;
  // For the node of a MachineSet that the tree read and evaluated, in the same place (SPEC-0009, P7).
  readonly machineSet?: MachineSetOfNode;
  // For the node of an IPAddressClaim or of an IPAddress that the tree read: the sections Pool and Address, in the place
  // of its facts (SPEC-0015, P7), whose Status and Place stay those of the node.
  readonly ipam?: IpamOfNode;
  // For the node of a KubeadmConfig that the tree read: the section Bootstrap data, after its Status (SPEC-0014, P11).
  readonly bootstrapData?: BootstrapDataSection;
  // For that node and for the node of a KubeadmConfigTemplate that the tree read: the rows of the section Kubeadm
  // configuration, after the facts of its kind (SPEC-0014, P10).
  readonly kubeadmConfiguration?: readonly KubeadmConfigRow[];
  // For the node of a control plane of any provider that the tree read and evaluated, in the same place (SPEC-0011, P5,
  // P14).
  readonly controlPlane?: ControlPlaneOfNode;
  // For the node of a MachineHealthCheck that the tree read and evaluated, in the same place (SPEC-0013, P6).
  readonly healthCheck?: MachineHealthCheckOfNode;
  // For the node of a ClusterResourceSet that the tree read and evaluated, in the same place (SPEC-0014, "The details of
  // a ClusterResourceSet"): its row, as its page builds one, whose one Cluster is that of the tree.
  readonly clusterResourceSet?: ClusterResourceSetRow;
  // For the node of a ClusterClass that the tree read and evaluated: its row, whose Clusters are the one of the tree,
  // which the shared sections of its details take (SPEC-0012, P7).
  readonly clusterClass?: ClusterClassRow;
  // The node of the tree of a template that the class names, in the namespace of the class, when the tree holds it (P8).
  readonly classTemplateNode?: (apiVersion: string, kind: string, name: string) => string | undefined;
}

// The sections Pool and Address of the node of an IPAddressClaim or of an IPAddress (SPEC-0015, P7).
export interface IpamOfNode {
  readonly pool: PoolSection;
  readonly address: AddressSection;
  // The node of the IPAddress of a claim, where the tree holds it; undefined for the node of an IPAddress itself.
  readonly addressNode: string | undefined;
}

// The control plane of a node of the tree, of any provider, for the sections of its details that every view of one
// shares (SPEC-0011, P5, P14).
export interface ControlPlaneOfNode {
  // The row of the control plane, as its page builds one, with what the tree computed for its node.
  readonly row: ControlPlaneRow;
  // The node of the tree of the template of its infrastructure machines, where it holds it.
  readonly references: { readonly infrastructure: string | undefined };
  // What the tree computed for a node, by its identity, for the Machines that the control plane controls (P10, P12).
  readonly statusOf: (node: string) => NodeStatus | undefined;
}

// The MachineDeployment of a node of the tree, for the sections of its details that every view of a MachineDeployment
// shares (SPEC-0009, P7).
export interface MachineDeploymentOfNode {
  // The row of the MachineDeployment, as its page builds one, with what the tree computed for its node.
  readonly row: MachineDeploymentRow;
  // The nodes of the tree of its bootstrap template and of its infrastructure machine template, where it holds them.
  readonly references: { readonly bootstrap: string | undefined; readonly infrastructure: string | undefined };
  // What the tree computed for the object of another node, its MachineSets and their Machines, by its identity.
  readonly statusOf: (node: string) => NodeStatus | undefined;
}

// The MachineSet of a node of the tree, for the sections of its details that every view of a MachineSet shares, by the
// same rule (SPEC-0009, P7).
export interface MachineSetOfNode {
  // The row of the MachineSet, as its page builds one, with what the tree computed for its node. Its owner comes from the
  // index of the tree, by the function of the row of the page (`machineSetOwnerOf`).
  readonly row: Omit<MachineSetRow, "owner">;
  readonly references: { readonly bootstrap: string | undefined; readonly infrastructure: string | undefined };
  // What the tree computed for the object of another node, its Machines, by its identity.
  readonly statusOf: (node: string) => NodeStatus | undefined;
}

// The MachineHealthCheck of a node of the tree, for the sections of its details that every view of one shares (SPEC-0013,
// P6).
export interface MachineHealthCheckOfNode {
  // The row of the check, as its page builds one, with what the tree computed for its node, but its outputs of P5, which
  // the sections compute for the time at which they render, from `context` (`healthCheckRowOfNode`).
  readonly row: Omit<HealthCheckRow, "outputs">;
  readonly context: NodeStatus["context"];
  // The node of the tree of a Machine, and that of another check, by its name; undefined where it holds none.
  readonly machineNode: (name: string) => string | undefined;
  readonly checkNode: (name: string) => string | undefined;
}

// The MachinePool of a node of the tree, for the sections of its details that every view of a MachinePool shares
// (SPEC-0010, P1).
export interface MachinePoolOfNode {
  // The row of the MachinePool, as its page builds one, with what the tree computed for its node.
  readonly row: MachinePoolRow;
  // How the tree read the infrastructure pool that it names, as a node, for the word of its counters (SPEC-0010, P4).
  readonly infrastructure: InfrastructurePoolRead;
  // The nodes of the tree of the bootstrap config and of the infrastructure pool that it names, where the tree holds
  // them: its links open a node there.
  readonly references: { readonly bootstrap: string | undefined; readonly infrastructure: string | undefined };
  // What the tree computed for a node, by its identity: for the counts of its Machines, and for the mark and the issues
  // of the two objects that it names, which are those of their nodes (SPEC-0010, P9, P11, P15).
  readonly statusOf: (node: string) => NodeStatus | undefined;
}

// The Machine of a node of the tree, for the sections of its details that every view of a Machine shares (SPEC-0008,
// P1; SPEC-0005, P17).
export interface MachineOfNode {
  // The row of the Machine, as the page of the Machines builds one, with what the tree computed for its node: the
  // status and the conditions of the model, with its Cluster, the root of the tree, the MachineHealthChecks of its
  // namespace and the controllers (SPEC-0003, "What it takes and returns"). The marks of its details are those of its
  // row in the tree.
  readonly row: MachineRow;
  // The nodes of the tree of the bootstrap object and of the infrastructure machine that the Machine names, where the
  // tree holds them: the links of its details keep the rules of the tree, and open a node (SPEC-0005, P5; SPEC-0008,
  // "Changes to the approved specs").
  readonly references: { readonly bootstrap: string | undefined; readonly infrastructure: string | undefined };
}

// Metadata (P5, P20)

// The kinds whose details leave the annotations out of the metadata of the host (P20): their specs hold, or may hold,
// what SPEC-0001, A3 never shows, and the annotation that `kubectl apply` writes copies the spec.
function hidesAnnotations(node: ObjectNode): boolean {
  if (!isClusterApiKind(node.group, node.kind)) return true;
  return (
    (node.group === "bootstrap.cluster.x-k8s.io" &&
      (node.kind === "KubeadmConfig" || node.kind === "KubeadmConfigTemplate")) ||
    isKubeadmControlPlane(node.group, node.kind) ||
    (node.group === CORE && (node.kind === "ClusterClass" || node.kind === "Cluster"))
  );
}

function metadataView(tree: ClusterTree, node: ObjectNode): MetadataView {
  return {
    namespace: namespaceOf(node.object),
    owners: ownersOf(node.object).map((owner) => {
      const id = addressOf(owner.group, owner.kind, owner.name);

      return { kind: owner.kind, name: owner.name, node: tree.nodes.has(id) ? id : undefined };
    }),
    annotations: hidesAnnotations(node) ? annotationsOf(node.object) : undefined,
  };
}

// Place (P7, P17)

// The nearest node above a node that is an object, the virtual nodes between them left out, and the virtual node
// right above it.
function aboveOf(tree: ClusterTree, id: string): { of: TreeNode | undefined; under: TreeNode | undefined } {
  const parent = tree.parents.get(id);
  const under = parent === undefined ? undefined : tree.nodes.get(parent);
  let of = under;

  while (of !== undefined && of.form !== "object" && of.form !== "reference") {
    const above = tree.parents.get(of.id);

    of = above === undefined ? undefined : tree.nodes.get(above);
  }
  return { of, under: under?.form === "virtual" || under?.form === "kind" ? under : undefined };
}

function placementWords(tree: ClusterTree, placement: Placement): string | undefined {
  switch (placement.by) {
    case "root":
      return undefined;
    case "reference":
      return placement.field;
    case "label":
      return `the label ${placement.label}`;
    case "controller":
      return "its controller";
    case "cluster-owner":
      return "its owner reference to the Cluster";
    case "cluster-name":
      return "spec.clusterName";
    case "selector":
      return "its selector, which selects the Cluster";
    case "binding":
      return "the binding of the Cluster, which names it";
    case "claim":
      return placement.field;
    case "owner": {
      const owner = tree.nodes.get(placement.owner);

      return owner === undefined ? "its owner" : `its owner, ${nameText(owner)}`;
    }
    case "reason":
      return undefined;
    case "kind":
      return "the owner references of the objects that it owns, as the row of an owner of a kind that cannot be read";
  }
}

function linkOf(node: TreeNode | undefined): NodeLink | undefined {
  return node === undefined || (node.form !== "object" && node.form !== "reference")
    ? undefined
    : { node: node.id, text: nameText(node) };
}

function placeView(tree: ClusterTree, node: ObjectNode | ReferenceNode): PlaceView {
  const { of, under } = aboveOf(tree, node.id);

  return {
    role: node.role === undefined ? node.kind : ROLE_WORDS[node.role],
    of: linkOf(of),
    under: under === undefined ? undefined : under.form === "virtual" ? VIRTUAL_NAMES[under.role] : nameText(under),
    by: placementWords(tree, node.placement),
    reason: node.placement.by === "reason" ? placeReasonWords(node.placement.reason) : undefined,
  };
}

// Status (P17)

// The object whose status a section shows: a node of the tree, or the object of a row, a Machine, a MachineDeployment, a
// MachineSet, a MachinePool, a control plane, a ClusterClass, a MachineHealthCheck, a ClusterResourceSet, an
// IPAddressClaim or an object of the Cluster API Operator.
interface Subject {
  readonly group: string;
  readonly kind: string;
  readonly name: string;
  readonly object: KubeObjectData;
}

function pauseOf(subject: Subject, cluster: ClusterObject | undefined): NodePause {
  const own = pausedByAnnotation(subject.object);
  const clusterPaused = fieldsOf(cluster?.spec)?.paused === true;

  if (own && clusterPaused) return "both";
  return own ? "own" : "cluster";
}

function activitiesOf(
  node: Subject,
  status: ObjectStatus,
  cell: ActivityCell,
  cluster: ClusterObject | undefined,
): NodeActivity[] {
  const { activities } = status;

  if (activities.state !== "read") return [];

  const own = { kind: node.kind, name: node.name };

  return activities.activities.map((activity, index) => {
    const condition = activity.condition;

    return {
      mark: cell.marks[index],
      name: activity.name,
      since: parsedTimeOf(activity.since),
      stage:
        activity.name === "Deleting" && condition !== undefined
          ? { reason: condition.reason, lines: messageLines(condition.parsedMessage) }
          : undefined,
      pause: activity.name === "Paused" ? pauseOf(node, cluster) : undefined,
      source:
        activity.source === undefined || (activity.source.kind === own.kind && activity.source.name === own.name)
          ? undefined
          : { kind: activity.source.kind, name: activity.source.name },
    };
  });
}

// The kinds whose phase the project tells no software to decide on (P17; api/core/v1beta2/machine_phase_types.go:24-28;
// api/core/v1beta2/machinepool_types.go:248-252); a MachineDeployment has a phase with no such remark.
const PHASE_REMARKS: Readonly<Record<string, string>> = {
  Machine: "The project tells no software to decide on the phase of a Machine.",
  MachinePool: "The project tells no software to decide on the phase of a MachinePool.",
};

function statusSection(
  node: Subject,
  cluster: ClusterObject | undefined,
  status: Pick<NodeStatus, "status" | "pending">,
  restsOn: WordsCell,
): NodeStatusSection {
  const result = status.status;
  const cell = activityCell(result);
  const activities = activitiesOf(node, result, cell, cluster);
  const { health } = result;
  const basis = health.health === "none" ? undefined : health.restsOn;
  const summary = basis?.form === "condition" || basis?.form === "bindings" ? basis.condition : undefined;
  const failure = result.notes.find((note) => note.code === "deprecated-failure");

  return {
    pending: status.pending,
    health: healthCell(result),
    restsOn,
    toneSource: toneSourceOf(result),
    activities,
    otherActivities: cell.marks.slice(activities.length),
    summary:
      summary === undefined
        ? undefined
        : {
            type: summary.type,
            status: summary.status,
            reason: summary.reason,
            since: parsedTimeOf(summary.lastTransitionTime),
            lines: messageLines(summary.parsedMessage),
          },
    issues: health.health === "none" ? [] : health.issues,
    notes: result.notes.map(noteWords).filter((words): words is string => words !== undefined),
    phase:
      result.phase?.written === undefined ||
      !(node.group === CORE && ["Machine", "MachinePool", "MachineDeployment"].includes(node.kind))
        ? undefined
        : { written: result.phase.written, deprecated: result.phase.deprecated, remark: PHASE_REMARKS[node.kind] },
    failure: failure?.code === "deprecated-failure" ? { reason: failure.reason, message: failure.message } : undefined,
  };
}

// What the health of an object rests on that a condition sums up, as the details of a Cluster say it: the condition
// that the model names, with its status; that it is ready by its contract, with the field in the tooltip, for a control
// plane of another provider that writes none (SPEC-0003, P15); N/A for a deleting object, to which the model gives no
// health.
function conditionBasis(status: ObjectStatus): WordsCell {
  const { health } = status;
  const basis = health.health === "none" ? undefined : health.restsOn;

  if (basis?.form === "contract") {
    const tooltip = CONTRACT_BASIS_WORDS.why(basis.field).map((text) => ({ text, indentation: 0 }));

    return { text: CONTRACT_BASIS_WORDS.ready, tooltip };
  }
  // The health of a ClusterResourceSet rests on `ResourcesApplied` with its bindings (SPEC-0003, P12).
  if (basis?.form !== "condition" && basis?.form !== "bindings") return { text: "N/A", tooltip: [] };

  const type = basis.form === "condition" ? basis.type : "ResourcesApplied";

  return {
    text: basis.condition === undefined ? `${type}, not written yet` : `${type}: ${basis.condition.status ?? "N/A"}`,
    tooltip: [],
  };
}

// The Status section of an object from the row of its page, the section of a node of the tree. The condition that sums
// the object up, `standing`, stands with its message also for a deleting object, to which the model gives no health. A
// MachineSet has none, and its health rests on its replicas (SPEC-0009, "The details", Status): what it rests on is the
// cell Status of its list, which is that of its node in the tree.
function rowStatusSection(
  subject: Subject,
  // The Cluster of the object, for the requests of its pause; none for a kind that is of no single Cluster, a
  // ClusterClass, a ClusterResourceSet or an ExtensionConfig.
  row: Pick<MachineRow, "status" | "conditions" | "pending"> & Partial<Pick<MachineRow, "cluster">>,
  standing: "Ready" | "Available" | "VariablesReady" | "ResourcesApplied" | "Discovered" | undefined,
): NodeStatusSection {
  const { status, conditions } = row;
  const replicas = standing === undefined ? replicasStatusCell(status, conditions) : undefined;
  const section = statusSection(
    subject,
    typeof row.cluster === "object" ? row.cluster.object : undefined,
    { status, pending: row.pending },
    replicas === undefined ? conditionBasis(status) : { text: replicas.text, tooltip: replicas.lines },
  );
  const stands = standing === undefined ? undefined : conditionOf(conditions, standing);

  return {
    ...section,
    summary:
      section.summary ??
      (stands === undefined
        ? undefined
        : {
            type: stands.type,
            status: stands.status,
            reason: stands.reason,
            since: parsedTimeOf(stands.lastTransitionTime),
            lines: messageLines(stands.parsedMessage),
          }),
  };
}

// The Status section of a Machine, from its row (SPEC-0008, "The details", 2; P1), which the details of a Machine show
// alike over the list of its page, in the panel in the details of the host and in the tree of its Cluster: `Ready` is
// the condition that sums it up, and the phase carries `status.lastUpdated`, the instant at which it last changed
// (SPEC-0001, R2.40).
export function machineStatusSection(row: MachineRow): NodeStatusSection {
  const { machine } = row;
  const section = rowStatusSection(
    { group: CORE, kind: "Machine", name: nameOf(machine) ?? "", object: machine },
    row,
    "Ready",
  );
  const since = parsedTimeOf(parseTime(fieldsOf(machine.status)?.lastUpdated));

  return {
    ...section,
    phase: section.phase === undefined ? undefined : { ...section.phase, ...(since === undefined ? {} : { since }) },
  };
}

// The Status section of a MachineDeployment, from its row (SPEC-0009, "The details", Status): `Available` is the
// condition that sums it up, and its phase, which no column of the list shows, stands as written, with no remark of the
// project on it and with no time, which its status does not hold (fact 6). Each of its activities says what the project
// writes of it, the message of its condition, nested, and what follows from a pause (fact 9).
export function machineDeploymentStatusSection(row: MachineDeploymentRow): NodeStatusSection {
  const { deployment, status } = row;
  const { rolloutsPausedBy, stillScales } = MACHINE_DEPLOYMENT_DETAIL_WORDS;
  const section = rowStatusSection(
    { group: CORE, kind: "MachineDeployment", name: nameOf(deployment) ?? "", object: deployment },
    row,
    "Available",
  );

  return {
    ...section,
    activities: wordedActivities(section, status, {
      paused: MACHINE_DEPLOYMENT_DETAIL_WORDS.nothingReconciled,
      // What pauses it, and then what follows, as the words of Paused do ("The details", 2). Paused as a whole too it
      // does not scale (SPEC-0019, F1).
      rolloutPaused: isDoing(status, "Paused") ? rolloutsPausedBy : `${rolloutsPausedBy} ${stillScales}`,
    }),
  };
}

// What the details of a kind say of a pause beside the message of its condition, in the words of the kind: what follows
// from that of the whole object, and, for a MachineDeployment, the one kind that has it, what pauses its rollouts alone.
interface PauseRemarks {
  readonly paused: string;
  readonly rolloutPaused?: string;
}

// What the details of a MachineDeployment (SPEC-0009, "The details", 2), of a MachineSet and of a KubeadmControlPlane
// (SPEC-0011, "The details", 2) say of an activity beside its mark: the lines of the message of its condition, nested,
// for a rollout, a scale and a remediation, which count the Machines and say what holds them, and for a pause the form
// that pauses it, as written, with what follows from it. The stage of a deletion is that of every node
// (`activitiesOf`), and Provisioning comes from a Machine, whose message is not of the object.
function activityWords({ name, condition }: Activity, remarks: PauseRemarks): Pick<NodeActivity, "lines" | "remark"> {
  const message = condition?.parsedMessage;
  const nested = (lines: readonly MessageLineView[]) => (lines.length === 0 ? {} : { lines });
  const whole = nested(message === undefined ? [] : messageLines(message));

  switch (name) {
    case "Rolling out":
    case "Scaling up":
    case "Scaling down":
    case "Remediating":
      return whole;
    case "Paused":
      return { ...whole, remark: remarks.paused };
    case "Rollout paused":
      // The lines of `RollingOut` after the first, which says that a rollout runs, as the tooltip of the column Up to
      // date shows them: a cut of a text that the view shows, which decides nothing (SPEC-0009, P2; SPEC-0003, D4).
      return {
        ...nested(message?.state === "read" ? messageLines({ ...message, lines: message.lines.slice(1) }) : []),
        remark: remarks.rolloutPaused,
      };
    default:
      return {};
  }
}

// The activities of a Status section with those words: `activitiesOf` keeps the activities of the model, one for one
// and in their order.
function wordedActivities(
  { activities }: NodeStatusSection,
  status: ObjectStatus,
  remarks: PauseRemarks,
): readonly NodeActivity[] {
  const read = status.activities.state === "read" ? status.activities.activities : [];

  return activities.map((activity, index) => ({ ...activity, ...activityWords(read[index], remarks) }));
}

// The Status section of a MachineSet, from its row (SPEC-0009, "The details", Status): the section of its node in the
// tree, with no `Available` and no phase, since a MachineSet has neither (facts 1 and 7), and the deprecated failure
// fields when the project wrote them. Its activities say what those of a MachineDeployment say: the message of
// `ScalingUp`, which carries the preflight checks, stands under its activity (fact 7).
export function machineSetStatusSection(row: MachineSetRow): NodeStatusSection {
  const { set, status } = row;
  const section = rowStatusSection(
    { group: CORE, kind: "MachineSet", name: nameOf(set) ?? "", object: set },
    row,
    undefined,
  );

  return {
    ...section,
    activities: wordedActivities(section, status, { paused: MACHINE_SET_DETAIL_WORDS.nothingReconciled }),
  };
}

// The Status section of a ClusterClass, from its row (SPEC-0012, "The details of a ClusterClass", Status):
// `VariablesReady` is the condition that sums it up, and a class has no phase (fact 6).
export function clusterClassStatusSection(row: ClusterClassRow): NodeStatusSection {
  const { clusterClass } = row;

  return rowStatusSection(
    { group: CORE, kind: "ClusterClass", name: nameOf(clusterClass) ?? "", object: clusterClass },
    row,
    "VariablesReady",
  );
}

// The Status section of an ExtensionConfig, from its row (SPEC-0015, P11, 2): `Discovered` is the condition that sums it
// up, and while it is `False` a note says what the start of the controllers does (fact 10).
export function extensionConfigStatusSection(row: ExtensionConfigRow): NodeStatusSection {
  const { extension, conditions } = row;
  const section = rowStatusSection(
    { group: RUNTIME, kind: "ExtensionConfig", name: nameOf(extension) ?? "", object: extension },
    row,
    "Discovered",
  );

  return conditionOf(conditions, "Discovered")?.status === "False"
    ? { ...section, notes: [...section.notes, EXTENSION_CONFIG_WORDS.startOfControllers] }
    : section;
}

// The conditions of a MachinePool that its deprecated `Ready` sums, in the order in which the project names them
// (SPEC-0010, fact 9).
const SUMMED_BY_READY = ["BootstrapReady", "InfrastructureReady", "ReplicasReady"];

// Those of the three that are `False`, as the model reads the deprecated block of the status, their messages cut as those
// of deprecated conditions (SPEC-0010, P15; SPEC-0001, A2; SPEC-0014, P12).
function falseSummedByReady(pool: MachinePoolObject): readonly ConditionView[] {
  const views = conditionViews({ state: "read", conditions: deprecatedConditionsOf(pool), notes: [] }) ?? [];

  return SUMMED_BY_READY.flatMap((type) =>
    views.filter(({ condition }) => condition.type === type && condition.status === "False"),
  );
}

// What the health of a MachinePool rests on, from its Status cell, with the spinner of the host in the place of the
// word of its counters, or of the whole sentence of its note, while the read that gives them is pending (SPEC-0010,
// P4).
function restsOnOf(cell: PoolStatusCell): WordsCell {
  const lines = cell.state === "counts" ? [] : typeof cell.tooltip === "string" ? [cell.tooltip] : cell.tooltip;
  const pending =
    cell.state === "counts" && cell.word === "pending"
      ? { before: `${cell.available} of ${cell.replicas}`, after: "available" }
      : cell.state === "note" && cell.sentence === undefined
        ? { before: "", after: "" }
        : undefined;

  return {
    text: cell.text,
    tooltip: lines.map((text) => ({ text, indentation: 0 })),
    ...(pending === undefined ? {} : { pending }),
  };
}

// The Status section of a MachinePool, from its row and from what its infrastructure pool says of its Machines
// (SPEC-0010, "The details", 2; P1), as that of a Machine: the section of a node of the tree, which the details of a
// pool show alike wherever they open. What its health rests on is its Status cell, the available of the desired in the
// word of P4, the spinner in the place of the word while its read is pending. The note of the model that it has no
// Machine comes first among the notes, in the words of P4, with the deprecated `Ready` after it; and the deprecated
// conditions that are `False` come after the notes, on every pool (P15).
export function machinePoolStatusSection(row: MachinePoolRow, answer: MachineKindAnswer): NodeStatusSection {
  const { pool, status } = row;
  const cell = poolStatusCell(row, answer);
  const section = statusSection(
    { group: CORE, kind: "MachinePool", name: nameOf(pool) ?? "", object: pool },
    typeof row.cluster === "object" ? row.cluster.object : undefined,
    { status, pending: row.pending },
    restsOnOf(cell),
  );
  const deprecated = falseSummedByReady(pool);
  const others = status.notes.filter((note) => note.code !== "no-machine").flatMap((note) => noteWords(note) ?? []);

  return {
    ...section,
    // Unknown, with why a pool never reads Idle ("The list", Activity).
    otherActivities: poolActivityCell(status).marks.slice(section.activities.length),
    ...(cell.state === "note" ? { notes: [...cell.tooltip, ...others] } : {}),
    ...(cell.state === "note" && cell.sentence === undefined ? { notePending: true } : {}),
    ...(deprecated.length === 0 ? {} : { deprecatedConditions: deprecated }),
  };
}

// The node of the tree of the object that a reference names, when the tree holds it.
function heldNode(tree: ClusterTree, value: unknown): string | undefined {
  const reference = contractReferenceOf(value);
  const id = reference === undefined ? undefined : addressOf(reference.apiGroup, reference.kind, reference.name);

  return id !== undefined && tree.nodes.has(id) ? id : undefined;
}

// The nodes of the two objects that the template of the Machines of an object names.
function templateNodesOf(tree: ClusterTree, object: KubeObjectData): MachineSetOfNode["references"] {
  const template = fieldsOf(fieldsOf(fieldsOf(object.spec)?.template)?.spec);

  return {
    bootstrap: heldNode(tree, fieldsOf(template?.bootstrap)?.configRef),
    infrastructure: heldNode(tree, template?.infrastructureRef),
  };
}

// The Status section of a control plane of the list, from its row (SPEC-0011, "The details of a KubeadmControlPlane",
// 2): that of a node of the tree, with the condition that sums it up, `Available`, or `Ready` for one of another
// provider that writes that one alone, and with the pause of the Cluster that names it (P2). It has no phase: a
// KubeadmControlPlane writes none, and that of another provider is no field of the contract. That of a
// KubeadmControlPlane alone says what the project writes of each activity (facts 8, 10, 11, 13), and, while the workload
// cluster cannot be reached, that the checks of etcd and of the components keep their last value (fact 7).
export function controlPlaneStatusSection(row: ControlPlaneRow): NodeStatusSection {
  const { group, kind, object, cluster, status } = row;
  const section = rowStatusSection(
    { group, kind, name: nameOf(object) ?? "", object },
    { ...row, cluster: cluster.state === "named" ? { object: cluster.object } : "not-found" },
    summaryTypeOf(row),
  );

  if (!isKubeadmControlPlane(group, kind)) return section;

  return {
    ...section,
    activities: wordedActivities(section, status, { paused: CONTROL_PLANE_DETAIL_WORDS.nothingReconciled }),
    ...(status.freshness.some(({ cause }) => cause === "Workload cluster unreachable")
      ? { unreachable: CONTROL_PLANE_DETAIL_WORDS.checksKeepLast }
      : {}),
  };
}

// The Status section of a MachineHealthCheck, from its row (SPEC-0013, P6, 2): no condition sums it up and it has no
// phase, and its health rests on how many of its targets are healthy.
export function healthCheckStatusSection(row: HealthCheckRow): NodeStatusSection {
  const { check } = row;
  const { health } = row.status;
  const section = rowStatusSection(
    { group: CORE, kind: "MachineHealthCheck", name: nameOf(check) ?? "", object: check },
    row,
    undefined,
  );

  // N/A for a check that is deleting, to which the model gives no health.
  if (health.health === "none" || health.restsOn.form !== "targets") return section;
  return { ...section, restsOn: { text: targetsBasisText(health.restsOn), tooltip: [] } };
}

// The notes of the model on an IPAddressClaim, in their words, for its details and for its node in the tree: a definition
// of its pool that was read and names no provider is not one that was not read, and neither is a Cluster that is not
// there, which its Place says (SPEC-0015, "Notes and deviations").
function claimNotes(notes: ObjectStatus["notes"], poolNamesNoProvider: boolean, clusterNotFound: boolean): string[] {
  return notes.flatMap((note) => {
    if (note.code === "input-not-given") {
      if (note.input === "provider" && poolNamesNoProvider) return [IP_ADDRESS_WORDS.poolNoProvider];
      if (note.input === "cluster" && clusterNotFound) return [];
    }
    return noteWords(note) ?? [];
  });
}

// The activities of an IPAddressClaim: Provisioning of one that waits says for what, with the line of the cell Status of
// the list that says why, nested, but its own `Ready`, which the section shows below (SPEC-0015, P2, P6, P7).
function claimActivities(section: NodeStatusSection, row: IPAddressClaimRow): readonly NodeActivity[] {
  const lines = (waitingLine(row)?.lines ?? []).map(({ text: line }) => ({
    text: line,
    bullet: false,
    subject: undefined,
    children: [],
  }));

  return section.activities.map((activity) =>
    activity.name === "Provisioning"
      ? { ...activity, remark: IP_ADDRESS_WORDS.waiting, ...(lines.length === 0 ? {} : { lines }) }
      : activity,
  );
}

// The Status section of an IPAddressClaim, from its row (SPEC-0015, P7, Status): `Ready` is the condition that its types
// define (fact 2).
export function ipAddressClaimStatusSection(row: IPAddressClaimRow): NodeStatusSection {
  const { claim } = row;
  const { health } = row.status;
  const shown = rowStatusSection(
    { group: IPAM, kind: "IPAddressClaim", name: nameOf(claim) ?? "", object: claim },
    { ...row, cluster: row.cluster === "none" ? "not-found" : row.cluster },
    "Ready",
  );
  const section = {
    ...shown,
    activities: claimActivities(shown, row),
    notes: claimNotes(row.status.notes, row.poolNamesNoProvider, row.cluster === "not-found"),
  };

  // With no `Ready`, the health rests on the address that the claim names (SPEC-0003, P13). "No address yet" is for the
  // claim that has none by P8: one that controls an address without naming it, or whose IPAddresses were not read, names
  // none, and the section Address says the rest.
  if (health.health === "none" || health.restsOn.form !== "address") return section;

  const { address } = health.restsOn;
  const none = row.address.state === "none" ? IP_ADDRESS_WORDS.noAddress : IP_ADDRESS_WORDS.namesNoAddress;

  return { ...section, restsOn: { text: address === undefined ? none : `IPAddress ${address}`, tooltip: [] } };
}

// The Status section of an IPAddress, from its row: only while it is deleting, since it has no health (SPEC-0015, P7).
export function ipAddressStatusSection(row: IPAddressRow): NodeStatusSection | undefined {
  const { address, status, pending } = row;

  if (metadataOf(address)?.deletionTimestamp === undefined) return undefined;
  return rowStatusSection(
    { group: IPAM, kind: "IPAddress", name: nameOf(address) ?? "", object: address },
    // The kind has no condition and no pause, so its Cluster changes nothing here.
    { status, conditions: { state: "read", conditions: [], notes: [] }, pending },
    "Ready",
  );
}

// The Status section of an object of the Cluster API Operator, from the row of its provider (SPEC-0016, "The details",
// 1): that of a node of the tree, with `Ready` as the condition that sums it up. The row holds no field of its spec but
// its version (SPEC-0016, P9), so the section is given its identity alone, and the kind has no pause and no Cluster.
export function operatorStatusSection(object: ProviderOperatorObject): NodeStatusSection {
  const { kind, name, namespace, status, conditions } = object;

  return rowStatusSection(
    {
      group: OPERATOR,
      kind,
      name,
      object: { apiVersion: `${OPERATOR}/v1alpha2`, kind, metadata: { name, namespace } },
    },
    { status, conditions, pending: false, cluster: "not-found" },
    "Ready",
  );
}

// The activities that the model gives a KubeadmControlPlaneTemplate, a kind with no status (SPEC-0011, P13): Deleting,
// for one that is deleting, as the section Status of every kind shows it (SPEC-0003, P16).
export function controlPlaneTemplateActivities(object: KubeObjectData, status: ObjectStatus): NodeActivity[] {
  const subject = { ...CONTROL_PLANE_TEMPLATE, name: nameOf(object) ?? "", object };

  // It is of no Cluster, so no pause of one reaches it.
  return activitiesOf(subject, status, activityCell(status), undefined);
}

// The Machine of a node, with what the tree computed for it (SPEC-0008, P1): its row, and the nodes of the tree of the
// objects that it names.
function machineOfNode(
  tree: ClusterTree,
  node: ObjectNode,
  status: NodeStatus,
  conditions: ConditionsResult,
  controllersReadOnce: number | undefined,
): MachineOfNode {
  const machine = node.object as MachineObject;
  const spec = fieldsOf(machine.spec);

  return {
    row: {
      machine,
      status: status.status,
      conditions,
      pending: status.pending,
      cluster: { object: tree.root.object as ClusterObject },
      inputs: {
        cluster: "given",
        healthChecks: status.context.healthChecks === undefined ? "not-read" : "given",
        controllers: status.context.controllers === undefined ? "not-read" : "given",
      },
      controllersReadOnce,
    },
    references: {
      bootstrap: heldNode(tree, fieldsOf(spec?.bootstrap)?.configRef),
      infrastructure: heldNode(tree, spec?.infrastructureRef),
    },
  };
}

// The MachinePool of a node, by the same rule (SPEC-0010, P1): its row, whose Machines are those that the tree gave the
// model for its node, how the tree read its infrastructure pool, and the nodes of the objects that it names.
function machinePoolOfNode(
  tree: ClusterTree,
  node: ObjectNode,
  status: NodeStatus,
  conditions: ConditionsResult,
  inputs: NodeDetailsInputs,
): MachinePoolOfNode {
  const pool = node.object as MachinePoolObject;
  const { context } = status;

  return {
    row: {
      pool,
      status: status.status,
      conditions,
      pending: status.pending,
      cluster: { object: tree.root.object as ClusterObject },
      inputs: {
        cluster: "given",
        machines: context.machines === undefined ? "not-read" : "given",
        healthChecks: context.healthChecks === undefined ? "not-read" : "given",
        controllers: context.controllers === undefined ? "not-read" : "given",
      },
      controllersReadOnce: readOnceAt(inputs.context?.providers),
    },
    infrastructure: poolInfrastructureOf(tree, pool),
    references: templateNodesOf(tree, pool),
    statusOf: inputs.statusOf ?? (() => undefined),
  };
}

// The Cluster of the control plane of a node, by the rule of its page (SPEC-0011, P2): the root of the tree when
// its reference names the control plane, and none, with the name in its label, for one that the tree holds by that label
// alone, as under Other objects. The tree looks at its own Cluster alone, so it says no other that names it.
function clusterOfNode(tree: ClusterTree, { object, namedBy }: ObjectNode): ControlPlaneClusterInput {
  return namedBy.some(({ id, field }) => id === tree.root.id && field === "spec.controlPlaneRef")
    ? { state: "named", object: tree.root.object as ClusterObject, others: [] }
    : { state: "unnamed", label: clusterLabelOf(object) };
}

// The KubeadmControlPlane of a node, by the same rule (SPEC-0011, P5): its row, whose status is the one that the tree
// computed with its root as the Cluster, as for every node, and whose Machines are those that the tree gave the model for
// its node; and the node of the template of its infrastructure machines. It is read at `v1beta2` alone (SPEC-0001, A2).
function controlPlaneOfNode(
  tree: ClusterTree,
  node: ObjectNode,
  status: NodeStatus,
  conditions: ConditionsResult,
  inputs: NodeDetailsInputs,
): ControlPlaneOfNode {
  const { group, kind, object } = node;
  const { context } = status;
  // The KubeadmControlPlane is read at `v1beta2` alone, another by the fields of the contract of its definition (P8).
  const contract = isKubeadmControlPlane(group, kind) ? "v1beta2" : (node.resolution?.contract ?? "v1beta2");

  return {
    row: {
      id: `${group}/${kind}`,
      group,
      kind,
      object,
      contract,
      ...scaleOf(node.resolution),
      status: status.status,
      conditions,
      pending: status.pending,
      cluster: clusterOfNode(tree, node),
      inputs: {
        cluster: "given",
        machines: context.machines === undefined ? "not-read" : "given",
        healthChecks: context.healthChecks === undefined ? "not-read" : "given",
        controllers: context.controllers === undefined ? "not-read" : "given",
      },
      controllersReadOnce: readOnceAt(inputs.context?.providers),
    },
    references: { infrastructure: heldNode(tree, controlPlaneTemplateOf(object, contract)[0]?.reference) },
    statusOf: inputs.statusOf ?? (() => undefined),
  };
}

// The ClusterClass of a node (SPEC-0012, P7): its row, whose Clusters are the one of the tree, when that Cluster names
// the class, whatever other Clusters of the namespace the read of the tree holds, with the status that the tree gave
// its root. While that status waits for an input, the Clusters of the row read as loading, so that the section shows
// the spinner in the place of their counts by health. None when the caller gives no status of the root: the node then
// shows its status and its conditions as any node, never that no Cluster uses the class.
function clusterClassOfNode(
  tree: ClusterTree,
  node: ObjectNode,
  status: NodeStatus,
  conditions: ConditionsResult,
  inputs: NodeDetailsInputs,
): ClusterClassRow | undefined {
  const cluster = tree.root.object as ClusterObject;
  const reference = classReferenceOf(cluster);
  const named = reference?.name === node.name && reference.namespace === namespaceOf(node.object);
  const ofRoot = inputs.statusOf?.(tree.root.id);

  if (named && ofRoot === undefined) return undefined;

  const namespace = namespaceOf(cluster);

  return {
    clusterClass: node.object as ClusterClassObject,
    status: status.status,
    conditions,
    pending: status.pending,
    clusters: named && ofRoot !== undefined ? [{ cluster, status: ofRoot.status }] : [],
    clustersRead: {
      state: named && ofRoot?.pending ? "loading" : "read",
      everyNamespace: false,
      namespaces: namespace === undefined ? [] : [namespace],
      held: [],
      waiting: [],
      failures: [],
    },
    controllersReadOnce: readOnceAt(inputs.context?.providers),
  };
}

// The node of a template that a class names (SPEC-0012, P8): the tree holds the templates of the namespace of its
// Cluster, so a template of that kind and that name is the one of a class of the same namespace alone.
function nodeOfTemplate(
  tree: ClusterTree,
  classNamespace: string | undefined,
  apiVersion: string,
  kind: string,
  name: string,
): string | undefined {
  const id = addressOf(groupOf(apiVersion), kind, name);

  return classNamespace === namespaceOf(tree.root.object) && tree.nodes.has(id) ? id : undefined;
}

// The MachineDeployment of a node, by the same rule (SPEC-0009, P7): its row, whose Machines are those of its
// MachineSets that the tree gave the model for its node, and the nodes of the two templates that it names. The current
// MachineSet of the row is for the list alone: the details take every MachineSet from the index (P9).
function machineDeploymentOfNode(
  tree: ClusterTree,
  node: ObjectNode,
  status: NodeStatus,
  conditions: ConditionsResult,
  inputs: NodeDetailsInputs,
): MachineDeploymentOfNode {
  const deployment = node.object as MachineDeploymentObject;
  const { context } = status;
  const machines = context.machines === undefined ? "not-read" : "given";

  return {
    row: {
      deployment,
      status: status.status,
      conditions,
      pending: status.pending,
      cluster: { object: tree.root.object as ClusterObject },
      inputs: {
        cluster: "given",
        machineSets: machines,
        machines,
        healthChecks: context.healthChecks === undefined ? "not-read" : "given",
        controllers: context.controllers === undefined ? "not-read" : "given",
      },
      controllersReadOnce: readOnceAt(inputs.context?.providers),
      current: undefined,
    },
    references: templateNodesOf(tree, deployment),
    statusOf: inputs.statusOf ?? (() => undefined),
  };
}

// The MachineSet of a node, by the same rule (SPEC-0009, P7): its row, whose Machines are those that the tree gave the
// model for its node, and the nodes of the two templates that it names, which sit under its MachineDeployment when one
// controls it.
function machineSetOfNode(
  tree: ClusterTree,
  node: ObjectNode,
  status: NodeStatus,
  conditions: ConditionsResult,
  inputs: NodeDetailsInputs,
): MachineSetOfNode {
  const set = node.object as MachineSetObject;
  const { context } = status;

  return {
    row: {
      set,
      status: status.status,
      conditions,
      pending: status.pending,
      cluster: { object: tree.root.object as ClusterObject },
      inputs: {
        cluster: "given",
        machines: context.machines === undefined ? "not-read" : "given",
        healthChecks: context.healthChecks === undefined ? "not-read" : "given",
        controllers: context.controllers === undefined ? "not-read" : "given",
      },
      controllersReadOnce: readOnceAt(inputs.context?.providers),
    },
    references: templateNodesOf(tree, set),
    statusOf: inputs.statusOf ?? (() => undefined),
  };
}

// The MachineHealthCheck of a node, by the same rule (SPEC-0013, P6): its row, whose Machines are those that the tree
// gave the model for its node, with the nodes of the tree that its sections link to by name.
function machineHealthCheckOfNode(
  tree: ClusterTree,
  node: ObjectNode,
  status: NodeStatus,
  conditions: ConditionsResult,
  inputs: NodeDetailsInputs,
): MachineHealthCheckOfNode {
  const { context } = status;
  const nodeOf = (kind: string) => (name: string) => {
    const id = addressOf(CORE, kind, name);

    return tree.nodes.has(id) ? id : undefined;
  };

  return {
    row: {
      check: node.object as MachineHealthCheckObject,
      status: status.status,
      conditions,
      pending: status.pending,
      cluster: { object: tree.root.object as ClusterObject },
      inputs: {
        cluster: "given",
        machines: context.machines === undefined ? "not-read" : "given",
        healthChecks: context.healthChecks === undefined ? "not-read" : "given",
        controllers: context.controllers === undefined ? "not-read" : "given",
      },
      controllersReadOnce: readOnceAt(inputs.context?.providers),
    },
    context,
    machineNode: nodeOf("Machine"),
    checkNode: nodeOf("MachineHealthCheck"),
  };
}

// Facts (P17)

// A ClusterResourceSet as its page shows it (`clusterResourceSetRowOf`), with the Cluster of the tree alone: what it
// reaches and what the binding of that Cluster records. Bindings that the tree could not read are held, and never
// outside the filter, which says nothing of a tree (SPEC-0014, "The details of a ClusterResourceSet").
function clusterResourceSetOfNode(
  tree: ClusterTree,
  node: ObjectNode,
  { status, context, pending }: NodeStatus,
  conditions: ConditionsResult,
  inputs: NodeDetailsInputs,
): ClusterResourceSetRow {
  const root = tree.root.object as ClusterObject;
  const set = node.object as ClusterResourceSetObject;
  const { bindings } = context;

  return {
    set,
    status,
    conditions,
    pending,
    clusters: clustersOfSet(set, [root], bindings?.map(({ binding }) => binding) ?? [], true).filter(
      ({ name }) => name === nameOf(root),
    ),
    clustersRead: "given",
    bindingsRead: bindings !== undefined ? "given" : pending ? "pending" : "held",
    inputs: { controllers: context.controllers === undefined ? "not-read" : "given" },
    controllersReadOnce: readOnceAt(inputs.context?.providers),
  };
}

function namersOf(tree: ClusterTree, node: ObjectNode | ReferenceNode): (NodeLink & { field: string })[] {
  return node.namedBy.flatMap((named) => {
    const namer = tree.nodes.get(named.id);

    return namer === undefined ? [] : [{ node: namer.id, text: nameText(namer), field: named.field }];
  });
}

function text(name: string, value: string | undefined): Fact[] {
  return value === undefined || value === "" ? [] : [{ name, form: "text", text: value }];
}

// The field of the contract of an object of a provider that says that it is ready, as SPEC-0003, P17 reads it, in the
// three words of SPEC-0004, P27: Yes once true; No while it is unset on an object that has a status, since the
// provider writes it only as true; Unknown while the object has no status, or for a value of the wrong type.
function readyFact(node: ObjectNode): Fact[] {
  // An object with no role is of Cluster API itself, a KubeadmConfig among them, and a template has no such field.
  if (node.role === undefined || node.role === "template") return [];

  const { answer, field } = readContractReady(
    node.object,
    readyFieldsOf(node.role, node.resolution?.contract ?? "v1beta2"),
  );
  let words: Answer;

  if (fieldsOf(node.object.status) === undefined || answer === "unreadable") {
    words = { answer: "Unknown", reason: undefined, written: false };
  } else {
    words = answer === "ready" ? { answer: "Yes", since: undefined } : { answer: "No", reason: undefined };
  }
  return [{ name: "Ready by its contract", form: "answer", answer: words, field }];
}

// The address of the details of the host of an object, as the host writes it in the object; undefined for none.
export function selfLinkOf(object: KubeObjectData): string | undefined {
  const link = textOf(metadataOf(object)?.selfLink);

  return link === undefined || link === "" ? undefined : link;
}

function factsOf(tree: ClusterTree, node: ObjectNode, status: ObjectStatus | undefined): Fact[] {
  const { object } = node;
  const spec = fieldsOf(object.spec);
  const facts: Fact[] = [];

  // A Machine has no fact of its kind here: its version, its provider ID, its Node and the objects that it names are
  // in the sections that every view of a Machine shares (SPEC-0008, P1), which take the place of its facts. Nor has a
  // MachinePool, whose counters, versions and references are in its own (SPEC-0010, P1), nor a KubeadmControlPlane, a
  // MachineDeployment or a MachineSet, by the same rule (SPEC-0011, P5; SPEC-0009, P7), nor the control plane of
  // another provider, whose role the reference of the Cluster gives (SPEC-0011, P14), nor an IPAddressClaim or an
  // IPAddress, whose pool and address are in the two that they share with their details (SPEC-0015, P7), nor a
  // ClusterResourceSet, whose selector and Clusters are in its own (SPEC-0014, "The details of a ClusterResourceSet"). A
  // KubeadmConfig has none, and a KubeadmConfigTemplate those of a template: what their specs hold is in the sections of
  // `bootstrap-details.ts` (SPEC-0014, P10, P11).
  if (node.role !== undefined && node.role !== "control-plane") {
    facts.push(...readyFact(node));
    if (node.role === "infrastructure-machine") facts.push(...text("Provider ID", textOf(spec?.providerID)));

    const selfLink = selfLinkOf(object);

    if (selfLink !== undefined) {
      facts.push({ name: "In Freelens", form: "host", text: `${node.kind} ${node.name}`, selfLink });
    }
  }
  if (node.group === ADDONS && node.kind === "ClusterResourceSetBinding") {
    const items = listOf(spec?.bindings).flatMap((binding) => {
      const set = textOf(fieldsOf(binding)?.clusterResourceSetName) ?? "";

      return listOf(fieldsOf(binding)?.resources).map((resource) => {
        const fields = fieldsOf(resource);

        return `${set}: ${textOf(fields?.kind) ?? ""} ${textOf(fields?.name) ?? ""}, ${fields?.applied === true ? "applied" : "not applied"}`;
      });
    });

    if (items.length > 0) facts.push({ name: "Entries", form: "list", items });
  }
  if (isTemplate(tree, node.id)) {
    facts.push({ name: "Status", form: "text", text: "Its kind has no status." });

    const namers = namersOf(tree, node);

    if (namers.length > 0) facts.push({ name: "Named by", form: "links", links: namers });
  }
  return facts;
}

function isTemplate(tree: ClusterTree, id: string): boolean {
  const node = tree.nodes.get(id);

  return (node?.form === "object" || node?.form === "reference") && node.kind.endsWith("Template");
}

// The IPAddressClaim or the IPAddress of a node, for the sections Pool and Address (SPEC-0015, P7): its pool by the
// definition that the tree read of its kind, and the address, that of a claim by P8 among those of the tree, or how the
// tree did not read them, as the page says it.
function ipamOfNode(tree: ClusterTree, node: ObjectNode, context: NodeDetailsInputs["context"]): IpamOfNode {
  const { object } = node;
  const pool = poolSectionOfNode(object, poolDefinitionOf(context?.tree?.pools, object));

  if (node.kind === "IPAddress") return { pool, address: addressSectionOf(object), addressNode: undefined };

  const reads = context?.reads ?? NO_READS;
  const key = context?.tree?.ipAddresses.key;
  const state = context?.tree === undefined ? "given" : inputStateOf(reads, key, node.namespace);
  const addresses = [...tree.nodes.values()].flatMap((each) =>
    each.form === "object" && each.group === IPAM && each.kind === "IPAddress" ? [each.object] : [],
  );
  const address = state === "given" ? addressOfClaim(object, addressIndexOf(addresses)) : { state, name: undefined };

  return {
    pool,
    address: addressSectionOfClaim(reads, key, node.namespace, address),
    addressNode: address.state === "found" ? addressOf(IPAM, "IPAddress", address.name) : undefined,
  };
}

// Whether the definition of the pool that a claim of the tree names was read and names no provider, as the row of the
// page says it (`poolNamesNoProvider`).
function poolNamesNoProvider(object: KubeObjectData, context: NodeDetailsInputs["context"]): boolean {
  const definition = poolDefinitionOf(context?.tree?.pools, object);

  return definition?.state === "resolved" && definition.provider === undefined;
}

// The details of a node

export interface NodeDetailsInputs {
  readonly status: NodeStatus | undefined;
  readonly conditions: ConditionsResult | undefined;
  // What the read of the providers holds, for the time of a read of it that is not followed, which the row of a Machine
  // and those of the kinds with shared sections carry (SPEC-0006, P20). And the kinds that the tree adds, for the
  // sections Pool and Address of the node of an IPAddressClaim or of an IPAddress: the definitions of the kinds of
  // pool, and how the IPAddresses were read (SPEC-0015, P7).
  readonly context?: Pick<ContextObjects, "reads" | "providers" | "tree">;
  // What the tree computed for the object of another node, by its identity, which the sections of a MachinePool take of
  // its Machines and of the objects that it names (SPEC-0010, P9, P11, P15), those of a MachineDeployment of its
  // MachineSets and of their Machines, and those of a MachineSet of its Machines (SPEC-0009, P9, P10).
  readonly statusOf?: (node: string) => NodeStatus | undefined;
}

// The details of a node of an object, read or not, other than the root of the tree.
export function nodeDetailsOf(
  tree: ClusterTree,
  node: ObjectNode | ReferenceNode,
  inputs: NodeDetailsInputs,
): NodeDetails {
  const title = `${node.kind}: ${objectText(node).slice(node.kind.length + 1)}`;
  const place = placeView(tree, node);

  if (node.form === "reference") {
    const namers = namersOf(tree, node);

    return {
      node,
      title,
      metadata: undefined,
      place,
      status: undefined,
      unread:
        node.read.state === "pending"
          ? undefined
          : { words: unreadWords(node.read), messages: node.read.failures.map((failure) => failure.message) },
      loading: node.read.state === "pending",
      facts: namers.length === 0 ? [] : [{ name: "Named by", form: "links", links: namers }],
      conditions: undefined,
    };
  }

  const { status, conditions } = inputs;
  const given = status !== undefined && conditions !== undefined ? { status, conditions } : undefined;
  const evaluated = node.group === CORE ? given : undefined;
  const row: TreeRow = { node, depth: 0, expandable: false, expanded: false };
  const cells = treeCellsOf(tree, row, { status: inputs.status, counts: undefined, conditions: inputs.conditions });
  const restsOn: WordsCell = cells.status.form === "words" ? cells.status.words : { text: "", tooltip: [] };
  const section =
    inputs.status === undefined
      ? undefined
      : statusSection(node, tree.root.object as ClusterObject, inputs.status, restsOn);
  const isClaim = node.group === IPAM && node.kind === "IPAddressClaim";

  return {
    node,
    title,
    metadata: metadataView(tree, node),
    place,
    status:
      section === undefined || inputs.status === undefined || !isClaim
        ? section
        : {
            ...section,
            // Its Cluster is the root of the tree.
            notes: claimNotes(inputs.status.status.notes, poolNamesNoProvider(node.object, inputs.context), false),
          },
    unread: undefined,
    loading: inputs.status === undefined,
    facts: factsOf(tree, node, inputs.status?.status),
    conditions: inputs.conditions === undefined ? undefined : conditionViews(inputs.conditions),
    ...(node.kind === "Machine" && evaluated !== undefined
      ? {
          machine: machineOfNode(
            tree,
            node,
            evaluated.status,
            evaluated.conditions,
            readOnceAt(inputs.context?.providers),
          ),
        }
      : {}),
    ...(node.kind === "MachinePool" && evaluated !== undefined
      ? { machinePool: machinePoolOfNode(tree, node, evaluated.status, evaluated.conditions, inputs) }
      : {}),
    ...(node.kind === "MachineDeployment" && evaluated !== undefined
      ? { machineDeployment: machineDeploymentOfNode(tree, node, evaluated.status, evaluated.conditions, inputs) }
      : {}),
    ...(node.kind === "MachineSet" && evaluated !== undefined
      ? { machineSet: machineSetOfNode(tree, node, evaluated.status, evaluated.conditions, inputs) }
      : {}),
    ...(node.kind === "MachineHealthCheck" && evaluated !== undefined
      ? { healthCheck: machineHealthCheckOfNode(tree, node, evaluated.status, evaluated.conditions, inputs) }
      : {}),
    ...(isClaim || (node.group === IPAM && node.kind === "IPAddress")
      ? { ipam: ipamOfNode(tree, node, inputs.context) }
      : {}),
    // Of another group than those above, so by its own test: a KubeadmControlPlane, which has no role, and the control
    // plane of another provider, which the reference of the Cluster gives its own (SPEC-0011, P14).
    ...((isKubeadmControlPlane(node.group, node.kind) || node.role === "control-plane") && given !== undefined
      ? { controlPlane: controlPlaneOfNode(tree, node, given.status, given.conditions, inputs) }
      : {}),
    // Of the bootstrap provider of kubeadm, whose configurations and templates only the tree shows (SPEC-0014, P10, P11).
    ...(isKubeadmConfig(node.group, node.kind)
      ? { bootstrapData: bootstrapDataOf(node.object, inputs.status?.status) }
      : {}),
    ...(isKubeadmConfig(node.group, node.kind) || isKubeadmConfigTemplate(node.group, node.kind)
      ? { kubeadmConfiguration: kubeadmConfigRowsOf(node.object) }
      : {}),
    // Of the group of the add-ons, and of no Cluster of its own.
    ...(node.group === ADDONS && node.kind === "ClusterResourceSet" && given !== undefined
      ? { clusterResourceSet: clusterResourceSetOfNode(tree, node, given.status, given.conditions, inputs) }
      : {}),
    ...(node.kind === "ClusterClass" && evaluated !== undefined
      ? {
          clusterClass: clusterClassOfNode(tree, node, evaluated.status, evaluated.conditions, inputs),
          classTemplateNode: (apiVersion: string, kind: string, name: string) =>
            nodeOfTemplate(tree, namespaceOf(node.object), apiVersion, kind, name),
        }
      : {}),
  };
}

// The node of the tree that a name of a subject of a message names, when the tree holds an object of Cluster API of
// that kind and that name (P5): the names of the objects of Cluster API of the Cluster that the view read, its class
// read in another namespace included, the one node of the tree of its kind, by `<Kind>/<name>` and by the plural of
// the kind, `<Kinds>/<name>`, as the subject writes it (`subjectKindsOf`); undefined for any other name, which stays
// text.
export function subjectNodes(tree: ClusterTree): ReadonlyMap<string, string> {
  const found = new Map<string, string>();

  for (const node of tree.nodes.values()) {
    if (node.form !== "object" || !isClusterApiKind(node.group, node.kind)) continue;
    for (const written of subjectKindsOf(node.kind)) found.set(`${written}/${node.name}`, node.id);
  }
  return found;
}

// The Status section of a ClusterResourceSet, from its row (SPEC-0014, "The details of a ClusterResourceSet", 2):
// `ResourcesApplied` sums it up. Its issues are one for each resource and Cluster, so they are counted in one line, those
// of the model, which leaves out a Cluster not reached now; and its last failure has a row of its own (P6).
export function clusterResourceSetStatusSection(row: ClusterResourceSetRow): NodeStatusSection {
  const { set } = row;
  const section = rowStatusSection(
    { group: ADDONS, kind: "ClusterResourceSet", name: nameOf(set) ?? "", object: set },
    row,
    "ResourcesApplied",
  );
  const resources = section.issues.flatMap((issue) => (issue.form === "resource" ? [issue] : []));
  const failure = lastFailureOf(row.status);

  return {
    ...section,
    ...(resources.length === 0
      ? {}
      : {
          issuesCounted: ADD_ON_DETAIL_WORDS.issues(
            resources.length,
            new Set(resources.map(({ cluster }) => cluster)).size,
          ),
        }),
    ...(failure === undefined ? {} : { lastFailure: { words: failure.words, since: failure.since } }),
  };
}

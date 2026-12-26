/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The sections Bootstrap and Infrastructure of the details of an object that names a bootstrap object and an object of
// its infrastructure, a Machine (SPEC-0008, "The details", 8; P8) and a MachinePool (SPEC-0010, "The details", 8 and 9;
// P11, P15), and the references of the template of a MachineDeployment (SPEC-0009, "The details", 7; P11, P12): the
// object of each reference as the view read it, or why it did not, and the flags of `status.initialization`. The
// functions return identities, an object of a provider by its `selfLink` and a KubeadmConfig or a KubeadmConfigTemplate
// by the address of its node with no read of it, and never a target, which the caller gives the component.
//
// The words of a read that did not answer, the messages of its answers and the permission that it takes are here too,
// for every reference of those details, the owner of a Machine among them (DESIGN.md, "Words"; SPEC-0004, P25;
// SPEC-0005, P12), and so is the row Cluster of the section Place of every kind.

import { UNREAD_WORDS } from "./cluster-details";
import { holdsOf } from "./cluster-view";
import { fieldsOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";
import { namespaceRead } from "./read-state";
import { contractReferenceOf, opensInTree, targetReadOf } from "./references";
import { addressOf } from "./tree-address";
import { MACHINE_DETAIL_WORDS } from "./words";

import type { KubeObjectData } from "../status/index";
import type { Answer } from "./cluster-details";
import type { ContextIndex, MachineClusterInput, Part, ProviderKindObjects } from "./context";
import type { ReadFailure, ReadsState } from "./read-state";
import type { ContractReference, ResolvedReference, TargetRead, UnreadReason } from "./references";

const CORE = "cluster.x-k8s.io";

// What a target that the view did not read says (DESIGN.md, "Words"; SPEC-0005, P12): "Not read." and its reason, or
// the reason alone for an object that its namespace, which was read, does not hold.
export function unreadWhy(reason: UnreadReason): string {
  return reason === "not-found" ? UNREAD_WORDS[reason] : `Not read. ${UNREAD_WORDS[reason]}`;
}

// An object of a kind of a provider, or of a control plane, among the kinds that the view reads by `group/kind`, in
// the namespace of the object that names it: the object, when the read of its kind there is done and holds it, else how
// it is not read (SPEC-0004, P18).
export type Lookup =
  | { readonly state: "found"; readonly object: KubeObjectData; readonly resolution: ResolvedReference }
  | { readonly state: "missing"; readonly read: Exclude<TargetRead, { readonly state: "found" }> };

export function lookup(
  reads: ReadsState,
  kinds: ReadonlyMap<string, ProviderKindObjects> | undefined,
  reference: ContractReference,
  namespace: string,
): Lookup {
  const objects = kinds?.get(`${reference.apiGroup}/${reference.kind}`);
  const key = objects?.key;
  const kindRead = key === undefined ? "not-served" : namespaceRead(reads, key, namespace);
  const object =
    objects !== undefined && kindRead !== "not-served" && kindRead.state === "read"
      ? objects.items.find((item) => namespaceOf(item) === namespace && nameOf(item) === reference.name)
      : undefined;

  if (objects !== undefined && object !== undefined) return { state: "found", object, resolution: objects.resolution };

  const read = targetReadOf(objects?.resolution, kindRead, failuresOf(reads, key, namespace), false);

  return { state: "missing", read: read.state === "found" ? { state: "pending" } : read };
}

// The permission that a read of the objects of a kind in a namespace takes (SPEC-0001, R6.4), which a section says
// where an answer to that read was a refusal (SPEC-0008, "The states that are not the happy one").
export function permissionOf(plural: string, group: string, failures: readonly ReadFailure[]): string | undefined {
  return failures.some((failure) => failure.refused) ? `get, list and watch on ${plural} of ${group}` : undefined;
}

// The permission that the read of a kind of a provider, or of a control plane, takes, with the plural of the
// definition that its reference resolved to, when the kind was refused in the namespace of the object that names it; a
// definition that was refused says the permission of its own in its words, and none is said of the kind then.
export function kindPermission(
  kinds: ReadonlyMap<string, ProviderKindObjects> | undefined,
  group: string,
  kind: string,
  read: Exclude<TargetRead, { readonly state: "found" }>,
): string | undefined {
  const resolution = kinds?.get(`${group}/${kind}`)?.resolution;

  return read.state === "unread" && read.reason === "kind-not-read" && resolution?.state === "resolved"
    ? permissionOf(resolution.plural, group, read.failures)
    : undefined;
}

export function failuresOf(reads: ReadsState, key: string | undefined, namespace: string): readonly ReadFailure[] {
  if (key === undefined) return [];

  const holds = holdsOf(reads, key, namespace);

  return [...(holds.load?.failures ?? []), ...(holds.refresh?.failures ?? [])];
}

// What the cluster answered to a read that held a kind back in a namespace (SPEC-0004, P25): the message of each
// answer, and the permission after a refusal.
export interface Refused {
  readonly messages: readonly string[];
  readonly permission: string | undefined;
}

// What the cluster answered to the read of the Clusters of the namespace of an object, when the view holds them back.
export function clusterRefusal(index: ContextIndex, read: MachineClusterInput, namespace: string): Refused {
  const failures = read === "held" ? failuresOf(index.objects.reads, index.objects.clusters?.key, namespace) : [];

  return {
    messages: failures.map((failure) => failure.message),
    permission: permissionOf("clusters", CORE, failures),
  };
}

// The Cluster of an object, in the namespace of the object, with how the view read it: the row Cluster of the section
// Place of every kind. For Clusters held back after a read that failed, the message of each answer and, after a refusal,
// the permission that the read takes (SPEC-0004, P25).
export interface ClusterPlace extends Refused {
  readonly namespace: string;
  readonly name: string;
  readonly read: MachineClusterInput;
}

// The row Cluster of the section Place of an object that names its Cluster in `spec.clusterName`, from how its row was
// given it. A control plane names none, and has its own in `control-plane-details.ts`.
export function clusterPlaceOf(index: ContextIndex, object: KubeObjectData, read: MachineClusterInput): ClusterPlace {
  const namespace = namespaceOf(object) ?? "";

  return {
    namespace,
    name: textOf(fieldsOf(object.spec)?.clusterName) ?? "",
    read,
    ...clusterRefusal(index, read, namespace),
  };
}

// The object whose details name another one: its Cluster as its row was given it, with the words of the Cluster of its
// section Place when the view did not read it, and its namespace, where the objects that it names are.
export interface ReferenceSubject {
  readonly object: KubeObjectData;
  readonly cluster: MachineClusterInput;
  readonly clusterWords: string | undefined;
  readonly namespace: string;
}

// The object that a reference names, a bootstrap object or an object of the infrastructure: its kind, its name and its
// group, how the view read it, and its `selfLink` when it did. A KubeadmConfig and a KubeadmConfigTemplate are the other
// form, `NodeReferenceView`.
export type ObjectReference = ObjectReferenceView | NodeReferenceView;

// What the status model gives the object of a reference (SPEC-0003, P15), for its mark and its issues (SPEC-0010, P15),
// and whether an input of that result still loads, when the spinner stands in the place of the mark. The details of a
// Machine, which read the name and the presence of these objects alone (SPEC-0008, P8), never set it.
export type ReferenceResult = Pick<Part, "status" | "pending">;

export interface ObjectReferenceView {
  readonly form: "object";
  readonly kind: string;
  readonly name: string;
  readonly group: string;
  readonly selfLink: string | undefined;
  readonly read: TargetRead;
  // The permission that the read of its kind takes, when an answer that held the kind back in the namespace of the
  // object was a refusal (SPEC-0008, "The states that are not the happy one").
  readonly permission: string | undefined;
  readonly result?: ReferenceResult;
}

// A KubeadmConfig that an object names, or a KubeadmConfigTemplate (SPEC-0009, P11, P12): the address of its node in
// the tree of the Cluster of the object, from the reference, with no read of the object (SPEC-0005, P2). Every view
// opens it at that node, never at the details of the host (for the KubeadmConfig, decided by the maintainer on
// 2026-12-08; for the template, proposed by SPEC-0009, P11 after that rule). Decided while implementing, under the
// delegation for M2: from the page and the panel it opens the page of the tree at the node, from the tree the node in
// the same drawer; the tree is that of the Cluster of the section Place, which the caller opens, so the data say only
// whether the view knows it; while it does not, the reference is text, with why in the words of the Cluster of the
// section Place. Its result is that of its node, in the tree alone, which reads it (SPEC-0010, P11).
export interface NodeReferenceView {
  readonly form: "node";
  readonly kind: string;
  readonly name: string;
  readonly group: string;
  readonly node: string;
  readonly cluster:
    | { readonly state: "known" }
    | { readonly state: "pending" }
    | ({ readonly state: "unknown"; readonly why: string } & Refused);
  readonly result?: ReferenceResult;
}

export interface ReferenceSection {
  // The object that the reference names: `selfLink` is set when the view read it, and the caller links it to the
  // details of the host, or, in the tree, opens its node; text with why otherwise (SPEC-0004, P18; SPEC-0008, "The
  // details", 8). A KubeadmConfig is the node of the tree that every view opens. Undefined for an object whose
  // bootstrap data the user gave, which names a data Secret and no bootstrap object (SPEC-0008, fact 5; SPEC-0010, fact
  // 10).
  readonly reference: ObjectReference | undefined;
  // What stands in the place of the reference of an object that names none, where its section says so (SPEC-0010, "The
  // details", 8); a Machine sets none.
  readonly noReference?: string;
  // `dataSecretName` of the bootstrap, text: the view never reads the Secret (SPEC-0001, A3).
  readonly dataSecretName?: string;
  readonly flag: {
    readonly label: typeof MACHINE_DETAIL_WORDS.provisioned | typeof MACHINE_DETAIL_WORDS.dataSecretCreated;
    readonly answer: Answer;
    readonly tooltip: string | undefined;
  };
}

// A flag of `status.initialization` (SPEC-0004, P27; DESIGN.md, "Words"): Yes when it is true; Unknown on an object
// with no status yet; No while it is unset, or false, on one that has a status.
export function flagOf(
  object: KubeObjectData,
  field: "infrastructureProvisioned" | "bootstrapDataSecretCreated",
): Answer {
  const status = fieldsOf(object.status);

  if (status === undefined) return { answer: "Unknown", reason: undefined, written: false };
  return fieldsOf(status.initialization)?.[field] === true
    ? { answer: "Yes", since: undefined }
    : { answer: "No", reason: undefined };
}

// A KubeadmConfig or a KubeadmConfigTemplate that an object names, as the node of the tree of the Cluster of the object,
// with no read of it: the Cluster known when the view read it, and otherwise how it is not, in the words of the Cluster
// of the section Place and with what the cluster answered to the read of the Clusters (DESIGN.md, "Words"; SPEC-0004,
// P25).
export function nodeReferenceView(
  index: ContextIndex,
  subject: ReferenceSubject,
  reference: ContractReference,
): NodeReferenceView {
  const { apiGroup: group, kind, name } = reference;
  const { cluster, namespace } = subject;
  const view = { form: "node" as const, kind, name, group, node: addressOf(group, kind, name) };

  if (typeof cluster === "object") return { ...view, cluster: { state: "known" } };
  if (cluster === "pending") return { ...view, cluster: { state: "pending" } };

  // The words of the cell of the Cluster, a sentence of their own, ended as every why of the details is.
  const words = subject.clusterWords ?? "";

  return {
    ...view,
    cluster: {
      state: "unknown",
      why: `${MACHINE_DETAIL_WORDS.configNoTree} ${words === "" || words.endsWith(".") ? words : `${words}.`}`.trim(),
      ...clusterRefusal(index, cluster, namespace),
    },
  };
}

// The reference of an object to its bootstrap object or to an object of its infrastructure, with how the view read that
// object among the kinds that it reads, by `group/kind`, in the namespace of the object; a bootstrap object that only
// the tree lists (`opensInTree`) as the node of the tree that every view opens.
export function referenceView(
  index: ContextIndex,
  subject: ReferenceSubject,
  kinds: ReadonlyMap<string, ProviderKindObjects> | undefined,
  value: unknown,
): ObjectReference | undefined {
  const reference = contractReferenceOf(value);

  if (reference === undefined) return undefined;

  const { apiGroup: group, kind, name } = reference;

  if (opensInTree(group, kind)) return nodeReferenceView(index, subject, reference);

  const found = lookup(index.objects.reads, kinds, reference, subject.namespace);
  const view = { form: "object" as const, kind, name, group };

  if (found.state === "missing") {
    return {
      ...view,
      selfLink: undefined,
      read: found.read,
      permission: kindPermission(kinds, group, kind, found.read),
    };
  }

  const selfLink = textOf(metadataOf(found.object)?.selfLink);

  return { ...view, selfLink: selfLink === "" ? undefined : selfLink, read: { state: "found" }, permission: undefined };
}

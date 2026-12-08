/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The sections of the details of a Machine that are the Machine's (SPEC-0008, "The details", 3 to 11; P1), as pure
// functions of a row of the page, a Machine with what the status model returns for it, of the index of the context of
// the view and of the objects of the providers that the view read (P8). One content wherever the details of a Machine
// open, over the list of its page, in the panel in the details of the host and in the tree of its Cluster: the
// functions return data with identities, a Cluster by its namespace and name, an owner by the address of its node, an
// object of a provider by its `selfLink`, a KubeadmConfig by the address of its node with no read of it, and never a
// target, which the caller gives the component (P1).
//
// - Place: the Cluster, the owner from the owner references, the role, and the label of the name of the control plane.
// - Node: the Node as the Machine knows it (fact 4), or why it has none, in the words of `NodeReady` (fact 5).
// - Versions: wanted and reported, with the mark of `UpToDate` (P4).
// - Certificates, on a control plane Machine alone: the expiry, and the tone from the threshold of its control plane
//   alone (P5).
// - Deletion, while `deletionTimestamp` is set: the seven stages in order, each in one of five states (P6).
// - Bootstrap and Infrastructure: the object of each reference, a KubeadmConfig as its node in the tree of the Cluster,
//   the name of the data Secret as text, never read, and the two flags of `initialization`.
// - Readiness gates, Taints and Conditions.
//
// No mark of state is derived here: the health, the activities and the weights of the conditions come from `statusOf`
// and `conditionsOf` (SPEC-0003, "How a view uses it"). The states of a stage of a deletion, the tone of the time left
// of the certificates and the mark Gone are facts that SPEC-0008 words, read from the fields and the conditions as the
// project writes them (P5, P6; fact 9), and take the tones that DESIGN.md, "Words" and "The theme" give them. The view
// adds no limit and no threshold where the project sets none. The Status section is the component's, from the row, as
// the details of a Cluster show it.

import { parseTime } from "../parsers/time";
import { conditionViews, messageLines, parsedTimeOf, UNREAD_WORDS } from "./cluster-details";
import { holdsOf } from "./cluster-view";
import { inputStateOf } from "./context";
import { clusterCell, machineVersionCell, nodeCell, roleOf } from "./machine-cells";
import { countOf, fieldsOf, labelOf, listOf, metadataOf, nameOf, namespaceOf, ownersOf, textOf } from "./objects";
import { namespaceRead } from "./read-state";
import { contractReferenceOf, isKubeadmConfig, targetReadOf } from "./references";
import { addressOf } from "./tree-address";
import { MACHINE_DETAIL_WORDS, MACHINE_WORDS, STAGE_LABELS } from "./words";

import type { ConditionsResult, KubeObjectData, MachineObject, WeightedCondition } from "../status/index";
import type { Mark, Time, Tone } from "./cluster-cells";
import type { Answer, ConditionView, MessageLineView } from "./cluster-details";
import type { ContextIndex, MachineClusterInput, MachineRow, ProviderKindObjects } from "./context";
import type { Role } from "./machine-cells";
import type { ReadFailure, ReadsState } from "./read-state";
import type { ContractReference, ResolvedReference, TargetRead, UnreadReason } from "./references";

const CORE = "cluster.x-k8s.io";

// The KubeadmControlPlane, the one control plane whose threshold of the certificates the view reads (P5), and whose
// readiness gates it names as its (SPEC-0001, R2.55).
const KUBEADM_GROUP = "controlplane.cluster.x-k8s.io";
const KUBEADM_KIND = "KubeadmControlPlane";

// The label of the name of the control plane of a control plane Machine, a hash when the name is longer than 63
// characters (fact 3; api/core/v1beta2/machine_types.go:52).
const CONTROL_PLANE_NAME_LABEL = "cluster.x-k8s.io/control-plane-name";

function conditionOf(conditions: ConditionsResult, type: string): WeightedCondition | undefined {
  return conditions.state === "read" ? conditions.conditions.find((condition) => condition.type === type) : undefined;
}

function written(value: unknown): string | undefined {
  const text = textOf(value);

  return text === undefined || text === "" ? undefined : text;
}

// A time that the project wrote, with its instant when it is a time of the calendar (SPEC-0003, P30).
interface Start {
  readonly time: Time;
  readonly instant: number | undefined;
}

function startOf(value: unknown): Start | undefined {
  const parsed = parseTime(value);
  const time = parsedTimeOf(parsed);

  return time === undefined ? undefined : { time, instant: parsed.state === "accepted" ? parsed.instant : undefined };
}

// What a target that the view did not read says (DESIGN.md, "Words"; SPEC-0005, P12): "Not read." and its reason, or
// the reason alone for an object that its namespace, which was read, does not hold.
function unreadWhy(reason: UnreadReason): string {
  return reason === "not-found" ? UNREAD_WORDS[reason] : `Not read. ${UNREAD_WORDS[reason]}`;
}

// An object of a kind of a provider, or of a control plane, among the kinds that the view reads by `group/kind`, in
// the namespace of the Machine: the object, when the read of its kind there is done and holds it, else how it is not
// read (SPEC-0004, P18).
type Lookup =
  | { readonly state: "found"; readonly object: KubeObjectData; readonly resolution: ResolvedReference }
  | { readonly state: "missing"; readonly read: Exclude<TargetRead, { readonly state: "found" }> };

function lookup(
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

  const holds = key === undefined ? undefined : holdsOf(reads, key, namespace);
  const read = targetReadOf(
    objects?.resolution,
    kindRead,
    [...(holds?.load?.failures ?? []), ...(holds?.refresh?.failures ?? [])],
    false,
  );

  return { state: "missing", read: read.state === "found" ? { state: "pending" } : read };
}

// Place ("The details", 3)

// The owner of a Machine, from its owner references and never from a label (fact 3; SPEC-0003, "What it takes and
// returns"): found, with the address of its node in the tree of its Cluster (SPEC-0005, P2); not read, with why and
// the message of each answer that held its kind back; still loading; or none.
export type OwnerRead =
  | {
      readonly state: "found";
      readonly kind: string;
      readonly group: string;
      readonly name: string;
      readonly node: string;
    }
  | {
      readonly state: "unread";
      readonly kind: string;
      readonly name: string;
      readonly why: string;
      readonly messages: readonly string[];
      // The permission that the read of its kind takes, when an answer that held the kind back was a refusal and the
      // view knows the plural of the kind ("The states that are not the happy one"; SPEC-0001, R6.4).
      readonly permission: string | undefined;
    }
  | { readonly state: "pending"; readonly kind: string; readonly name: string }
  | { readonly state: "none" };

export interface PlaceSection {
  // The Cluster that `spec.clusterName` names, in the namespace of the Machine, with how the view read it.
  // For Clusters held back after a read that failed, the message of each answer and, after a refusal, the permission
  // that the read takes (SPEC-0004, P25).
  readonly cluster: {
    readonly namespace: string;
    readonly name: string;
    readonly read: MachineClusterInput;
    readonly messages: readonly string[];
    readonly permission: string | undefined;
  };
  readonly owner: OwnerRead;
  readonly role: Role;
  // The label `cluster.x-k8s.io/control-plane-name` of a control plane Machine, as written, which may be a hash of
  // the name (fact 3); undefined on a worker and where the label is not set.
  readonly controlPlaneName: string | undefined;
}

// The permission that a read of the objects of a kind in a namespace takes (SPEC-0001, R6.4), which a section says
// where an answer to that read was a refusal ("The states that are not the happy one").
function permissionOf(plural: string, group: string, failures: readonly ReadFailure[]): string | undefined {
  return failures.some((failure) => failure.refused) ? `get, list and watch on ${plural} of ${group}` : undefined;
}

// The permission that the read of a kind of a provider, or of a control plane, takes, with the plural of the
// definition that its reference resolved to, when the kind was refused in the namespace of the Machine; a definition
// that was refused says the permission of its own in its words, and none is said of the kind then.
function kindPermission(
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

function failuresOf(reads: ReadsState, key: string | undefined, namespace: string): readonly ReadFailure[] {
  if (key === undefined) return [];

  const holds = holdsOf(reads, key, namespace);

  return [...(holds.load?.failures ?? []), ...(holds.refresh?.failures ?? [])];
}

// What the cluster answered to the read of the Clusters of the namespace of a Machine, when the view holds them back
// (SPEC-0004, P25): the message of each answer, and the permission after a refusal.
function clusterRefusal(
  index: ContextIndex,
  read: MachineClusterInput,
  namespace: string,
): { readonly messages: readonly string[]; readonly permission: string | undefined } {
  const failures = read === "held" ? failuresOf(index.objects.reads, index.objects.clusters?.key, namespace) : [];

  return {
    messages: failures.map((failure) => failure.message),
    permission: permissionOf("clusters", CORE, failures),
  };
}

// Why the Cluster that owns a stand-alone Machine is not read, from how the row was given its Cluster.
function clusterOwnerWhy(read: Exclude<MachineClusterInput, object | "pending">, name: string): string {
  switch (read) {
    case "held":
      return "Not read. The Clusters of this namespace could not be read, and are held back until a load of them ends well.";
    case "not-read":
      return "Not read. The Clusters of this namespace are not read: it is not selected in the namespace filter.";
    case "not-served":
      return "Not read. This cluster serves no Cluster at cluster.x-k8s.io/v1beta2.";
    case "not-found":
      return `No Cluster named ${name} is in the namespace of the Machine, which was read.`;
  }
}

// The owner that the kinds of Cluster API of the context hold: a MachineSet or a MachinePool, in the namespace of the
// Machine, by the name that the owner reference gives.
function coreOwner(
  index: ContextIndex,
  kind: "MachineSet" | "MachinePool",
  name: string,
  namespace: string,
): OwnerRead {
  const { reads } = index.objects;
  const objects = kind === "MachineSet" ? index.objects.machineSets : index.objects.machinePools;
  const state = inputStateOf(reads, objects.key, namespace);
  const unread = (reason: UnreadReason, failures: readonly ReadFailure[] = []): OwnerRead => ({
    state: "unread",
    kind,
    name,
    why: unreadWhy(reason),
    messages: failures.map((failure) => failure.message),
    permission: permissionOf(kind === "MachineSet" ? "machinesets" : "machinepools", CORE, failures),
  });

  switch (state) {
    case "pending":
      return { state: "pending", kind, name };
    case "not-served":
      return unread("not-served");
    case "held":
      return unread("kind-not-read", failuresOf(reads, objects.key, namespace));
    case "not-read":
      return {
        state: "unread",
        kind,
        name,
        why: "Not read. Its kind is not read in this namespace: it is not selected in the namespace filter.",
        messages: [],
        permission: undefined,
      };
    case "given":
      return objects.items.some((item) => namespaceOf(item) === namespace && nameOf(item) === name)
        ? { state: "found", kind, group: CORE, name, node: addressOf(CORE, kind, name) }
        : unread("not-found");
  }
}

function ownerRead(index: ContextIndex, row: MachineRow): OwnerRead {
  const { machine } = row;
  const namespace = namespaceOf(machine) ?? "";
  const owners = ownersOf(machine);
  // The controller reference, to its MachineSet, its MachinePool or its control plane; a stand-alone Machine is
  // owned, not controlled, by its Cluster (fact 3).
  const owner =
    owners.find((each) => each.controller) ?? owners.find((each) => each.group === CORE && each.kind === "Cluster");

  if (owner === undefined) return { state: "none" };

  const { group, kind, name } = owner;

  if (group === CORE && kind === "Cluster") {
    const read = row.cluster;

    if (typeof read === "object") {
      return nameOf(read.object) === name
        ? { state: "found", kind, group, name, node: addressOf(group, kind, name) }
        : {
            state: "unread",
            kind,
            name,
            why: clusterOwnerWhy("not-found", name),
            messages: [],
            permission: undefined,
          };
    }
    return read === "pending"
      ? { state: "pending", kind, name }
      : { state: "unread", kind, name, why: clusterOwnerWhy(read, name), ...clusterRefusal(index, read, namespace) };
  }
  if (group === CORE && (kind === "MachineSet" || kind === "MachinePool")) {
    return coreOwner(index, kind, name, namespace);
  }

  // A control plane, at the version of its contract, among the kinds that the Clusters that the view read name
  // (SPEC-0004, P3).
  const kinds = index.objects.controlPlanes;

  if (!kinds.has(`${group}/${kind}`)) {
    return row.cluster === "pending"
      ? { state: "pending", kind, name }
      : {
          state: "unread",
          kind,
          name,
          why: "Not read. The view reads the control plane that a Cluster names, and no Cluster that it read names this kind.",
          messages: [],
          permission: undefined,
        };
  }

  const found = lookup(index.objects.reads, kinds, { apiGroup: group, kind, name }, namespace);

  if (found.state === "found") return { state: "found", kind, group, name, node: addressOf(group, kind, name) };
  if (found.read.state === "pending") return { state: "pending", kind, name };

  return {
    state: "unread",
    kind,
    name,
    why: unreadWhy(found.read.reason),
    messages: found.read.failures.map((failure) => failure.message),
    permission: kindPermission(kinds, group, kind, found.read),
  };
}

function placeSection(index: ContextIndex, row: MachineRow): PlaceSection {
  const { machine } = row;
  const role = roleOf(machine);
  const namespace = namespaceOf(machine) ?? "";

  return {
    cluster: {
      namespace,
      name: textOf(fieldsOf(machine.spec)?.clusterName) ?? "",
      read: row.cluster,
      ...clusterRefusal(index, row.cluster, namespace),
    },
    owner: ownerRead(index, row),
    role,
    controlPlaneName:
      role === MACHINE_WORDS.controlPlane ? written(labelOf(machine, CONTROL_PLANE_NAME_LABEL)) : undefined,
  };
}

// Node ("The details", 4; facts 4 and 5)

// A line of what the Node reports of itself, from `nodeInfo`, as written; N/A for a field that it does not hold.
export interface ReportLine {
  readonly label: string;
  readonly text: string;
  // The kube-proxy version, which the schema describes as deprecated (SPEC-0001, A5).
  readonly deprecated?: boolean;
}

// What the infrastructure machine gave the Machine once it was provisioned, whether or not a Node exists yet (fact 4).
interface NodeFacts {
  // The addresses in their order, each with its type as written.
  readonly addresses: readonly { readonly type: string; readonly address: string }[];
  readonly failureDomain: string | undefined;
  readonly providerID: string | undefined;
}

export type NodeSection =
  // No Node yet: the reason and the message of `NodeReady` stand in the place of the name (fact 5), with the tooltip
  // of the cell of the list.
  | ({
      readonly state: "none";
      readonly reason: string | undefined;
      readonly status: string | undefined;
      readonly lines: readonly MessageLineView[];
      readonly tooltip: readonly string[];
    } & NodeFacts)
  | ({
      readonly state: "node";
      readonly name: string;
      // The Node was deleted, `NodeHealthy` `False` `NodeDeleted`, with the message of that condition (SPEC-0001,
      // R2.44); the fields below keep their old values, shown as they come (fact 4).
      readonly gone: { readonly lines: readonly MessageLineView[] } | undefined;
      // The first lines of `nodeInfo`: the kubelet, the operating system with the architecture, the OS image, the
      // kernel and the container runtime, six of its fields.
      readonly reports: readonly ReportLine[];
      // The five behind "More", which identify a host and rarely help.
      readonly more: readonly ReportLine[];
    } & NodeFacts);

const NOT_REPORTED = "N/A";

// A quantity of bytes in binary units, since a view shows no raw run of digits (SPEC-0007, P10).
function bytesText(bytes: number): string {
  const units = ["bytes", "KiB", "MiB", "GiB", "TiB", "PiB"];
  let value = bytes;
  let unit = 0;

  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${unit === 0 ? String(value) : value.toFixed(1).replace(/\.0$/, "")} ${units[unit]}`;
}

function reportsOf(machine: MachineObject): { reports: ReportLine[]; more: ReportLine[] } {
  const info = fieldsOf(fieldsOf(machine.status)?.nodeInfo);

  // A Node that has reported nothing leaves both rows out.
  if (info === undefined) return { reports: [], more: [] };

  const line = (label: string, ...parts: unknown[]): ReportLine => {
    const texts = parts.map(written).filter((text): text is string => text !== undefined);

    return { label, text: texts.length === 0 ? NOT_REPORTED : texts.join(" ") };
  };
  const swap = countOf(fieldsOf(info.swap)?.capacity);

  return {
    reports: [
      line("Kubelet", info.kubeletVersion),
      line("Operating system", info.operatingSystem, info.architecture),
      line("OS image", info.osImage),
      line("Kernel", info.kernelVersion),
      line("Container runtime", info.containerRuntimeVersion),
    ],
    more: [
      { ...line("kube-proxy", info.kubeProxyVersion), deprecated: true },
      line("Machine ID", info.machineID),
      line("System UUID", info.systemUUID),
      line("Boot ID", info.bootID),
      { label: "Swap", text: swap === undefined ? NOT_REPORTED : bytesText(swap) },
    ],
  };
}

function nodeSection(row: MachineRow): NodeSection {
  const { machine, conditions } = row;
  const status = fieldsOf(machine.status);
  const cell = nodeCell(machine, conditions);
  const facts: NodeFacts = {
    addresses: listOf(status?.addresses).flatMap((entry) => {
      const address = written(fieldsOf(entry)?.address);

      return address === undefined ? [] : [{ type: textOf(fieldsOf(entry)?.type) ?? "", address }];
    }),
    failureDomain: written(status?.failureDomain),
    providerID: written(fieldsOf(machine.spec)?.providerID),
  };
  const name = written(fieldsOf(status?.nodeRef)?.name);

  if (name === undefined) {
    const ready = conditionOf(conditions, "NodeReady");

    return {
      state: "none",
      reason: ready?.reason,
      status: ready?.status,
      lines: ready === undefined ? [] : messageLines(ready.parsedMessage),
      tooltip: cell.tooltip,
      ...facts,
    };
  }

  const healthy = conditionOf(conditions, "NodeHealthy");

  return {
    state: "node",
    name,
    // The mark Gone is the cell's: `NodeHealthy` `False` `NodeDeleted` (SPEC-0001, R2.44).
    gone: cell.gone ? { lines: healthy === undefined ? [] : messageLines(healthy.parsedMessage) } : undefined,
    ...reportsOf(machine),
    ...facts,
  };
}

// Versions ("The details", 5; P4)

export interface VersionsSection {
  readonly wanted: string | undefined;
  readonly reported: string | undefined;
  // The mark of `UpToDate` of the cell of the list: Updating, Not up to date, or none.
  readonly mark: Mark | undefined;
  // The message of `UpToDate`, nested, with its mark.
  readonly lines: readonly MessageLineView[];
  // Why Reported reads N/A.
  readonly reportedWhy: string | undefined;
}

function versionsSection(row: MachineRow): VersionsSection {
  const { machine, conditions } = row;
  const cell = machineVersionCell(machine, conditions);
  const upToDate = conditionOf(conditions, "UpToDate");
  const node = written(fieldsOf(fieldsOf(machine.status)?.nodeRef)?.name);

  return {
    wanted: cell.wanted,
    reported: cell.reported,
    mark: cell.mark,
    lines: cell.mark === undefined || upToDate === undefined ? [] : messageLines(upToDate.parsedMessage),
    reportedWhy:
      cell.reported !== undefined
        ? undefined
        : node === undefined
          ? "The Machine has no Node yet, so no kubelet reports a version."
          : "The Node has reported no kubelet version.",
  };
}

// Certificates ("The details", 6; P5; fact 8)

const MILLISECONDS_PER_DAY = 86_400_000;

export interface CertificatesSection {
  // `status.certificatesExpiryDate`: undefined when the Machine reports none, which reads N/A.
  readonly expiresAt: Time | undefined;
  // The tone of the time left: an error once the date has passed, whoever the control plane is; a warning while the
  // date is within the threshold of its KubeadmControlPlane, which is when the control plane rolls the Machine; none
  // otherwise (P5). It is no issue of the health, which the status model does not derive from dates.
  readonly tone: Tone | undefined;
  // The threshold of its control plane: the days of `spec.rollout.before.certificatesExpiryDays` of its
  // KubeadmControlPlane; none where that sets none; a control plane of another provider, for which the view knows
  // none; or a KubeadmControlPlane that the view could not read, or has not read yet.
  readonly threshold:
    | { readonly state: "days"; readonly days: number }
    | { readonly state: "none" }
    | { readonly state: "other-provider"; readonly kind: string }
    | { readonly state: "not-read"; readonly why: string }
    | { readonly state: "pending" };
  // The tooltip of N/A, or of a time left that has no tone.
  readonly why: string | undefined;
}

function thresholdOf(index: ContextIndex, machine: MachineObject, owner: OwnerRead): CertificatesSection["threshold"] {
  const controller = ownersOf(machine).find((each) => each.controller);

  // A control plane Machine that no control plane controls has no threshold.
  if (controller === undefined) return { state: "none" };
  if (controller.group !== KUBEADM_GROUP || controller.kind !== KUBEADM_KIND) {
    return { state: "other-provider", kind: controller.kind };
  }
  if (owner.state === "pending") return { state: "pending" };
  if (owner.state !== "found") return { state: "not-read", why: owner.state === "unread" ? owner.why : "" };

  const object = index.controlPlanes
    .get(`${KUBEADM_GROUP}/${KUBEADM_KIND}`)
    ?.get(`${namespaceOf(machine) ?? ""}/${controller.name}`);
  const days = countOf(fieldsOf(fieldsOf(fieldsOf(object?.spec)?.rollout)?.before)?.certificatesExpiryDays);

  // Unset, the field is 0, which is no threshold: the control plane rolls nothing for the certificates (fact 8;
  // util/collections/machine_filters.go:235-238).
  return days === undefined || days === 0 ? { state: "none" } : { state: "days", days };
}

function certificatesSection(
  index: ContextIndex,
  row: MachineRow,
  now: number,
  owner: OwnerRead,
): CertificatesSection | undefined {
  const { machine } = row;

  // The date exists on a control plane Machine alone (fact 8).
  if (roleOf(machine) !== MACHINE_WORDS.controlPlane) return undefined;

  const status = fieldsOf(machine.status);
  const expiry = startOf(status?.certificatesExpiryDate);
  const threshold = thresholdOf(index, machine, owner);

  if (expiry === undefined) {
    return {
      expiresAt: undefined,
      tone: undefined,
      threshold,
      why:
        written(fieldsOf(status?.nodeRef)?.name) === undefined
          ? "Not set yet: the control plane provider writes the expiry once the Machine has a Node."
          : "Not set: the control plane provider of this Machine has written no expiry.",
    };
  }
  if (expiry.instant === undefined) {
    return {
      expiresAt: expiry.time,
      tone: undefined,
      threshold,
      why: "The project wrote a time that is not valid.",
    };
  }

  const left = expiry.instant - now;
  // The control plane rolls a Machine once the reconcile time plus the days is after the expiry (fact 8;
  // util/collections/machine_filters.go:243).
  const tone: Tone | undefined =
    left <= 0
      ? "error"
      : threshold.state === "days" && left < threshold.days * MILLISECONDS_PER_DAY
        ? "warning"
        : undefined;
  const why = (): string | undefined => {
    switch (threshold.state) {
      case "days":
        return undefined;
      case "none":
        return "Its control plane sets no threshold: nothing rolls the Machine for its certificates.";
      case "other-provider":
        return `Its control plane is a ${threshold.kind}, of another provider: the view knows no threshold for it.`;
      case "not-read":
        return `The view could not read its control plane, so it knows no threshold. ${threshold.why}`.trim();
      case "pending":
        return "Its control plane is still loading.";
    }
  };

  return { expiresAt: expiry.time, tone, threshold, why: tone === undefined ? why() : undefined };
}

// Bootstrap and Infrastructure ("The details", 8; P8)

// The object that a Machine names, its bootstrap object or its infrastructure machine: its kind, its name and its
// group, how the view read it, and its `selfLink` when it did. The view reads the name and the presence of these
// objects alone (P8): it evaluates no status of them, and the sections show the name, a link and nothing else. A
// KubeadmConfig is the other form, `MachineNodeReferenceView`, which no view of a Machine reads.
export type MachineReference = MachineReferenceView | MachineNodeReferenceView;

export interface MachineReferenceView {
  readonly form: "object";
  readonly kind: string;
  readonly name: string;
  readonly group: string;
  readonly selfLink: string | undefined;
  readonly read: TargetRead;
  // The permission that the read of its kind takes, when an answer that held the kind back in the namespace of the
  // Machine was a refusal ("The states that are not the happy one").
  readonly permission: string | undefined;
}

// A KubeadmConfig that a Machine names: the address of its node in the tree of the Cluster of the Machine, from the
// reference, with no read of the object (SPEC-0005, P2). Every view opens it at that node, never at the details of the
// host (decided by the maintainer on 2026-12-08). Decided while implementing, under the delegation for M2: from the
// page and the panel it opens the page of the tree at the node, from the tree the node in the same drawer; the tree is
// that of the Cluster of the section Place, which the caller opens, so the data say only whether the view knows it;
// while it does not, the reference is text, with why in the words of the Cluster of the section Place.
export interface MachineNodeReferenceView {
  readonly form: "node";
  readonly kind: string;
  readonly name: string;
  readonly group: string;
  readonly node: string;
  readonly cluster:
    | { readonly state: "known" }
    | { readonly state: "pending" }
    | {
        readonly state: "unknown";
        readonly why: string;
        readonly messages: readonly string[];
        readonly permission: string | undefined;
      };
}

export interface MachineReferenceSection {
  // The object that the reference names: `selfLink` is set when the view read it, and the caller links it to the
  // details of the host, or, in the tree, opens its node; text with why otherwise (SPEC-0004, P18; "The details", 8).
  // A KubeadmConfig is the node of the tree that every view opens. Undefined for a Machine whose bootstrap data the
  // user gave, which names a data Secret and no bootstrap object (fact 5).
  readonly reference: MachineReference | undefined;
  // `spec.bootstrap.dataSecretName`, text: the view never reads the Secret (SPEC-0001, A3).
  readonly dataSecretName?: string;
  readonly flag: {
    readonly label: typeof MACHINE_DETAIL_WORDS.provisioned | typeof MACHINE_DETAIL_WORDS.dataSecretCreated;
    readonly answer: Answer;
    readonly tooltip: string | undefined;
  };
}

// A flag of `status.initialization`, which the controller writes only as true (SPEC-0004, P27; DESIGN.md, "Words"):
// Yes when it is true; Unknown on a Machine with no status yet; No while it is unset on one that has a status.
function flagOf(machine: MachineObject, field: "infrastructureProvisioned" | "bootstrapDataSecretCreated"): Answer {
  const status = fieldsOf(machine.status);

  if (status === undefined) return { answer: "Unknown", reason: undefined, written: false };
  return fieldsOf(status.initialization)?.[field] === true
    ? { answer: "Yes", since: undefined }
    : { answer: "No", reason: undefined };
}

// A KubeadmConfig that a Machine names, as the node of the tree of the Cluster of the Machine, with no read of it: the
// Cluster known when the view read it, and otherwise how it is not, in the words of the Cluster of the section Place
// and with what the cluster answered to the read of the Clusters (DESIGN.md, "Words"; SPEC-0004, P25).
function nodeReferenceView(
  row: MachineRow,
  cluster: PlaceSection["cluster"],
  reference: ContractReference,
): MachineNodeReferenceView {
  const { apiGroup: group, kind, name } = reference;
  const cell = clusterCell(row);
  const view = { form: "node" as const, kind, name, group, node: addressOf(group, kind, name) };

  if (typeof cluster.read === "object") return { ...view, cluster: { state: "known" } };
  if (cluster.read === "pending") return { ...view, cluster: { state: "pending" } };

  // The words of the cell of the Cluster, a sentence of their own, ended as every why of the details is.
  const words = cell.tooltip ?? "";

  return {
    ...view,
    cluster: {
      state: "unknown",
      why: `${MACHINE_DETAIL_WORDS.configNoTree} ${words === "" || words.endsWith(".") ? words : `${words}.`}`.trim(),
      messages: cluster.messages,
      permission: cluster.permission,
    },
  };
}

// The reference of a Machine to its bootstrap object or its infrastructure machine, with how the view read its object
// among the kinds of P8, in the namespace of the Machine; a KubeadmConfig as the node of the tree that every view opens.
function referenceView(
  index: ContextIndex,
  row: MachineRow,
  cluster: PlaceSection["cluster"],
  kinds: ReadonlyMap<string, ProviderKindObjects> | undefined,
  value: unknown,
): MachineReference | undefined {
  const reference = contractReferenceOf(value);

  if (reference === undefined) return undefined;

  const { apiGroup: group, kind, name } = reference;

  if (isKubeadmConfig(group, kind)) return nodeReferenceView(row, cluster, reference);

  const found = lookup(index.objects.reads, kinds, reference, namespaceOf(row.machine) ?? "");

  return found.state === "missing"
    ? {
        form: "object",
        kind,
        name,
        group,
        selfLink: undefined,
        read: found.read,
        permission: kindPermission(kinds, group, kind, found.read),
      }
    : {
        form: "object",
        kind,
        name,
        group,
        selfLink: written(metadataOf(found.object)?.selfLink),
        read: { state: "found" },
        permission: undefined,
      };
}

function bootstrapSection(
  index: ContextIndex,
  row: MachineRow,
  cluster: PlaceSection["cluster"],
  kinds: ReadonlyMap<string, ProviderKindObjects> | undefined,
): MachineReferenceSection | undefined {
  const { machine } = row;
  const bootstrap = fieldsOf(fieldsOf(machine.spec)?.bootstrap);
  const reference = referenceView(index, row, cluster, kinds, bootstrap?.configRef);
  const dataSecretName = written(bootstrap?.dataSecretName);

  if (reference === undefined && dataSecretName === undefined) return undefined;

  const answer = flagOf(machine, "bootstrapDataSecretCreated");

  return {
    reference,
    ...(dataSecretName === undefined ? {} : { dataSecretName }),
    flag: {
      label: MACHINE_DETAIL_WORDS.dataSecretCreated,
      answer,
      // A Machine with only a user `dataSecretName` never reports the flag (fact 5;
      // core/reconcilers/machine/machine_controller_phases.go:153-156).
      tooltip:
        answer.answer === "No" && reference === undefined
          ? "The flag is never written for a Machine whose bootstrap data the user gave: it names a data Secret and no bootstrap object."
          : undefined,
    },
  };
}

function infrastructureSection(
  index: ContextIndex,
  row: MachineRow,
  cluster: PlaceSection["cluster"],
  kinds: ReadonlyMap<string, ProviderKindObjects> | undefined,
): MachineReferenceSection | undefined {
  const { machine } = row;
  const reference = referenceView(index, row, cluster, kinds, fieldsOf(machine.spec)?.infrastructureRef);

  if (reference === undefined) return undefined;
  return {
    reference,
    flag: {
      label: MACHINE_DETAIL_WORDS.provisioned,
      answer: flagOf(machine, "infrastructureProvisioned"),
      tooltip: undefined,
    },
  };
}

// Deletion ("The details", 7; P6; fact 9)

export type StageId = "pre-drain" | "drain" | "volumes" | "pre-terminate" | "infrastructure" | "bootstrap" | "node";

export type StageState = "done" | "in-progress" | "not-yet" | "skipped" | "did-not-run";

// The stages in the order in which the controller walks them (core/reconcilers/machine/machine_controller.go:471-686).
const STAGES: readonly StageId[] = [
  "pre-drain",
  "drain",
  "volumes",
  "pre-terminate",
  "infrastructure",
  "bootstrap",
  "node",
];

// The reasons of the condition `Deleting` that name a stage, as the project writes them
// (api/core/v1beta2/machine_types.go:379-406). Any other reason, as `Deleting`, `InternalError` and
// `DeletionCompleted` (machine_types.go:372-377, 408-412), names none, and is shown as written beside no stage.
export const DELETING_REASONS: Readonly<Record<string, StageId>> = {
  WaitingForPreDrainHook: "pre-drain",
  DrainingNode: "drain",
  WaitingForVolumeDetach: "volumes",
  WaitingForPreTerminateHook: "pre-terminate",
  WaitingForInfrastructureDeletion: "infrastructure",
  WaitingForBootstrapDeletion: "bootstrap",
  DeletingNode: "node",
};

// The reason that the controller writes as it removes its finalizer, after every stage (machine_types.go:408-412;
// machine_controller.go:681-682).
const DELETION_COMPLETED = "DeletionCompleted";

// The field of `status.deletion` that holds the start of a stage (api/core/v1beta2/machine_types.go:728-755): the
// infrastructure and the bootstrap stages have none, and the Node stage has one from v1.15 alone
// (cluster-api-v1.15.0-beta.1:api/core/v1beta2/machine_types.go:775-780).
const START_FIELDS: Readonly<Partial<Record<StageId, string>>> = {
  "pre-drain": "waitForPreDrainHookStartTime",
  drain: "nodeDrainStartTime",
  volumes: "waitForNodeVolumeDetachStartTime",
  "pre-terminate": "waitForPreTerminateHookStartTime",
  node: "nodeDeletionStartTime",
};

// The stages that run only when the Node may be deleted (fact 9; machine_controller.go:480-497, 656).
const NODE_STAGES: readonly StageId[] = ["pre-drain", "drain", "volumes", "node"];

// The annotations that exclude the drain and the wait for the volumes, by their presence
// (api/core/v1beta2/machine_types.go:34, 37; machine_controller.go:688-728).
const EXCLUDE_DRAIN = "machine.cluster.x-k8s.io/exclude-node-draining";
const EXCLUDE_VOLUMES = "machine.cluster.x-k8s.io/exclude-wait-for-node-volume-detach";

export interface StageView {
  readonly id: StageId;
  readonly label: string;
  // The reason of `Deleting`, as written, on the stage that it names alone.
  readonly reason: string | undefined;
  readonly state: StageState;
  // When the stage started, from its own start time; undefined where the project wrote none, as for the
  // infrastructure, the bootstrap and, at v1.14.4, the Node (SPEC-0003, P34).
  readonly startedAt: Time | undefined;
  // When a stage that is done or skipped ended: the start of the stage after it, where the project wrote one.
  readonly endedAt: Time | undefined;
  // The limit from `spec.deletion`, or "none" where the project sets none; undefined for a stage that has no limit.
  readonly limit: { readonly seconds: number } | "none" | undefined;
  // What the limit counts from: the start of the stage, or, for the Node at v1.14.4, the start of the deletion.
  readonly limitFrom: "stage" | "deletionTimestamp" | undefined;
  // Why it was skipped or did not run, when the view can tell, or that it cannot.
  readonly why: string | undefined;
  // The message of `Deleting`, nested, on the stage that its reason names alone: the Pods that hold a drain.
  readonly lines: readonly MessageLineView[];
}

export interface DeletionSection {
  // `metadata.deletionTimestamp`, the start of the deletion.
  readonly startedAt: Time;
  readonly stages: readonly StageView[];
  // A reason of `Deleting` that names no stage, as written, with the message of the condition.
  readonly other: { readonly reason: string; readonly lines: readonly MessageLineView[] } | undefined;
}

// Whether the controller may delete the Node, as the view reads it (fact 9; machine_controller.go:767-856), in the
// order of the controller: denied, with the cause; allowed; or not told, when the view did not read what the answer
// takes.
type NodeCause =
  | { readonly state: "allowed" }
  | { readonly state: "denied"; readonly why: string }
  | { readonly state: "unknown"; readonly why: string };

const CANNOT_TELL = "so it cannot tell whether the controller may delete the Node.";

function nodeCauseOf(index: ContextIndex, row: MachineRow): NodeCause {
  const { machine } = row;
  const { reads } = index.objects;
  const namespace = namespaceOf(machine) ?? "";
  const hasNode = written(fieldsOf(fieldsOf(machine.status)?.nodeRef)?.name) !== undefined;
  const noNode: NodeCause = {
    state: "denied",
    why: "The Machine has no Node, so there is none to drain or to delete.",
  };
  const read = row.cluster;

  if (typeof read !== "object") {
    // With no Node the answer is the same whatever the Cluster says.
    if (!hasNode) return noNode;
    return {
      state: "unknown",
      why:
        read === "pending"
          ? `The Cluster of the Machine is still loading, ${CANNOT_TELL}`
          : `The view did not read the Cluster of the Machine, ${CANNOT_TELL}`,
    };
  }

  const cluster = read.object;

  if (written(metadataOf(cluster)?.deletionTimestamp) !== undefined) {
    return { state: "denied", why: "Its Cluster is deleting, so the controller leaves the Node as it is." };
  }
  if (!hasNode) return noNode;

  const reference = contractReferenceOf(fieldsOf(cluster.spec)?.controlPlaneRef);

  if (reference !== undefined) {
    const found = lookup(reads, index.objects.controlPlanes, reference, namespace);

    if (found.state === "found") {
      if (written(metadataOf(found.object)?.deletionTimestamp) !== undefined) {
        return {
          state: "denied",
          why: "The control plane of its Cluster is deleting, so the controller leaves the Node as it is.",
        };
      }
      // An externally managed control plane has no Machines, which lifts the last cause (util/util.go:104-110).
      if (fieldsOf(found.object.status)?.externalManagedControlPlane === true) return { state: "allowed" };
    } else if (found.read.state === "pending" || found.read.reason !== "not-found") {
      // A control plane that does not exist is skipped by the controller, which goes on to the Machines
      // (machine_controller.go:815-818); one that the view did not read tells nothing.
      return {
        state: "unknown",
        why: `The view did not read the control plane of its Cluster, ${CANNOT_TELL}`,
      };
    }
  }

  const machines = inputStateOf(reads, index.objects.machines.key, namespace);

  if (machines !== "given") {
    return { state: "unknown", why: `The view did not read the Machines of its Cluster, ${CANNOT_TELL}` };
  }

  // The active control plane Machines of the Cluster, those with no `deletionTimestamp`
  // (util/collections/machine_filters.go:137-142; machine_controller.go:841-854).
  const active = (index.machinesByCluster.get(`${namespace}/${nameOf(cluster) ?? ""}`) ?? []).filter(
    (each) => roleOf(each) === MACHINE_WORDS.controlPlane && written(metadataOf(each)?.deletionTimestamp) === undefined,
  );

  return active.length === 0
    ? {
        state: "denied",
        why: "No control plane Machine of its Cluster is left that is not deleting, so the controller leaves the Node as it is.",
      }
    : { state: "allowed" };
}

const PAST_LIMIT = "Past its limit: the controller moves on.";
const FROM_START_TIMES =
  "The Machine reports no stage in its condition Deleting: the stages are told from their start times alone.";

// The stage that started last, by its instant, the later in order on a tie; with no instant, the last that wrote a
// start.
function latestStarted(starts: readonly (Start | undefined)[]): number | undefined {
  let latest: number | undefined;

  starts.forEach((start, place) => {
    if (start === undefined) return;

    const best = latest === undefined ? undefined : starts[latest]?.instant;

    if (latest === undefined || start.instant === undefined || best === undefined || start.instant >= best) {
      latest = place;
    }
  });
  return latest;
}

function deletionSection(
  index: ContextIndex,
  row: MachineRow,
  now: number,
  kinds: ReadonlyMap<string, ProviderKindObjects> | undefined,
): DeletionSection | undefined {
  const { machine, conditions } = row;
  const metadata = metadataOf(machine);
  const deletion = startOf(metadata?.deletionTimestamp);

  if (deletion === undefined) return undefined;

  const namespace = namespaceOf(machine) ?? "";
  const spec = fieldsOf(machine.spec);
  const limits = fieldsOf(spec?.deletion);
  const started = fieldsOf(fieldsOf(machine.status)?.deletion);
  const starts = STAGES.map((id) => {
    const field = START_FIELDS[id];

    return field === undefined ? undefined : startOf(started?.[field]);
  });
  const deleting = conditionOf(conditions, "Deleting");
  const reason = written(deleting?.reason);
  const named =
    reason !== undefined && Object.hasOwn(DELETING_REASONS, reason)
      ? STAGES.indexOf(DELETING_REASONS[reason])
      : undefined;
  const lines = deleting === undefined ? [] : messageLines(deleting.parsedMessage);
  // The stage in progress is the stage of the reason; with none, the stage that started last, told from the start
  // times alone. Once the deletion is completed every stage is behind.
  const fromTimes = named === undefined && reason !== DELETION_COMPLETED;
  const current = reason === DELETION_COMPLETED ? STAGES.length : (named ?? latestStarted(starts));
  const cause = nodeCauseOf(index, row);
  const annotations = fieldsOf(metadata?.annotations) ?? {};
  const infrastructure = contractReferenceOf(spec?.infrastructureRef);
  const machineOfProvider =
    infrastructure === undefined ? undefined : lookup(index.objects.reads, kinds, infrastructure, namespace);
  // The infrastructure machine gone, or deleting, before the deletion reaches its own stage, where its deletion is
  // the stage itself and tells nothing of the drain (machine_controller.go:697-699, 719-721).
  const providerGone =
    current !== undefined && current > STAGES.indexOf("pre-terminate")
      ? undefined
      : machineOfProvider?.state === "found"
        ? written(metadataOf(machineOfProvider.object)?.deletionTimestamp) !== undefined
          ? "The infrastructure machine is deleting, so the controller does not wait for the Node."
          : undefined
        : machineOfProvider?.state === "missing" &&
            machineOfProvider.read.state === "unread" &&
            machineOfProvider.read.reason === "not-found"
          ? "The infrastructure machine is gone, so the controller does not wait for the Node."
          : undefined;
  const nodeReady = conditionOf(conditions, "NodeReady");
  // A Node whose `Ready` is Unknown is unreachable (controllers/noderefutil/util.go:77-87), which the Machine reports
  // as `NodeReady` Unknown `NodeReadyUnknown` (machine_controller_status.go:337-340).
  const unreachable = nodeReady?.status === "Unknown" && nodeReady.reason === "NodeReadyUnknown";
  const hasBootstrap = contractReferenceOf(fieldsOf(spec?.bootstrap)?.configRef) !== undefined;

  const limitOf = (id: StageId): StageView["limit"] => {
    if (id === "drain" || id === "volumes") {
      const seconds = countOf(limits?.[id === "drain" ? "nodeDrainTimeoutSeconds" : "nodeVolumeDetachTimeoutSeconds"]);

      // Unset or 0 for no limit (api/core/v1beta2/machine_types.go:513-525).
      return seconds === undefined || seconds === 0 ? "none" : { seconds };
    }
    if (id === "node") {
      const seconds = countOf(limits?.nodeDeletionTimeoutSeconds);

      // Unset or 0 for no limit: the controller keeps retrying the deletion of the Node for either
      // (machine_controller.go:672). The 10 seconds of the description of the field (machine_types.go:527-531) are
      // what the webhook writes into the object, which then holds them; the view adds no limit that the object does
      // not hold (P6).
      return seconds === undefined || seconds === 0 ? "none" : { seconds };
    }
    return undefined;
  };
  // The start of the stage after a stage, where the project wrote one and no stage without a start time lies between
  // the two, which would have run for a time that the view cannot tell.
  const endOf = (place: number): Start | undefined => {
    for (let next = place + 1; next < STAGES.length; next += 1) {
      if (START_FIELDS[STAGES[next]] === undefined) return undefined;
      if (starts[next] !== undefined) return starts[next];
    }
    return undefined;
  };
  // Why a stage with no start time is skipped, when the view can tell (P6): the Node stages together, by the cause
  // that denies the deletion of the Node; the drain and the volumes by the annotation that excludes each, once the
  // pre-terminate wait started, and when the infrastructure machine is gone or deleting.
  const skipOf = (id: StageId): string | undefined => {
    if (NODE_STAGES.includes(id) && cause.state === "denied") return cause.why;
    if (id !== "drain" && id !== "volumes") return undefined;

    const annotation = id === "drain" ? EXCLUDE_DRAIN : EXCLUDE_VOLUMES;

    if (Object.hasOwn(annotations, annotation)) return `The annotation ${annotation} excludes it.`;
    if (starts[STAGES.indexOf("pre-terminate")] !== undefined) {
      return "The wait for the pre-terminate hooks has started, after which the controller does not go back to it.";
    }
    return providerGone;
  };

  const stages = STAGES.map((id, place): StageView => {
    const start = starts[place];
    const limit = limitOf(id);
    // The Node stage counts its limit from its own start at v1.15, and from the start of the deletion at v1.14.4,
    // which writes it no start time (fact 9; machine_controller.go:672).
    const limitFrom: StageView["limitFrom"] =
      limit === undefined ? undefined : id === "node" && start === undefined ? "deletionTimestamp" : "stage";
    const measured = limitFrom === "deletionTimestamp" ? deletion : start;
    const view = {
      id,
      label: STAGE_LABELS[id],
      reason: undefined,
      startedAt: start?.time,
      endedAt: undefined,
      limit,
      limitFrom,
      why: undefined,
      lines: [],
    };
    const unknown = NODE_STAGES.includes(id) && cause.state === "unknown" ? cause.why : undefined;

    if (place === current) {
      const ofReason = named === place ? { reason, lines } : {};
      // A stage past its limit reads skipped by its limit, never in progress, since the controller moves on (P6;
      // machine_controller.go:730-763).
      const past =
        typeof limit === "object" && measured?.instant !== undefined && now - measured.instant >= limit.seconds * 1000;

      if (past) return { ...view, ...ofReason, state: "skipped", why: PAST_LIMIT };
      return { ...view, ...ofReason, state: "in-progress", why: fromTimes ? FROM_START_TIMES : undefined };
    }
    if (start === undefined) {
      const skip = skipOf(id);

      if (skip !== undefined) return { ...view, state: "skipped", why: skip };
    }
    if (current === undefined || place > current) return { ...view, state: "not-yet", why: unknown };
    if (start !== undefined) {
      const end = endOf(place);
      const lasted =
        start.instant !== undefined && end?.instant !== undefined && end.instant >= start.instant
          ? end.instant - start.instant
          : undefined;
      const ended = { ...view, endedAt: lasted === undefined ? undefined : end?.time };

      if (
        typeof limit === "object" &&
        limitFrom === "stage" &&
        lasted !== undefined &&
        lasted >= limit.seconds * 1000
      ) {
        return { ...ended, state: "skipped", why: PAST_LIMIT };
      }
      if (id === "volumes" && unreachable) {
        // The controller starts the wait and ends it at once for a Node that it cannot reach
        // (machine_controller.go:984-990).
        return {
          ...ended,
          state: "skipped",
          why: "The Machine reports its Node unreachable, NodeReady Unknown with the reason NodeReadyUnknown: the controller does not wait for the volumes of such a Node.",
        };
      }
      return { ...ended, state: "done" };
    }
    // A stage that the project gives no start time has run once the reason has passed it: the controller reaches no
    // later stage before the infrastructure machine and the bootstrap object are deleted
    // (machine_controller.go:626-651).
    if (id === "infrastructure" || id === "node") return { ...view, state: "done" };
    if (id === "bootstrap") {
      return hasBootstrap
        ? { ...view, state: "done" }
        : { ...view, state: "did-not-run", why: "The Machine names no bootstrap object." };
    }
    return { ...view, state: "did-not-run", why: unknown };
  });

  return {
    startedAt: deletion.time,
    stages,
    other: reason !== undefined && named === undefined ? { reason, lines } : undefined,
  };
}

// Readiness gates and taints ("The details", 9 and 10; fact 10)

// The conditions that a KubeadmControlPlane makes readiness gates of every Machine that it creates, the two of etcd
// with managed etcd alone (SPEC-0001, R2.55; controlplane/kubeadm/pkg/desiredstate/desired_state.go:63-75).
const KUBEADM_GATES: readonly string[] = [
  "NodeKubeadmLabelsAndTaintsSet",
  "APIServerPodHealthy",
  "ControllerManagerPodHealthy",
  "SchedulerPodHealthy",
  "EtcdPodHealthy",
  "EtcdMemberHealthy",
];

export interface GateView {
  readonly type: string;
  // The polarity of the gate, Positive where it names none (api/core/v1beta2/machine_types.go:535-551).
  readonly polarity: "Positive" | "Negative";
  // The condition of that type on the Machine, in the weight of SPEC-0003; undefined while the Machine reports none.
  readonly condition: WeightedCondition | undefined;
  // A gate that its KubeadmControlPlane set, named as its.
  readonly ofKubeadm: boolean;
}

function gatesOf(row: MachineRow): GateView[] {
  const { machine, conditions } = row;
  const kubeadm = ownersOf(machine).some(
    (owner) => owner.controller && owner.group === KUBEADM_GROUP && owner.kind === KUBEADM_KIND,
  );

  return listOf(fieldsOf(machine.spec)?.readinessGates).flatMap((entry) => {
    const type = written(fieldsOf(entry)?.conditionType);

    if (type === undefined) return [];
    return [
      {
        type,
        polarity: fieldsOf(entry)?.polarity === "Negative" ? "Negative" : "Positive",
        condition: conditionOf(conditions, type),
        ofKubeadm: kubeadm && KUBEADM_GATES.includes(type),
      },
    ];
  });
}

// A taint of `spec.taints`, each field as written (api/core/v1beta2/common_types.go:436-489).
export interface TaintView {
  readonly key: string;
  readonly value: string | undefined;
  readonly effect: string;
  readonly propagation: string | undefined;
}

function taintsOf(machine: MachineObject): TaintView[] {
  return listOf(fieldsOf(machine.spec)?.taints).flatMap((entry) => {
    const taint = fieldsOf(entry);
    const key = written(taint?.key);

    if (key === undefined) return [];
    return [
      {
        key,
        value: written(taint?.value),
        effect: textOf(taint?.effect) ?? "",
        propagation: written(taint?.propagation),
      },
    ];
  });
}

// The details

export interface MachineDetails {
  readonly machine: MachineObject;
  // An input of the model of the Machine is not loaded yet: its marks show the spinner.
  readonly pending: boolean;
  readonly place: PlaceSection;
  readonly node: NodeSection;
  readonly versions: VersionsSection;
  // On a control plane Machine alone.
  readonly certificates: CertificatesSection | undefined;
  // While `deletionTimestamp` is set.
  readonly deletion: DeletionSection | undefined;
  readonly bootstrap: MachineReferenceSection | undefined;
  readonly infrastructure: MachineReferenceSection | undefined;
  readonly readinessGates: readonly GateView[];
  readonly taints: readonly TaintView[];
  readonly conditions: readonly ConditionView[] | undefined;
}

// The details of a Machine, from its row, the index of the context of the view, the time of the view, and the kinds of
// P8 that the caller read, by `group/kind`: those of the page, of the read of one Machine (P7), or of the tree. A
// section that is undefined or empty is left out by the component.
export function machineDetailsOf(
  index: ContextIndex,
  row: MachineRow,
  now: number,
  objects: ReadonlyMap<string, ProviderKindObjects> | undefined,
): MachineDetails {
  const { machine } = row;
  const place = placeSection(index, row);

  return {
    machine,
    pending: row.pending,
    place,
    node: nodeSection(row),
    versions: versionsSection(row),
    certificates: certificatesSection(index, row, now, place.owner),
    deletion: deletionSection(index, row, now, objects),
    bootstrap: bootstrapSection(index, row, place.cluster, objects),
    infrastructure: infrastructureSection(index, row, place.cluster, objects),
    readinessGates: gatesOf(row),
    taints: taintsOf(machine),
    conditions: conditionViews(row.conditions),
  };
}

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
// - Place: the Cluster, the owner from the owner references, the role, the label of the name of the control plane, and
//   the health checks that watch the Machine, and the drain rules that apply to it (SPEC-0013, P12).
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

import { heldByControlPlane, MACHINE_MARKS, marksOf } from "../status/index";
import { certificatesOf, certificatesThresholdOf, startOf } from "./certificates";
import { conditionOf } from "./cluster-cells";
import { conditionViews, messageLines, subjectKindsOf } from "./cluster-details";
import { inputStateOf } from "./context";
import { asksClusterOf, drainRuleIsValid, drainRulesOfMachine } from "./drain-rule-machines";
import { checksWatching } from "./health-check-targets";
import { topologyHealthCheckOf, topologyPartOf } from "./health-check-topology";
import { clusterCell, machineVersionCell, nodeCell, roleOf } from "./machine-cells";
import { memberInputOf, namesInWords } from "./member-removal";
import { machineIdentityOf } from "./node-identity";
import {
  compareText,
  countOf,
  fieldsOf,
  labelOf,
  listOf,
  metadataOf,
  nameOf,
  namespaceOf,
  ownersOf,
  textOf,
} from "./objects";
import {
  clusterPlaceOf,
  clusterRefusal,
  failuresOf,
  flagOf,
  kindPermission,
  lookup,
  permissionOf,
  referenceView,
  unreadWhy,
} from "./reference-sections";
import { contractReferenceOf } from "./references";
import { gatesOf as readinessGatesOf, taintsOf } from "./replica-sections";
import { addressOf } from "./tree-address";
import { MACHINE_ACTION_WORDS, MACHINE_DETAIL_WORDS, MACHINE_MARK_WORDS, MACHINE_WORDS, STAGE_LABELS } from "./words";

import type { KubeObjectData, MachineMark, MachineObject, WeightedCondition } from "../status/index";
import type { CertificatesSection, CertificatesThreshold, Start } from "./certificates";
import type { Mark, Time } from "./cluster-cells";
import type { ConditionView, MessageLineView, SubjectTarget } from "./cluster-details";
import type { ContextIndex, MachineClusterInput, MachineRow, ProviderKindObjects } from "./context";
import type { Role } from "./machine-cells";
import type { NodeIdentity } from "./node-identity";
import type { ReadFailure } from "./read-state";
import type {
  ClusterPlace,
  NodeReferenceView,
  ObjectReference,
  ObjectReferenceView,
  ReferenceSection,
  ReferenceSubject,
  Refused,
} from "./reference-sections";
import type { UnreadReason } from "./references";
import type { GateName, TaintView } from "./replica-sections";

export type { CertificatesSection } from "./certificates";

const CORE = "cluster.x-k8s.io";

// The annotation that excludes the drain of a Machine, by its presence (api/core/v1beta2/machine_types.go:34;
// machine_controller.go:688-691): for the row Drain rules of its section Place, and for the stage of its deletion.
const EXCLUDE_DRAIN = "machine.cluster.x-k8s.io/exclude-node-draining";

// The KubeadmControlPlane, the one control plane whose threshold of the certificates the view reads (P5), and whose
// readiness gates it names as its (SPEC-0001, R2.55).
const KUBEADM_GROUP = "controlplane.cluster.x-k8s.io";
const KUBEADM_KIND = "KubeadmControlPlane";

// The label of the name of the control plane of a control plane Machine, a hash when the name is longer than 63
// characters (fact 3; api/core/v1beta2/machine_types.go:52).
const CONTROL_PLANE_NAME_LABEL = "cluster.x-k8s.io/control-plane-name";

function written(value: unknown): string | undefined {
  const text = textOf(value);

  return text === undefined || text === "" ? undefined : text;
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

// Whether an owner that the view read is a control plane, of any provider: the one kind of owner that is found and is of
// no group of the kinds of Cluster API themselves (SPEC-0011, P11).
export function isControlPlaneOwner({ group }: Extract<OwnerRead, { state: "found" }>): boolean {
  return group !== CORE;
}

// Whether an owner that the view read is a MachineSet (SPEC-0009, P11).
export function isMachineSetOwner({ group, kind }: Extract<OwnerRead, { state: "found" }>): boolean {
  return group === CORE && kind === "MachineSet";
}

// What a name in a message of a Machine opens on its page and in its panel (SPEC-0009, P11; SPEC-0011, P11; SPEC-0004,
// P18): the MachineSet or the control plane that owns the Machine, when the view read it, under its kind alone or in the
// plural, its details, in the namespace of the Machine, where its owners are; every other name is text, that of a
// MachinePool too (SPEC-0010, P14; decided while implementing under the delegation for M2).
export function machineSubjectTarget(owner: OwnerRead, namespace: string, kind: string, name: string): SubjectTarget {
  if (owner.state !== "found" || !subjectKindsOf(owner.kind).includes(kind) || owner.name !== name) {
    return { form: "text" };
  }
  if (isMachineSetOwner(owner)) return { form: "machine-set", namespace, name };
  return isControlPlaneOwner(owner)
    ? { form: "control-plane", group: owner.group, kind: owner.kind, namespace, name }
    : { form: "text" };
}

// The health checks whose `status.targets` names a Machine (SPEC-0013, P12), by name, in its namespace, where a check
// is; none, with whether the topology of its Cluster turns the check of its part off (F9); still loading; or not read,
// with why.
export type HealthChecksRead =
  | { readonly state: "checks"; readonly namespace: string; readonly names: readonly string[] }
  | { readonly state: "none"; readonly off: boolean }
  | { readonly state: "pending" }
  | ({ readonly state: "unread"; readonly why: string } & Refused);

// The MachineDrainRules that apply to a Machine (SPEC-0013, F12, P12), by name, in its namespace, where a rule is; none;
// still loading; or not known, with why, since the rules or the Clusters whose labels they ask were not read.
export type AppliedRules =
  | { readonly state: "rules"; readonly namespace: string; readonly names: readonly string[] }
  | { readonly state: "none" }
  | { readonly state: "pending" }
  | ({ readonly state: "unread"; readonly why: string } & Refused);

// The row Drain rules: the rules that apply; that the Machine is not drained, with the annotation that says it; or that
// its drain fails, with the rules of its namespace whose selector is not valid, by name, and the rules that apply.
export type DrainRulesRead =
  | AppliedRules
  | { readonly state: "not-drained"; readonly annotation: string }
  | {
      readonly state: "fails";
      readonly namespace: string;
      readonly notValid: readonly string[];
      readonly applied: AppliedRules;
    };

export interface PlaceSection {
  readonly cluster: ClusterPlace;
  readonly owner: OwnerRead;
  readonly role: Role;
  // The label `cluster.x-k8s.io/control-plane-name` of a control plane Machine, as written, which may be a hash of
  // the name (fact 3); undefined on a worker and where the label is not set.
  readonly controlPlaneName: string | undefined;
  readonly healthChecks: HealthChecksRead;
  // The marks that are set, in the order of the menu; none leaves the row out (SPEC-0021, P7).
  readonly marks: readonly MarkLine[];
  readonly drainRules: DrainRulesRead;
}

// A line of the row Marks, with its annotation, which its tooltip shows (SPEC-0021, "What the user sees afterwards").
export interface MarkLine {
  readonly words: string;
  readonly annotation: string;
}

// Why the objects of a kind of the namespace of the Machine are not read, when the namespace filter does not select it.
const NOT_SELECTED_WHY =
  "Not read. Its kind is not read in this namespace: it is not selected in the namespace filter.";

// Why the Cluster of a Machine is not read, from how the row was given it: that which owns a stand-alone Machine, and that
// whose labels a drain rule asks.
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
        why: NOT_SELECTED_WHY,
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

// The health checks of a Machine (SPEC-0013, P12), from those that the view reads for the health of its Machines, with
// no read of their own. With none, `healthCheck.enabled` of the part of the topology that the labels of the Machine
// name says whether its Cluster turns the check off (F9), once the view read that Cluster.
function healthChecksRead(index: ContextIndex, { machine, cluster }: MachineRow): HealthChecksRead {
  const { reads, healthChecks } = index.objects;
  const namespace = namespaceOf(machine) ?? "";
  const unread = (why: string, failures: readonly ReadFailure[] = []): HealthChecksRead => ({
    state: "unread",
    why,
    messages: failures.map((failure) => failure.message),
    permission: permissionOf("machinehealthchecks", CORE, failures),
  });

  switch (inputStateOf(reads, healthChecks.key, namespace)) {
    case "pending":
      return { state: "pending" };
    case "not-served":
      return unread(unreadWhy("not-served"));
    case "held":
      return unread(unreadWhy("kind-not-read"), failuresOf(reads, healthChecks.key, namespace));
    case "not-read":
      return unread(NOT_SELECTED_WHY);
    case "given": {
      const names = checksWatching(
        { namespace, name: nameOf(machine) ?? "" },
        index.checksByNamespace.get(namespace) ?? [],
      ).map((check) => nameOf(check) ?? "");

      if (names.length > 0) return { state: "checks", namespace, names };

      const part = topologyPartOf(metadataOf(machine)?.labels);

      return {
        state: "none",
        off:
          part !== undefined &&
          typeof cluster === "object" &&
          topologyHealthCheckOf(cluster.object, part)?.off === true,
      };
    }
  }
}

// The drain rules of a Machine (SPEC-0013, P12), as its drain finds them (F12): one with the annotation that excludes it
// asks no rule; a rule of the namespace with a selector that is not valid fails it, whatever the others say; and those
// that apply, tried by name.
function drainRulesRead(index: ContextIndex, row: MachineRow): DrainRulesRead {
  const { machine } = row;
  const namespace = namespaceOf(machine) ?? "";

  if (Object.hasOwn(fieldsOf(metadataOf(machine)?.annotations) ?? {}, EXCLUDE_DRAIN)) {
    return { state: "not-drained", annotation: EXCLUDE_DRAIN };
  }

  const { reads, drainRules } = index.objects;
  const unread = (why: string, failures: readonly ReadFailure[] = []): AppliedRules => ({
    state: "unread",
    why,
    messages: failures.map((failure) => failure.message),
    permission: permissionOf("machinedrainrules", CORE, failures),
  });

  switch (inputStateOf(reads, drainRules?.key, namespace)) {
    case "pending":
      return { state: "pending" };
    case "not-served":
      return unread(unreadWhy("not-served"));
    case "held":
      return unread(unreadWhy("kind-not-read"), failuresOf(reads, drainRules?.key, namespace));
    case "not-read":
      return unread(NOT_SELECTED_WHY);
    case "given": {
      const rules = (drainRules?.items ?? []).filter((rule) => namespaceOf(rule) === namespace);
      const notValid = rules.filter((rule) => !drainRuleIsValid(rule)).map((rule) => nameOf(rule) ?? "");
      const applied = appliedRulesOf(index, row, rules);

      return notValid.length === 0
        ? applied
        : { state: "fails", namespace, notValid: notValid.sort(compareText), applied };
    }
  }
}

// The rules among those of the namespace of a Machine that apply to it. While the view has not read its Cluster, a rule
// that selects the Machine and asks the labels of its Cluster cannot be told, so no rule is, and the row says why.
function appliedRulesOf(
  index: ContextIndex,
  { machine, cluster }: MachineRow,
  rules: readonly KubeObjectData[],
): AppliedRules {
  const namespace = namespaceOf(machine) ?? "";
  const applied = drainRulesOfMachine(index, machine, rules);
  const untold = rules.some((rule) => asksClusterOf(rule, machine));

  if (untold && typeof cluster !== "object" && cluster !== "not-found") {
    if (cluster === "pending") return { state: "pending" };

    const name = textOf(fieldsOf(machine.spec)?.clusterName) ?? "";

    return { state: "unread", why: clusterOwnerWhy(cluster, name), ...clusterRefusal(index, cluster, namespace) };
  }
  return applied.length === 0
    ? { state: "none" }
    : { state: "rules", namespace, names: applied.map((rule) => nameOf(rule) ?? "") };
}

// The lines of the row Marks, for the three places that show a Machine (SPEC-0021, P7), in the order of the menu.
export function markLinesOf(machine: MachineObject): readonly MarkLine[] {
  const { first, remediate, skip } = marksOf(machine);
  const { marked, notActedYet } = MACHINE_MARK_WORDS;
  const line = (mark: MachineMark, words: string): MarkLine => ({ words, annotation: MACHINE_MARKS[mark] });

  return [
    ...(first ? [line("first", marked.first)] : []),
    ...(remediate === undefined ? [] : [line("remediate", remediate.acted ? marked.remediate : notActedYet)]),
    ...(skip ? [line("skip", marked.skip)] : []),
  ];
}

function placeSection(index: ContextIndex, row: MachineRow): PlaceSection {
  const { machine } = row;
  const role = roleOf(machine);

  return {
    cluster: clusterPlaceOf(index, machine, row.cluster),
    owner: ownerRead(index, row),
    role,
    controlPlaneName:
      role === MACHINE_WORDS.controlPlane ? written(labelOf(machine, CONTROL_PLANE_NAME_LABEL)) : undefined,
    healthChecks: healthChecksRead(index, row),
    marks: markLinesOf(machine),
    drainRules: drainRulesRead(index, row),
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
      // What the way to the Node compares, with the uid of the Cluster where the view read it (SPEC-0023, "The proof").
      readonly identity: NodeIdentity | undefined;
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

// The uid of the Cluster of a Machine or of a MachinePool, where the view read the Cluster: the label of an entry of the
// catalog holds it (SPEC-0023, "The search", step 1).
export function clusterUidOf(cluster: MachineClusterInput): string | undefined {
  return typeof cluster === "object" ? textOf(cluster.object.metadata?.uid) : undefined;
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
    identity: machineIdentityOf(machine, clusterUidOf(row.cluster)),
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

// Certificates ("The details", 6; P5; fact 8), whose expiry and tone are those of `certificates.ts`

function thresholdOf(index: ContextIndex, machine: MachineObject, owner: OwnerRead): CertificatesThreshold {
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

  return certificatesThresholdOf(object);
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

  return certificatesOf(machine, thresholdOf(index, machine, owner), now);
}

// Bootstrap and Infrastructure ("The details", 8; P8)

// The object that a Machine names, its bootstrap object or its infrastructure machine, from the functions that the
// details of every object that names one share (`reference-sections.ts`). The view reads the name and the presence of
// these objects alone (P8): it evaluates no status of them, and the sections show the name, a link and nothing else.
export type MachineReference = ObjectReference;
export type MachineReferenceView = ObjectReferenceView;
export type MachineNodeReferenceView = NodeReferenceView;
export type MachineReferenceSection = ReferenceSection;

// The Machine as the subject of its references, with the words of the Cluster of its section Place.
function subjectOf(row: MachineRow): ReferenceSubject {
  return {
    object: row.machine,
    cluster: row.cluster,
    clusterWords: clusterCell(row).tooltip,
    namespace: namespaceOf(row.machine) ?? "",
  };
}

function bootstrapSection(
  index: ContextIndex,
  row: MachineRow,
  kinds: ReadonlyMap<string, ProviderKindObjects> | undefined,
): MachineReferenceSection | undefined {
  const { machine } = row;
  const bootstrap = fieldsOf(fieldsOf(machine.spec)?.bootstrap);
  const reference = referenceView(index, subjectOf(row), kinds, bootstrap?.configRef);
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
  kinds: ReadonlyMap<string, ProviderKindObjects> | undefined,
): MachineReferenceSection | undefined {
  const { machine } = row;
  const reference = referenceView(index, subjectOf(row), kinds, fieldsOf(machine.spec)?.infrastructureRef);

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
// (cluster-api-v1.15.1:api/core/v1beta2/machine_types.go:783-787).
const START_FIELDS: Readonly<Partial<Record<StageId, string>>> = {
  "pre-drain": "waitForPreDrainHookStartTime",
  drain: "nodeDrainStartTime",
  volumes: "waitForNodeVolumeDetachStartTime",
  "pre-terminate": "waitForPreTerminateHookStartTime",
  node: "nodeDeletionStartTime",
};

// The stages that run only when the Node may be deleted (fact 9; machine_controller.go:480-497, 656).
const NODE_STAGES: readonly StageId[] = ["pre-drain", "drain", "volumes", "node"];

// The annotation that excludes the wait for the volumes, by its presence, as `EXCLUDE_DRAIN` excludes the drain
// (api/core/v1beta2/machine_types.go:37; machine_controller.go:688-728).
const EXCLUDE_VOLUMES = "machine.cluster.x-k8s.io/exclude-wait-for-node-volume-detach";

// A wait of a deletion for its Node: the annotation that excludes it, while the Machine has it, and its limit,
// undefined for none, as unset and 0 are (api/core/v1beta2/machine_types.go:513-525).
export function nodeWaitOf(
  machine: MachineObject,
  id: "drain" | "volumes",
): { readonly excludedBy: string | undefined; readonly limitSeconds: number | undefined } {
  const annotation = id === "drain" ? EXCLUDE_DRAIN : EXCLUDE_VOLUMES;
  const limits = fieldsOf(fieldsOf(machine.spec)?.deletion);
  const seconds = countOf(limits?.[id === "drain" ? "nodeDrainTimeoutSeconds" : "nodeVolumeDetachTimeoutSeconds"]);

  return {
    excludedBy: Object.hasOwn(fieldsOf(metadataOf(machine)?.annotations) ?? {}, annotation) ? annotation : undefined,
    limitSeconds: seconds === 0 ? undefined : seconds,
  };
}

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
  // What the limit counts from: the start of the stage, or the start of the deletion for the Node while the status
  // holds no start of its stage. Before the stage starts, "deletionTimestamp" names what v1.14 counts from, since the
  // status does not tell the release: the view then says no "from" beside the limit, and its tooltip says both.
  readonly limitFrom: "stage" | "deletionTimestamp" | undefined;
  // Why it was skipped or did not run, when the view can tell, or that it cannot.
  readonly why: string | undefined;
  // The message of `Deleting`, nested, on the stage that its reason names alone: the Pods that hold a drain.
  readonly lines: readonly MessageLineView[];
  // Why its control plane holds the deletion, on the stage of the hooks before the end alone (SPEC-0021, P7).
  readonly held?: string;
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
export type NodeCause =
  | { readonly state: "allowed" }
  | {
      readonly state: "denied";
      readonly why: string;
      readonly cause: "cluster-deleting" | "no-node" | "control-plane-deleting" | "no-control-plane-machine";
    }
  // `what` was not read, or is `pending`.
  | {
      readonly state: "unknown";
      readonly why: string;
      readonly what: "cluster" | "control-plane" | "machines";
      readonly pending: boolean;
    };

const CANNOT_TELL = "so it cannot tell whether the controller may delete the Node.";

// `leaving` counts the Machine itself as deleting, for what a deletion of it would do (SPEC-0021, "Delete, what happens
// then").
export function nodeCauseOf(
  index: ContextIndex,
  row: Pick<MachineRow, "machine" | "cluster">,
  leaving = false,
): NodeCause {
  const { machine } = row;
  const { reads } = index.objects;
  const namespace = namespaceOf(machine) ?? "";
  const hasNode = written(fieldsOf(fieldsOf(machine.status)?.nodeRef)?.name) !== undefined;
  const noNode: NodeCause = {
    state: "denied",
    cause: "no-node",
    why: "The Machine has no Node, so there is none to drain or to delete.",
  };
  const read = row.cluster;

  if (typeof read !== "object") {
    // With no Node the answer is the same whatever the Cluster says.
    if (!hasNode) return noNode;
    return {
      state: "unknown",
      what: "cluster",
      pending: read === "pending",
      why:
        read === "pending"
          ? `The Cluster of the Machine is still loading, ${CANNOT_TELL}`
          : `The view did not read the Cluster of the Machine, ${CANNOT_TELL}`,
    };
  }

  const cluster = read.object;

  if (written(metadataOf(cluster)?.deletionTimestamp) !== undefined) {
    return {
      state: "denied",
      cause: "cluster-deleting",
      why: "Its Cluster is deleting, so the controller leaves the Node as it is.",
    };
  }
  if (!hasNode) return noNode;

  const reference = contractReferenceOf(fieldsOf(cluster.spec)?.controlPlaneRef);

  if (reference !== undefined) {
    const found = lookup(reads, index.objects.controlPlanes, reference, namespace);

    if (found.state === "found") {
      if (written(metadataOf(found.object)?.deletionTimestamp) !== undefined) {
        return {
          state: "denied",
          cause: "control-plane-deleting",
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
        what: "control-plane",
        pending: found.read.state === "pending",
        why: `The view did not read the control plane of its Cluster, ${CANNOT_TELL}`,
      };
    }
  }

  const machines = inputStateOf(reads, index.objects.machines.key, namespace);

  if (machines !== "given") {
    return {
      state: "unknown",
      what: "machines",
      pending: machines === "pending",
      why: `The view did not read the Machines of its Cluster, ${CANNOT_TELL}`,
    };
  }

  // The active control plane Machines of the Cluster, those with no `deletionTimestamp`
  // (util/collections/machine_filters.go:137-142; machine_controller.go:841-854).
  const active = (index.machinesByCluster.get(`${namespace}/${nameOf(cluster) ?? ""}`) ?? []).filter(
    (each) =>
      roleOf(each) === MACHINE_WORDS.controlPlane &&
      written(metadataOf(each)?.deletionTimestamp) === undefined &&
      !(leaving && nameOf(each) === nameOf(machine)),
  );

  return active.length === 0
    ? {
        state: "denied",
        cause: "no-control-plane-machine",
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

// Why its control plane holds the deletion at the hook before the end, in words (SPEC-0021, F10, P7).
function heldWords(index: ContextIndex, machine: MachineObject): string | undefined {
  const input = memberInputOf(index, machine);
  const held = input === "pending" ? undefined : heldByControlPlane(machine, input);

  if (held === undefined) return undefined;

  const names = namesInWords(held.notHealthy);

  return MACHINE_ACTION_WORDS.held(
    held.answer === "etcd"
      ? MACHINE_ACTION_WORDS.etcdLacks(held.healthy, held.members, held.needed, names)
      : MACHINE_ACTION_WORDS.noOtherOfItsHealthy(names),
  );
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
      const { limitSeconds: seconds } = nodeWaitOf(machine, id);

      return seconds === undefined ? "none" : { seconds };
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

    const { excludedBy } = nodeWaitOf(machine, id);

    if (excludedBy !== undefined) return `The annotation ${excludedBy} excludes it.`;
    if (starts[STAGES.indexOf("pre-terminate")] !== undefined) {
      return "The wait for the pre-terminate hooks has started, after which the controller does not go back to it.";
    }
    return providerGone;
  };

  const stages = STAGES.map((id, place): StageView => {
    const start = starts[place];
    const limit = limitOf(id);
    // The Node stage counts its limit from its own start at v1.15, and from the start of the deletion at v1.14.4,
    // which writes it no start time (fact 9; machine_controller.go:672). v1.15 writes that start before it tries the
    // deletion, so before `DeletingNode`: a stage in progress with none is of v1.14
    // (cluster-api-v1.15.1:core/reconcilers/machine/machine_controller.go:656-677).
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
      return {
        ...view,
        ...ofReason,
        state: "in-progress",
        why: fromTimes ? FROM_START_TIMES : undefined,
        // At the hooks before the end alone, whose reason of `Deleting` the model asks for.
        held: heldWords(index, machine),
      };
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

export interface GateView extends GateName {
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

  return readinessGatesOf(fieldsOf(machine.spec)?.readinessGates).map((gate) => ({
    ...gate,
    condition: conditionOf(conditions, gate.type),
    ofKubeadm: kubeadm && KUBEADM_GATES.includes(gate.type),
  }));
}

// A taint of `spec.taints`, each field as written, read as those of a template are.
export type { TaintView } from "./replica-sections";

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
    bootstrap: bootstrapSection(index, row, objects),
    infrastructure: infrastructureSection(index, row, objects),
    readinessGates: gatesOf(row),
    taints: taintsOf(fieldsOf(machine.spec)?.taints),
    conditions: conditionViews(row.conditions),
  };
}

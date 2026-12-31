/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The form that creates a Cluster from a ClusterClass, without its look (SPEC-0024, "The form", "What the form refuses",
// "Where a refusal goes", "The confirmation"): what fills each field, what the form refuses, the body of the request, the
// path of each field in the object, the place of each refusal, and the words. What a variable is belongs to
// `variable-schemas.ts`. The names of this module leave out the word that the check of Safety looks for.

import { parseIPAddress } from "../parsers/ip-address";
import { parseKubernetesVersion } from "../parsers/kubernetes-version";
import { acceptsClusters } from "../status/index";
import { compareVersions } from "./cluster-cells";
import { isOfClass } from "./cluster-filter";
import {
  isLabelKey,
  isLabelValue,
  isSubdomain,
  selectorIsValid,
  selectorSelects,
  selectorText,
} from "./label-selector";
import { compareText, fieldsOf, groupOf, listOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";
import { WHOLE_CLUSTER } from "./read-state";
import { isKubeadmControlPlaneTemplate } from "./references";
import { AUTOSCALER_MAX, AUTOSCALER_MIN } from "./replica-cells";
import { topologyVariablesOf, variablePathOf, variableProblemsOf } from "./variable-schemas";
import { ADD_ON_DETAIL_WORDS, CREATION_WORDS } from "./words";

import type { KubeObjectData } from "../status/index";
import type { TopologyVariables, VariableField, VariableInputs } from "./variable-schemas";
import type { ObjectBody, RefusalCause } from "./write-requests";

/** One entry of the workers in the body. */
export type ClusterBodyWorkers = {
  readonly class: string;
  readonly name: string;
  readonly replicas?: number;
};

/** The `spec` of the body: these members and no other, one with no value left out (P3). */
export type ClusterBodySpec = {
  readonly clusterNetwork?: {
    readonly pods?: { readonly cidrBlocks: readonly string[] };
    readonly services?: { readonly cidrBlocks: readonly string[] };
    readonly serviceDomain?: string;
  };
  readonly topology: TopologyVariables & {
    readonly classRef: { readonly name: string; readonly namespace?: string };
    readonly version: string;
    readonly controlPlane?: { readonly replicas: number };
    readonly workers?: {
      readonly machineDeployments?: readonly ClusterBodyWorkers[];
      readonly machinePools?: readonly ClusterBodyWorkers[];
    };
  };
};

/** The body of the request (SPEC-0024, "The requests"). */
export type ClusterBody = Omit<ObjectBody, "spec"> & { readonly spec: ClusterBodySpec };

export type WorkerKind = "MachineDeployment" | "MachinePool";

export interface ClassAddress {
  readonly namespace: string;
  readonly name: string;
}

/** One row of the workers. */
export interface WorkerInput {
  /** Tells a row from another while its name is typed. */
  readonly id: number;
  readonly kind: WorkerKind;
  readonly class: string;
  readonly name: string;
  readonly replicas: string;
}

/** One row of the labels that no box adds. */
export interface LabelInput {
  readonly id: number;
  readonly key: string;
  readonly value: string;
}

/** What the user typed. A member that is absent was not touched: the form fills it, again when the class changes. */
export interface CreationInput {
  readonly name?: string;
  readonly namespace?: string;
  readonly classRef?: ClassAddress;
  readonly version?: string;
  readonly controlPlane?: string;
  readonly workers?: readonly WorkerInput[];
  readonly variableInputs?: VariableInputs;
  /** The ClusterResourceSets whose box is on, by name. */
  readonly sets?: readonly string[];
  readonly labels?: readonly LabelInput[];
  readonly pods?: string;
  readonly services?: string;
  readonly serviceDomain?: string;
}

/** The form as it shows: what was typed, and what the form filled. "" is empty. */
export type FilledCreation = Omit<Required<CreationInput>, "classRef"> & { readonly classRef?: ClassAddress };

/** What was read of one kind. */
export interface CreationRead {
  readonly items: readonly KubeObjectData[];
  readonly isLoading: boolean;
  /** The namespaces that could not be read; `WHOLE_CLUSTER` for all of them, when they are not known by name. */
  readonly unread: readonly string[];
}

/** What the form knows when it draws. */
export interface CreationFacts {
  /** What it was opened from. */
  readonly opened: { readonly clusterClass?: ClassAddress; readonly namespace?: string };
  readonly clusterClasses: CreationRead;
  readonly clusters: CreationRead;
  /** Of the namespace of the form. */
  readonly clusterResourceSets: CreationRead;
}

/** A field of the form, by a text that this module alone makes and reads: `workers:3:name`, `variable:region`. */
export type FieldId = string & { readonly __field?: never };

export const FIELD = {
  name: "name",
  namespace: "namespace",
  clusterClass: "class",
  version: "version",
  controlPlane: "control-plane",
  labels: "labels",
  pods: "pods",
  services: "services",
  serviceDomain: "service-domain",
  worker: (id: number, member: "name" | "class" | "replicas"): FieldId => `workers:${id}:${member}`,
  /** The box of a ClusterResourceSet, for what stands under it: no refusal goes there. */
  set: (name: string): FieldId => `set:${name}`,
  label: (id: number, member: "key" | "value"): FieldId => `label:${id}:${member}`,
  variable: (name: string, member?: string): FieldId => JSON.stringify(["variable", name, member ?? null]),
} as const;

/** The id of the element of a field, to which "Still to fill in" goes: it has no blank, which would part it in two. */
export function elementIdOf(field: FieldId): string {
  return `capi-creation-${encodeURIComponent(field)}`;
}

/** A field that the form refuses (P7). */
export interface FieldProblem {
  readonly field: FieldId;
  /** As "Still to fill in" names it. */
  readonly label: string;
  readonly words: string;
  /** Nothing was typed there: it is still to fill in, and says it only once it was left. */
  readonly isMissing: boolean;
}

/** A class in the choice of the field ClusterClass, those of the namespace first. */
export interface ClassChoice {
  readonly address: ClassAddress;
  readonly isReady: boolean;
  readonly isOfNamespace: boolean;
}

/** A class of workers of the ClusterClass, in the list of "Add workers". */
export interface WorkerClassChoice {
  readonly kind: WorkerKind;
  readonly class: string;
  /** The bounds of an autoscaler: the number is off (F5). */
  readonly isAutoscaled: boolean;
}

/** A ClusterResourceSet of the namespace, as a box or as a text. */
export interface SetChoice {
  readonly name: string;
  /** The pairs that its box adds; absent for a selector that has no box. */
  readonly labels?: Readonly<Record<string, string>>;
  readonly selector: string;
  /** Whether it takes the Cluster as the form has it now. */
  readonly takes: boolean;
}

/** The path of a field in the object; that of a row of workers by its name and by its index. */
export interface FieldPath {
  readonly field: FieldId;
  readonly paths: readonly string[];
}

/** The refusals of the project, each at its field, in its words and once. */
export interface PlacedCauses {
  readonly atFields: ReadonlyMap<FieldId, readonly string[]>;
  readonly others: readonly string[];
}

/** The most that a number of Kubernetes of 32 bits holds (SPEC-0018, K4). */
const MOST = 2147483647;
/** The most characters of a name that is also the value of a label (F2). */
const LONGEST_NAME = 63;
/** The most characters of a DNS subdomain, which the service domain is (api/core/v1beta2/cluster_types.go:1460-1464). */
const LONGEST_DOMAIN = 253;
const WHOLE_NUMBER = /^\d+$/;
const PREFIX = /^(0|[1-9]\d{0,2})$/;

/** The lists of workers of a class and of a topology, each with its kind and the first letters of the names that the form gives. */
const WORKER_LISTS = [
  { kind: "MachineDeployment", list: "machineDeployments", prefix: "md" },
  { kind: "MachinePool", list: "machinePools", prefix: "mp" },
] as const;

/** The number that the form takes from what was typed; undefined for nothing and for anything else (K4). */
function wholeNumberOf(typed: string): number | undefined {
  const text = typed.trim();

  return WHOLE_NUMBER.test(text) && Number(text) <= MOST ? Number(text) : undefined;
}

function isDeleting(object: KubeObjectData): boolean {
  return metadataOf(object)?.deletionTimestamp !== undefined;
}

/** Whether a Cluster made of the class now would be checked against it (P1, P4). */
function isReady(clusterClass: KubeObjectData): boolean {
  return !isDeleting(clusterClass) && acceptsClusters(clusterClass).accepts;
}

function addressOf(object: KubeObjectData): ClassAddress {
  return { namespace: namespaceOf(object) ?? "", name: nameOf(object) ?? "" };
}

/** The ClusterClass of an address among those that were read. */
export function classOf(facts: CreationFacts, address: ClassAddress | undefined): KubeObjectData | undefined {
  return address === undefined
    ? undefined
    : facts.clusterClasses.items.find(
        (item) => nameOf(item) === address.name && (namespaceOf(item) ?? "") === address.namespace,
      );
}

/** The versions that the class allows, oldest first; none when it allows any (F3). */
export function versionsOf(clusterClass: KubeObjectData | undefined): readonly string[] {
  return listOf(fieldsOf(clusterClass?.spec)?.kubernetesVersions).filter((version) => typeof version === "string");
}

/** The newest version that a Cluster of the class asks for; a text that is no version counts for nothing. */
function newestVersionOf(facts: CreationFacts, address: ClassAddress | undefined): string | undefined {
  if (address === undefined) return undefined;
  return facts.clusters.items
    .filter((cluster) => isOfClass(cluster, address.namespace, address.name))
    .map((cluster) => textOf(fieldsOf(fieldsOf(cluster.spec)?.topology)?.version))
    .filter((version) => version !== undefined && parseKubernetesVersion(version).state === "known")
    .sort((one, other) => compareVersions(one ?? "", other ?? ""))
    .at(-1);
}

/**
 * Whether the control plane of the class is of kubeadm (F4, F5), by its reference or by its template in the class, which
 * has a kind too (api/core/v1beta2/clusterclass_types.go:185-191, 1670-1687 at v1.15.1).
 */
function isKubeadm(clusterClass: KubeObjectData | undefined): boolean {
  const controlPlane = fieldsOf(fieldsOf(clusterClass?.spec)?.controlPlane);

  return [controlPlane?.templateRef, controlPlane?.template].map(fieldsOf).some((template) => {
    const group = groupOf(textOf(template?.apiVersion) ?? "");

    return isKubeadmControlPlaneTemplate(group, textOf(template?.kind) ?? "");
  });
}

/** What each field shows: what was typed where it still has a place, else what fills it ("The fields"). */
export function filledOf(input: CreationInput, facts: CreationFacts): FilledCreation {
  const { opened } = facts;
  const namespace = input.namespace ?? opened.clusterClass?.namespace ?? opened.namespace ?? "";
  const wanted = input.classRef ?? opened.clusterClass ?? onlyReadyClassOf(facts, namespace);
  const clusterClass = classOf(facts, wanted);
  // One that is gone leaves the field empty.
  const classRef = clusterClass === undefined ? undefined : wanted;
  const classes = workerClassesOf(clusterClass);
  const boxes = boxesOf(facts);

  return {
    name: input.name ?? "",
    namespace,
    ...(classRef === undefined ? {} : { classRef }),
    version: input.version ?? versionsOf(clusterClass).at(-1) ?? newestVersionOf(facts, classRef) ?? "",
    controlPlane: input.controlPlane ?? (isKubeadm(clusterClass) ? "3" : ""),
    workers: input.workers?.map((row) => placedWorkerOf(row, classes)) ?? firstWorkerOf(classes),
    variableInputs: input.variableInputs ?? new Map(),
    // A set of the namespace of before has no box any more.
    sets: (input.sets ?? []).filter((name) => boxes.some((box) => box.name === name && box.labels !== undefined)),
    labels: input.labels ?? [],
    pods: input.pods ?? "",
    services: input.services ?? "",
    serviceDomain: input.serviceDomain ?? "",
  };
}

function onlyReadyClassOf(facts: CreationFacts, namespace: string): ClassAddress | undefined {
  const ready = facts.clusterClasses.items.filter((item) => (namespaceOf(item) ?? "") === namespace && isReady(item));

  return ready.length === 1 ? addressOf(ready[0]) : undefined;
}

/** A row that was typed, in the class of now: its class is to choose again when there is none, and an autoscaler has the number (F5). */
function placedWorkerOf(row: WorkerInput, classes: readonly WorkerClassChoice[]): WorkerInput {
  const choice = classes.find((each) => each.kind === row.kind && each.class === row.class);

  if (choice === undefined) return { ...row, class: "" };
  return choice.isAutoscaled ? { ...row, replicas: "" } : row;
}

function firstWorkerOf(classes: readonly WorkerClassChoice[]): readonly WorkerInput[] {
  return classes.length === 0 ? [] : [addedWorkerOf(classes[0], [])];
}

/** The classes that the form offers: those of its namespace, then the others, each by its name. */
export function classChoicesOf(facts: CreationFacts, namespace: string): readonly ClassChoice[] {
  return facts.clusterClasses.items
    .map((item): ClassChoice => {
      const address = addressOf(item);

      return { address, isReady: isReady(item), isOfNamespace: address.namespace === namespace };
    })
    .sort(
      (one, other) =>
        Number(other.isOfNamespace) - Number(one.isOfNamespace) ||
        compareText(one.address.namespace, other.address.namespace) ||
        compareText(one.address.name, other.address.name),
    );
}

/** The classes of workers, those of the MachineDeployments first, each list in the order of the class. */
export function workerClassesOf(clusterClass: KubeObjectData | undefined): readonly WorkerClassChoice[] {
  const workers = fieldsOf(fieldsOf(clusterClass?.spec)?.workers);

  return WORKER_LISTS.flatMap(({ kind, list }) =>
    listOf(workers?.[list]).flatMap((entry): WorkerClassChoice[] => {
      const name = textOf(fieldsOf(entry)?.class);
      const annotations = fieldsOf(fieldsOf(fieldsOf(entry)?.metadata)?.annotations) ?? {};

      return name === undefined
        ? []
        : [
            {
              kind,
              class: name,
              isAutoscaled: Object.hasOwn(annotations, AUTOSCALER_MIN) || Object.hasOwn(annotations, AUTOSCALER_MAX),
            },
          ];
    }),
  );
}

/** A new row of "Add workers", with a name that no other row of its list has. */
export function addedWorkerOf(choice: WorkerClassChoice, rows: readonly WorkerInput[]): WorkerInput {
  const prefix = WORKER_LISTS.find(({ kind }) => kind === choice.kind)?.prefix;
  const names = rows.filter(({ kind }) => kind === choice.kind).map(({ name }) => name);
  let index = 0;

  while (names.includes(`${prefix}-${index}`)) index++;
  return {
    id: Math.max(-1, ...rows.map(({ id }) => id)) + 1,
    kind: choice.kind,
    class: choice.class,
    name: `${prefix}-${index}`,
    replicas: choice.isAutoscaled ? "" : "1",
  };
}

/** The ClusterResourceSets as they are, before the labels of the form: one that looks for pairs alone has a box. */
function boxesOf(facts: CreationFacts): readonly (Omit<SetChoice, "takes"> & { readonly written: unknown })[] {
  return facts.clusterResourceSets.items
    .map((item) => {
      const written = fieldsOf(item.spec)?.clusterSelector;
      const pairs = fieldsOf(fieldsOf(written)?.matchLabels) ?? {};
      const hasBox =
        selectorIsValid(written) &&
        Object.keys(pairs).length > 0 &&
        listOf(fieldsOf(written)?.matchExpressions).length === 0;

      return {
        name: nameOf(item) ?? "",
        ...(hasBox ? { labels: pairs as Readonly<Record<string, string>> } : {}),
        selector: selectorText(written, ADD_ON_DETAIL_WORDS.selectsNone) ?? ADD_ON_DETAIL_WORDS.selectorNotValid,
        written,
      };
    })
    .sort((one, other) => compareText(one.name, other.name));
}

/** The labels of the body: the pairs of each box that is on, then the rows, of which one wins over a box with its key. */
function labelsInBody(filled: FilledCreation, facts: CreationFacts): Readonly<Record<string, string>> {
  return Object.fromEntries([
    ...boxesOf(facts)
      .filter(({ name }) => filled.sets.includes(name))
      .flatMap(({ labels }) => Object.entries(labels ?? {})),
    ...filled.labels.filter(({ key }) => key !== "").map(({ key, value }) => [key, value] as const),
  ]);
}

export function setChoicesOf(facts: CreationFacts, filled: FilledCreation): readonly SetChoice[] {
  const labels = labelsInBody(filled, facts);

  return boxesOf(facts).map(({ written, ...choice }) => ({ ...choice, takes: selectorSelects(written, labels) }));
}

/** What stands beside a field, as "The fields" says it: not a refusal. */
export function hintsOf(filled: FilledCreation, facts: CreationFacts): ReadonlyMap<FieldId, readonly string[]> {
  const clusterClass = classOf(facts, filled.classRef);
  const sets = facts.clusterResourceSets;
  const hints = new Map<FieldId, readonly string[]>();

  if (versionsOf(clusterClass).length === 0) {
    const isNewest = filled.version !== "" && filled.version === newestVersionOf(facts, filled.classRef);

    hints.set(FIELD.version, [isNewest ? CREATION_WORDS.newestVersion : CREATION_WORDS.suchVersion]);
  }
  if (clusterClass !== undefined) {
    const hint = controlPlaneHintOf(filled.controlPlane, isKubeadm(clusterClass));

    if (hint !== undefined) hints.set(FIELD.controlPlane, [hint]);
  }
  for (const { id } of filled.workers.filter((row) => isAutoscaled(row, clusterClass))) {
    hints.set(FIELD.worker(id, "replicas"), [CREATION_WORDS.autoscaler]);
  }

  const choices = setChoicesOf(facts, filled);
  // Of a namespace whose sets were all read, one or none: what was not read is said by `unreadLinesOf`.
  const isNoneTaking =
    filled.namespace !== "" && !sets.isLoading && sets.unread.length === 0 && !choices.some(({ takes }) => takes);

  hints.set(FIELD.labels, [CREATION_WORDS.setsApply, ...(isNoneTaking ? [CREATION_WORDS.noSetTakes] : [])]);
  for (const { name, labels: pairs, takes } of choices) {
    const isOn = filled.sets.includes(name);

    // Every label of the form counts for every set, so that a box can say the contrary of what its set does.
    if (pairs === undefined || takes === isOn) continue;
    hints.set(FIELD.set(name), [
      isOn ? takesNotWordsOf(pairs, labelsInBody(filled, facts)) : CREATION_WORDS.setTakesToo,
    ]);
  }
  return hints;
}

// Why a set whose box is on does not take the Cluster: another box, or a row, gives some of its keys another value.
function takesNotWordsOf(pairs: Readonly<Record<string, string>>, labels: Readonly<Record<string, string>>): string {
  const keys = Object.keys(pairs).filter((key) => labels[key] !== pairs[key]);
  const writtenIn = (values: Readonly<Record<string, string>>) => keys.map((key) => `${key}=${values[key]}`).join(", ");

  return CREATION_WORDS.setTakesNot(writtenIn(pairs), writtenIn(labels));
}

// The words on one Machine and on an even number are those of the etcd of kubeadm: the replicas of another provider need
// not be Machines, and their number is its own (SPEC-0024, F4, F5).
function controlPlaneHintOf(typed: string, ofKubeadm: boolean): string | undefined {
  if (typed === "") return ofKubeadm ? CREATION_WORDS.emptyKubeadm : CREATION_WORDS.emptyProvider;

  const count = wholeNumberOf(typed);

  if (!ofKubeadm || count === undefined || count === 0) return undefined;
  if (count === 1) return CREATION_WORDS.oneReplica;
  return count % 2 === 0 ? CREATION_WORDS.evenReplicas : undefined;
}

function isAutoscaled(row: WorkerInput, clusterClass: KubeObjectData | undefined): boolean {
  return workerClassesOf(clusterClass).some(
    (choice) => choice.isAutoscaled && choice.kind === row.kind && choice.class === row.class,
  );
}

/** What could not be read, in the words of "What a restricted identity sees". */
export function unreadLinesOf(facts: CreationFacts, namespace: string): readonly string[] {
  const { clusterClasses, clusterResourceSets } = facts;
  const classes = clusterClasses.unread.includes(WHOLE_CLUSTER)
    ? CREATION_WORDS.everyNamespace
    : clusterClasses.unread.join(", ");

  return [
    ...(classes === "" ? [] : [CREATION_WORDS.classesNotRead(classes)]),
    ...(namespace !== "" && clusterResourceSets.unread.includes(namespace)
      ? [CREATION_WORDS.setsNotRead(namespace)]
      : []),
  ];
}

/**
 * Why the class creates nothing now, by the status model (P4); undefined when it does. `say` is the sentence of a class
 * that is not ready: that of the form, or the shorter one of the button of the class ("Where it is").
 */
export function notReadyWordsOf(
  clusterClass: KubeObjectData | undefined,
  say: (message: string) => string = CREATION_WORDS.notReady,
): string | undefined {
  if (clusterClass === undefined) return undefined;
  if (isDeleting(clusterClass)) return CREATION_WORDS.classDeleting;

  const acceptance = acceptsClusters(clusterClass);

  if (acceptance.accepts) return undefined;
  if (acceptance.cause === "older-status" || acceptance.message === undefined) return CREATION_WORDS.olderStatus;
  // The sentence of the form goes on after the message, which may have a full stop of its own.
  return say(acceptance.message.trim().replace(/\.$/, ""));
}

/** What the form refuses, in the order of the fields (P7), those of the variables among them. */
export function problemsOf(
  filled: FilledCreation,
  facts: CreationFacts,
  fields: readonly VariableField[],
): readonly FieldProblem[] {
  const labels = labelsOf(filled, fields);
  const problem = (field: FieldId, words: string | undefined, typed: string): FieldProblem[] =>
    words === undefined ? [] : [{ field, label: labels.get(field) ?? "", words, isMissing: typed === "" }];

  return [
    ...problem(FIELD.name, nameWordsOf(filled, facts), filled.name),
    ...problem(FIELD.namespace, requiredWordsOf(filled.namespace), filled.namespace),
    ...problem(FIELD.clusterClass, requiredWordsOf(filled.classRef?.name ?? ""), filled.classRef?.name ?? ""),
    ...problem(FIELD.version, versionWordsOf(filled.version), filled.version),
    ...problem(FIELD.controlPlane, controlPlaneWordsOf(filled, facts), filled.controlPlane),
    ...filled.workers.flatMap((row, index) => [
      ...problem(FIELD.worker(row.id, "name"), workerNameWordsOf(row, filled.workers.slice(0, index)), row.name),
      ...problem(FIELD.worker(row.id, "class"), requiredWordsOf(row.class), row.class),
      ...problem(FIELD.worker(row.id, "replicas"), replicasWordsOf(row.replicas), row.replicas),
    ]),
    ...variableProblemsOf(fields, filled.variableInputs).map(({ variable, member, words, isMissing }) => {
      const field = FIELD.variable(variable, member);

      return { field, label: labels.get(field) ?? variable, words, isMissing };
    }),
    // A row with neither a key nor a value is no row.
    ...filled.labels
      .filter(({ key, value }) => key !== "" || value !== "")
      .flatMap(({ id, key, value }, index, rows) => [
        ...problem(FIELD.label(id, "key"), labelKeyWordsOf(key, rows.slice(0, index)), key),
        ...problem(FIELD.label(id, "value"), isLabelValue(value) ? undefined : CREATION_WORDS.labelValue, value),
      ]),
    ...problem(FIELD.pods, rangeWordsOf(filled.pods), filled.pods),
    ...problem(FIELD.services, rangeWordsOf(filled.services), filled.services),
    ...problem(FIELD.serviceDomain, serviceDomainWordsOf(filled.serviceDomain), filled.serviceDomain),
  ];
}

function requiredWordsOf(typed: string): string | undefined {
  return typed === "" ? CREATION_WORDS.required : undefined;
}

function isName(text: string): boolean {
  return text.length <= LONGEST_NAME && isSubdomain(text);
}

function nameWordsOf({ name, namespace }: FilledCreation, { clusters }: CreationFacts): string | undefined {
  if (name === "") return CREATION_WORDS.required;
  if (!isName(name)) return CREATION_WORDS.name;

  // One that is being deleted has its name until it is gone (F18).
  const isTaken =
    !clusters.isLoading &&
    clusters.items.some((cluster) => nameOf(cluster) === name && (namespaceOf(cluster) ?? "") === namespace);

  return isTaken ? CREATION_WORDS.nameTaken(namespace) : undefined;
}

function versionWordsOf(version: string): string | undefined {
  if (version === "") return CREATION_WORDS.required;
  return parseKubernetesVersion(version).state === "known" ? undefined : CREATION_WORDS.wholeVersion;
}

function replicasWordsOf(replicas: string): string | undefined {
  return replicas === "" || wholeNumberOf(replicas) !== undefined ? undefined : CREATION_WORDS.wholeNumber;
}

function controlPlaneWordsOf({ controlPlane, classRef }: FilledCreation, facts: CreationFacts): string | undefined {
  // An even number passes here, since an external etcd takes it, and has a hint (F4).
  return wholeNumberOf(controlPlane) === 0 && isKubeadm(classOf(facts, classRef))
    ? CREATION_WORDS.oneMachine
    : replicasWordsOf(controlPlane);
}

/** Of two rows of a list with one name, the second is refused, as the project does (F6). */
function workerNameWordsOf({ kind, name }: WorkerInput, before: readonly WorkerInput[]): string | undefined {
  return isName(name) && !before.some((row) => row.kind === kind && row.name === name)
    ? undefined
    : CREATION_WORDS.workerName;
}

/** Of two rows with one key the body holds one alone: the second is refused. */
function labelKeyWordsOf(key: string, before: readonly LabelInput[]): string | undefined {
  if (!isLabelKey(key)) return CREATION_WORDS.labelKey;
  return before.some((row) => row.key === key) ? CREATION_WORDS.labelTwice : undefined;
}

// The project checks its length alone, and would take one with a blank.
function serviceDomainWordsOf(typed: string): string | undefined {
  return typed === "" || (typed.length <= LONGEST_DOMAIN && isSubdomain(typed))
    ? undefined
    : CREATION_WORDS.serviceDomain;
}

/** The ranges of a field, one or two with a comma, each with no blank around it. */
function rangesOf(typed: string): readonly string[] {
  return typed.trim() === "" ? [] : typed.split(",").map((range) => range.trim());
}

function isRange(range: string): boolean {
  const [address, prefix, ...others] = range.split("/");
  const parsed = parseIPAddress(address);

  return (
    parsed.state === "read" &&
    prefix !== undefined &&
    others.length === 0 &&
    PREFIX.test(prefix) &&
    Number(prefix) <= (parsed.family === 4 ? 32 : 128)
  );
}

function rangeWordsOf(typed: string): string | undefined {
  const ranges = rangesOf(typed);

  return ranges.length <= 2 && ranges.every(isRange) ? undefined : CREATION_WORDS.range;
}

/** The version as the project keeps it, with its `v` (F3). */
function withV(version: string): string {
  return version.startsWith("v") ? version : `v${version}`;
}

/** The members that have a value, a text that is not empty or anything else that is there (P3). */
function present<T extends Record<string, unknown>>(members: T): T {
  return Object.fromEntries(Object.entries(members).filter(([, value]) => value !== undefined && value !== "")) as T;
}

/** A part of the body, undefined when it has no member: the project refuses one that is there and empty (F1). */
function partOf<T extends Record<string, unknown>>(members: T): T | undefined {
  const part = present(members);

  return Object.keys(part).length === 0 ? undefined : part;
}

function listIn<T>(items: readonly T[]): readonly T[] | undefined {
  return items.length === 0 ? undefined : items;
}

/**
 * The body of the request, whole: a field with no value and a part with no member are left out (P3). While the form
 * still refuses something, it is what the pane shows: a member of the type that is still to fill in is not there, and
 * a number that is none neither. Nothing sends it then.
 */
export function clusterBodyOf(
  filled: FilledCreation,
  facts: CreationFacts,
  fields: readonly VariableField[],
): ClusterBody {
  const { name, namespace, classRef, version } = filled;
  const replicas = wholeNumberOf(filled.controlPlane);
  // The value of a label may be empty.
  const labels = labelsInBody(filled, facts);
  const workersOf = (wanted: WorkerKind) =>
    listIn(
      filled.workers
        .filter(({ kind }) => kind === wanted)
        .map((row) => present({ class: row.class, name: row.name, replicas: wholeNumberOf(row.replicas) })),
    );
  const blocksOf = (typed: string) => partOf({ cidrBlocks: listIn(rangesOf(typed)) });

  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Cluster",
    metadata: present({ name, namespace, labels: Object.keys(labels).length === 0 ? undefined : labels }),
    spec: present({
      clusterNetwork: partOf({
        pods: blocksOf(filled.pods),
        services: blocksOf(filled.services),
        serviceDomain: filled.serviceDomain,
      }),
      topology: {
        ...present({
          classRef:
            classRef &&
            present({ name: classRef.name, namespace: classRef.namespace === namespace ? "" : classRef.namespace }),
          version: version === "" ? "" : withV(version),
          controlPlane: replicas === undefined ? undefined : { replicas },
          workers: partOf({
            machineDeployments: workersOf("MachineDeployment"),
            machinePools: workersOf("MachinePool"),
          }),
        }),
        ...topologyVariablesOf(fields, filled.variableInputs),
      },
    }),
  } as ClusterBody;
}

/** What each field is called in "Still to fill in" and in the count of the refusals, in the order of the fields. */
export function labelsOf(filled: FilledCreation, fields: readonly VariableField[]): ReadonlyMap<FieldId, string> {
  const { labels, partOfWorker, partOfLabel } = CREATION_WORDS;

  return new Map<FieldId, string>([
    [FIELD.name, labels.name],
    [FIELD.namespace, labels.namespace],
    [FIELD.clusterClass, labels.clusterClass],
    [FIELD.version, labels.version],
    [FIELD.controlPlane, labels.controlPlane],
    ...filled.workers.flatMap(({ id, name }) =>
      (["name", "class", "replicas"] as const).map(
        (member) => [FIELD.worker(id, member), partOfWorker(member, name)] as const,
      ),
    ),
    ...fields.flatMap(({ name, members = [] }) => [
      [FIELD.variable(name), name] as const,
      ...members.map((member) => [FIELD.variable(name, member.name), `${name}.${member.name}`] as const),
    ]),
    [FIELD.labels, labels.addOns],
    ...filled.labels.flatMap(({ id, key }) =>
      (["key", "value"] as const).map((member) => [FIELD.label(id, member), partOfLabel(member, key)] as const),
    ),
    [FIELD.pods, labels.pods],
    [FIELD.services, labels.services],
    [FIELD.serviceDomain, labels.serviceDomain],
  ]);
}

/** The path of each field in the object, in the order of the fields ("Where a refusal goes"). */
export function fieldPathsOf(filled: FilledCreation, fields: readonly VariableField[]): readonly FieldPath[] {
  const topology = "spec.topology";

  return [
    { field: FIELD.name, paths: ["metadata.name"] },
    { field: FIELD.namespace, paths: ["metadata.namespace"] },
    { field: FIELD.clusterClass, paths: [`${topology}.classRef`] },
    { field: FIELD.version, paths: [`${topology}.version`] },
    { field: FIELD.controlPlane, paths: [`${topology}.controlPlane.replicas`] },
    ...WORKER_LISTS.flatMap(({ kind, list }) =>
      filled.workers
        .filter((row) => row.kind === kind)
        .flatMap(({ id, name }, index): FieldPath[] => {
          // The webhook writes the name, the schema the index (F15).
          const rows = [...(name === "" ? [] : [name]), String(index)].map(
            (key) => `${topology}.workers.${list}[${key}]`,
          );

          return [
            { field: FIELD.worker(id, "name"), paths: rows },
            { field: FIELD.worker(id, "class"), paths: rows.map((row) => `${row}.class`) },
            { field: FIELD.worker(id, "replicas"), paths: rows.map((row) => `${row}.replicas`) },
          ];
        }),
    ),
    ...fields.flatMap(({ name, members = [] }): FieldPath[] => [
      { field: FIELD.variable(name), paths: [variablePathOf(name)] },
      // One that takes JSON has one field, whatever its members.
      ...(filled.variableInputs.get(name)?.asJson === true ? [] : members).map((member) => ({
        field: FIELD.variable(name, member.name),
        paths: [variablePathOf(name, member.name)],
      })),
    ]),
    { field: FIELD.labels, paths: ["metadata.labels"] },
    { field: FIELD.pods, paths: ["spec.clusterNetwork.pods.cidrBlocks"] },
    { field: FIELD.services, paths: ["spec.clusterNetwork.services.cidrBlocks"] },
    { field: FIELD.serviceDomain, paths: ["spec.clusterNetwork.serviceDomain"] },
  ];
}

/** Whether a path is the beginning of another and ends there at a `.`, a `[` or its end. */
function beginsPath(path: string, whole: string): boolean {
  return whole.startsWith(path) && ["", ".", "["].includes(whole.charAt(path.length));
}

/** Each cause at the field with the longest path that begins its own ("Where a refusal goes"), in the order of the fields. */
export function placeCauses(causes: readonly RefusalCause[], paths: readonly FieldPath[]): PlacedCauses {
  const placed = causes.map(({ field: whole, message }) => {
    let place: { readonly field: FieldId; readonly length: number } | undefined;

    for (const { field, paths: each } of paths) {
      for (const path of each) {
        if (beginsPath(path, whole) && path.length > (place?.length ?? 0)) place = { field, length: path.length };
      }
    }
    return { field: place?.field, message };
  });
  const wordsAt = (wanted: FieldId | undefined) => [
    ...new Set(placed.filter(({ field }) => field === wanted).map(({ message }) => message)),
  ];

  return {
    atFields: new Map(
      paths.map(({ field }) => [field, wordsAt(field)] as const).filter(([, words]) => words.length > 0),
    ),
    others: wordsAt(undefined),
  };
}

/** The list over the buttons: how many fields hold a refusal and which, by `labelsOf`, then what has no field. */
export function refusalLinesOf(
  { atFields, others }: PlacedCauses,
  labels: ReadonlyMap<FieldId, string>,
): readonly string[] {
  const names = [...atFields.keys()].map((field) => labels.get(field) ?? field);
  const last = names.at(-1);

  if (last === undefined) return others;

  const list = names.length === 1 ? last : CREATION_WORDS.andLast(names.slice(0, -1).join(", "), last);

  return [CREATION_WORDS.valuesRefused(names.length, list), ...others];
}

/** "What happens then", with the numbers of the form; `isChecked` once the dry run passed. */
export function thenLinesOf(filled: FilledCreation, isChecked: boolean): readonly string[] {
  const { controlPlaneMachines, workerMachines, itsControlPlane, someWorkers } = CREATION_WORDS;
  const controlPlane = wholeNumberOf(filled.controlPlane);
  // One number that is left empty is one that the form does not know.
  const workers = filled.workers.reduce<number | undefined>((sum, { replicas }) => {
    const count = wholeNumberOf(replicas);

    return sum === undefined || count === undefined ? undefined : sum + count;
  }, 0);

  return [
    CREATION_WORDS.makes(
      controlPlane === undefined ? itsControlPlane : controlPlaneMachines(controlPlane),
      workers === undefined ? someWorkers : workerMachines(workers),
    ),
    ...(isChecked ? [CREATION_WORDS.checked] : []),
    CREATION_WORDS.onlyAfterwards,
  ];
}

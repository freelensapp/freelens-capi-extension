/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the views read of a ClusterClass beside its status, as plain data (SPEC-0012, "The model of a ClusterClass",
// "The details of a ClusterClass"): the template that a part of a class names, how the templates of the providers were
// read, and the sections of the details, the same in the drawer, in the panel and in the tree but for what counts
// Clusters (P7). A weight and a tone come from the status model alone (SPEC-0003, "How a view uses it"), and the names of
// the variables and of the patches, with the members beside them, from `variable-names.ts` alone (P1).

import { parseKubernetesVersion } from "../parsers/kubernetes-version";
import { checksOf, conditionsOf, triggerOf } from "../status/index";
import { classClustersCountOf, countedInEvery, countedWhere, countOfNoun, healthCounts, NAMED } from "./class-clusters";
import { compareVersions, conditionOf } from "./cluster-cells";
import { conditionViews, weightTone } from "./cluster-details";
import { triggerText } from "./health-check-forms";
import { fieldsOf, groupOf, listOf, nameOf, namespaceOf, textOf } from "./objects";
import { namespaceRead, refusalLine } from "./read-state";
import { failuresOf } from "./reference-sections";
import { classTemplateRuleOf } from "./references";
import { gatesOf, templateFieldsOf } from "./replica-sections";
import { classPatchNamesOf, classVariableNamesOf } from "./variable-names";
import { CLUSTER_CLASS_DETAIL_WORDS, CLUSTER_CLASS_WORDS, REPLICA_WORDS } from "./words";

import type { ConditionCheck, KubeObjectData, WeightedCondition } from "../status/index";
import type { Tone } from "./cluster-cells";
import type { ConditionView } from "./cluster-details";
import type { ClusterClassRow, KindObjects } from "./context";
import type { Fields } from "./objects";
import type { ReadFailure, ReadsState } from "./read-state";
import type { GateName, TemplateFields, TemplateKind } from "./replica-sections";
import type { ClassVariableName, DefinitionName, PatchSelector } from "./variable-names";

// The template of a part of a class: a reference, which names its version (fact 2), or the inline template that
// v1.15 puts beside it, with its kind and its version alone (fact 16). Nothing else of an inline template is read,
// whose content can be that of a KubeadmConfigTemplate (SPEC-0001, A3).
export type ClassTemplate =
  | { readonly form: "reference"; readonly kind: string; readonly name: string; readonly apiVersion: string }
  | { readonly form: "inline"; readonly kind: string; readonly apiVersion: string | undefined };

function written(value: unknown): string | undefined {
  const text = textOf(value);

  return text === "" ? undefined : text;
}

// The template of a part of a class, its infrastructure, its control plane, the Machines of its control plane, or the
// bootstrap or the infrastructure of a class of workers; undefined for a part that names none. The reference comes
// first, whose three fields the schema of the release requires.
export function classTemplateOf(part: unknown): ClassTemplate | undefined {
  const fields = fieldsOf(part);
  const reference = fieldsOf(fields?.templateRef);
  const [kind, name, apiVersion] = [written(reference?.kind), written(reference?.name), written(reference?.apiVersion)];

  if (kind !== undefined && name !== undefined && apiVersion !== undefined) {
    return { form: "reference", kind, name, apiVersion };
  }

  const inline = fieldsOf(fields?.template);
  const inlineKind = written(inline?.kind);

  return inlineKind === undefined
    ? undefined
    : { form: "inline", kind: inlineKind, apiVersion: written(inline?.apiVersion) };
}

// The classes of workers of a class: those of the MachineDeployments, then those of the MachinePools, in the order of
// the spec.
function workerClassesOf(spec: Fields | undefined): { readonly of: WorkerClassView["of"]; readonly fields: Fields }[] {
  const workers = fieldsOf(spec?.workers);
  const classesOf = (of: WorkerClassView["of"], list: unknown) =>
    listOf(list).flatMap((each) => {
      const fields = fieldsOf(each);

      return fields === undefined ? [] : [{ of, fields }];
    });

  return [
    ...classesOf("MachineDeployment", workers?.machineDeployments),
    ...classesOf("MachinePool", workers?.machinePools),
  ];
}

function remediationOf(part: Fields | undefined): ClassTemplate | undefined {
  return classTemplateOf(fieldsOf(part?.healthCheck)?.remediation);
}

// The templates that a class names, undefined for a part that names none: that of its infrastructure, that of its
// control plane and that of the Machines of it, then those of each class of workers; and, when asked, those of the
// remediation of its health checks, which the search of the list leaves out (P5).
export function classTemplatesOf(clusterClass: KubeObjectData, remediation: boolean): (ClassTemplate | undefined)[] {
  const spec = fieldsOf(clusterClass.spec);
  const controlPlane = fieldsOf(spec?.controlPlane);
  const classes = workerClassesOf(spec).map(({ fields }) => fields);

  return [
    classTemplateOf(spec?.infrastructure),
    classTemplateOf(controlPlane),
    classTemplateOf(controlPlane?.machineInfrastructure),
    ...classes.flatMap((each) => [classTemplateOf(each.bootstrap), classTemplateOf(each.infrastructure)]),
    ...(remediation ? [controlPlane, ...classes].map(remediationOf) : []),
  ];
}

// The reads of the templates (P13)

export type ClassTemplateReference = Extract<ClassTemplate, { readonly form: "reference" }>;

// The objects of a kind of template at one version; `served` is false when the host has no API for that version.
export interface ClassTemplateObjects {
  readonly kind: string;
  readonly apiVersion: string;
  readonly served: boolean;
  readonly resource: string;
  readonly objects: KindObjects;
}

// The key of a kind of template: its group, its version and its kind.
export function classTemplateKey(apiVersion: string, kind: string): string {
  return `${apiVersion}/${kind}`;
}

// The references of a class to the templates of the providers, one for each key, which its page and its own reads list.
// A kind of Cluster API is none of them (P8), and an inline template names no object.
export function providerTemplatesOf(clusterClass: KubeObjectData): ClassTemplateReference[] {
  const byKey = new Map<string, ClassTemplateReference>();

  for (const template of classTemplatesOf(clusterClass, true)) {
    if (template?.form !== "reference") continue;
    if (classTemplateRuleOf(template.apiVersion, template.kind) !== "provider") continue;

    const key = classTemplateKey(template.apiVersion, template.kind);

    if (!byKey.has(key)) byKey.set(key, template);
  }
  return [...byKey.values()];
}

// How the target of a reference was read, in the namespace of the class.
export type ClassTemplateRead =
  | { readonly state: "found"; readonly object: KubeObjectData }
  | { readonly state: "pending" }
  // With every line that says why, the message of each answer among them, and the answers themselves.
  | { readonly state: "unread"; readonly why: readonly string[]; readonly failures: readonly ReadFailure[] };

export function classTemplateReadOf(
  reads: ReadsState,
  templates: ReadonlyMap<string, ClassTemplateObjects>,
  namespace: string,
  { apiVersion, kind, name }: ClassTemplateReference,
): ClassTemplateRead {
  const read = templates.get(classTemplateKey(apiVersion, kind));
  const key = read?.objects.key;

  // The host registers an API for each version that the cluster serves of a kind (P13).
  if (read === undefined || !read.served || key === undefined) {
    return { state: "unread", why: [CLUSTER_CLASS_DETAIL_WORDS.noApi(apiVersion)], failures: [] };
  }

  const inNamespace = namespaceRead(reads, key, namespace);

  if (inNamespace.state === "held") {
    const failures = failuresOf(reads, key, namespace);

    return {
      state: "unread",
      why: [
        REPLICA_WORDS.notRead,
        ...failures.map((failure) => failure.message),
        ...refusalLine({ resource: read.resource, group: groupOf(apiVersion) }, failures),
      ],
      failures,
    };
  }
  if (inNamespace.state !== "read") return { state: "pending" };

  const object = read.objects.items.find((item) => namespaceOf(item) === namespace && nameOf(item) === name);

  return object === undefined
    ? { state: "unread", why: [CLUSTER_CLASS_WORDS.notFoundIn(namespace)], failures: [] }
    : { state: "found", object };
}

// The sections

// A cell or a row: its text, and the lines of its tooltip.
export interface TextWithNote {
  readonly text: string;
  readonly tooltip: readonly string[];
}

// A reason of `TopologyReconciled` that is not reconciled, with its Clusters when it weighs as an issue.
export interface TopologyReason {
  readonly reason: string;
  readonly count: number;
  readonly tone: Tone;
  readonly clusters: readonly { readonly namespace: string; readonly name: string }[];
  readonly more: number;
}

export interface ClassClustersSection {
  readonly state: "pending" | "not-read" | "none" | "counted";
  // Why the Clusters were not read.
  readonly why: readonly string[];
  // The count, in the words of the button, or the words that no Cluster uses the class; the counts by health, undefined
  // while one of them waits.
  readonly count: string;
  // Whether the read is not whole, so that every number made of these Clusters is a least one.
  readonly atLeast: boolean;
  readonly health: string | undefined;
  readonly label: string | undefined;
  readonly versionsAsked: readonly { readonly version: string; readonly count: number }[];
  readonly topology: {
    readonly reconciled: number;
    readonly not: number;
    readonly reasons: readonly TopologyReason[];
    readonly unknown: number;
  };
  // Where it was counted, and what the count leaves out.
  readonly where: readonly string[];
  // The line, of `where` or of `why`, that names the first three namespaces alone, with every one for its tooltip (P4).
  readonly namespaces: { readonly line: string; readonly every: string } | undefined;
}

export interface NamedTemplate {
  readonly template: ClassTemplate | undefined;
  readonly nameTemplate: string | undefined;
}

export interface ClassHealthCheck {
  readonly nodeStartupTimeoutSeconds: number | undefined;
  // Each condition that it looks for, whose text takes the forms of a health check (SPEC-0013, P7).
  readonly nodeConditions: readonly ConditionCheck[];
  readonly machineConditions: readonly ConditionCheck[];
  // The expressions that v1.15 adds to a check, which can stand in the place of the two lists.
  readonly expressions: number;
  // The trigger in the forms of a health check (SPEC-0013, P7), a percentage of no count of targets, since a class has
  // none; undefined while it is unset.
  readonly trigger: string | undefined;
  readonly maxInFlight: string | undefined;
  readonly remediation: ClassTemplate | undefined;
}

export interface ControlPlaneClassView extends NamedTemplate {
  readonly machines: ClassTemplate | undefined;
  readonly kind: TemplateKind;
  readonly fields: TemplateFields;
  readonly healthCheck: ClassHealthCheck | undefined;
}

export interface WorkerClassView {
  readonly of: "MachineDeployment" | "MachinePool";
  readonly name: string;
  readonly kind: TemplateKind;
  readonly bootstrap: ClassTemplate | undefined;
  readonly infrastructure: ClassTemplate | undefined;
  readonly fields: TemplateFields;
  readonly failureDomains: readonly string[];
  readonly nameTemplate: string | undefined;
  readonly deletionOrder: string | undefined;
  readonly strategy: TextWithNote | undefined;
  readonly healthCheck: ClassHealthCheck | undefined;
  // Undefined while the Clusters load.
  readonly usedBy: TextWithNote | undefined;
}

export interface ClassVariableRow {
  readonly name: string;
  readonly required: TextWithNote;
  readonly type: TextWithNote;
  readonly definedBy: TextWithNote;
  readonly conflict: TextWithNote;
}

// The rows of the table of the Variables under one heading; none for the names that the spec defines.
export interface ClassVariableGroup {
  readonly heading: string | undefined;
  readonly note: string | undefined;
  readonly rows: readonly ClassVariableRow[];
}

// A line of Applies to, its `apiVersion` apart, which leaves the line when the drawer is narrow (P16).
export interface AppliesToLine {
  readonly kind: string;
  readonly apiVersion: string | undefined;
  // The parts that the selector matches.
  readonly parts: readonly string[];
  // The whole line, then what a pattern matches.
  readonly tooltip: readonly string[];
}

export interface ClassPatchRow {
  readonly name: string;
  readonly form: TextWithNote;
  readonly enabled: TextWithNote;
  // The first five lines and how many more, or N/A with why.
  readonly appliesTo:
    | { readonly lines: readonly AppliesToLine[]; readonly more: number; readonly tooltip: readonly string[] }
    | TextWithNote;
}

// The columns of the two tables, and what gives way when the drawer is narrow, first to last (P16).
export const VARIABLE_COLUMNS = [
  { id: "name", title: CLUSTER_CLASS_DETAIL_WORDS.name },
  { id: "required", title: CLUSTER_CLASS_DETAIL_WORDS.required },
  { id: "type", title: CLUSTER_CLASS_DETAIL_WORDS.type },
  { id: "defined-by", title: CLUSTER_CLASS_DETAIL_WORDS.definedBy },
  { id: "conflict", title: CLUSTER_CLASS_DETAIL_WORDS.conflict },
] as const;
export const VARIABLES_GIVE_WAY = ["defined-by", "name"] as const;

export const PATCH_COLUMNS = [
  { id: "name", title: CLUSTER_CLASS_DETAIL_WORDS.name },
  { id: "form", title: CLUSTER_CLASS_DETAIL_WORDS.form },
  { id: "enabled", title: CLUSTER_CLASS_DETAIL_WORDS.enabled },
  { id: "applies-to", title: CLUSTER_CLASS_DETAIL_WORDS.appliesTo },
] as const;
// The version leaves its line, then the lines wrap, the names of the classes with them, then the name of the patch is
// cut ("Notes and deviations").
export const PATCHES_GIVE_WAY = ["applies-to-version", "applies-to-lines", "name"] as const;

// The sections of the details of a class beside its Status, each undefined or empty when it has nothing to show (P7).
export interface ClusterClassDetails {
  readonly clusters: ClassClustersSection;
  readonly versions: {
    readonly allowed: readonly string[];
    readonly noList: string | undefined;
    readonly planFrom: string | undefined;
  };
  readonly infrastructure: NamedTemplate | undefined;
  readonly controlPlane: ControlPlaneClassView | undefined;
  readonly workers: readonly WorkerClassView[];
  readonly availabilityGates: readonly GateName[];
  readonly variableGroups: readonly ClassVariableGroup[];
  readonly patchRows: readonly ClassPatchRow[];
  readonly conditions: readonly ConditionView[] | undefined;
}

const words = CLUSTER_CLASS_DETAIL_WORDS;

function said(text: string, ...tooltip: readonly string[]): TextWithNote {
  return { text, tooltip };
}

// A value that is missing, with why.
function missing(why: string): TextWithNote {
  return said("N/A", why);
}

// How many of a list have each value, in the order in which they come.
function tallyOf(list: readonly string[]): ReadonlyMap<string, number> {
  const tally = new Map<string, number>();

  for (const each of list) tally.set(each, (tally.get(each) ?? 0) + 1);
  return tally;
}

// Clusters ("The details of a ClusterClass", 3)

// Each version that the Clusters ask with how many ask it, the highest first, then those that the parser of SPEC-0003
// does not know, and last the Clusters that name none.
function versionsAskedOf(row: ClusterClassRow): ClassClustersSection["versionsAsked"] {
  const asked = row.clusters.map(({ cluster }) => written(fieldsOf(fieldsOf(cluster.spec)?.topology)?.version));
  const isKnown = (version: string) => parseKubernetesVersion(version).state === "known";
  const named = asked.filter((version) => version !== undefined);
  const none = asked.length - named.length;

  return [
    ...[...tallyOf(named)]
      .sort(([one], [other]) =>
        isKnown(one) && isKnown(other) ? compareVersions(other, one) : compareVersions(one, other),
      )
      .map(([version, count]) => ({ version, count })),
    ...(none === 0 ? [] : [{ version: words.noVersionAsked, count: none }]),
  ];
}

// The Clusters by their `TopologyReconciled`, by the weight that the model gives it: reconciled for Ok, not for an issue
// or an activity, and Unknown for every other, a condition that is not written and one that is `False` for a reason that
// the release does not define among them (SPEC-0003, P22). The Clusters of a reason that weighs as an issue are named, but
// in the tree, whose one Cluster is that of the tree (P7).
function topologyOf(row: ClusterClassRow, inTree: boolean, now: number): ClassClustersSection["topology"] {
  const byReason = new Map<
    string,
    { weight: WeightedCondition["weight"]; clusters: { namespace: string; name: string }[] }
  >();
  let [reconciled, unknown] = [0, 0];

  for (const { cluster } of row.clusters) {
    const condition = conditionOf(conditionsOf(cluster, { now, clusterClass: row.clusterClass }), "TopologyReconciled");

    if (condition?.weight === "Ok") {
      reconciled++;
    } else if (condition?.weight === "Issue" || condition?.weight === "Activity") {
      const reason = condition.reason ?? "N/A";
      const found = byReason.get(reason) ?? { weight: condition.weight, clusters: [] };

      found.clusters.push({ namespace: namespaceOf(cluster) ?? "", name: nameOf(cluster) ?? "" });
      byReason.set(reason, found);
    } else {
      unknown++;
    }
  }

  const reasons = [...byReason]
    .sort(
      ([one, { weight, clusters }], [other, { weight: otherWeight, clusters: otherClusters }]) =>
        Number(otherWeight === "Issue") - Number(weight === "Issue") ||
        otherClusters.length - clusters.length ||
        one.localeCompare(other),
    )
    .map(([reason, { weight, clusters }]) => {
      const named = weight === "Issue" && !inTree;

      return {
        reason,
        count: clusters.length,
        tone: weightTone(weight),
        clusters: named ? clusters.slice(0, NAMED) : [],
        more: named ? Math.max(clusters.length - NAMED, 0) : 0,
      };
    });

  return { reconciled, not: reasons.reduce((sum, { count }) => sum + count, 0), reasons, unknown };
}

function clustersSection(row: ClusterClassRow, countedIn: "reads" | "tree", now: number): ClassClustersSection {
  const inTree = countedIn === "tree";
  const inTreeAlone = [words.countedInTree, words.countedOnPage];
  // The tree counts the one Cluster that it is of, however the Clusters of its namespace were read (P7).
  const counted = inTree
    ? row.clusters.length === 0
      ? ({ state: "none", where: inTreeAlone } as const)
      : ({ state: "counted", atLeast: false, label: undefined, where: inTreeAlone } as const)
    : classClustersCountOf(row);
  const every = inTree ? undefined : countedInEvery(row.clustersRead);
  const nothing: ClassClustersSection = {
    state: counted.state,
    why: [],
    count: "",
    atLeast: false,
    health: undefined,
    label: undefined,
    versionsAsked: [],
    topology: { reconciled: 0, not: 0, reasons: [], unknown: 0 },
    where: [],
    namespaces: every === undefined ? undefined : { line: countedWhere(row.clustersRead)[0], every },
  };

  switch (counted.state) {
    case "pending":
      return nothing;
    case "not-read":
      return { ...nothing, why: counted.why };
    case "none":
      return { ...nothing, count: CLUSTER_CLASS_WORDS.noCluster, where: counted.where };
    case "counted":
      return {
        ...nothing,
        count: `${counted.atLeast ? "at least " : ""}${countOfNoun(row.clusters.length, "Cluster", "Clusters")}`,
        atLeast: counted.atLeast,
        health: healthCounts(row),
        label: counted.label,
        versionsAsked: versionsAskedOf(row),
        topology: topologyOf(row, inTree, now),
        where: counted.where,
      };
  }
}

// Kubernetes versions ("The details of a ClusterClass", 4)

function versionsSection(spec: Fields | undefined): ClusterClassDetails["versions"] {
  const allowed = listOf(spec?.kubernetesVersions).flatMap((version) => written(version) ?? []);
  const planFrom = written(fieldsOf(fieldsOf(spec?.upgrade)?.external)?.generateUpgradePlanExtension);

  return {
    allowed,
    noList:
      allowed.length > 0 ? undefined : planFrom === undefined ? words.noVersionList : words.noVersionListExtension,
    planFrom,
  };
}

// Infrastructure, Control plane and Workers ("The details of a ClusterClass", 5 to 7)

// The template of the name of the object that a part of a class makes, never of its Machines (fact 3).
function nameTemplateOf(part: Fields | undefined): string | undefined {
  return written(fieldsOf(part?.naming)?.template);
}

// A number or a percentage, as written.
function amountOf(value: unknown): string | undefined {
  return typeof value === "number" ? String(value) : written(value);
}

// What the check looks for is read as that of a MachineHealthCheck, by `checksOf` of the status model alone (SPEC-0013,
// P5): an entry that the model cannot read is in no count.
function classHealthCheckOf(part: Fields | undefined): ClassHealthCheck | undefined {
  const healthCheck = fieldsOf(part?.healthCheck);

  if (healthCheck === undefined) return undefined;

  const checks = checksOf(healthCheck);
  const remediation = fieldsOf(healthCheck.remediation);
  const trigger = triggerOf(fieldsOf(remediation?.triggerIf), undefined);

  return {
    nodeStartupTimeoutSeconds: checks.startupSeconds,
    nodeConditions: checks.nodeConditions,
    machineConditions: checks.machineConditions,
    expressions: checks.expressions,
    trigger: trigger.form === "percentage" && !trigger.set ? undefined : triggerText(trigger, undefined),
    maxInFlight: amountOf(remediation?.maxInFlight),
    remediation: remediationOf(part),
  };
}

// The fields that a part of a class sets for its Machines, which it holds beside their metadata (P10).
function machineFieldsOf(part: Fields): TemplateFields {
  return templateFieldsOf({ metadata: part.metadata, spec: part });
}

function infrastructureSection(spec: Fields | undefined): NamedTemplate | undefined {
  const part = fieldsOf(spec?.infrastructure);
  const [template, nameTemplate] = [classTemplateOf(part), nameTemplateOf(part)];

  return template === undefined && nameTemplate === undefined ? undefined : { template, nameTemplate };
}

function controlPlaneSection(spec: Fields | undefined): ControlPlaneClassView | undefined {
  const part = fieldsOf(spec?.controlPlane);

  if (part === undefined || Object.keys(part).length === 0) return undefined;
  return {
    template: classTemplateOf(part),
    nameTemplate: nameTemplateOf(part),
    machines: classTemplateOf(part.machineInfrastructure),
    kind: "ControlPlaneClass",
    fields: machineFieldsOf(part),
    healthCheck: classHealthCheckOf(part),
  };
}

// The strategy of a rollout, in the words that SPEC-0009, P9 gives the row, with the limits that are written alone: an
// unset field of a class decides nothing. How the controller resolves a percentage is said where a limit is written.
function strategyOf(part: Fields): TextWithNote | undefined {
  const strategy = fieldsOf(fieldsOf(part.rollout)?.strategy);
  const type = written(strategy?.type);
  const limits = fieldsOf(strategy?.rollingUpdate);

  if (type === undefined) return undefined;
  if (type === "OnDelete") return said(type, words.onDelete);

  const limit = (word: string, amount: string | undefined) => (amount === undefined ? [] : [`${word} ${amount}`]);
  const given = [
    ...limit(words.maxSurge, amountOf(limits?.maxSurge)),
    ...limit(words.maxUnavailable, amountOf(limits?.maxUnavailable)),
  ];

  return said([type, ...given].join(", "), ...(given.length === 0 ? [] : [words.rollingUpdateNote]));
}

// How many entries of the topologies of the Clusters counted name a class of workers, and of how many Clusters: at least
// that many when some namespaces are held back, and "Not read." where such a read found none, never a 0 (Partial).
function usedByOf(
  row: ClusterClassRow,
  clusters: ClassClustersSection,
  of: WorkerClassView["of"],
  name: string | undefined,
): TextWithNote | undefined {
  if (clusters.state === "pending") return undefined;
  if (clusters.state === "not-read") return said(REPLICA_WORDS.notRead, ...clusters.why);

  const counts = row.clusters
    .map(({ cluster }) => {
      const workers = fieldsOf(fieldsOf(fieldsOf(cluster.spec)?.topology)?.workers);
      const entries = listOf(of === "MachineDeployment" ? workers?.machineDeployments : workers?.machinePools);

      return entries.filter((entry) => name !== undefined && fieldsOf(entry)?.class === name).length;
    })
    .filter((count) => count > 0);
  const entries = counts.reduce((sum, count) => sum + count, 0);

  if (entries === 0) {
    return clusters.atLeast
      ? said(REPLICA_WORDS.notRead, words.noClusterRead, ...clusters.where)
      : said(words.noClusterRead, ...clusters.where);
  }
  return said(
    `${clusters.atLeast ? "at least " : ""}${countOfNoun(entries, of, `${of}s`)} of ${countOfNoun(counts.length, "Cluster", "Clusters")}`,
    ...clusters.where,
  );
}

function workerSection(
  row: ClusterClassRow,
  clusters: ClassClustersSection,
  { of, fields: part }: { readonly of: WorkerClassView["of"]; readonly fields: Fields },
): WorkerClassView {
  const ofDeployments = of === "MachineDeployment";
  const name = written(part.class);

  return {
    of,
    name: name ?? "N/A",
    kind: ofDeployments ? "MachineDeploymentClass" : "MachinePoolClass",
    bootstrap: classTemplateOf(part.bootstrap),
    infrastructure: classTemplateOf(part.infrastructure),
    fields: machineFieldsOf(part),
    failureDomains: listOf(part.failureDomains).flatMap((domain) => written(domain) ?? []),
    nameTemplate: nameTemplateOf(part),
    // The type of a class of MachinePools has none of the three (fact 3).
    deletionOrder: ofDeployments ? written(fieldsOf(part.deletion)?.order) : undefined,
    strategy: ofDeployments ? strategyOf(part) : undefined,
    healthCheck: ofDeployments ? classHealthCheckOf(part) : undefined,
    usedBy: usedByOf(row, clusters, of, name),
  };
}

// Variables ("The details of a ClusterClass", 9; P1, P16)

function sourceOf({ from }: DefinitionName): string {
  return from === CLUSTER_CLASS_WORDS.inline ? from : words.fromPatch(from);
}

// What the definitions of a name of the status alone say of one member: each value once, with the sources of its
// definitions when they differ.
function byDefinition(
  definitions: readonly DefinitionName[],
  textOfOne: (definition: DefinitionName) => string | undefined,
  why: string,
): TextWithNote {
  const sources = new Map<string | undefined, string[]>();

  for (const definition of definitions) {
    const text = textOfOne(definition);

    sources.set(text, [...(sources.get(text) ?? []), sourceOf(definition)]);
  }

  const values = [...sources].map(([text, from]) =>
    sources.size === 1 ? (text ?? "N/A") : `${text ?? "N/A"} (${from.join(", ")})`,
  );

  if (values.length === 0) return missing(why);
  return said(values.join(", "), ...(sources.has(undefined) ? [why] : []));
}

function requiredText({ required }: Pick<DefinitionName, "required">): string | undefined {
  return required === undefined ? undefined : required ? "Yes" : "No";
}

function variableRow(variable: ClassVariableName): ClassVariableRow {
  const { name, inSpec, conflict, from, type } = variable;
  const required = requiredText(variable);
  const sources = from.map(sourceOf).join(", ");

  return {
    name,
    required: !inSpec
      ? byDefinition(from, requiredText, words.notWritten)
      : required === undefined
        ? missing(words.notWritten)
        : said(required),
    type: !inSpec
      ? byDefinition(from, (definition) => definition.type, words.noType)
      : type === undefined
        ? missing(words.noType)
        : said(type),
    definedBy:
      conflict === undefined
        ? missing(words.noStatusEntry)
        : sources === ""
          ? missing(words.notWritten)
          : said(sources, sources),
    conflict:
      conflict === undefined
        ? missing(words.noStatusEntry)
        : conflict
          ? said(words.conflict, words.conflictNote)
          : said("No"),
  };
}

// The names that the spec defines, then those of the status alone, under "Discovered" only while the status is the one
// that the last discovery wrote: `VariablesReady` is `True` and the model gives the class no mark Older generation. Else
// under a heading that names no cause, since the view cannot tell a conflict from a call that failed (P1).
function variableGroupsOf({ clusterClass, conditions, status }: ClusterClassRow): ClassVariableGroup[] {
  const names = classVariableNamesOf(clusterClass);
  const ready = conditionOf(conditions, "VariablesReady")?.status === "True";
  const discovered = ready && !status.freshness.some(({ cause }) => cause === "Older generation");

  return [
    { heading: undefined, note: undefined, rows: names.filter(({ inSpec }) => inSpec).map(variableRow) },
    {
      heading: discovered ? words.discovered : words.inStatusAlone,
      note: discovered ? undefined : words.inStatusAloneNote,
      rows: names.filter(({ inSpec }) => !inSpec).map(variableRow),
    },
  ].filter(({ rows }) => rows.length > 0);
}

// Patches ("The details of a ClusterClass", 10; P1, P16)

// How many definitions of a patch the cell says before it counts the rest.
const APPLIES_TO_LINES = 5;

function appliesToLine(selector: PatchSelector): AppliesToLine {
  const { apiVersion, controlPlane, infrastructureCluster, machineDeploymentClasses, machinePoolClasses } = selector;
  const kind = selector.kind ?? "N/A";
  const ofClasses = (names: readonly string[], text: (names: string) => string) =>
    names.length === 0 ? [] : [text(names.join(", "))];
  const parts = [
    ...(controlPlane ? [words.controlPlanePart] : []),
    ...(infrastructureCluster ? [words.infrastructureClusterPart] : []),
    ...ofClasses(machineDeploymentClasses, words.machineDeploymentClasses),
    ...ofClasses(machinePoolClasses, words.machinePoolClasses),
  ];
  const hasPattern = [...machineDeploymentClasses, ...machinePoolClasses].some((name) => name.includes("*"));
  const whole = `${kind}${apiVersion === undefined ? "" : ` (${apiVersion})`}`;

  return {
    kind,
    apiVersion,
    parts,
    tooltip: [parts.length === 0 ? whole : `${whole}: ${parts.join("; ")}`, ...(hasPattern ? [words.patternNote] : [])],
  };
}

function patchRowsOf(clusterClass: KubeObjectData): ClassPatchRow[] {
  return classPatchNamesOf(clusterClass).map(({ name, conditional, form, selectors }) => {
    const lines = selectors.map(appliesToLine);

    return {
      name,
      form:
        form === undefined
          ? missing(words.noForm)
          : said(form === "inline" ? CLUSTER_CLASS_WORDS.inline : words.external),
      enabled: conditional ? said(words.conditional, words.conditionalNote) : said(words.always),
      appliesTo:
        form === "inline"
          ? {
              lines: lines.slice(0, APPLIES_TO_LINES),
              more: Math.max(lines.length - APPLIES_TO_LINES, 0),
              // Every line, then what a pattern matches, once.
              tooltip: [
                ...lines.map(({ tooltip }) => tooltip[0]),
                ...new Set(lines.flatMap(({ tooltip }) => tooltip.slice(1))),
              ],
            }
          : missing(form === "external" ? words.externalNote : words.noForm),
    };
  });
}

// The details of a class from its row, whose Clusters are those that the caller counted: those of the namespaces read,
// or the one of a tree (P7); at the time at which the row was evaluated.
export function clusterClassDetailsOf(
  row: ClusterClassRow,
  countedIn: "reads" | "tree",
  now: number,
): ClusterClassDetails {
  const { clusterClass } = row;
  const spec = fieldsOf(clusterClass.spec);
  const clusters = clustersSection(row, countedIn, now);

  return {
    clusters,
    versions: versionsSection(spec),
    infrastructure: infrastructureSection(spec),
    controlPlane: controlPlaneSection(spec),
    workers: workerClassesOf(spec).map((each) => workerSection(row, clusters, each)),
    availabilityGates: gatesOf(spec?.availabilityGates),
    variableGroups: variableGroupsOf(row),
    patchRows: patchRowsOf(clusterClass),
    conditions: conditionViews(row.conditions),
  };
}

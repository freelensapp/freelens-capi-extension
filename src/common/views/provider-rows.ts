/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The rows of the providers, and their words, for every view that lists them (SPEC-0016, P1; SPEC-0006, P10): one row for
// each provider that one of these names, by its manifest label (C2):
//
// - a definition of the store of definitions of the host that carries the label `cluster.x-k8s.io/provider`, by its
//   value (C1), with its kind, its group, its served and its storage versions and its contract labels, read by the
//   parser of SPEC-0003 (R1.16, R1.17, R7.18);
// - a `Provider` of the inventory of `clusterctl`, by its name, the manifest label of its provider (C2; R3.19), with its
//   version, its type and its namespace (SPEC-0016, P1);
// - an object of a kind of the Cluster API Operator, by the label that its kind and its name make, as the model finds
//   it (SPEC-0003, P24), with its `status.installedVersion` (R2.88);
// - a Deployment that carries the label of a provider, by its value (C1, C5), with its name and its namespace.
//
// The rows come in the order of the types of `clusterctl`, core, bootstrap, control plane, infrastructure, IPAM, runtime
// extension, add-on (C2), a type not known last, then by their labels. The column Controller is the availability that
// `controllers` gives the model in every view, from the same read of the providers (P20), so that a view of the
// providers and the marks never disagree. A provider serves: for the core, every Cluster; for a provider of control
// planes, the Clusters whose `spec.controlPlaneRef` names a kind of its definitions, by group and kind; for one of
// infrastructure, those whose `spec.infrastructureRef` does; for one of bootstrap, those with a Machine whose
// `spec.bootstrap.configRef` does; for a provider of a type not known, none. The functions read plain data, the objects
// of the read of the providers and of the context, and never a store.

import { CONTRACT_LABELS } from "../parsers/contract-label";
import { conditionsOf, statusOf } from "../status/index";
import { countOf, fieldsOf, labelOf, listOf, nameOf, namespaceOf, textOf } from "./objects";
import { operatorSettingsOf } from "./operator-settings";
import { heldMessage, oneMessage, PROVIDER_LABEL, providersReadEnded, resourcesOf } from "./providers";
import { readOnceWords, TIME } from "./read-state";
import { PROVIDER_DETAILS_WORDS, PROVIDER_WORDS } from "./words";

import type { ContractVersion } from "../parsers/contract-label";
import type { ConditionsResult, ControllerAvailability, KubeObjectData, ObjectStatus } from "../status/index";
import type { OperatorSetting } from "./operator-settings";
import type { ProviderSource, ProvidersObjects } from "./providers";

// The types of the providers, in the order of `clusterctl` (C2; R2.87).
export const PROVIDER_TYPES = [
  "CoreProvider",
  "BootstrapProvider",
  "ControlPlaneProvider",
  "InfrastructureProvider",
  "IPAMProvider",
  "RuntimeExtensionProvider",
  "AddonProvider",
] as const;

export type ProviderType = (typeof PROVIDER_TYPES)[number];

// The prefix of the manifest label of each type but the core, whose label is its name alone (C2).
const LABEL_PREFIXES: readonly (readonly [ProviderType, string])[] = [
  ["BootstrapProvider", "bootstrap-"],
  ["ControlPlaneProvider", "control-plane-"],
  ["InfrastructureProvider", "infrastructure-"],
  ["IPAMProvider", "ipam-"],
  ["RuntimeExtensionProvider", "runtime-extension-"],
  ["AddonProvider", "addon-"],
];

function isProviderType(value: string | undefined): value is ProviderType {
  return value !== undefined && (PROVIDER_TYPES as readonly string[]).includes(value);
}

// The label of the core, its name alone (C2).
const CORE_LABEL = "cluster-api";

// The type that a manifest label says: that of its prefix, the core for `cluster-api`; not known for a label with no
// prefix of a type, which `clusterctl` gives no provider but the core (C2).
export function typeOfLabel(label: string): ProviderType | undefined {
  if (label === CORE_LABEL) return "CoreProvider";
  return LABEL_PREFIXES.find(([, prefix]) => label.startsWith(prefix))?.[0];
}

// The manifest label of an object of the operator, from its kind and its name (SPEC-0003, P24).
function operatorLabelOf(object: KubeObjectData): string | undefined {
  const kind = textOf(object.kind);
  const name = nameOf(object);

  if (!isProviderType(kind) || name === undefined) return undefined;
  return kind === "CoreProvider" ? name : `${LABEL_PREFIXES.find(([type]) => type === kind)?.[1] ?? ""}${name}`;
}

// Every contract that the labels of a definition declare, `v1beta2` and `v1beta1`, newest first, each label with a
// value, as the parser of SPEC-0003 names them (R1.16, R1.17); the parser gives the newest alone, for the version of a
// reference, while the column Contract shows every one (P10).
export function contractsDeclared(labels: unknown): ContractVersion[] {
  const fields = fieldsOf(labels);

  return (["v1beta2", "v1beta1"] as const).filter((contract) => {
    const value = fields?.[CONTRACT_LABELS[contract]];

    return typeof value === "string" && value !== "";
  });
}

// A kind of a provider, from its definition: its group, its served versions and its storage version, and the contracts
// that its labels declare.
export interface ProviderKind {
  readonly kind: string;
  readonly group: string;
  readonly served: readonly string[];
  readonly storage: string | undefined;
  readonly contracts: readonly ContractVersion[];
}

function providerKindOf(definition: KubeObjectData): ProviderKind | undefined {
  const spec = fieldsOf(definition.spec);
  const kind = textOf(fieldsOf(spec?.names)?.kind);
  const group = textOf(spec?.group);

  if (kind === undefined || group === undefined) return undefined;

  const versions = listOf(spec?.versions).map((version) => fieldsOf(version));

  return {
    kind,
    group,
    served: versions.flatMap((version) => (version?.served === true ? [textOf(version.name) ?? ""] : [])),
    storage: textOf(versions.find((version) => version?.storage === true)?.name),
    contracts: contractsDeclared(fieldsOf(definition.metadata)?.labels),
  };
}

// The definitions as a view reads them: those of the store of definitions of the host, or the reason why they
// could not be listed, a refusal of `list` on `customresourcedefinitions` among them (P10, P15).
export type ProviderDefinitions =
  { readonly state: "read"; readonly items: readonly KubeObjectData[] } | { readonly state: "not-listed" };

// What an object of the operator says of the version of its provider (SPEC-0016, P2): the one installed, its
// `status.installedVersion`, none while nothing is installed; and the one wanted, its `spec.version`, given only while it
// differs from the one installed or while none is installed.
export interface OperatorVersion {
  readonly installed: string | undefined;
  readonly wanted: string | undefined;
}

// Why no object gives the version of a provider (SPEC-0006, P10, P15): nothing that was read names it, or an entry of
// the inventory does and has no version; the cluster does not serve the inventory, or the Clusters at v1beta2; a source
// that could give it was not read yet; or one held back, or read in some namespaces alone, by its noun, with the
// namespaces read and the permission that covers the rest, never that no object names it.
export type ProviderVersionWhy =
  | {
      readonly state: "na";
      readonly why: "no-object" | "no-version" | "inventory-not-served" | "clusters-not-served" | "not-read-yet";
    }
  | {
      readonly state: "na";
      readonly why: "not-read";
      readonly sources: readonly string[];
      // For a refusal, the permission over the whole cluster.
      readonly permission: string | undefined;
    }
  | {
      readonly state: "na";
      readonly why: "not-covered";
      readonly sources: readonly string[];
      readonly namespaces: readonly string[];
      readonly permission: string;
    };

// The version of a provider (SPEC-0016, P2): from its objects of the operator, each distinct value in the order of the
// namespaces, with the other versions that entries of the inventory have; from the entries alone, each distinct version
// in the same order; else N/A with why.
export type ProviderVersion =
  | {
      readonly state: "operator";
      readonly values: readonly OperatorVersion[];
      readonly inventory: readonly string[];
    }
  | { readonly state: "inventory"; readonly versions: readonly string[] }
  | ProviderVersionWhy;

// The kinds of a provider, N/A with why where the definitions could not be listed or none carries its label.
export type ProviderKinds =
  | { readonly state: "known"; readonly kinds: readonly ProviderKind[] }
  | { readonly state: "na"; readonly why: "not-listed" | "no-definition" };

// The column Controller: the spinner while `controllers` is not given yet; the availability that it gives the model,
// Available or Not available; or "Not known", always with why (P10): nothing that was read names it, over the whole
// cluster; a source of the read held back; a Deployment of its label that writes no `Available`, or a status of it
// other than `True` and `False`, given with it; with no Deployment of its label read, its object of the operator that
// writes no `Ready`, or a status of it other than `True` and `False`, or objects of the operator of its label that do
// not agree; the read did not cover the whole cluster, with the namespaces that it covered and the permission that
// covers the rest; or the cluster does not serve the Clusters at v1beta2, where the providers are not read (P15).
export type ProviderController =
  | { readonly state: "pending" }
  | { readonly state: "known"; readonly availability: ControllerAvailability }
  | { readonly state: "not-known"; readonly why: "no-object" | "operators-disagree" | "clusters-not-served" }
  | { readonly state: "not-known"; readonly why: "no-condition" | "no-ready"; readonly status?: string }
  | {
      readonly state: "not-known";
      readonly why: "not-read";
      // The sources held back, by their nouns, the Deployments first; the message of the answer, as the cluster wrote
      // it, once (P20); and, for a refusal, the permission over the whole cluster that the sources refused take, their
      // resources named (P10, "A refusal"). None of them where the context has no read of the providers.
      readonly sources: readonly string[];
      readonly messages: readonly string[];
      readonly permission: string | undefined;
    }
  | {
      readonly state: "not-known";
      readonly why: "not-covered";
      readonly namespaces: readonly string[];
      // The permission that covers the rest, the resources of the sources read in part named.
      readonly permission: string;
    };

// A Deployment of a provider, as the tooltip of the column Controller names it: its name, its namespace, the status of
// its `Available` and its available replicas, an absent count being none (H20).
export interface ProviderDeploymentLine {
  readonly name: string;
  readonly namespace: string;
  readonly available: string | undefined;
  // The reason and the last transition of its `Available`, as written (SPEC-0016, P1).
  readonly reason: string | undefined;
  readonly since: string | undefined;
  readonly availableReplicas: number;
  // `Available` `True` with no available replica: no replica runs (P10).
  readonly noReplicaRuns: boolean;
}

// An entry of the inventory of `clusterctl` that names a provider (SPEC-0016, P1).
export interface ProviderInventoryEntry {
  readonly name: string;
  readonly namespace: string;
  readonly providerName: string | undefined;
  readonly type: string | undefined;
  readonly version: string | undefined;
  readonly watchedNamespace: string | undefined;
  readonly createdAt: string | undefined;
}

// An object of the operator that names a provider (SPEC-0016, P1): its identity, the outcome of the model (SPEC-0003,
// P14) with the conditions that it read, their messages cut by `shownMessage` (SPEC-0016, P7), the status of its
// `Ready`, the plain fields of its versions and of its contract, the generation that the operator observed, and the
// settings of its spec that the closed list of P9 names. No other field of its spec is here.
export interface ProviderOperatorObject {
  readonly kind: string;
  readonly name: string;
  readonly namespace: string;
  readonly createdAt: string | undefined;
  readonly status: ObjectStatus;
  readonly conditions: ConditionsResult;
  readonly ready: string | undefined;
  readonly installed: string | undefined;
  readonly wanted: string | undefined;
  readonly contract: string | undefined;
  readonly observedGeneration: number | undefined;
  readonly options: readonly OperatorSetting[];
}

// What records a provider (SPEC-0016, P3), in the order of its table: never who installed it, which no object says.
export type RecordedByWord = "clusterctl" | "Operator" | "clusterctl and Operator" | "Not recorded" | "Not known";

export interface ProviderRecord {
  readonly word: RecordedByWord;
  // The lines of its tooltip, never none.
  readonly lines: readonly string[];
}

// Why the column Namespace is N/A (P10): no object that the read of the providers holds names the provider; a source of
// the read was not read yet; the read could not hold them, with the resources of the sources held back, whose
// permission the tooltip gives; the read covered some namespaces alone, with them and the permission that covers the
// rest; or the cluster does not serve the Clusters at v1beta2, where the providers are not read (P15).
export type ProviderNamespaceWhy =
  | { readonly why: "no-object" | "not-read-yet" }
  | { readonly why: "not-read"; readonly resources: readonly string[] }
  | { readonly why: "not-covered"; readonly namespaces: readonly string[]; readonly permission: string }
  | { readonly why: "clusters-not-served" };

// The namespace of a provider (SPEC-0016, P2): from its objects of the operator, with the others that hold an entry of
// the inventory; else those of its entries; else those of its Deployments; each once, in their order; or N/A with why.
export type ProviderNamespace =
  | { readonly state: "known"; readonly namespaces: readonly string[]; readonly inventory: readonly string[] }
  | ({ readonly state: "na" } & ProviderNamespaceWhy);

export interface ProviderRow {
  readonly label: string;
  // The type that the inventory records, else the kind of its object of the operator, else the one that its label
  // says; undefined where none of them says one, a type not known.
  readonly type: ProviderType | undefined;
  readonly version: ProviderVersion;
  readonly namespace: ProviderNamespace;
  // What records it (SPEC-0016, P3), and every object that names its label, in the order of the namespaces and of the
  // names, never the first alone (SPEC-0016, P1).
  readonly recordedBy: ProviderRecord;
  readonly inventory: readonly ProviderInventoryEntry[];
  readonly operators: readonly ProviderOperatorObject[];
  readonly kinds: ProviderKinds;
  // The contracts that the labels of its definitions declare, newest first; none for the core (R1.17).
  readonly contracts: readonly ContractVersion[];
  readonly controller: ProviderController;
  // Why an object that names it could be there and not be known (SPEC-0016, P11), a sentence for each reason, none where
  // the sources were read whole: of the kinds of the operator alone, of the inventory alone, of both, and of the
  // Deployments, which record nothing.
  readonly unread: {
    readonly operator: readonly string[];
    readonly inventory: readonly string[];
    readonly records: readonly string[];
    readonly deployments: readonly string[];
  };
  // The Deployments that carry its label, the source of the column Controller with its objects of the operator; and
  // whether the two disagree, as a Deployment scaled to none while an object of the operator reads `Ready`.
  readonly deployments: readonly ProviderDeploymentLine[];
  readonly disagree: boolean;
  // The Clusters that it serves, by `<namespace>/<name>`.
  readonly clusters: readonly string[];
}

// What a view of the providers reads: the definitions, what the read of the providers holds, the `controllers` that
// the context of the view gives the model, and the Clusters and the Machines of the namespaces read.
export interface ProvidersPartInput {
  // Whether the cluster serves the Clusters at v1beta2, the one state in which the read of the providers starts (P3,
  // P15); true when not given.
  readonly servesClusters?: boolean;
  // The time of the evaluation, for the model of an object of the operator; the model never reads the clock.
  readonly now?: number;
  readonly definitions: ProviderDefinitions;
  readonly providers: ProvidersObjects;
  readonly controllers: {
    readonly state: "given" | "pending" | "held" | "not-read";
    readonly record: Readonly<Record<string, ControllerAvailability>>;
  };
  readonly clusters: readonly KubeObjectData[];
  readonly machines: readonly KubeObjectData[];
}

function itemsOf(source: ProviderSource | undefined): readonly KubeObjectData[] {
  return source === undefined || source.state !== "read" ? [] : source.items;
}

function referenceOf(value: unknown): { readonly group: string; readonly kind: string } | undefined {
  const fields = fieldsOf(value);
  const group = textOf(fields?.apiGroup);
  const kind = textOf(fields?.kind);

  return group === undefined || kind === undefined ? undefined : { group, kind };
}

function clusterIdOf(object: KubeObjectData): string {
  return `${namespaceOf(object) ?? ""}/${nameOf(object) ?? ""}`;
}

// The Clusters that a provider serves, by the fields that P10 names, each Cluster once, in the order of the list.
function clustersServed(
  type: ProviderType | undefined,
  kinds: readonly ProviderKind[],
  input: ProvidersPartInput,
): string[] {
  const names = (reference: { readonly group: string; readonly kind: string } | undefined) =>
    reference !== undefined && kinds.some((each) => each.group === reference.group && each.kind === reference.kind);

  switch (type) {
    case "CoreProvider":
      return input.clusters.map(clusterIdOf);
    case "ControlPlaneProvider":
    case "InfrastructureProvider": {
      const field = type === "ControlPlaneProvider" ? "controlPlaneRef" : "infrastructureRef";

      return input.clusters.filter((cluster) => names(referenceOf(fieldsOf(cluster.spec)?.[field]))).map(clusterIdOf);
    }
    case "BootstrapProvider": {
      const served = new Set(
        input.machines
          .filter((machine) => names(referenceOf(fieldsOf(fieldsOf(fieldsOf(machine.spec)?.bootstrap)?.configRef))))
          .map((machine) => `${namespaceOf(machine) ?? ""}/${textOf(fieldsOf(machine.spec)?.clusterName) ?? ""}`),
      );

      return input.clusters.map(clusterIdOf).filter((id) => served.has(id));
    }
    default:
      return [];
  }
}

function controllerOf(
  label: string,
  deployments: readonly ProviderDeploymentLine[],
  objects: readonly KubeObjectData[],
  input: ProvidersPartInput,
): ProviderController {
  const { controllers } = input;

  if (input.servesClusters === false) return { state: "not-known", why: "clusters-not-served" };
  if (controllers.state === "pending") return { state: "pending" };
  if (controllers.state === "not-read")
    return { state: "not-known", why: "not-read", sources: [], messages: [], permission: undefined };

  const availability = controllers.record[label];

  if (availability === undefined) {
    const deploymentsFirst = [
      ...input.providers.sources.filter((source) => source.feeds === "deployments"),
      ...input.providers.sources.filter((source) => source.feeds !== "deployments"),
    ];
    const held = deploymentsFirst.filter((source) => source.state === "held");
    const partial = deploymentsFirst.filter(readInPart);

    if (held.length > 0) {
      const refused = held.filter((source) => source.failures.some((failure) => failure.refused));

      return {
        state: "not-known",
        why: "not-read",
        sources: held.map((source) => source.noun),
        messages: oneMessage(held, heldMessage),
        permission:
          refused.length === 0 ? undefined : `list and watch on ${resourcesOf(refused)} over the whole cluster`,
      };
    }
    if (partial.length > 0) {
      return {
        state: "not-known",
        why: "not-covered",
        namespaces: namespacesCovered(partial),
        permission: `list and watch on ${resourcesOf(partial)} over the whole cluster, with list on namespaces`,
      };
    }
    return { state: "not-known", why: "no-object" };
  }
  if (availability.available !== "unknown") return { state: "known", availability };
  if (deployments.length > 0) {
    // The first Deployment, by its name, that writes no `Available`, or a status of it other than `True` and `False`.
    const unknown = deployments.find((line) => line.available !== "True" && line.available !== "False");

    return {
      state: "not-known",
      why: "no-condition",
      ...(unknown?.available === undefined ? {} : { status: unknown.available }),
    };
  }
  return operatorUnknown(objects);
}

// The rank of a type in the order of `clusterctl`, a type not known last.
export function typeRank(type: ProviderType | undefined): number {
  return type === undefined ? PROVIDER_TYPES.length : PROVIDER_TYPES.indexOf(type);
}

// Why the objects of the operator of a provider whose Deployments the read does not hold leave its controller not
// known, as `controllers` reads them (SPEC-0006, P10; SPEC-0003, P24): two of them, or more, whose `Ready` give
// availabilities that do not agree; else an object that writes no `Ready`, or a status of it other than `True` and
// `False`, given with it.
function operatorUnknown(objects: readonly KubeObjectData[]): ProviderController {
  const statuses = objects.map(readyOf);
  const availabilities = new Set(statuses.map((status) => (status === "True" || status === "False" ? status : "")));

  if (availabilities.size > 1) return { state: "not-known", why: "operators-disagree" };

  const status = statuses.find((each) => each !== undefined);

  return { state: "not-known", why: "no-ready", ...(status === undefined ? {} : { status }) };
}

function deploymentLineOf(deployment: KubeObjectData): ProviderDeploymentLine {
  const status = fieldsOf(deployment.status);
  const condition = listOf(status?.conditions)
    .map((entry) => fieldsOf(entry))
    .find((entry) => entry?.type === "Available");
  const available = textOf(condition?.status);
  const availableReplicas = countOf(status?.availableReplicas) ?? 0;

  return {
    name: nameOf(deployment) ?? "",
    namespace: namespaceOf(deployment) ?? "",
    available,
    reason: textOf(condition?.reason),
    since: textOf(condition?.lastTransitionTime),
    availableReplicas,
    noReplicaRuns: available === "True" && availableReplicas === 0,
  };
}

function readyOf(object: KubeObjectData): string | undefined {
  return textOf(
    listOf(fieldsOf(object.status)?.conditions)
      .map((entry) => fieldsOf(entry))
      .find((entry) => entry?.type === "Ready")?.status,
  );
}

// Whether the Deployments and the object of the operator of a provider disagree: the Deployments, which win, available
// while the object reads `Ready` `False`, or not available while it reads `Ready` `True` (P10).
function disagreeing(deployments: readonly ProviderDeploymentLine[], ready: string | undefined): boolean {
  if (deployments.length === 0 || ready === undefined) return false;

  const notAvailable = deployments.some((each) => each.available === "False" || each.noReplicaRuns);
  const available = deployments.every((each) => each.available === "True" && !each.noReplicaRuns);

  return (available && ready === "False") || (notAvailable && ready === "True");
}

// An entry of the inventory, whose fields stand beside its metadata (C2).
function inventoryEntryOf(object: KubeObjectData): ProviderInventoryEntry {
  const fields = fieldsOf(object);

  return {
    name: nameOf(object) ?? "",
    namespace: namespaceOf(object) ?? "",
    providerName: textOf(fields?.providerName),
    type: textOf(fields?.type),
    version: textOf(fields?.version) || undefined,
    watchedNamespace: textOf(fields?.watchedNamespace) || undefined,
    createdAt: textOf(fieldsOf(object.metadata)?.creationTimestamp),
  };
}

// An object of the operator, with the outcome of the model at the time of the evaluation.
function operatorObjectOf(object: KubeObjectData, now: number): ProviderOperatorObject {
  const status = fieldsOf(object.status);

  return {
    kind: textOf(object.kind) ?? "",
    name: nameOf(object) ?? "",
    namespace: namespaceOf(object) ?? "",
    createdAt: textOf(fieldsOf(object.metadata)?.creationTimestamp),
    status: statusOf(object, { now }),
    conditions: conditionsOf(object, { now }),
    ready: readyOf(object),
    installed: textOf(status?.installedVersion) || undefined,
    wanted: textOf(fieldsOf(object.spec)?.version) || undefined,
    contract: textOf(status?.contract) || undefined,
    observedGeneration: countOf(status?.observedGeneration),
    options: operatorSettingsOf(object.spec, namespaceOf(object) ?? ""),
  };
}

// The order of the objects of a row: their namespaces, then their names (SPEC-0016, P2).
function byNamespace(
  one: { readonly namespace: string; readonly name: string },
  other: { readonly namespace: string; readonly name: string },
): number {
  return one.namespace.localeCompare(other.namespace) || one.name.localeCompare(other.name);
}

// The rows of the providers, in the order of the types of `clusterctl`, then of their labels.
export function providerRows(input: ProvidersPartInput): ProviderRow[] {
  const definitions = input.definitions.state === "read" ? input.definitions.items : [];
  const kindsByLabel = new Map<string, ProviderKind[]>();

  for (const definition of definitions) {
    const label = labelOf(definition, PROVIDER_LABEL);
    const kind = label === undefined ? undefined : providerKindOf(definition);

    if (label !== undefined && kind !== undefined) kindsByLabel.set(label, [...(kindsByLabel.get(label) ?? []), kind]);
  }

  const inventory = new Map<string, KubeObjectData[]>();
  const operator = new Map<string, KubeObjectData[]>();
  const deployments = new Map<string, KubeObjectData[]>();

  for (const item of itemsOf(input.providers.inventory)) {
    const label = nameOf(item) ?? "";

    inventory.set(label, [...(inventory.get(label) ?? []), item]);
  }
  for (const source of input.providers.sources) {
    for (const item of itemsOf(source)) {
      if (source.feeds === "controllers") {
        const label = operatorLabelOf(item);

        if (label !== undefined) operator.set(label, [...(operator.get(label) ?? []), item]);
      } else if (source.feeds === "deployments") {
        const label = labelOf(item, PROVIDER_LABEL);

        if (label !== undefined) deployments.set(label, [...(deployments.get(label) ?? []), item]);
      }
    }
  }

  // Every label that one of them names, each once; an entry of the inventory with no name names none.
  const labels = new Set(
    [...kindsByLabel.keys(), ...inventory.keys(), ...operator.keys(), ...deployments.keys()].filter(
      (label) => label !== "",
    ),
  );
  const recorders = recordersOf(input.providers);
  const unread = {
    operator: unreadOf(recorders.operator, input),
    inventory: unreadOf(recorders.inventory, input),
    records: unreadOf([...recorders.inventory, ...recorders.operator], input),
    deployments: unreadOf(
      input.providers.sources.filter((source) => source.feeds === "deployments"),
      input,
    ),
  };
  const rows = [...labels].map((label): ProviderRow => {
    // Every entry and every object of the operator that names the label, never the first alone (SPEC-0016, P1).
    const entries = (inventory.get(label) ?? []).map(inventoryEntryOf).sort(byNamespace);
    const objects = operator.get(label) ?? [];
    const operators = objects.map((each) => operatorObjectOf(each, input.now ?? 0)).sort(byNamespace);
    const ownDeployments = [...(deployments.get(label) ?? [])].sort((one, other) =>
      (nameOf(one) ?? "").localeCompare(nameOf(other) ?? ""),
    );
    const type =
      [...entries.map((entry) => entry.type), ...operators.map((each) => each.kind)].find(isProviderType) ??
      typeOfLabel(label);
    const kinds = kindsByLabel.get(label) ?? [];
    const contracts = (["v1beta2", "v1beta1"] as const).filter((contract) =>
      kinds.some((kind) => kind.contracts.includes(contract)),
    );
    const deploymentLines = ownDeployments.map(deploymentLineOf);

    return {
      label,
      type,
      version: versionOf(entries, operators, input),
      namespace: namespaceIn(entries, operators, deploymentLines, input),
      recordedBy: recordedByOf(entries, operators, deploymentLines, kinds, unread.records, input),
      inventory: entries,
      operators,
      kinds:
        input.definitions.state === "not-listed"
          ? { state: "na", why: "not-listed" }
          : kinds.length === 0
            ? { state: "na", why: "no-definition" }
            : { state: "known", kinds },
      contracts,
      controller: controllerOf(label, deploymentLines, objects, input),
      unread,
      deployments: deploymentLines,
      disagree: operators.some((each) => disagreeing(deploymentLines, each.ready)),
      clusters: clustersServed(type, kinds, input),
    };
  });

  return rows.sort((one, other) => typeRank(one.type) - typeRank(other.type) || one.label.localeCompare(other.label));
}

// Values each once, in the order in which they come, without the empty ones.
function distinct(values: readonly (string | undefined)[]): string[] {
  return [...new Set(values.filter((value): value is string => value !== undefined && value !== ""))];
}

// What an object of the operator says of its version (SPEC-0016, P2): the version wanted only while it differs, as text,
// from the one installed, in either direction, or while none is installed.
function operatorVersionOf(object: ProviderOperatorObject): OperatorVersion {
  const { installed, wanted } = object;

  return { installed, wanted: wanted === installed ? undefined : wanted };
}

// The version of a provider (SPEC-0016, P2), from its entries and its objects of the operator, both in the order of the
// namespaces. The objects of the operator come first, since the operator updates no entry; an entry adds its version
// where it is another than the one installed, or than the one being installed while none is.
function versionOf(
  entries: readonly ProviderInventoryEntry[],
  operators: readonly ProviderOperatorObject[],
  input: ProvidersPartInput,
): ProviderVersion {
  if (input.servesClusters === false) return { state: "na", why: "clusters-not-served" };

  const versions = distinct(entries.map((entry) => entry.version));

  if (operators.length > 0) {
    const values = operators
      .map(operatorVersionOf)
      .filter(
        (value, index, all) =>
          all.findIndex((other) => other.installed === value.installed && other.wanted === value.wanted) === index,
      );
    const shown = new Set(values.map((value) => value.installed ?? value.wanted));

    return { state: "operator", values, inventory: versions.filter((version) => !shown.has(version)) };
  }
  if (versions.length > 0) return { state: "inventory", versions };

  const why = versionWhyOf(input);

  // An entry that names the provider and has no version, once no other source could give one.
  return entries.length > 0 && why.why === "no-object" ? { state: "na", why: "no-version" } : why;
}

// The namespace of a provider (SPEC-0016, P2), from the same objects: those of its objects of the operator, then the
// others that hold an entry; else those of its entries; else those of its Deployments, whose lines come in the order of
// their names.
function namespaceIn(
  entries: readonly ProviderInventoryEntry[],
  operators: readonly ProviderOperatorObject[],
  deployments: readonly ProviderDeploymentLine[],
  input: ProvidersPartInput,
): ProviderNamespace {
  if (input.servesClusters === false) return { state: "na", why: "clusters-not-served" };

  const ofOperators = distinct(operators.map((object) => object.namespace));
  const ofEntries = distinct(entries.map((entry) => entry.namespace));

  if (ofOperators.length > 0) {
    return {
      state: "known",
      namespaces: ofOperators,
      inventory: ofEntries.filter((namespace) => !ofOperators.includes(namespace)),
    };
  }
  if (ofEntries.length > 0) return { state: "known", namespaces: ofEntries, inventory: [] };

  const ofDeployments = distinct(deployments.map((deployment) => deployment.namespace)).sort((one, other) =>
    one.localeCompare(other),
  );

  return ofDeployments.length > 0
    ? { state: "known", namespaces: ofDeployments, inventory: [] }
    : { state: "na", ...namespaceWhyOf(input) };
}

// The sources of the kinds that record a provider (SPEC-0016, P2, P3): the inventory, where the cluster serves it, and
// the kinds of the operator; never the Deployments, which record nothing.
function recordersOf({ inventory, sources }: ProvidersObjects): {
  readonly inventory: readonly ProviderSource[];
  readonly operator: readonly ProviderSource[];
} {
  return {
    inventory: inventory === undefined ? [] : [inventory],
    operator: sources.filter((source) => source.feeds === "controllers"),
  };
}

// Whether a source was read over the whole cluster (SPEC-0016, P3), once and not followed as well.
function readWhole(source: ProviderSource): boolean {
  return source.state === "read" && !readInPart(source);
}

// Whether some sources of the read were not read yet: one of them is pending, or no read has started, so that neither a
// kind that the cluster does not serve nor one that names nothing can be told (SPEC-0016, P3, P11).
function notReadYet({ inventory, sources }: ProvidersObjects, some: readonly ProviderSource[]): boolean {
  return (sources.length === 0 && inventory === undefined) || some.some((source) => source.state === "pending");
}

// An object as the tooltips name it (SPEC-0016, P3).
export function objectLine(kind: string, object: { readonly namespace: string; readonly name: string }): string {
  return `${kind} ${object.namespace}/${object.name}`;
}

// A Deployment as the tooltips name it, in words alone: only the read of the providers and its model hold the literal of
// the kind (SPEC-0006, "Safety").
function deploymentWords(deployment: ProviderDeploymentLine): string {
  return `Deployment ${deployment.namespace}/${deployment.name}`;
}

// What records a provider (SPEC-0016, P3), with the lines of its tooltip, from the objects read alone: the objects that
// name it, with the sources that were not read whole and could record it too; else, where every source was read whole,
// what names it; else why it is not known. Where the cluster does not serve the Clusters at v1beta2 the read does not
// start, and nothing is known.
function recordedByOf(
  entries: readonly ProviderInventoryEntry[],
  operators: readonly ProviderOperatorObject[],
  deployments: readonly ProviderDeploymentLine[],
  kinds: readonly ProviderKind[],
  unread: readonly string[],
  input: ProvidersPartInput,
): ProviderRecord {
  if (input.servesClusters === false) return { word: "Not known", lines: unread };

  const recorders = recordersOf(input.providers);
  const entryLines = entries.map((entry) => objectLine("Provider", entry));
  const operatorLines = operators.map((object) => objectLine(object.kind, object));
  const otherNotRead = (others: readonly ProviderSource[]) => {
    const nouns = others.filter((source) => !readWhole(source)).map((source) => source.noun);

    return nouns.length === 0 ? [] : [PROVIDER_WORDS.otherNotRead(listed(nouns))];
  };

  if (entries.length > 0 && operators.length > 0) {
    return {
      word: "clusterctl and Operator",
      lines: [...entryLines, ...operatorLines, PROVIDER_WORDS.entryNotUpdated],
    };
  }
  if (entries.length > 0) return { word: "clusterctl", lines: [...entryLines, ...otherNotRead(recorders.operator)] };
  if (operators.length > 0)
    return { word: "Operator", lines: [...operatorLines, ...otherNotRead(recorders.inventory)] };
  if (unread.length > 0) return { word: "Not known", lines: unread };

  // The definitions alone name it only where the Deployments were read whole and none does: a refusal is never a "no"
  // (SPEC-0016, P3, P11).
  const deploymentsOf = input.providers.sources.filter((source) => source.feeds === "deployments");
  const definitionsAlone = deployments.length === 0 && deploymentsOf.length > 0 && deploymentsOf.every(readWhole);

  return {
    word: "Not recorded",
    lines: [
      ...(deployments.length === 0 ? [] : [PROVIDER_WORDS.namedByDeployments(deployments.map(deploymentWords))]),
      ...(kinds.length === 0 ? [] : [PROVIDER_WORDS.namedByDefinitions(kinds.length)]),
      ...(definitionsAlone ? [PROVIDER_WORDS.definitionsLeft] : []),
    ],
  };
}

// The namespaces that the sources read in some namespaces alone covered, each once.
function namespacesCovered(sources: readonly ProviderSource[]): string[] {
  return [
    ...new Set(sources.flatMap((source) => (source.cover?.over === "namespaces" ? source.cover.namespaces : []))),
  ];
}

function readInPart(source: ProviderSource): boolean {
  return source.state === "read" && source.cover?.over === "namespaces";
}

type NotReadWhy = Extract<ProviderVersionWhy, { readonly why: "not-read" }>;
type NotCoveredWhy = Extract<ProviderVersionWhy, { readonly why: "not-covered" }>;

// The sources held back among some, by their nouns, with the permission for a refusal (P10); undefined for none.
function notReadWhyOf(sources: readonly ProviderSource[]): NotReadWhy | undefined {
  const held = sources.filter((source) => source.state === "held");
  const refused = held.filter((source) => source.failures.some((failure) => failure.refused));

  if (held.length === 0) return undefined;
  return {
    state: "na",
    why: "not-read",
    sources: held.map((source) => source.noun),
    permission: refused.length === 0 ? undefined : `list and watch on ${resourcesOf(refused)} over the whole cluster`,
  };
}

// The sources read in some namespaces alone among some, with the namespaces and the permission that covers the rest
// (P10); undefined for none.
function notCoveredWhyOf(sources: readonly ProviderSource[]): NotCoveredWhy | undefined {
  const partial = sources.filter(readInPart);

  if (partial.length === 0) return undefined;
  return {
    state: "na",
    why: "not-covered",
    sources: partial.map((source) => source.noun),
    namespaces: namespacesCovered(partial),
    permission: `list and watch on ${resourcesOf(partial)} over the whole cluster, with list on namespaces`,
  };
}

// The sentence of the sources that were not read whole, the same for Version and for Recorded by (SPEC-0016, P3, P11).
function unreadWords(why: NotReadWhy | NotCoveredWhy): string {
  return why.why === "not-read"
    ? `The ${listed(why.sources)} could not be read over the whole cluster${why.permission === undefined ? "." : `: reading them takes ${why.permission}.`}`
    : `The ${listed(why.sources)} were read ${whereRead(why.namespaces)}, and not over the whole cluster: reading the rest takes ${why.permission}.`;
}

// Why some sources could hold an object that is not known (SPEC-0016, P3, P11): the read does not start, one of them was
// not read yet, whatever the others say, or some were held back or read in some namespaces alone; none where each was
// read whole.
function unreadOf(sources: readonly ProviderSource[], input: ProvidersPartInput): readonly string[] {
  if (input.servesClusters === false) return [PROVIDER_WORDS.clustersNotServed];
  if (notReadYet(input.providers, sources)) return [PROVIDER_WORDS.notReadYet];
  return [notReadWhyOf(sources), notCoveredWhyOf(sources)].flatMap((why) =>
    why === undefined ? [] : [unreadWords(why)],
  );
}

// Why no object gives the version of a provider, from the sources that could (P10): one of them not read yet, whatever
// the others say, as for Recorded by; the inventory or a kind of the operator held back, the inventory first; one of
// them read in some namespaces alone; a cluster that serves no `Provider` of `clusterctl`; else no object of the
// inventory or of the operator names it.
function versionWhyOf(input: ProvidersPartInput): ProviderVersionWhy {
  const recorders = recordersOf(input.providers);
  const all = [...recorders.inventory, ...recorders.operator];

  if (notReadYet(input.providers, all)) return { state: "na", why: "not-read-yet" };
  return (
    notReadWhyOf(all) ??
    notCoveredWhyOf(all) ?? {
      state: "na",
      why: recorders.inventory.length === 0 ? "inventory-not-served" : "no-object",
    }
  );
}

// Why no object names the namespace of a provider: the cluster does not serve the Clusters at v1beta2; a source of the
// read, the Deployments among them, not read yet; one held back, the inventory among them, which could have named it;
// one read in some namespaces alone, the inventory among them, whose objects in the others could name it; else nothing
// that the read holds names it.
function namespaceWhyOf(input: ProvidersPartInput): ProviderNamespaceWhy {
  const { sources, inventory } = input.providers;
  const all = [...sources, ...(inventory === undefined ? [] : [inventory])];
  const held = all.filter((source) => source.state === "held");
  const partial = all.filter(readInPart);

  if (input.servesClusters === false) return { why: "clusters-not-served" };
  if (notReadYet(input.providers, all)) return { why: "not-read-yet" };
  if (held.length > 0)
    return { why: "not-read", resources: held.map((source) => `${source.resource} of ${source.group}`) };
  if (partial.length > 0) {
    return {
      why: "not-covered",
      namespaces: namespacesCovered(partial),
      permission: `list and watch on ${resourcesOf(partial)} over the whole cluster, with list on namespaces`,
    };
  }
  return { why: "no-object" };
}

// Where a read in some namespaces alone read, as the notices say it.
function whereRead(namespaces: readonly string[]): string {
  return namespaces.length === 0
    ? "in no namespace, since Freelens knows none of this cluster"
    : `in ${namespaces.join(", ")} alone`;
}

// The lines of a tooltip as a cell takes them: none, one sentence, or a list.
export function tooltipOf(lines: readonly string[]): string | readonly string[] | undefined {
  return lines.length < 2 ? lines[0] : lines;
}

// The words of the column Namespace (SPEC-0016, P2) and of the tooltip of an N/A (P10, P15). The tooltip of a known one
// starts with the whole text, since the cell can be cut.
export function namespaceWords(row: ProviderRow): {
  readonly text: string;
  readonly tooltip: string | readonly string[] | undefined;
} {
  const { namespace } = row;

  if (namespace.state === "known") {
    const inInventory = namespace.inventory.length > 0;
    const text = [
      ...namespace.namespaces,
      ...(inInventory ? [PROVIDER_WORDS.inventory(namespace.inventory)] : []),
    ].join(", ");

    return { text, tooltip: tooltipOf([text, ...(inInventory ? [PROVIDER_WORDS.entryNotUpdated] : [])]) };
  }
  switch (namespace.why) {
    case "not-read":
      return {
        text: "N/A",
        tooltip: `The objects that would name its namespace could not be read: reading them takes list and watch on ${namespace.resources.join(", ")} over the whole cluster, with list on namespaces.`,
      };
    case "not-covered":
      return {
        text: "N/A",
        tooltip: `The objects that would name its namespace were read ${whereRead(namespace.namespaces)}: reading the rest takes ${namespace.permission}.`,
      };
    case "clusters-not-served":
      return { text: "N/A", tooltip: PROVIDER_WORDS.clustersNotServed };
    case "not-read-yet":
      return { text: "N/A", tooltip: PROVIDER_WORDS.namespaceNotReadYet };
    default:
      return { text: "N/A", tooltip: "No object that the read of the providers holds names this provider." };
  }
}

// The words of the column Clusters (P10): the number of the Clusters that the provider serves, every Cluster for the
// core; N/A, with its tooltip, for another provider that no field of a Cluster that was read names.
export function clustersWords(row: ProviderRow): { readonly text: string; readonly tooltip: string | undefined } {
  if (row.type === undefined) {
    return {
      text: "N/A",
      tooltip: "The type of this provider is not known, and the Clusters that a provider serves follow from its type.",
    };
  }
  if (row.clusters.length === 0 && row.type !== "CoreProvider") {
    return { text: "N/A", tooltip: "No field of a Cluster that was read names a kind of this provider." };
  }
  return { text: String(row.clusters.length), tooltip: undefined };
}

// The words of the column Type (P10): the type; "Not known", with why, for a label with no prefix of a type that no
// object of the inventory or of the operator records, or, while one could and is not known, why (SPEC-0016, P11).
export function typeWords(row: ProviderRow): { readonly text: string; readonly tooltip: string | undefined } {
  return row.type === undefined
    ? {
        text: "Not known",
        tooltip:
          row.unread.records.length === 0
            ? "The label of this provider has no prefix of a type of clusterctl, and no object of the inventory of clusterctl or of the Cluster API Operator records its type."
            : `The label of this provider has no prefix of a type of clusterctl. ${row.unread.records.join(" ")}`,
      }
    : { text: row.type, tooltip: undefined };
}

// The words of the column Kinds (P10): the number of its definitions, its tooltip each kind with its group, its served
// versions and its storage version; N/A where the definitions could not be listed, with the permission, `list` on
// `customresourcedefinitions`, in every row, or where no definition that the cluster serves carries its label.
export function kindsWords(row: ProviderRow): { readonly text: string; readonly tooltip: readonly string[] } {
  switch (row.kinds.state) {
    case "known":
      return {
        text: String(row.kinds.kinds.length),
        tooltip: row.kinds.kinds.map(
          (kind) =>
            `${kind.kind} of ${kind.group}, served ${kind.served.join(", ") || PROVIDER_DETAILS_WORDS.atNoVersion}, stored ${kind.storage ?? PROVIDER_DETAILS_WORDS.atNoVersion}`,
        ),
      };
    case "na":
      return {
        text: "N/A",
        tooltip: [
          row.kinds.why === "not-listed"
            ? "The definitions could not be listed: reading them takes list on customresourcedefinitions of apiextensions.k8s.io."
            : "No definition that the cluster serves carries the label of this provider.",
        ],
      };
  }
}

// The words of the column Contract (P10): the contracts that the labels of its definitions declare; N/A as for the
// kinds where they are N/A, and for the core, whose definitions carry no contract label (R1.17), or a provider whose
// definitions declare none.
export function contractWords(row: ProviderRow): { readonly text: string; readonly tooltip: readonly string[] } {
  if (row.kinds.state === "na") return { text: "N/A", tooltip: kindsWords(row).tooltip };
  if (row.contracts.length > 0) return { text: row.contracts.join(", "), tooltip: [] };
  return {
    text: "N/A",
    tooltip: [
      row.type === "CoreProvider"
        ? "The definitions of the core carry no contract label."
        : "No definition of this provider declares a contract.",
    ],
  };
}

// The contracts that the objects of the operator of a provider report and that none of its definitions declares, each
// once (SPEC-0016, P7, fact 4).
export function contractsReported({ contracts, operators }: ProviderRow): string[] {
  const declared: readonly string[] = contracts;

  return [
    ...new Set(
      operators.flatMap(({ contract }) => (contract === undefined || declared.includes(contract) ? [] : [contract])),
    ),
  ];
}

// The contracts of a provider, those declared and then those reported alone, as the search of the list matches them
// (SPEC-0016, P6).
export function contractsOf(row: ProviderRow): string[] {
  return [...row.contracts, ...contractsReported(row)];
}

// What an object of the operator says of its version, in words (SPEC-0016, P2).
function operatorVersionWords({ installed, wanted }: OperatorVersion): string {
  if (installed === undefined) return PROVIDER_WORDS.provisioning(wanted);
  return `${installed}${wanted === undefined ? "" : PROVIDER_WORDS.wanted(wanted)}`;
}

// The words of the column Version and of its tooltip (SPEC-0016, P2; SPEC-0006, P10, P15). A tooltip starts with the
// whole text of a cell that holds more than one version, since the cell can be cut; then each object where there is
// more than one; that none is installed; and why the inventory has another version.
export function versionWords(row: ProviderRow): {
  readonly text: string;
  readonly tooltip: string | readonly string[] | undefined;
} {
  const { version } = row;

  switch (version.state) {
    case "operator": {
      const { values, inventory } = version;
      const inInventory = inventory.length > 0;
      // A value can hold a comma of its own, so that more than one of them stand apart by semicolons.
      const text = [
        ...values.map(operatorVersionWords),
        ...(inInventory ? [PROVIDER_WORDS.inventory(inventory)] : []),
      ].join(values.length > 1 ? "; " : ", ");
      const [value] = values;
      // One version, or the word Provisioning, with nothing after it.
      const bare = values.length === 1 && !inInventory && value?.wanted === undefined;
      const oneNotInstalled = row.operators.length === 1 && value !== undefined && value.installed === undefined;

      return {
        text,
        tooltip: tooltipOf([
          ...(bare ? [] : [text]),
          ...(row.operators.length > 1
            ? row.operators.map(
                (object) => `${objectLine(object.kind, object)}: ${operatorVersionWords(operatorVersionOf(object))}`,
              )
            : []),
          ...(oneNotInstalled
            ? [value.wanted === undefined ? PROVIDER_WORDS.notInstalledNorSet : PROVIDER_WORDS.notInstalled]
            : []),
          ...(inInventory ? [PROVIDER_WORDS.entryNotUpdated] : []),
        ]),
      };
    }
    case "inventory": {
      const text = version.versions.join(", ");

      return {
        text,
        tooltip:
          version.versions.length < 2
            ? undefined
            : [
                text,
                ...row.inventory.map(
                  (entry) => `${objectLine("Provider", entry)}: ${entry.version ?? PROVIDER_WORDS.noVersion}`,
                ),
              ],
      };
    }
    case "na":
      return {
        text: "N/A",
        tooltip:
          version.why === "not-read" || version.why === "not-covered" ? unreadWords(version) : NA_VERSION[version.why],
      };
  }
}

const NA_VERSION: Readonly<
  Record<"no-object" | "no-version" | "inventory-not-served" | "clusters-not-served" | "not-read-yet", string>
> = {
  "no-object": "No object of the inventory of clusterctl or of the Cluster API Operator names this provider.",
  "no-version": "The inventory of clusterctl names this provider, and its entry has no version.",
  "inventory-not-served":
    "This cluster serves no Provider of clusterctl, as a management cluster that the Cluster API Operator alone installed, and no object of the operator names this provider.",
  "clusters-not-served": PROVIDER_WORDS.clustersNotServed,
  "not-read-yet": PROVIDER_WORDS.notReadYet,
};

// The source of the column Controller, for its tooltip (P10): each Deployment of the provider with its name, its
// namespace, its `Available` and its available replicas, "no replica runs" for one that writes `Available` `True` with
// none, each of its objects of the operator with its health, and whether the two disagree.
export function controllerSourceLines(row: ProviderRow): string[] {
  return [
    ...row.deployments.map(
      (deployment) =>
        `${deploymentWords(deployment)}: Available ${deployment.available ?? PROVIDER_WORDS.notWritten}, ${deployment.availableReplicas} available ${deployment.availableReplicas === 1 ? "replica" : "replicas"}${deployment.noReplicaRuns ? ", no replica runs" : ""}`,
    ),
    ...row.operators.map((object) => {
      const { health } = object.status.health;

      return `${object.kind} ${object.namespace}/${object.name}: Ready ${object.ready ?? PROVIDER_WORDS.notWritten}, ${health === "none" ? "N/A" : health}`;
    }),
    ...(row.disagree ? [PROVIDER_WORDS.disagree] : []),
  ];
}

// The words of "Not known" in the column Controller, always with why (P10).
export function controllerWhy(controller: ProviderController): string | undefined {
  if (controller.state !== "not-known") return undefined;
  switch (controller.why) {
    case "no-object":
      return "No Deployment carries the label of this provider, and no object of the Cluster API Operator names it, over the whole cluster; the inventory of clusterctl records no status.";
    case "not-read": {
      if (controller.sources.length === 0)
        return "The Deployments of the providers, or the kinds of the Cluster API Operator, could not be read.";

      const [message] = controller.messages;
      const answer =
        message === undefined ? "" : `, the cluster answering: ${/[.!?]$/.test(message) ? message : `${message}.`}`;

      return `The ${listed(controller.sources)} could not be read${answer === "" ? "." : answer}${controller.permission === undefined ? "" : ` Reading them takes ${controller.permission}.`}`;
    }
    case "no-condition":
      return controller.status === undefined
        ? "A Deployment of this provider writes no Available yet."
        : `A Deployment of this provider writes Available ${controller.status}, neither True nor False.`;
    case "no-ready":
      return controller.status === undefined
        ? "No Deployment of this provider was read, and its object of the Cluster API Operator writes no Ready yet."
        : `No Deployment of this provider was read, and its object of the Cluster API Operator writes Ready ${controller.status}, neither True nor False.`;
    case "operators-disagree":
      return "No Deployment of this provider was read, and the objects of the Cluster API Operator that name it do not agree on Ready.";
    case "clusters-not-served":
      return PROVIDER_WORDS.clustersNotServed;
    case "not-covered":
      return `The controllers were read ${whereRead(controller.namespaces)}: reading the rest takes ${controller.permission}.`;
  }
}

// Nouns joined as a sentence says them, the last after "and".
function listed(nouns: readonly string[]): string {
  return nouns.length < 2 ? (nouns[0] ?? "") : `${nouns.slice(0, -1).join(", ")} and ${nouns[nouns.length - 1]}`;
}

// A notice over the table of the providers, for a source of the read (P3, P15): one that could not be
// read, with the message of each answer and, for a refusal, the permission and what a user may be granted; one read
// once and not followed, with its time, and why where it was read namespace by namespace, past the share of the read
// (P3); one that did not cover the whole cluster, with the namespaces that it read, or none, the refusal over the whole
// cluster that the load of the namespaces of the filter followed, and the permission that covers the rest. A source
// read namespace by namespace and not followed has the last two. A kind that the cluster does not serve has no source,
// and no notice.
export interface ProvidersNotice {
  readonly id: string;
  readonly text: string;
  readonly messages: readonly string[];
  readonly permission: string | undefined;
  readonly at: number | undefined;
}

function wholeClusterPermission(source: ProviderSource): string {
  return `list and watch on ${source.resource} of ${source.group} over the whole cluster, with list on namespaces`;
}

// Whether every read that a view of the providers says has ended its first read: every source of the
// read and the inventory, while such a view holds it. Until then it shows the spinner in the place of its notices and
// of its rows, so that its words are the same whatever the order in which the reads end, each refusal in
// the order of `providersNotices` (P15). The other views wait for the sources alone (`providersReadEnded`).
export function providersPartEnded(providers: ProvidersObjects): boolean {
  return providersReadEnded(providers) && providers.inventory?.state !== "pending";
}

export function providersNotices(providers: ProvidersObjects): ProvidersNotice[] {
  const sources = providers.inventory === undefined ? providers.sources : [providers.inventory, ...providers.sources];

  return sources.flatMap((source): ProvidersNotice[] => {
    if (source.state === "held") {
      const refused = source.failures.some((failure) => failure.refused);

      return [
        {
          id: `${source.key}:held`,
          text: `The ${source.noun} could not be read.`,
          messages: source.failures.map((failure) => failure.message),
          permission: refused
            ? `Reading them takes ${wholeClusterPermission(source)}, or the same in every accessible namespace of this cluster set in Freelens, the namespaces of the providers among them.`
            : undefined,
          at: undefined,
        },
      ];
    }
    if (source.state !== "read") return [];

    const notices: ProvidersNotice[] = [];
    const cover = source.cover?.over === "namespaces" ? source.cover : undefined;

    if (source.notFollowed) {
      const { how, why } = readOnceWords(providers, [source]);
      const text = `The ${source.noun} were read once, at ${TIME}${how}, and are not followed.`;

      notices.push({
        id: `${source.key}:not-followed`,
        text: cover === undefined ? text : [text, ...why].join(" "),
        messages: [],
        permission: undefined,
        at: source.readAt,
      });
    }
    if (cover !== undefined) {
      const { namespaces, after } = cover;
      const where =
        namespaces.length === 0
          ? "in no namespace, since Freelens knows none of this cluster"
          : `in ${namespaces.join(", ")} alone`;

      notices.push({
        id: `${source.key}:cover`,
        text: `The ${source.noun} were read ${where}${after.length > 0 ? ", after a refusal over the whole cluster" : ""}.`,
        messages: after.map((failure) => failure.message),
        permission: `Reading the rest takes ${wholeClusterPermission(source)}.`,
        at: undefined,
      });
    }
    return notices;
  });
}

// The words of a view of the providers when it holds no row (P15). That no definition carries the label of a provider
// and that no source of the read names one, only where the definitions were read and every read of a source ended
// without a refusal; otherwise what could not be read, since a refusal is never an empty part: the definitions not
// listed, a source held back, a source read in some namespaces alone after a refusal over the whole cluster. Where the
// read of the providers does not start, in the states before the list (P15), the definitions alone.
export function providersNoneWords(definitions: ProviderDefinitions, providers: ProvidersObjects | undefined): string {
  const sources =
    providers === undefined
      ? []
      : providers.inventory === undefined
        ? providers.sources
        : [providers.inventory, ...providers.sources];
  const held = sources.filter((source) => source.state === "held").map((source) => source.noun);
  const afterRefusal = sources
    .filter((source) => readInPart(source) && source.cover?.over === "namespaces" && source.cover.after.length > 0)
    .map((source) => source.noun);
  const unread = [
    ...(definitions.state === "not-listed" ? ["the definitions could not be listed"] : []),
    ...(held.length > 0 ? [`the ${listed(held)} could not be read`] : []),
    ...(afterRefusal.length > 0
      ? [`the ${listed(afterRefusal)} were read in some namespaces alone, after a refusal over the whole cluster`]
      : []),
  ];

  if (unread.length > 0) {
    return `Whether this cluster holds a provider is not known: ${unread.join("; ")}. Nothing that was read names a provider.`;
  }
  return providers === undefined
    ? `No provider was found: no definition carries the label ${PROVIDER_LABEL}.`
    : `No provider was found: no definition carries the label ${PROVIDER_LABEL}, and no Provider of clusterctl, provider of the Cluster API Operator or Deployment with that label was read.`;
}

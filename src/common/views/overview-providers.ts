/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The rows of the part "Providers" of the overview (SPEC-0006, P10): one row for each provider that one of these names,
// by its manifest label (C2):
//
// - a definition of the store of definitions of the host that carries the label `cluster.x-k8s.io/provider`, by its
//   value (C1), with its kind, its group, its served and its storage versions and its contract labels, read by the
//   parser of SPEC-0003 (R1.16, R1.17, R7.18);
// - a `Provider` of the inventory of `clusterctl`, by its name, the manifest label of its provider (C2; R3.19), with its
//   version, its type and its namespace;
// - an object of a kind of the Cluster API Operator, by the label that its kind and its name make, as the model finds
//   it (SPEC-0003, P24), with its `status.installedVersion` (R2.88);
// - a Deployment that carries the label of a provider, by its value (C1, C5), with its name and its namespace.
//
// The rows come in the order of the types of `clusterctl`, core, bootstrap, control plane, infrastructure, IPAM, runtime
// extension, add-on (C2), a type not known last, then by their labels. The column Controller is the availability that
// `controllers` gives the model in every view, from the same read of the providers (P20), so that the part and the
// marks never disagree. A provider serves: for the core, every Cluster; for a provider of control planes, the Clusters
// whose `spec.controlPlaneRef` names a kind of its definitions, by group and kind; for one of infrastructure, those
// whose `spec.infrastructureRef` does; for one of bootstrap, those with a Machine whose `spec.bootstrap.configRef`
// does; for a provider of a type not known, none. The functions read plain data, the objects of the read of the
// providers and of the context, and never a store.

import { CONTRACT_LABELS } from "../parsers/contract-label";
import { statusOf } from "../status/index";
import { countOf, fieldsOf, labelOf, listOf, nameOf, namespaceOf, textOf } from "./objects";
import { heldMessage, oneMessage, PROVIDER_LABEL, providersReadEnded, resourcesOf } from "./providers";
import { readOnceWords, TIME } from "./read-state";

import type { ContractVersion } from "../parsers/contract-label";
import type { ControllerAvailability, KubeObjectData } from "../status/index";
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

// The definitions as the overview reads them: those of the store of definitions of the host, or the reason why they
// could not be listed, a refusal of `list` on `customresourcedefinitions` among them (P10, P15).
export type ProviderDefinitions =
  { readonly state: "read"; readonly items: readonly KubeObjectData[] } | { readonly state: "not-listed" };

// The version of a provider: that of its `Provider`, else the one that its object of the operator installed, followed
// by the activity Upgrading while the model gives it (SPEC-0003, P14); while the object of the operator is
// Provisioning, which it is exactly while no version is installed, the version that it installs, its `spec.version`,
// or none while that is not set either; N/A, with why, where none of them gives one: the inventory or a kind of the
// operator held back, or read in some namespaces alone, by their nouns, with the namespaces read and the permission
// that covers the rest, never that no object names it (P10).
export type ProviderVersion =
  | {
      readonly state: "known";
      readonly version: string;
      readonly from: "inventory" | "operator";
      readonly activity?: "Upgrading";
    }
  | { readonly state: "provisioning"; readonly version: string | undefined }
  | { readonly state: "na"; readonly why: "no-object" | "inventory-not-served" | "clusters-not-served" }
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
  readonly availableReplicas: number;
  // `Available` `True` with no available replica: no replica runs (P10).
  readonly noReplicaRuns: boolean;
}

// The object of the operator of a provider, as the tooltip of the column Controller names it: its kind, its name, the
// status of its `Ready` and the word of its health by the model (SPEC-0003, P14, P24).
export interface ProviderOperatorLine {
  readonly kind: string;
  readonly name: string;
  readonly ready: string | undefined;
  readonly health: string;
}

// Why the column Namespace is N/A (P10): no object that the read of the providers holds names the provider; the read
// could not hold them, with the resources of the sources held back, whose permission the tooltip gives; the read
// covered some namespaces alone, with them and the permission that covers the rest; or the cluster does not serve the
// Clusters at v1beta2, where the providers are not read (P15).
export type ProviderNamespaceWhy =
  | { readonly why: "no-object" }
  | { readonly why: "not-read"; readonly resources: readonly string[] }
  | { readonly why: "not-covered"; readonly namespaces: readonly string[]; readonly permission: string }
  | { readonly why: "clusters-not-served" };

export interface ProviderRow {
  readonly label: string;
  // The type that the inventory records, else the kind of its object of the operator, else the one that its label
  // says; undefined where none of them says one, a type not known.
  readonly type: ProviderType | undefined;
  readonly version: ProviderVersion;
  // The namespace of its object of the inventory, else of its object of the operator, else of its Deployment.
  readonly namespace: string | undefined;
  // Why it is N/A; undefined while a namespace is given.
  readonly namespaceWhy: ProviderNamespaceWhy | undefined;
  readonly kinds: ProviderKinds;
  // The contracts that the labels of its definitions declare, newest first; none for the core (R1.17).
  readonly contracts: readonly ContractVersion[];
  readonly controller: ProviderController;
  // The source of the column Controller, for its tooltip: the Deployments that carry its label, and its object of the
  // operator; and whether the two disagree, as a Deployment scaled to none whose object of the operator reads `Ready`.
  readonly deployments: readonly ProviderDeploymentLine[];
  readonly operator: ProviderOperatorLine | undefined;
  readonly disagree: boolean;
  // The Clusters that it serves, by `<namespace>/<name>`.
  readonly clusters: readonly string[];
}

// What the part of the providers reads: the definitions, what the read of the providers holds, the `controllers` that
// the context of the overview gives the model, and the Clusters and the Machines of the namespaces read.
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
function typeRank(type: ProviderType | undefined): number {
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
  const available = textOf(
    listOf(status?.conditions)
      .map((entry) => fieldsOf(entry))
      .find((entry) => entry?.type === "Available")?.status,
  );
  const availableReplicas = countOf(status?.availableReplicas) ?? 0;

  return {
    name: nameOf(deployment) ?? "",
    namespace: namespaceOf(deployment) ?? "",
    available,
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

// The rows of the part of the providers, in the order of the types of `clusterctl`, then of their labels.
export function providerRows(input: ProvidersPartInput): ProviderRow[] {
  const definitions = input.definitions.state === "read" ? input.definitions.items : [];
  const kindsByLabel = new Map<string, ProviderKind[]>();

  for (const definition of definitions) {
    const label = labelOf(definition, PROVIDER_LABEL);
    const kind = label === undefined ? undefined : providerKindOf(definition);

    if (label !== undefined && kind !== undefined) kindsByLabel.set(label, [...(kindsByLabel.get(label) ?? []), kind]);
  }

  const inventory = new Map(itemsOf(input.providers.inventory).map((entry) => [nameOf(entry) ?? "", entry]));
  const operator = new Map<string, KubeObjectData[]>();
  const deployments = new Map<string, KubeObjectData[]>();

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
  const rows = [...labels].map((label): ProviderRow => {
    const entry = inventory.get(label);
    const objects = operator.get(label) ?? [];
    const [object] = objects;
    const ownDeployments = [...(deployments.get(label) ?? [])].sort((one, other) =>
      (nameOf(one) ?? "").localeCompare(nameOf(other) ?? ""),
    );
    // The fields of an entry of the inventory stand beside its metadata (C2).
    const entryFields = fieldsOf(entry);
    const recorded = textOf(entryFields?.type);
    const kindOfObject = textOf(object?.kind);
    const type = isProviderType(recorded) ? recorded : isProviderType(kindOfObject) ? kindOfObject : typeOfLabel(label);
    const kinds = kindsByLabel.get(label) ?? [];
    const inventoryVersion = textOf(entryFields?.version);
    const installed = textOf(fieldsOf(object?.status)?.installedVersion);
    const objectStatus = object === undefined ? undefined : statusOf(object, { now: input.now ?? 0 });
    const activities = objectStatus?.activities.state === "read" ? objectStatus.activities.activities : [];
    const upgrading = activities.some((activity) => activity.name === "Upgrading");
    const provisioning = activities.some((activity) => activity.name === "Provisioning");
    const version: ProviderVersion =
      input.servesClusters === false
        ? { state: "na", why: "clusters-not-served" }
        : inventoryVersion !== undefined
          ? {
              state: "known",
              version: inventoryVersion,
              from: "inventory",
              ...(upgrading ? { activity: "Upgrading" } : {}),
            }
          : provisioning
            ? { state: "provisioning", version: textOf(fieldsOf(object?.spec)?.version) || undefined }
            : installed !== undefined && installed !== ""
              ? {
                  state: "known",
                  version: installed,
                  from: "operator",
                  ...(upgrading ? { activity: "Upgrading" } : {}),
                }
              : versionWhyOf(input);
    const contracts = (["v1beta2", "v1beta1"] as const).filter((contract) =>
      kinds.some((kind) => kind.contracts.includes(contract)),
    );
    const deploymentLines = ownDeployments.map(deploymentLineOf);
    const ready = object === undefined ? undefined : readyOf(object);
    const namespace =
      input.servesClusters === false
        ? undefined
        : ((entry === undefined ? undefined : namespaceOf(entry)) ??
          (object === undefined ? undefined : namespaceOf(object)) ??
          (ownDeployments[0] === undefined ? undefined : namespaceOf(ownDeployments[0])));

    return {
      label,
      type,
      version,
      namespace,
      namespaceWhy: namespace === undefined ? namespaceWhyOf(input) : undefined,
      kinds:
        input.definitions.state === "not-listed"
          ? { state: "na", why: "not-listed" }
          : kinds.length === 0
            ? { state: "na", why: "no-definition" }
            : { state: "known", kinds },
      contracts,
      controller: controllerOf(label, deploymentLines, objects, input),
      deployments: deploymentLines,
      operator:
        object === undefined || objectStatus === undefined
          ? undefined
          : {
              kind: textOf(object.kind) ?? "",
              name: nameOf(object) ?? "",
              ready,
              health: objectStatus.health.health === "none" ? "N/A" : objectStatus.health.health,
            },
      disagree: disagreeing(deploymentLines, ready),
      clusters: clustersServed(type, kinds, input),
    };
  });

  return rows.sort((one, other) => typeRank(one.type) - typeRank(other.type) || one.label.localeCompare(other.label));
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

// Why no object gives the version of a provider, from the sources that could (P10): the inventory or a kind of the
// operator held back, the inventory first, with the permission for a refusal; one of them read in some namespaces
// alone, with the namespaces and the permission that covers the rest; a cluster that serves no `Provider` of
// `clusterctl`; else no object of the inventory or of the operator names it.
function versionWhyOf(input: ProvidersPartInput): Extract<ProviderVersion, { state: "na" }> {
  const { sources, inventory } = input.providers;
  const versions = [
    ...(inventory === undefined ? [] : [inventory]),
    ...sources.filter((source) => source.feeds === "controllers"),
  ];
  const held = versions.filter((source) => source.state === "held");
  const partial = versions.filter(readInPart);

  if (held.length > 0) {
    const refused = held.filter((source) => source.failures.some((failure) => failure.refused));

    return {
      state: "na",
      why: "not-read",
      sources: held.map((source) => source.noun),
      permission: refused.length === 0 ? undefined : `list and watch on ${resourcesOf(refused)} over the whole cluster`,
    };
  }
  if (partial.length > 0) {
    return {
      state: "na",
      why: "not-covered",
      sources: partial.map((source) => source.noun),
      namespaces: namespacesCovered(partial),
      permission: `list and watch on ${resourcesOf(partial)} over the whole cluster, with list on namespaces`,
    };
  }
  return { state: "na", why: inventory === undefined ? "inventory-not-served" : "no-object" };
}

// Why no object names the namespace of a provider: the cluster does not serve the Clusters at v1beta2; a source of the
// read held back, the inventory among them, which could have named it; one read in some namespaces alone, the
// inventory among them, whose objects in the others could name it; else nothing that the read holds names it.
function namespaceWhyOf(input: ProvidersPartInput): ProviderNamespaceWhy {
  const { sources, inventory } = input.providers;
  const all = [...sources, ...(inventory === undefined ? [] : [inventory])];
  const held = all.filter((source) => source.state === "held");
  const partial = all.filter(readInPart);

  if (input.servesClusters === false) return { why: "clusters-not-served" };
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

// The words of the column Namespace and of the tooltip of an N/A (P10, P15).
export function namespaceWords(row: ProviderRow): { readonly text: string; readonly tooltip: string | undefined } {
  if (row.namespace !== undefined) return { text: row.namespace, tooltip: undefined };
  switch (row.namespaceWhy?.why) {
    case "not-read":
      return {
        text: "N/A",
        tooltip: `The objects that would name its namespace could not be read: reading them takes list and watch on ${row.namespaceWhy.resources.join(", ")} over the whole cluster, with list on namespaces.`,
      };
    case "not-covered":
      return {
        text: "N/A",
        tooltip: `The objects that would name its namespace were read ${whereRead(row.namespaceWhy.namespaces)}: reading the rest takes ${row.namespaceWhy.permission}.`,
      };
    case "clusters-not-served":
      return { text: "N/A", tooltip: "The providers are read only where the cluster serves the Clusters at v1beta2." };
    default:
      return { text: "N/A", tooltip: "No object that the read of the providers holds names this provider." };
  }
}

// The words of the column Clusters (P10): the number of the Clusters that the provider serves, every Cluster for the
// core; N/A, with its tooltip, for another provider that no field of a Cluster that the overview reads names.
export function clustersWords(row: ProviderRow): { readonly text: string; readonly tooltip: string | undefined } {
  if (row.type === undefined) {
    return {
      text: "N/A",
      tooltip: "The type of this provider is not known, and the Clusters that a provider serves follow from its type.",
    };
  }
  if (row.clusters.length === 0 && row.type !== "CoreProvider") {
    return { text: "N/A", tooltip: "No field of a Cluster that the overview reads names a kind of this provider." };
  }
  return { text: String(row.clusters.length), tooltip: undefined };
}

// The words of the column Type (P10): the type; "Not known", with why, for a label with no prefix of a type that no
// object of the inventory or of the operator records.
export function typeWords(row: ProviderRow): { readonly text: string; readonly tooltip: string | undefined } {
  return row.type === undefined
    ? {
        text: "Not known",
        tooltip:
          "The label of this provider has no prefix of a type of clusterctl, and no object of the inventory of clusterctl or of the Cluster API Operator records its type.",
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
            `${kind.kind} of ${kind.group}, served ${kind.served.join(", ") || "at no version"}, stored ${kind.storage ?? "at no version"}`,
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

// The words of the column Version and of its tooltip (P10, P15).
export function versionWords(version: ProviderVersion): {
  readonly text: string;
  readonly tooltip: string | undefined;
} {
  switch (version.state) {
    case "known":
      return {
        text: version.activity === undefined ? version.version : `${version.version} Upgrading`,
        tooltip: undefined,
      };
    case "provisioning":
      return version.version === undefined
        ? { text: "Provisioning", tooltip: "No version is installed, and none is set yet." }
        : { text: `Provisioning ${version.version}`, tooltip: "No version is installed yet." };
    case "na":
      switch (version.why) {
        case "not-read":
          return {
            text: "N/A",
            tooltip: `The ${listed(version.sources)} could not be read over the whole cluster${version.permission === undefined ? "." : `: reading them takes ${version.permission}.`}`,
          };
        case "not-covered":
          return {
            text: "N/A",
            tooltip: `The ${listed(version.sources)} were read ${whereRead(version.namespaces)}, and not over the whole cluster: reading the rest takes ${version.permission}.`,
          };
        default:
          return { text: "N/A", tooltip: NA_VERSION[version.why] };
      }
  }
}

const NA_VERSION: Readonly<Record<"no-object" | "inventory-not-served" | "clusters-not-served", string>> = {
  "no-object": "No object of the inventory of clusterctl or of the Cluster API Operator names this provider.",
  "inventory-not-served":
    "This cluster serves no Provider of clusterctl, as a management cluster that the Cluster API Operator alone installed, and no object of the operator names this provider.",
  "clusters-not-served": "The providers are read only where the cluster serves the Clusters at v1beta2.",
};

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
      return "The providers are read only where the cluster serves the Clusters at v1beta2.";
    case "not-covered":
      return `The controllers were read ${whereRead(controller.namespaces)}: reading the rest takes ${controller.permission}.`;
  }
}

// Nouns joined as a sentence says them, the last after "and".
function listed(nouns: readonly string[]): string {
  return nouns.length < 2 ? (nouns[0] ?? "") : `${nouns.slice(0, -1).join(", ")} and ${nouns[nouns.length - 1]}`;
}

// A notice over the table of the part of the providers, for a source of the read (P3, P15): one that could not be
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

// Whether every read that the part of the providers of the overview says has ended its first read: every source of the
// read and the inventory, while the overview holds it. Until then the part shows the spinner in the place of its
// notices and of its rows, so that its words are the same whatever the order in which the reads end, each refusal in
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

// The words of the part of the providers when it holds no row (P15). That no definition carries the label of a provider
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

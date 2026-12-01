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
// extension, add-on (C2), then by their labels. The column Controller is the availability that `controllers` gives the
// model in every view, from the same read of the providers (P20), so that the part and the marks never disagree. A
// provider serves: for the core, every Cluster; for a provider of control planes, the Clusters whose
// `spec.controlPlaneRef` names a kind of its definitions, by group and kind; for one of infrastructure, those whose
// `spec.infrastructureRef` does; for one of bootstrap, those with a Machine whose `spec.bootstrap.configRef` does.
// The functions read plain data, the objects of the read of the providers and of the context, and never a store.

import { parseContractLabel } from "../parsers/contract-label";
import { fieldsOf, labelOf, listOf, nameOf, namespaceOf, textOf } from "./objects";
import { PROVIDER_LABEL } from "./providers";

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

// The type that the prefix of a manifest label says: the core for a label with no prefix of a type, as `cluster-api`.
export function typeOfLabel(label: string): ProviderType {
  return LABEL_PREFIXES.find(([, prefix]) => label.startsWith(prefix))?.[0] ?? "CoreProvider";
}

// The manifest label of an object of the operator, from its kind and its name (SPEC-0003, P24).
function operatorLabelOf(object: KubeObjectData): string | undefined {
  const kind = textOf(object.kind);
  const name = nameOf(object);

  if (!isProviderType(kind) || name === undefined) return undefined;
  return kind === "CoreProvider" ? name : `${LABEL_PREFIXES.find(([type]) => type === kind)?.[1] ?? ""}${name}`;
}

// A kind of a provider, from its definition: its group, its served versions and its storage version, and the contract
// that its labels declare.
export interface ProviderKind {
  readonly kind: string;
  readonly group: string;
  readonly served: readonly string[];
  readonly storage: string | undefined;
  readonly contract: ContractVersion | undefined;
}

function providerKindOf(definition: KubeObjectData): ProviderKind | undefined {
  const spec = fieldsOf(definition.spec);
  const kind = textOf(fieldsOf(spec?.names)?.kind);
  const group = textOf(spec?.group);

  if (kind === undefined || group === undefined) return undefined;

  const versions = listOf(spec?.versions).map((version) => fieldsOf(version));
  const contract = parseContractLabel(fieldsOf(fieldsOf(definition.metadata)?.labels));

  return {
    kind,
    group,
    served: versions.flatMap((version) => (version?.served === true ? [textOf(version.name) ?? ""] : [])),
    storage: textOf(versions.find((version) => version?.storage === true)?.name),
    contract: contract.state === "known" ? contract.contract : undefined,
  };
}

// The definitions as the overview reads them: those of the store of definitions of the host, or the reason why they
// could not be listed, a refusal of `list` on `customresourcedefinitions` among them (P10, P15).
export type ProviderDefinitions =
  | { readonly state: "read"; readonly items: readonly KubeObjectData[] }
  | { readonly state: "not-listed" };

// The version of a provider: that of its `Provider`, else the one that its object of the operator installed; N/A,
// with why, where neither gives one.
export type ProviderVersion =
  | { readonly state: "known"; readonly version: string; readonly from: "inventory" | "operator" }
  | { readonly state: "na"; readonly why: "no-object" | "inventory-not-served" | "inventory-not-read" };

// The kinds of a provider, N/A with why where the definitions could not be listed or none carries its label.
export type ProviderKinds =
  | { readonly state: "known"; readonly kinds: readonly ProviderKind[] }
  | { readonly state: "na"; readonly why: "not-listed" | "no-definition" };

// The column Controller: the spinner while `controllers` is not given yet; the availability that it gives the model;
// or "Not known", always with why (P10).
export type ProviderController =
  | { readonly state: "pending" }
  | { readonly state: "known"; readonly availability: ControllerAvailability }
  | { readonly state: "not-known"; readonly why: "no-object" | "not-read" | "no-condition" };

export interface ProviderRow {
  readonly label: string;
  readonly type: ProviderType;
  readonly version: ProviderVersion;
  // The namespace of its object of the inventory, else of its object of the operator, else of its Deployment.
  readonly namespace: string | undefined;
  readonly kinds: ProviderKinds;
  // The contracts that the labels of its definitions declare, newest first; none for the core (R1.17).
  readonly contracts: readonly ContractVersion[];
  readonly controller: ProviderController;
  // The Deployments that carry its label, by their name and their namespace, for the tooltip of the column Controller.
  readonly deployments: readonly { readonly name: string; readonly namespace: string }[];
  // The Clusters that it serves, by `<namespace>/<name>`.
  readonly clusters: readonly string[];
}

// What the part of the providers reads: the definitions, what the read of the providers holds, the `controllers` that
// the context of the overview gives the model, and the Clusters and the Machines of the namespaces read.
export interface ProvidersPartInput {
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
function clustersServed(type: ProviderType, kinds: readonly ProviderKind[], input: ProvidersPartInput): string[] {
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

function controllerOf(label: string, deploymentCount: number, input: ProvidersPartInput): ProviderController {
  const { controllers } = input;

  if (controllers.state === "pending") return { state: "pending" };
  if (controllers.state === "not-read") return { state: "not-known", why: "not-read" };

  const availability = controllers.record[label];

  if (availability === undefined) {
    const held = input.providers.sources.some((source) => source.state === "held");

    return { state: "not-known", why: held ? "not-read" : "no-object" };
  }
  if (availability.available === "unknown" && deploymentCount > 0) return { state: "not-known", why: "no-condition" };
  return { state: "known", availability };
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
  const operator = new Map<string, KubeObjectData>();
  const deployments = new Map<string, KubeObjectData[]>();

  for (const source of input.providers.sources) {
    for (const item of itemsOf(source)) {
      if (source.feeds === "controllers") {
        const label = operatorLabelOf(item);

        if (label !== undefined && !operator.has(label)) operator.set(label, item);
      } else if (source.feeds === "deployments") {
        const label = labelOf(item, PROVIDER_LABEL);

        if (label !== undefined) deployments.set(label, [...(deployments.get(label) ?? []), item]);
      }
    }
  }

  const labels = new Set([...kindsByLabel.keys(), ...inventory.keys(), ...operator.keys(), ...deployments.keys()]);

  labels.delete("");

  const rows = [...labels].map((label): ProviderRow => {
    const entry = inventory.get(label);
    const object = operator.get(label);
    const ownDeployments = [...(deployments.get(label) ?? [])].sort((one, other) =>
      (nameOf(one) ?? "").localeCompare(nameOf(other) ?? ""),
    );
    // The fields of an entry of the inventory stand beside its metadata (C2).
    const entryFields = fieldsOf(entry);
    const recorded = textOf(entryFields?.type);
    const type = isProviderType(recorded) ? recorded : typeOfLabel(label);
    const kinds = kindsByLabel.get(label) ?? [];
    const inventoryVersion = textOf(entryFields?.version);
    const installed = textOf(fieldsOf(object?.status)?.installedVersion);
    const version: ProviderVersion =
      inventoryVersion !== undefined
        ? { state: "known", version: inventoryVersion, from: "inventory" }
        : installed !== undefined
          ? { state: "known", version: installed, from: "operator" }
          : {
              state: "na",
              why:
                input.providers.inventory === undefined
                  ? "inventory-not-served"
                  : input.providers.inventory.state === "held"
                    ? "inventory-not-read"
                    : "no-object",
            };
    const contracts = [...new Set(kinds.flatMap((kind) => (kind.contract === undefined ? [] : [kind.contract])))].sort(
      (one, other) => other.localeCompare(one),
    );

    return {
      label,
      type,
      version,
      namespace:
        (entry === undefined ? undefined : namespaceOf(entry)) ??
        (object === undefined ? undefined : namespaceOf(object)) ??
        (ownDeployments[0] === undefined ? undefined : namespaceOf(ownDeployments[0])),
      kinds:
        input.definitions.state === "not-listed"
          ? { state: "na", why: "not-listed" }
          : kinds.length === 0
            ? { state: "na", why: "no-definition" }
            : { state: "known", kinds },
      contracts,
      controller: controllerOf(label, ownDeployments.length, input),
      deployments: ownDeployments.map((each) => ({ name: nameOf(each) ?? "", namespace: namespaceOf(each) ?? "" })),
      clusters: clustersServed(type, kinds, input),
    };
  });

  return rows.sort(
    (one, other) =>
      PROVIDER_TYPES.indexOf(one.type) - PROVIDER_TYPES.indexOf(other.type) || one.label.localeCompare(other.label),
  );
}

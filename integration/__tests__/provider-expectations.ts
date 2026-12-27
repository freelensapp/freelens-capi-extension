/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the page and the details of the providers must show of the objects of the session (SPEC-0016, "The objects of the
// session") and of the definitions of the cluster, written by hand but for the versions and the counts of Clusters, which
// come from the files of the fixtures. The providers of the definitions are here too, for the sessions of the overview
// and of the controllers. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { statesOf } from "../../e2e/scripts/sets.mts";
import {
  ODD_WATCHED_NAMESPACE,
  PROVIDERS_NAMESPACE,
  providerVersions,
  RUNTIME_DEPLOYMENT,
  SESSION_PROVIDERS,
} from "./provider-objects";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { SessionProvider } from "./provider-objects";
import type { ReadProviderRow } from "./providers-page";

// The providers of the cluster of the definitions, as their definitions name them, in the order of the part of the
// providers of the overview (SPEC-0006, P10).
export const DEFINITIONS_PROVIDERS = [
  "cluster-api",
  "bootstrap-kubeadm",
  "control-plane-kamaji",
  "control-plane-kubeadm",
  "infrastructure-docker",
] as const;

type DefinitionsProvider = (typeof DEFINITIONS_PROVIDERS)[number];

// The type of each of them.
export const DEFINITIONS_PROVIDER_TYPES: Readonly<Record<string, string>> = {
  "cluster-api": "CoreProvider",
  "bootstrap-kubeadm": "BootstrapProvider",
  "control-plane-kamaji": "ControlPlaneProvider",
  "control-plane-kubeadm": "ControlPlaneProvider",
  "infrastructure-docker": "InfrastructureProvider",
};

/** What the page and the details must show of a provider. */
export interface ExpectedProvider extends ReadProviderRow {
  // The names of the sections of its details, in their order (SPEC-0016, "The details").
  readonly sections: readonly string[];
  // The words that a section holds, by the name of the section.
  readonly says: Readonly<Record<string, readonly string[]>>;
}

// The order of the page, by Name: the types in the order of `clusterctl`, a type not known last, then the labels.
const ORDER = [
  "cluster-api",
  "bootstrap-alpha",
  "bootstrap-beta",
  "bootstrap-kubeadm",
  "control-plane-alpha",
  "control-plane-beta",
  "control-plane-kamaji",
  "control-plane-kubeadm",
  "infrastructure-alpha",
  "infrastructure-beta",
  "infrastructure-docker",
  "infrastructure-epsilon",
  "infrastructure-gamma",
  "infrastructure-zeta",
  "ipam-alpha",
  "runtime-extension-alpha",
  "addon-alpha",
  "odd",
] as const satisfies readonly (DefinitionsProvider | SessionProvider)[];

type Label = (typeof ORDER)[number];

// The kind that a Cluster, or a Machine for the bootstrap provider, names of each provider of the definitions (SPEC-0006,
// P10): the reference of the Cluster to its control plane or to its infrastructure, the one of the Machine to its
// bootstrap config.
const SERVED_THROUGH: Readonly<Record<string, { readonly field: string; readonly kind: string }>> = {
  "control-plane-kamaji": { field: "controlPlaneRef", kind: "KamajiControlPlane" },
  "control-plane-kubeadm": { field: "controlPlaneRef", kind: "KubeadmControlPlane" },
  "infrastructure-docker": { field: "infrastructureRef", kind: "DevCluster" },
};

const addressOf = ({ metadata }: KubeObject) => `${metadata.namespace}/${metadata.name}`;

/** The Clusters that each provider of the definitions serves, `<namespace>/<name>`, counted from the objects given. */
export function clustersServedBy(label: string, objects: readonly KubeObject[]): string[] {
  const clusters = objects.filter((object) => object.kind === "Cluster");

  if (label === "cluster-api") return clusters.map(addressOf);
  if (label === "bootstrap-kubeadm") {
    const served = objects
      .filter((object) => object.kind === "Machine")
      .map(({ metadata, spec }) => ({
        cluster: `${metadata.namespace}/${spec?.clusterName}`,
        bootstrap: (spec?.bootstrap as { configRef?: { kind?: string } } | undefined)?.configRef?.kind,
      }))
      .filter(({ bootstrap }) => bootstrap === "KubeadmConfig")
      .map(({ cluster }) => cluster);

    return clusters.map(addressOf).filter((address) => served.includes(address));
  }

  const through = SERVED_THROUGH[label];

  if (through === undefined) return [];
  return clusters
    .filter(({ spec }) => (spec?.[through.field] as { kind?: string } | undefined)?.kind === through.kind)
    .map(addressOf);
}

const SECTIONS = ["Summary", "Controller", "Inventory", "Kinds", "Clusters"] as const;
const OPERATOR_SECTIONS = ["Summary", "Controller", "Install and upgrade", "Inventory", "Kinds", "Clusters"] as const;

const NO_DEFINITION = "No definition that the cluster serves carries the label of this provider.";
const NO_ENTRY = "No object of the inventory of clusterctl names this provider.";
const NONE_SERVED = "No Cluster read in the namespaces selected names a kind of this provider.";
const NO_FIELD = "No field of a Cluster names a provider of this type.";
const ONLY_UPGRADE = "UpgradedNot written: only an upgrade writes it.";
const FOLLOWS_INSTALL = "Controller readyNot written: it follows the install.";
const NOT_UPDATED = "Not updated while Installed is not True.";

// A provider of the definitions alone, which nothing records: what no object says is N/A, and its controller Not known.
function ofDefinitions(objects: readonly KubeObject[], name: DefinitionsProvider, kind: string): ExpectedProvider {
  const served = clustersServedBy(name, objects);

  return {
    name,
    version: "N/A",
    namespace: "N/A",
    recordedBy: "Not recorded",
    clusters: String(served.length),
    controller: "Not known",
    activities: [],
    health: "N/A",
    stale: false,
    status: "N/A",
    sections: SECTIONS,
    says: {
      Summary: [`Type${DEFINITIONS_PROVIDER_TYPES[name]}`, "Recorded byNot recorded"],
      Inventory: [NO_ENTRY],
      Kinds: [kind],
      Clusters: name === "cluster-api" ? ["Every Cluster"] : clusterLines(served),
    },
  };
}

// The row of each Cluster in the section Clusters: its name, then its namespace.
function clusterLines(served: readonly string[]): string[] {
  return served.map((address) => {
    const [namespace, name] = address.split("/");

    return `${name}${namespace}`;
  });
}

// What the providers of the operator share: the namespace of the session, the word of what records them, and, but for that
// of the fixtures, no definition, no entry and no Cluster.
const OF_OPERATOR = {
  namespace: PROVIDERS_NAMESPACE,
  recordedBy: "Operator",
  clusters: "0",
  controller: "Available",
  stale: false,
  sections: OPERATOR_SECTIONS,
} as const;

const REST = { Inventory: [NO_ENTRY], Kinds: [NO_DEFINITION], Clusters: [NONE_SERVED] } as const;

/** Every provider of the page while the objects of the session are there, in the default order, by Name. */
export function expectedProviders(objects: readonly KubeObject[]): ExpectedProvider[] {
  const { entry, next, previous, older } = providerVersions();
  const [{ namespace: entryNamespace }] = statesOf(["no-status"]);
  const byDocker = clustersServedBy("infrastructure-docker", objects);
  const object = (kind: string, name: string) => `Object${kind} ${PROVIDERS_NAMESPACE}/${name}`;
  const healthy = "Deployment has minimum availability.";
  const passed = "Preflight checksOkTrue, PreflightChecksPassed";
  const installed = "InstalledOkTrue, ProviderInstalled";
  const ready = "Controller readyOkTrue, MinimumReplicasAvailable";

  const byLabel: Readonly<Record<Label, ExpectedProvider>> = {
    "cluster-api": ofDefinitions(objects, "cluster-api", "MachineHealthCheck"),
    "bootstrap-kubeadm": ofDefinitions(objects, "bootstrap-kubeadm", "KubeadmConfigTemplate"),
    "control-plane-kamaji": ofDefinitions(objects, "control-plane-kamaji", "KamajiControlPlane"),
    "control-plane-kubeadm": ofDefinitions(objects, "control-plane-kubeadm", "KubeadmControlPlaneTemplate"),
    "infrastructure-docker": {
      ...OF_OPERATOR,
      name: "infrastructure-docker",
      version: `${next}, inventory ${entry}`,
      namespace: `${PROVIDERS_NAMESPACE}, inventory ${entryNamespace}`,
      recordedBy: "clusterctl and Operator",
      clusters: String(byDocker.length),
      activities: ["Idle"],
      health: "Healthy",
      status: healthy,
      says: {
        Summary: ["TypeInfrastructureProvider", "Recorded byclusterctl and Operator", "ControllerAvailable", "Healthy"],
        Controller: ["No Deployment of this provider was read."],
        "Install and upgrade": [
          object("InfrastructureProvider", "docker"),
          `Version installed${next}`,
          `Version wanted${next}`,
          passed,
          installed,
          ONLY_UPGRADE,
          ready,
        ],
        Inventory: [`infrastructure-docker`, entryNamespace, entry],
        Kinds: ["DevCluster", "DevMachineTemplate"],
        Clusters: clusterLines(byDocker),
      },
    },
    "bootstrap-alpha": {
      ...OF_OPERATOR,
      name: "bootstrap-alpha",
      version: entry,
      activities: ["Idle"],
      health: "Healthy",
      status: healthy,
      says: {
        Summary: ["TypeBootstrapProvider", "Recorded byOperator", "Contractreported v1beta2", "Healthy", "Idle"],
        "Install and upgrade": [
          object("BootstrapProvider", "alpha"),
          `Version installed${entry}`,
          `Version wanted${entry}`,
          passed,
          installed,
          ONLY_UPGRADE,
          ready,
        ],
        ...REST,
      },
    },
    "bootstrap-beta": {
      ...OF_OPERATOR,
      name: "bootstrap-beta",
      version: entry,
      activities: ["Idle"],
      health: "Healthy",
      status: healthy,
      says: {
        Summary: ["Healthy", "Idle", "ProviderUpgraded records a past failure: no issue, and at rest."],
        "Install and upgrade": [
          `Version installed${entry}`,
          `Version wanted${entry}`,
          "UpgradedAt restFalse, ComponentsUpgradeError",
          "Components fetched byOCI",
          "Patches2",
        ],
        ...REST,
      },
    },
    "control-plane-alpha": {
      ...OF_OPERATOR,
      name: "control-plane-alpha",
      version: `Provisioning ${entry}`,
      controller: "Not known",
      activities: ["Provisioning"],
      health: "Unknown",
      status: "N/A",
      says: {
        Summary: ["TypeControlPlaneProvider", "ControllerNot known", "Unknown", "Provisioning"],
        "Install and upgrade": [
          "Version installedNone yet",
          `Version wanted${entry}`,
          "False, WaitingForCoreProviderReady",
          "Waiting for the CoreProvider to be installed.",
          "InstalledNot written: the preflight checks have not passed.",
          ONLY_UPGRADE,
          FOLLOWS_INSTALL,
        ],
        ...REST,
      },
    },
    "control-plane-beta": {
      ...OF_OPERATOR,
      name: "control-plane-beta",
      version: entry,
      activities: ["Idle"],
      health: "Healthy",
      status: healthy,
      says: {
        Summary: ["Healthy", "Idle"],
        "Install and upgrade": [
          "Variables and credentialsSecret provider-secrets/provider-variables",
          `Additional manifestsConfigMap ${PROVIDERS_NAMESPACE}/provider-manifests`,
          "Components fetched byURL",
          "Patches1",
          "Feature gatesClusterTopology DisabledMachinePool Enabled",
          "Namespace watchedwatched-namespace",
          "Concurrent reconciles7",
          "Log verbosity3",
          "Replicas set2",
          "Arguments of the manager--manager-argument",
          "Container managerArguments: --container-argumentEnvironment variables: PLAIN_VARIABLE, REFERRED_VARIABLE",
          "Image pull Secretspull-one",
          "pull-two",
          "Additional Deploymentssecond-manager",
        ],
        ...REST,
      },
    },
    "infrastructure-alpha": {
      ...OF_OPERATOR,
      name: "infrastructure-alpha",
      version: `Provisioning ${entry}`,
      controller: "Not known",
      activities: ["Provisioning Blocked"],
      health: "Unhealthy",
      status: "Either Selector, OCI URL or provider URL must be provided for a not predefined provider",
      says: {
        Summary: ["Unhealthy", "Provisioning Blocked"],
        "Install and upgrade": [
          "Version installedNone yet",
          "Preflight checksIssueFalse, FetchConfigValidationError",
          "InstalledNot written: the preflight checks have not passed.",
          FOLLOWS_INSTALL,
        ],
        ...REST,
      },
    },
    "infrastructure-beta": {
      ...OF_OPERATOR,
      name: "infrastructure-beta",
      version: `Provisioning ${entry}`,
      controller: "Not known",
      activities: ["Provisioning Blocked"],
      health: "Unhealthy",
      status: 'failed to parse repository url "https://components.example.com"',
      says: {
        Summary: ["Unhealthy", "Provisioning Blocked"],
        "Install and upgrade": [
          passed,
          "InstalledIssueFalse, ComponentsFetchError",
          'failed to parse repository url "https://components.example.com"',
          ONLY_UPGRADE,
          FOLLOWS_INSTALL,
          "Components fetched byURL",
        ],
        ...REST,
      },
    },
    "infrastructure-epsilon": {
      ...OF_OPERATOR,
      name: "infrastructure-epsilon",
      version: entry,
      activities: ["Deleting"],
      health: "N/A",
      status: "N/A",
      says: {
        Summary: ["Deleting"],
        "Install and upgrade": [
          `Version installed${entry}`,
          "False, OldComponentsDeletionError",
          "failed to delete the components of epsilon",
          NOT_UPDATED,
        ],
        ...REST,
      },
    },
    "infrastructure-gamma": {
      ...OF_OPERATOR,
      name: "infrastructure-gamma",
      version: `${previous}, wanted ${entry}`,
      activities: ["Upgrading Blocked"],
      health: "Degraded",
      stale: true,
      status: "failed to replace the Deployment of gamma",
      says: {
        Summary: ["Degraded", "Upgrading Blocked", "stale Older generation, generation 2, observed 1"],
        "Install and upgrade": [
          `Version installed${previous}`,
          `Version wanted${entry}`,
          "Generationstale generation 2, observed 1",
          passed,
          installed,
          "UpgradedIssueFalse, ComponentsUpgradeError",
          ready,
        ],
        ...REST,
      },
    },
    "infrastructure-zeta": {
      ...OF_OPERATOR,
      name: "infrastructure-zeta",
      version: "Provisioning",
      controller: "Not known",
      activities: ["Provisioning"],
      health: "Unknown",
      status: "N/A",
      says: {
        Summary: ["Unknown", "Provisioning"],
        "Install and upgrade": [
          "Version installedNone yet",
          "Version wantedNot set: the operator chooses it",
          "Not written: the operator read this object. If this lasts, its log says why.",
        ],
        ...REST,
      },
    },
    "ipam-alpha": {
      ...OF_OPERATOR,
      name: "ipam-alpha",
      version: `${entry}, wanted ${older}`,
      clusters: "N/A",
      activities: ["Upgrading Blocked"],
      health: "Degraded",
      stale: true,
      status: "Downgrade is not supported for provider alpha",
      says: {
        Summary: ["TypeIPAMProvider", "Degraded"],
        "Install and upgrade": [
          `Version installed${entry}`,
          `Version wanted${older}`,
          "Preflight checksIssueFalse, UnsupportedProviderDowngradeReason",
          installed,
          ready,
        ],
        ...REST,
        Clusters: [NO_FIELD],
      },
    },
    "runtime-extension-alpha": {
      name: "runtime-extension-alpha",
      version: "N/A",
      namespace: PROVIDERS_NAMESPACE,
      recordedBy: "Not recorded",
      clusters: "N/A",
      controller: "Not available",
      activities: [],
      health: "N/A",
      stale: false,
      status: "no replica runs",
      sections: SECTIONS,
      says: {
        ...REST,
        Summary: ["TypeRuntimeExtensionProvider", "Recorded byNot recorded", "ControllerNot available"],
        Controller: [`${RUNTIME_DEPLOYMENT}${PROVIDERS_NAMESPACE}True, MinimumReplicasAvailable`],
        Clusters: [NO_FIELD],
      },
    },
    "addon-alpha": {
      ...OF_OPERATOR,
      name: "addon-alpha",
      version: `${previous}, wanted ${entry}`,
      clusters: "N/A",
      activities: ["Upgrading Blocked"],
      health: "Degraded",
      stale: true,
      status: "failed to read the components of alpha",
      says: {
        Summary: ["TypeAddonProvider", "Degraded"],
        "Install and upgrade": [
          "InstalledIssueFalse, ComponentsFetchError",
          `${previous} stays installed: a later step failed.`,
          ONLY_UPGRADE,
          NOT_UPDATED,
          "Components fetched byConfigMaps by selector",
        ],
        ...REST,
        Clusters: [NO_FIELD],
      },
    },
    odd: {
      name: "odd",
      version: entry,
      namespace: PROVIDERS_NAMESPACE,
      recordedBy: "clusterctl",
      clusters: "N/A",
      controller: "Not known",
      activities: [],
      health: "N/A",
      stale: false,
      status: "N/A",
      sections: SECTIONS,
      says: {
        Summary: ["TypeNot known", "Recorded byclusterctl"],
        Inventory: [`Watched namespace ${ODD_WATCHED_NAMESPACE}`, "FreelensProvider", entry],
        Kinds: [NO_DEFINITION],
        Clusters: ["The type of this provider is not known"],
      },
    },
  };

  return ORDER.map((label) => byLabel[label]);
}

/**
 * The searches of the session, each with the providers that it keeps: an activity, the word of a provider that nothing
 * records, and the name of a Cluster. A search matches the `<namespace>/<name>` of each Cluster served too, whatever the
 * case (P6), so that of the activity also keeps those that serve the Clusters of the sets of an upgrade, counted from the
 * objects of the fixtures given.
 */
export function expectedSearches(
  objects: readonly KubeObject[],
  cluster: string,
): readonly (readonly [string, readonly string[]])[] {
  const serving = (text: string) =>
    DEFINITIONS_PROVIDERS.filter((label) =>
      clustersServedBy(label, objects).some((address) => address.includes(text.toLowerCase())),
    );

  return [
    ["Upgrading", ["infrastructure-gamma", "ipam-alpha", "addon-alpha", ...serving("Upgrading")]],
    [
      "Not recorded",
      ["cluster-api", "bootstrap-kubeadm", "control-plane-kamaji", "control-plane-kubeadm", "runtime-extension-alpha"],
    ],
    [cluster, serving(cluster)],
  ];
}

/** The cells whose tooltip the session reads, those that repeat what an object of the operator says, by provider. */
export const TOOLTIPS_READ = [
  ["infrastructure-beta", "version"],
  ["infrastructure-beta", "activity"],
  ["infrastructure-beta", "health"],
  ["infrastructure-beta", "status"],
  ["bootstrap-beta", "health"],
  ["control-plane-beta", "health"],
  ["addon-alpha", "status"],
] as const satisfies readonly (readonly [SessionProvider, string])[];

/** The providers of the page that the session makes, those of the definitions alone left out. */
export function sessionProviders(expected: readonly ExpectedProvider[]): ExpectedProvider[] {
  return expected.filter(({ name }) => (SESSION_PROVIDERS as readonly string[]).includes(name));
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The objects of the session of the providers (SPEC-0016, "The objects of the session"), as pure data that the unit
// tests read with no cluster and that the session applies with `applyObjects` in a namespace of their own and removes at
// its end. They are no fixture set. Every time is an offset from CAPTURE_TIME, as in the files of the fixtures, and every
// value that no view may show is a sentinel, `never-shown-<letters>`.
//
// The status of an object of the operator is written as the facts of the spec say that the operator writes it: a pass
// that ends with an error leaves `observedGeneration` as it was, so an object whose spec changed, or that is deleting, is
// one generation ahead of it while its work fails (fact 5); `contract` and `installedVersion` come together (fact 4).
//
// Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CAPTURE_TIME, FIXTURES_FOLDER, MARK, readFixtureSet, shiftTime } from "../../e2e/scripts/fixtures.mts";
import { controllerDeployment } from "./controllers-deployments";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";

// The namespace of the objects: a namespace of the scripts, which `applyObjects` and `removeObjects` accept.
export const PROVIDERS_NAMESPACE = "freelens-capi-providers";

// The labels of the providers of the session, each with a state of its own; `odd` is an entry of the inventory alone,
// of a type that the extension does not know, and `runtime-extension-alpha` a Deployment alone.
export const SESSION_PROVIDERS = [
  "infrastructure-docker",
  "bootstrap-alpha",
  "bootstrap-beta",
  "control-plane-alpha",
  "control-plane-beta",
  "infrastructure-alpha",
  "infrastructure-beta",
  "infrastructure-epsilon",
  "infrastructure-gamma",
  "infrastructure-zeta",
  "ipam-alpha",
  "runtime-extension-alpha",
  "addon-alpha",
  "odd",
] as const;

export type SessionProvider = (typeof SESSION_PROVIDERS)[number];

// The namespace that the entry `odd` of the inventory watches.
export const ODD_WATCHED_NAMESPACE = "freelens-capi-watched";

// The name of the Deployment of `runtime-extension-alpha`, scaled to none.
export const RUNTIME_DEPLOYMENT = "freelens-capi-runtime-extension-alpha";

// The entry of `clusterctl` that a fixture set holds, the one of the cluster of the definitions: its set, its provider.
const ENTRY_STATE = "no-status";
const ENTRY_PROVIDER = "infrastructure-docker";

// The versions of the entry of `clusterctl` of `no-status` and of the objects made from it, read from the fixture.
export interface ProviderVersions {
  // The version of the entry of the inventory.
  readonly entry: string;
  // The next patch of it, which the object of the operator of the same provider wants and has installed.
  readonly next: string;
  // The patch before it, from which the objects that are upgrading come.
  readonly previous: string;
  // The first release of the minor before it, which the operator refuses as a downgrade.
  readonly older: string;
}

// The versions of the objects, from the entry of the inventory in the fixture set `no-status`.
export function providerVersions(): ProviderVersions {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const entry = readFixtureSet(join(root, FIXTURES_FOLDER, ENTRY_STATE)).find(
    (object) => object.kind === "Provider" && object.metadata.name === ENTRY_PROVIDER,
  )?.version;
  const [, major, minor, patch] = /^v(\d+)\.(\d+)\.(\d+)$/.exec(String(entry)) ?? [];

  if (patch === undefined || minor === "0" || patch === "0") {
    throw new Error(
      `The entry ${ENTRY_PROVIDER} of the fixtures of ${ENTRY_STATE} has the version ${entry}, which has no version before it`,
    );
  }
  return {
    entry: String(entry),
    next: `v${major}.${minor}.${Number(patch) + 1}`,
    previous: `v${major}.${minor}.${Number(patch) - 1}`,
    older: `v${major}.${Number(minor) - 1}.0`,
  };
}

// A value that no view may show, of letters and hyphens alone, as `neverShownProblems` finds it.
const hidden = (what: string) => `${MARK}${what}`;

// Every value that no view may show, each written in one object at least.
export function providerSentinels(): string[] {
  const written = JSON.stringify(providerObjects()).match(/never-shown-[a-z-]*[a-z]/g) ?? [];

  return [...new Set(written)].sort();
}

// A time as an offset in seconds before the capture. The objects are minutes old at most, since the model gives a
// Provisioning ten minutes from the creation of its object, which on the cluster is the moment of the apply.
function before(seconds: number): string {
  return shiftTime(CAPTURE_TIME, -seconds);
}

type ConditionType = "PreflightCheckPassed" | "ProviderInstalled" | "ProviderUpgraded" | "Ready";

interface OperatorCondition {
  readonly type: ConditionType;
  readonly status: "True" | "False";
  readonly reason: string;
  readonly message: string;
  readonly lastTransitionTime: string;
}

const TIMES: Readonly<Record<ConditionType, number>> = {
  PreflightCheckPassed: 100,
  ProviderInstalled: 80,
  ProviderUpgraded: 60,
  Ready: 40,
};

function condition(type: ConditionType, status: "True" | "False", reason: string, message: string): OperatorCondition {
  return { type, status, reason, message, lastTransitionTime: before(TIMES[type]) };
}

const CHECKED = condition("PreflightCheckPassed", "True", "PreflightChecksPassed", "All preflight checks passed");
const INSTALLED = condition("ProviderInstalled", "True", "ProviderInstalled", "Provider installed successfully");
// The operator copies the reason and the message of the `Available` of the Deployment.
const READY = condition("Ready", "True", "MinimumReplicasAvailable", "Deployment has minimum availability.");

// The status of a provider with a version installed: the contract that its components follow comes with the version.
function installedAt(version: string, conditions: readonly OperatorCondition[]): Record<string, unknown> {
  return { contract: "v1beta2", installedVersion: version, observedGeneration: 1, conditions: [...conditions] };
}

function notInstalled(conditions: readonly OperatorCondition[]): Record<string, unknown> {
  return { observedGeneration: 1, ...(conditions.length === 0 ? {} : { conditions: [...conditions] }) };
}

const PROVIDER_FINALIZER = "provider.cluster.x-k8s.io";

// An object of the operator, one generation ahead of what its status observed where `behind` says so.
function operatorObject(
  kind: string,
  name: string,
  spec: Record<string, unknown>,
  status: Record<string, unknown>,
  { behind = false, deleting = false } = {},
): KubeObject {
  return {
    apiVersion: "operator.cluster.x-k8s.io/v1alpha2",
    kind,
    metadata: {
      creationTimestamp: before(120),
      ...(deleting ? { deletionTimestamp: before(90) } : {}),
      finalizers: [PROVIDER_FINALIZER],
      ...(behind || deleting ? { generation: 2 } : {}),
      name,
      namespace: PROVIDERS_NAMESPACE,
    },
    spec,
    status,
  };
}

// The address from which the operator fetches the components of `infrastructure-beta`, which the message of its failure
// repeats: the views show its scheme and its host alone (P7).
const REFUSED_ADDRESS = `https://${hidden("user")}:${hidden("password")}@components.example.com/${hidden("path")}?token=${hidden("query")}`;

// The manager and the Deployment of `control-plane-beta`, with every member that the definition gives them: those of P9
// with a value to show, and a sentinel in each of the others that is a free text. The durations, the numbers, the
// booleans, the quantities and the operator and the effect of a toleration are none, whatever their definition says of a
// string, so they have a value of their own kind, which the check of Safety would not see in a view: the closed list of
// P9 and its unit cases alone keep them out.
const MANAGER = {
  profilerAddress: hidden("profiler"),
  maxConcurrentReconciles: 7,
  verbosity: 3,
  featureGates: { ClusterTopology: false, MachinePool: true },
  additionalArgs: { "--manager-argument": hidden("manager-argument") },
  cacheNamespace: "watched-namespace",
  syncPeriod: "10m0s",
  gracefulShutDown: "30s",
  controller: { groupKindConcurrency: { [hidden("concurrency")]: 1 } },
  leaderElection: {
    leaderElect: true,
    leaseDuration: "15s",
    renewDeadline: "10s",
    retryPeriod: "2s",
    resourceLock: hidden("lock"),
    resourceName: hidden("lock-name"),
    resourceNamespace: hidden("lock-namespace"),
  },
  metrics: { bindAddress: hidden("metrics") },
  health: {
    healthProbeBindAddress: hidden("health"),
    livenessEndpointName: hidden("liveness"),
    readinessEndpointName: hidden("readiness"),
  },
  webhook: { certDir: hidden("webhook-certificates"), host: hidden("webhook"), port: 9443 },
};
const DEPLOYMENT = {
  replicas: 2,
  nodeSelector: { [hidden("node-label")]: hidden("node") },
  tolerations: [
    { effect: "NoSchedule", key: hidden("toleration-key"), operator: "Equal", value: hidden("toleration") },
  ],
  affinity: {
    podAntiAffinity: {
      requiredDuringSchedulingIgnoredDuringExecution: [
        { labelSelector: { matchLabels: { app: hidden("affinity") } }, topologyKey: hidden("topology") },
      ],
    },
  },
  serviceAccountName: hidden("service-account"),
  imagePullSecrets: [{ name: "pull-one" }, { name: "pull-two" }],
  containers: [
    {
      name: "manager",
      imageUrl: hidden("image"),
      args: { "--container-argument": hidden("container-argument") },
      command: [hidden("command")],
      env: [
        { name: "PLAIN_VARIABLE", value: hidden("variable") },
        {
          name: "REFERRED_VARIABLE",
          valueFrom: { secretKeyRef: { key: hidden("variable-key"), name: hidden("variable-reference") } },
        },
      ],
      resources: { limits: { cpu: "500m", memory: "256Mi" } },
    },
  ],
};

// The objects of the operator, one for each state of the table of the spec.
function operatorObjects({ entry, next, previous, older }: ProviderVersions): KubeObject[] {
  const healthy = [CHECKED, INSTALLED, READY];

  return [
    operatorObject("InfrastructureProvider", "docker", { version: next }, installedAt(next, healthy)),
    operatorObject("BootstrapProvider", "alpha", { version: entry }, installedAt(entry, healthy)),
    // The failure of an upgrade that a later one, or the version put back, left behind: the two versions are equal.
    operatorObject(
      "BootstrapProvider",
      "beta",
      {
        version: entry,
        fetchConfig: { oci: hidden("registry") },
        manifestPatches: [`kind: ${hidden("manifest-patch-one")}`, `kind: ${hidden("manifest-patch-two")}`],
      },
      installedAt(entry, [
        CHECKED,
        INSTALLED,
        condition("ProviderUpgraded", "False", "ComponentsUpgradeError", "failed to replace the Deployment of beta"),
        READY,
      ]),
    ),
    operatorObject(
      "ControlPlaneProvider",
      "alpha",
      { version: entry },
      notInstalled([
        condition(
          "PreflightCheckPassed",
          "False",
          "WaitingForCoreProviderReady",
          "Waiting for the CoreProvider to be installed.",
        ),
      ]),
    ),
    operatorObject(
      "ControlPlaneProvider",
      "beta",
      {
        version: entry,
        configSecret: { name: "provider-variables", namespace: "provider-secrets" },
        additionalManifests: { name: "provider-manifests" },
        fetchConfig: { url: `https://components.example.com/${hidden("address")}` },
        patches: [
          {
            patch: hidden("patch"),
            target: {
              group: hidden("target-group"),
              kind: hidden("target-kind"),
              labelSelector: hidden("target-selector"),
              name: hidden("target-name"),
              namespace: hidden("target-namespace"),
              version: hidden("target-version"),
            },
          },
        ],
        manager: MANAGER,
        deployment: DEPLOYMENT,
        additionalDeployments: { "second-manager": { deployment: DEPLOYMENT, manager: MANAGER } },
      },
      installedAt(entry, healthy),
    ),
    operatorObject(
      "InfrastructureProvider",
      "alpha",
      { version: entry },
      notInstalled([
        condition(
          "PreflightCheckPassed",
          "False",
          "FetchConfigValidationError",
          "Either Selector, OCI URL or provider URL must be provided for a not predefined provider",
        ),
      ]),
    ),
    operatorObject(
      "InfrastructureProvider",
      "beta",
      { version: entry, fetchConfig: { url: REFUSED_ADDRESS } },
      notInstalled([
        CHECKED,
        condition(
          "ProviderInstalled",
          "False",
          "ComponentsFetchError",
          `failed to parse repository url "${REFUSED_ADDRESS}"`,
        ),
      ]),
    ),
    operatorObject(
      "InfrastructureProvider",
      "epsilon",
      { version: entry },
      installedAt(entry, [
        CHECKED,
        condition(
          "ProviderInstalled",
          "False",
          "OldComponentsDeletionError",
          "failed to delete the components of epsilon",
        ),
        READY,
      ]),
      { deleting: true },
    ),
    operatorObject(
      "InfrastructureProvider",
      "gamma",
      { version: entry },
      installedAt(previous, [
        CHECKED,
        INSTALLED,
        condition("ProviderUpgraded", "False", "ComponentsUpgradeError", "failed to replace the Deployment of gamma"),
        READY,
      ]),
      { behind: true },
    ),
    operatorObject("InfrastructureProvider", "zeta", {}, notInstalled([])),
    operatorObject(
      "IPAMProvider",
      "alpha",
      { version: older },
      installedAt(entry, [
        condition(
          "PreflightCheckPassed",
          "False",
          "UnsupportedProviderDowngradeReason",
          "Downgrade is not supported for provider alpha",
        ),
        INSTALLED,
        READY,
      ]),
      { behind: true },
    ),
    operatorObject(
      "AddonProvider",
      "alpha",
      { version: entry, fetchConfig: { selector: { matchLabels: { components: hidden("selector") } } } },
      installedAt(previous, [
        CHECKED,
        condition("ProviderInstalled", "False", "ComponentsFetchError", "failed to read the components of alpha"),
        READY,
      ]),
      { behind: true },
    ),
  ];
}

// The objects of the session, in the order in which it applies them: those of the operator, the entry `odd` of the
// inventory and the Deployment of `runtime-extension-alpha`.
export function providerObjects(): KubeObject[] {
  const versions = providerVersions();

  return [
    ...operatorObjects(versions),
    {
      apiVersion: "clusterctl.cluster.x-k8s.io/v1alpha3",
      kind: "Provider",
      metadata: { creationTimestamp: before(120), name: "odd", namespace: PROVIDERS_NAMESPACE },
      providerName: "odd",
      type: "FreelensProvider",
      version: versions.entry,
      watchedNamespace: ODD_WATCHED_NAMESPACE,
    },
    controllerDeployment(RUNTIME_DEPLOYMENT, "runtime-extension-alpha", 0, {
      namespace: PROVIDERS_NAMESPACE,
      session: "providers",
    }),
  ];
}
